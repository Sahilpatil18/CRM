import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import { IconAlertCircle } from './Icons';
import { LOST_REASONS } from '../../data/mockLeads';

/**
 * Reusable modal shared by LeadDetails and Pipeline whenever a lead is moved to "Lost".
 */
export default function LostReasonModal({
  open,
  leadName,
  onClose,
  onConfirm,
  isSaving = false,
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = reason.trim();
    if (!cleaned) {
      setError('Please enter or select why this lead was lost.');
      return;
    }
    onConfirm(cleaned);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mark Lead as Lost"
      subtitle={leadName ? `Specify the lost reason for ${leadName}` : 'Specify a lost reason'}
      titleId="lost-reason-modal-title"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Common Reasons
          </p>
          <div className="flex flex-wrap gap-1.5">
            {LOST_REASONS.map((preset) => {
              const selected = reason === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setReason(preset);
                    setError('');
                  }}
                  className={`btn-press px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    selected
                      ? 'border-[#D95357] bg-[#FDF0F0] text-[#A8383B] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6]'
                      : 'border-line bg-surface-bg/70 text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="lost-reason-input"
            className="block text-xs font-semibold text-ink-primary mb-1.5"
          >
            Lost Reason <span className="text-[#C94A4A]" aria-hidden="true">*</span>
          </label>
          <textarea
            id="lost-reason-input"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Budget constraints, chose competitor, project postponed..."
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
              error
                ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
            }`}
          />
          {error && (
            <p
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
            >
              <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Confirm Lost'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
