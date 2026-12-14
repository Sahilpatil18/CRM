"""Pydantic schemas for Lead details, editing, stage updates, and Kanban board."""

from datetime import date, datetime
import re
from typing import Any, List, Literal, Optional

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    TypeAdapter,
    field_validator,
    model_validator,
)

LeadStage = Literal["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"]

_EMAIL_ADAPTER = TypeAdapter(EmailStr)


def _sanitize_phone(raw: str) -> str:
    """Remove spaces and dashes and validate 10-15 digits matching frontend rules."""
    cleaned = re.sub(r"[\s-]+", "", raw.strip())
    if not cleaned:
        raise ValueError("Phone number is required.")
    if not cleaned.isdigit():
        raise ValueError("Phone number must contain digits only.")
    if len(cleaned) < 10 or len(cleaned) > 15:
        raise ValueError("Phone number must be between 10 and 15 digits.")
    return cleaned


class LeadUpdate(BaseModel):
    """
    Request schema for PUT /api/v1/leads/{lead_id}.

    All fields are optional so callers can update only intended fields while
    preserving existing values on omitted fields. Supports both snake_case
    and frontend camelCase field aliases.
    """

    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    company: Optional[str] = Field(default=None, max_length=200)
    source: Optional[str] = Field(default=None, min_length=1, max_length=64)
    stage: Optional[LeadStage] = None
    expected_value: Optional[float] = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("expected_value", "expectedValue"),
    )
    follow_up_date: Optional[date] = Field(
        default=None,
        validation_alias=AliasChoices("follow_up_date", "followUpDate"),
    )
    assigned_to: Optional[str] = Field(
        default=None,
        max_length=64,
        validation_alias=AliasChoices("assigned_to", "assignedTo"),
    )
    lost_reason: Optional[str] = Field(
        default=None,
        max_length=255,
        validation_alias=AliasChoices("lost_reason", "lostReason"),
    )
    requirement: Optional[str] = Field(default=None, max_length=5000)

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if len(cleaned) < 2:
            raise ValueError("Lead name must be at least 2 characters.")
        return cleaned

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        return _sanitize_phone(str(value))

    @field_validator("email", mode="before")
    @classmethod
    def validate_email(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        _EMAIL_ADAPTER.validate_python(cleaned)
        return cleaned

    @field_validator("company", "requirement", mode="before")
    @classmethod
    def clean_optional_text(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None

    @field_validator("source", mode="before")
    @classmethod
    def validate_source(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            raise ValueError("Lead source cannot be empty.")
        return cleaned

    @field_validator("follow_up_date", mode="before")
    @classmethod
    def clean_follow_up_date(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("assigned_to", mode="before")
    @classmethod
    def clean_assigned_to(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None

    @field_validator("lost_reason", mode="before")
    @classmethod
    def clean_lost_reason(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None

    @model_validator(mode="after")
    def validate_stage_lost_reason(self) -> "LeadUpdate":
        if self.stage == "Lost" and not (self.lost_reason and self.lost_reason.strip()):
            raise ValueError("lost_reason is required when stage is 'Lost'.")
        if self.stage is not None and self.stage != "Lost":
            self.lost_reason = None
        return self


class LeadCreate(LeadUpdate):
    """Request schema for creating a lead with required contact fields."""

    name: str = Field(min_length=2, max_length=150)
    phone: str = Field(max_length=32)
    source: str = Field(min_length=1, max_length=64)
    stage: LeadStage = "New"
    expected_value: float = Field(
        default=0,
        ge=0,
        validation_alias=AliasChoices("expected_value", "expectedValue"),
    )


class LeadStageUpdate(BaseModel):
    """
    Request schema for PATCH /api/v1/leads/{lead_id}/stage.

    Supports both `lost_reason` and frontend `lostReason`.
    """

    stage: LeadStage
    lost_reason: Optional[str] = Field(
        default=None,
        max_length=255,
        validation_alias=AliasChoices("lost_reason", "lostReason"),
    )

    @field_validator("lost_reason", mode="before")
    @classmethod
    def clean_lost_reason(cls, value: Any) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None

    @model_validator(mode="after")
    def validate_lost_reason_for_stage(self) -> "LeadStageUpdate":
        if self.stage == "Lost":
            if not self.lost_reason:
                raise ValueError(
                    "lost_reason is required when changing a lead's stage to 'Lost'."
                )
        else:
            self.lost_reason = None
        return self


class LeadResponse(BaseModel):
    """Full Lead detail response schema."""

    id: str
    name: str
    email: Optional[str] = None
    phone: str
    company: Optional[str] = None
    source: str
    stage: LeadStage
    expected_value: float
    follow_up_date: Optional[date] = None
    assigned_to: Optional[str] = None
    assigned_to_name: Optional[str] = None
    created_by: Optional[str] = None
    created_by_name: Optional[str] = None
    lost_reason: Optional[str] = None
    requirement: Optional[str] = None
    date_added: date
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PipelineStageColumn(BaseModel):
    """Single stage column returned by GET /api/v1/leads/board."""

    stage: LeadStage
    lead_count: int
    total_expected_value: float
    leads: List[LeadResponse]


class LeadBoardResponse(BaseModel):
    """Kanban board payload containing all six stages."""

    stages: List[PipelineStageColumn]
    total_leads: int
    total_expected_value: float
