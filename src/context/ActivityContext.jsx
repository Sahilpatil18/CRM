import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_MOCK_ACTIVITIES, buildDefaultLeadActivities } from '../data/mockActivities';

const ActivityContext = createContext(null);
const ACTIVITIES_STORAGE_KEY = 'crm_activities_v1';

function sortNewestFirst(list) {
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function loadInitialActivities() {
  try {
    const saved = localStorage.getItem(ACTIVITIES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return sortNewestFirst(parsed);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return sortNewestFirst(INITIAL_MOCK_ACTIVITIES);
}

export function ActivityProvider({ children }) {
  const [activities, setActivities] = useState(loadInitialActivities);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(activities));
    } catch {
      // Ignore storage write failures
    }
  }, [activities]);

  const recordActivity = useCallback(
    ({ leadId, action, description, user = 'Admin', oldValue = null, newValue = null }) => {
      if (!leadId || !description) return null;
      const entry = {
        id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        leadId,
        action: action || 'Lead Updated',
        description,
        user: user || 'Admin',
        oldValue,
        newValue,
        createdAt: new Date().toISOString(),
      };
      setActivities((prev) => [entry, ...prev]);
      return entry;
    },
    []
  );

  const getActivitiesByLeadId = useCallback(
    (leadId, leadFallback = null) => {
      if (!leadId) return [];
      const matching = activities.filter((a) => a.leadId === leadId);
      if (matching.length > 0) {
        return sortNewestFirst(matching);
      }
      return leadFallback ? sortNewestFirst(buildDefaultLeadActivities(leadFallback)) : [];
    },
    [activities]
  );

  const resetActivities = useCallback(() => {
    setActivities(sortNewestFirst(INITIAL_MOCK_ACTIVITIES));
  }, []);

  return (
    <ActivityContext.Provider
      value={{
        activities,
        recordActivity,
        getActivitiesByLeadId,
        resetActivities,
      }}
    >
      {children}
    </ActivityContext.Provider>
  );
}

export function useActivity() {
  const ctx = useContext(ActivityContext);
  if (!ctx) {
    throw new Error('useActivity must be used within an ActivityProvider');
  }
  return ctx;
}
