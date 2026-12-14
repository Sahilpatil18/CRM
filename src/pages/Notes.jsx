import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Badge from '../components/common/Badge';
import PageHeader from '../components/common/PageHeader';
import SearchBar from '../components/common/SearchBar';
import NoteCard from '../components/notes/NoteCard';
import NotesSection from '../components/notes/NotesSection';
import { IconEye, IconStickyNote } from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../context/NotesContext';
import { getApiErrorMessage, leadsApi } from '../services/api';

export default function Notes() {
  const { user, isAdmin } = useAuth();
  const { notes } = useNotes();
  const navigate = useNavigate();

  const [visibleLeads, setVisibleLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [leadsError, setLeadsError] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingLeads(true);
    setLeadsError('');
    leadsApi
      .list({ page: 1, limit: 100 })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res.data?.items) ? res.data.items : [];
        setVisibleLeads(items);
        setSelectedLeadId((prev) => {
          if (prev && items.some((l) => String(l.id) === String(prev))) {
            return String(prev);
          }
          return items[0] ? String(items[0].id) : '';
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status !== 401) {
          setLeadsError(getApiErrorMessage(err, 'Unable to load leads for notes.'));
        }
      })
      .finally(() => {
        if (active) setLoadingLeads(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const leadsMap = useMemo(() => {
    const map = new Map();
    visibleLeads.forEach((lead) => map.set(String(lead.id), lead));
    return map;
  }, [visibleLeads]);

  const selectedLead = leadsMap.get(String(selectedLeadId)) || null;

  const recentVisibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const lead = leadsMap.get(String(note.leadId));
      if (!lead) return false;
      if (!q) return true;
      const haystack = [note.description, note.authorName, lead.name, lead.company]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [notes, leadsMap, searchQuery]);

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Notes"
        subtitle="Capture and review customer conversation history across your leads."
        actions={
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-secondary shadow-sm">
            <IconStickyNote className="w-4 h-4 text-brand-primary" />
            <span>{recentVisibleNotes.length} total notes</span>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-line bg-surface-card p-5 shadow-card theme-transition">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="notes-lead-selector"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
                >
                  Select Lead
                </label>
                <select
                  id="notes-lead-selector"
                  value={selectedLeadId}
                  disabled={loadingLeads}
                  onChange={(e) => setSelectedLeadId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm font-medium text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none disabled:opacity-60"
                >
                  {loadingLeads ? (
                    <option value="">Loading leads...</option>
                  ) : visibleLeads.length === 0 ? (
                    <option value="">No leads available</option>
                  ) : (
                    visibleLeads.map((lead) => (
                      <option key={lead.id} value={String(lead.id)}>
                        {lead.name} {lead.company ? `— ${lead.company}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {selectedLead && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <Badge stage={selectedLead.stage} />
                  <button
                    type="button"
                    onClick={() => navigate('/leads')}
                    className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-surface-bg hover:bg-surface-hover text-xs font-semibold text-ink-primary"
                  >
                    <IconEye className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Leads List</span>
                  </button>
                </div>
              )}
            </div>

            {leadsError && (
              <p role="alert" className="mt-2.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                {leadsError}
              </p>
            )}
          </div>

          {selectedLead ? (
            <NotesSection leadId={selectedLead.id} leadName={selectedLead.name} />
          ) : (
            <div className="rounded-2xl border border-line bg-surface-card p-8 text-center shadow-card">
              <p className="text-sm font-semibold text-ink-primary">
                {loadingLeads ? 'Loading leads...' : 'No lead selected'}
              </p>
              <p className="text-xs text-ink-secondary mt-1">
                {loadingLeads
                  ? 'Fetching your leads from the database.'
                  : 'Add a lead first to begin recording customer conversation notes.'}
              </p>
            </div>
          )}
        </div>

        <section className="lg:col-span-5 rounded-2xl border border-line bg-surface-card p-5 sm:p-6 shadow-card space-y-4 theme-transition">
          <div>
            <h2 className="text-base font-bold text-ink-primary">Recent Notes Activity</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Latest updates logged across {isAdmin ? 'all pipeline leads' : 'your assigned leads'}.
            </p>
          </div>

          <SearchBar
            id="notes-feed-search"
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search notes, authors, or leads..."
          />

          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {recentVisibleNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-8 px-4 text-center">
                <p className="text-sm font-semibold text-ink-primary">No matching notes</p>
                <p className="text-xs text-ink-secondary mt-1">
                  Try another search term or add a new customer note.
                </p>
              </div>
            ) : (
              recentVisibleNotes.map((note) => {
                const lead = leadsMap.get(String(note.leadId));
                return (
                  <NoteCard
                    key={note.id}
                    note={note}
                    leadBadge={lead ? { name: lead.name, company: lead.company } : null}
                    onClickLead={lead ? () => setSelectedLeadId(String(lead.id)) : null}
                  />
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
