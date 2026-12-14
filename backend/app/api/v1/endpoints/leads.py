"""Lead Detail, Editing, Stage Update, and Pipeline Board API endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.lead import (
    DeleteLeadResponse,
    LeadBoardResponse,
    LeadCreate,
    LeadListResponse,
    LeadResponse,
    LeadStageUpdate,
    LeadUpdate,
)
from app.services import lead_service

router = APIRouter(prefix="/leads", tags=["Leads & Pipeline"])


@router.get(
    "",
    response_model=LeadListResponse,
    summary="List Leads",
    description=(
        "Return paginated leads ordered newest first with search, stage, source, "
        "and Admin-only assigned_to filtering."
    ),
)
def get_leads(
    search: Optional[str] = Query(default=None, max_length=120),
    stage: Optional[str] = Query(default=None, max_length=40),
    source: Optional[str] = Query(default=None, max_length=60),
    assigned_to: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadListResponse:
    """Return paginated leads according to authenticated user role."""
    return lead_service.list_leads(
        db,
        current_user=current_user,
        search=search,
        stage=stage,
        source=source,
        assigned_to=assigned_to,
        page=page,
        limit=limit,
    )


@router.post(
    "",
    response_model=LeadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Lead",
)
def create_lead(
    payload: LeadCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadResponse:
    """Create a lead and persist its creation activity."""
    return lead_service.create_lead(
        db,
        payload=payload,
        current_user=current_user,
    )


@router.get(
    "/board",
    response_model=LeadBoardResponse,
    summary="Get Lead Pipeline Board",
    description=(
        "Return leads grouped across all six canonical pipeline stages "
        "(New, Contacted, Qualified, Proposal, Won, Lost), including empty stages, "
        "lead counts, and total expected deal value per stage. "
        "Sales Reps only see leads assigned to them; Admins see all leads and can "
        "filter by assigned_to."
    ),
)
def get_pipeline_board(
    search: Optional[str] = Query(
        default=None,
        description="Search by lead name, phone, email, or company.",
    ),
    source: Optional[str] = Query(
        default=None,
        description="Filter by lead acquisition source (e.g. 'Website', 'LinkedIn').",
    ),
    assigned_to: Optional[str] = Query(
        default=None,
        description="Admin-only filter by assigned Sales Rep user ID.",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadBoardResponse:
    """Retrieve the 6-column Kanban pipeline board scoped to the authenticated user."""
    return lead_service.get_lead_board(
        db,
        current_user=current_user,
        search=search,
        source=source,
        assigned_to=assigned_to,
    )


@router.get(
    "/{lead_id}",
    response_model=LeadResponse,
    summary="Get Lead Detail",
    description=(
        "Retrieve complete lead information by ID. "
        "Sales Reps receive 404 Lead Not Found if attempting to view another rep's lead."
    ),
)
def get_lead_detail(
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadResponse:
    """Return full details for a single authorized lead."""
    return lead_service.get_lead_detail(
        db,
        lead_id=lead_id,
        current_user=current_user,
    )


@router.put(
    "/{lead_id}",
    response_model=LeadResponse,
    summary="Update Lead",
    description=(
        "Update lead details from the Edit form. Omitted fields keep their existing "
        "values, `updated_at` is refreshed, stage/lost_reason rules are enforced, "
        "and corresponding activity history entries are recorded in the same transaction."
    ),
)
def update_lead(
    payload: LeadUpdate,
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadResponse:
    """Edit an authorized lead and persist changes immediately."""
    return lead_service.update_lead(
        db,
        lead_id=lead_id,
        payload=payload,
        current_user=current_user,
    )


@router.patch(
    "/{lead_id}/stage",
    response_model=LeadResponse,
    summary="Update Lead Stage",
    description=(
        "Immediately update a lead's pipeline stage (used by both Lead Detail and "
        "Pipeline drag-and-drop). Requires `lost_reason` when stage is 'Lost', clears "
        "`lost_reason` for all other stages, and records the activity entry in the same "
        "database transaction."
    ),
)
def update_lead_stage(
    payload: LeadStageUpdate,
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeadResponse:
    """Update a lead's stage immediately and log the stage transition activity."""
    return lead_service.update_lead_stage(
        db,
        lead_id=lead_id,
        payload=payload,
        current_user=current_user,
    )


@router.delete(
    "/{lead_id}",
    response_model=DeleteLeadResponse,
    summary="Delete Lead",
    description="Delete a lead by ID. Restricted to Admin users.",
)
def delete_lead(
    lead_id: str = Path(..., description="Unique lead identifier, e.g. LD-1001"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeleteLeadResponse:
    """Delete a lead (Admin only)."""
    return lead_service.delete_lead(
        db,
        current_user=current_user,
        lead_id=lead_id,
    )
