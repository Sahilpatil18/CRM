"""Central API v1 router combining all feature endpoint routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    activities,
    auth,
    dashboard,
    export,
    followups,
    leads,
    notes,
)

api_router = APIRouter()

# Register authentication routes
api_router.include_router(auth.router)

# IMPORTANT: Register static `/leads/export` and `/leads/board` routes before
# dynamic `/leads/{lead_id}` routes so FastAPI never treats 'export' as a lead ID.
api_router.include_router(export.router)
api_router.include_router(leads.router)
api_router.include_router(notes.router)
api_router.include_router(followups.router)
api_router.include_router(activities.router)
api_router.include_router(dashboard.router)
