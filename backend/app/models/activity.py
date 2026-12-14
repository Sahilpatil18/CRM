"""Activity SQLAlchemy model for chronological lead audit logs."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.lead import Lead
    from app.models.user import User


def _utc_now() -> datetime:
    """Return current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Activity(Base):
    """Represents a single audit trail event attached to a lead."""

    __tablename__ = "activities"
    __table_args__ = (
        Index("ix_activities_lead_created", "lead_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(
        String(64),
        primary_key=True,
        default=lambda: f"ACT-{uuid.uuid4().hex[:12].upper()}",
    )
    lead_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    activity_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    old_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    new_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_by: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        index=True,
    )

    lead: Mapped["Lead"] = relationship(back_populates="activities")
    creator: Mapped[Optional["User"]] = relationship(
        back_populates="activities",
        foreign_keys=[created_by],
    )

    def __repr__(self) -> str:
        return (
            f"<Activity id={self.id!r} lead_id={self.lead_id!r} "
            f"type={self.activity_type!r}>"
        )
