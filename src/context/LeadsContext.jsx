import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_MOCK_LEADS } from '../data/mockLeads';
import { seedInitialFollowUpDates, toLocalISODate } from '../data/mockFollowUps';

const LeadsContext = createContext(null);

const LEADS_STORAGE_KEY = 'crm_leads_v1';

function loadInitialLeads() {
  try {
    const saved = localStorage.getItem(LEADS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors and fall back to mock data
  }
  return seedInitialFollowUpDates(INITIAL_MOCK_LEADS);
}

export function LeadsProvider({ children }) {
  const [leads, setLeads] = useState(loadInitialLeads);

  useEffect(() => {
    try {
      localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage write failures in restricted environments
    }
  }, [leads]);

  const addLead = useCallback((leadInput) => {
    const newId = `LD-${1001 + Math.floor(Math.random() * 8999)}`;
    const today = toLocalISODate();
    const created = {
      ...leadInput,
      id: newId,
      dateAdded: leadInput.dateAdded || today,
      lostReason: leadInput.stage === 'Lost' ? leadInput.lostReason || '' : '',
    };
    setLeads((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateLead = useCallback((id, updates) => {
    let updatedLead = null;
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== id) return lead;
        const nextStage = updates.stage !== undefined ? updates.stage : lead.stage;
        const nextLostReason =
          nextStage === 'Lost'
            ? updates.lostReason !== undefined
              ? updates.lostReason
              : lead.lostReason || ''
            : '';
        updatedLead = {
          ...lead,
          ...updates,
          stage: nextStage,
          lostReason: nextLostReason,
        };
        return updatedLead;
      })
    );
    return updatedLead;
  }, []);

  const rescheduleFollowUp = useCallback(
    (id, followUpDate) => updateLead(id, { followUpDate }),
    [updateLead]
  );

  const markFollowUpDone = useCallback(
    (id) => updateLead(id, { followUpDate: '' }),
    [updateLead]
  );

  const deleteLead = useCallback((id) => {
    setLeads((prev) => prev.filter((lead) => lead.id !== id));
  }, []);

  const resetLeads = useCallback(() => {
    const freshLeads = seedInitialFollowUpDates(INITIAL_MOCK_LEADS);
    setLeads(freshLeads);
  }, []);

  return (
    <LeadsContext.Provider
      value={{
        leads,
        addLead,
        updateLead,
        rescheduleFollowUp,
        markFollowUpDone,
        deleteLead,
        resetLeads,
      }}
    >
      {children}
    </LeadsContext.Provider>
  );
}

export function useLeads() {
  const ctx = useContext(LeadsContext);
  if (!ctx) {
    throw new Error('useLeads must be used within a LeadsProvider');
  }
  return ctx;
}
