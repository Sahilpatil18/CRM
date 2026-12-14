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
from app.models.user import User


@pytest.fixture()
def db_session(tmp_path):
    """Create an isolated temporary SQLite test database for every test."""
    test_db_path = tmp_path / "test_leads.db"
    test_engine = create_engine(
        f"sqlite:///{test_db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture()
def client(db_session):
    """FastAPI TestClient wired to the isolated test SQLite database."""

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, db_session
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_env(client):
    """Seed Admin, two Sales users, and 25 leads across roles, stages, and sources."""
    test_client, db = client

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

    base_time = datetime(2026, 12, 1, 9, 0, tzinfo=timezone.utc)
    leads = [
        Lead(
            name="Aarav Mehta",
            phone="9820111222",
            email="aarav@fincorp.in",
            company="FinCorp India",
            source="LinkedIn",
            stage="Proposal",
            assigned_to=sales_one.id,
            follow_up_at=base_time + timedelta(days=5),
            created_by=admin.id,
            created_at=base_time + timedelta(hours=1),
        ),
        Lead(
            name="Diya Kulkarni",
            phone="9845009988",
            email="diya@cloudpeak.io",
            company="CloudPeak Systems",
            source="Website",
            stage="New",
            assigned_to=sales_one.id,
            follow_up_at=base_time + timedelta(days=4),
            created_by=admin.id,
            created_at=base_time + timedelta(hours=2),
        ),
        Lead(
            name="Kabir Malhotra",
            phone="9910776655",
            email="kabir@apexbuild.co",
            company="ApexBuild Infra",
            source="Google Ads",
            stage="Qualified",
            assigned_to=sales_two.id,
            follow_up_at=base_time + timedelta(days=6),
            created_by=admin.id,
            created_at=base_time + timedelta(hours=3),
        ),
        Lead(
            name="Nisha Verma",
            phone="9765889900",
            email="nisha@luminaed.com",
            company="Lumina EdTech",
            source="Referral",
            stage="Won",
            assigned_to=admin.id,
            follow_up_at=None,
            created_by=admin.id,
            created_at=base_time + timedelta(hours=4),
        ),
    ]

    # Add 21 more leads (total = 25) so Admin pagination (20 per page) spans 2 pages
    for idx in range(1, 22):
        assignee = sales_one.id if idx % 2 == 0 else sales_two.id
        leads.append(
            Lead(
                name=f"Prospect {idx:02d}",
                phone=f"980000{idx:04d}",
                email=f"prospect{idx}@example.org",
                company=f"Venture {idx} Pvt Ltd",
                source="Website" if idx % 2 == 0 else "Cold Call",
                stage="New" if idx % 3 == 0 else "Contacted",
                assigned_to=assignee,
                follow_up_at=base_time + timedelta(days=idx),
                created_by=admin.id,
                created_at=base_time + timedelta(hours=4 + idx),
            )
        )

    db.add_all(leads)
    db.commit()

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
        "db": db,
        "admin": admin,
        "sales_one": sales_one,
        "sales_two": sales_two,
        "admin_headers": {"Authorization": f"Bearer {admin_token}"},
        "sales_headers": {"Authorization": f"Bearer {sales_token}"},
    }


def test_admin_can_fetch_all_leads(seeded_env):
    resp = seeded_env["client"].get("/api/leads", headers=seeded_env["admin_headers"])
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 25
    assert data["page"] == 1
    assert data["limit"] == 20
    assert data["total_pages"] == 2
    assert len(data["items"]) == 20
    assert len(data["assignees"]) == 3


def test_sales_fetches_only_assigned_leads(seeded_env):
    resp = seeded_env["client"].get("/api/leads", headers=seeded_env["sales_headers"])
    assert resp.status_code == 200
    data = resp.json()
    # 2 initial leads + 10 even Prospect leads = 12 assigned to sales_one
    assert data["total"] == 12
    assert len(data["items"]) == 12
    assert data["assignees"] == []
    assert all(item["assigned_to"] == seeded_env["sales_one"].id for item in data["items"])


