import axios from 'axios';

/**
 * Shared Axios client configured for FastAPI REST API integration.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1',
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
 * Extract a clear, user-friendly message from an Axios/FastAPI error response.
 */
export function getApiErrorMessage(error, fallback = 'Unable to connect to the server.') {
  if (!error) return fallback;
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;

  if (status === 401) {
    return 'Authentication required (401). Please provide a valid backend JWT token in your session.';
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail[0]?.msg || fallback;
  }
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

/**
 * Map a backend LeadResponse JSON object into the UI field shape expected by components.
 */
export function mapLeadFromApi(apiLead) {
  if (!apiLead) return null;
  return {
    id: apiLead.id,
    name: apiLead.name,
    phone: apiLead.phone,
    email: apiLead.email || '',
    company: apiLead.company || '',
    source: apiLead.source,
    stage: apiLead.stage,
    lostReason: apiLead.lost_reason || '',
    expectedValue: Number(apiLead.expected_value) || 0,
    followUpDate: apiLead.follow_up_date || '',
    assignedToId: apiLead.assigned_to || '',
    assignedTo: apiLead.assigned_to_name || 'Unassigned',
    createdBy: apiLead.created_by || '',
    createdByName: apiLead.created_by_name || '',
    requirement: apiLead.requirement || '',
    dateAdded: apiLead.date_added || (apiLead.created_at ? String(apiLead.created_at).slice(0, 10) : ''),
    createdAt: apiLead.created_at,
    updatedAt: apiLead.updated_at,
  };
}

/**
 * Map a backend ActivityResponse JSON object into the UI field shape expected by ActivityTimeline.
 */
export function mapActivityFromApi(apiActivity) {
  if (!apiActivity) return null;
  const createdAt = apiActivity.created_at;
  const normalizedCreatedAt =
    typeof createdAt === 'string' && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(createdAt)
      ? `${createdAt}Z`
      : createdAt;

  return {
    id: apiActivity.id,
    leadId: apiActivity.lead_id,
    action: apiActivity.activity_type,
    description: apiActivity.description,
    oldValue: apiActivity.old_value ?? null,
    newValue: apiActivity.new_value ?? null,
    user: apiActivity.created_by_name || 'System',
    createdBy: apiActivity.created_by || null,
    createdAt: normalizedCreatedAt,
  };
}

/**
 * Placeholder auth & notes service modules preserved for Sharayu's features.
 */
export const authApi = {
  login: (credentials) => apiClient.post('/auth/login', credentials),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get('/auth/me'),
};

export const leadsApi = {
  list: (params) => apiClient.get('/leads', { params }),
  getBoard: (params) => apiClient.get('/leads/board', { params }),
  getById: (id) => apiClient.get(`/leads/${encodeURIComponent(id)}`),
  create: (payload) => apiClient.post('/leads', payload),
  update: (id, payload) => apiClient.put(`/leads/${encodeURIComponent(id)}`, payload),
  updateStage: (id, stage, lostReason = '') =>
    apiClient.patch(`/leads/${encodeURIComponent(id)}/stage`, {
      stage,
      lost_reason: stage === 'Lost' ? lostReason : null,
    }),
  exportCsv: (params) =>
    apiClient.get('/leads/export', {
      params,
      responseType: 'blob',
    }),
  remove: (id) => apiClient.delete(`/leads/${encodeURIComponent(id)}`),
};

export const notesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${encodeURIComponent(leadId)}/notes`),
  create: (leadId, description) =>
    apiClient.post(`/leads/${encodeURIComponent(leadId)}/notes`, { description }),
};

export const activitiesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${encodeURIComponent(leadId)}/activities`),
  create: (leadId, payload) =>
    apiClient.post(`/leads/${encodeURIComponent(leadId)}/activities`, payload),
};

export const dashboardApi = {
  getSummary: () => apiClient.get('/dashboard/summary'),
};

export default apiClient;
