import axios from 'axios';

export const AUTH_STORAGE_KEY = 'crm_auth_session';

/**
 * Shared Axios instance configured for FastAPI Login & Roles integration.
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

export function getApiErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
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
  remove: (leadId) => apiClient.delete(`/leads/${encodeURIComponent(leadId)}`),

  // Existing lead-detail, pipeline, and export integration.
  getBoard: (params) => apiClient.get('/leads/board', { params }),
  getById: (id) => apiClient.get(`/leads/${encodeURIComponent(id)}`),
  update: (id, payload) =>
    apiClient.put(`/leads/${encodeURIComponent(id)}`, payload),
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
};

export const notesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${encodeURIComponent(leadId)}/notes`),
  create: (leadId, content) =>
    apiClient.post(`/leads/${encodeURIComponent(leadId)}/notes`, { content }),
};

export const followUpsApi = {
  list: (tab = 'today') =>
    apiClient.get('/follow-ups', { params: { tab } }),
  getCounts: () => apiClient.get('/follow-ups/counts'),
  reschedule: (leadId, followUpAt) =>
    apiClient.patch(`/leads/${encodeURIComponent(leadId)}/follow-up`, {
      follow_up_at: followUpAt,
    }),
  markDone: (leadId) =>
    apiClient.patch(`/leads/${encodeURIComponent(leadId)}/follow-up/done`),
};

export const dashboardApi = {
  summary: () => apiClient.get('/dashboard/summary'),
};

/**
 * Compatibility mapper for the existing lead detail and pipeline UI.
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
    followUpDate:
      apiLead.follow_up_date || apiLead.follow_up_at || '',
    assignedToId: apiLead.assigned_to || '',
    assignedTo: apiLead.assigned_to_name || 'Unassigned',
    createdBy: apiLead.created_by || '',
    createdByName: apiLead.created_by_name || '',
    requirement: apiLead.requirement || '',
    dateAdded:
      apiLead.date_added ||
      (apiLead.created_at
        ? String(apiLead.created_at).slice(0, 10)
        : ''),
    createdAt: apiLead.created_at,
    updatedAt: apiLead.updated_at,
  };
}

/**
 * Compatibility mapper for the existing activity timeline.
 */
export function mapActivityFromApi(apiActivity) {
  if (!apiActivity) return null;

  const createdAt = apiActivity.created_at;
  const normalizedCreatedAt =
    typeof createdAt === 'string' &&
    !/(?:Z|[+-]\d{2}:\d{2})$/i.test(createdAt)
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

export const activitiesApi = {
  listByLead: (leadId) =>
    apiClient.get(`/leads/${encodeURIComponent(leadId)}/activities`),
  create: (leadId, payload) =>
    apiClient.post(
      `/leads/${encodeURIComponent(leadId)}/activities`,
      payload
    ),
};

export default apiClient;