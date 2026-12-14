from datetime import datetime, timedelta, timezone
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
from app.models.note import Note
from app.models.user import User


@pytest.fixture()
def db_session_factory(tmp_path):
    """Create an isolated temporary SQLite test database and session factory."""
    test_db_path = tmp_path / "test_notes.db"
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
    """FastAPI TestClient opening a fresh DB session per request (verifies real commits)."""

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
    """Seed Admin, two Sales users, and leads belonging to different reps."""
    test_client, SessionFactory = client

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
            name="Other Sales Rep",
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

        lead_sales_one = Lead(
            name="Meera Krishnan",
            phone="9845091234",
            email="meera@cloudspire.io",
            company="CloudSpire Systems",
            source="Website",
            stage="New",
            assigned_to=sales_one.id,
            created_by=admin.id,
        )
        lead_sales_two = Lead(
            name="Kabir Malhotra",
            phone="9910776655",
            email="kabir@apexbuild.co",
            company="ApexBuild Infra",
            source="LinkedIn",
            stage="Qualified",
            assigned_to=sales_two.id,
            created_by=admin.id,
        )
        db.add_all([lead_sales_one, lead_sales_two])
        db.commit()
        db.refresh(lead_sales_one)
        db.refresh(lead_sales_two)

        admin_id = admin.id
        sales_one_id = sales_one.id
        sales_two_id = sales_two.id
        lead_one_id = lead_sales_one.id
        lead_two_id = lead_sales_two.id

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
        "admin_id": admin_id,
        "sales_one_id": sales_one_id,
        "sales_two_id": sales_two_id,
        "lead_one_id": lead_one_id,
        "lead_two_id": lead_two_id,
        "admin_headers": {"Authorization": f"Bearer {admin_token}"},
        "sales_headers": {"Authorization": f"Bearer {sales_token}"},
    }


