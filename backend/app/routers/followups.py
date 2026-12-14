from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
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
    "/api/follow-ups",
    response_model=list[FollowUpItem],
    summary="Get follow-ups by tab (overdue, today, upcoming)",
)
def list_followups(
    tab: FollowUpTab = Query(default="today"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FollowUpItem]:
    """Return active follow-ups for the selected tab sorted oldest first."""
    return get_followups(db=db, current_user=current_user, tab=tab)


@router.get(
    "/api/follow-ups/counts",
    response_model=FollowUpCountsResponse,
    summary="Get follow-up counts for Overdue, Today, Upcoming, and Total",
)
def read_followup_counts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpCountsResponse:
    """Return counts matching the follow-ups tab and role visibility rules."""
    return get_followup_counts(db=db, current_user=current_user)


@router.patch(
    "/api/leads/{lead_id}/follow-up",
    response_model=FollowUpRescheduleResponse,
    summary="Reschedule a lead follow-up date",
)
def update_lead_followup(
    lead_id: int,
    payload: FollowUpRescheduleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpRescheduleResponse:
    """Update `follow_up_at` on the specified lead."""
    return reschedule_followup(
        db=db,
        current_user=current_user,
        lead_id=lead_id,
        payload=payload,
    )


@router.patch(
    "/api/leads/{lead_id}/follow-up/done",
    response_model=FollowUpDoneResponse,
    summary="Mark a lead follow-up as done",
)
def complete_lead_followup(
    lead_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpDoneResponse:
    """Clear `follow_up_at` to NULL for the specified lead."""
    return mark_followup_done(db=db, current_user=current_user, lead_id=lead_id)
