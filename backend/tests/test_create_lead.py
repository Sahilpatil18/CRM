"""Tests for authenticated lead creation."""

from typing import Dict

from fastapi.testclient import TestClient


def test_admin_can_create_lead_and_records_activity(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.post(
        "/api/v1/leads",
        headers=auth_headers["admin"],
        json={
            "name": "New API Lead",
            "phone": "9876543210",
            "email": "new.lead@example.com",
            "company": "Example Co",
            "source": "Website",
            "assigned_to": "usr-sales-1",
            "expected_value": 125000,
        },
    )

    assert response.status_code == 201
    lead = response.json()
    assert lead["id"]
    assert lead["name"] == "New API Lead"
    assert lead["assigned_to"] == "usr-sales-1"
    assert lead["created_by"] == "usr-admin-1"

    activities = client.get(
        f"/api/v1/leads/{lead['id']}/activities",
        headers=auth_headers["admin"],
    )
    assert activities.status_code == 200
    assert activities.json()[0]["activity_type"] == "Lead Created"


def test_sales_rep_creation_assigns_lead_to_self(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    response = client.post(
        "/api/v1/leads",
        headers=auth_headers["sales_one"],
        json={
            "name": "Sales Created Lead",
            "phone": "9876543211",
            "source": "Referral",
        },
    )

    assert response.status_code == 201
    assert response.json()["assigned_to"] == "usr-sales-1"
    assert response.json()["created_by"] == "usr-sales-1"
