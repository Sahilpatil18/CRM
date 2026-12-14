"""Lead detail, editing, listing, deletion, and pipeline services."""

from datetime import date, datetime, timezone
import math
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import is_admin_role
from app.models.lead import LEAD_STAGES, Lead
from app.models.user import User
from app.schemas.lead import (
    DeleteLeadResponse,
    LeadAssigneeOption,
    LeadBoardResponse,
    LeadCreate,
    LeadListItem,
    LeadListResponse,
    LeadResponse,
    LeadStageUpdate,
    LeadUpdate,
    PipelineStageColumn,
)
from app.services.activity_service import (
    add_activity,
    record_lead_created_activity,
    record_stage_change_activity,
)

FIELD_LABELS: Dict[str, str] = {
    "name": "Name",
    "email": "Email",
    "phone": "Phone",
    "company": "Company",
    "source": "Lead Source",
    "expected_value": "Expected Value",
    "follow_up_date": "Follow-up Date",
    "follow_up_at": "Follow-up Date and Time",
    "assigned_to": "Assigned To",
    "lost_reason": "Lost Reason",
    "requirement": "Requirement",
}


def _normalize_follow_up_at(value: Optional[datetime | date]) -> Optional[datetime]:
    """Convert a date or datetime into a timezone-aware datetime."""
    if value is None:
        return None

    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    return datetime(
        value.year,
        value.month,
        value.day,
        tzinfo=timezone.utc,
    )


def serialize_lead(lead: Lead) -> LeadResponse:
    """Convert a Lead ORM object into a full LeadResponse."""
    return LeadResponse(
        id=lead.id,
        name=lead.name,
        email=lead.email,
        phone=lead.phone,
        company=lead.company,
        source=lead.source,
        stage=lead.stage,  # type: ignore[arg-type]
        expected_value=float(lead.expected_value or 0.0),
        follow_up_date=lead.follow_up_date,
        follow_up_at=lead.follow_up_at,
        assigned_to=lead.assigned_to,
        assigned_to_name=lead.assignee.name if lead.assignee else None,
        created_by=lead.created_by,
        created_by_name=lead.creator.name if lead.creator else None,
        lost_reason=lead.lost_reason,
        requirement=lead.requirement,
        date_added=lead.created_at.date(),
        created_at=lead.created_at,
        updated_at=lead.updated_at,
    )


def serialize_lead_list_item(lead: Lead) -> LeadListItem:
    """Convert a Lead ORM object into a lead-list row."""
    return LeadListItem(
        id=lead.id,
        name=lead.name,
        phone=lead.phone,
        email=lead.email,
        company=lead.company,
        source=lead.source,
        stage=lead.stage,  # type: ignore[arg-type]
        expected_value=float(lead.expected_value or 0.0),
        follow_up_date=lead.follow_up_date,
        follow_up_at=lead.follow_up_at,
        assigned_to=lead.assigned_to,
        assigned_to_name=lead.assignee.name if lead.assignee else None,
        created_by=lead.created_by,
        created_by_name=lead.creator.name if lead.creator else None,
        created_at=lead.created_at,
        updated_at=lead.updated_at,
        lost_reason=lead.lost_reason,
        requirement=lead.requirement,
    )


def get_authorized_lead(
    db: Session,
    *,
    lead_id: str,
    current_user: User,
) -> Lead:
    """Fetch a lead and enforce Sales Representative ownership."""
    stmt = (
        select(Lead)
        .options(joinedload(Lead.assignee), joinedload(Lead.creator))
        .where(Lead.id == lead_id)
    )
    lead = db.scalar(stmt)

    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead Not Found",
        )

    if not is_admin_role(current_user.role) and lead.assigned_to != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead Not Found",
        )

    return lead


def get_lead_detail(
    db: Session,
    *,
    lead_id: str,
    current_user: User,
) -> LeadResponse:
    """Retrieve complete details for one authorized lead."""
    lead = get_authorized_lead(
        db,
        lead_id=lead_id,
        current_user=current_user,
    )
    return serialize_lead(lead)


