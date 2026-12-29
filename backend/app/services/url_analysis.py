"""
Secure URL Analysis Service (Step 8 Hardened).
Validates URL syntax, prevents Server-Side Request Forgery (SSRF) through IP resolution,
cloud metadata blocking, alternative IP notation inspection, redirect re-validation,
and fetches web pages using streaming size bounds and connection timeouts.
"""

import ipaddress
import socket
from typing import Dict, Any, Optional
from urllib.parse import urlparse, urljoin
import httpx
from bs4 import BeautifulSoup

from app.config import settings
from app.core.http_client import get_shared_http_client


class UrlSecurityError(Exception):
    """Raised when URL violates security policies (SSRF, invalid scheme, private/cloud IP)."""
    pass


class UrlFetchError(Exception):
    """Raised when fetching the target URL fails or returns invalid content."""
    pass


# Restricted cloud metadata hostnames and suffixes
RESTRICTED_HOSTNAMES = {
    "localhost",
    "127.0.0.1",
    "::1",
    "0.0.0.0",
    "metadata.google.internal",
    "metadata.google",
    "instance-data",
}

RESTRICTED_DOMAIN_SUFFIXES = (
    ".local",
    ".internal",
    ".localhost",
    ".onion",
    ".lan",
)

CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")


def parse_potential_ip(host_str: str) -> Optional[ipaddress._BaseAddress]:
    """
    Parses alternative IP notations (decimal integer, hex, octal, bracketed IPv6).
    Returns an IP address instance or None if not an IP representation.
    """
    clean_host = host_str.strip("[]").strip()
    # 1. Standard IP string notation
    try:
        return ipaddress.ip_address(clean_host)
    except ValueError:
        pass

    # 2. Dotted hex or octal notation (e.g. 0177.0.0.1 or 0x7f.0.0.1)
    parts = clean_host.split(".")
    if len(parts) == 4:
        try:
            nums = []
            for p in parts:
                if p.startswith(("0x", "0X")):
                    nums.append(int(p, 16))
                elif p.startswith("0") and len(p) > 1 and p.isdigit():
                    nums.append(int(p, 8))
                else:
                    nums.append(int(p, 10))
            if all(0 <= n <= 255 for n in nums):
                return ipaddress.IPv4Address((nums[0] << 24) + (nums[1] << 16) + (nums[2] << 8) + nums[3])
        except (ValueError, OverflowError):
            pass

    # 3. Flat integer or flat hex (e.g. 2130706433 or 0x7f000001)
    try:
        if clean_host.startswith(("0x", "0X")):
            return ipaddress.IPv4Address(int(clean_host, 16))
        elif clean_host.isdigit():
            val = int(clean_host)
            if 0 <= val <= 0xFFFFFFFF:
                return ipaddress.IPv4Address(val)
    except (ValueError, OverflowError):
        pass

    return None


def is_ip_forbidden(ip_input: Any) -> bool:
    """
    Validates that an IP address is a public, routable destination.
    Rejects:
    - Loopback (127.0.0.0/8, ::1)
    - Private networks (10/8, 172.16/12, 192.168/16, fc00::/7)
    - Link-local (169.254/16, fe80::/10)
    - Multicast, broadcast, reserved, unspecified
    - Cloud metadata (169.254.169.254, 100.100.100.200)
    - CGNAT (100.64.0.0/10)
    - IPv4-mapped IPv6 addresses resolving to forbidden ranges
    """
    try:
        if isinstance(ip_input, (ipaddress.IPv4Address, ipaddress.IPv6Address)):
            ip = ip_input
        else:
            ip = ipaddress.ip_address(str(ip_input).strip("[]").strip())

        # Check IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            return is_ip_forbidden(ip.ipv4_mapped)

        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        ):
            return True

        # Explicit Cloud Metadata IP addresses
        if str(ip) in ("169.254.169.254", "100.100.100.200"):
            return True

        # CGNAT range check
        if isinstance(ip, ipaddress.IPv4Address) and ip in CGNAT_NETWORK:
            return True

        return False
    except ValueError:
        return True


