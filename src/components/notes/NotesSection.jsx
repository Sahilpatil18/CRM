import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotes } from '../../context/NotesContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../services/api';
import Button from '../common/Button';
import { IconAlertCircle, IconLoader, IconPlus, IconStickyNote } from '../common/Icons';
import NoteCard from './NoteCard';

export default function NotesSection({ leadId, leadName, compact = false }) {
  const { user } = useAuth();
  const { getNotesByLeadId, addNote, fetchNotesByLeadId, loadingLeadIds } = useNotes();
  const { showToast } = useToast();

  const [noteText, setNoteText] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const textareaRef = useRef(null);

  const leadNotes = getNotesByLeadId(leadId);
  const isFetching = Boolean(leadId && loadingLeadIds?.[String(leadId)]);

  useEffect(() => {
    setNoteText('');
    setError('');
    setIsSaving(false);

    if (!leadId) return undefined;
    let active = true;
    fetchNotesByLeadId(leadId).catch((err) => {
      if (!active) return;
      if (err?.response?.status !== 401) {
        setError(getApiErrorMessage(err, 'Unable to load notes for this lead.'));
      }
    });
    return () => {
      active = false;
    };
  }, [leadId, fetchNotesByLeadId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving || !leadId) return;

    const trimmed = noteText.trim();
    if (!trimmed) {
      setError('Please write a note before adding.');
      textareaRef.current?.focus();
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const created = await addNote({
        leadId,
        description: trimmed,
        authorName: user?.name || 'Sales Executive',
      });

      if (created) {
        setNoteText('');
        showToast({
          title: 'Note added',
          message: leadName
            ? `Saved conversation note for ${leadName}.`
            : 'Customer note saved successfully.',
          type: 'success',
        });
      }
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to save note. Please try again.');
      setError(message);
      showToast({
        title: 'Could not save note',
        message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  return (
    <section
      aria-labelledby={`notes-heading-${leadId || 'default'}`}
      className={`rounded-2xl border border-line bg-surface-card shadow-card theme-transition ${
        compact ? 'p-4 sm:p-5' : 'p-6'
      }`}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center shrink-0">
            <IconStickyNote className="w-[18px] h-[18px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id={`notes-heading-${leadId || 'default'}`}
                className="text-base font-bold text-ink-primary"
              >
                Notes
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-muted text-ink-secondary">
                {leadNotes.length}
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              Log call summaries and customer takeaways. Notes are read-only once saved.
            </p>
          </div>
        </div>
      </div>

      {/* Add Note Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <label
            htmlFor={`note-input-${leadId || 'default'}`}
            className="block text-xs font-semibold text-ink-primary mb-1.5"
          >
            Add a Note
          </label>
          <textarea
            ref={textareaRef}
            id={`note-input-${leadId || 'default'}`}
            rows={compact ? 3 : 4}
            value={noteText}
            onChange={(e) => {
              setNoteText(e.target.value);
              if (error && e.target.value.trim()) {
                setError('');
              }
            }}
            onKeyDown={handleKeyDown}
            disabled={isSaving || !leadId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `note-error-${leadId || 'default'}` : undefined}
            placeholder="Write a call summary, customer feedback, or next-step note..."
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 resize-y min-h-[92px] disabled:opacity-60 ${
              error
                ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
            }`}
          />
          {error && (
            <p
              id={`note-error-${leadId || 'default'}`}
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
            >
              <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-ink-muted">
            Posting as <strong className="text-ink-secondary">{user?.name || 'User'}</strong>
          </span>

          <Button type="submit" size="sm" disabled={isSaving || !leadId}>
            {isSaving ? (
              <>
                <IconLoader className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <IconPlus className="w-4 h-4" />
                <span>Add Note</span>
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Notes List (newest first) */}
      <div className="mt-5 pt-4 border-t border-line space-y-3">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          <span>Saved Notes ({leadNotes.length})</span>
          {leadNotes.length > 0 && <span>Newest first</span>}
        </div>

        {isFetching && leadNotes.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface-muted/40 py-7 px-4 text-center text-xs text-ink-secondary">
            Loading notes...
          </div>
        ) : leadNotes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-7 px-4 text-center">
            <p className="text-sm font-semibold text-ink-primary">No notes yet</p>
            <p className="text-xs text-ink-secondary mt-1">
              Add your first note above to remember what was discussed with this customer.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {leadNotes.map((note) => (
              <NoteCard key={note.id} note={note} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
