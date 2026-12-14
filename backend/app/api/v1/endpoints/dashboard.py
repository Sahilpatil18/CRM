"""Dashboard Summary API endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.dashboard import DashboardSummaryResponse
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse,
    summary="Get Dashboard Summary",
    description=(
        "Return CRM summary metrics (lead counts, pipeline value, won value, "
        "conversion rate, overdue follow-ups, and stage/source breakdowns). "
        "Admins receive overall statistics; Sales Reps receive statistics for "
        "their own leads only."
    ),
)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardSummaryResponse:
    """Return role-scoped dashboard summary metrics."""
    return dashboard_service.get_dashboard_summary(db, current_user=current_user)
