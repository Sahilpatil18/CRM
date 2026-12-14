import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import LostReasonModal from '../components/common/LostReasonModal';
import PageHeader from '../components/common/PageHeader';
import SearchBar from '../components/common/SearchBar';
import { IconPlus } from '../components/common/Icons';
import PipelineColumn from '../components/pipeline/PipelineColumn';
import { useAuth } from '../context/AuthContext';
import { useFollowUps } from '../context/FollowUpsContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import { LEAD_STAGES } from '../data/mockLeads';
import { getApiErrorMessage } from '../services/api';

export default function Pipeline() {
  const { user, isAdmin } = useAuth();
  const { leads, updateLead } = useLeads();
  const { refreshCounts } = useFollowUps();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('All');
  const [draggingLeadId, setDraggingLeadId] = useState(null);
  const [pendingLostMove, setPendingLostMove] = useState(null);

  const roleScopedLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) =>
      lead.assignedToId
        ? String(lead.assignedToId) === String(user?.id)
        : lead.assignedTo === user?.name
    );
  }, [leads, isAdmin, user?.id, user?.name]);

  const assigneeOptions = useMemo(() => {
    const map = new Map();
    roleScopedLeads.forEach((lead) => {
      if (lead.assignedTo && lead.assignedTo !== 'Unassigned') {
        const key = String(lead.assignedToId || lead.assignedTo);
        if (!map.has(key)) {
          map.set(key, { value: key, label: lead.assignedTo });
        }
      }
    });
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [roleScopedLeads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleScopedLeads.filter((lead) => {
      if (
        isAdmin &&
        assignedFilter !== 'All' &&
        String(lead.assignedToId || lead.assignedTo) !== assignedFilter
      ) {
        return false;
      }
      if (q) {
        const hay = [lead.name, lead.phone, lead.email, lead.company]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roleScopedLeads, isAdmin, assignedFilter, searchQuery]);

  const leadsByStage = useMemo(() => {
    const grouped = Object.fromEntries(LEAD_STAGES.map((stage) => [stage, []]));
    for (const lead of filteredLeads) {
      if (grouped[lead.stage]) {
        grouped[lead.stage].push(lead);
      }
    }
    return grouped;
  }, [filteredLeads]);

  const handleDragStart = (e, lead) => {
    e.dataTransfer.setData('text/plain', lead.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingLeadId(lead.id);
  };

  const handleDragEnd = () => {
    setDraggingLeadId(null);
  };

  const handleDropLead = async (leadId, targetStage) => {
    setDraggingLeadId(null);
    const draggedLead = roleScopedLeads.find((l) => l.id === leadId);
    if (!draggedLead || draggedLead.stage === targetStage) return;

    if (targetStage === 'Lost') {
      setPendingLostMove({ lead: draggedLead, targetStage });
      return;
    }

    try {
      await updateLead(draggedLead.id, { stage: targetStage, lostReason: '' });
      void refreshCounts();
      showToast({
        title: 'Stage updated',
        message: `${draggedLead.name} moved to ${targetStage}.`,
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
    if (!pendingLostMove) return;
    const { lead } = pendingLostMove;
    try {
      await updateLead(lead.id, { stage: 'Lost', lostReason: reason });
      setPendingLostMove(null);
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
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Sales Pipeline"
        subtitle="Drag lead cards across stages to update progress. Click any card to view full details."
        actions={
          <Button onClick={() => navigate('/leads/new')}>
            <IconPlus className="w-4 h-4" />
            <span>Add New Lead</span>
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="rounded-2xl border border-line bg-surface-card p-4 shadow-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 theme-transition">
        <SearchBar
          id="pipeline-search"
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search leads by name, company, phone..."
          className="flex-1 max-w-md"
        />

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <select
              aria-label="Filter pipeline by assigned sales rep"
              value={assignedFilter}
              onChange={(e) => setAssignedFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
            >
              <option value="All">All Sales Reps</option>
              {assigneeOptions.map((rep) => (
                <option key={rep.value} value={rep.value}>
                  {rep.label}
                </option>
              ))}
            </select>
          )}

          <span className="text-xs font-semibold text-ink-secondary px-2">
            {filteredLeads.length} {filteredLeads.length === 1 ? 'lead' : 'leads'} shown
          </span>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4 items-start">
        {LEAD_STAGES.map((stage) => (
          <PipelineColumn
            key={stage}
            stage={stage}
            leads={leadsByStage[stage] || []}
            draggingLeadId={draggingLeadId}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDropLead={handleDropLead}
            onOpenLead={(leadId) => navigate(`/leads/${leadId}`)}
          />
        ))}
      </div>

      <LostReasonModal
        open={Boolean(pendingLostMove)}
        leadName={pendingLostMove?.lead?.name}
        onClose={() => setPendingLostMove(null)}
        onConfirm={handleConfirmLost}
      />
    </div>
  );
}
