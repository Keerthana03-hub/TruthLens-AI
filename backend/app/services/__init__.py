"""
TruthLens AI - Business Logic & Domain Services Layer.

Services:
- text_analysis: NLP text cleaning, entity recognition, claim extraction, and embeddings
- news_search: Multi-provider evidence search (Tavily, DuckDuckGo, Serper, Mock)
- url_analysis: SSRF-protected secure webpage fetching and article extraction
- claim_verifier: Evidence comparison, stance classification, and confidence scoring
- report_history: Session and report persistence (Phase 2+)
"""

from app.services import text_analysis, news_search, url_analysis, claim_verifier

__all__ = ["text_analysis", "news_search", "url_analysis", "claim_verifier"]
