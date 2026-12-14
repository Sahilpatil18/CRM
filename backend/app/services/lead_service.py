"""Service functions for Lead detail, editing, stage updates, and Pipeline board."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import Select, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import is_admin_role
from app.models.lead import LEAD_STAGES, Lead
from app.models.user import User
from app.schemas.lead import (
    LeadBoardResponse,
    LeadCreate,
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
    "assigned_to": "Assigned To",
    "lost_reason": "Lost Reason",
    "requirement": "Requirement",
}


def serialize_lead(lead: Lead) -> LeadResponse:
    """Convert a Lead ORM object (with optional relationships) to LeadResponse."""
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


def get_authorized_lead(
    db: Session,
    *,
    lead_id: str,
    current_user: User,
) -> Lead:
    """
    Fetch a lead by ID and enforce Sales Rep ownership.

    Returns 404 Lead Not Found both when the lead does not exist and when
    a Sales Rep attempts to access another Sales Rep's lead.
    """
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
    """Retrieve complete details for a single authorized lead."""
    lead = get_authorized_lead(db, lead_id=lead_id, current_user=current_user)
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
            assignee = db.scalar(select(User).where(User.id == assigned_to))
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

    lead = Lead(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        company=payload.company,
        source=payload.source,
        stage=payload.stage,
        expected_value=payload.expected_value,
        follow_up_date=payload.follow_up_date,
        assigned_to=assigned_to,
        created_by=current_user.id,
        lost_reason=payload.lost_reason if payload.stage == "Lost" else None,
        requirement=payload.requirement,
    )
    db.add(lead)
    db.flush()
    record_lead_created_activity(db, lead=lead, actor=current_user)
    db.commit()

    created = get_authorized_lead(db, lead_id=lead.id, current_user=current_user)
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
    """
    Update editable lead fields while preserving omitted fields, enforcing stage
    rules, updating `updated_at`, and logging activities in one transaction.
    """
    lead = get_authorized_lead(db, lead_id=lead_id, current_user=current_user)
    fields_set = payload.model_fields_set

    if not fields_set:
        return serialize_lead(lead)

    # Only Admin may reassign a lead to another Sales Rep
    if "assigned_to" in fields_set and payload.assigned_to != lead.assigned_to:
        if not is_admin_role(current_user.role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Administrators can reassign leads to another user.",
            )
        if payload.assigned_to is not None:
            assignee = db.scalar(select(User).where(User.id == payload.assigned_to))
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

    # Validate Lost Reason rule against combined existing + incoming state
    if target_stage == "Lost":
        candidate_reason = (
            payload.lost_reason if "lost_reason" in fields_set else lead.lost_reason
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
        "assigned_to",
        "requirement",
    )

    for field in editable_fields:
        if field not in fields_set:
            continue
        incoming = getattr(payload, field)
        # Preserve required fields if explicitly passed as None by mistake
        if field in {"name", "phone", "source", "expected_value"} and incoming is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"'{field}' cannot be null.",
            )
        current_val = getattr(lead, field)
        if current_val != incoming:
            changes.append((field, current_val, incoming))
            setattr(lead, field, incoming)

    # Track lost_reason separately if lead stayed Lost and reason changed
    if old_stage == "Lost" and target_stage == "Lost" and lead.lost_reason != target_lost_reason:
        changes.append(("lost_reason", lead.lost_reason, target_lost_reason))

    stage_changed = old_stage != target_stage
    lead.stage = target_stage
    lead.lost_reason = target_lost_reason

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
        labels = ", ".join(FIELD_LABELS.get(f, f) for f, _, _ in changes)
        old_summary = "; ".join(
            f"{FIELD_LABELS.get(f, f)}={_format_field_value(f, old_v)}"
            for f, old_v, _ in changes
        )
        new_summary = "; ".join(
            f"{FIELD_LABELS.get(f, f)}={_format_field_value(f, new_v)}"
            for f, _, new_v in changes
        )
        add_activity(
            db,
            lead_id=lead.id,
            activity_type="Lead Updated",
            description=f"Lead information updated ({labels}) by {current_user.name}.",
            old_value=old_summary,
            new_value=new_summary,
            created_by=current_user.id,
        )

    db.commit()

    refreshed = get_authorized_lead(db, lead_id=lead.id, current_user=current_user)
    return serialize_lead(refreshed)


def update_lead_stage(
    db: Session,
    *,
    lead_id: str,
    payload: LeadStageUpdate,
    current_user: User,
) -> LeadResponse:
    """
    Update a lead's pipeline stage immediately and record an activity entry
    in the same database transaction.
    """
    lead = get_authorized_lead(db, lead_id=lead_id, current_user=current_user)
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

    refreshed = get_authorized_lead(db, lead_id=lead.id, current_user=current_user)
    return serialize_lead(refreshed)


def build_scoped_leads_query(
    *,
    current_user: User,
    search: Optional[str] = None,
    stage: Optional[str] = None,
    source: Optional[str] = None,
    assigned_to: Optional[str] = None,
) -> Select[Tuple[Lead]]:
    """Build a role-scoped SQLAlchemy Select statement with optional filters."""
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
            stmt = stmt.where(Lead.stage.in_(["Contacted", "Qualified", "Proposal"]))
        elif stage in LEAD_STAGES:
            stmt = stmt.where(Lead.stage == stage)
        else:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid stage filter '{stage}'. Valid stages: {', '.join(LEAD_STAGES)}.",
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
    """
    Return leads grouped across all 6 canonical pipeline stages (including empty stages),
    along with per-stage counts and expected value totals.
    """
    stmt = build_scoped_leads_query(
        current_user=current_user,
        search=search,
        source=source,
        assigned_to=assigned_to,
    )
    leads = list(db.scalars(stmt).all())

    grouped: Dict[str, List[LeadResponse]] = {stage: [] for stage in LEAD_STAGES}
    for lead in leads:
        if lead.stage in grouped:
            grouped[lead.stage].append(serialize_lead(lead))

    columns: List[PipelineStageColumn] = []
    board_total_leads = 0
    board_total_value = 0.0

    for stage_name in LEAD_STAGES:
        stage_leads = grouped[stage_name]
        stage_value = round(sum(item.expected_value for item in stage_leads), 2)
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
