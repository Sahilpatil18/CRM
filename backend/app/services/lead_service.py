from datetime import date, datetime, timezone
import math

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.lead import Lead
from app.models.user import User
from app.schemas.lead import (
    DeleteLeadResponse,
    LeadAssigneeOption,
    LeadCreate,
    LeadListItem,
    LeadListResponse,
)

IN_PROGRESS_STAGES = ("Contacted", "Qualified", "Proposal")


def _serialize_lead(lead: Lead) -> LeadListItem:
    return LeadListItem(
        id=lead.id,
        name=lead.name,
        phone=lead.phone,
        email=lead.email,
        company=lead.company,
        source=lead.source,
        stage=lead.stage,
        assigned_to=lead.assigned_to,
        assigned_to_name=lead.assignee.name if lead.assignee else None,
        follow_up_at=lead.follow_up_at,
        created_by=lead.created_by,
        created_at=lead.created_at,
    )


def list_leads(
    db: Session,
    current_user: User,
    *,
    search: str | None = None,
    stage: str | None = None,
    source: str | None = None,
    assigned_to: int | None = None,
    page: int = 1,
    limit: int = 20,
) -> LeadListResponse:
    """Return paginated, role-scoped leads ordered newest first."""
    is_admin = current_user.role == "admin"

    if not is_admin and assigned_to is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can filter leads by assigned user.",
        )

    stmt = select(Lead)

    # Preserve existing sales lead visibility policy: Sales sees only leads assigned to them
    if is_admin:
        if assigned_to is not None:
            stmt = stmt.where(Lead.assigned_to == assigned_to)
    else:
        stmt = stmt.where(Lead.assigned_to == current_user.id)

    if search:
        cleaned = search.strip()
        if cleaned:
            pattern = f"%{cleaned}%"
            stmt = stmt.where(
                or_(
                    Lead.name.ilike(pattern),
                    Lead.phone.ilike(pattern),
                    Lead.email.ilike(pattern),
                    Lead.company.ilike(pattern),
                )
            )

    if stage and stage != "All":
        if stage == "__IN_PROGRESS__":
            stmt = stmt.where(Lead.stage.in_(IN_PROGRESS_STAGES))
        else:
            stmt = stmt.where(Lead.stage == stage)

    if source and source != "All":
        stmt = stmt.where(Lead.source == source)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / limit) if total > 0 else 0

    paginated_stmt = (
        stmt.order_by(Lead.created_at.desc(), Lead.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    rows = db.scalars(paginated_stmt).unique().all()

    assignees: list[LeadAssigneeOption] = []
    if is_admin:
        users = db.scalars(
            select(User).where(User.is_active.is_(True)).order_by(User.name.asc())
        ).all()
        assignees = [LeadAssigneeOption.model_validate(u) for u in users]

    return LeadListResponse(
        items=[_serialize_lead(lead) for lead in rows],
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
        assignees=assignees,
    )


def create_lead(db: Session, current_user: User, payload: LeadCreate) -> LeadListItem:
    """Create and persist a new lead in SQLite `leads` table."""
    is_admin = current_user.role == "admin"

    if is_admin:
        target_assignee_id = payload.assigned_to if payload.assigned_to is not None else current_user.id
        if target_assignee_id is not None:
            assignee_user = db.get(User, target_assignee_id)
            if assignee_user is None or not assignee_user.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Selected assigned user does not exist or is inactive.",
                )
    else:
        if payload.assigned_to is not None and payload.assigned_to != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Sales users can only assign new leads to themselves.",
            )
        target_assignee_id = current_user.id

    follow_up_dt: datetime | None = None
    if payload.follow_up_at is not None:
        if isinstance(payload.follow_up_at, datetime):
            follow_up_dt = (
                payload.follow_up_at
                if payload.follow_up_at.tzinfo is not None
                else payload.follow_up_at.replace(tzinfo=timezone.utc)
            )
        elif isinstance(payload.follow_up_at, date):
            follow_up_dt = datetime(
                payload.follow_up_at.year,
                payload.follow_up_at.month,
                payload.follow_up_at.day,
                tzinfo=timezone.utc,
            )

    lead = Lead(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=str(payload.email).strip().lower() if payload.email else None,
        company=payload.company.strip() if payload.company and payload.company.strip() else None,
        source=payload.source.strip(),
        stage=payload.stage.strip() or "New",
        assigned_to=target_assignee_id,
        follow_up_at=follow_up_dt,
        created_by=current_user.id,
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return _serialize_lead(lead)


def delete_lead(db: Session, current_user: User, lead_id: int) -> DeleteLeadResponse:
    """Delete a lead by ID (Admin only)."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can delete leads.",
        )

    lead = db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found.",
        )

    db.delete(lead)
    db.commit()
    return DeleteLeadResponse(message="Lead deleted successfully.", deleted_id=lead_id)
