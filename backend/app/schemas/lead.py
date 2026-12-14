"""Pydantic schemas for leads, lead editing, pipeline, and lead lists."""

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
    """Remove spaces and dashes and validate 10-15 digits."""
    cleaned = re.sub(r"[\s-]+", "", raw.strip())

    if not cleaned:
        raise ValueError("Phone number is required.")

    if not cleaned.isdigit():
        raise ValueError("Phone number must contain digits only.")

    if len(cleaned) < 10 or len(cleaned) > 15:
        raise ValueError("Phone number must be between 10 and 15 digits.")

    return cleaned


class LeadUpdate(BaseModel):
    """Fields accepted when editing an existing lead."""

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

    follow_up_at: Optional[datetime | date] = Field(
        default=None,
        validation_alias=AliasChoices("follow_up_at", "followUpAt"),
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

    @field_validator("follow_up_date", "follow_up_at", mode="before")
    @classmethod
    def clean_follow_up_values(cls, value: Any) -> Any:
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
        if self.stage == "Lost" and not (
            self.lost_reason and self.lost_reason.strip()
        ):
            raise ValueError("lost_reason is required when stage is 'Lost'.")

        if self.stage is not None and self.stage != "Lost":
            self.lost_reason = None

        return self


class LeadCreate(LeadUpdate):
    """Payload for creating a lead."""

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
    """Payload for changing a lead's pipeline stage."""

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
    """Full lead detail response."""

    id: str
    name: str
    email: Optional[str] = None
    phone: str
    company: Optional[str] = None
    source: str
    stage: LeadStage
    expected_value: float
    follow_up_date: Optional[date] = None
    follow_up_at: Optional[datetime] = None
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


class LeadAssigneeOption(BaseModel):
    """User option shown in the assigned-to filter."""

    id: str
    name: str
    role: str

    model_config = ConfigDict(from_attributes=True)


class LeadListItem(BaseModel):
    """Lead row returned by a lead-list endpoint."""

    id: str
    name: str
    phone: str
    email: Optional[str] = None
    company: Optional[str] = None
    source: str
    stage: LeadStage
    expected_value: float = 0
    follow_up_date: Optional[date] = None
    follow_up_at: Optional[datetime] = None
    assigned_to: Optional[str] = None
    assigned_to_name: Optional[str] = None
    created_by: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    lost_reason: Optional[str] = None
    requirement: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class LeadListResponse(BaseModel):
    """Paginated lead-list response."""

    items: List[LeadListItem]
    total: int
    page: int
    limit: int
    total_pages: int
    assignees: List[LeadAssigneeOption] = Field(default_factory=list)


class DeleteLeadResponse(BaseModel):
    """Response returned after deleting a lead."""

    message: str
    deleted_id: str


class PipelineStageColumn(BaseModel):
    """One stage column in the pipeline board."""

    stage: LeadStage
    lead_count: int
    total_expected_value: float
    leads: List[LeadResponse]


class LeadBoardResponse(BaseModel):
    """All pipeline stages and their leads."""

    stages: List[PipelineStageColumn]
    total_leads: int
    total_expected_value: float