
"""User SQLAlchemy model (shared contract with authentication module)."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, List
import uuid

from sqlalchemy import Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship, synonym

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.activity import Activity
    from app.models.lead import Lead


def _utc_now() -> datetime:
    """Return current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class User(Base):
    """Represents a CRM user (Admin or Sales Rep)."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(
        String(64),
        primary_key=True,
        default=lambda: f"usr-{uuid.uuid4().hex[:10]}",
    )

    name: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )

    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # Backward compatibility with code using hashed_password.
    hashed_password = synonym("password_hash")

    role: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="Sales",
        index=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
    )

    assigned_leads: Mapped[List["Lead"]] = relationship(
        back_populates="assignee",
        foreign_keys="Lead.assigned_to",
    )

    created_leads: Mapped[List["Lead"]] = relationship(
        back_populates="creator",
        foreign_keys="Lead.created_by",
    )

    activities: Mapped[List["Activity"]] = relationship(
        back_populates="creator",
        foreign_keys="Activity.created_by",
    )

    def __repr__(self) -> str:
        return (
            f"<User id={self.id!r} "
            f"email={self.email!r} "
            f"role={self.role!r}>"
        )
