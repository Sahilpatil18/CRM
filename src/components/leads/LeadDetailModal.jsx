import React from 'react';
import { useNavigate } from 'react-router-dom';
import Badge from '../common/Badge';
import Button from '../common/Button';
import Modal from '../common/Modal';
import NotesSection from '../notes/NotesSection';
import {
  IconBuilding,
  IconCalendar,
  IconEdit,
  IconMail,
  IconPhone,
} from '../common/Icons';
import { formatDisplayDate, formatINR } from '../../utils/formatters';

export default function LeadDetailModal({ lead, open, onClose, onEdit }) {
  const navigate = useNavigate();

  if (!lead) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lead.name}
      subtitle={`${lead.id} • Added ${formatDisplayDate(lead.dateAdded)}`}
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
              <Badge stage={lead.stage} />
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Expected Deal Value
            </span>
            <p className="text-lg font-bold text-ink-primary">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconPhone className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Phone</p>
              <a
                href={`tel:${lead.phone}`}
                className="text-sm font-medium text-brand-primary hover:underline mt-0.5 inline-block"
              >
                {lead.phone}
              </a>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl border border-line bg-surface-bg/60">
            <IconMail className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Email</p>
              {lead.email ? (
                <a
                  href={`mailto:${lead.email}`}
                  className="text-sm font-medium text-brand-primary hover:underline mt-0.5 truncate block"
                >
                  {lead.email}
                </a>
              ) : (
                <p className="text-sm font-medium text-ink-primary mt-0.5">—</p>
              )}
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
                {formatDisplayDate(lead.followUpDate)}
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

        <NotesSection leadId={lead.id} leadName={lead.name} compact />

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-line">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onClose();
              navigate(`/leads/${lead.id}`);
            }}
          >
            Open Full Lead Page
          </Button>

          <div className="flex items-center gap-2.5 ml-auto">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onClose();
                onEdit(lead);
              }}
            >
              <IconEdit className="w-4 h-4" />
              <span>Edit Lead</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