def test_search_by_lead_name(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"search": "Aarav"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "Aarav Mehta"


def test_search_by_phone(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"search": "9845009988"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "Diya Kulkarni"


def test_search_by_email(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"search": "kabir@apexbuild.co"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "Kabir Malhotra"


def test_search_by_company(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"search": "Lumina EdTech"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "Nisha Verma"


def test_filter_by_stage(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"stage": "Proposal"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["stage"] == "Proposal"


def test_filter_by_source(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"source": "Referral"},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["source"] == "Referral"


def test_admin_can_filter_by_assigned_to(seeded_env):
    sales_two_id = seeded_env["sales_two"].id
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"assigned_to": sales_two_id},
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 12  # Kabir + 11 odd Prospects
    assert all(item["assigned_to"] == sales_two_id for item in data["items"])


def test_sales_cannot_use_assigned_to_filter(seeded_env):
    resp = seeded_env["client"].get(
        "/api/leads",
        params={"assigned_to": seeded_env["sales_two"].id},
        headers=seeded_env["sales_headers"],
    )
    assert resp.status_code == 403


def test_pagination_returns_20_records_per_page(seeded_env):
    page_1 = seeded_env["client"].get(
        "/api/leads",
        params={"page": 1},
        headers=seeded_env["admin_headers"],
    )
    page_2 = seeded_env["client"].get(
        "/api/leads",
        params={"page": 2},
        headers=seeded_env["admin_headers"],
    )
    assert page_1.status_code == 200
    assert page_2.status_code == 200
    assert len(page_1.json()["items"]) == 20
    assert len(page_2.json()["items"]) == 5
    ids_p1 = {item["id"] for item in page_1.json()["items"]}
    ids_p2 = {item["id"] for item in page_2.json()["items"]}
    assert ids_p1.isdisjoint(ids_p2)


def test_newest_leads_appear_first(seeded_env):
    resp = seeded_env["client"].get("/api/leads", headers=seeded_env["admin_headers"])
    assert resp.status_code == 200
    items = resp.json()["items"]
    timestamps = [item["created_at"] for item in items]
    assert timestamps == sorted(timestamps, reverse=True)
    assert items[0]["name"] == "Prospect 21"


def test_admin_can_delete_lead(seeded_env):
    target_id = seeded_env["client"].get(
        "/api/leads",
        params={"search": "Aarav"},
        headers=seeded_env["admin_headers"],
    ).json()["items"][0]["id"]

    delete_resp = seeded_env["client"].delete(
        f"/api/leads/{target_id}",
        headers=seeded_env["admin_headers"],
    )
    assert delete_resp.status_code == 200
    assert delete_resp.json()["deleted_id"] == target_id
    assert seeded_env["db"].get(Lead, target_id) is None


def test_sales_cannot_delete_lead(seeded_env):
    target_id = seeded_env["client"].get(
        "/api/leads",
        params={"search": "Aarav"},
        headers=seeded_env["sales_headers"],
    ).json()["items"][0]["id"]

    delete_resp = seeded_env["client"].delete(
        f"/api/leads/{target_id}",
        headers=seeded_env["sales_headers"],
    )
    assert delete_resp.status_code == 403
    assert seeded_env["db"].get(Lead, target_id) is not None


def test_delete_non_existing_lead_returns_404(seeded_env):
    resp = seeded_env["client"].delete(
        "/api/leads/999999",
        headers=seeded_env["admin_headers"],
    )
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Lead not found."


def test_unauthenticated_requests_rejected(seeded_env):
    get_resp = seeded_env["client"].get("/api/leads")
    post_resp = seeded_env["client"].post(
        "/api/leads",
        json={"name": "Test Lead", "phone": "9876543210", "source": "Website"},
    )
    del_resp = seeded_env["client"].delete("/api/leads/1")
    bad_token_resp = seeded_env["client"].get(
        "/api/leads",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert get_resp.status_code == 401
    assert post_resp.status_code == 401
    assert del_resp.status_code == 401
    assert bad_token_resp.status_code == 401


def test_admin_can_create_lead_and_persists_in_list(seeded_env):
    create_resp = seeded_env["client"].post(
        "/api/leads",
        json={
            "name": "Zoya Khan",
            "phone": "9811220099",
            "email": "zoya@acme.in",
            "company": "Acme Corp",
            "source": "Website",
            "stage": "New",
            "assigned_to": seeded_env["sales_one"].id,
            "follow_up_at": "2026-12-20",
        },
        headers=seeded_env["admin_headers"],
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["name"] == "Zoya Khan"
    assert created["assigned_to"] == seeded_env["sales_one"].id
    assert created["assigned_to_name"] == "Sales User"
    assert seeded_env["db"].get(Lead, created["id"]) is not None

    list_resp = seeded_env["client"].get("/api/leads", headers=seeded_env["admin_headers"])
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 26
    assert list_resp.json()["items"][0]["name"] == "Zoya Khan"


def test_sales_create_lead_auto_assigned_and_cannot_assign_other(seeded_env):
    create_resp = seeded_env["client"].post(
        "/api/leads",
        json={
            "name": "Maya Rao",
            "phone": "9822334455",
            "source": "Referral",
        },
        headers=seeded_env["sales_headers"],
    )
    assert create_resp.status_code == 201
    assert create_resp.json()["assigned_to"] == seeded_env["sales_one"].id

    forbidden_resp = seeded_env["client"].post(
        "/api/leads",
        json={
            "name": "Blocked Assign",
            "phone": "9822334456",
            "source": "Referral",
            "assigned_to": seeded_env["sales_two"].id,
        },
        headers=seeded_env["sales_headers"],
    )
    assert forbidden_resp.status_code == 403