def create_lead(
    db: Session,
    *,
    payload: LeadCreate,
    current_user: User,
) -> LeadResponse:
    """Create a lead and its creation activity in one transaction."""
    if is_admin_role(current_user.role):
        assigned_to = payload.assigned_to

        if assigned_to is not None:
            assignee = db.scalar(
                select(User).where(User.id == assigned_to)
            )

            if assignee is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Assigned user '{assigned_to}' does not exist.",
                )
    else:
        if payload.assigned_to not in (None, current_user.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Sales Representatives can only assign leads to themselves.",
            )

        assigned_to = current_user.id

    normalized_follow_up_at = _normalize_follow_up_at(payload.follow_up_at)
    resolved_follow_up_date = payload.follow_up_date
    if normalized_follow_up_at is None and resolved_follow_up_date is not None:
        normalized_follow_up_at = _normalize_follow_up_at(resolved_follow_up_date)
    elif normalized_follow_up_at is not None and resolved_follow_up_date is None:
        resolved_follow_up_date = normalized_follow_up_at.date()

    lead = Lead(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        company=payload.company,
        source=payload.source,
        stage=payload.stage,
        expected_value=payload.expected_value,
        follow_up_date=resolved_follow_up_date,
        follow_up_at=normalized_follow_up_at,
        assigned_to=assigned_to,
        created_by=current_user.id,
        lost_reason=payload.lost_reason if payload.stage == "Lost" else None,
        requirement=payload.requirement,
    )

    db.add(lead)
    db.flush()
    record_lead_created_activity(
        db,
        lead=lead,
        actor=current_user,
    )
    db.commit()

    created = get_authorized_lead(
        db,
        lead_id=lead.id,
        current_user=current_user,
    )
    return serialize_lead(created)


def _format_field_value(field: str, value: Any) -> str:
    """Format old/new field values consistently for activity logs."""
    if value is None or value == "":
        return "Empty"

    if field == "expected_value":
        numeric = float(value)
        return str(int(numeric)) if numeric.is_integer() else str(numeric)

    return str(value)


def update_lead(
    db: Session,
    *,
    lead_id: str,
    payload: LeadUpdate,
    current_user: User,
) -> LeadResponse:
    """Update an authorized lead and record all changes."""
    lead = get_authorized_lead(
        db,
        lead_id=lead_id,
        current_user=current_user,
    )
    fields_set = payload.model_fields_set

    if not fields_set:
        return serialize_lead(lead)

    if "assigned_to" in fields_set and payload.assigned_to != lead.assigned_to:
        if not is_admin_role(current_user.role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Administrators can reassign leads to another user.",
            )

        if payload.assigned_to is not None:
            assignee = db.scalar(
                select(User).where(User.id == payload.assigned_to)
            )

            if assignee is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Assigned user '{payload.assigned_to}' does not exist.",
                )

    old_stage = lead.stage
    target_stage = (
        payload.stage
        if "stage" in fields_set and payload.stage is not None
        else lead.stage
    )

    if target_stage == "Lost":
        candidate_reason = (
            payload.lost_reason
            if "lost_reason" in fields_set
            else lead.lost_reason
        )

        if not (candidate_reason and candidate_reason.strip()):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="lost_reason is required when stage is 'Lost'.",
            )

        target_lost_reason: Optional[str] = candidate_reason.strip()
    else:
        target_lost_reason = None

    changes: List[Tuple[str, Any, Any]] = []

    editable_fields = (
        "name",
        "email",
        "phone",
        "company",
        "source",
        "expected_value",
        "follow_up_date",
        "follow_up_at",
        "assigned_to",
        "requirement",
    )

    for field in editable_fields:
        if field not in fields_set:
            continue

        incoming = getattr(payload, field)

        if field == "follow_up_at":
            incoming = _normalize_follow_up_at(incoming)

        if field in {"name", "phone", "source", "expected_value"} and incoming is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"'{field}' cannot be null.",
            )

        current_val = getattr(lead, field)

        if current_val != incoming:
            changes.append((field, current_val, incoming))
            setattr(lead, field, incoming)

    if (
        old_stage == "Lost"
        and target_stage == "Lost"
        and lead.lost_reason != target_lost_reason
    ):
        changes.append(
            (
                "lost_reason",
                lead.lost_reason,
                target_lost_reason,
            )
        )

    stage_changed = old_stage != target_stage
    lead.stage = target_stage
    lead.lost_reason = target_lost_reason

    if "follow_up_date" in fields_set and "follow_up_at" not in fields_set:
        lead.follow_up_at = _normalize_follow_up_at(lead.follow_up_date)
    elif "follow_up_at" in fields_set and "follow_up_date" not in fields_set:
        lead.follow_up_date = lead.follow_up_at.date() if lead.follow_up_at else None

    if stage_changed or changes:
        lead.updated_at = datetime.now(timezone.utc)

    if stage_changed:
        record_stage_change_activity(
            db,
            lead_id=lead.id,
            old_stage=old_stage,
            new_stage=target_stage,
            lost_reason=target_lost_reason,
            actor=current_user,
        )

    if len(changes) == 1:
        field, old_val, new_val = changes[0]
        label = FIELD_LABELS.get(field, field)
        old_str = _format_field_value(field, old_val)
        new_str = _format_field_value(field, new_val)

        add_activity(
            db,
            lead_id=lead.id,
            activity_type="Lead Updated",
            description=f"{current_user.name} updated {label} from {old_str} to {new_str}.",
            old_value=old_str,
            new_value=new_str,
            created_by=current_user.id,
        )
    elif len(changes) > 1:
        labels = ", ".join(
            FIELD_LABELS.get(field, field)
            for field, _, _ in changes
        )
        old_summary = "; ".join(
            f"{FIELD_LABELS.get(field, field)}="
            f"{_format_field_value(field, old_value)}"
            for field, old_value, _ in changes
        )
        new_summary = "; ".join(
            f"{FIELD_LABELS.get(field, field)}="
            f"{_format_field_value(field, new_value)}"
            for field, _, new_value in changes
        )

        add_activity(
            db,
            lead_id=lead.id,
            activity_type="Lead Updated",
            description=(
                f"Lead information updated ({labels}) "
                f"by {current_user.name}."
            ),
            old_value=old_summary,
            new_value=new_summary,
            created_by=current_user.id,
        )

    db.commit()

    refreshed = get_authorized_lead(
        db,
        lead_id=lead.id,
        current_user=current_user,
    )
    return serialize_lead(refreshed)


