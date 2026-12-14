"""Tests for Dashboard Summary statistics and role-based scoping."""

from typing import Dict

from fastapi.testclient import TestClient


def test_dashboard_summary_admin_sees_overall_stats(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Admin receives aggregated metrics across all leads in the CRM."""
    resp = client.get("/api/v1/dashboard/summary", headers=auth_headers["admin"])
    assert resp.status_code == 200
    data = resp.json()

    assert data["total_leads"] == 5
    assert data["new_leads"] == 1
    assert data["qualified_leads"] == 1
    assert data["won_leads"] == 1
    assert data["lost_leads"] == 1
    # Open stages: LD-1001 (480k) + LD-1002 (225k) + LD-1004 (750k) = 1,455,000
    assert data["total_pipeline_value"] == 1455000.0
    assert data["won_deal_value"] == 360000.0
    # 1 won / (1 won + 1 lost) = 50.0%
    assert data["conversion_rate"] == 50.0
    # Overdue excluding Won/Lost: LD-1001 and LD-1004 = 2
    assert data["overdue_follow_ups"] == 2
    assert len(data["leads_by_stage"]) == 6


def test_dashboard_summary_sales_rep_sees_own_stats_only(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Sales Rep receives metrics strictly for leads assigned to them."""
    resp = client.get("/api/v1/dashboard/summary", headers=auth_headers["sales_one"])
    assert resp.status_code == 200
    data = resp.json()

    # Sharayu owns LD-1001 (Proposal, 480k, overdue), LD-1002 (New, 225k), LD-1003 (Won, 360k)
    assert data["total_leads"] == 3
    assert data["new_leads"] == 1
    assert data["qualified_leads"] == 0
    assert data["won_leads"] == 1
    assert data["lost_leads"] == 0
    assert data["total_pipeline_value"] == 705000.0
    assert data["won_deal_value"] == 360000.0
    assert data["conversion_rate"] == 100.0
    assert data["overdue_follow_ups"] == 1


def test_dashboard_summary_requires_authentication(client: TestClient) -> None:
    """Unauthenticated dashboard request returns 401."""
    resp = client.get("/api/v1/dashboard/summary")
    assert resp.status_code == 401
