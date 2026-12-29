"""
Database engine, session factory, and connection utilities.
Supports SQLite for local development and PostgreSQL for production.
"""

from typing import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.config import settings

# Configure SQLite-specific connection arguments if SQLite is used
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=False,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Declarative base class for SQLAlchemy ORM models
Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency yielding a SQLAlchemy session.
    Automatically closes session after request completion.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_connection() -> bool:
    """
    Executes a simple test query to verify database connectivity.
    Returns True if healthy, False otherwise.
    """
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def init_db() -> None:
    """
    Initializes database tables defined on Base metadata.
    Idempotent: creates tables if not present without dropping existing records.
    Safely migrates new columns for SQLite if table already exists.
    """
    # Import models so they are registered on Base metadata
    import app.db.models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    if settings.DATABASE_URL.startswith("sqlite"):
        try:
            with engine.connect() as conn:
                res = conn.execute(text("PRAGMA table_info(analysis_history)")).fetchall()
                col_names = [r[1] for r in res]
                if col_names:
                    new_cols = [
                        ("extracted_claims", "JSON"),
                        ("claim_verifications", "JSON"),
                        ("evidence_assessment_score", "INTEGER"),
                        ("evidence_strength_label", "VARCHAR(64)"),
                        ("claims_summary", "JSON"),
                    ]
                    for c_name, c_type in new_cols:
                        if c_name not in col_names:
                            conn.execute(text(f"ALTER TABLE analysis_history ADD COLUMN {c_name} {c_type}"))
                    conn.commit()
        except Exception:
            pass


