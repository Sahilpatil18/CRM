from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class NoteCreate(BaseModel):
    """Request body for POST /api/leads/{lead_id}/notes."""

    content: str = Field(..., min_length=1, max_length=5000)

    @field_validator("content")
    @classmethod
    def validate_non_empty_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Note content cannot be empty or whitespace only.")
        return cleaned


class NoteResponse(BaseModel):
    """Serialized note returned by Notes APIs."""

    id: str
    lead_id: str
    user_id: str
    content: str
    author_name: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