def test_authenticated_user_can_add_note_and_saved_in_sqlite(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    resp = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={"content": "Customer requested a product demo next week."},
        headers=seeded_env["sales_headers"],
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["lead_id"] == lead_id
    assert data["user_id"] == seeded_env["sales_one_id"]
    assert data["content"] == "Customer requested a product demo next week."
    assert data["author_name"] == "Sales User"
    assert data["created_at"]

    # Verify directly in a fresh SQLite session
    with seeded_env["SessionFactory"]() as verify_db:
        saved = verify_db.get(Note, data["id"])
        assert saved is not None
        assert saved.lead_id == lead_id
        assert saved.user_id == seeded_env["sales_one_id"]
        assert saved.content == "Customer requested a product demo next week."


def test_empty_note_rejected(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    resp = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={"content": ""},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 422


def test_whitespace_only_note_rejected(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    resp = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={"content": "   \n\t   "},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 422


def test_get_notes_retrieves_newest_first_with_author_and_created_at(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    t_old = datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)
    t_new = t_old + timedelta(hours=3)

    with seeded_env["SessionFactory"]() as db:
        db.add_all(
            [
                Note(
                    lead_id=lead_id,
                    user_id=seeded_env["sales_one_id"],
                    content="Initial discovery call completed.",
                    created_at=t_old,
                ),
                Note(
                    lead_id=lead_id,
                    user_id=seeded_env["admin_id"],
                    content="Shared enterprise pricing deck.",
                    created_at=t_new,
                ),
            ]
        )
        db.commit()

    resp = seeded_env["client"].get(
        f"/api/leads/{lead_id}/notes",
        headers=seeded_env["sales_headers"],
    )
    assert resp.status_code == 200
    notes = resp.json()
    assert len(notes) == 2
    assert notes[0]["content"] == "Shared enterprise pricing deck."
    assert notes[0]["author_name"] == "Admin User"
    assert notes[0]["lead_id"] == lead_id
    assert notes[0]["created_at"]
    assert notes[1]["content"] == "Initial discovery call completed."
    assert notes[1]["author_name"] == "Sales User"


def test_notes_isolated_per_lead_and_empty_list_when_none(seeded_env):
    lead_one = seeded_env["lead_one_id"]
    lead_two = seeded_env["lead_two_id"]

    # Empty list initially
    empty_resp = seeded_env["client"].get(
        f"/api/leads/{lead_two}/notes",
        headers=seeded_env["admin_headers"],
    )
    assert empty_resp.status_code == 200
    assert empty_resp.json() == []

    # Add note to lead_one only
    seeded_env["client"].post(
        f"/api/leads/{lead_one}/notes",
        json={"content": "Note strictly for Lead One."},
        headers=seeded_env["admin_headers"],
    )

    resp_one = seeded_env["client"].get(
        f"/api/leads/{lead_one}/notes",
        headers=seeded_env["admin_headers"],
    )
    resp_two = seeded_env["client"].get(
        f"/api/leads/{lead_two}/notes",
        headers=seeded_env["admin_headers"],
    )
    assert len(resp_one.json()) == 1
    assert resp_one.json()[0]["lead_id"] == lead_one
    assert resp_two.json() == []


def test_author_comes_from_authenticated_user_not_request_body(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    resp = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={
            "content": "Attempted spoofed author check.",
            "user_id": seeded_env["admin_id"],
            "author_name": "Spoofed Admin",
        },
        headers=seeded_env["sales_headers"],
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["user_id"] == seeded_env["sales_one_id"]
    assert data["author_name"] == "Sales User"


def test_non_existing_lead_returns_404(seeded_env):
    post_resp = seeded_env["client"].post(
        "/api/leads/999999/notes",
        json={"content": "Missing lead test."},
        headers=seeded_env["admin_headers"],
    )
    get_resp = seeded_env["client"].get(
        "/api/leads/999999/notes",
        headers=seeded_env["admin_headers"],
    )
    assert post_resp.status_code == 404
    assert get_resp.status_code == 404


def test_unauthenticated_note_requests_rejected(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    post_no_auth = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={"content": "Should fail"},
    )
    get_no_auth = seeded_env["client"].get(f"/api/leads/{lead_id}/notes")
    get_bad_auth = seeded_env["client"].get(
        f"/api/leads/{lead_id}/notes",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert post_no_auth.status_code == 401
    assert get_no_auth.status_code == 401
    assert get_bad_auth.status_code == 401


def test_existing_lead_access_permissions_respected(seeded_env):
    lead_two = seeded_env["lead_two_id"]  # Assigned to sales_two

    # Admin can add and view notes on any lead
    admin_post = seeded_env["client"].post(
        f"/api/leads/{lead_two}/notes",
        json={"content": "Admin oversight note."},
        headers=seeded_env["admin_headers"],
    )
    assert admin_post.status_code == 201
    admin_get = seeded_env["client"].get(
        f"/api/leads/{lead_two}/notes",
        headers=seeded_env["admin_headers"],
    )
    assert admin_get.status_code == 200
    assert len(admin_get.json()) == 1

    # Sales User cannot add or view notes for a lead assigned to Other Sales Rep
    sales_post = seeded_env["client"].post(
        f"/api/leads/{lead_two}/notes",
        json={"content": "Unauthorized cross-rep note."},
        headers=seeded_env["sales_headers"],
    )
    sales_get = seeded_env["client"].get(
        f"/api/leads/{lead_two}/notes",
        headers=seeded_env["sales_headers"],
    )
    assert sales_post.status_code == 403
    assert sales_get.status_code == 403


def test_notes_persist_across_new_database_sessions(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    create_resp = seeded_env["client"].post(
        f"/api/leads/{lead_id}/notes",
        json={"content": "Follow-up confirmed for Friday 4 PM."},
        headers=seeded_env["admin_headers"],
    )
    assert create_resp.status_code == 201
    created_id = create_resp.json()["id"]

    # New session simulates backend/request restart reading committed SQLite data
    with seeded_env["SessionFactory"]() as fresh_session:
        rows = fresh_session.query(Note).filter(Note.lead_id == lead_id).all()
        assert len(rows) == 1
        assert rows[0].id == created_id
        assert rows[0].content == "Follow-up confirmed for Friday 4 PM."

    get_resp = seeded_env["client"].get(
        f"/api/leads/{lead_id}/notes",
        headers=seeded_env["admin_headers"],
    )
    assert get_resp.status_code == 200
    assert len(get_resp.json()) == 1
    assert get_resp.json()[0]["id"] == created_id


def test_notes_have_no_edit_or_delete_endpoints(seeded_env):
    lead_id = seeded_env["lead_one_id"]
    put_resp = seeded_env["client"].put(
        f"/api/leads/{lead_id}/notes",
        json={"content": "Edit"},
        headers=seeded_env["admin_headers"],
    )
    patch_resp = seeded_env["client"].patch(
        f"/api/leads/{lead_id}/notes",
        json={"content": "Patch"},
        headers=seeded_env["admin_headers"],
    )
    del_resp = seeded_env["client"].delete(
        f"/api/leads/{lead_id}/notes",
        headers=seeded_env["admin_headers"],
    )
    assert put_resp.status_code == 405
    assert patch_resp.status_code == 405
    assert del_resp.status_code == 405
