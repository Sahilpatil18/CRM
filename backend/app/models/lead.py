"""Lead SQLAlchemy model matching frontend and database requirements."""

from datetime import date, datetime, timezone
from typing import TYPE_CHECKING, List, Optional
import uuid

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.activity import Activity
    from app.models.user import User

LEAD_STAGES = (
    "New",
    "Contacted",
    "Qualified",
    "Proposal",
    "Won",
    "Lost",
)


def _utc_now() -> datetime:
    """Return current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Lead(Base):
    """Represents a sales lead tracked across the CRM pipeline."""

    __tablename__ = "leads"
    __table_args__ = (
        CheckConstraint(
            "stage IN ('New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost')",
            name="ck_leads_valid_stage",
        ),
        CheckConstraint(
            "expected_value >= 0",
            name="ck_leads_non_negative_value",
        ),
        Index("ix_leads_assigned_stage", "assigned_to", "stage"),
        Index(
            "ix_leads_assigned_followup_date",
            "assigned_to",
            "follow_up_date",
        ),
        Index(
            "ix_leads_assigned_followup_at",
            "assigned_to",
            "follow_up_at",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(64),
        primary_key=True,
        default=lambda: f"LD-{uuid.uuid4().hex[:8].upper()}",
    )

    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
        index=True,
    )
    phone: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    company: Mapped[Optional[str]] = mapped_column(
        String(200),
        nullable=True,
        index=True,
    )
    source: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    stage: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="New",
        index=True,
    )

    expected_value: Mapped[float] = mapped_column(
        Float,
        nullable=False,
        default=0.0,
    )

    follow_up_date: Mapped[Optional[date]] = mapped_column(
        Date,
        nullable=True,
        index=True,
    )
    follow_up_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        index=True,
    )

    assigned_to: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_by: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    lost_reason: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    requirement: Mapped[Optional[str]] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
    )

    assignee: Mapped[Optional["User"]] = relationship(
        back_populates="assigned_leads",
        foreign_keys=[assigned_to],
        lazy="joined",
    )
    creator: Mapped[Optional["User"]] = relationship(
        back_populates="created_leads",
        foreign_keys=[created_by],
    )
    activities: Mapped[List["Activity"]] = relationship(
        back_populates="lead",
        cascade="all, delete-orphan",
        order_by="desc(Activity.created_at)",
    )

    def __repr__(self) -> str:
        return (
            f"<Lead id={self.id!r} "
            f"name={self.name!r} "
            f"stage={self.stage!r}>"
        )