def validate_and_resolve_url(raw_url: str) -> str:
    """
    Validates URL scheme (HTTP/HTTPS only), hostname, and resolves destination IP
    to verify that it does not point to internal, private, or cloud infrastructure.
    """
    clean_url = raw_url.strip()
    parsed = urlparse(clean_url)

    if parsed.scheme.lower() not in ("http", "https"):
        raise UrlSecurityError(f"Unsupported URL scheme '{parsed.scheme}'. Only HTTP and HTTPS are permitted.")

    hostname = parsed.hostname
    if not hostname:
        raise UrlSecurityError("Invalid URL: missing hostname.")

    hostname_lower = hostname.lower().strip()

    # Reject explicit internal / metadata hostnames
    if hostname_lower in RESTRICTED_HOSTNAMES:
        raise UrlSecurityError(f"Destination address '{hostname}' is restricted for security.")

    if any(hostname_lower.endswith(sfx) for sfx in RESTRICTED_DOMAIN_SUFFIXES):
        raise UrlSecurityError(f"Destination domain '{hostname}' belongs to restricted network space.")

    # Check alternative IP representations directly on hostname
    direct_ip = parse_potential_ip(hostname_lower)
    if direct_ip is not None:
        if is_ip_forbidden(direct_ip):
            raise UrlSecurityError(f"Access to restricted or private destination ({direct_ip}) is blocked.")

    port = parsed.port or (443 if parsed.scheme.lower() == "https" else 80)

    # Resolve hostname via DNS to prevent DNS rebinding
    try:
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as e:
        raise UrlFetchError(f"DNS resolution failed for hostname '{hostname}': {e}")

    for family, _, _, _, sockaddr in addr_info:
        ip_str = sockaddr[0]
        if is_ip_forbidden(ip_str):
            raise UrlSecurityError(f"Access to restricted or private network destination ({ip_str}) is blocked.")

    return clean_url


async def fetch_webpage_safely(url: str, client: Optional[httpx.AsyncClient] = None) -> Dict[str, Any]:
    """
    Performs secure HTTP request:
    - Validates target IP address before and after redirects.
    - Uses streaming consumption to strictly cap response size at MAX_URL_CONTENT_BYTES.
    - Enforces timeout budgets (connect, read, overall).
    - Checks Content-Type early to avoid binary/executable files.
    """
    current_url = validate_and_resolve_url(url)
    redirect_count = 0

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TruthLens/2.0 FactCheckEngine",
        "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
    }

    timeout_config = httpx.Timeout(
        timeout=float(settings.URL_REQUEST_TIMEOUT_SECONDS),
        connect=3.0,
        read=5.0,
        write=3.0,
    )

    # Use provided client or pool client
    http_client = client or get_shared_http_client()

    while redirect_count <= settings.MAX_REDIRECTS:
        try:
            req = http_client.build_request("GET", current_url, headers=headers, timeout=timeout_config)
            response = await http_client.send(req, stream=True)
        except httpx.TimeoutException:
            raise UrlFetchError("Connection timed out while attempting to retrieve the target webpage.")
        except httpx.RequestError as exc:
            raise UrlFetchError(f"Network error while connecting to source: {exc}")

        try:
            # Handle HTTP redirects by revalidating target IP and URL
            if response.status_code in (301, 302, 303, 307, 308):
                redirect_location = response.headers.get("location")
                await response.aclose()
                if not redirect_location:
                    raise UrlFetchError(f"HTTP {response.status_code} redirect missing location header.")

                next_url = urljoin(current_url, redirect_location)
                current_url = validate_and_resolve_url(next_url)
                redirect_count += 1
                continue

            if response.status_code != 200:
                await response.aclose()
                raise UrlFetchError(f"Server responded with status HTTP {response.status_code}: {response.reason_phrase}")

            content_type = response.headers.get("content-type", "").lower()
            if not any(t in content_type for t in ("text/html", "text/plain", "application/xhtml+xml", "application/xml")):
                await response.aclose()
                raise UrlFetchError(f"Unsupported content type '{content_type}'. TruthLens only inspects HTML and text articles.")

            # Validate Content-Length header if present
            cl_header = response.headers.get("content-length")
            if cl_header and cl_header.isdigit() and int(cl_header) > settings.MAX_URL_CONTENT_BYTES:
                await response.aclose()
                raise UrlFetchError(f"Webpage size ({cl_header} bytes) exceeds the allowed limit.")

            # Stream chunks with strict byte counter to protect against memory exhaustion DoS
            chunks = []
            total_bytes = 0
            async for chunk in response.aiter_bytes(chunk_size=16384):
                total_bytes += len(chunk)
                if total_bytes > settings.MAX_URL_CONTENT_BYTES:
                    await response.aclose()
                    raise UrlFetchError(f"Webpage size exceeded the allowed limit of {settings.MAX_URL_CONTENT_BYTES} bytes.")
                chunks.append(chunk)

            await response.aclose()
            body_bytes = b"".join(chunks)

            # Safe string decoding
            encoding = response.encoding or "utf-8"
            try:
                html_text = body_bytes.decode(encoding, errors="replace")
            except Exception:
                html_text = body_bytes.decode("utf-8", errors="replace")

            return {
                "submitted_url": url,
                "final_url": current_url,
                "status_code": response.status_code,
                "html": html_text,
            }
        except Exception:
            await response.aclose()
            raise

    raise UrlFetchError(f"Exceeded maximum redirect limit of {settings.MAX_REDIRECTS}.")



