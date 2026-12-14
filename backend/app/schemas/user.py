"""Pydantic schemas for public user data."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator

from app.core.security import normalize_role

UserRole = Literal["Admin", "Sales", "Sales Rep"]


class UserSummary(BaseModel):
    """Public user information returned without exposing the password hash."""

    id: str
    name: str
    email: EmailStr
    role: UserRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("role", mode="before")
    @classmethod
    def _normalize_user_role(cls, value: Any) -> str:
        return normalize_role(str(value or ""))


class UserMeResponse(UserSummary):
    """Current authenticated user profile returned by GET /api/v1/auth/me."""

    is_active: bool
