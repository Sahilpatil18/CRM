import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import PageHeader from '../components/common/PageHeader';
import SummaryCard from '../components/common/SummaryCard';
import SourceDonutChart from '../components/dashboard/SourceDonutChart';
import StageBarChart from '../components/dashboard/StageBarChart';
import {
  IconBarChart,
  IconCalendar,
  IconCalendarPlus,
  IconPieChart,
  IconPlus,
  IconRupee,
  IconTrendingUp,
  IconTrophy,
  IconUsers,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { getSourceColor, LEAD_STAGES } from '../data/mockLeads';
import { formatDisplayDate, formatINR } from '../utils/formatters';

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { leads } = useLeads();
  const navigate = useNavigate();

  const visibleLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) => lead.assignedTo === user?.name);
  }, [leads, isAdmin, user?.name]);

  const summary = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    let newThisMonth = 0;
    let wonLeads = 0;
    let lostLeads = 0;
    let openPipelineValue = 0;

    const stageMap = Object.fromEntries(
      LEAD_STAGES.map((stage) => [stage, { stage, count: 0, totalValue: 0 }])
    );
    const sourceCounts = {};

    for (const lead of visibleLeads) {
      if (lead.dateAdded) {
        const createdDate = new Date(
          lead.dateAdded.length === 10 ? `${lead.dateAdded}T00:00:00` : lead.dateAdded
        );
        if (
          !Number.isNaN(createdDate.getTime()) &&
          createdDate.getFullYear() === currentYear &&
          createdDate.getMonth() === currentMonth
        ) {
          newThisMonth += 1;
        }
      }

      const numericVal = Number(lead.expectedValue);
      const safeVal = Number.isFinite(numericVal) && numericVal > 0 ? numericVal : 0;

      if (lead.stage === 'Won') {
        wonLeads += 1;
      } else if (lead.stage === 'Lost') {
        lostLeads += 1;
      } else {
        openPipelineValue += safeVal;
      }

      if (stageMap[lead.stage]) {
        stageMap[lead.stage].count += 1;
        stageMap[lead.stage].totalValue += safeVal;
      }

      const src = (lead.source || 'Other').trim() || 'Other';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    }

    const closedTotal = wonLeads + lostLeads;
    const conversionRate =
      closedTotal === 0 ? 0 : Number(((wonLeads / closedTotal) * 100).toFixed(1));

    const leadsBySource = Object.entries(sourceCounts)
      .map(([source, count], idx) => ({
        source,
        count,
        color: getSourceColor(source, idx),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalLeads: visibleLeads.length,
      newThisMonth,
      wonLeads,
      lostLeads,
      conversionRate,
      openPipelineValue,
      leadsByStage: LEAD_STAGES.map((s) => stageMap[s]),
      leadsBySource,
    };
  }, [visibleLeads]);

  const upcomingFollowUps = useMemo(() => {
    return [...visibleLeads]
      .filter((l) => l.stage !== 'Won' && l.stage !== 'Lost' && l.followUpDate)
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
      .slice(0, 5);
  }, [visibleLeads]);

  const monthLabel = new Date().toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const handleStageBarClick = (stage) => {
    navigate(`/leads?stage=${encodeURIComponent(stage)}`);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Sales Dashboard"
        subtitle={
          isAdmin
            ? `Overall CRM performance across all teams • ${monthLabel}`
            : `Your sales performance (${user?.name}) • ${monthLabel}`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/pipeline')}>
              Open Pipeline
            </Button>
            <Button variant="secondary" onClick={() => navigate('/leads')}>
              View All Leads
            </Button>
            <Button onClick={() => navigate('/leads/new')}>
              <IconPlus className="w-4 h-4" />
              <span>Add New Lead</span>
            </Button>
          </>
        }
      />

      {/* 5 Required KPI Number Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <SummaryCard
          title="Total Leads"
          value={summary.totalLeads}
          subtitle={isAdmin ? 'All team leads' : 'Assigned to you'}
          icon={IconUsers}
          tone="blue"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="New This Month"
          value={summary.newThisMonth}
          subtitle={monthLabel}
          icon={IconCalendarPlus}
          tone="violet"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="Won Leads"
          value={summary.wonLeads}
          subtitle="Closed-won deals"
          icon={IconTrophy}
          tone="emerald"
          onClick={() => navigate('/leads?stage=Won')}
        />
        <SummaryCard
          title="Conversion Rate"
          value={`${summary.conversionRate}%`}
          subtitle={`${summary.wonLeads} won / ${summary.wonLeads + summary.lostLeads} closed`}
          icon={IconTrendingUp}
          tone="amber"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="Open Pipeline Value"
          value={formatINR(summary.openPipelineValue)}
          subtitle="Excludes Won & Lost"
          icon={IconRupee}
          tone="indigo"
          onClick={() => navigate('/pipeline')}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center">
                <IconBarChart className="w-[18px] h-[18px]" />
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

        <Card className="lg:col-span-5 p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF] flex items-center justify-center">
              <IconPieChart className="w-[18px] h-[18px]" />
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
      <Card className="p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center">
              <IconCalendar className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink-primary">Upcoming Follow-ups</h2>
              <p className="text-xs text-ink-secondary">
                Next scheduled sales touchpoints (excluding Won & Lost)
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/follow-ups')}>
            Open Follow-ups
          </Button>
        </div>

        <div className="divide-y divide-line">
          {upcomingFollowUps.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              No pending follow-ups scheduled.
            </p>
          ) : (
            upcomingFollowUps.map((lead) => (
              <div
                key={lead.id}
                className="py-3 flex items-center justify-between gap-3 hover:bg-surface-hover/60 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/leads/${lead.id}`)}
                    className="text-sm font-semibold text-ink-primary hover:text-brand-primary hover:underline truncate block text-left"
                  >
                    {lead.name}
                  </button>
                  <p className="text-xs text-ink-secondary truncate">
                    {lead.company || 'Individual'} • {lead.assignedTo} • {lead.stage}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-brand-primary">
                    {formatDisplayDate(lead.followUpDate)}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/leads/${lead.id}`)}
                    className="text-[11px] font-semibold text-ink-muted hover:text-brand-primary hover:underline mt-0.5"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
