from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.database import Base, engine
from app.models import lead as _lead_model  # noqa: F401 - register `leads` table
from app.models import note as _note_model  # noqa: F401 - register `notes` table
from app.models import user as _user_model  # noqa: F401 - register `users` table
from app.routers import auth, followups, leads, notes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure SQLite database tables exist on startup."""
    Base.metadata.create_all(bind=engine)
    yield


settings = get_settings()

app = FastAPI(
    title="PulseCRM API",
    description="PulseCRM backend API (Authentication, Leads List, Notes, and Follow-ups).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(leads.router)
app.include_router(notes.router)
app.include_router(followups.router)
