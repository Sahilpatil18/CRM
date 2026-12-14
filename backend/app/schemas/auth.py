from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.schemas.user import UserSummary


class LoginRequest(BaseModel):
    """Credentials payload for POST /api/auth/login."""

    email: EmailStr
    password: str = Field(..., min_length=1)


class TokenResponse(BaseModel):
    """JWT access token response returned after successful login."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserSummary
