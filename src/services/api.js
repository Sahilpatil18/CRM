import axios from 'axios';

/**
 * Shared Axios client configured for future backend REST API integration.
 * In Version 1 frontend-only mode, all UI views operate on local React state & mock data
 * without firing live network requests.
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
    const rawSession = localStorage.getItem('crm_mock_session');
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

/**
 * Placeholder API service modules ready for future backend integration.
 */
export const authApi = {
  login: (credentials) => apiClient.post('/auth/login', credentials),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get('/auth/me'),
};

export const leadsApi = {
  list: (params) => apiClient.get('/leads', { params }),
  getById: (id) => apiClient.get(`/leads/${id}`),
  create: (payload) => apiClient.post('/leads', payload),
  update: (id, payload) => apiClient.put(`/leads/${id}`, payload),
  updateStage: (id, stage, lostReason = '') =>
    apiClient.patch(`/leads/${id}/stage`, { stage, lostReason }),
  remove: (id) => apiClient.delete(`/leads/${id}`),
};

export const notesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${leadId}/notes`),
  create: (leadId, description) => apiClient.post(`/leads/${leadId}/notes`, { description }),
};

export const activitiesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${leadId}/activities`),
};

export const dashboardApi = {
  getSummary: () => apiClient.get('/dashboard/summary'),
};

export default apiClient;
