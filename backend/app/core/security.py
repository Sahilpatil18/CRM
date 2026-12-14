"""JWT verification, token helpers, and role normalization utilities."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from jwt import InvalidTokenError
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

from app.core.config import get_settings

ROLE_ADMIN = "Admin"
ROLE_SALES = "Sales"


class TokenVerificationError(Exception):
    """Raised when a JWT access token is missing, malformed, or expired."""


def normalize_role(role: Optional[str]) -> str:
    """Normalize supported role strings into canonical values ('Admin' or 'Sales')."""
    if not role:
        return ""
    cleaned = role.strip().lower()
    if cleaned == "admin":
        return ROLE_ADMIN
    if cleaned in {"sales", "sales rep", "sales_rep", "salesrep"}:
        return ROLE_SALES
    return role.strip()


def is_admin_role(role: Optional[str]) -> bool:
    """Return True when the given role represents an Administrator."""
    return normalize_role(role) == ROLE_ADMIN


def is_sales_role(role: Optional[str]) -> bool:
    """Return True when the given role represents a Sales Representative."""
    return normalize_role(role) == ROLE_SALES


def create_access_token(
    subject: str,
    role: str,
    email: Optional[str] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """
    Create a signed JWT token for testing or shared authentication integration.

    Expected claims contract:
    - sub: User ID (matches `users.id`)
    - role: User role ('Admin', 'Sales', or 'Sales Rep')
    - email: Optional user email
    - iat: Issued-at UTC timestamp
    - exp: Expiration UTC timestamp
    """
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire_at = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    payload: Dict[str, Any] = {
        "sub": str(subject),
        "role": role,
        "iat": now,
        "exp": expire_at,
    }
    if email:
        payload["email"] = email

    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    """
    Verify JWT signature and expiration, then return decoded payload claims.

    Raises:
        TokenVerificationError: If the token is invalid, expired, or missing `sub`.
    """
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
    except InvalidTokenError as exc:
        raise TokenVerificationError("Invalid or expired authentication token.") from exc

    if not payload.get("sub"):
        raise TokenVerificationError("Token is missing user subject ('sub') claim.")

    return payload

# Password hashing and verification
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Securely hash a plain-text password."""
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against its stored hash."""
    try:
        return password_hash.verify(plain_password, hashed_password)
    except UnknownHashError:
        return False