"""
Pydantic schemas for health check and system status responses.
"""

from typing import Dict, Optional
from pydantic import BaseModel, Field


class ServiceHealthInfo(BaseModel):
    """Health information for a specific dependency/subsystem."""

    status: str = Field(..., description="Operational status: 'healthy', 'degraded', or 'unhealthy'")
    message: Optional[str] = Field(None, description="Detailed diagnostic or error message")


class HealthCheckResponse(BaseModel):
    """Schema for the main application health check endpoint."""

    status: str = Field(..., description="Overall health state: 'healthy' or 'unhealthy'")
    app_name: str = Field(..., description="Application title")
    version: str = Field(..., description="Application semantic version")
    environment: str = Field(..., description="Current environment (development, staging, production)")
    timestamp: str = Field(..., description="ISO 8601 UTC timestamp of the health check")
    database: str = Field(..., description="Database connectivity state: 'connected' or 'disconnected'")
    services: Dict[str, ServiceHealthInfo] = Field(
        default_factory=dict,
        description="Health states of individual subsystems"
    )

    model_config = {
        "json_schema_extra": {
            "example": {
                "status": "healthy",
                "app_name": "TruthLens AI",
                "version": "0.1.0",
                "environment": "development",
                "timestamp": "2026-10-11T14:30:00Z",
                "database": "connected",
                "services": {
                    "database": {"status": "healthy", "message": "SQLite connection operational"}
                }
            }
        }
    }
