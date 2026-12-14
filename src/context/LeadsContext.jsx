import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { normalizeStage } from '../data/mockLeads';
import { useAuth } from './AuthContext';
import { followUpsApi, leadsApi, mapLeadFromApi, getApiErrorMessage } from '../services/api';

const LeadsContext = createContext(null);

function normalizeLeadRecord(lead) {
  return {
    ...lead,
    stage: normalizeStage(lead.stage),
  };
}

function toBackendUpdatePayload(updates, resolvedAssignedTo) {
  const payload = {};
  if (updates.name !== undefined) payload.name = String(updates.name).trim();
  if (updates.phone !== undefined) payload.phone = String(updates.phone).trim();
  if (updates.email !== undefined) payload.email = updates.email ? String(updates.email).trim() : null;
  if (updates.company !== undefined) payload.company = updates.company ? String(updates.company).trim() : null;
  if (updates.source !== undefined) payload.source = updates.source;
  if (updates.stage !== undefined) payload.stage = updates.stage;
  if (updates.lostReason !== undefined || updates.lost_reason !== undefined) {
    const rawReason = updates.lostReason ?? updates.lost_reason;
    payload.lost_reason = updates.stage === 'Lost' ? (rawReason ? String(rawReason).trim() : null) : null;
  }
  if (updates.expectedValue !== undefined || updates.expected_value !== undefined) {
    const rawValue = updates.expectedValue ?? updates.expected_value;
    payload.expected_value = rawValue === '' || rawValue === null ? 0 : Number(rawValue);
  }
  if (updates.followUpDate !== undefined || updates.follow_up_date !== undefined) {
    const rawDate = updates.followUpDate ?? updates.follow_up_date;
    payload.follow_up_date = rawDate ? String(rawDate).slice(0, 10) : null;
  }
  if (resolvedAssignedTo !== undefined) {
    payload.assigned_to = resolvedAssignedTo || null;
  }
  if (updates.requirement !== undefined) {
    payload.requirement = updates.requirement ? String(updates.requirement).trim() : null;
  }
  return payload;
}

export function LeadsProvider({ children }) {
  const [leads, setLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const { user, isAdmin } = useAuth();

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
    if (!user?.token) {
      setLeads([]);
      return [];
    }
    setLoadingLeads(true);
    try {
      const backendLeads = await fetchBackendLeads();
      setLeads(backendLeads);
      return backendLeads;
    } finally {
      setLoadingLeads(false);
    }
  }, [user?.token, fetchBackendLeads]);

  useEffect(() => {
    if (!user?.token) {
      setLeads([]);
      return undefined;
    }

    let cancelled = false;
    setLoadingLeads(true);

    fetchBackendLeads()
      .then((backendLeads) => {
        if (!cancelled) {
          setLeads(backendLeads);
        }
      })
      .catch((error) => {
        if (!cancelled && error?.response?.status !== 401) {
          console.error('Backend leads fetch failed:', getApiErrorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLeads(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.token, fetchBackendLeads]);

  const resolveAssignedToId = useCallback(
    (updates, currentLead = null) => {
      if (!isAdmin) {
        return currentLead?.assignedToId || (user?.id ? String(user.id) : null);
      }
      if (updates.assigned_to !== undefined) {
        return updates.assigned_to ? String(updates.assigned_to) : null;
      }
      if (updates.assignedToId !== undefined) {
        return updates.assignedToId ? String(updates.assignedToId) : null;
      }
      if (updates.assignedTo !== undefined) {
        const candidate = String(updates.assignedTo || '').trim();
        if (!candidate) return null;
        if (candidate === String(user?.id) || candidate === user?.name) {
          return String(user.id);
        }
        const byId = leads.find((l) => String(l.assignedToId) === candidate);
        if (byId) return String(byId.assignedToId);
        const byName = leads.find((l) => l.assignedTo === candidate && l.assignedToId);
        if (byName) return String(byName.assignedToId);
        return candidate;
      }
      return currentLead?.assignedToId ?? undefined;
    },
    [isAdmin, leads, user?.id, user?.name]
  );

  const addLead = useCallback(
    async (leadInput) => {
      const assignedTo = resolveAssignedToId(leadInput);
      const payload = toBackendUpdatePayload(leadInput, assignedTo);
      const response = await leadsApi.create(payload);
      const created = normalizeLeadRecord(mapLeadFromApi(response.data));
      setLeads((prev) => [created, ...prev]);
      return created;
    },
    [resolveAssignedToId]
  );

  const updateLead = useCallback(
    async (id, updates) => {
      const targetId = String(id);
      const currentLead = leads.find((l) => String(l.id) === targetId);
      const updateKeys = Object.keys(updates || {});
      const isStageOnlyUpdate =
        updateKeys.length > 0 &&
        updateKeys.every((key) => key === 'stage' || key === 'lostReason' || key === 'lost_reason') &&
        updates.stage !== undefined;

      if (isStageOnlyUpdate) {
        const previousLeads = leads;
        const optimisticReason = updates.stage === 'Lost' ? (updates.lostReason || '') : '';
        setLeads((prev) =>
          prev.map((lead) =>
            String(lead.id) === targetId
              ? { ...lead, stage: updates.stage, lostReason: optimisticReason }
              : lead
          )
        );
        try {
          const response = await leadsApi.updateStage(
            targetId,
            updates.stage,
            updates.lostReason || ''
          );
          const updatedLead = normalizeLeadRecord(mapLeadFromApi(response.data));
          setLeads((prev) =>
            prev.map((lead) => (String(lead.id) === targetId ? updatedLead : lead))
          );
          return updatedLead;
        } catch (error) {
          setLeads(previousLeads);
          throw error;
        }
      }

      const resolvedAssignedTo = resolveAssignedToId(updates, currentLead);
      const payload = toBackendUpdatePayload(updates, resolvedAssignedTo);
      const response = await leadsApi.update(targetId, payload);
      const updatedLead = normalizeLeadRecord(mapLeadFromApi(response.data));
      setLeads((prev) => {
        const exists = prev.some((lead) => String(lead.id) === targetId);
        return exists
          ? prev.map((lead) => (String(lead.id) === targetId ? updatedLead : lead))
          : [updatedLead, ...prev];
      });
      return updatedLead;
    },
    [leads, resolveAssignedToId]
  );

  const saveLead = useCallback(
    async (id, updates) => updateLead(id, updates),
    [updateLead]
  );

  const rescheduleFollowUp = useCallback(
    async (id, followUpDate) => {
      const response = await followUpsApi.reschedule(id, followUpDate);
      await refreshLeads();
      return response.data;
    },
    [refreshLeads]
  );

  const markFollowUpDone = useCallback(
    async (id) => {
      const response = await followUpsApi.markDone(id);
      await refreshLeads();
      return response.data;
    },
    [refreshLeads]
  );

  const deleteLead = useCallback(async (id) => {
    await leadsApi.remove(id);
    setLeads((prev) => prev.filter((lead) => String(lead.id) !== String(id)));
  }, []);

  const resetLeads = useCallback(async () => refreshLeads(), [refreshLeads]);

  return (
    <LeadsContext.Provider
      value={{
        leads,
        loadingLeads,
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
