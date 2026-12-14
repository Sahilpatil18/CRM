"""Reusable FastAPI dependencies for JWT verification and role authorization."""

from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    TokenVerificationError,
    decode_access_token,
    is_admin_role,
    is_sales_role,
)
from app.database.connection import get_db
from app.models.user import User

bearer_scheme = HTTPBearer(
    auto_error=False,
    description="Paste your JWT Bearer token here (without the 'Bearer ' prefix).",
)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Validate the Authorization Bearer JWT and return the authenticated User.

    Security guarantees:
    - Verifies JWT signature and expiration (`exp` and `sub` claims required).
    - Never trusts a user ID supplied in query params or request body.
    - Rejects tokens belonging to unknown users or unsupported roles.
    """
    auth_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise auth_error

    try:
        payload = decode_access_token(credentials.credentials)
    except TokenVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user_id = str(payload["sub"])
    token_role = payload.get("role")
    if token_role is not None and not (is_admin_role(token_role) or is_sales_role(token_role)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token role is not authorized for CRM access.",
        )

    user = db.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise auth_error

    if not (is_admin_role(user.role) or is_sales_role(user.role)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account role is not authorized for CRM access.",
        )

    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Restrict an endpoint exclusively to Admin users."""
    if not is_admin_role(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access is required for this action.",
        )
    return current_user
