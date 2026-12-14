import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useActivity } from './ActivityContext';
import { useAuth } from './AuthContext';
import { notesApi } from '../services/api';

const NotesContext = createContext(null);

function normalizeUtcTimestamp(value) {
  if (!value) return new Date().toISOString();
  const str = String(value);
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) return str;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) return `${str}Z`;
  return str;
}

function mapBackendNote(apiNote) {
  return {
    id: apiNote.id,
    leadId: apiNote.lead_id,
    userId: apiNote.user_id,
    description: apiNote.content ?? '',
    authorName: apiNote.author_name ?? 'Sales Executive',
    createdAt: normalizeUtcTimestamp(apiNote.created_at),
  };
}

function sortNewestFirst(list) {
  return [...list].sort((a, b) => {
    const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

export function NotesProvider({ children }) {
  const [notes, setNotes] = useState([]);
  const [loadingLeadIds, setLoadingLeadIds] = useState({});
  const { recordActivity } = useActivity();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setNotes([]);
      setLoadingLeadIds({});
    }
  }, [isAuthenticated]);

  const fetchNotesByLeadId = useCallback(
    async (leadId) => {
      const normalizedId = String(leadId || '').trim();
      if (!isAuthenticated || !normalizedId) return [];

      setLoadingLeadIds((prev) => ({ ...prev, [normalizedId]: true }));
      try {
        const response = await notesApi.listByLead(normalizedId);
        const mapped = sortNewestFirst((response.data || []).map(mapBackendNote));
        setNotes((prev) => {
          const remaining = prev.filter((note) => String(note.leadId) !== normalizedId);
          return sortNewestFirst([...mapped, ...remaining]);
        });
        return mapped;
      } finally {
        setLoadingLeadIds((prev) => ({ ...prev, [normalizedId]: false }));
      }
    },
    [isAuthenticated]
  );

  const addNote = useCallback(
    async ({ leadId, description, authorName }) => {
      const trimmed = String(description || '').trim();
      const normalizedId = String(leadId || '').trim();
      if (!trimmed || !normalizedId) {
        throw new Error('A valid lead and non-empty note content are required.');
      }

      const response = await notesApi.create(normalizedId, trimmed);
      const savedNote = mapBackendNote(response.data);

      // Re-fetch notes from GET /api/v1/leads/{lead_id}/notes so latest server state appears on top
      await fetchNotesByLeadId(normalizedId);

      const resolvedAuthor = savedNote.authorName || authorName || 'Sales Executive';
      recordActivity({
        leadId: normalizedId,
        action: 'Note Added',
        description: `${resolvedAuthor} added a note.`,
        user: resolvedAuthor,
      });

      window.dispatchEvent(
        new CustomEvent('crm:lead-activity', { detail: { leadId: normalizedId } })
      );

      return savedNote;
    },
    [fetchNotesByLeadId, recordActivity]
  );

  const getNotesByLeadId = useCallback(
    (leadId) => {
      if (!leadId) return [];
      return sortNewestFirst(notes.filter((note) => String(note.leadId) === String(leadId)));
    },
    [notes]
  );

  return (
    <NotesContext.Provider
      value={{
        notes,
        loadingLeadIds,
        addNote,
        getNotesByLeadId,
        fetchNotesByLeadId,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) {
    throw new Error('useNotes must be used within a NotesProvider');
  }
  return ctx;
}
