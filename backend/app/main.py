"""
TruthLens AI - Backend Application Entry Point (Step 8 Hardened).
Configures FastAPI application, security headers, in-memory rate limiting,
request logging & tracing, CORS middleware, error handlers, and route definitions.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import settings
from app.core.errors import register_exception_handlers
from app.core.http_client import close_shared_http_client
from app.core.logging import RequestLoggingMiddleware
from app.core.security import SecurityHeadersMiddleware, RateLimitMiddleware
from app.db.session import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager for startup initialization and graceful shutdown."""
    # Startup: ensure database schema is initialized and migrated
    init_db()
    yield
    # Shutdown: gracefully close shared HTTP connection pool
    await close_shared_http_client()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="TruthLens AI Backend - Fact-Checking & Misinformation Detection Platform API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# 1. Rate Limiting Middleware (innermost of security layer)
app.add_middleware(RateLimitMiddleware)

# 2. Defensive Security Headers Middleware
app.add_middleware(SecurityHeadersMiddleware)

# 3. Request Tracing and Structured Logging Middleware
app.add_middleware(RequestLoggingMiddleware)

# 4. Cross-Origin Resource Sharing (CORS) Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register centralized error and exception handlers
register_exception_handlers(app)

# Include central API router with prefix /api
app.include_router(api_router, prefix="/api")


@app.get("/", tags=["Root"])
async def root():
    """Root entry point providing API overview and interactive docs links."""
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "docs_url": "/docs",
        "health_check": "/api/health",
    }
