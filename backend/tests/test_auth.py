from datetime import timedelta
import os

# Set test environment before importing application modules
os.environ.setdefault("SECRET_KEY", "test_only_super_secret_key_for_pytest_suite_32bytes")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "720")

from fastapi.testclient import TestClient
import jwt
import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.security import create_access_token, decode_access_token, hash_password
from app.database import Base, get_db
from app.main import app
from app.models.user import User
from app.seed import seed_dev_users


@pytest.fixture()
def db_session(tmp_path):
    """Create an isolated temporary SQLite test database for every test."""
    test_db_path = tmp_path / "test_crm.db"
    test_engine = create_engine(
        f"sqlite:///{test_db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db, test_engine
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture()
def client(db_session):
    """FastAPI TestClient wired to the isolated test SQLite database."""
    db, _engine = db_session

    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, db
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_users(client):
    """Seed active Admin, active Sales, and a deactivated Sales user in the test DB."""
    test_client, db = client
    seed_dev_users(db)

    inactive_user = User(
        name="Inactive User",
        email="inactive@example.com",
        hashed_password=hash_password("Inactive@123"),
        role="sales",
        is_active=False,
    )
    db.add(inactive_user)
    db.commit()
    db.refresh(inactive_user)
    return test_client, db


def test_only_users_table_created(db_session):
    _db, test_engine = db_session
    table_names = inspect(test_engine).get_table_names()
    assert table_names == ["users"]


def test_admin_successful_login(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Admin@123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 43200
    assert data["access_token"]
    assert data["user"]["email"] == "admin@example.com"
    assert data["user"]["name"] == "Admin User"
    assert data["user"]["role"] == "admin"
    assert "hashed_password" not in data["user"]


def test_sales_successful_login(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "sales@example.com", "password": "Sales@123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 43200
    assert data["user"]["email"] == "sales@example.com"
    assert data["user"]["name"] == "Sales User"
    assert data["user"]["role"] == "sales"
    assert "hashed_password" not in data["user"]


def test_invalid_email_login(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "unknown@example.com", "password": "Admin@123"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_incorrect_password_login(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "WrongPassword!"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_deactivated_user_login_rejected(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "inactive@example.com", "password": "Inactive@123"},
    )
    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Your account is deactivated. Please contact the administrator."
    )


def test_jwt_token_generation_and_validity(seeded_users):
    test_client, _db = seeded_users
    response = test_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Admin@123"},
    )
    token = response.json()["access_token"]
    payload = decode_access_token(token)
    assert payload["sub"].isdigit()
    assert payload["role"] == "admin"
    assert payload["exp"] - payload["iat"] == 43200


def test_expired_jwt_token_rejected(seeded_users):
    test_client, db = seeded_users
    admin = db.query(User).filter(User.email == "admin@example.com").one()
    expired_token = create_access_token(
        user_id=admin.id,
        role=admin.role,
        expires_delta=timedelta(seconds=-10),
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(expired_token)

    response = test_client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert response.status_code == 401


def test_invalid_jwt_token_rejected():
    with pytest.raises(jwt.PyJWTError):
        decode_access_token("not.a.valid.jwt")

    tampered = jwt.encode(
        {"sub": "1", "role": "admin", "exp": 9999999999},
        "wrong_secret_key_that_does_not_match",
        algorithm=get_settings().ALGORITHM,
    )
    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(tampered)


def test_auth_me_with_valid_token_admin_and_sales_roles(seeded_users):
    test_client, _db = seeded_users

    admin_login = test_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Admin@123"},
    ).json()
    admin_me = test_client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {admin_login['access_token']}"},
    )
    assert admin_me.status_code == 200
    assert admin_me.json()["role"] == "admin"
    assert admin_me.json()["is_active"] is True
    assert admin_me.json()["email"] == "admin@example.com"
    assert "hashed_password" not in admin_me.json()

    sales_login = test_client.post(
        "/api/auth/login",
        json={"email": "sales@example.com", "password": "Sales@123"},
    ).json()
    sales_me = test_client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {sales_login['access_token']}"},
    )
    assert sales_me.status_code == 200
    assert sales_me.json()["role"] == "sales"
    assert sales_me.json()["is_active"] is True
    assert sales_me.json()["email"] == "sales@example.com"


def test_auth_me_without_token_rejected(seeded_users):
    test_client, _db = seeded_users
    response = test_client.get("/api/auth/me")
    assert response.status_code == 401


def test_auth_me_with_invalid_token_rejected(seeded_users):
    test_client, _db = seeded_users
    response = test_client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.token.value"},
    )
    assert response.status_code == 401


def test_seed_is_idempotent(db_session):
    db, _engine = db_session
    first_created = seed_dev_users(db)
    second_created = seed_dev_users(db)
    assert first_created == ["admin@example.com", "sales@example.com"]
    assert second_created == []
    assert db.query(User).count() == 2
