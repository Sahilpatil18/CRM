import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { followUpsApi } from '../services/api';

const EMPTY_COUNTS = {
  overdue_count: 0,
  today_count: 0,
  upcoming_count: 0,
  total_count: 0,
};

const FollowUpsContext = createContext(null);

export function FollowUpsProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [loadingCounts, setLoadingCounts] = useState(false);

  const refreshCounts = useCallback(async () => {
    if (!isAuthenticated) {
      setCounts(EMPTY_COUNTS);
      return EMPTY_COUNTS;
    }
    setLoadingCounts(true);
    try {
      const response = await followUpsApi.getCounts();
      const next = {
        overdue_count: Number(response.data?.overdue_count) || 0,
        today_count: Number(response.data?.today_count) || 0,
        upcoming_count: Number(response.data?.upcoming_count) || 0,
        total_count: Number(response.data?.total_count) || 0,
      };
      setCounts(next);
      return next;
    } catch {
      return EMPTY_COUNTS;
    } finally {
      setLoadingCounts(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setCounts(EMPTY_COUNTS);
      return;
    }
    refreshCounts();
  }, [isAuthenticated, user?.id, refreshCounts]);

  return (
    <FollowUpsContext.Provider
      value={{
        counts,
        loadingCounts,
        refreshCounts,
      }}
    >
      {children}
    </FollowUpsContext.Provider>
  );
}

export function useFollowUps() {
  const ctx = useContext(FollowUpsContext);
  if (!ctx) {
    throw new Error('useFollowUps must be used within a FollowUpsProvider');
  }
  return ctx;
}
