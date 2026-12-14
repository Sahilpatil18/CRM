"""Tests for Excel-compatible UTF-8 BOM CSV export endpoint."""

import csv
import io
from typing import Dict

from fastapi.testclient import TestClient

EXPECTED_HEADERS = [
    "ID",
    "Name",
    "Phone",
    "Email",
    "Company",
    "Source",
    "Stage",
    "Lost Reason",
    "Expected Value (INR)",
    "Next Follow-up Date",
    "Assigned To",
    "Date Added",
    "Requirement",
]


def test_export_csv_includes_utf8_bom_and_exact_frontend_columns(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """CSV export returns UTF-8 BOM, exact 13 frontend headers, and Unicode text intact."""
    resp = client.get("/api/v1/leads/export", headers=auth_headers["sales_one"])
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    assert "attachment; filename=" in resp.headers["content-disposition"]

    raw_bytes = resp.content
    assert raw_bytes.startswith(b"\xef\xbb\xbf")

    decoded = raw_bytes.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(decoded)))
    assert rows[0] == EXPECTED_HEADERS
    # Sharayu owns 3 leads
    assert len(rows) == 4
    exported_ids = {r[0] for r in rows[1:]}
    assert exported_ids == {"LD-1001", "LD-1002", "LD-1003"}
    assert any("पुणे विभाग" in row[12] for row in rows[1:])


def test_export_csv_admin_filters_and_empty_results(
    client: TestClient,
    auth_headers: Dict[str, Dict[str, str]],
) -> None:
    """Admin can filter exported CSV and empty filter results return headers cleanly."""
    filtered = client.get(
        "/api/v1/leads/export?stage=Lost",
        headers=auth_headers["admin"],
    )
    assert filtered.status_code == 200
    rows = list(csv.reader(io.StringIO(filtered.content.decode("utf-8-sig"))))
    assert len(rows) == 2
    assert rows[1][0] == "LD-1005"
    assert rows[1][7] == "Budget constraints"

    empty = client.get(
        "/api/v1/leads/export?search=NonExistentCompanyXYZ",
        headers=auth_headers["admin"],
    )
    assert empty.status_code == 200
    empty_rows = list(csv.reader(io.StringIO(empty.content.decode("utf-8-sig"))))
    assert empty_rows == [EXPECTED_HEADERS]


def test_export_csv_requires_authentication(client: TestClient) -> None:
    """Unauthenticated CSV export request returns 401."""
    resp = client.get("/api/v1/leads/export")
    assert resp.status_code == 401
