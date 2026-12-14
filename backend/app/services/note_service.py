from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.lead import Lead
from app.models.note import Note
from app.models.user import User
from app.schemas.note import NoteCreate, NoteResponse


def _get_accessible_lead(db: Session, current_user: User, lead_id: int) -> Lead:
    """Ensure the lead exists and the authenticated user has access per role policy."""
    lead = db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found.",
        )

    if current_user.role != "admin" and lead.assigned_to != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access notes for this lead.",
        )

    return lead


def _serialize_note(note: Note, fallback_author: str = "Unknown User") -> NoteResponse:
    return NoteResponse(
        id=note.id,
        lead_id=note.lead_id,
        user_id=note.user_id,
        content=note.content,
        author_name=note.author.name if note.author else fallback_author,
        created_at=note.created_at,
    )


def add_note(
    db: Session,
    current_user: User,
    lead_id: int,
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
    db.commit()
    db.refresh(note)
    return _serialize_note(note, fallback_author=current_user.name)


def get_notes_for_lead(
    db: Session,
    current_user: User,
    lead_id: int,
) -> list[NoteResponse]:
    """Retrieve all notes for a lead ordered newest first (`created_at` descending)."""
    lead = _get_accessible_lead(db=db, current_user=current_user, lead_id=lead_id)

    rows = db.scalars(
        select(Note)
        .where(Note.lead_id == lead.id)
        .order_by(Note.created_at.desc(), Note.id.desc())
    ).unique().all()

    return [_serialize_note(note) for note in rows]
