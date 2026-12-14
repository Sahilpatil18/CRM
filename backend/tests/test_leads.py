"""Tests for Lead Detail, Lead Editing, Stage Update, Board, Ownership, and Auth."""

from datetime import timedelta
from typing import Dict

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.dependencies.auth import get_current_user
from app.main import app
from app.models.user import User


def test_get_lead_detail_success_for_owner_and_admin(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Owner Sales Rep and Admin can retrieve full lead detail."""
    rep_resp = client.get("/api/v1/leads/LD-1001", headers=auth_headers["sales_one"])
    assert rep_resp.status_code == 200
    body = rep_resp.json()
    assert body["id"] == "LD-1001"
    assert body["name"] == "Vikramaditya Rao"
    assert body["assigned_to"] == "usr-sales-1"
    assert body["assigned_to_name"] == "Sharayu"
    assert body["stage"] == "Proposal"

    admin_resp = client.get("/api/v1/leads/LD-1004", headers=auth_headers["admin"])
    assert admin_resp.status_code == 200
    assert admin_resp.json()["assigned_to_name"] == "Rohan Verma"


def test_sales_rep_cannot_access_another_reps_lead(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Sales Rep requesting another rep's lead receives 404 Lead Not Found."""
    get_resp = client.get("/api/v1/leads/LD-1004", headers=auth_headers["sales_one"])
    assert get_resp.status_code == 404
    assert get_resp.json()["detail"] == "Lead Not Found"

    put_resp = client.put(
        "/api/v1/leads/LD-1004",
        json={"company": "Hacked Corp"},
        headers=auth_headers["sales_one"],
    )
    assert put_resp.status_code == 404
    assert put_resp.json()["detail"] == "Lead Not Found"

    patch_resp = client.patch(
        "/api/v1/leads/LD-1004/stage",
        json={"stage": "Won"},
        headers=auth_headers["sales_one"],
    )
    assert patch_resp.status_code == 404
    assert patch_resp.json()["detail"] == "Lead Not Found"


def test_invalid_lead_id_returns_404(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Unknown lead ID returns 404 Lead Not Found."""
    resp = client.get("/api/v1/leads/LD-9999", headers=auth_headers["admin"])
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Lead Not Found"


def test_update_lead_preserves_omitted_fields_and_updates_timestamp(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """PUT updates only provided fields, preserves others, refreshes updated_at, and logs activity."""
    before = client.get("/api/v1/leads/LD-1001", headers=auth_headers["sales_one"]).json()

    resp = client.put(
        "/api/v1/leads/LD-1001",
        json={
            "company": "FinBridge Global Ltd",
            "expected_value": 550000,
        },
        headers=auth_headers["sales_one"],
    )
    assert resp.status_code == 200
    updated = resp.json()

    assert updated["company"] == "FinBridge Global Ltd"
    assert updated["expected_value"] == 550000.0
    # Unchanged fields remain preserved
    assert updated["name"] == before["name"]
    assert updated["phone"] == before["phone"]
    assert updated["source"] == before["source"]
    assert updated["stage"] == before["stage"]
    assert updated["updated_at"] != before["updated_at"]

    # Verify automatic Lead Updated activity was created
    activities = client.get(
        "/api/v1/leads/LD-1001/activities",
        headers=auth_headers["sales_one"],
    ).json()
    assert activities[0]["activity_type"] == "Lead Updated"
    assert "Company" in activities[0]["description"]
    assert "Expected Value" in activities[0]["description"]


def test_update_lead_stage_won_and_lost_reason_validation(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Changing to Lost requires lost_reason; other stages clear lost_reason."""
    # Missing lost_reason when moving to Lost -> 422
    missing_reason = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Lost"},
        headers=auth_headers["sales_one"],
    )
    assert missing_reason.status_code == 422

    # Whitespace-only lost_reason -> 422
    blank_reason = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Lost", "lost_reason": "   "},
        headers=auth_headers["sales_one"],
    )
    assert blank_reason.status_code == 422

    # Valid Lost update
    lost_ok = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Lost", "lost_reason": "Budget constraints"},
        headers=auth_headers["sales_one"],
    )
    assert lost_ok.status_code == 200
    assert lost_ok.json()["stage"] == "Lost"
    assert lost_ok.json()["lost_reason"] == "Budget constraints"

    # Moving away from Lost clears lost_reason and logs Lead Marked Won
    won_ok = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Won"},
        headers=auth_headers["sales_one"],
    )
    assert won_ok.status_code == 200
    assert won_ok.json()["stage"] == "Won"
    assert won_ok.json()["lost_reason"] is None

    activities = client.get(
        "/api/v1/leads/LD-1002/activities",
        headers=auth_headers["sales_one"],
    ).json()
    assert [a["activity_type"] for a in activities[:2]] == [
        "Lead Marked Won",
        "Lead Marked Lost",
    ]


def test_lead_board_returns_all_six_stages_and_respects_filters(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Board endpoint returns all 6 stages even when empty and enforces role scoping."""
    # Sales Rep 1 owns 3 leads (Proposal, New, Won) -> 3 stages empty
    rep_board = client.get("/api/v1/leads/board", headers=auth_headers["sales_one"])
    assert rep_board.status_code == 200
    data = rep_board.json()
    stage_names = [col["stage"] for col in data["stages"]]
    assert stage_names == ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"]
    assert data["total_leads"] == 3
    assert data["total_expected_value"] == 1065000.0

    by_stage = {col["stage"]: col for col in data["stages"]}
    assert by_stage["Contacted"]["lead_count"] == 0
    assert by_stage["Contacted"]["total_expected_value"] == 0.0
    assert by_stage["Contacted"]["leads"] == []
    assert by_stage["Proposal"]["lead_count"] == 1
    assert by_stage["Proposal"]["total_expected_value"] == 480000.0

    # Admin sees all 5 leads and can search/filter
    admin_search = client.get(
        "/api/v1/leads/board?search=ApexBuild",
        headers=auth_headers["admin"],
    )
    assert admin_search.status_code == 200
    assert admin_search.json()["total_leads"] == 1


def test_unauthorized_requests_and_dependency_override(
    client: TestClient,
    seeded_data: Dict[str, object],
) -> None:
    """Protected endpoints reject missing/invalid/expired JWTs and support dependency overrides."""
    # No Authorization header
    no_auth = client.get("/api/v1/leads/LD-1001")
    assert no_auth.status_code == 401

    # Tampered token
    bad_auth = client.get(
        "/api/v1/leads/LD-1001",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert bad_auth.status_code == 401

    # Expired token
    sales_one: User = seeded_data["sales_one"]  # type: ignore[assignment]
    expired_token = create_access_token(
        subject=sales_one.id,
        role=sales_one.role,
        expires_delta=timedelta(minutes=-5),
    )
    expired_resp = client.get(
        "/api/v1/leads/LD-1001",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired_resp.status_code == 401

    # Dependency override test pattern
    admin_user: User = seeded_data["admin"]  # type: ignore[assignment]
    app.dependency_overrides[get_current_user] = lambda: admin_user
    try:
        override_resp = client.get("/api/v1/leads/LD-1004")
        assert override_resp.status_code == 200
        assert override_resp.json()["id"] == "LD-1004"
    finally:
        app.dependency_overrides.pop(get_current_user, None)
