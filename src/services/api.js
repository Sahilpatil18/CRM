import axios from 'axios';

export const AUTH_STORAGE_KEY = 'crm_auth_session';

/**
 * Shared Axios instance configured for FastAPI Login & Roles integration.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  try {
    const rawSession = localStorage.getItem(AUTH_STORAGE_KEY);
    if (rawSession) {
      const session = JSON.parse(rawSession);
      if (session?.token) {
        config.headers.Authorization = `Bearer ${session.token}`;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isLoginRequest = requestUrl.includes('/auth/login');
    const isMeRequest = requestUrl.includes('/auth/me');

    if ((status === 401 && !isLoginRequest) || (status === 403 && isMeRequest)) {
      try {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('crm:unauthorized'));
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item?.msg || String(item)).join(', ');
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export const authApi = {
  login: (credentials) => apiClient.post('/auth/login', credentials),
  me: () => apiClient.get('/auth/me'),
};

export const leadsApi = {
  list: (params) => apiClient.get('/leads', { params }),
  create: (payload) => apiClient.post('/leads', payload),
  remove: (leadId) => apiClient.delete(`/leads/${leadId}`),
};

export const notesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${leadId}/notes`),
  create: (leadId, content) => apiClient.post(`/leads/${leadId}/notes`, { content }),
};

export const followUpsApi = {
  list: (tab = 'today') => apiClient.get('/follow-ups', { params: { tab } }),
  getCounts: () => apiClient.get('/follow-ups/counts'),
  reschedule: (leadId, followUpAt) =>
    apiClient.patch(`/leads/${leadId}/follow-up`, { follow_up_at: followUpAt }),
  markDone: (leadId) => apiClient.patch(`/leads/${leadId}/follow-up/done`),
};

export default apiClient;
