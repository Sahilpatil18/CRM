import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_MOCK_LEADS, normalizeStage } from '../data/mockLeads';
import { seedInitialFollowUpDates, toLocalISODate } from '../data/mockFollowUps';
import { useActivity } from './ActivityContext';
import { useAuth } from './AuthContext';
import { formatDisplayDate, formatINR } from '../utils/formatters';

const LeadsContext = createContext(null);
const LEADS_STORAGE_KEY = 'crm_leads_v1';

const FRIENDLY_FIELD_LABELS = {
  name: 'Name',
  phone: 'Phone',
  email: 'Email',
  company: 'Company',
  source: 'Lead Source',
  expectedValue: 'Expected Value',
  followUpDate: 'Follow-up Date',
  assignedTo: 'Assigned To',
  requirement: 'Requirement',
  lostReason: 'Lost Reason',
};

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

  const actorName = user?.name || 'Admin';

  const addLead = useCallback(
    (leadInput) => {
      const newId = `LD-${1001 + Math.floor(Math.random() * 8999)}`;
      const today = toLocalISODate();
      const stage = normalizeStage(leadInput.stage || 'New');
      const created = {
        ...leadInput,
        id: newId,
        stage,
        dateAdded: leadInput.dateAdded || today,
        createdAtTimestamp: Date.now(),
        lostReason: stage === 'Lost' ? leadInput.lostReason || '' : '',
      };

      setLeads((prev) => [created, ...prev]);

      recordActivity({
        leadId: created.id,
        action: 'Lead Created',
        description: `${actorName} created this lead.`,
        user: actorName,
      });

      return created;
    },
    [actorName, recordActivity]
  );

  const updateLead = useCallback(
    (id, updates) => {
      const currentLead = leads.find((l) => l.id === id);
      if (!currentLead) return null;

      const nextStage =
        updates.stage !== undefined ? normalizeStage(updates.stage) : currentLead.stage;
      const nextLostReason =
        nextStage === 'Lost'
          ? updates.lostReason !== undefined
            ? updates.lostReason
            : currentLead.lostReason || ''
          : '';

      const updatedLead = {
        ...currentLead,
        ...updates,
        stage: nextStage,
        lostReason: nextLostReason,
      };

      setLeads((prev) => prev.map((lead) => (lead.id === id ? updatedLead : lead)));

      // Record granular, friendly activity history entries
      if (updates.stage !== undefined && currentLead.stage !== nextStage) {
        const lostNote =
          nextStage === 'Lost' && nextLostReason ? ` (Reason: ${nextLostReason})` : '';
        recordActivity({
          leadId: id,
          action: 'Stage Changed',
          description: `${actorName} changed stage from ${currentLead.stage} to ${nextStage}${lostNote}.`,
          user: actorName,
        });
      }

      const changedFields = Object.keys(FRIENDLY_FIELD_LABELS).filter((field) => {
        if (updates[field] === undefined) return false;
        const oldVal = currentLead[field] ?? '';
        const newVal = updatedLead[field] ?? '';
        return String(oldVal) !== String(newVal);
      });

      if (changedFields.length === 1) {
        const field = changedFields[0];
        const label = FRIENDLY_FIELD_LABELS[field];
        const formatVal = (val) => {
          if (field === 'expectedValue') return formatINR(val);
          if (field === 'followUpDate') return val ? formatDisplayDate(val) : 'None';
          return val || 'Empty';
        };
        recordActivity({
          leadId: id,
          action: 'Lead Updated',
          description: `${actorName} updated ${label} from ${formatVal(currentLead[field])} to ${formatVal(updatedLead[field])}.`,
          user: actorName,
        });
      } else if (changedFields.length > 1) {
        const labels = changedFields.map((f) => FRIENDLY_FIELD_LABELS[f]).join(', ');
        recordActivity({
          leadId: id,
          action: 'Lead Updated',
          description: `Lead information was updated (${labels}) by ${actorName}.`,
          user: actorName,
        });
      }

      return updatedLead;
    },
    [leads, actorName, recordActivity]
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
