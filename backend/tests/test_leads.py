"""Tests for lead detail, editing, listing, creation, deletion, and pipeline."""

from datetime import datetime, timedelta, timezone
from typing import Dict

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.dependencies.auth import get_current_user
from app.main import app
from app.models.lead import Lead
from app.models.user import User


def test_get_lead_detail_success_for_owner_and_admin(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Owners and Administrators can retrieve lead details."""
    owner_response = client.get(
        "/api/v1/leads/LD-1001",
        headers=auth_headers["sales_one"],
    )

    assert owner_response.status_code == 200
    body = owner_response.json()
    assert body["id"] == "LD-1001"
    assert body["name"] == "Vikramaditya Rao"
    assert body["assigned_to"] == "usr-sales-1"
    assert body["assigned_to_name"] == "Sharayu"
    assert body["stage"] == "Proposal"

    admin_response = client.get(
        "/api/v1/leads/LD-1004",
        headers=auth_headers["admin"],
    )

    assert admin_response.status_code == 200
    assert admin_response.json()["assigned_to_name"] == "Rohan Verma"


def test_sales_rep_cannot_access_another_reps_lead(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """A Sales Representative cannot view or modify another rep's lead."""
    get_response = client.get(
        "/api/v1/leads/LD-1004",
        headers=auth_headers["sales_one"],
    )
    assert get_response.status_code == 404
    assert get_response.json()["detail"] == "Lead Not Found"

    update_response = client.put(
        "/api/v1/leads/LD-1004",
        json={"company": "Hacked Corp"},
        headers=auth_headers["sales_one"],
    )
    assert update_response.status_code == 404
    assert update_response.json()["detail"] == "Lead Not Found"

    stage_response = client.patch(
        "/api/v1/leads/LD-1004/stage",
        json={"stage": "Won"},
        headers=auth_headers["sales_one"],
    )
    assert stage_response.status_code == 404
    assert stage_response.json()["detail"] == "Lead Not Found"


def test_invalid_lead_id_returns_404(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.get(
        "/api/v1/leads/LD-9999",
        headers=auth_headers["admin"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Lead Not Found"


def test_update_lead_preserves_omitted_fields_and_logs_activity(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    before = client.get(
        "/api/v1/leads/LD-1001",
        headers=auth_headers["sales_one"],
    ).json()

    response = client.put(
        "/api/v1/leads/LD-1001",
        json={
            "company": "FinBridge Global Ltd",
            "expected_value": 550000,
        },
        headers=auth_headers["sales_one"],
    )

    assert response.status_code == 200
    updated = response.json()

    assert updated["company"] == "FinBridge Global Ltd"
    assert updated["expected_value"] == 550000.0
    assert updated["name"] == before["name"]
    assert updated["phone"] == before["phone"]
    assert updated["source"] == before["source"]
    assert updated["stage"] == before["stage"]
    assert updated["updated_at"] != before["updated_at"]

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
    missing_reason = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Lost"},
        headers=auth_headers["sales_one"],
    )
    assert missing_reason.status_code == 422

    blank_reason = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Lost", "lost_reason": "   "},
        headers=auth_headers["sales_one"],
    )
    assert blank_reason.status_code == 422

    lost_response = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={
            "stage": "Lost",
            "lost_reason": "Budget constraints",
        },
        headers=auth_headers["sales_one"],
    )
    assert lost_response.status_code == 200
    assert lost_response.json()["stage"] == "Lost"
    assert lost_response.json()["lost_reason"] == "Budget constraints"

    won_response = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Won"},
        headers=auth_headers["sales_one"],
    )
    assert won_response.status_code == 200
    assert won_response.json()["stage"] == "Won"
    assert won_response.json()["lost_reason"] is None

    activities = client.get(
        "/api/v1/leads/LD-1002/activities",
        headers=auth_headers["sales_one"],
    ).json()

    assert [item["activity_type"] for item in activities[:2]] == [
        "Lead Marked Won",
        "Lead Marked Lost",
    ]


def test_lead_board_returns_all_stages_and_respects_filters(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    sales_board = client.get(
        "/api/v1/leads/board",
        headers=auth_headers["sales_one"],
    )

    assert sales_board.status_code == 200
    data = sales_board.json()

    assert [column["stage"] for column in data["stages"]] == [
        "New",
        "Contacted",
        "Qualified",
        "Proposal",
        "Won",
        "Lost",
    ]
    assert data["total_leads"] == 3
    assert data["total_expected_value"] == 1065000.0

    by_stage = {
        column["stage"]: column
        for column in data["stages"]
    }

    assert by_stage["Contacted"]["lead_count"] == 0
    assert by_stage["Contacted"]["total_expected_value"] == 0.0
    assert by_stage["Contacted"]["leads"] == []
    assert by_stage["Proposal"]["lead_count"] == 1
    assert by_stage["Proposal"]["total_expected_value"] == 480000.0

    admin_search = client.get(
        "/api/v1/leads/board?search=ApexBuild",
        headers=auth_headers["admin"],
    )

    assert admin_search.status_code == 200
    assert admin_search.json()["total_leads"] == 1


def test_admin_can_list_leads_with_assignees(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.get(
        "/api/v1/leads",
        headers=auth_headers["admin"],
    )

    assert response.status_code == 200
    data = response.json()

    assert data["total"] == 5
    assert data["page"] == 1
    assert data["limit"] == 20
    assert data["total_pages"] == 1
    assert len(data["items"]) == 5
    assert len(data["assignees"]) == 3


def test_sales_rep_list_is_limited_to_assigned_leads(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.get(
        "/api/v1/leads",
        headers=auth_headers["sales_one"],
    )

    assert response.status_code == 200
    data = response.json()

    assert data["total"] == 3
    assert data["assignees"] == []
    assert all(
        item["assigned_to"] == "usr-sales-1"
        for item in data["items"]
    )


def test_lead_list_search_and_filters(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    search_response = client.get(
        "/api/v1/leads",
        params={"search": "ApexBuild"},
        headers=auth_headers["admin"],
    )
    assert search_response.status_code == 200
    assert search_response.json()["total"] == 1
    assert search_response.json()["items"][0]["name"] == "Siddharth Malhotra"

    stage_response = client.get(
        "/api/v1/leads",
        params={"stage": "Proposal"},
        headers=auth_headers["admin"],
    )
    assert stage_response.status_code == 200
    assert stage_response.json()["total"] == 1

    source_response = client.get(
        "/api/v1/leads",
        params={"source": "Referral"},
        headers=auth_headers["admin"],
    )
    assert source_response.status_code == 200
    assert source_response.json()["total"] == 1

    assigned_response = client.get(
        "/api/v1/leads",
        params={"assigned_to": "usr-sales-2"},
        headers=auth_headers["admin"],
    )
    assert assigned_response.status_code == 200
    assert assigned_response.json()["total"] == 2


def test_sales_rep_cannot_filter_by_assigned_user(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.get(
        "/api/v1/leads",
        params={"assigned_to": "usr-sales-2"},
        headers=auth_headers["sales_one"],
    )

    assert response.status_code == 403


def test_lead_list_pagination(
    client: TestClient,
    test_db_session: Session,
    seeded_data: Dict[str, object],
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    admin: User = seeded_data["admin"]  # type: ignore[assignment]
    now = datetime.now(timezone.utc)

    extra_leads = [
        Lead(
            id=f"LD-PAGE-{index:03d}",
            name=f"Pagination Lead {index:02d}",
            phone=f"980000{index:04d}",
            email=f"pagination{index}@example.org",
            company=f"Pagination Company {index}",
            source="Website",
            stage="New",
            expected_value=1000,
            assigned_to=admin.id,
            created_by=admin.id,
            created_at=now + timedelta(minutes=index),
        )
        for index in range(1, 21)
    ]

    test_db_session.add_all(extra_leads)
    test_db_session.commit()

    page_one = client.get(
        "/api/v1/leads",
        params={"page": 1, "limit": 20},
        headers=auth_headers["admin"],
    )
    page_two = client.get(
        "/api/v1/leads",
        params={"page": 2, "limit": 20},
        headers=auth_headers["admin"],
    )

    assert page_one.status_code == 200
    assert page_two.status_code == 200
    assert len(page_one.json()["items"]) == 20
    assert len(page_two.json()["items"]) == 5
    assert page_one.json()["total"] == 25
    assert page_one.json()["total_pages"] == 2

    page_one_ids = {
        item["id"]
        for item in page_one.json()["items"]
    }
    page_two_ids = {
        item["id"]
        for item in page_two.json()["items"]
    }
    assert page_one_ids.isdisjoint(page_two_ids)


def test_admin_can_create_lead(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.post(
        "/api/v1/leads",
        json={
            "name": "Zoya Khan",
            "phone": "9811220099",
            "email": "zoya@acme.in",
            "company": "Acme Corp",
            "source": "Website",
            "stage": "New",
            "assigned_to": "usr-sales-1",
            "follow_up_at": "2026-12-20",
        },
        headers=auth_headers["admin"],
    )

    assert response.status_code == 201
    created = response.json()

    assert created["name"] == "Zoya Khan"
    assert created["assigned_to"] == "usr-sales-1"
    assert created["assigned_to_name"] == "Sharayu"
    assert created["follow_up_at"] == "2026-12-20T00:00:00Z"

    list_response = client.get(
        "/api/v1/leads",
        headers=auth_headers["admin"],
    )
    assert list_response.status_code == 200
    assert list_response.json()["total"] == 6


def test_sales_rep_create_is_auto_assigned(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.post(
        "/api/v1/leads",
        json={
            "name": "Maya Rao",
            "phone": "9822334455",
            "source": "Referral",
        },
        headers=auth_headers["sales_one"],
    )

    assert response.status_code == 201
    assert response.json()["assigned_to"] == "usr-sales-1"

    forbidden_response = client.post(
        "/api/v1/leads",
        json={
            "name": "Blocked Assignment",
            "phone": "9822334456",
            "source": "Referral",
            "assigned_to": "usr-sales-2",
        },
        headers=auth_headers["sales_one"],
    )
    assert forbidden_response.status_code == 403


def test_admin_can_delete_lead(
    client: TestClient,
    test_db_session: Session,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    delete_response = client.delete(
        "/api/v1/leads/LD-1001",
        headers=auth_headers["admin"],
    )

    assert delete_response.status_code == 200
    assert delete_response.json()["deleted_id"] == "LD-1001"
    assert test_db_session.get(Lead, "LD-1001") is None


def test_sales_rep_cannot_delete_lead(
    client: TestClient,
    test_db_session: Session,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    delete_response = client.delete(
        "/api/v1/leads/LD-1001",
        headers=auth_headers["sales_one"],
    )

    assert delete_response.status_code == 403
    assert test_db_session.get(Lead, "LD-1001") is not None


def test_delete_non_existing_lead_returns_404(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.delete(
        "/api/v1/leads/LD-9999",
        headers=auth_headers["admin"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Lead not found."


def test_unauthorized_requests_are_rejected(
    client: TestClient,
) -> None:
    get_response = client.get("/api/v1/leads")
    post_response = client.post(
        "/api/v1/leads",
        json={
            "name": "Test Lead",
            "phone": "9876543210",
            "source": "Website",
        },
    )
    delete_response = client.delete("/api/v1/leads/LD-1001")
    bad_token_response = client.get(
        "/api/v1/leads",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )

    assert get_response.status_code == 401
    assert post_response.status_code == 401
    assert delete_response.status_code == 401
    assert bad_token_response.status_code == 401


def test_unauthorized_requests_and_dependency_override(
    client: TestClient,
    seeded_data: Dict[str, object],
) -> None:
    """Protected endpoints support dependency overrides."""
    admin_user: User = seeded_data["admin"]  # type: ignore[assignment]
    app.dependency_overrides[get_current_user] = lambda: admin_user

    try:
        response = client.get("/api/v1/leads/LD-1004")
        assert response.status_code == 200
        assert response.json()["id"] == "LD-1004"
    finally:
        app.dependency_overrides.pop(get_current_user, None)