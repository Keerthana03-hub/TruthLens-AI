"""
Central API router.
Aggregates versioned route modules and mounts endpoints under uniform prefixes.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import health, analyze, history, claims, evaluation

# Central API Router mounted under /api
api_router = APIRouter()

# Mount health endpoint under /api/health directly
api_router.include_router(health.router, tags=["Health"])

# Mount analysis endpoints under /api directly
api_router.include_router(analyze.router, tags=["Analysis"])

# Mount history and dashboard endpoints under /api directly
api_router.include_router(history.router, tags=["History"])

# Mount claim-level extraction and verification endpoints under /api directly
api_router.include_router(claims.router, tags=["Claims"])

# Mount AI evaluation and benchmarking endpoints under /api directly
api_router.include_router(evaluation.router, tags=["Evaluation"])

# Version 1 Router mounted under /api/v1
v1_router = APIRouter()
v1_router.include_router(health.router, tags=["Health"])
v1_router.include_router(analyze.router, tags=["Analysis"])
v1_router.include_router(history.router, tags=["History"])
v1_router.include_router(claims.router, tags=["Claims"])
v1_router.include_router(evaluation.router, tags=["Evaluation"])

api_router.include_router(v1_router, prefix="/v1")
