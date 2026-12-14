"""Pydantic schemas for public user data."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr

UserRole = Literal["Admin", "Sales", "Sales Rep"]


class UserSummary(BaseModel):
    """Public user information returned without exposing the password hash."""

    id: str
    name: str
    email: EmailStr
    role: UserRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserMeResponse(UserSummary):
    """Current authenticated user profile returned by GET /api/v1/auth/me."""

    is_active: bool