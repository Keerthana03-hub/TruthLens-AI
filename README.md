# TruthLens AI 🔍

**TruthLens AI** is an AI-powered platform and chatbot designed to detect and investigate fake news, manipulated media, and social media misinformation.

> **Problem Statement:**  
> *How might we help users quickly identify fake news and misinformation shared through social media platforms?*

---

## 🏗️ Architecture Overview

The project is structured with strict separation between frontend, backend API routes, business logic, configuration, and automated tests.

- **Frontend:** React 19 + Vite + TypeScript
- **Styling:** Tailwind CSS (modern dark-mode design system)
- **Backend:** Python 3.11+ with FastAPI
- **NLP & Information Retrieval:**
  - **spaCy (`en_core_web_sm`)**: Unicode text cleaning, sentence segmentation, named entity recognition (PERSON, ORG, GPE, LOC, DATE, MONEY, QUANTITY), and checkable claim extraction.
  - **Sentence Transformers (`all-MiniLM-L6-v2`)**: Dense semantic embeddings and cosine similarity ranking.
  - **Scikit-learn**: Fallback vectorization and cosine similarity evaluation.
- **Phase 4 Real-Time Cross-Source Intelligence:**
  - **Multi-Angle Query Generation:** Automatically produces base claims, IFCN fact-check queries, official agency requests, and temporal constraint queries.
  - **Recency & Timeline Engine (`recency_analysis.py`):** Compares event timestamps vs publication dates to expose out-of-context resurfaced archival stories and chronological progression.
  - **Source Diversity & Syndication Clustering (`source_diversity.py`):** Distinguishes primary repositories from secondary wire reports, clusters copycat blog syndications, and discounts single-wire dependencies.
  - **Cross-Source Contradiction Engine (`claim_verifier.py`):** Detects numerical and factual conflicts between opposing sources and reveals selectively omitted caveats.
- **Phase 5 Multimodal Analysis:**
  - Magic-byte validation and secure temporary staging for images, video, and audio.
  - EasyOCR extraction, OpenCV frame subsampling, Whisper-Tiny speech-to-text transcription.
- **Phase 6 Persistent History & Telemetry Dashboard:**
  - **SQLAlchemy ORM Model (`AnalysisHistory`):** Persists all completed investigations into local SQLite with full evidence trees, timeline data, contradictions, forensics, and metadata without storing raw binary payloads.
  - **Live Database-Backed Dashboard:** Aggregate metrics (total investigations, supported/misleading/unverified counts, average confidence, 14-day activity trend, verdict distribution, multimodal channel breakdown) computed directly from SQLite records.
  - **Search & Pagination:** `GET /api/history` with multi-field search (claim, summary, OCR text, transcript), verdict and modality filtering, date ranges, sorting, and `DELETE /api/history/{id}` record removal.
  - **Forensic PDF Dossier Export (`pdf_export.py`):** ReportLab vector PDF generator with dynamic `NumberedCanvas` (Page X of Y), structured claim evaluation, color-coded verdict badges, clickable citations, and investigative disclaimers.
- **Phase 7 Explainable AI & Claim-Level Evidence Verification:**
  - **Claim Extraction & Segmentation (`text_analysis.py`):** Splits multi-paragraph text, article URLs, or transcripts into verifiable claims with exact `source_location` (Paragraph X, Sentence Y), named entity recognition, and filtering of opinions, predictions, satire, questions, and commands.
  - **Claim-Level Evidence Verification (`claim_verifier.py`):** Verifies each individual claim independently, classifying stance into Supporting, Contradicting, or Contextual, with key quote extraction and source attribution.
  - **Evidence Quality Assessment:** Transparent evaluation across 5 dimensions: Source Authority (Wire/Institutional vs Blogs), Directness, Recency, Independence (discounting single-wire copies), and Consensus.
  - **Deterministic Evidence Assessment Score:** Calibrated 0–100 score reflecting evidence quality and multi-source corroboration; absence of evidence strictly yields Unverified / Insufficient Evidence, never false.
  - **Plain-English Grounded Explanation (XAI):** Concise synthesis grounded strictly in retrieved sources with verified citations, identifying what is confirmed, disputed, and unresolved. Graceful fallback when LLMs are offline or disabled.
  - **Endpoints:** `POST /api/claims/extract`, `POST /api/claims/verify`, `GET /api/history/{id}/claims`.
  - **Interactive Frontend Audit:** Expandable claim cards with verdict badges, evidence quality meters, source excerpts with direct links, and a pre-verification claim review modal.
