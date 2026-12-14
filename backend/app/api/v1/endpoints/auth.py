
"""Authentication endpoints for CRM users."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    is_admin_role,
    is_sales_role,
    verify_password,
)
from app.database.connection import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, LoginResponse
from app.schemas.user import UserSummary

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db),
):
    email = str(credentials.email).strip().lower()

    user = db.scalar(
        select(User).where(User.email == email)
    )

    if user is None or not verify_password(
        credentials.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not (is_admin_role(user.role) or is_sales_role(user.role)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User role is not authorized for CRM access.",
        )

    access_token = create_access_token(
        subject=user.id,
        role=user.role,
        email=user.email,
    )

    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserSummary.model_validate(user),
    )
