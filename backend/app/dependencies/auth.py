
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
    """Verify the JWT, fetch the latest user from DB, and check account access."""

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials
    ):
        raise credentials_exception

    try:
        payload = decode_access_token(credentials.credentials)
    except TokenVerificationError:
        raise credentials_exception

    user_id = str(payload.get("sub", ""))
    token_role = payload.get("role")

    if not user_id:
        raise credentials_exception

    if token_role is not None and not (
        is_admin_role(token_role) or is_sales_role(token_role)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token role is not authorized for CRM access.",
        )

    user = db.scalar(select(User).where(User.id == user_id))

    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is deactivated. Please contact the administrator.",
        )

    if not (is_admin_role(user.role) or is_sales_role(user.role)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account role is not authorized for CRM access.",
        )

    return user


def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Restrict an endpoint exclusively to Admin users."""

    if not is_admin_role(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access is required for this action.",
        )

    return current_user


def require_roles(*allowed_roles: str):
    """Reusable role dependency factory for role-protected endpoints."""

    def _role_guard(
        current_user: User = Depends(get_current_user),
    ) -> User:
        normalized_roles = {role.strip().lower() for role in allowed_roles}

        has_permission = (
            ("admin" in normalized_roles and is_admin_role(current_user.role))
            or ("sales" in normalized_roles and is_sales_role(current_user.role))
            or current_user.role.strip().lower() in normalized_roles
        )

        if not has_permission:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )

        return current_user

    return _role_guard
