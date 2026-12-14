from datetime import date, datetime, timedelta
import os

# Set test environment before importing application modules
os.environ.setdefault("SECRET_KEY", "test_only_super_secret_key_for_pytest_suite_32bytes")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "720")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import hash_password
from app.database import Base, get_db
from app.main import app
from app.models.lead import Lead
from app.models.user import User


@pytest.fixture()
def db_session_factory(tmp_path):
    """Create an isolated temporary SQLite test database and session factory."""
    test_db_path = tmp_path / "test_followups.db"
    test_engine = create_engine(
        f"sqlite:///{test_db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    try:
        yield TestingSessionLocal
    finally:
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture()
def client(db_session_factory):
    """FastAPI TestClient opening a fresh DB session per request."""

    def override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, db_session_factory
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_env(client):
    """Seed Admin, two Sales reps, and leads spanning every date/stage rule."""
    test_client, SessionFactory = client
    today = date.today()
    today_dt = datetime(today.year, today.month, today.day, 10, 30)

    with SessionFactory() as db:
        admin = User(
            name="Admin User",
            email="admin@example.com",
            hashed_password=hash_password("Admin@123"),
            role="admin",
            is_active=True,
        )
        sales_one = User(
            name="Sales User",
            email="sales@example.com",
            hashed_password=hash_password("Sales@123"),
            role="sales",
            is_active=True,
        )
        sales_two = User(
            name="Other Rep",
            email="other@example.com",
            hashed_password=hash_password("Other@123"),
            role="sales",
            is_active=True,
        )
        db.add_all([admin, sales_one, sales_two])
        db.commit()
        db.refresh(admin)
        db.refresh(sales_one)
        db.refresh(sales_two)

        leads = [
            Lead(
                name="Overdue Older Lead",
                phone="9800000001",
                source="Website",
                stage="New",
                assigned_to=sales_one.id,
                follow_up_at=today_dt - timedelta(days=3),
            ),
            Lead(
                name="Yesterday Lead",
                phone="9800000002",
                source="LinkedIn",
                stage="Contacted",
                assigned_to=sales_one.id,
                follow_up_at=today_dt - timedelta(days=1),
            ),
            Lead(
                name="Today Lead",
                phone="9800000003",
                source="Referral",
                stage="Qualified",
                assigned_to=sales_one.id,
                follow_up_at=today_dt,
            ),
            Lead(
                name="Tomorrow Lead",
                phone="9800000004",
                source="Website",
                stage="Proposal",
                assigned_to=sales_one.id,
                follow_up_at=today_dt + timedelta(days=1),
            ),
            Lead(
                name="Day 7 Lead",
                phone="9800000005",
                source="Google Ads",
                stage="New",
                assigned_to=sales_two.id,
                follow_up_at=today_dt + timedelta(days=7),
            ),
            Lead(
                name="Beyond 7 Days Lead",
                phone="9800000006",
                source="Partner",
                stage="New",
                assigned_to=sales_one.id,
                follow_up_at=today_dt + timedelta(days=8),
            ),
            Lead(
                name="Won Lead With Date",
                phone="9800000007",
                source="Website",
                stage="Won",
                assigned_to=sales_one.id,
                follow_up_at=today_dt,
            ),
            Lead(
                name="Lost Lead With Date",
                phone="9800000008",
                source="Cold Call",
                stage="Lost",
                assigned_to=sales_one.id,
                follow_up_at=today_dt - timedelta(days=1),
            ),
            Lead(
                name="No Follow-up Date Lead",
                phone="9800000009",
                source="Website",
                stage="New",
                assigned_to=sales_one.id,
                follow_up_at=None,
            ),
        ]
        db.add_all(leads)
        db.commit()
        for item in leads:
            db.refresh(item)

        lead_ids = {item.name: item.id for item in leads}

    admin_token = test_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Admin@123"},
    ).json()["access_token"]
    sales_token = test_client.post(
        "/api/auth/login",
        json={"email": "sales@example.com", "password": "Sales@123"},
    ).json()["access_token"]

    return {
        "client": test_client,
        "SessionFactory": SessionFactory,
        "today": today,
        "lead_ids": lead_ids,
        "admin_headers": {"Authorization": f"Bearer {admin_token}"},
        "sales_headers": {"Authorization": f"Bearer {sales_token}"},
    }


def test_yesterday_and_overdue_leads_appear_in_overdue_sorted_oldest_first(seeded_env):
    resp = seeded_env["client"].get(
        "/api/follow-ups?tab=overdue",
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()]
    assert names == ["Overdue Older Lead", "Yesterday Lead"]


