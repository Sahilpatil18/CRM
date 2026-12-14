import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { IconAlertCircle, IconCheckCircle } from '../common/Icons';
import { addDaysToLocalISODate, formatFollowUpDate, toLocalISODate } from '../../data/mockFollowUps';

export default function RescheduleModal({
  lead,
  open,
  saving = false,
  onClose,
  onConfirm,
}) {
  const [selectedDate, setSelectedDate] = useState('');
  const [error, setError] = useState('');

  const currentIsoDate = lead
    ? String(lead.follow_up_at || lead.followUpDate || '').slice(0, 10)
    : '';

  useEffect(() => {
    if (open && lead) {
      setSelectedDate(currentIsoDate || toLocalISODate());
      setError('');
    }
  }, [open, lead, currentIsoDate]);

  if (!lead) return null;

  const quickOptions = [
    { label: 'Today', date: toLocalISODate() },
    { label: 'Tomorrow', date: addDaysToLocalISODate(1) },
    { label: '+3 Days', date: addDaysToLocalISODate(3) },
    { label: '+7 Days', date: addDaysToLocalISODate(7) },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (saving) return;
    const trimmed = String(selectedDate || '').trim();
    if (!trimmed || !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setError('Please select a valid follow-up date.');
      return;
    }
    const parsed = new Date(`${trimmed}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      setError('Please enter a valid calendar date.');
      return;
    }
    onConfirm(lead, trimmed);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Reschedule Follow-up"
      subtitle={`${lead.name}${lead.company ? ` • ${lead.company}` : ''}`}
      titleId="reschedule-followup-modal-title"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="p-3.5 rounded-xl border border-line bg-surface-muted/50 flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-secondary font-medium">Current Follow-up Date</span>
          <span className="font-bold text-ink-primary">
            {formatFollowUpDate(currentIsoDate)}
          </span>
        </div>

        <div>
          <label
            htmlFor="reschedule-date-input"
            className="block text-xs font-semibold text-ink-primary mb-1.5"
          >
            New Follow-up Date
          </label>
          <input
            id="reschedule-date-input"
            type="date"
            required
            disabled={saving}
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              if (error) setError('');
            }}
            aria-invalid={Boolean(error)}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary focus:outline-none focus:ring-2 disabled:opacity-60 ${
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

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Quick Pick
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {quickOptions.map((opt) => {
              const isSelected = selectedDate === opt.date;
              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setSelectedDate(opt.date);
                    setError('');
                  }}
                  className={`btn-press px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all disabled:opacity-60 ${
                    isSelected
                      ? 'border-brand-primary bg-brand-secondary text-brand-primary'
                      : 'border-line bg-surface-bg/70 text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-line">
          <Button variant="secondary" size="sm" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            <IconCheckCircle className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Date'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
