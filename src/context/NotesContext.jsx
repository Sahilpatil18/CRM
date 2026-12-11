import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_MOCK_NOTES } from '../data/mockNotes';
import { useActivity } from './ActivityContext';

const NotesContext = createContext(null);
const NOTES_STORAGE_KEY = 'crm_notes_v1';

function normalizeNote(note) {
  return {
    id: note.id || `NOTE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    leadId: note.leadId,
    description: note.description ?? note.text ?? '',
    authorName: note.authorName ?? note.author ?? 'Sales Executive',
    createdAt: note.createdAt ?? note.date ?? new Date().toISOString(),
  };
}

function sortNewestFirst(list) {
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function loadInitialNotes() {
  try {
    const saved = localStorage.getItem(NOTES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return sortNewestFirst(parsed.map(normalizeNote));
      }
    }
  } catch {
    // Ignore storage read errors and fall back to initial mock notes
  }
  return sortNewestFirst(INITIAL_MOCK_NOTES.map(normalizeNote));
}

export function NotesProvider({ children }) {
  const [notes, setNotes] = useState(loadInitialNotes);
  const { recordActivity } = useActivity();

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage write failures
    }
  }, [notes]);

  const addNote = useCallback(
    ({ leadId, description, authorName }) => {
      const trimmed = String(description || '').trim();
      if (!trimmed || !leadId) return null;

      const resolvedAuthor = authorName || 'Sales Executive';
      const newNote = {
        id: `NOTE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        leadId,
        description: trimmed,
        authorName: resolvedAuthor,
        createdAt: new Date().toISOString(),
      };

      setNotes((prev) => sortNewestFirst([newNote, ...prev]));

      recordActivity({
        leadId,
        action: 'Note Added',
        description: `${resolvedAuthor} added a note.`,
        user: resolvedAuthor,
      });

      return newNote;
    },
    [recordActivity]
  );

  const getNotesByLeadId = useCallback(
    (leadId) => {
      if (!leadId) return [];
      return sortNewestFirst(notes.filter((note) => note.leadId === leadId));
    },
    [notes]
  );

  return (
    <NotesContext.Provider
      value={{
        notes,
        addNote,
        getNotesByLeadId,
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
