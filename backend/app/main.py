
"""FastAPI application entry point for the Lead CRM backend."""

from contextlib import asynccontextmanager
from typing import AsyncIterator, Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.database.connection import init_db


settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Initialize database tables on application startup."""
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Lead CRM backend API supporting Authentication, Lead Management, "
        "Lead Detail & Editing, Activity History, Pipeline Board, Dashboard, "
        "Notes, Follow-ups, and CSV Export with JWT role-based access control."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


cors_origins = list(dict.fromkeys([*settings.cors_origins, *settings.cors_origins_list]))

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


app.include_router(api_router, prefix="/api/v1")
app.include_router(api_router, prefix="/api", include_in_schema=False)


@app.get("/", tags=["Health"], summary="API Root")
def root() -> Dict[str, str]:
    """Basic root endpoint pointing developers to Swagger and ReDoc."""
    return {
        "message": "Lead CRM API is running.",
        "docs": "/docs",
        "redoc": "/redoc",
        "health": "/health",
    }


@app.get("/health", tags=["Health"], summary="Health Check")
def health_check() -> Dict[str, str]:
    """Verify the backend service is alive and accepting requests."""
    return {"status": "ok"}
