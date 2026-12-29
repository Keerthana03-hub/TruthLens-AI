"""
SQLAlchemy Base registry for ORM models.
All future database models will inherit from Base.
"""

from app.db.session import Base

__all__ = ["Base"]
