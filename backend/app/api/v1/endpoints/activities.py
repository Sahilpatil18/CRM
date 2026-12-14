"""Activity History API endpoints for leads."""

from typing import List

from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.activity import ActivityCreate, ActivityResponse
from app.services import activity_service

router = APIRouter(prefix="/leads", tags=["Activities"])


@router.get(
    "/{lead_id}/activities",
    response_model=List[ActivityResponse],
    summary="Get Lead Activity History",
    description=(
        "Retrieve chronological activity timeline (newest first) for an authorized lead."
    ),
)
def get_lead_activities(
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ActivityResponse]:
    """Return all activities for a lead the authenticated user is authorized to access."""
    return activity_service.list_activities_for_lead(
        db,
        lead_id=lead_id,
        current_user=current_user,
    )


@router.post(
    "/{lead_id}/activities",
    response_model=ActivityResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Lead Activity",
    description="Record a new activity entry on an authorized lead.",
)
def create_lead_activity(
    payload: ActivityCreate,
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ActivityResponse:
    """Create a manual activity record linked to the authenticated user."""
    return activity_service.create_activity_for_lead(
        db,
        lead_id=lead_id,
        payload=payload,
        current_user=current_user,
    )