def extract_article_content(html: str, target_url: str) -> Dict[str, Any]:
    """
    Parses HTML document using BeautifulSoup to extract:
    - Title
    - Publisher / Site Name
    - Publication Date
    - Cleaned body text
    """
    soup = BeautifulSoup(html, "html.parser")

    # Remove non-content elements
    for element in soup(["script", "style", "nav", "header", "footer", "aside", "form", "iframe"]):
        element.extract()

    # Title extraction
    title = ""
    og_title = soup.find("meta", property="og:title") or soup.find("meta", attrs={"name": "twitter:title"})
    if og_title and og_title.get("content"):
        title = og_title["content"].strip()
    elif soup.title and soup.title.string:
        title = soup.title.string.strip()

    # Publisher extraction
    publisher = ""
    og_site = soup.find("meta", property="og:site_name")
    if og_site and og_site.get("content"):
        publisher = og_site["content"].strip()
    else:
        parsed = urlparse(target_url)
        publisher = parsed.netloc.replace("www.", "").title()

    # Publication date extraction
    pub_date = ""
    for meta_name in ("article:published_time", "date", "pubdate", "DC.date.issued"):
        meta_elem = soup.find("meta", attrs={"name": meta_name}) or soup.find("meta", attrs={"property": meta_name})
        if meta_elem and meta_elem.get("content"):
            pub_date = meta_elem["content"].strip()[:10]
            break

    # Main text extraction
    article_elem = soup.find("article") or soup.find("main") or soup.find("div", class_="article-body")
    paragraphs = []
    if article_elem:
        paragraphs = [p.get_text(strip=True) for p in article_elem.find_all("p") if len(p.get_text(strip=True)) > 20]

    if not paragraphs:
        paragraphs = [p.get_text(strip=True) for p in soup.find_all("p") if len(p.get_text(strip=True)) > 20]

    body_text = "\n\n".join(paragraphs)

    if not body_text or len(body_text.strip()) < 50:
        # Fallback to general text extraction
        body_text = soup.get_text(separator="\n", strip=True)

    return {
        "title": title or "Untitled Article",
        "publisher": publisher or "Unknown Publisher",
        "published_date": pub_date or None,
        "text": body_text[:30000],  # Bound to 30k characters for safe downstream processing
    }


async def process_url_for_analysis(url: str) -> Dict[str, Any]:
    """
    Main entry point for URL processing:
    Validates, fetches, and extracts content safely.
    """
    fetch_result = await fetch_webpage_safely(url)
    article_data = extract_article_content(fetch_result["html"], fetch_result["final_url"])

    return {
        "submitted_url": fetch_result["submitted_url"],
        "final_url": fetch_result["final_url"],
        "title": article_data["title"],
        "publisher": article_data["publisher"],
        "published_date": article_data["published_date"],
        "extracted_text": article_data["text"],
    }
