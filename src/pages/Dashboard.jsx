import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import SummaryCard from '../components/SummaryCard';
import StatusBadge from '../components/StatusBadge';
import {
  IconCalendar,
  IconCheckCircle,
  IconClock,
  IconPlus,
  IconSparkles,
  IconTrendingUp,
  IconUsers,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { LEAD_STAGES } from '../data/mockLeads';

function formatCurrencyINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { leads } = useLeads();
  const navigate = useNavigate();

  const visibleLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) => lead.assignedTo === user?.name);
  }, [leads, isAdmin, user?.name]);

  const metrics = useMemo(() => {
    const total = visibleLeads.length;
    const newLeads = visibleLeads.filter((l) => l.stage === 'New').length;
    const inProgress = visibleLeads.filter((l) =>
      ['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation'].includes(l.stage)
    ).length;
    const converted = visibleLeads.filter((l) => l.stage === 'Converted').length;
    const pipelineValue = visibleLeads
      .filter((l) => l.stage !== 'Lost')
      .reduce((acc, item) => acc + (Number(item.expectedValue) || 0), 0);

    return { total, newLeads, inProgress, converted, pipelineValue };
  }, [visibleLeads]);

  const stageCounts = useMemo(() => {
    return LEAD_STAGES.map((stage) => {
      const count = visibleLeads.filter((l) => l.stage === stage).length;
      const pct = visibleLeads.length ? Math.round((count / visibleLeads.length) * 100) : 0;
      return { stage, count, pct };
    });
  }, [visibleLeads]);

  const upcomingFollowUps = useMemo(() => {
    return [...visibleLeads]
      .filter((l) => l.stage !== 'Converted' && l.stage !== 'Lost' && l.followUpDate)
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
      .slice(0, 5);
  }, [visibleLeads]);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Sales Dashboard
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            {isAdmin
              ? 'Overview of team-wide enquiries, pipeline value, and upcoming follow-ups.'
              : `Pipeline summary for ${user?.name} (${metrics.total} assigned leads).`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/leads')}
            className="btn-press px-4 py-2.5 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-sm font-semibold text-ink-primary shadow-sm"
          >
            View All Leads
          </button>
          <button
            type="button"
            onClick={() => navigate('/leads/new')}
            className="btn-press inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft"
          >
            <IconPlus className="w-4 h-4" />
            <span>Add New Lead</span>
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Leads"
          value={metrics.total}
          subtitle={`Pipeline: ${formatCurrencyINR(metrics.pipelineValue)}`}
          icon={IconUsers}
          tone="blue"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="New Leads"
          value={metrics.newLeads}
          subtitle="Awaiting initial outreach"
          badgeText="Fresh"
          icon={IconSparkles}
          tone="indigo"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="In Progress"
          value={metrics.inProgress}
          subtitle="Contacted through negotiation"
          icon={IconClock}
          tone="amber"
          onClick={() => navigate('/leads')}
        />
        <SummaryCard
          title="Converted Leads"
          value={metrics.converted}
          subtitle={
            metrics.total
              ? `${Math.round((metrics.converted / metrics.total) * 100)}% conversion rate`
              : '0% conversion rate'
          }
          icon={IconCheckCircle}
          tone="teal"
          onClick={() => navigate('/leads')}
        />
      </div>

      {/* Stage breakdown & upcoming follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl border border-line bg-surface-card p-6 shadow-card">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-ink-primary">Pipeline by Stage</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Distribution of leads across sales stages
              </p>
            </div>
            <IconTrendingUp className="w-5 h-5 text-brand-primary" />
          </div>

          <div className="space-y-4">
            {stageCounts.map(({ stage, count, pct }) => (
              <div key={stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <StatusBadge stage={stage} />
                  <span className="font-semibold text-ink-primary">
                    {count} <span className="text-ink-muted font-normal">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F83CC] to-[#48B8A5] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-line bg-surface-card p-6 shadow-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink-primary">Upcoming Follow-ups</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Next scheduled sales touchpoints
              </p>
            </div>
            <IconCalendar className="w-5 h-5 text-brand-accent" />
          </div>

          <div className="flex-1 divide-y divide-line">
            {upcomingFollowUps.length === 0 ? (
              <p className="text-sm text-ink-muted py-8 text-center">
                No pending follow-ups scheduled.
              </p>
            ) : (
              upcomingFollowUps.map((lead) => (
                <div
                  key={lead.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-surface-hover/60 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-primary truncate">{lead.name}</p>
                    <p className="text-xs text-ink-secondary truncate">
                      {lead.company} • {lead.assignedTo}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-brand-primary">{lead.followUpDate}</p>
                    <button
                      type="button"
                      onClick={() => navigate(`/leads/edit/${lead.id}`)}
                      className="text-[11px] font-semibold text-ink-muted hover:text-brand-primary hover:underline mt-0.5"
                    >
                      Update
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
