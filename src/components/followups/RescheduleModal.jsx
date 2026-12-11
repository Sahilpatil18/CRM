import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { IconAlertCircle, IconCheckCircle } from '../common/Icons';
import { addDaysToLocalISODate, formatFollowUpDate, toLocalISODate } from '../../data/mockFollowUps';

export default function RescheduleModal({ lead, open, onClose, onConfirm }) {
  const [selectedDate, setSelectedDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && lead) {
      setSelectedDate(lead.followUpDate || toLocalISODate());
      setError('');
    }
  }, [open, lead]);

  if (!lead) return null;

  const quickOptions = [
    { label: 'Today', date: toLocalISODate() },
    { label: 'Tomorrow', date: addDaysToLocalISODate(1) },
    { label: '+3 Days', date: addDaysToLocalISODate(3) },
    { label: '+7 Days', date: addDaysToLocalISODate(7) },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedDate) {
      setError('Please select a new follow-up date.');
      return;
    }
    onConfirm(lead, selectedDate);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reschedule Follow-up"
      subtitle={`${lead.name}${lead.company ? ` • ${lead.company}` : ''}`}
      titleId="reschedule-followup-modal-title"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-xl border border-line bg-surface-muted/50 flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-secondary font-medium">Current Follow-up Date</span>
          <span className="font-bold text-ink-primary">
            {formatFollowUpDate(lead.followUpDate)}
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
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              if (error) setError('');
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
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
                  onClick={() => {
                    setSelectedDate(opt.date);
                    setError('');
                  }}
                  className={`btn-press px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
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
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm">
            <IconCheckCircle className="w-4 h-4" />
            <span>Save Date</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
