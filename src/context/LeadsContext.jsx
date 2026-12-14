import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_MOCK_LEADS, normalizeStage } from '../data/mockLeads';
import { seedInitialFollowUpDates } from '../data/mockFollowUps';
import { useActivity } from './ActivityContext';
import { useAuth } from './AuthContext';
import { formatDisplayDate } from '../utils/formatters';
import { leadsApi, mapLeadFromApi, getApiErrorMessage } from '../services/api';

const LeadsContext = createContext(null);
const LEADS_STORAGE_KEY = 'crm_leads_v1';

function normalizeLeadRecord(lead) {
  return {
    ...lead,
    stage: normalizeStage(lead.stage),
  };
}

function loadInitialLeads() {
  try {
    const saved = localStorage.getItem(LEADS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeLeadRecord);
      }
    }
  } catch {
    // Ignore storage read errors and fall back to mock data
  }
  return seedInitialFollowUpDates(INITIAL_MOCK_LEADS).map(normalizeLeadRecord);
}

export function LeadsProvider({ children }) {
  const [leads, setLeads] = useState(loadInitialLeads);
  const { recordActivity } = useActivity();
  const { user } = useAuth();

  useEffect(() => {
    try {
      localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage write failures
    }
  }, [leads]);

  const fetchBackendLeads = useCallback(async () => {
    const response = await leadsApi.getBoard();
    const stages = response.data?.stages || [];

    return stages.flatMap((column) =>
      (column.leads || [])
        .map(mapLeadFromApi)
        .filter(Boolean)
        .map(normalizeLeadRecord)
    );
  }, []);

  const refreshLeads = useCallback(async () => {
    const backendLeads = await fetchBackendLeads();
    setLeads(backendLeads);
    return backendLeads;
  }, [fetchBackendLeads]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const loadBackendLeads = async () => {
      try {
        const backendLeads = await fetchBackendLeads();
        if (!cancelled) {
          setLeads(backendLeads);
          console.log('Backend leads loaded:', backendLeads.length);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Backend leads fetch failed:', getApiErrorMessage(error));
        }
      }
    };

    loadBackendLeads();

    return () => {
      cancelled = true;
    };
  }, [user, fetchBackendLeads]);

  const actorName = user?.name || 'Admin';

  const addLead = useCallback(
    async (leadInput) => {
      let assignedTo = null;
      if (leadInput.assignedTo === user?.name) {
        assignedTo = user.id;
      } else {
        const selectedAssignee = leads.find(
          (lead) =>
            lead.assignedTo === leadInput.assignedTo &&
            lead.assignedToId
        );
        if (!selectedAssignee) {
          throw new Error('Could not resolve the selected assignee to a backend user.');
        }
        assignedTo = selectedAssignee.assignedToId;
      }

      const response = await leadsApi.create({ ...leadInput, assignedTo });
      const created = normalizeLeadRecord(mapLeadFromApi(response.data));
      setLeads((prev) => [created, ...prev]);
      return created;
    },
    [leads, user]
  );

  const updateLead = useCallback(
    async (id, updates) => {
      const currentLead = leads.find((l) => l.id === id);
      if (!currentLead) {
        throw new Error('The lead could not be found in the current list.');
      }
      if (updates.stage === undefined) {
        throw new Error('A pipeline stage is required to update a lead stage.');
      }

      const response = await leadsApi.updateStage(id, updates.stage, updates.lostReason || '');
      const updatedLead = normalizeLeadRecord(mapLeadFromApi(response.data));
      setLeads((prev) => prev.map((lead) => (lead.id === id ? updatedLead : lead)));
      return updatedLead;
    },
    [leads]
  );

  const saveLead = useCallback(
    async (id, updates) => {
      const currentLead = leads.find((lead) => lead.id === id);
      if (!currentLead) {
        throw new Error('The lead could not be found in the current list.');
      }

      let assignedTo = currentLead.assignedToId || null;
      if (updates.assignedTo !== currentLead.assignedTo) {
        const selectedAssignee = leads.find(
          (lead) =>
            lead.assignedTo === updates.assignedTo &&
            lead.assignedToId
        );
        if (!selectedAssignee) {
          throw new Error('Could not resolve the selected assignee to a backend user.');
        }
        assignedTo = selectedAssignee.assignedToId;
      }

      const response = await leadsApi.update(id, { ...updates, assignedTo });
      const updatedLead = normalizeLeadRecord(mapLeadFromApi(response.data));
      setLeads((prev) =>
        prev.map((lead) => (lead.id === id ? updatedLead : lead))
      );
      return updatedLead;
    },
    [leads]
  );

  const rescheduleFollowUp = useCallback(
    (id, followUpDate) => {
      const currentLead = leads.find((l) => l.id === id);
      if (!currentLead) return null;
      const updated = { ...currentLead, followUpDate };
      setLeads((prev) => prev.map((lead) => (lead.id === id ? updated : lead)));
      recordActivity({
        leadId: id,
        action: 'Follow-up Rescheduled',
        description: `${actorName} rescheduled Follow-up Date to ${formatDisplayDate(followUpDate)}.`,
        user: actorName,
        oldValue: currentLead.followUpDate || 'None',
        newValue: followUpDate || 'None',
      });
      return updated;
    },
    [leads, actorName, recordActivity]
  );

  const markFollowUpDone = useCallback(
    (id) => {
      const currentLead = leads.find((l) => l.id === id);
      if (!currentLead) return null;
      const updated = { ...currentLead, followUpDate: '' };
      setLeads((prev) => prev.map((lead) => (lead.id === id ? updated : lead)));
      recordActivity({
        leadId: id,
        action: 'Follow-up Completed',
        description: `${actorName} marked follow-up as done.`,
        user: actorName,
        oldValue: currentLead.followUpDate || 'None',
        newValue: 'None',
      });
      return updated;
    },
    [leads, actorName, recordActivity]
  );

  const deleteLead = useCallback((id) => {
    setLeads((prev) => prev.filter((lead) => lead.id !== id));
  }, []);

  const resetLeads = useCallback(() => {
    const freshLeads = seedInitialFollowUpDates(INITIAL_MOCK_LEADS).map(normalizeLeadRecord);
    setLeads(freshLeads);
  }, []);

  return (
    <LeadsContext.Provider
      value={{
        leads,
        refreshLeads,
        addLead,
        updateLead,
        saveLead,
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
