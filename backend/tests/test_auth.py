"""Tests for backend JWT login and current-user endpoints."""

from typing import Dict

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User


def test_login_returns_access_token(
    client: TestClient,
    seeded_data: Dict[str, object],
    test_db_session: Session,
) -> None:
    """Valid credentials return a bearer token and the authenticated user."""
    admin: User = seeded_data["admin"]  # type: ignore[assignment]
    admin.password_hash = hash_password("123456789")
    test_db_session.commit()

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin.email,
            "password": "123456789",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["expires_in"] == 43200
    assert data["user"]["id"] == admin.id
    assert data["user"]["email"] == admin.email
    assert data["user"]["role"] == admin.role
    assert "password_hash" not in data["user"]


def test_login_rejects_invalid_email(
    client: TestClient,
) -> None:
    """An unknown email is rejected without revealing account existence."""
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "unknown@example.com",
            "password": "123456789",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_login_rejects_incorrect_password(
    client: TestClient,
    seeded_data: Dict[str, object],
    test_db_session: Session,
) -> None:
    """An incorrect password is rejected."""
    admin: User = seeded_data["admin"]  # type: ignore[assignment]
    admin.password_hash = hash_password("123456789")
    test_db_session.commit()

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin.email,
            "password": "wrong-password",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_login_rejects_unrecognized_password_hash(
    client: TestClient,
    seeded_data: Dict[str, object],
) -> None:
    """An invalid stored hash is treated as a failed login."""
    admin: User = seeded_data["admin"]  # type: ignore[assignment]

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin.email,
            "password": "123456789",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_login_rejects_deactivated_user(
    client: TestClient,
    seeded_data: Dict[str, object],
    test_db_session: Session,
) -> None:
    """A deactivated user cannot log in even with valid credentials."""
    sales: User = seeded_data["sales_one"]  # type: ignore[assignment]
    sales.password_hash = hash_password("Sales@123")
    sales.is_active = False
    test_db_session.commit()

    response = client.post(
        "/api/v1/auth/login",
        json={"email": sales.email, "password": "Sales@123"},
    )

    assert response.status_code == 403
    assert "deactivated" in response.json()["detail"].lower()


def test_auth_me_returns_current_user_and_rejects_invalid_tokens(
    client: TestClient,
    seeded_data: Dict[str, object],
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """GET /api/v1/auth/me returns active user profile and rejects missing/bad tokens."""
    admin: User = seeded_data["admin"]  # type: ignore[assignment]

    valid = client.get("/api/v1/auth/me", headers=auth_headers["admin"])
    assert valid.status_code == 200
    assert valid.json()["id"] == admin.id
    assert valid.json()["email"] == admin.email
    assert valid.json()["role"] == "Admin"
    assert valid.json()["is_active"] is True

    no_auth = client.get("/api/v1/auth/me")
    bad_auth = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert no_auth.status_code == 401
    assert bad_auth.status_code == 401