- **Evidence & News Retrieval:**
  - Multi-provider support via environment variables: `mock` (offline deterministic fixtures), `duckduckgo`, `tavily`, `serper`, `newsapi`, or `none`.
  - Stance classification into Supporting, Contradicting, and Contextual evidence with explainable notes.
- **Secure Web Scraping:**
  - Strict SSRF (Server-Side Request Forgery) protection rejecting loopback, RFC1918 private networks, link-local, and multicast destinations with DNS pre-validation.
  - HTML content extraction with BeautifulSoup, timeouts, redirect limits, and payload size bounds.
- **Data Validation & Settings:** Pydantic v2 & Pydantic-Settings
- **Database Abstraction:** SQLAlchemy 2.0 (SQLite for local development, seamlessly compatible with PostgreSQL for production)
- **Testing:** Pytest with HTTPX TestClient (105 unit/integration tests) & Vitest with Testing Library (17 unit tests)

---

## 📁 Project Directory Structure

```
TruthLens_final/
├── .gitignore                          # Root ignore rules for node_modules, venv, .env, DBs
├── README.md                           # Comprehensive documentation & Windows run guide
│
├── backend/                            # FastAPI backend service
│   ├── .env.example                    # Environment configuration template
│   ├── .env                            # Local environment configuration
│   ├── .gitignore                      # Python/FastAPI specific ignore rules
│   ├── requirements.txt                # Core backend dependencies (FastAPI, spaCy, Sentence-Transformers)
│   ├── app/
│   │   ├── __init__.py                 # Package initialization & versioning
│   │   ├── main.py                     # FastAPI app, CORS, error handling, router inclusion
│   │   ├── config.py                   # Pydantic BaseSettings loading from .env
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── router.py               # Central API router mounting /api and /api/v1
│   │   │   └── v1/
│   │   │       ├── __init__.py
│   │   │       └── endpoints/
│   │   │           ├── __init__.py
│   │   │           ├── health.py       # Health check endpoint (/api/health & /api/v1/health)
│   │   │           ├── analyze.py      # POST /api/analyze/{text,url,image,video,audio}
│   │   │           └── history.py      # GET/DELETE /api/history, /stats, and /{id}/report PDF
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   └── errors.py               # Centralized exception handlers & uniform JSON error schema
│   │   ├── db/
│   │   │   ├── __init__.py
│   │   │   ├── session.py              # SQLAlchemy engine, session maker, init_db() table bootstrap
│   │   │   ├── base.py                 # Declarative Base registry
│   │   │   └── models.py               # AnalysisHistory database model
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── health.py               # Pydantic validation schemas for health responses
│   │   │   └── analysis.py             # Pydantic models for claim extraction, evidence, and verdicts
│   │   └── services/                   # Modular domain service engines
│   │       ├── __init__.py
│   │       ├── text_analysis.py        # Text cleaning, NER, claim extraction & embeddings
│   │       ├── news_search.py          # Evidence retrieval (Mock, DuckDuckGo, Tavily, Serper)
│   │       ├── url_analysis.py         # Secure SSRF-protected URL fetching & BeautifulSoup extraction
│   │       ├── claim_verifier.py       # Evidence comparison, verdict scoring & report synthesis
│   │       ├── report_history.py       # Fact-check persistence, search/filter, and dashboard telemetry
│   │       ├── pdf_export.py           # ReportLab forensic PDF generation with clickable URLs
│   │       ├── image_analysis.py       # Image OCR & EXIF manipulation metadata
│   │       ├── audio_analysis.py       # Audio note speech-to-text transcription
│   │       └── video_analysis.py       # Keyframe extraction & temporal analysis
│   └── tests/
│       ├── __init__.py
│       ├── conftest.py                 # Pytest TestClient fixtures
│       ├── test_health.py              # Health check & custom error handling tests
│       ├── test_nlp_engine.py          # NLP cleaning, NER, claim extraction, and stance tests
│       ├── test_url_analysis.py        # SSRF security, IP validation, and HTML extraction tests
│       ├── test_api_endpoints.py       # Integration tests for /api/analyze endpoints
│       ├── test_phase4_verification.py # Cross-source contradictions, timeline & diversity tests
│       ├── test_media_analysis.py      # Image, video, and audio multimodal tests
│       └── test_history_and_dashboard.py # Persistent history, deletion, PDF export & stats tests
│
└── frontend/                           # React + Vite + TypeScript frontend
    ├── .env.example                    # Frontend environment template
    ├── .env                            # Local frontend environment
    ├── .gitignore                      # Node/Vite specific ignore rules
    ├── index.html                      # HTML entry template
    ├── package.json                    # Frontend dependencies & scripts
    ├── postcss.config.js               # PostCSS configuration for Tailwind CSS
    ├── tailwind.config.js              # Tailwind CSS design system configuration
    ├── tsconfig.json                   # Root TypeScript project references
    ├── tsconfig.app.json               # Frontend application TypeScript settings
    ├── tsconfig.node.json              # Vite config TypeScript settings
    ├── vite.config.ts                  # Vite build config with /api reverse proxy & Vitest
    └── src/
        ├── App.tsx                     # Main dashboard coordinator with real backend integration
        ├── main.tsx                    # React DOM root entry point
        ├── index.css                   # Tailwind directives & global styling
        ├── api/
        │   ├── client.ts               # Health API client
        │   └── service.ts              # Production API service for claims, media, history & PDF
        ├── components/
        │   ├── Header.tsx              # Top navigation bar with live status indicator
        │   ├── Sidebar.tsx             # Collapsible sidebar with navigation & recent verifications
        │   ├── Composer.tsx            # Multimodal chat composer with validation & upload preview
        │   ├── ChatMessageBubble.tsx   # Message bubbles displaying verified findings & dossiers
        │   ├── VerificationResultView.tsx # Full forensic verification dossier view with PDF export
        │   ├── DashboardView.tsx       # Live intelligence telemetry dashboard with SVG charts
        │   ├── HistoryView.tsx         # Searchable & filterable history archive with delete modal
        │   ├── EvidencePanel.tsx       # Filterable retrieved evidence citations
        │   ├── EvidenceCard.tsx        # Source card with copyable URL
        │   ├── ConfidenceScore.tsx     # Certainty index progress bar & insufficient evidence badge
        │   ├── VerdictBadge.tsx        # Neutral accessible verdict badges
        │   ├── UrlPreviewCard.tsx      # Target domain preview & SSRF warning display
        │   ├── FilePreview.tsx         # Media attachment chip & file size validation
        │   ├── AnalysisProgress.tsx    # Multi-stage investigation progress indicator
        │   ├── WelcomeScreen.tsx       # Investigation prompts & hero introduction
        │   ├── AboutView.tsx           # Methodology and 4-pillar verification architecture
        │   ├── SettingsModal.tsx       # Theme toggle, backend telemetry & cache reset
        │   └── ThemeToggle.tsx         # Light/Dark mode switcher
        ├── data/
        │   └── demoData.ts             # Isolated sample demonstration dossiers
        └── types/
            └── index.ts                # TypeScript interfaces matching backend schemas
```

