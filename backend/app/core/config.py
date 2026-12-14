"""Application settings loaded from environment variables and `.env`."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve backend root directory so `.env` works regardless of working directory
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Typed configuration settings for the Lead CRM FastAPI backend."""

    APP_NAME: str = "Lead CRM API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'crm.db').as_posix()}"

    # No hardcoded fallback secret: must be provided via `.env` or environment variables
    SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    FRONTEND_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        """Ensure a non-empty SECRET_KEY is configured."""
        cleaned = (value or "").strip()
        if not cleaned:
            raise ValueError(
                "SECRET_KEY must be set in your .env file or environment variables."
            )
        return cleaned

    @property
    def cors_origins(self) -> List[str]:
        """Parse comma-separated FRONTEND_ORIGINS into a clean list of URLs."""
        return [
            origin.strip().rstrip("/")
            for origin in self.FRONTEND_ORIGINS.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
