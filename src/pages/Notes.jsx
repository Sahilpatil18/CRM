import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NoteCard from '../components/NoteCard';
import NotesSection from '../components/NotesSection';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import { IconEye, IconStickyNote } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useNotes } from '../context/NotesContext';

export default function Notes() {
  const { user, isAdmin } = useAuth();
  const { leads } = useLeads();
  const { notes } = useNotes();
  const navigate = useNavigate();

  const visibleLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) => lead.assignedTo === user?.name);
  }, [leads, isAdmin, user?.name]);

  const leadsMap = useMemo(() => {
    const map = new Map();
    visibleLeads.forEach((lead) => map.set(lead.id, lead));
    return map;
  }, [visibleLeads]);

  const [selectedLeadId, setSelectedLeadId] = useState(() => visibleLeads[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (visibleLeads.length === 0) {
      setSelectedLeadId('');
      return;
    }
    if (!leadsMap.has(selectedLeadId)) {
      setSelectedLeadId(visibleLeads[0].id);
    }
  }, [visibleLeads, leadsMap, selectedLeadId]);

  const selectedLead = leadsMap.get(selectedLeadId) || null;

  const recentVisibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const lead = leadsMap.get(note.leadId);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
            Notes
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Capture and review customer conversation history across your leads.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-secondary shadow-sm self-start sm:self-auto">
          <IconStickyNote className="w-4 h-4 text-brand-primary" />
          <span>{recentVisibleNotes.length} total notes</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Select lead & add/view lead notes */}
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
                  onChange={(e) => setSelectedLeadId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm font-medium text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
                >
                  {visibleLeads.length === 0 ? (
                    <option value="">No leads available</option>
                  ) : (
                    visibleLeads.map((lead) => (
                      <option key={lead.id} value={lead.id}>
                        {lead.name} {lead.company ? `— ${lead.company}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {selectedLead && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge stage={selectedLead.stage} />
                  <button
                    type="button"
                    onClick={() => navigate(`/leads/${selectedLead.id}`)}
                    className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-surface-bg hover:bg-surface-hover text-xs font-semibold text-ink-primary"
                  >
                    <IconEye className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Lead Details</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {selectedLead ? (
            <NotesSection leadId={selectedLead.id} leadName={selectedLead.name} />
          ) : (
            <div className="rounded-2xl border border-line bg-surface-card p-8 text-center shadow-card">
              <p className="text-sm font-semibold text-ink-primary">No lead selected</p>
              <p className="text-xs text-ink-secondary mt-1">
                Add a lead first to begin recording customer conversation notes.
              </p>
            </div>
          )}
        </div>

        {/* Right: Recent Notes Feed across leads */}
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
                const lead = leadsMap.get(note.leadId);
                return (
                  <NoteCard
                    key={note.id}
                    note={note}
                    leadBadge={lead ? { name: lead.name, company: lead.company } : null}
                    onClickLead={lead ? () => navigate(`/leads/${lead.id}`) : null}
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
