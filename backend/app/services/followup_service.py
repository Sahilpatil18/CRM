"""Service layer for Lead Follow-ups scheduling and completion."""

from datetime import date, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.security import is_admin_role
from app.models.lead import Lead
from app.models.user import User
from app.schemas.followup import (
    FollowUpCountsResponse,
    FollowUpDoneResponse,
    FollowUpItem,
    FollowUpRescheduleRequest,
    FollowUpRescheduleResponse,
    FollowUpTab,
)
from app.services.activity_service import add_activity

EXCLUDED_STAGES = ("Won", "Lost", "Converted")


def _get_date_bounds(reference_date: date | None = None) -> tuple[datetime, datetime, datetime]:
    """Return local day boundaries: (today_start, tomorrow_start, upcoming_end_exclusive)."""
    today = reference_date or date.today()
    today_start = datetime(today.year, today.month, today.day)
    tomorrow_start = today_start + timedelta(days=1)
    upcoming_end = today_start + timedelta(days=8)
    return today_start, tomorrow_start, upcoming_end


def _effective_followup_expr():
    """Prefer `follow_up_at`, falling back to `follow_up_date` if only date was set."""
    return func.coalesce(Lead.follow_up_at, Lead.follow_up_date)


def _eligible_followups_base(current_user: User):
    """Base SQLAlchemy filter excluding Won/Lost leads, NULL dates, and respecting role scope."""
    dt_expr = _effective_followup_expr()
    stmt = select(Lead).where(
        dt_expr.is_not(None),
        Lead.stage.notin_(EXCLUDED_STAGES),
    )
    if not is_admin_role(current_user.role):
        stmt = stmt.where(Lead.assigned_to == current_user.id)
    return stmt


def _serialize_followup(lead: Lead) -> FollowUpItem:
    dt = lead.follow_up_at
    if dt is None and lead.follow_up_date is not None:
        dt = datetime(
            lead.follow_up_date.year,
            lead.follow_up_date.month,
            lead.follow_up_date.day,
        )
    return FollowUpItem(
        id=str(lead.id),
        name=lead.name,
        phone=lead.phone,
        stage=lead.stage,
        company=lead.company,
        assigned_to=str(lead.assigned_to) if lead.assigned_to is not None else None,
        assigned_to_name=lead.assignee.name if lead.assignee else None,
        follow_up_at=dt,
    )


def _get_accessible_lead(db: Session, current_user: User, lead_id: str) -> Lead:
    lead = db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found.",
        )
    if not is_admin_role(current_user.role) and lead.assigned_to != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to update this lead's follow-up.",
        )
    return lead


def get_followups(
    db: Session,
    current_user: User,
    tab: FollowUpTab,
    reference_date: date | None = None,
) -> list[FollowUpItem]:
    """Fetch role-scoped follow-ups for `overdue`, `today`, or `upcoming`, oldest first."""
    today_start, tomorrow_start, upcoming_end = _get_date_bounds(reference_date)
    dt_expr = _effective_followup_expr()
    stmt = _eligible_followups_base(current_user)

    if tab == "overdue":
        stmt = stmt.where(dt_expr < today_start)
    elif tab == "today":
        stmt = stmt.where(
            dt_expr >= today_start,
            dt_expr < tomorrow_start,
        )
    elif tab == "upcoming":
        stmt = stmt.where(
            dt_expr >= tomorrow_start,
            dt_expr < upcoming_end,
        )

    rows = db.scalars(
        stmt.order_by(dt_expr.asc(), Lead.id.asc())
    ).unique().all()

    return [_serialize_followup(lead) for lead in rows]


def get_followup_counts(
    db: Session,
    current_user: User,
    reference_date: date | None = None,
) -> FollowUpCountsResponse:
    """Compute Overdue, Today, Upcoming, and Total active follow-up counts."""
    today_start, tomorrow_start, upcoming_end = _get_date_bounds(reference_date)
    dt_expr = _effective_followup_expr()

    filters = [
        dt_expr.is_not(None),
        Lead.stage.notin_(EXCLUDED_STAGES),
    ]
    if not is_admin_role(current_user.role):
        filters.append(Lead.assigned_to == current_user.id)

    row = db.execute(
        select(
            func.coalesce(
                func.sum(case((dt_expr < today_start, 1), else_=0)),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (dt_expr >= today_start) & (dt_expr < tomorrow_start),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (dt_expr >= tomorrow_start) & (dt_expr < upcoming_end),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
        ).where(*filters)
    ).one()

    overdue_count = int(row[0] or 0)
    today_count = int(row[1] or 0)
    upcoming_count = int(row[2] or 0)

    return FollowUpCountsResponse(
        overdue_count=overdue_count,
        today_count=today_count,
        upcoming_count=upcoming_count,
        total_count=overdue_count + today_count + upcoming_count,
    )


def reschedule_followup(
    db: Session,
    current_user: User,
    lead_id: str,
    payload: FollowUpRescheduleRequest,
) -> FollowUpRescheduleResponse:
    """Update both `follow_up_at` and `follow_up_date` in SQLite."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)

    raw_dt = payload.follow_up_at
    if isinstance(raw_dt, datetime):
        normalized_dt = raw_dt.replace(tzinfo=None)
    else:
        normalized_dt = datetime(raw_dt.year, raw_dt.month, raw_dt.day)

    old_str = lead.follow_up_date.isoformat() if lead.follow_up_date else "None"
    new_date = normalized_dt.date()
    lead.follow_up_at = normalized_dt
    lead.follow_up_date = new_date

    add_activity(
        db,
        lead_id=lead.id,
        activity_type="Follow-up Rescheduled",
        description=f"{current_user.name} rescheduled follow-up to {new_date.isoformat()}.",
        old_value=old_str,
        new_value=new_date.isoformat(),
        created_by=current_user.id,
    )
    db.commit()
    db.refresh(lead)

    return FollowUpRescheduleResponse(
        message="Follow-up date updated successfully.",
        lead=_serialize_followup(lead),
    )


def mark_followup_done(
    db: Session,
    current_user: User,
    lead_id: str,
) -> FollowUpDoneResponse:
    """Clear both `follow_up_at` and `follow_up_date` to NULL in SQLite."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)
    old_str = lead.follow_up_date.isoformat() if lead.follow_up_date else (
        lead.follow_up_at.date().isoformat() if lead.follow_up_at else "None"
    )
    lead.follow_up_at = None
    lead.follow_up_date = None

    add_activity(
        db,
        lead_id=lead.id,
        activity_type="Follow-up Completed",
        description=f"{current_user.name} marked follow-up as done.",
        old_value=old_str,
        new_value="Done",
        created_by=current_user.id,
    )
    db.commit()

    return FollowUpDoneResponse(
        message="Follow-up marked as done.",
        lead_id=str(lead_id),
        follow_up_at=None,
    )
