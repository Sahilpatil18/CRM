"""Service layer for Lead Notes (read-only conversation history)."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import is_admin_role
from app.models.lead import Lead
from app.models.note import Note
from app.models.user import User
from app.schemas.note import NoteCreate, NoteResponse
from app.services.activity_service import add_activity


def _get_accessible_lead(db: Session, current_user: User, lead_id: str) -> Lead:
    """Ensure the lead exists and the authenticated user has access per role policy."""
    lead = db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found.",
        )

    if not is_admin_role(current_user.role) and lead.assigned_to != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access notes for this lead.",
        )

    return lead


def _serialize_note(note: Note, fallback_author: str = "Unknown User") -> NoteResponse:
    return NoteResponse(
        id=str(note.id),
        lead_id=str(note.lead_id),
        user_id=str(note.user_id),
        content=note.content,
        author_name=note.author.name if note.author else fallback_author,
        created_at=note.created_at,
    )


def add_note(
    db: Session,
    current_user: User,
    lead_id: str,
    payload: NoteCreate,
) -> NoteResponse:
    """Persist a new note for a lead using the authenticated user as author."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)

    note = Note(
        lead_id=lead.id,
        user_id=current_user.id,
        content=payload.content,
    )
    db.add(note)
    db.flush()
    add_activity(
        db,
        lead_id=lead.id,
        activity_type="Note Added",
        description=f"{current_user.name} added a note.",
        new_value=payload.content[:120],
        created_by=current_user.id,
    )
    db.commit()
    db.refresh(note)
    return _serialize_note(note, fallback_author=current_user.name)


def get_notes_for_lead(
    db: Session,
    current_user: User,
    lead_id: str,
) -> list[NoteResponse]:
    """Retrieve all notes for a lead ordered newest first (`created_at` descending)."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)

    rows = db.scalars(
        select(Note)
        .where(Note.lead_id == lead.id)
        .order_by(Note.created_at.desc(), Note.id.desc())
    ).unique().all()

    return [_serialize_note(note) for note in rows]