def update_lead_stage(
    db: Session,
    *,
    lead_id: str,
    payload: LeadStageUpdate,
    current_user: User,
) -> LeadResponse:
    """Update a lead stage and record the change in one transaction."""
    lead = get_authorized_lead(
        db,
        lead_id=lead_id,
        current_user=current_user,
    )

    old_stage = lead.stage
    old_reason = lead.lost_reason
    new_stage = payload.stage
    new_reason = payload.lost_reason if new_stage == "Lost" else None

    stage_changed = old_stage != new_stage
    reason_changed = new_stage == "Lost" and old_reason != new_reason

    if stage_changed or reason_changed:
        lead.stage = new_stage
        lead.lost_reason = new_reason
        lead.updated_at = datetime.now(timezone.utc)

        if stage_changed:
            record_stage_change_activity(
                db,
                lead_id=lead.id,
                old_stage=old_stage,
                new_stage=new_stage,
                lost_reason=new_reason,
                actor=current_user,
            )
        else:
            add_activity(
                db,
                lead_id=lead.id,
                activity_type="Lead Updated",
                description=(
                    f"{current_user.name} updated Lost Reason from "
                    f"{old_reason or 'Empty'} to {new_reason}."
                ),
                old_value=old_reason or "Empty",
                new_value=new_reason,
                created_by=current_user.id,
            )

        db.commit()

    refreshed = get_authorized_lead(
        db,
        lead_id=lead.id,
        current_user=current_user,
    )
    return serialize_lead(refreshed)


def build_scoped_leads_query(
    *,
    current_user: User,
    search: Optional[str] = None,
    stage: Optional[str] = None,
    source: Optional[str] = None,
    assigned_to: Optional[str] = None,
) -> Select[Tuple[Lead]]:
    """Build a role-scoped lead query with optional filters."""
    stmt = select(Lead).options(
        joinedload(Lead.assignee),
        joinedload(Lead.creator),
    )

    if not is_admin_role(current_user.role):
        stmt = stmt.where(Lead.assigned_to == current_user.id)
    elif assigned_to and assigned_to != "All":
        stmt = stmt.where(Lead.assigned_to == assigned_to)

    if stage and stage != "All":
        if stage == "__IN_PROGRESS__":
            stmt = stmt.where(
                Lead.stage.in_(["Contacted", "Qualified", "Proposal"])
            )
        elif stage in LEAD_STAGES:
            stmt = stmt.where(Lead.stage == stage)
        else:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Invalid stage filter '{stage}'. "
                    f"Valid stages: {', '.join(LEAD_STAGES)}."
                ),
            )

    if source and source != "All":
        stmt = stmt.where(Lead.source == source)

    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Lead.name.ilike(term),
                Lead.phone.ilike(term),
                Lead.email.ilike(term),
                Lead.company.ilike(term),
            )
        )

    return stmt.order_by(Lead.created_at.desc(), Lead.id.desc())


