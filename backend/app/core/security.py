
"""JWT verification, token helpers, password hashing, and role utilities."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import bcrypt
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
    """Normalize supported role strings into canonical values."""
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
    subject: str | int | None = None,
    role: str = "",
    email: Optional[str] = None,
    expires_delta: Optional[timedelta] = None,
    *,
    user_id: str | int | None = None,
) -> str:
    """
    Create a signed JWT access token.

    Supports both `subject` and `user_id` parameter names for compatibility
    with both branches. The JWT subject is always stored as a string.
    """
    if subject is None:
        subject = user_id
    elif user_id is not None and str(subject) != str(user_id):
        raise ValueError("subject and user_id must refer to the same user.")

    if subject is None:
        raise ValueError("A user subject or user_id is required.")

    if not role or not role.strip():
        raise ValueError("A valid user role is required.")

    settings = get_settings()
    now = datetime.now(timezone.utc)

    expire_at = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    normalized = normalize_role(role)

    # Lowercase role values also support the main branch auth checks.
    token_role = (
        normalized.lower()
        if normalized in {ROLE_ADMIN, ROLE_SALES}
        else normalized
    )

    payload: Dict[str, Any] = {
        "sub": str(subject),
        "role": token_role,
        "iat": int(now.timestamp()),
        "exp": int(expire_at.timestamp()),
    }

    if email:
        payload["email"] = email

    return jwt.encode(
        payload,
        settings.SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> Dict[str, Any]:
    """
    Verify JWT signature and expiration, then return decoded claims.

    Raises:
        TokenVerificationError: If the token is invalid, expired,
        or missing required claims.
    """
    settings = get_settings()

    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["exp", "sub", "role"]},
        )
    except InvalidTokenError as exc:
        raise TokenVerificationError(
            "Invalid or expired authentication token."
        ) from exc

    if not payload.get("sub"):
        raise TokenVerificationError(
            "Token is missing user subject ('sub') claim."
        )

    if not payload.get("role"):
        raise TokenVerificationError(
            "Token is missing user role claim."
        )

    return payload


# New passwords use pwdlib's recommended Argon2 hashing.
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Securely hash a plain-text password using pwdlib."""
    if not password:
        raise ValueError("Password cannot be empty.")

    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify pwdlib hashes and legacy bcrypt hashes from the main branch.
    """
    if not plain_password or not hashed_password:
        return False

    try:
        return password_hash.verify(plain_password, hashed_password)

    except UnknownHashError:
        # Backward compatibility for passwords hashed by the main branch.
        try:
            return bcrypt.checkpw(
                plain_password.encode("utf-8"),
                hashed_password.encode("utf-8"),
            )
        except (ValueError, TypeError):
            return False
