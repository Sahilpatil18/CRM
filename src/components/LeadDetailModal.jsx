import React from 'react';
import { useNavigate } from 'react-router-dom';
import ModalDialog from './ModalDialog';
import NotesSection from './NotesSection';
import StatusBadge from './StatusBadge';
import {
  IconBuilding,
  IconCalendar,
  IconEdit,
  IconMail,
  IconPhone,
} from './Icons';

function formatCurrencyINR(amount) {
  if (amount === '' || amount === null || amount === undefined) return '—';
  const num = Number(amount);
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

function formatDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function LeadDetailModal({ lead, open, onClose, onEdit }) {
  const navigate = useNavigate();

  if (!lead) return null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={lead.name}
      subtitle={`${lead.id} • Added ${formatDate(lead.dateAdded)}`}
      titleId="lead-detail-modal-title"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-surface-muted/60 border border-line">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Current Stage
            </span>
            <div>
              <StatusBadge stage={lead.stage} />
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Expected Deal Value
            </span>
            <p className="text-lg font-bold text-ink-primary">
              {formatCurrencyINR(lead.expectedValue)}
            </p>
          </div>
        </div>

        {lead.stage === 'Lost' && lead.lostReason && (
          <div className="p-3.5 rounded-xl border border-[#F5D0D1] bg-[#FDF0F0] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35">
            <p className="text-xs font-bold text-[#A8383B] dark:text-[#F2A4A6]">
              Lost Reason
            </p>
            <p className="text-sm text-[#842B2D] dark:text-[#F6C2C3] mt-0.5">
              {lead.lostReason}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconPhone className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Phone</p>
              <p className="text-sm font-medium text-ink-primary mt-0.5">{lead.phone}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconMail className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Email</p>
              <p className="text-sm font-medium text-ink-primary mt-0.5 truncate">
                {lead.email || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconBuilding className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Company</p>
              <p className="text-sm font-medium text-ink-primary mt-0.5 truncate">
                {lead.company || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconCalendar className="w-4 h-4 text-brand-accent mt-0.5 shrink-0" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Next Follow-up
              </p>
              <p className="text-sm font-medium text-ink-primary mt-0.5">
                {formatDate(lead.followUpDate)}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Source</p>
            <p className="font-medium text-ink-primary mt-1">{lead.source}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Assigned To</p>
            <p className="font-medium text-ink-primary mt-1">{lead.assignedTo || 'Unassigned'}</p>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
            Requirement Notes
          </p>
          <div className="p-3.5 rounded-xl border border-line bg-surface-muted/40 text-sm text-ink-secondary leading-relaxed">
            {lead.requirement || 'No requirement details added yet.'}
          </div>
        </div>

        {/* Customer Conversation Notes */}
        <NotesSection leadId={lead.id} leadName={lead.name} compact />

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-line">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate(`/leads/${lead.id}`);
            }}
            className="btn-press px-3.5 py-2 rounded-xl border border-line bg-surface-bg hover:bg-surface-hover text-xs font-semibold text-brand-primary"
          >
            Open Full Lead Page
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="btn-press px-4 py-2 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-sm font-semibold text-ink-secondary"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(lead);
              }}
              className="btn-press inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft"
            >
              <IconEdit className="w-4 h-4" />
              <span>Edit Lead</span>
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