def get_lead_board(
    db: Session,
    *,
    current_user: User,
    search: Optional[str] = None,
    source: Optional[str] = None,
    assigned_to: Optional[str] = None,
) -> LeadBoardResponse:
    """Return leads grouped across all pipeline stages."""
    stmt = build_scoped_leads_query(
        current_user=current_user,
        search=search,
        source=source,
        assigned_to=assigned_to,
    )
    leads = list(db.scalars(stmt).all())

    grouped: Dict[str, List[LeadResponse]] = {
        stage: []
        for stage in LEAD_STAGES
    }

    for lead in leads:
        if lead.stage in grouped:
            grouped[lead.stage].append(serialize_lead(lead))

    columns: List[PipelineStageColumn] = []
    board_total_leads = 0
    board_total_value = 0.0

    for stage_name in LEAD_STAGES:
        stage_leads = grouped[stage_name]
        stage_value = round(
            sum(item.expected_value for item in stage_leads),
            2,
        )
        board_total_leads += len(stage_leads)
        board_total_value += stage_value

        columns.append(
            PipelineStageColumn(
                stage=stage_name,  # type: ignore[arg-type]
                lead_count=len(stage_leads),
                total_expected_value=stage_value,
                leads=stage_leads,
            )
        )

    return LeadBoardResponse(
        stages=columns,
        total_leads=board_total_leads,
        total_expected_value=round(board_total_value, 2),
    )


def list_leads(
    db: Session,
    *,
    current_user: User,
    search: Optional[str] = None,
    stage: Optional[str] = None,
    source: Optional[str] = None,
    assigned_to: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> LeadListResponse:
    """Return a paginated, role-scoped lead list."""
    if page < 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="page must be at least 1.",
        )

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="limit must be between 1 and 100.",
        )

    if not is_admin_role(current_user.role) and assigned_to is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can filter leads by assigned user.",
        )

    stmt = select(Lead).options(
        joinedload(Lead.assignee),
        joinedload(Lead.creator),
    )

    if is_admin_role(current_user.role):
        if assigned_to and assigned_to != "All":
            stmt = stmt.where(Lead.assigned_to == assigned_to)
    else:
        stmt = stmt.where(Lead.assigned_to == current_user.id)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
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
            stmt = stmt.where(
                Lead.stage.in_(["Contacted", "Qualified", "Proposal"])
            )
        elif stage in LEAD_STAGES:
            stmt = stmt.where(Lead.stage == stage)
        else:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Invalid stage filter '{stage}'. "
                    f"Valid stages: {', '.join(LEAD_STAGES)}."
                ),
            )

    if source and source != "All":
        stmt = stmt.where(Lead.source == source)

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = int(db.scalar(count_stmt) or 0)
    total_pages = math.ceil(total / limit) if total else 0

    paginated_stmt = (
        stmt.order_by(Lead.created_at.desc(), Lead.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    rows = list(db.scalars(paginated_stmt).unique().all())

    assignees: List[LeadAssigneeOption] = []

    if is_admin_role(current_user.role):
        users = db.scalars(
            select(User).order_by(User.name.asc())
        ).all()
        assignees = [
            LeadAssigneeOption.model_validate(user)
            for user in users
        ]

    return LeadListResponse(
        items=[serialize_lead_list_item(lead) for lead in rows],
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
        assignees=assignees,
    )


def delete_lead(
    db: Session,
    *,
    current_user: User,
    lead_id: str,
) -> DeleteLeadResponse:
    """Delete a lead. Only Administrators are allowed to delete leads."""
    if not is_admin_role(current_user.role):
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

    return DeleteLeadResponse(
        message="Lead deleted successfully.",
        deleted_id=lead_id,
    )