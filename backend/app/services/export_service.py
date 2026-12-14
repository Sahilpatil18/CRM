"""Service functions for Excel-compatible UTF-8 BOM CSV export."""

import csv
import io
from typing import Optional

from sqlalchemy.orm import Session

from app.models.user import User
from app.services.lead_service import build_scoped_leads_query

# Exact column headers matching frontend `src/utils/csvExport.js`
CSV_HEADERS = [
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


def _format_expected_value(value: Optional[float]) -> str | int | float:
    """Format numeric expected value cleanly without trailing `.0` for whole numbers."""
    if value is None:
        return 0
    numeric = float(value)
    return int(numeric) if numeric.is_integer() else numeric


def generate_leads_csv(
    db: Session,
    *,
    current_user: User,
    search: Optional[str] = None,
    stage: Optional[str] = None,
    source: Optional[str] = None,
    assigned_to: Optional[str] = None,
) -> bytes:
    """
    Generate an Excel-compatible UTF-8 BOM CSV payload for authorized leads.

    Returns UTF-8 bytes prefixed with the UTF-8 BOM (`0xEF 0xBB 0xBF`) so
    special characters and Devanagari text open cleanly in Microsoft Excel.
    """
    stmt = build_scoped_leads_query(
        current_user=current_user,
        search=search,
        stage=stage,
        source=source,
        assigned_to=assigned_to,
    )
    leads = list(db.scalars(stmt).all())

    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, quoting=csv.QUOTE_MINIMAL, lineterminator="\r\n")
    writer.writerow(CSV_HEADERS)

    for lead in leads:
        writer.writerow(
            [
                lead.id or "",
                lead.name or "",
                lead.phone or "",
                lead.email or "",
                lead.company or "",
                lead.source or "",
                lead.stage or "",
                lead.lost_reason or "",
                _format_expected_value(lead.expected_value),
                lead.follow_up_date.isoformat() if lead.follow_up_date else "",
                lead.assignee.name if lead.assignee else "",
                lead.created_at.date().isoformat() if lead.created_at else "",
                lead.requirement or "",
            ]
        )

    # Encode with 'utf-8-sig' to prepend UTF-8 BOM automatically
    return buffer.getvalue().encode("utf-8-sig")
