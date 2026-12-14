
"""Application settings loaded from environment variables and `.env`."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


# Resolve backend root directory so `.env` works regardless of working directory
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Typed configuration settings for the Lead CRM FastAPI backend."""

    # Application information
    APP_NAME: str = "Lead CRM API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    # Database configuration
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'crm.db').as_posix()}"

    # JWT authentication configuration
    SECRET_KEY: str = Field(..., min_length=16)
    JWT_ALGORITHM: str = "HS256"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    # CORS configuration
    FRONTEND_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL")
    @classmethod
    def resolve_relative_sqlite_url(cls, value: str) -> str:
        """Resolve relative SQLite URLs like `sqlite:///./crm.db` against BACKEND_DIR."""
        cleaned = (value or "").strip()
        if cleaned.startswith("sqlite:///./"):
            rel_path = cleaned[len("sqlite:///./") :]
            return f"sqlite:///{(BACKEND_DIR / rel_path).as_posix()}"
        return cleaned

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        """Ensure a valid SECRET_KEY is configured."""
        cleaned = (value or "").strip()
        if len(cleaned) < 16:
            raise ValueError(
                "SECRET_KEY must contain at least 16 characters."
            )
        return cleaned

    @property
    def cors_origins(self) -> list[str]:
        """Parse FRONTEND_ORIGINS into a clean list of URLs."""
        return [
            origin.strip().rstrip("/")
            for origin in self.FRONTEND_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS_ORIGINS into a clean list of URLs."""
        return [
            origin.strip().rstrip("/")
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
