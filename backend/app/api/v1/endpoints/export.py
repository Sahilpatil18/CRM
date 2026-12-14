"""CSV Export API endpoint for downloading authorized leads."""

from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.services import export_service

router = APIRouter(prefix="/leads", tags=["CSV Export"])


@router.get(
    "/export",
    summary="Export Leads as CSV",
    description=(
        "Download authorized leads as an Excel-compatible UTF-8 BOM CSV file "
        "using the exact column headers from the frontend exporter. "
        "Supports optional search, stage, source, and Admin assigned_to filters."
    ),
    responses={
        200: {
            "content": {"text/csv": {}},
            "description": "Downloadable CSV file containing matching authorized leads.",
        }
    },
)
def export_leads_csv(
    search: Optional[str] = Query(
        default=None,
        description="Search by lead name, phone, email, or company.",
    ),
    stage: Optional[str] = Query(
        default=None,
        description="Filter by stage (New, Contacted, Qualified, Proposal, Won, Lost, or __IN_PROGRESS__).",
    ),
    source: Optional[str] = Query(
        default=None,
        description="Filter by lead acquisition source.",
    ),
    assigned_to: Optional[str] = Query(
        default=None,
        description="Admin-only filter by assigned Sales Rep user ID.",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Stream an Excel-compatible UTF-8 BOM CSV file of authorized leads."""
    csv_bytes = export_service.generate_leads_csv(
        db,
        current_user=current_user,
        search=search,
        stage=stage,
        source=source,
        assigned_to=assigned_to,
    )
    filename = f"leads-{date.today().isoformat()}.csv"

    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )
