"""SQLite database engine, session factory, and initialization helpers."""

from typing import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.database.base import Base

SQLITE_BUSY_TIMEOUT_SECONDS = 30


def _create_sqlite_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine configured cleanly for SQLite (or other DB URLs)."""
    connect_args = (
        {
            "check_same_thread": False,
            "timeout": SQLITE_BUSY_TIMEOUT_SECONDS,
        }
        if database_url.startswith("sqlite")
        else {}
    )
    engine = create_engine(
        database_url,
        connect_args=connect_args,
        echo=False,
        future=True,
    )

    if database_url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
            """Ensure SQLite enforces FOREIGN KEY constraints on every connection."""
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


settings = get_settings()
engine = _create_sqlite_engine(settings.DATABASE_URL)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


def init_db() -> None:
    """Create all database tables if they do not already exist."""
    # Import models here so SQLAlchemy registers every table on Base.metadata
    import app.models.activity  # noqa: F401
    import app.models.lead  # noqa: F401
    import app.models.note  # noqa: F401
    import app.models.user  # noqa: F401

    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session and closes it safely."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
