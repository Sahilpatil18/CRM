"""Follow-ups scheduling and completion endpoints."""

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.followup import (
    FollowUpCountsResponse,
    FollowUpDoneResponse,
    FollowUpItem,
    FollowUpRescheduleRequest,
    FollowUpRescheduleResponse,
    FollowUpTab,
)
from app.services.followup_service import (
    get_followup_counts,
    get_followups,
    mark_followup_done,
    reschedule_followup,
)

router = APIRouter(tags=["Follow-ups"])


@router.get(
    "/follow-ups",
    response_model=list[FollowUpItem],
    summary="Get Follow-ups by Tab",
)
def list_followups(
    tab: FollowUpTab = Query(default="today"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FollowUpItem]:
    """Return active follow-ups for overdue, today, or upcoming sorted oldest first."""
    return get_followups(db=db, current_user=current_user, tab=tab)


@router.get(
    "/follow-ups/counts",
    response_model=FollowUpCountsResponse,
    summary="Get Follow-up Counts",
)
def read_followup_counts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpCountsResponse:
    """Return counts for Overdue, Today, Upcoming, and Total active follow-ups."""
    return get_followup_counts(db=db, current_user=current_user)


@router.patch(
    "/leads/{lead_id}/follow-up",
    response_model=FollowUpRescheduleResponse,
    summary="Reschedule Follow-up",
)
def update_lead_followup(
    payload: FollowUpRescheduleRequest,
    lead_id: str = Path(..., description="Lead ID"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpRescheduleResponse:
    """Update a lead's follow-up date."""
    return reschedule_followup(
        db=db,
        current_user=current_user,
        lead_id=lead_id,
        payload=payload,
    )


@router.patch(
    "/leads/{lead_id}/follow-up/done",
    response_model=FollowUpDoneResponse,
    summary="Mark Follow-up Done",
)
def complete_lead_followup(
    lead_id: str = Path(..., description="Lead ID"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpDoneResponse:
    """Clear a lead's follow-up date to NULL."""
    return mark_followup_done(db=db, current_user=current_user, lead_id=lead_id)
