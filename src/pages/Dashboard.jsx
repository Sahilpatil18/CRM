import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../components/common/Card';
import SummaryCard from '../components/common/SummaryCard';
import SourceDonutChart from '../components/dashboard/SourceDonutChart';
import StageBarChart from '../components/dashboard/StageBarChart';
import {
  IconBarChart,
  IconCalendar,
  IconCalendarPlus,
  IconPieChart,
  IconRupee,
  IconTrendingUp,
  IconTrophy,
  IconUsers,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import { getSourceColor, LEAD_STAGES } from '../data/mockLeads';
import { dashboardApi, getApiErrorMessage } from '../services/api';
import { formatINR } from '../utils/formatters';

function getFollowUpDateParts(value) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { month: '—', day: '—' };

  return {
    month: date.toLocaleString('en-IN', { month: 'short' }).toUpperCase(),
    day: date.getDate(),
  };
}

const STAGE_BADGE_CLASSES = {
  New: 'bg-[#DBEAFE] text-[#1D4ED8] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]',
  Qualified: 'bg-[#CCFBF1] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]',
  Proposal: 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#B45309]/20 dark:text-[#FCD34D]',
  Contacted: 'bg-[#EDE9FE] text-[#6D28D9] dark:bg-[#6D28D9]/20 dark:text-[#C4B5FD]',
};

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { leads, refreshLeads } = useLeads();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [backendSummary, setBackendSummary] = useState(null);

  useEffect(() => {
    if (!user?.token) {
      setBackendSummary(null);
      return undefined;
    }

    let cancelled = false;
    dashboardApi
      .summary()
      .then((res) => {
        if (!cancelled) {
          setBackendSummary(res.data);
        }
      })
      .catch((error) => {
        if (!cancelled && error?.response?.status !== 401) {
          console.error('Dashboard summary fetch failed:', getApiErrorMessage(error));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.token, leads]);

  const visibleLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) =>
      lead.assignedToId
        ? String(lead.assignedToId) === String(user?.id)
        : lead.assignedTo === user?.name
    );
  }, [leads, isAdmin, user?.id, user?.name]);

  const summary = useMemo(() => {
    if (backendSummary) {
      const stageLookup = Object.fromEntries(
        (backendSummary.leads_by_stage || []).map((item) => [
          item.stage,
          {
            stage: item.stage,
            count: Number(item.count) || 0,
            totalValue: Number(item.total_value) || 0,
          },
        ])
      );

      return {
        totalLeads: Number(backendSummary.total_leads) || 0,
        newThisMonth: Number(backendSummary.new_this_month) || 0,
        wonLeads: Number(backendSummary.won_leads) || 0,
        lostLeads: Number(backendSummary.lost_leads) || 0,
        conversionRate: Number(backendSummary.conversion_rate) || 0,
        openPipelineValue: Number(backendSummary.total_pipeline_value) || 0,
        leadsByStage: LEAD_STAGES.map(
          (stage) => stageLookup[stage] || { stage, count: 0, totalValue: 0 }
        ),
        leadsBySource: (backendSummary.leads_by_source || []).map((item, idx) => ({
          source: item.source || 'Other',
          count: Number(item.count) || 0,
          color: getSourceColor(item.source || 'Other', idx),
        })),
      };
    }

    return {
      totalLeads: 0,
      newThisMonth: 0,
      wonLeads: 0,
      lostLeads: 0,
      conversionRate: 0,
      openPipelineValue: 0,
      leadsByStage: LEAD_STAGES.map((stage) => ({ stage, count: 0, totalValue: 0 })),
      leadsBySource: [],
    };
  }, [backendSummary]);

  const upcomingFollowUps = useMemo(() => {
    return [...visibleLeads]
      .filter((l) => l.stage !== 'Won' && l.stage !== 'Lost' && l.followUpDate)
      .sort((a, b) => String(a.followUpDate).localeCompare(String(b.followUpDate)))
      .slice(0, 5);
  }, [visibleLeads]);

  const monthLabel = new Date().toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const handleDashboardNavigation = (path) => {
    navigate(path);
    refreshLeads().catch((error) => {
      showToast({
        title: 'Unable to refresh leads',
        message: getApiErrorMessage(error),
        type: 'error',
      });
    });
  };

  const handleStageBarClick = (stage) => {
    handleDashboardNavigation(`/leads?stage=${encodeURIComponent(stage)}`);
  };

  return (
    <div className="animate-fade-in space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-primary">
            {isAdmin ? 'Administrator Overview' : 'Sales Overview'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[#17183E] dark:text-ink-primary">
            Hello {user?.name || 'there'}! <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Here&apos;s what&apos;s happening with your leads today.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl border border-[#E2E4F3] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#383A61] shadow-sm dark:border-line dark:bg-surface-card dark:text-ink-secondary">
          <IconCalendar className="w-4 h-4 text-brand-primary" />
          {monthLabel}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3">
        <SummaryCard
          title="Total Leads"
          value={summary.totalLeads}
          subtitle={isAdmin ? 'All team leads' : 'Assigned to you'}
          icon={IconUsers}
          tone="blue"
          colorful
          compact
          sparklineType="bars"
          onClick={() => handleDashboardNavigation('/leads')}
        />
        <SummaryCard
          title="New This Month"
          value={summary.newThisMonth}
          subtitle={monthLabel}
          icon={IconCalendarPlus}
          tone="violet"
          colorful
          compact
          onClick={() => handleDashboardNavigation('/leads')}
        />
        <SummaryCard
          title="Won Leads"
          value={summary.wonLeads}
          subtitle="Closed-won deals"
          icon={IconTrophy}
          tone="emerald"
          colorful
          compact
          sparklineType="trend-arrow"
          onClick={() => handleDashboardNavigation('/leads?stage=Won')}
        />
        <SummaryCard
          title="Conversion Rate"
          value={`${summary.conversionRate}%`}
          subtitle={`${summary.wonLeads} won / ${summary.wonLeads + summary.lostLeads} closed`}
          icon={IconTrendingUp}
          tone="amber"
          colorful
          compact
          onClick={() => handleDashboardNavigation('/leads')}
        />
        <SummaryCard
          title="Open Pipeline Value"
          value={formatINR(summary.openPipelineValue)}
          subtitle="Excludes Won & Lost"
          icon={IconRupee}
          tone="indigo"
          colorful
          compact
          showSparkline={false}
          onClick={() => handleDashboardNavigation('/pipeline')}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <Card className="lg:col-span-7 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center">
                <IconBarChart className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink-primary">Leads by Stage</h2>
                <p className="text-xs text-ink-secondary">
                  Click any stage bar to filter the Leads table
                </p>
              </div>
            </div>
          </div>

          {summary.totalLeads === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-14 px-6 text-center">
              <IconBarChart className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-ink-primary">No leads yet</p>
              <p className="text-xs text-ink-secondary mt-1">
                Stage distribution will appear here once leads are added.
              </p>
            </div>
          ) : (
            <StageBarChart
              data={summary.leadsByStage}
              onStageClick={handleStageBarClick}
            />
          )}
        </Card>

        <Card className="lg:col-span-5 p-4">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-xl bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF] flex items-center justify-center">
              <IconPieChart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink-primary">Leads by Source</h2>
              <p className="text-xs text-ink-secondary">
                Breakdown by acquisition channel
              </p>
            </div>
          </div>

          {summary.totalLeads === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-14 px-6 text-center">
              <IconPieChart className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-ink-primary">No source data yet</p>
              <p className="text-xs text-ink-secondary mt-1">
                Lead sources will display here when leads exist.
              </p>
            </div>
          ) : (
            <SourceDonutChart
              data={summary.leadsBySource}
              totalLeads={summary.totalLeads}
            />
          )}
        </Card>
      </div>

      {/* Upcoming Follow-ups Quick List */}
      <Card className="p-3">
        <div className="-mx-3 -mt-3 mb-2 flex items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[#e9d5ff] bg-[#f3e8ff] px-3 py-2.5 dark:border-[#4E416B] dark:bg-[#382F4D]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4B2679] text-white dark:bg-[#8B46E8]">
              <IconCalendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink-primary">Upcoming Follow-ups</h2>
              <p className="text-xs text-ink-secondary">
                Next scheduled sales touchpoints (excluding Won & Lost)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/follow-ups')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:text-brand-primaryHover"
          >
            View All <span aria-hidden="true">→</span>
          </button>
        </div>

        <div className="divide-y divide-line">
          {upcomingFollowUps.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              No pending follow-ups scheduled.
            </p>
          ) : (
            upcomingFollowUps.map((lead) => {
              const date = getFollowUpDateParts(lead.followUpDate);
              return (
                <div
                  key={lead.id}
                  className="py-1 flex items-center justify-between gap-3 hover:bg-surface-hover/60 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 shrink-0 flex flex-col items-center justify-center rounded-xl border border-[#E2E4F3] bg-[#F2F4FF] text-[#383A61] dark:border-line dark:bg-surface-muted dark:text-ink-secondary">
                      <span className="text-[9px] font-bold uppercase leading-none">
                        {date.month}
                      </span>
                      <span className="mt-1 text-base font-bold leading-none">
                        {date.day}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="text-sm font-semibold text-ink-primary hover:text-brand-primary hover:underline truncate block text-left"
                      >
                        {lead.name}
                      </button>
                      <p className="text-xs text-ink-secondary truncate">
                        {lead.company || 'Individual'} • {lead.assignedTo}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
                        STAGE_BADGE_CLASSES[lead.stage] ||
                        'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lead.stage}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/leads/${lead.id}`)}
                      aria-label={`View details for ${lead.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:bg-white hover:text-brand-primary dark:border-line dark:bg-surface-card dark:hover:bg-surface-hover"
                    >
                      View Details
                      <svg
                        className="h-3 w-3"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m6 3 5 5-5 5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
