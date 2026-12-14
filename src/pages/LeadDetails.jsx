import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ActivityTimeline from '../components/activity/ActivityTimeline';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import LostReasonModal from '../components/common/LostReasonModal';
import PageHeader from '../components/common/PageHeader';
import NotesSection from '../components/notes/NotesSection';
import {
  IconArrowLeft,
  IconBuilding,
  IconCalendar,
  IconEdit,
  IconMail,
  IconPhone,
} from '../components/common/Icons';
import { useActivity } from '../context/ActivityContext';
import { useAuth } from '../context/AuthContext';
import { useFollowUps } from '../context/FollowUpsContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import { LEAD_STAGES } from '../data/mockLeads';
import { activitiesApi, getApiErrorMessage, leadsApi, mapActivityFromApi, mapLeadFromApi } from '../services/api';
import { formatDisplayDate, formatINR, isOverdueLead } from '../utils/formatters';

export default function LeadDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { leads, updateLead } = useLeads();
  const { refreshCounts } = useFollowUps();
  const { getActivitiesByLeadId } = useActivity();
  const { showToast } = useToast();

  const [showLostModal, setShowLostModal] = useState(false);
  const [fetchedLead, setFetchedLead] = useState(null);
  const [loadingLead, setLoadingLead] = useState(false);
  const [activityTick, setActivityTick] = useState(0);
  const [apiActivityState, setApiActivityState] = useState({
    leadId: null,
    activities: [],
  });

  const contextLead = useMemo(
    () => leads.find((item) => String(item.id) === String(id)) || null,
    [leads, id]
  );
  const lead = contextLead || fetchedLead;

  useEffect(() => {
    if (contextLead || !id) {
      setLoadingLead(false);
      return undefined;
    }
    let cancelled = false;
    setLoadingLead(true);
    leadsApi
      .getById(id)
      .then((res) => {
        if (!cancelled) setFetchedLead(mapLeadFromApi(res.data));
      })
      .catch(() => {
        if (!cancelled) setFetchedLead(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingLead(false);
      });
    return () => {
      cancelled = true;
    };
  }, [contextLead, id]);

  useEffect(() => {
    const onLeadActivity = (event) => {
      if (String(event?.detail?.leadId || '') === String(id || '')) {
        setActivityTick((t) => t + 1);
      }
    };
    window.addEventListener('crm:lead-activity', onLeadActivity);
    return () => window.removeEventListener('crm:lead-activity', onLeadActivity);
  }, [id]);

  useEffect(() => {
    if (!lead?.id) return undefined;

    let cancelled = false;

    activitiesApi
      .listByLead(lead.id)
      .then((response) => {
        if (!cancelled) {
          setApiActivityState({
            leadId: lead.id,
            activities: response.data.map(mapActivityFromApi).filter(Boolean),
          });
        }
      })
      .catch((error) => {
        if (!cancelled && error?.response?.status !== 401) {
          console.error('Backend activity fetch failed:', getApiErrorMessage(error));
          showToast({
            title: 'Unable to load activity history',
            message: getApiErrorMessage(error),
            type: 'error',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [lead?.id, lead?.updatedAt, activityTick, showToast]);

  const canViewLead = useMemo(() => {
    if (!lead) return false;
    if (isAdmin) return true;
    return lead.assignedToId
      ? String(lead.assignedToId) === String(user?.id)
      : lead.assignedTo === user?.name;
  }, [lead, isAdmin, user?.id, user?.name]);

  const leadActivities = useMemo(() => {
    if (!lead) return [];
    const localActivities = getActivitiesByLeadId(lead.id, lead);
    const remoteActivities =
      apiActivityState.leadId === lead.id ? apiActivityState.activities : [];
    const uniqueActivities = new Map(
      [...localActivities, ...remoteActivities].map((activity) => [activity.id, activity])
    );
    return [...uniqueActivities.values()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [lead, getActivitiesByLeadId, apiActivityState]);

  if (loadingLead && !lead) {
    return (
      <div className="animate-pulse max-w-6xl mx-auto mt-6 space-y-6">
        <div className="h-16 rounded-2xl bg-surface-card border border-line" />
        <div className="h-64 rounded-2xl bg-surface-card border border-line" />
      </div>
    );
  }

  if (!lead || !canViewLead) {
    return (
      <div className="animate-fade-in max-w-xl mx-auto mt-10 rounded-2xl border border-line bg-surface-card p-8 text-center shadow-card">
        <h1 className="text-xl font-bold text-ink-primary">Lead Not Found</h1>
        <p className="text-sm text-ink-secondary mt-2">
          {!lead
            ? `The requested lead record (${id}) could not be found in the current session.`
            : 'You do not have permission to view this lead.'}
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <Button variant="secondary" onClick={() => navigate('/leads')}>
            <IconArrowLeft className="w-4 h-4" />
            <span>Back to Leads</span>
          </Button>
          <Button onClick={() => navigate('/pipeline')}>Open Pipeline</Button>
        </div>
      </div>
    );
  }

  const overdue = isOverdueLead(lead);

  const handleStageSelect = async (nextStage) => {
    if (nextStage === lead.stage) return;
    if (nextStage === 'Lost') {
      setShowLostModal(true);
      return;
    }
    try {
      const updated = await updateLead(lead.id, { stage: nextStage, lostReason: '' });
      setFetchedLead(updated);
      void refreshCounts();
      showToast({
        title: 'Stage updated',
        message: `${lead.name} moved to ${nextStage}.`,
        type: 'success',
      });
    } catch (error) {
      showToast({
        title: 'Unable to update stage',
        message: getApiErrorMessage(error, 'Please try again.'),
        type: 'error',
      });
    }
  };

  const handleConfirmLost = async (reason) => {
    try {
      const updated = await updateLead(lead.id, { stage: 'Lost', lostReason: reason });
      setFetchedLead(updated);
      setShowLostModal(false);
      void refreshCounts();
      showToast({
        title: 'Lead marked as Lost',
        message: `Saved lost reason for ${lead.name}.`,
        type: 'success',
      });
    } catch (error) {
      showToast({
        title: 'Unable to update stage',
        message: getApiErrorMessage(error, 'Please try again.'),
        type: 'error',
      });
    }
  };

  return (
    <div className="animate-fade-in max-w-6xl mx-auto space-y-6">
      <PageHeader
        backLabel="Back to Leads List"
        onBack={() => navigate('/leads')}
        title={lead.name}
        badge={<Badge stage={lead.stage} size="md" />}
        subtitle={`${lead.id} • Added ${formatDisplayDate(lead.dateAdded)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/pipeline')}>
              Pipeline Board
            </Button>
            <Button onClick={() => navigate(`/leads/edit/${lead.id}`)}>
              <IconEdit className="w-4 h-4" />
              <span>Edit Lead</span>
            </Button>
          </>
        }
      />

      {/* Lead Information Card */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-surface-muted/60 border border-line">
          <div className="flex flex-wrap items-center gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
                Current Stage
              </span>
              <Badge stage={lead.stage} size="md" />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="lead-detail-stage-select"
                className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block"
              >
                Update Stage
              </label>
              <select
                id="lead-detail-stage-select"
                value={lead.stage}
                onChange={(e) => handleStageSelect(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-line-strong bg-surface-card text-xs font-semibold text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Expected Deal Value
            </span>
            <p className="text-xl font-bold text-ink-primary">
              {formatINR(lead.expectedValue)}
            </p>
          </div>
        </div>

        {lead.stage === 'Lost' && lead.lostReason && (
          <div className="p-3.5 rounded-xl border border-[#F5D0D1] bg-[#FDF0F0] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35">
            <p className="text-xs font-bold text-[#A8383B] dark:text-[#F2A4A6]">Lost Reason</p>
            <p className="text-sm text-[#842B2D] dark:text-[#F6C2C3] mt-0.5">{lead.lostReason}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-line bg-surface-bg/60">
            <IconPhone className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Phone</p>
              <a
                href={`tel:${lead.phone}`}
                className="text-sm font-semibold text-brand-primary hover:underline mt-0.5 inline-block"
              >
                {lead.phone}
              </a>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-line bg-surface-bg/60">
            <IconMail className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Email</p>
              {lead.email ? (
                <a
                  href={`mailto:${lead.email}`}
                  className="text-sm font-semibold text-brand-primary hover:underline mt-0.5 truncate block"
                >
                  {lead.email}
                </a>
              ) : (
                <p className="text-sm font-medium text-ink-primary mt-0.5">—</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-line bg-surface-bg/60">
            <IconBuilding className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Company</p>
              <p className="text-sm font-medium text-ink-primary mt-0.5 truncate">
                {lead.company || '—'}
              </p>
            </div>
          </div>

          <div
            className={`flex items-start gap-3 p-3.5 rounded-xl border ${
              overdue
                ? 'border-[#F2B8BA] bg-[#FDF0F0]/60 dark:border-[#D96B6E]/40 dark:bg-[#D96B6E]/10'
                : 'border-line bg-surface-bg/60'
            }`}
          >
            <IconCalendar
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                overdue ? 'text-[#D95357]' : 'text-brand-accent'
              }`}
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Next Follow-up
              </p>
              <p
                className={`text-sm font-medium mt-0.5 ${
                  overdue ? 'text-[#B83B3E] dark:text-[#F2A4A6] font-semibold' : 'text-ink-primary'
                }`}
              >
                {lead.followUpDate ? formatDisplayDate(lead.followUpDate) : 'Not scheduled'}
                {overdue ? ' (Overdue)' : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm pt-1">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Source</p>
            <p className="font-medium text-ink-primary mt-1">{lead.source}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Assigned To</p>
            <p className="font-medium text-ink-primary mt-1">{lead.assignedTo || 'Unassigned'}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Date Added</p>
            <p className="font-medium text-ink-primary mt-1">{formatDisplayDate(lead.dateAdded)}</p>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
            Requirement Details
          </p>
          <div className="p-3.5 rounded-xl border border-line bg-surface-muted/40 text-sm text-ink-secondary leading-relaxed">
            {lead.requirement || 'No requirement details added yet.'}
          </div>
        </div>
      </Card>

      {/* Notes & Activity History 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">
          <NotesSection leadId={lead.id} leadName={lead.name} />
        </div>
        <div className="lg:col-span-6">
          <ActivityTimeline activities={leadActivities} />
        </div>
      </div>

      <LostReasonModal
        open={showLostModal}
        leadName={lead.name}
        onClose={() => setShowLostModal(false)}
        onConfirm={handleConfirmLost}
      />
    </div>
  );
}