def test_today_lead_appears_in_today_tab_excluding_won_lost(seeded_env):
    resp = seeded_env["client"].get(
        "/api/follow-ups?tab=today",
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    items = resp.json()
    assert [item["name"] for item in items] == ["Today Lead"]
    assert items[0]["stage"] == "Qualified"
    assert items[0]["phone"] == "9800000003"


def test_tomorrow_and_day_7_appear_in_upcoming_beyond_7_excluded(seeded_env):
    resp = seeded_env["client"].get(
        "/api/follow-ups?tab=upcoming",
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()]
    assert names == ["Tomorrow Lead", "Day 7 Lead"]
    assert "Beyond 7 Days Lead" not in names


def test_won_lost_and_null_followup_leads_never_appear(seeded_env):
    for tab in ("overdue", "today", "upcoming"):
        resp = seeded_env["client"].get(
            f"/api/follow-ups?tab={tab}",
            headers=seeded_env["admin_headers"],
        )
        assert resp.status_code == 200
        names = {item["name"] for item in resp.json()}
        assert "Won Lead With Date" not in names
        assert "Lost Lead With Date" not in names
        assert "No Follow-up Date Lead" not in names


def test_counts_match_tabs_and_role_permissions(seeded_env):
    admin_counts = seeded_env["client"].get(
        "/api/follow-ups/counts",
        headers=seeded_env["admin_headers"],
    )
    assert admin_counts.status_code == 200
    assert admin_counts.json() == {
        "overdue_count": 2,
        "today_count": 1,
        "upcoming_count": 2,
        "total_count": 5,
    }

    # Sales User does not own "Day 7 Lead" (assigned to Other Rep)
    sales_counts = seeded_env["client"].get(
        "/api/follow-ups/counts",
        headers=seeded_env["sales_headers"],
    )
    assert sales_counts.status_code == 200
    assert sales_counts.json() == {
        "overdue_count": 2,
        "today_count": 1,
        "upcoming_count": 1,
        "total_count": 4,
    }


def test_reschedule_overdue_lead_to_tomorrow_moves_it_to_upcoming_and_persists(seeded_env):
    target_id = seeded_env["lead_ids"]["Yesterday Lead"]
    tomorrow_iso = (seeded_env["today"] + timedelta(days=1)).isoformat()

    patch_resp = seeded_env["client"].patch(
        f"/api/leads/{target_id}/follow-up",
        json={"follow_up_at": tomorrow_iso},
        headers=seeded_env["sales_headers"],
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["lead"]["follow_up_at"].startswith(tomorrow_iso)

    overdue_names = [
        item["name"]
        for item in seeded_env["client"]
        .get("/api/follow-ups?tab=overdue", headers=seeded_env["admin_headers"])
        .json()
    ]
    upcoming_names = [
        item["name"]
        for item in seeded_env["client"]
        .get("/api/follow-ups?tab=upcoming", headers=seeded_env["admin_headers"])
        .json()
    ]
    assert "Yesterday Lead" not in overdue_names
    assert "Yesterday Lead" in upcoming_names

    counts = seeded_env["client"].get(
        "/api/follow-ups/counts",
        headers=seeded_env["admin_headers"],
    ).json()
    assert counts == {
        "overdue_count": 1,
        "today_count": 1,
        "upcoming_count": 3,
        "total_count": 5,
    }

    # Verify persisted in fresh SQLite session
    with seeded_env["SessionFactory"]() as fresh_db:
        saved = fresh_db.get(Lead, target_id)
        assert saved is not None
        assert saved.follow_up_at.date().isoformat() == tomorrow_iso


def test_mark_followup_done_clears_date_in_sqlite_and_updates_counts(seeded_env):
    target_id = seeded_env["lead_ids"]["Today Lead"]

    done_resp = seeded_env["client"].patch(
        f"/api/leads/{target_id}/follow-up/done",
        headers=seeded_env["sales_headers"],
    )
    assert done_resp.status_code == 200
    assert done_resp.json()["follow_up_at"] is None

    today_items = seeded_env["client"].get(
        "/api/follow-ups?tab=today",
        headers=seeded_env["admin_headers"],
    ).json()
    assert today_items == []

    counts = seeded_env["client"].get(
        "/api/follow-ups/counts",
        headers=seeded_env["admin_headers"],
    ).json()
    assert counts["today_count"] == 0
    assert counts["total_count"] == 4

    with seeded_env["SessionFactory"]() as fresh_db:
        saved = fresh_db.get(Lead, target_id)
        assert saved is not None
        assert saved.follow_up_at is None


def test_invalid_reschedule_date_and_permissions_enforced(seeded_env):
    other_rep_lead_id = seeded_env["lead_ids"]["Day 7 Lead"]

    bad_date = seeded_env["client"].patch(
        f"/api/leads/{seeded_env['lead_ids']['Today Lead']}/follow-up",
        json={"follow_up_at": ""},
        headers=seeded_env["admin_headers"],
    )
    assert bad_date.status_code == 422

    sales_forbidden_reschedule = seeded_env["client"].patch(
        f"/api/leads/{other_rep_lead_id}/follow-up",
        json={"follow_up_at": seeded_env["today"].isoformat()},
        headers=seeded_env["sales_headers"],
    )
    sales_forbidden_done = seeded_env["client"].patch(
        f"/api/leads/{other_rep_lead_id}/follow-up/done",
        headers=seeded_env["sales_headers"],
    )
    missing_lead = seeded_env["client"].patch(
        "/api/leads/999999/follow-up/done",
        headers=seeded_env["admin_headers"],
    )
    assert sales_forbidden_reschedule.status_code == 403
    assert sales_forbidden_done.status_code == 403
    assert missing_lead.status_code == 404


def test_unauthenticated_followup_requests_rejected(seeded_env):
    lead_id = seeded_env["lead_ids"]["Today Lead"]
    assert seeded_env["client"].get("/api/follow-ups?tab=today").status_code == 401
    assert seeded_env["client"].get("/api/follow-ups/counts").status_code == 401
    assert (
        seeded_env["client"]
        .patch(
            f"/api/leads/{lead_id}/follow-up",
            json={"follow_up_at": seeded_env["today"].isoformat()},
        )
        .status_code
        == 401
    )
    assert (
        seeded_env["client"].patch(f"/api/leads/{lead_id}/follow-up/done").status_code == 401
    )
