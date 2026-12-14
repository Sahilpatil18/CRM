"""Service functions for Dashboard KPI and chart aggregations."""

from datetime import date, datetime, timezone
from typing import Dict, List

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.security import is_admin_role
from app.models.lead import LEAD_STAGES, Lead
from app.models.user import User
from app.schemas.dashboard import (
    DashboardSummaryResponse,
    SourceBreakdownItem,
    StageBreakdownItem,
)


def get_dashboard_summary(
    db: Session,
    *,
    current_user: User,
) -> DashboardSummaryResponse:
    """
    Compute CRM dashboard KPI metrics and stage/source breakdowns using
    efficient SQLAlchemy aggregate queries.

    Admin users receive overall statistics across all leads.
    Sales Reps receive statistics strictly for leads assigned to them.
    """
    ownership_filter = (
        None if is_admin_role(current_user.role) else (Lead.assigned_to == current_user.id)
    )

    today = date.today()
    now_utc = datetime.now(timezone.utc)
    month_start = now_utc.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    metrics_stmt = select(
        func.count(Lead.id).label("total_leads"),
        func.coalesce(
            func.sum(case((Lead.stage == "New", 1), else_=0)),
            0,
        ).label("new_leads"),
        func.coalesce(
            func.sum(case((Lead.stage == "Qualified", 1), else_=0)),
            0,
        ).label("qualified_leads"),
        func.coalesce(
            func.sum(case((Lead.stage == "Won", 1), else_=0)),
            0,
        ).label("won_leads"),
        func.coalesce(
            func.sum(case((Lead.stage == "Lost", 1), else_=0)),
            0,
        ).label("lost_leads"),
        func.coalesce(
            func.sum(
                case(
                    (Lead.stage.notin_(["Won", "Lost"]), Lead.expected_value),
                    else_=0.0,
                )
            ),
            0.0,
        ).label("total_pipeline_value"),
        func.coalesce(
            func.sum(case((Lead.stage == "Won", Lead.expected_value), else_=0.0)),
            0.0,
        ).label("won_deal_value"),
        func.coalesce(
            func.sum(
                case(
                    (
                        (Lead.follow_up_date.is_not(None))
                        & (Lead.follow_up_date < today)
                        & (Lead.stage.notin_(["Won", "Lost"])),
                        1,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("overdue_follow_ups"),
        func.coalesce(
            func.sum(case((Lead.created_at >= month_start, 1), else_=0)),
            0,
        ).label("new_this_month"),
    )

    if ownership_filter is not None:
        metrics_stmt = metrics_stmt.where(ownership_filter)

    row = db.execute(metrics_stmt).one()

    total_leads = int(row.total_leads or 0)
    new_leads = int(row.new_leads or 0)
    qualified_leads = int(row.qualified_leads or 0)
    won_leads = int(row.won_leads or 0)
    lost_leads = int(row.lost_leads or 0)
    total_pipeline_value = round(float(row.total_pipeline_value or 0.0), 2)
    won_deal_value = round(float(row.won_deal_value or 0.0), 2)
    overdue_follow_ups = int(row.overdue_follow_ups or 0)
    new_this_month = int(row.new_this_month or 0)

    closed_total = won_leads + lost_leads
    conversion_rate = (
        round((won_leads / closed_total) * 100.0, 1) if closed_total > 0 else 0.0
    )

    # Aggregate stage breakdown across all 6 stages
    stage_stmt = select(
        Lead.stage,
        func.count(Lead.id).label("count"),
        func.coalesce(func.sum(Lead.expected_value), 0.0).label("total_value"),
    ).group_by(Lead.stage)
    if ownership_filter is not None:
        stage_stmt = stage_stmt.where(ownership_filter)

    stage_lookup: Dict[str, StageBreakdownItem] = {
        s: StageBreakdownItem(stage=s, count=0, total_value=0.0) for s in LEAD_STAGES
    }
    for stage_row in db.execute(stage_stmt).all():
        if stage_row.stage in stage_lookup:
            stage_lookup[stage_row.stage] = StageBreakdownItem(
                stage=stage_row.stage,
                count=int(stage_row.count or 0),
                total_value=round(float(stage_row.total_value or 0.0), 2),
            )

    # Aggregate source breakdown
    source_stmt = (
        select(
            Lead.source,
            func.count(Lead.id).label("count"),
        )
        .group_by(Lead.source)
        .order_by(func.count(Lead.id).desc(), Lead.source.asc())
    )
    if ownership_filter is not None:
        source_stmt = source_stmt.where(ownership_filter)

    leads_by_source: List[SourceBreakdownItem] = [
        SourceBreakdownItem(
            source=(src_row.source or "Other"),
            count=int(src_row.count or 0),
        )
        for src_row in db.execute(source_stmt).all()
    ]

    return DashboardSummaryResponse(
        total_leads=total_leads,
        new_leads=new_leads,
        qualified_leads=qualified_leads,
        won_leads=won_leads,
        lost_leads=lost_leads,
        total_pipeline_value=total_pipeline_value,
        won_deal_value=won_deal_value,
        conversion_rate=conversion_rate,
        overdue_follow_ups=overdue_follow_ups,
        new_this_month=new_this_month,
        leads_by_stage=[stage_lookup[s] for s in LEAD_STAGES],
        leads_by_source=leads_by_source,
    )
