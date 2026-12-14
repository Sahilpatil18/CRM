from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LeadAssigneeOption(BaseModel):
    """User option returned to Admin for the Assigned To filter."""

    id: int
    name: str
    role: str

    model_config = ConfigDict(from_attributes=True)


class LeadCreate(BaseModel):
    """Payload for creating a new lead via POST /api/leads."""

    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=40)
    email: EmailStr | None = None
    company: str | None = Field(default=None, max_length=150)
    source: str = Field(..., min_length=1, max_length=60)
    stage: str = Field(default="New", min_length=1, max_length=40)
    assigned_to: int | None = Field(default=None, ge=1)
    follow_up_at: datetime | date | None = None


class LeadListItem(BaseModel):
    """Serialized lead row returned by GET /api/leads and POST /api/leads."""

    id: int
    name: str
    phone: str
    email: str | None = None
    company: str | None = None
    source: str
    stage: str
    assigned_to: int | None = None
    assigned_to_name: str | None = None
    follow_up_at: datetime | None = None
    created_by: int | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LeadListResponse(BaseModel):
    """Paginated Leads List response."""

    items: list[LeadListItem]
    total: int
    page: int
    limit: int
    total_pages: int
    assignees: list[LeadAssigneeOption] = []


class DeleteLeadResponse(BaseModel):
    """Response returned after deleting a lead."""

    message: str
    deleted_id: int
