"""Pydantic schemas for Lead Activity History."""

from datetime import datetime
from typing import Any, Optional

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator


class ActivityCreate(BaseModel):
    """Request body for POST /api/v1/leads/{lead_id}/activities."""

    activity_type: str = Field(
        ...,
        min_length=1,
        max_length=64,
        validation_alias=AliasChoices("activity_type", "action"),
        description="Category of activity, e.g. 'Lead Updated', 'Call Logged', 'Stage Changed'.",
    )
    description: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="Human-readable description of what happened.",
    )
    old_value: Optional[str] = Field(default=None, max_length=1000)
    new_value: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("activity_type", "description", mode="before")
    @classmethod
    def strip_required_text(cls, value: Any) -> str:
        if value is None:
            raise ValueError("This field is required.")
        cleaned = str(value).strip()
        if not cleaned:
            raise ValueError("This field cannot be blank.")
        return cleaned

    @field_validator("old_value", "new_value", mode="before")
    @classmethod
    def strip_optional_text(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None


class ActivityResponse(BaseModel):
    """Response representation for an activity timeline entry."""

    id: str
    lead_id: str
    activity_type: str
    description: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    created_by: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
