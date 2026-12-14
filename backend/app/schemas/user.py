from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr

UserRole = Literal["admin", "sales"]


class UserSummary(BaseModel):
    """Public user info returned inside the login response."""

    id: int
    name: str
    email: EmailStr
    role: UserRole

    model_config = ConfigDict(from_attributes=True)


class UserMeResponse(UserSummary):
    """Current authenticated user profile returned by GET /api/auth/me."""

    is_active: bool

    model_config = ConfigDict(from_attributes=True)
