"""Lead Notes endpoints (read-only conversation notes per lead)."""

from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.note import NoteCreate, NoteResponse
from app.services.note_service import add_note, get_notes_for_lead

router = APIRouter(prefix="/leads/{lead_id}/notes", tags=["Notes"])


@router.post(
    "",
    response_model=NoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add Lead Note",
)
def create_lead_note(
    payload: NoteCreate,
    lead_id: str = Path(..., description="Lead ID"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NoteResponse:
    """Create a read-only conversation note associated with the lead and authenticated user."""
    return add_note(db=db, current_user=current_user, lead_id=lead_id, payload=payload)


@router.get(
    "",
    response_model=list[NoteResponse],
    summary="List Lead Notes",
)
def list_lead_notes(
    lead_id: str = Path(..., description="Lead ID"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NoteResponse]:
    """Return all notes for the given lead ordered newest first."""
    return get_notes_for_lead(db=db, current_user=current_user, lead_id=lead_id)
