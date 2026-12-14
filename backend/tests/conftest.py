"""Shared pytest fixtures using an isolated temporary SQLite test database."""

from datetime import date, datetime, timedelta, timezone
import os
from pathlib import Path
from typing import Dict, Generator

# Configure test-only environment BEFORE importing app modules so real `.env` / `crm.db` are untouched
os.environ["SECRET_KEY"] = "pytest-only-jwt-secret-key-at-least-32-chars"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "720"
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.security import create_access_token
from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models.activity import Activity
from app.models.lead import Lead
from app.models.user import User


@pytest.fixture()
def test_db_session(tmp_path: Path) -> Generator[Session, None, None]:
    """Create a fresh isolated SQLite file database for each test."""
    db_file = tmp_path / "test_crm.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _record) -> None:
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
        class_=Session,
    )

    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def seeded_data(test_db_session: Session) -> Dict[str, object]:
    """Populate isolated test DB with Admin, two Sales Reps, leads, and activities."""
    now = datetime.now(timezone.utc)
    today = date.today()

    admin = User(
        id="usr-admin-1",
        name="Shara",
        email="shara@gmail.com",
        password_hash="hashed",
        role="Admin",
        created_at=now - timedelta(days=30),
    )
    sales_one = User(
        id="usr-sales-1",
        name="Sharayu",
        email="sharayu@gmail.com",
        password_hash="hashed",
        role="Sales",
        created_at=now - timedelta(days=30),
    )
    sales_two = User(
        id="usr-sales-2",
        name="Rohan Verma",
        email="rohan@pulsecrm.in",
        password_hash="hashed",
        role="Sales Rep",
        created_at=now - timedelta(days=25),
    )
    test_db_session.add_all([admin, sales_one, sales_two])
    test_db_session.flush()

    lead_1 = Lead(
        id="LD-1001",
        name="Vikramaditya Rao",
        phone="9820145678",
        email="vikram.rao@finbridge.in",
        company="FinBridge Technologies",
        source="LinkedIn",
        stage="Proposal",
        expected_value=480000.0,
        follow_up_date=today - timedelta(days=2),  # Overdue
        assigned_to=sales_one.id,
        created_by=admin.id,
        lost_reason=None,
        requirement="Enterprise CRM deployment (पुणे विभाग)",
        created_at=now - timedelta(days=5),
        updated_at=now - timedelta(days=3),
    )
    lead_2 = Lead(
        id="LD-1002",
        name="Meera Krishnan",
        phone="9845091234",
        email="meera.k@cloudspire.io",
        company="CloudSpire Systems",
        source="Website",
        stage="New",
        expected_value=225000.0,
        follow_up_date=today + timedelta(days=1),
        assigned_to=sales_one.id,
        created_by=admin.id,
        lost_reason=None,
        requirement="Inbound SaaS demo tracking",
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(days=2),
    )
    lead_3 = Lead(
        id="LD-1003",
        name="Neha Deshmukh",
        phone="9765432109",
        email="neha@vervehealth.com",
        company="Verve HealthTech",
        source="Google Ads",
        stage="Won",
        expected_value=360000.0,
        follow_up_date=today - timedelta(days=1),  # Won leads are NOT overdue
        assigned_to=sales_one.id,
        created_by=admin.id,
        lost_reason=None,
        requirement="Annual CRM subscription",
        created_at=now - timedelta(days=10),
        updated_at=now - timedelta(days=4),
    )
    lead_4 = Lead(
        id="LD-1004",
        name="Siddharth Malhotra",
        phone="9910456721",
        email="s.malhotra@apexbuild.co.in",
        company="ApexBuild Infra",
        source="Referral",
        stage="Qualified",
        expected_value=750000.0,
        follow_up_date=today - timedelta(days=1),  # Overdue for sales_two
        assigned_to=sales_two.id,
        created_by=admin.id,
        lost_reason=None,
        requirement="Multi-branch regional tracking",
        created_at=now - timedelta(days=4),
        updated_at=now - timedelta(days=4),
    )
    lead_5 = Lead(
        id="LD-1005",
        name="Devansh Kapoor",
        phone="9811234560",
        email="devansh@nordicmed.co",
        company="NordicMed Diagnostics",
        source="Partner",
        stage="Lost",
        expected_value=290000.0,
        follow_up_date=today - timedelta(days=5),  # Lost leads are NOT overdue
        assigned_to=sales_two.id,
        created_by=admin.id,
        lost_reason="Budget constraints",
        requirement="Diagnostics lab onboarding",
        created_at=now - timedelta(days=15),
        updated_at=now - timedelta(days=7),
    )
    test_db_session.add_all([lead_1, lead_2, lead_3, lead_4, lead_5])
    test_db_session.flush()

    act_1 = Activity(
        id="ACT-1001",
        lead_id=lead_1.id,
        activity_type="Lead Created",
        description="Shara created this lead.",
        old_value=None,
        new_value="New",
        created_by=admin.id,
        created_at=now - timedelta(days=5),
    )
    act_2 = Activity(
        id="ACT-1002",
        lead_id=lead_1.id,
        activity_type="Stage Changed",
        description="Sharayu changed stage from Qualified to Proposal.",
        old_value="Qualified",
        new_value="Proposal",
        created_by=sales_one.id,
        created_at=now - timedelta(days=3),
    )
    test_db_session.add_all([act_1, act_2])
    test_db_session.commit()

    return {
        "admin": admin,
        "sales_one": sales_one,
        "sales_two": sales_two,
        "leads": [lead_1, lead_2, lead_3, lead_4, lead_5],
    }


@pytest.fixture()
def client(test_db_session: Session, seeded_data: Dict[str, object]) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test DB."""
    def _override_get_db() -> Generator[Session, None, None]:
        yield test_db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(seeded_data: Dict[str, object]) -> Dict[str, Dict[str, str]]:
    """Generate real signed Bearer JWT headers for Admin and both Sales Reps."""
    admin: User = seeded_data["admin"]  # type: ignore[assignment]
    sales_one: User = seeded_data["sales_one"]  # type: ignore[assignment]
    sales_two: User = seeded_data["sales_two"]  # type: ignore[assignment]

    return {
        "admin": {
            "Authorization": f"Bearer {create_access_token(admin.id, admin.role, admin.email)}"
        },
        "sales_one": {
            "Authorization": f"Bearer {create_access_token(sales_one.id, sales_one.role, sales_one.email)}"
        },
        "sales_two": {
            "Authorization": f"Bearer {create_access_token(sales_two.id, sales_two.role, sales_two.email)}"
        },
    }
