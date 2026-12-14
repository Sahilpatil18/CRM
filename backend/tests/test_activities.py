"""Tests for Lead Activity History retrieval and manual/automatic activity creation."""

from typing import Dict

from fastapi.testclient import TestClient


def test_get_lead_activities_returns_newest_first(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Activities are returned newest-first with user attribution."""
    resp = client.get("/api/v1/leads/LD-1001/activities", headers=auth_headers["sales_one"])
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 2
    assert items[0]["id"] == "ACT-1002"
    assert items[0]["activity_type"] == "Stage Changed"
    assert items[0]["created_by_name"] == "Sharayu"
    assert items[1]["id"] == "ACT-1001"
    assert items[1]["activity_type"] == "Lead Created"


def test_create_manual_activity_success(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Authorized user can create a new activity record on a lead."""
    payload = {
        "activity_type": "Call Logged",
        "description": "Discussed enterprise pricing and implementation timeline.",
        "old_value": None,
        "new_value": "Follow-up scheduled",
    }
    create_resp = client.post(
        "/api/v1/leads/LD-1001/activities",
        json=payload,
        headers=auth_headers["sales_one"],
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["lead_id"] == "LD-1001"
    assert created["activity_type"] == "Call Logged"
    assert created["created_by"] == "usr-sales-1"
    assert created["created_by_name"] == "Sharayu"

    list_resp = client.get(
        "/api/v1/leads/LD-1001/activities",
        headers=auth_headers["sales_one"],
    )
    assert list_resp.status_code == 200
    assert list_resp.json()[0]["id"] == created["id"]


def test_activities_enforce_ownership_and_missing_lead(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Sales Rep cannot read or post activities on another rep's lead."""
    get_other = client.get(
        "/api/v1/leads/LD-1004/activities",
        headers=auth_headers["sales_one"],
    )
    assert get_other.status_code == 404

    post_other = client.post(
        "/api/v1/leads/LD-1004/activities",
        json={"activity_type": "Call Logged", "description": "Unauthorized note"},
        headers=auth_headers["sales_one"],
    )
    assert post_other.status_code == 404

    missing = client.get(
        "/api/v1/leads/LD-DOES-NOT-EXIST/activities",
        headers=auth_headers["admin"],
    )
    assert missing.status_code == 404


def test_stage_change_records_activity_automatically(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """PATCH stage creates a corresponding activity record in the same transaction."""
    patch_resp = client.patch(
        "/api/v1/leads/LD-1002/stage",
        json={"stage": "Qualified"},
        headers=auth_headers["sales_one"],
    )
    assert patch_resp.status_code == 200

    activities = client.get(
        "/api/v1/leads/LD-1002/activities",
        headers=auth_headers["sales_one"],
    ).json()
    assert len(activities) == 1
    assert activities[0]["activity_type"] == "Stage Changed"
    assert activities[0]["old_value"] == "New"
    assert activities[0]["new_value"] == "Qualified"
