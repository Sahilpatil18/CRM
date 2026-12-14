"""Pydantic schemas for Dashboard summary statistics."""

from typing import List

from pydantic import BaseModel


class StageBreakdownItem(BaseModel):
    """Lead count and deal value aggregated for a single pipeline stage."""

    stage: str
    count: int
    total_value: float


class SourceBreakdownItem(BaseModel):
    """Lead count aggregated for a single lead acquisition source."""

    source: str
    count: int


class DashboardSummaryResponse(BaseModel):
    """Aggregated KPI metrics and chart breakdowns for GET /api/v1/dashboard/summary."""

    total_leads: int
    new_leads: int
    qualified_leads: int
    won_leads: int
    lost_leads: int
    total_pipeline_value: float
    won_deal_value: float
    conversion_rate: float
    overdue_follow_ups: int
    new_this_month: int
    leads_by_stage: List[StageBreakdownItem]
    leads_by_source: List[SourceBreakdownItem]
