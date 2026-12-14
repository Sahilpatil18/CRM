from datetime import date, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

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

EXCLUDED_STAGES = ("Won", "Lost", "Converted")


def _get_date_bounds(reference_date: date | None = None) -> tuple[datetime, datetime, datetime]:
    """Return local day boundaries: (today_start, tomorrow_start, upcoming_end_exclusive)."""
    today = reference_date or date.today()
    today_start = datetime(today.year, today.month, today.day)
    tomorrow_start = today_start + timedelta(days=1)
    # Upcoming covers tomorrow through today + 7 days inclusive
    upcoming_end = today_start + timedelta(days=8)
    return today_start, tomorrow_start, upcoming_end


def _eligible_followups_base(current_user: User):
    """Base SQLAlchemy filter excluding Won/Lost leads, NULL dates, and respecting role scope."""
    stmt = select(Lead).where(
        Lead.follow_up_at.is_not(None),
        Lead.stage.notin_(EXCLUDED_STAGES),
    )
    if current_user.role != "admin":
        stmt = stmt.where(Lead.assigned_to == current_user.id)
    return stmt


def _serialize_followup(lead: Lead) -> FollowUpItem:
    return FollowUpItem(
        id=lead.id,
        name=lead.name,
        phone=lead.phone,
        stage=lead.stage,
        company=lead.company,
        assigned_to=lead.assigned_to,
        assigned_to_name=lead.assignee.name if lead.assignee else None,
        follow_up_at=lead.follow_up_at,
    )


def _get_accessible_lead(db: Session, current_user: User, lead_id: int) -> Lead:
    lead = db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found.",
        )
    if current_user.role != "admin" and lead.assigned_to != current_user.id:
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
    stmt = _eligible_followups_base(current_user)

    if tab == "overdue":
        stmt = stmt.where(Lead.follow_up_at < today_start)
    elif tab == "today":
        stmt = stmt.where(
            Lead.follow_up_at >= today_start,
            Lead.follow_up_at < tomorrow_start,
        )
    elif tab == "upcoming":
        stmt = stmt.where(
            Lead.follow_up_at >= tomorrow_start,
            Lead.follow_up_at < upcoming_end,
        )

    rows = db.scalars(
        stmt.order_by(Lead.follow_up_at.asc(), Lead.id.asc())
    ).unique().all()

    return [_serialize_followup(lead) for lead in rows]


def get_followup_counts(
    db: Session,
    current_user: User,
    reference_date: date | None = None,
) -> FollowUpCountsResponse:
    """Compute Overdue, Today, Upcoming, and Total active follow-up counts."""
    today_start, tomorrow_start, upcoming_end = _get_date_bounds(reference_date)

    filters = [
        Lead.follow_up_at.is_not(None),
        Lead.stage.notin_(EXCLUDED_STAGES),
    ]
    if current_user.role != "admin":
        filters.append(Lead.assigned_to == current_user.id)

    row = db.execute(
        select(
            func.coalesce(
                func.sum(case((Lead.follow_up_at < today_start, 1), else_=0)),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Lead.follow_up_at >= today_start)
                            & (Lead.follow_up_at < tomorrow_start),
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
                            (Lead.follow_up_at >= tomorrow_start)
                            & (Lead.follow_up_at < upcoming_end),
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
    lead_id: int,
    payload: FollowUpRescheduleRequest,
) -> FollowUpRescheduleResponse:
    """Update a lead's `follow_up_at` date in SQLite."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)

    raw_dt = payload.follow_up_at
    if isinstance(raw_dt, datetime):
        normalized_dt = raw_dt.replace(tzinfo=None)
    else:
        normalized_dt = datetime(raw_dt.year, raw_dt.month, raw_dt.day)

    lead.follow_up_at = normalized_dt
    db.commit()
    db.refresh(lead)

    return FollowUpRescheduleResponse(
        message="Follow-up date updated successfully.",
        lead=_serialize_followup(lead),
    )


def mark_followup_done(
    db: Session,
    current_user: User,
    lead_id: int,
) -> FollowUpDoneResponse:
    """Clear a lead's `follow_up_at` to NULL in SQLite."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)
    lead.follow_up_at = None
    db.commit()

    return FollowUpDoneResponse(
        message="Follow-up marked as done.",
        lead_id=lead_id,
        follow_up_at=None,
    )
