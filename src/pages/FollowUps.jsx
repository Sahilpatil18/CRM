import React, { useCallback, useEffect, useRef, useState } from 'react';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import FollowUpCard from '../components/followups/FollowUpCard';
import FollowUpTabs, { FOLLOW_UP_TAB_ITEMS } from '../components/followups/FollowUpTabs';
import RescheduleModal from '../components/followups/RescheduleModal';
import LeadDetailModal from '../components/leads/LeadDetailModal';
import {
  IconAlertCircle,
  IconCalendarClock,
  IconCheckCircle,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useFollowUps } from '../context/FollowUpsContext';
import { useToast } from '../context/ToastContext';
import { formatFollowUpDate, getFollowUpCategory } from '../data/mockFollowUps';
import { followUpsApi, getApiErrorMessage } from '../services/api';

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

function mapFollowUpForModal(apiLead) {
  if (!apiLead) return null;
  return {
    ...apiLead,
    assignedTo: apiLead.assigned_to_name || 'Unassigned',
    followUpDate: apiLead.follow_up_at || '',
    dateAdded: '',
  };
}

export default function FollowUps() {
  const { user } = useAuth();
  const { counts, loadingCounts, refreshCounts } = useFollowUps();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('today');
  const [followUps, setFollowUps] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [reschedulingLead, setReschedulingLead] = useState(null);
  const [rescheduleSaving, setRescheduleSaving] = useState(false);

  const [completingLead, setCompletingLead] = useState(null);
  const [doneSaving, setDoneSaving] = useState(false);

  const [viewingLead, setViewingLead] = useState(null);
  const requestSeqRef = useRef(0);

  const fetchTabFollowUps = useCallback(async (tab) => {
    const reqId = ++requestSeqRef.current;
    setLoadingList(true);
    setErrorMsg('');

    try {
      const response = await followUpsApi.list(tab);
      if (reqId !== requestSeqRef.current) return;
      setFollowUps(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      if (err?.response?.status !== 401) {
        setErrorMsg(getApiErrorMessage(err, 'Unable to load follow-ups from the server.'));
      }
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoadingList(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchTabFollowUps(activeTab);
  }, [activeTab, user?.id, fetchTabFollowUps]);

  const tabCounts = {
    overdue: counts.overdue_count,
    today: counts.today_count,
    upcoming: counts.upcoming_count,
  };
  const totalPending = counts.total_count;
  const activeTabMeta =
    FOLLOW_UP_TAB_ITEMS.find((t) => t.key === activeTab) || FOLLOW_UP_TAB_ITEMS[1];

  const handleConfirmReschedule = async (lead, newDate) => {
    if (rescheduleSaving) return;
    setRescheduleSaving(true);
    try {
      await followUpsApi.reschedule(lead.id, newDate);
      setReschedulingLead(null);

      const destinationCategory = getFollowUpCategory(newDate);
      const destinationLabel =
        FOLLOW_UP_TAB_ITEMS.find((t) => t.key === destinationCategory)?.label || null;

      showToast({
        title: 'Follow-up rescheduled',
        message: destinationLabel
          ? `${lead.name} moved to ${destinationLabel} (${formatFollowUpDate(newDate)}).`
          : `${lead.name} rescheduled for ${formatFollowUpDate(newDate)}.`,
        type: 'success',
      });

      await Promise.all([fetchTabFollowUps(activeTab), refreshCounts()]);
    } catch (err) {
      showToast({
        title: 'Reschedule failed',
        message: getApiErrorMessage(err, 'Could not update the follow-up date.'),
        type: 'error',
      });
    } finally {
      setRescheduleSaving(false);
    }
  };

  const handleConfirmDone = async () => {
    if (!completingLead || doneSaving) return;
    setDoneSaving(true);
    try {
      const target = completingLead;
      await followUpsApi.markDone(target.id);
      setFollowUps((prev) => prev.filter((item) => item.id !== target.id));
      setCompletingLead(null);

      showToast({
        title: 'Follow-up completed',
        message: `Cleared follow-up reminder for ${target.name}.`,
        type: 'success',
      });

      await Promise.all([fetchTabFollowUps(activeTab), refreshCounts()]);
    } catch (err) {
      showToast({
        title: 'Action failed',
        message: getApiErrorMessage(err, 'Could not mark follow-up as done.'),
        type: 'error',
      });
    } finally {
      setDoneSaving(false);
    }
  };

  const actionBusy = rescheduleSaving || doneSaving;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Follow-ups"
        subtitle="Stay on top of your customer callbacks (excludes Won & Lost leads)."
        actions={
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-secondary shadow-sm">
            <IconCalendarClock className="w-4 h-4 text-brand-primary" />
            <span>
              <strong className="text-ink-primary">{totalPending}</strong> scheduled{' '}
              {totalPending === 1 ? 'follow-up' : 'follow-ups'}
            </span>
          </div>
        }
      />

      <FollowUpTabs
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        counts={tabCounts}
        loading={loadingCounts && totalPending === 0}
      />

      <section
        role="tabpanel"
        id={`followup-panel-${activeTab}`}
        aria-labelledby={`followup-tab-${activeTab}`}
        key={activeTab}
        className="animate-fade-in space-y-3"
      >
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-semibold text-ink-secondary">
            Showing <strong className="text-ink-primary">{followUps.length}</strong>{' '}
            {activeTabMeta.label.toLowerCase()}{' '}
            {followUps.length === 1 ? 'follow-up' : 'follow-ups'} (sorted oldest first)
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-[#F5D0D1] bg-[#FDF0F0] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35 flex items-center justify-between gap-3 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
          >
            <div className="flex items-center gap-2">
              <IconAlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                fetchTabFollowUps(activeTab);
                refreshCounts();
              }}
            >
              Retry
            </Button>
          </div>
        )}

        {loadingList ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading follow-ups">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-line bg-surface-card p-5 shadow-card animate-pulse flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 flex-1">
                  <div className="w-11 h-11 rounded-2xl bg-surface-muted shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-44 rounded bg-surface-muted" />
                    <div className="h-3 w-64 rounded bg-surface-muted/80" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-8 w-24 rounded-xl bg-surface-muted" />
                  <div className="h-8 w-20 rounded-xl bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : followUps.length === 0 ? (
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
            {followUps.map((lead) => (
              <FollowUpCard
                key={lead.id}
                lead={lead}
                category={activeTab}
                disabled={actionBusy}
                onReschedule={(targetLead) => setReschedulingLead(targetLead)}
                onMarkDone={(targetLead) => setCompletingLead(targetLead)}
                onViewLead={(targetLead) => setViewingLead(mapFollowUpForModal(targetLead))}
              />
            ))}
          </div>
        )}
      </section>

      {/* Reschedule Modal */}
      <RescheduleModal
        lead={reschedulingLead}
        open={Boolean(reschedulingLead)}
        saving={rescheduleSaving}
        onClose={() => setReschedulingLead(null)}
        onConfirm={handleConfirmReschedule}
      />

      {/* Done Confirmation Modal */}
      <Modal
        open={Boolean(completingLead)}
        onClose={() => {
          if (!doneSaving) setCompletingLead(null);
        }}
        title="Mark Follow-up as Done"
        subtitle="Confirm clearing this follow-up reminder from your schedule."
        titleId="complete-followup-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-brand-accentSoft/60 border border-[#BEEBD3] dark:bg-[#48B8A5]/15 dark:border-[#48B8A5]/35">
            <IconCheckCircle className="w-5 h-5 text-[#1E7C6C] dark:text-[#7CE0CF] shrink-0 mt-0.5" />
            <p className="text-sm text-ink-primary">
              Mark the scheduled follow-up for{' '}
              <strong className="font-semibold">{completingLead?.name}</strong> as completed? This
              will clear its follow-up date in the database.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={doneSaving}
              onClick={() => setCompletingLead(null)}
            >
              Cancel
            </Button>
            <Button
              variant="accent"
              size="sm"
              disabled={doneSaving}
              onClick={handleConfirmDone}
            >
              {doneSaving ? 'Updating...' : 'Confirm Done'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quick View Modal */}
      <LeadDetailModal
        lead={viewingLead}
        open={Boolean(viewingLead)}
        onClose={() => setViewingLead(null)}
        onEdit={() => setViewingLead(null)}
      />
    </div>
  );
}