---

## 🚀 Windows Setup & Run Instructions

### Prerequisites
- **Python 3.11+** (Verify with `py --version` or `python --version`)
- **Node.js 18+ & npm** (Verify with `node -v` and `npm -v`)
- **PowerShell** or **Command Prompt**

---

### Step 1: Backend Setup & Run (FastAPI)

1. Open PowerShell and navigate to the backend directory:
   ```powershell
   cd c:\ibm_bob\TruthLens_final\backend
   ```

2. Create and activate a Python virtual environment:
   ```powershell
   py -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
   *(If script execution is restricted, run: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`)*

3. Install backend dependencies and spaCy language model:
   ```powershell
   pip install -r requirements.txt
   python -m spacy download en_core_web_sm
   ```

4. Create your local environment file (if not already created):
   ```powershell
   Copy-Item .env.example .env
   ```

5. Run the backend development server:
   ```powershell
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

6. Verify the backend:
   - Interactive Swagger Docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
   - Health check endpoint: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
   - Analyze Text endpoint: `POST http://127.0.0.1:8000/api/analyze/text`
   - Analyze URL endpoint: `POST http://127.0.0.1:8000/api/analyze/url`

---

### Step 2: Frontend Setup & Run (React + Vite)

1. Open a **new** PowerShell window and navigate to the frontend directory:
   ```powershell
   cd c:\ibm_bob\TruthLens_final\frontend
   ```

