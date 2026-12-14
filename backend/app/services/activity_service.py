"""Service functions for recording and retrieving lead activity history."""

from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.activity import Activity
from app.models.lead import Lead
from app.models.user import User
from app.schemas.activity import ActivityCreate, ActivityResponse


def serialize_activity(activity: Activity) -> ActivityResponse:
    """Convert an Activity ORM instance into an ActivityResponse schema."""
    return ActivityResponse(
        id=activity.id,
        lead_id=activity.lead_id,
        activity_type=activity.activity_type,
        description=activity.description,
        old_value=activity.old_value,
        new_value=activity.new_value,
        created_by=activity.created_by,
        created_by_name=activity.creator.name if activity.creator else None,
        created_at=activity.created_at,
    )


def add_activity(
    db: Session,
    *,
    lead_id: str,
    activity_type: str,
    description: str,
    created_by: Optional[str],
    old_value: Optional[str] = None,
    new_value: Optional[str] = None,
) -> Activity:
    """
    Stage a new Activity row in the current SQLAlchemy session without committing.

    Keeping commit control in the caller allows lead updates and activity logs
    to execute atomically in the same database transaction.
    """
    activity = Activity(
        lead_id=lead_id,
        activity_type=activity_type,
        description=description,
        old_value=old_value,
        new_value=new_value,
        created_by=created_by,
    )
    db.add(activity)
    return activity


def record_lead_created_activity(
    db: Session,
    *,
    lead: Lead,
    actor: User,
) -> Activity:
    """
    Helper for the shared Lead Creation endpoint to log 'Lead Created' in the
    same transaction as lead creation.
    """
    return add_activity(
        db,
        lead_id=lead.id,
        activity_type="Lead Created",
        description=f"{actor.name} created this lead.",
        old_value=None,
        new_value=lead.stage,
        created_by=actor.id,
    )


def record_stage_change_activity(
    db: Session,
    *,
    lead_id: str,
    old_stage: str,
    new_stage: str,
    lost_reason: Optional[str],
    actor: User,
) -> Activity:
    """Record Stage Changed, Lead Marked Won, or Lead Marked Lost in current transaction."""
    if new_stage == "Won":
        activity_type = "Lead Marked Won"
        description = f"{actor.name} marked lead as Won (from {old_stage})."
        new_value = "Won"
    elif new_stage == "Lost":
        activity_type = "Lead Marked Lost"
        reason_suffix = f" (Reason: {lost_reason})" if lost_reason else ""
        description = (
            f"{actor.name} marked lead as Lost from {old_stage}{reason_suffix}."
        )
        new_value = f"Lost ({lost_reason})" if lost_reason else "Lost"
    else:
        activity_type = "Stage Changed"
        description = f"{actor.name} changed stage from {old_stage} to {new_stage}."
        new_value = new_stage

    return add_activity(
        db,
        lead_id=lead_id,
        activity_type=activity_type,
        description=description,
        old_value=old_stage,
        new_value=new_value,
        created_by=actor.id,
    )


def list_activities_for_lead(
    db: Session,
    *,
    lead_id: str,
    current_user: User,
) -> List[ActivityResponse]:
    """Return chronological activity history (newest first) for an authorized lead."""
    from app.services.lead_service import get_authorized_lead

    # Enforce lead existence and Sales Rep ownership (returns 404 if unauthorized)
    get_authorized_lead(db, lead_id=lead_id, current_user=current_user)

    stmt = (
        select(Activity)
        .options(joinedload(Activity.creator))
        .where(Activity.lead_id == lead_id)
        .order_by(Activity.created_at.desc(), Activity.id.desc())
    )
    activities = list(db.scalars(stmt).all())
    return [serialize_activity(item) for item in activities]


def create_activity_for_lead(
    db: Session,
    *,
    lead_id: str,
    payload: ActivityCreate,
    current_user: User,
) -> ActivityResponse:
    """Create a manual activity record on an authorized lead."""
    from app.services.lead_service import get_authorized_lead

    get_authorized_lead(db, lead_id=lead_id, current_user=current_user)

    activity = add_activity(
        db,
        lead_id=lead_id,
        activity_type=payload.activity_type,
        description=payload.description,
        old_value=payload.old_value,
        new_value=payload.new_value,
        created_by=current_user.id,
    )
    db.commit()

    saved = db.scalar(
        select(Activity)
        .options(joinedload(Activity.creator))
        .where(Activity.id == activity.id)
    )
    assert saved is not None
    return serialize_activity(saved)
