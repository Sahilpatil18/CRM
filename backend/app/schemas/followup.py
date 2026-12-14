from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

FollowUpTab = Literal["overdue", "today", "upcoming"]


class FollowUpItem(BaseModel):
    """Lead follow-up item returned by GET /api/follow-ups."""

    id: str
    name: str
    phone: str
    stage: str
    company: str | None = None
    assigned_to: str | None = None
    assigned_to_name: str | None = None
    follow_up_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FollowUpCountsResponse(BaseModel):
    """Tab and sidebar follow-up counts returned by GET /api/follow-ups/counts."""

    overdue_count: int
    today_count: int
    upcoming_count: int
    total_count: int


class FollowUpRescheduleRequest(BaseModel):
    """Request body for PATCH /api/leads/{lead_id}/follow-up."""

    follow_up_at: datetime | date


class FollowUpRescheduleResponse(BaseModel):
    """Response returned after rescheduling a lead follow-up date."""

    message: str
    lead: FollowUpItem


class FollowUpDoneResponse(BaseModel):
    """Response returned after marking a lead follow-up as done."""

    message: str
    lead_id: str
    follow_up_at: None = None