2. Install dependencies:
   ```powershell
   npm install
   ```

3. Start the Vite development server:
   ```powershell
   npm run dev
   ```

4. Open your browser:
   - Web App: [http://localhost:5173](http://localhost:5173)

---

## 🧪 Verification & Testing

### Backend Automated Tests
Execute the full Pytest suite:
```powershell
cd c:\ibm_bob\TruthLens_final\backend
.\venv\Scripts\pytest -v
```
**Test Coverage (58 passed):**
- **Health & Root Endpoints (`test_health.py`):** System health probe, SQLite persistence check, standardized error formats.
- **NLP & Claim Extraction Engine (`test_nlp_engine.py`):** Text cleaning, spaCy entity extraction, subjective statement filtering, Sentence Transformers semantic ranking, stance attribution.
- **SSRF Security & URL Scraping (`test_url_analysis.py`):** Loopback, link-local, and RFC1918 private network blocking, BeautifulSoup HTML parsing, and scheme security.
- **Endpoints Integration (`test_api_endpoints.py`):** End-to-end `POST /api/analyze/text` and `POST /api/analyze/url`.
- **Cross-Source & Timeline Intelligence (`test_phase4_verification.py`):** Multi-angle query generation, chronological timeline reconstruction, syndication copycat clustering, single-wire discounting, cross-source contradiction detection.
- **Multimodal Media Analysis (`test_media_analysis.py`):**
  - Magic-byte structural signature validation for JPEG, PNG, WEBP, MP4, MOV, WAV.
  - Image OCR claim extraction, EXIF metadata detection, and insufficient-evidence behavior for textless images.
  - Video OpenCV keyframe sampling at intervals, frame OCR, and duration bounds.
  - Audio speech-to-text transcription, duration enforcement, and human-in-the-loop review.
  - Media cache retrieval (`GET /api/analyze/media/{id}`) and 404 error handling.
- **Persistent History & Analytics Dashboard (`test_history_and_dashboard.py`):**
  - Database persistence of verification responses into `AnalysisHistory` records.
  - Search, verdict filtering, modality filtering, date ranges, and pagination (`GET /api/history`).
  - Single analysis dossier lookup and 404 responses (`GET /api/history/{id}`).
  - Permanent record deletion (`DELETE /api/history/{id}`).
  - Live aggregate database metrics calculation (`GET /api/history/stats`).
  - ReportLab PDF generation with clickable hyperlinks, disclaimers, and numbered pages (`GET /api/history/{id}/report`).
  - Auto-persistence across text, URL, image, video, and audio pipelines.

### Frontend Automated Tests & Linting
Run component interaction tests with Vitest:
```powershell
cd c:\ibm_bob\TruthLens_final\frontend
npm test
```
**Test Coverage (17 passed):**
- Verdict badge types and neutral status indicators.
- Confidence score calculation and "Not enough evidence to score" fallback.
- URL format validation and UrlPreviewCard interaction.
- Multimodal file upload preview and removal handlers.
- Evidence card detail rendering and source URL clipboard copying.
- Sidebar navigation, new investigation sessions, and mobile drawer toggles.
- Recency warning banners and chronological reporting timelines.
- Source diversity metrics and syndication cluster indicators.
- Primary authority badges, stance explanations, and syndication copy tags.
- Media provenance metadata, extracted OCR text, and speech-to-text transcripts.
- Timestamped keyframe observations, visual forensics, and processing limitation advisories.
- Sidebar navigation to Telemetry Dashboard tab.
- VerificationResultView "Download PDF Dossier" button and trigger handling.
- HistoryView database query, search filter, and delete confirmation modal.
- DashboardView live telemetry cards, verdict breakdown, and multimodal channel breakdown.
- Step 9 AI Evaluation & Benchmark dashboard with KPI cards, confusion matrix, per-class metrics table, and test cases explorer.
- Step 9 Sidebar AI Benchmark navigation button and tab switching.

Run code quality linting:
```powershell
npm run lint
```

Verify TypeScript compilation and Vite bundling:
```powershell
npm run build
```

---

## ⚙️ Environment Variables Reference

| Variable | Description | Default / Example |
|---|---|---|
| `SEARCH_PROVIDER` | Evidence search provider (`mock`, `duckduckgo`, `tavily`, `serper`, `newsapi`, `none`) | `mock` |
| `TAVILY_API_KEY` | Optional API key for Tavily AI search | `""` |
| `SERPER_API_KEY` | Optional API key for Google Serper search | `""` |
| `NEWSAPI_KEY` | Optional API key for NewsAPI.org | `""` |
| `LLM_PROVIDER` | Optional LLM provider (`none`, `gemini`, `openai`) | `none` |
| `GEMINI_API_KEY` | Optional Google Gemini API key | `""` |
| `OPENAI_API_KEY` | Optional OpenAI API key | `""` |
| `EMBEDDING_MODEL_NAME` | Sentence Transformers embedding model | `all-MiniLM-L6-v2` |
| `SPACY_MODEL_NAME` | spaCy model for linguistic processing | `en_core_web_sm` |
| `DATABASE_URL` | SQLite (dev) or PostgreSQL (prod) connection string | `sqlite:///./truthlens.db` |
| `URL_REQUEST_TIMEOUT_SECONDS` | Maximum timeout when fetching external web pages | `10` |
| `MAX_URL_CONTENT_BYTES` | Maximum payload size for fetched web pages | `5242880` (5MB) |
| `MAX_REDIRECTS` | Maximum redirects allowed before termination | `5` |
| `MAX_IMAGE_SIZE_BYTES` | Maximum allowed image upload size | `10485760` (10MB) |
| `MAX_VIDEO_SIZE_BYTES` | Maximum allowed video upload size | `52428800` (50MB) |
| `MAX_AUDIO_SIZE_BYTES` | Maximum allowed audio upload size | `26214400` (25MB) |
| `MAX_VIDEO_DURATION_SECONDS` | Maximum allowed video playback duration | `120` (2 minutes) |
| `MAX_AUDIO_DURATION_SECONDS` | Maximum allowed audio recording duration | `180` (3 minutes) |
| `OCR_ENGINE` | Optical character recognition engine | `easyocr` |
| `STT_ENGINE` | Speech-to-text engine | `whisper-tiny` |
| `VIDEO_SAMPLE_INTERVAL_SECONDS`| Temporal spacing between sampled video keyframes | `3.0` |
| `MAX_VIDEO_FRAMES_SAMPLED` | Upper bound of keyframes processed per video | `10` |
| `RATE_LIMIT_ENABLED` | Enable sliding-window in-memory rate limiting | `true` |
| `RATE_LIMIT_GENERAL_PER_MINUTE` | General endpoint rate limit per client IP | `60` |
| `RATE_LIMIT_HEAVY_PER_MINUTE` | Heavy analysis & report export rate limit per IP | `20` |
| `SECURITY_HEADERS_ENABLED` | Injects CSP, X-Frame-Options, nosniff headers | `true` |
| `HSTS_ENABLED` | Injects Strict-Transport-Security (production HTTPS) | `false` |
| `MAX_CONCURRENT_MEDIA_JOBS` | Bounded semaphore for concurrent OCR/STT tasks | `3` |

---

## 🗺️ Project Phases

- [x] **Phase 1: Project Foundation**
  - Clean repository layout with frontend/backend separation
  - FastAPI server with health check (`/api/health`) and SQLite database engine (PostgreSQL ready)
  - Standardized Pydantic models and centralized error handling
  - React + Vite + TypeScript + Tailwind CSS dashboard with live API health probe
- [x] **Phase 2: Complete Professional Frontend UI**
  - Modern cybersecurity & investigative-news UI aesthetic (navy/charcoal with cyan/teal accents)
  - Full application layout: Collapsible Sidebar, Welcome Screen, Multimodal Composer, Chat Stream
  - Multimodal input handling: text claims, URLs, image/video/audio upload previews with size validation
  - Complete verification results view: neutral Verdict Badges, Confidence Score (0-100 or null), Evidence Panel with copyable URLs, analytical breakdown, limitations & recommended actions
  - Isolated demonstration data clearly labeled ("Sample report — not a live verification")
  - Light/Dark theme toggle, investigation history archive, and settings modal
  - Comprehensive Vitest unit test suite (0 lint errors, 0 build warnings)
- [x] **Phase 3: NLP-Powered Text & URL Fact-Checking Engine**
  - NLP pipeline: text cleaning, spaCy sentence segmentation, named entity recognition, checkable claim extraction
  - Sentence Transformers (`all-MiniLM-L6-v2`) semantic embeddings and cosine similarity ranking
  - Multi-provider evidence search engine (Mock fixtures, DuckDuckGo, Tavily, Serper)
  - Strict SSRF protection and BeautifulSoup article extraction for URLs
  - Evidence-based stance categorization and calibrated assessment confidence scoring
  - FastAPI endpoints: `POST /api/analyze/text` and `POST /api/analyze/url`
- [x] **Phase 4: Real-Time News Verification & Cross-Source Evidence Analysis**
  - Cross-Source Intelligence: multi-angle query generation for accredited news and fact-check registries
  - Temporal Recency Engine: publication date vs event date comparison, resurfaced archival story alerts
  - Source Diversity & Syndication Clustering: primary authority weighting, wire copy discounting
  - Cross-Source Contradictions: factual conflict matrix and omitted context identification
- [x] **Phase 5: Multimodal Misinformation Analysis (Image, Video, Audio)**
  - Magic-byte validation, format checking (JPEG, PNG, WEBP, MP4, MOV, WAV, MP3, M4A), and secure tempfile management
  - Image OCR analysis (`easyocr`), EXIF digital metadata signals, and textless image insufficient-evidence behavior
  - Video keyframe temporal subsampling (`opencv-python-headless`), on-screen caption OCR, and duration bounds
  - Audio speech-to-text transcription, human-in-the-loop review, and spoken claim fact-checking
  - New endpoints: `POST /api/analyze/image`, `POST /api/analyze/video`, `POST /api/analyze/audio`, `GET /api/analyze/media/{analysis_id}`
  - Full frontend integration in chat composer and forensic verification dossier cards
- [x] **Phase 6: Analysis History, Saved Reports & User Dashboard**
  - Persistent SQLite storage via SQLAlchemy ORM (`AnalysisHistory`), ensuring non-binary privacy and zero payload loss
  - Live database-backed metrics dashboard: total counts, verdict ratios, modality breakdown, and 14-day temporal activity trend
  - Multi-parameter history query with pagination, text search, verdict/modality filters, date ranges, and individual deletion
  - ReportLab vector PDF export (`GET /api/history/{id}/report`) with dynamic `NumberedCanvas`, color-coded badges, and clickable source links
- [x] **Phase 7: Explainable AI and Claim-Level Evidence Verification**
  - Claim extraction & segmentation with source location tracking (`Paragraph X, Sentence Y`, media timestamps, or OCR lines)
  - Statement verifiability classification: filters questions, opinions, future predictions, commands, satire, and vague fragments with explicit `unverifiable_reason`
  - Evidence relationship classification: categorizes retrieved sources into Supporting, Contradicting, Contextual, and Insufficient
  - Transparent evidence quality assessment matrix: Source Authority (Wire/Institutional vs Blogs), Directness, Recency, Independence, Consensus, and Overall Quality
  - Deterministic Evidence Assessment Score (0–100) and qualitative strength labels; absence of evidence strictly yields Unverified / Insufficient Evidence, never falsity
  - Grounded plain-English synthesis (XAI) citing accredited publishers, key quotes, source URLs, and open investigative questions; LLM integration with strict citation verification and deterministic fallback
  - New endpoints: `POST /api/claims/extract`, `POST /api/claims/verify`, `GET /api/history/{id}/claims`
  - Forensic PDF export with dedicated Claim-by-Claim Evidence Audit table
  - Expandable Claim Breakdown cards with source links and pre-verification interactive claim review modal
- [x] **Phase 8: Security Hardening, Performance Optimization & Reliability Testing**
  - **Comprehensive Security Audit Matrix:** Concrete threat models, remediation, and regression validations documented.
  - **Hardened Anti-SSRF:** Blocks private networks, loopback (`127.0.0.1`, `::1`), link-local metadata (`169.254.169.254`), cloud metadata endpoints (`metadata.google.internal`, `100.100.100.200`), alternative IP notations (hex `0x7f000001`, octal `0177.0.0.1`, dword decimal `2130706433`, IPv4-mapped IPv6 `::ffff:127.0.0.1`), and restricted domains (`.local`, `.internal`, `.localhost`).
  - **Redirect Re-Validation & Memory DoS Prevention:** HTTP client disables automatic redirects; custom redirect loop re-verifies destination IP on each hop up to `MAX_REDIRECTS`. Response bodies are fetched via chunked streaming with strict size enforcement (`MAX_URL_CONTENT_BYTES = 5MB`) and immediate non-HTML rejection.
  - **Defensive Security Headers:** `SecurityHeadersMiddleware` injecting `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`, and optional `HSTS`.
  - **Sliding-Window Rate Limiting:** Thread-safe in-memory rate limiter with distinct quotas (60 req/min general, 20 req/min heavy analysis/PDF generation) returning standard `429 Too Many Requests` with `Retry-After`.
  - **Media Forensics & Decompression Bomb Defense:** Magic-byte validation, PIL `Image.MAX_IMAGE_PIXELS = 50_000_000` protection, restricted temporary file permissions (`0o600`), and guaranteed cleanup via context manager.
  - **Connection Pooling & Performance Optimization:** Singleton keepalive HTTP connection pool (`httpx.AsyncClient`) with connection reuse; database `pool_pre_ping=True` and explicit indexes on `AnalysisHistory` (`created_at`, `verdict`, `input_type`, `status`).
  - **Provider Downtime Resilience:** Graceful fallback to verified baseline fixtures when external search providers (Tavily, DuckDuckGo) time out or encounter network failures, preventing unhandled exceptions.
  - **Observability & Subsystem Readiness:** Enhanced `/api/health` checking database connectivity, search provider readiness, NLP engine state, temporary storage permissions, and rate limiter telemetry. Request tracing middleware logging execution time and attaching `X-Request-ID` and `X-Response-Time-Ms`.
  - **Test Suite:** 105 backend tests passing (100% pytest pass rate across 10 test modules), 17 frontend tests passing (100% vitest pass rate), 0 build errors.
- [x] **Phase 9: AI Evaluation, Accuracy Metrics & Benchmarking**
  - **Curated Gold Benchmark Dataset (`benchmark_dataset.json`):** 28 real-world fact-checked test cases across 4 standard classes (`supported`, `misleading`, `contradicted`, `unverified`) with authoritative reference sources (NASA, Reuters, WHO, AP, NOAA, CDC, Scienceline), dates, topics, and explicit provenance. Spans time-sensitive breaking events, subjective opinions/unverifiable statements, numerical falsifications, and multiple modalities (text claims, article URLs, image OCR, audio transcripts).
  - **Reproducible Evaluation Runner (`runner.py`):** Configurable execution engine supporting offline deterministic fixtures (100% reproducible without external API quotas) and live search modes, async concurrency lock preventing race conditions, and error-resilient exception wrapping per test item.
  - **Scikit-Learn Classification Metrics (`metrics.py`):** Calculates accuracy, macro/per-class precision, recall, F1-score, support counts, and true/false positive/negative matrices strictly from test outputs.
  - **Standardized Confusion Matrix:** 4x4 matrix representation mapping true labels against model predictions with heat-mapped visual display in the frontend.
  - **Uncertainty Calibration & Abstention Analysis:** Brier score loss calculation (`brier_score_loss`) comparing confidence probability to correctness, abstention rate tracking, and high-confidence error rate (verdicts with ≥80% confidence that were incorrect). Unverifiable statements correctly yield abstentions without false penalties.
  - **Evidence Attributability & Grounding:** Valid citation URL rate (100.0% RFC-valid links), zero citation hallucination rate (strictly 0.0% ungrounded sources), multi-source corroboration rate (≥2 sources), and syndication echo detection rate.
  - **Independent Multimodal Evaluation:** Per-modality metrics for text claims, URLs, images, and audio, explicitly marking unrepresented modalities as `NOT EVALUATED`.
  - **Run-to-Run Comparative Telemetry (`comparator.py`):** Side-by-side comparative analysis between two evaluation runs, tracking metric deltas, improved vs regressed test cases, per-class F1 deltas, and automated comparative summary verdicts.
  - **Dossier Export Serializers:** Standardized JSON (`export_run_to_json`) and CSV (`export_run_to_csv`) exports via REST APIs and 1-click dashboard buttons.
  - **Interactive Frontend Evaluation View (`EvaluationView.tsx`):** Dedicated "AI Benchmark" dashboard in the sidebar with live run trigger, KPI metric cards, interactive confusion matrix, per-class performance table, modality coverage cards, test case explorer with multi-parameter filters and "Verify in Chat" drill-down, and a run-to-run comparison drawer.
  - **REST API Endpoints:** `POST /api/evaluation/run`, `GET /api/evaluation/runs`, `GET /api/evaluation/runs/{id}`, `GET /api/evaluation/runs/{id}/results`, `GET /api/evaluation/runs/{id}/export`, `GET /api/evaluation/compare`.
  - **Automated Test Suite (`test_step9_evaluation_benchmarking.py`):** 14 automated tests validating dataset schema integrity, metric computations, Brier score calibration, evidence quality, runner execution, export serialization, comparative analysis, and all REST endpoints.
- [x] **Phase 10: UX, Accessibility, Responsiveness & Error Recovery**
  - **First-Time User Onboarding Guide (`OnboardingModal.tsx`):** Interactive, accessible 4-step modal tour introducing the platform's multi-source fact-checking mission, supported investigation modalities (Text, URLs, Image OCR, Video keyframes, Audio STT), claim segmentation, calibrated verdict interpretation, and responsible verification practices. Explicitly teaches users the critical epistemic distinction: **"Insufficient Evidence" does NOT mean false**. Skippable and persisted in `localStorage`. Reopenable anytime from Sidebar ("Platform Guide & Tour"), Settings Modal ("Launch Guide"), or Top Navigation Bar Help icon.
  - **WCAG 2.2 AA Accessibility Polish:**
    - Skip-to-content accessible anchor (`#main-workspace`) enabling immediate keyboard navigation without tabbing through the sidebar.
    - Semantic heading hierarchy and `role="dialog"` / `aria-modal="true"` / `aria-labelledby` across all modals.
    - Screen reader announcements region (`aria-live="polite"`, `aria-atomic="true"`) dynamically reporting status updates, query starts, completions, and error alerts.
    - High contrast visible focus styling (`:focus-visible`) across all interactive buttons, links, inputs, and toggles.
    - Color-independent verdict badges (`VerdictBadge.tsx`) pairing distinct iconography (checkmark, alert triangle, X-circle, question circle) and clear textual labels alongside colors.
    - System-level motion reduction (`@media (prefers-reduced-motion: reduce)`) disabling pulse/spin animations for users with vestibular sensitivities.
  - **Mobile & Tablet Responsiveness:**
    - Responsive collapsible mobile sidebar with slide-in drawer and backdrop overlay.
    - Horizontal table overflow wrappers (`overflow-x-auto`) across benchmark cases, audit matrices, confusion matrix, and historical records.
    - Touch-friendly minimum target sizes (≥44px) across navigation elements and action buttons.
  - **Honest Pipeline Feedback & Real-Time Loading Indicators:**
    - Completely eliminated fake percentage timers and simulated completion delays in `AnalysisProgress.tsx`.
    - Indeterminate, honest multi-stage tracking displaying active pipeline actions: Multi-Source Registry Grounding, Claim Extraction & Semantic Alignment, Evidence Stance Evaluation, and Calibrated Verdict Synthesis.
    - In-flight spinner on the composer Analyze button preventing accidental duplicate submissions.
  - **Graceful Error Recovery & Input Preservation:**
    - On backend/network errors or timeouts, user input (query text and uploaded media files) is strictly preserved rather than discarded.
    - Error message bubbles provide an immediate 1-click **"Retry Investigation"** action and an **"Edit in Composer"** button to restore failed queries into the composer for prompt refinement.
    - Empty inputs trigger inline validation warnings without silent failures.
    - Oversized media (>10MB images, >50MB videos, >20MB audio) and unsupported file formats trigger descriptive inline warnings while retaining other valid files.
    - Confirmation dialogs protect against accidental data loss ("Confirm Reset" prompt before clearing active conversations in SettingsModal).
  - **Updated Version Branding & Tab Titles:**
    - All platform badges updated to `v1.0.0 • Evaluation & XAI Ready / Production Capstone`.
    - Dynamic top navigation header displays accurate titles for all routes (`Claim Investigation Chamber`, `Investigative Intelligence Dashboard`, `Verification Dossier Archive`, `AI Evaluation & Accuracy Benchmarks`, `Platform Methodology & Standards`).
  - **Automated Test Suite Expansion:**
    - Expanded Vitest frontend suite from 17 to 22 tests (100% pass rate).
    - Preserved 105/105 passing backend pytest tests with 0 regressions.
