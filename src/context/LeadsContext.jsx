import React, { createContext, useCallback, useContext, useState } from 'react';
import { INITIAL_MOCK_LEADS } from '../data/mockLeads';

const LeadsContext = createContext(null);

export function LeadsProvider({ children }) {
  const [leads, setLeads] = useState(INITIAL_MOCK_LEADS);

  const addLead = useCallback((leadInput) => {
    const newId = `LD-${1001 + Math.floor(Math.random() * 8999)}`;
    const today = new Date().toISOString().slice(0, 10);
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
        updatedLead = {
          ...lead,
          ...updates,
          lostReason: updates.stage === 'Lost' ? updates.lostReason || '' : '',
        };
        return updatedLead;
      })
    );
    return updatedLead;
  }, []);

  const deleteLead = useCallback((id) => {
    setLeads((prev) => prev.filter((lead) => lead.id !== id));
  }, []);

  const resetLeads = useCallback(() => {
    setLeads(INITIAL_MOCK_LEADS);
  }, []);

  return (
    <LeadsContext.Provider
      value={{
        leads,
        addLead,
        updateLead,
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
