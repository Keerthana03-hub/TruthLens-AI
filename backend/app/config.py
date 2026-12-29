"""
Application configuration management using Pydantic Settings.
Reads environment variables from .env file or system environment.
"""

from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration settings for TruthLens AI Backend."""

    PROJECT_NAME: str = "TruthLens AI"
    VERSION: str = "0.3.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    # Server settings
    BACKEND_HOST: str = "127.0.0.1"
    BACKEND_PORT: int = 8000

    # CORS settings (comma-separated list of allowed origins)
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database URL: SQLite for development, PostgreSQL-ready format
    DATABASE_URL: str = "sqlite:///./truthlens.db"

    # Search Provider: 'mock' (offline test/demo), 'tavily', 'serper', 'newsapi', 'duckduckgo', 'none'
    SEARCH_PROVIDER: str = "duckduckgo"
    TAVILY_API_KEY: str = ""
    SERPER_API_KEY: str = ""
    NEWSAPI_KEY: str = ""
    BING_API_KEY: str = ""

    # Optional LLM Provider: 'none' (deterministic heuristic evidence verification), 'gemini', 'openai'
    LLM_PROVIDER: str = "none"
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""

    # NLP & Semantic Retrieval Settings
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    SPACY_MODEL_NAME: str = "en_core_web_sm"

    # URL Scraping & SSRF Protection Settings
    URL_REQUEST_TIMEOUT_SECONDS: int = 10
    MAX_URL_CONTENT_BYTES: int = 5242880  # 5 MB
    MAX_REDIRECTS: int = 5

    # Media Forensics & Multimodal Analysis Settings (Phase 5)
    MAX_IMAGE_SIZE_BYTES: int = 15728640  # 15 MB
    MAX_VIDEO_SIZE_BYTES: int = 52428800  # 50 MB
    MAX_AUDIO_SIZE_BYTES: int = 26214400  # 25 MB
    MAX_VIDEO_DURATION_SECONDS: int = 180
    MAX_AUDIO_DURATION_SECONDS: int = 300
    OCR_ENGINE: str = "easyocr"
    STT_ENGINE: str = "whisper"
    WHISPER_MODEL_NAME: str = "openai/whisper-tiny"
    VIDEO_SAMPLE_INTERVAL_SECONDS: float = 3.0
    MAX_VIDEO_FRAMES_SAMPLED: int = 10

    # Security & Optimization Settings (Step 8)
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_GENERAL_PER_MINUTE: int = 60
    RATE_LIMIT_HEAVY_PER_MINUTE: int = 20
    SECURITY_HEADERS_ENABLED: bool = True
    HSTS_ENABLED: bool = False
    MAX_CONCURRENT_MEDIA_JOBS: int = 3

    @property
    def cors_origins(self) -> List[str]:
        """Convert comma-separated origin string into list of strings."""
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
