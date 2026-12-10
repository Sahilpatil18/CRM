import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FollowUpCard from '../components/FollowUpCard';
import FollowUpTabs from '../components/FollowUpTabs';
import RescheduleModal from '../components/RescheduleModal';
import { IconCalendarClock, IconCheckCircle } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import {
  categorizeFollowUps,
  FOLLOW_UP_TABS,
  formatFollowUpDate,
  getFollowUpCategory,
} from '../data/mockFollowUps';

const EMPTY_COPY = {
  overdue: {
    title: 'No overdue follow-ups',
    subtitle: 'Great work! All past scheduled callbacks have been handled.',
  },
  today: {
    title: 'Nothing due today',
    subtitle: 'You have cleared all follow-ups scheduled for today.',
  },
  upcoming: {
    title: 'No upcoming follow-ups in the next 7 days',
    subtitle: 'Schedule a follow-up date on any active lead to see it here.',
  },
};

export default function FollowUps() {
  const { user, isAdmin } = useAuth();
  const { leads, rescheduleFollowUp, markFollowUpDone } = useLeads();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('today');
  const [reschedulingLead, setReschedulingLead] = useState(null);

  const roleScopedLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) => lead.assignedTo === user?.name);
  }, [leads, isAdmin, user?.name]);

  const categorized = useMemo(
    () => categorizeFollowUps(roleScopedLeads),
    [roleScopedLeads]
  );

  const counts = useMemo(
    () => ({
      overdue: categorized.overdue.length,
      today: categorized.today.length,
      upcoming: categorized.upcoming.length,
    }),
    [categorized]
  );

  const totalPending = counts.overdue + counts.today + counts.upcoming;
  const activeLeads = categorized[activeTab] || [];
  const activeTabMeta = FOLLOW_UP_TABS.find((t) => t.key === activeTab) || FOLLOW_UP_TABS[1];

  const handleConfirmReschedule = (lead, newDate) => {
    rescheduleFollowUp(lead.id, newDate);
    setReschedulingLead(null);

    const destinationCategory = getFollowUpCategory(newDate);
    const destinationLabel =
      FOLLOW_UP_TABS.find((t) => t.key === destinationCategory)?.label || null;

    showToast({
      title: 'Follow-up rescheduled',
      message: destinationLabel
        ? `${lead.name} moved to ${destinationLabel} (${formatFollowUpDate(newDate)}).`
        : `${lead.name} rescheduled for ${formatFollowUpDate(newDate)}.`,
      type: 'success',
    });
  };

  const handleMarkDone = (lead) => {
    markFollowUpDone(lead.id);
    showToast({
      title: 'Follow-up completed',
      message: `Cleared follow-up reminder for ${lead.name}.`,
      type: 'success',
    });
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
            Follow-ups
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Stay on top of your customer conversations.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-secondary shadow-sm self-start sm:self-auto">
          <IconCalendarClock className="w-4 h-4 text-brand-primary" />
          <span>
            <strong className="text-ink-primary">{totalPending}</strong> scheduled{' '}
            {totalPending === 1 ? 'follow-up' : 'follow-ups'}
          </span>
        </div>
      </div>

      {/* Category Tabs (Overdue / Today / Upcoming) */}
      <FollowUpTabs
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        counts={counts}
      />

      {/* Active Tab Panel */}
      <section
        role="tabpanel"
        id={`followup-panel-${activeTab}`}
        aria-labelledby={`followup-tab-${activeTab}`}
        key={activeTab}
        className="animate-fade-in space-y-3"
      >
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-semibold text-ink-secondary">
            Showing <strong className="text-ink-primary">{activeLeads.length}</strong>{' '}
            {activeTabMeta.label.toLowerCase()}{' '}
            {activeLeads.length === 1 ? 'follow-up' : 'follow-ups'} (sorted oldest first)
          </p>
        </div>

        {activeLeads.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface-card py-14 px-6 text-center shadow-card">
            <div className="w-12 h-12 rounded-2xl bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF] flex items-center justify-center mx-auto mb-3">
              <IconCheckCircle className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-ink-primary">
              {EMPTY_COPY[activeTab]?.title}
            </p>
            <p className="text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
              {EMPTY_COPY[activeTab]?.subtitle}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeLeads.map((lead) => (
              <FollowUpCard
                key={lead.id}
                lead={lead}
                category={activeTab}
                onReschedule={(targetLead) => setReschedulingLead(targetLead)}
                onMarkDone={handleMarkDone}
                onViewLead={(targetLead) => navigate(`/leads/${targetLead.id}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Reschedule Date Picker Modal */}
      <RescheduleModal
        lead={reschedulingLead}
        open={Boolean(reschedulingLead)}
        onClose={() => setReschedulingLead(null)}
        onConfirm={handleConfirmReschedule}
      />
    </div>
  );
}
