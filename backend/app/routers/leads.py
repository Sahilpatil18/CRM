from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.lead import (
    DeleteLeadResponse,
    LeadCreate,
    LeadListItem,
    LeadListResponse,
)
from app.services.lead_service import create_lead, delete_lead, list_leads

router = APIRouter(prefix="/api/leads", tags=["Leads"])


@router.get(
    "",
    response_model=LeadListResponse,
    summary="List leads with search, filters, role scoping, and pagination",
)
def get_leads(
    search: str | None = Query(default=None, max_length=120),
    stage: str | None = Query(default=None, max_length=40),
    source: str | None = Query(default=None, max_length=60),
    assigned_to: int | None = Query(default=None, ge=1),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LeadListResponse:
    """Return paginated leads ordered newest first according to user role."""
    return list_leads(
        db=db,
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
    response_model=LeadListItem,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new lead",
)
def add_lead(
    payload: LeadCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LeadListItem:
    """Create a new lead in the database."""
    return create_lead(db=db, current_user=current_user, payload=payload)


@router.delete(
    "/{lead_id}",
    response_model=DeleteLeadResponse,
    summary="Delete a lead (Admin only)",
)
def remove_lead(
    lead_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteLeadResponse:
    """Delete a lead by ID. Restricted to Admin users."""
    return delete_lead(db=db, current_user=current_user, lead_id=lead_id)
