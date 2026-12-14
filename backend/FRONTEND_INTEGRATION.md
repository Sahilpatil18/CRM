# Frontend Integration Guide (React + Axios -> FastAPI)

This guide explains how to connect your existing React frontend (`C:\Users\ok\Desktop\Lead CRM\CRM`) to this FastAPI backend **without modifying any files right now**.

All examples below match the exact files inspected in your frontend repository:
- `src/services/api.js`
- `src/context/LeadsContext.jsx`
- `src/context/ActivityContext.jsx`
- `src/utils/csvExport.js`

---

## 1. Environment Configuration (`.env` in React)

Your frontend `src/services/api.js` reads `import.meta.env.VITE_API_BASE_URL`:
```js
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  ...
});
```
In your React project's `.env`, set:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
VITE_API_TIMEOUT=10000
VITE_USE_MOCK_DATA=false
```
*(Note: your current `.env` uses `VITE_API_URL`, whereas `src/services/api.js` actually reads `VITE_API_BASE_URL`. Setting `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1` matches `api.js` directly.)*

---

## 2. Sending JWT Tokens with Axios (`src/services/api.js`)

Your existing `apiClient.interceptors.request` already reads `localStorage.getItem('crm_mock_session')` and attaches:
```js
config.headers.Authorization = `Bearer ${session.token}`;
```
Once your Auth API returns a real JWT token on login and stores it in `session.token` (e.g., inside `crm_mock_session` or your production auth key), every Axios call will automatically send the `Authorization: Bearer <token>` header that FastAPI expects.

### Recommended `api.js` Endpoint Helpers

Update `leadsApi`, `activitiesApi`, and `dashboardApi` in `src/services/api.js` to match the FastAPI routes:

```js
export const leadsApi = {
  list: (params) => apiClient.get('/leads', { params }), // Sharayu's endpoint
  getBoard: (params) => apiClient.get('/leads/board', { params }),
  getById: (id) => apiClient.get(`/leads/${id}`),
  create: (payload) => apiClient.post('/leads', payload), // Sharayu's endpoint
  update: (id, payload) => apiClient.put(`/leads/${id}`, payload),
  updateStage: (id, stage, lostReason = '') =>
    apiClient.patch(`/leads/${id}/stage`, {
      stage,
      lost_reason: stage === 'Lost' ? lostReason : null,
    }),
  exportCsv: (params) =>
    apiClient.get('/leads/export', {
      params,
      responseType: 'blob',
    }),
  remove: (id) => apiClient.delete(`/leads/${id}`), // Sharayu's endpoint
};

export const activitiesApi = {
  listByLead: (leadId) => apiClient.get(`/leads/${leadId}/activities`),
  create: (leadId, payload) => apiClient.post(`/leads/${leadId}/activities`, payload),
};

export const dashboardApi = {
  getSummary: () => apiClient.get('/dashboard/summary'),
};
```

> **Note:** Our FastAPI schemas accept **both** `snake_case` (`expected_value`, `follow_up_date`, `lost_reason`) and `camelCase` (`expectedValue`, `followUpDate`, `lostReason`) on `PUT` and `PATCH` inputs! Responses use consistent `snake_case` (see Field Mapping below).

---

## 3. Field Name Mapping (Backend JSON <-> React UI)

When migrating from `mockLeads.js` / `localStorage` to the backend API, map the response fields cleanly in one helper inside `LeadsContext.jsx`:

| Backend JSON Field | Frontend UI Field | Notes |
|---|---|---|
| `id` | `id` | e.g. `"LD-1001"` |
| `name` | `name` | Lead full name |
| `phone` | `phone` | 10–15 digits |
| `email` | `email` | Nullable string |
| `company` | `company` | Nullable string |
| `source` | `source` | e.g. `"Website"`, `"LinkedIn"` |
| `stage` | `stage` | `"New" \| "Contacted" \| "Qualified" \| "Proposal" \| "Won" \| "Lost"` |
| `lost_reason` | `lostReason` | Required when `stage === "Lost"`, `null` otherwise |
| `expected_value` | `expectedValue` | Float / number in INR |
| `follow_up_date` | `followUpDate` | `"YYYY-MM-DD"` or `null` |
| `assigned_to` | `assignedToId` | User ID (`"usr-sales-1"`) for API calls |
| `assigned_to_name` | `assignedTo` | Display name (`"Sharayu"`) for UI cards & tables |
| `requirement` | `requirement` | Requirement text |
| `date_added` | `dateAdded` | `"YYYY-MM-DD"` |

Example normalizer helper:
```js
export function mapLeadFromApi(apiLead) {
  return {
    id: apiLead.id,
    name: apiLead.name,
    phone: apiLead.phone,
    email: apiLead.email || '',
    company: apiLead.company || '',
    source: apiLead.source,
    stage: apiLead.stage,
    lostReason: apiLead.lost_reason || '',
    expectedValue: apiLead.expected_value ?? 0,
    followUpDate: apiLead.follow_up_date || '',
    assignedToId: apiLead.assigned_to || '',
    assignedTo: apiLead.assigned_to_name || 'Unassigned',
    requirement: apiLead.requirement || '',
    dateAdded: apiLead.date_added,
    createdAt: apiLead.created_at,
    updatedAt: apiLead.updated_at,
  };
}
```

---

## 4. Replacing `localStorage` in `LeadsContext.jsx`

Currently, `src/context/LeadsContext.jsx` reads/writes `localStorage.getItem('crm_leads_v1')` and generates `recordActivity(...)` on the client.

When integrating with the backend:
1. **Remove `LEADS_STORAGE_KEY` (`crm_leads_v1`)** `localStorage` persistence for leads.
2. **Fetch Lead Detail** (for `LeadDetails.jsx` or Edit view):
   Call `const { data } = await leadsApi.getById(id)` and normalize with `mapLeadFromApi(data)`.
3. **Update Lead Detail (`Edit Lead` button -> `PUT /api/v1/leads/{id}`)**:
   ```js
   const updateLeadOnServer = async (id, updates) => {
     const { data } = await leadsApi.update(id, updates);
     const mapped = mapLeadFromApi(data);
     setLeads((prev) => prev.map((item) => (item.id === id ? mapped : item)));
     return mapped;
   };
   ```
   - Do **not** manually call `recordActivity` on the client after `updateLead`—the backend automatically records `Lead Updated`, `Stage Changed`, `Lead Marked Won`, or `Lead Marked Lost` in the same database transaction!
4. **Update Stage (`PATCH /api/v1/leads/{id}/stage`)**:
   Used by both the stage dropdown on `LeadDetails.jsx` and drag-and-drop on `Pipeline.jsx`:
   ```js
   const updateLeadStageOnServer = async (id, stage, lostReason = '') => {
     const { data } = await leadsApi.updateStage(id, stage, lostReason);
     const mapped = mapLeadFromApi(data);
     setLeads((prev) => prev.map((item) => (item.id === id ? mapped : item)));
     return mapped;
   };
   ```

---

## 5. Replacing `localStorage` in `ActivityContext.jsx`

Currently, `src/context/ActivityContext.jsx` reads/writes `localStorage.getItem('crm_activities_v1')` and builds fallback mock activities.

When integrating with the backend:
1. **Remove `ACTIVITIES_STORAGE_KEY` (`crm_activities_v1`)** and `buildDefaultLeadActivities`.
2. **Fetch activities for a lead (`GET /api/v1/leads/{leadId}/activities`)**:
   ```js
   const fetchLeadActivities = async (leadId) => {
     const { data } = await activitiesApi.listByLead(leadId);
     return data.map((act) => ({
       id: act.id,
       leadId: act.lead_id,
       action: act.activity_type,
       description: act.description,
       oldValue: act.old_value,
       newValue: act.new_value,
       user: act.created_by_name || 'System',
       createdAt: act.created_at,
     }));
   };
   ```
   Notice how mapping `activity_type -> action` and `created_by_name -> user` matches `ActivityTimeline.jsx` without changing its UI component!
3. **Refresh after edits/stage changes:** After `leadsApi.update(...)` or `leadsApi.updateStage(...)` succeeds on `LeadDetails.jsx`, call `fetchLeadActivities(id)` to display the newly recorded backend activity entry immediately.

---

## 6. Updating the Lead Board (`Pipeline.jsx`)

Instead of filtering and grouping all leads purely in memory:
```js
const { data } = await leadsApi.getBoard({
  search: searchQuery || undefined,
  assigned_to: isAdmin && assignedFilter !== 'All' ? assignedFilter : undefined,
});
```
Backend response structure:
```json
{
  "stages": [
    {
      "stage": "New",
      "lead_count": 2,
      "total_expected_value": 450000.0,
      "leads": [ ... ]
    },
    ...
  ],
  "total_leads": 8,
  "total_expected_value": 3105000.0
}
```
All 6 stages (`New`, `Contacted`, `Qualified`, `Proposal`, `Won`, `Lost`) are always returned in order, even if `lead_count` is `0`.
On drag-and-drop, call `leadsApi.updateStage(leadId, targetStage, lostReason)` and re-fetch `getBoard(...)` (or optimistically update columns and rollback on error).

---

## 7. Retrieving Dashboard Statistics (`Dashboard.jsx`)

Replace the client-side `useMemo` calculation in `Dashboard.jsx` with a call to `dashboardApi.getSummary()`:

```js
const { data } = await dashboardApi.getSummary();
```

Backend response fields:
- `data.total_leads` -> Total Leads card
- `data.new_this_month` -> New This Month card (and `data.new_leads` for New stage count)
- `data.qualified_leads` -> Qualified Leads count
- `data.won_leads` -> Won Leads card
- `data.lost_leads` -> Lost Leads count
- `data.total_pipeline_value` -> Open Pipeline Value card (excludes Won & Lost)
- `data.won_deal_value` -> Total Won Deal Value
- `data.conversion_rate` -> Conversion Rate card (`%`)
- `data.overdue_follow_ups` -> Overdue Follow-ups count
- `data.leads_by_stage` -> Array of `{ stage, count, total_value }` for `StageBarChart`
- `data.leads_by_source` -> Array of `{ source, count }` for `SourceDonutChart` (pair with `getSourceColor(item.source, idx)`)

Sales Reps automatically receive stats scoped to their own leads; Admins receive overall team stats.

---

## 8. Downloading CSV from Backend (`src/utils/csvExport.js`)

Your existing `csvExport.js` builds CSV in the browser. To download the CSV directly from FastAPI (`GET /api/v1/leads/export`) with the exact same 13 Excel-compatible UTF-8 BOM columns:

```js
export async function downloadLeadsCsvFromApi(filters = {}) {
  const response = await leadsApi.exportCsv(filters);

  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : `leads-${new Date().toISOString().slice(0, 10)}.csv`;

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);

  return filename;
}
```
Notice `main.py` already sets `expose_headers=["Content-Disposition"]` in CORS so JavaScript can read the `filename` header!

---

## 9. Handling API Errors in Axios

Wrap API calls in `try / catch` and show clear messages with `useToast()`:

```js
try {
  await leadsApi.updateStage(id, nextStage, lostReason);
} catch (error) {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;

  if (status === 401) {
    // Token missing or expired -> clear session and redirect to /login
    logout();
  } else if (status === 404) {
    // Lead does not exist or belongs to another Sales Rep
    showToast({ title: 'Lead Not Found', message: detail || 'Lead unavailable.', type: 'error' });
  } else if (status === 422) {
    // Validation error (e.g., missing lost_reason or invalid phone)
    const msg = Array.isArray(detail) ? detail[0]?.msg : detail;
    showToast({ title: 'Validation error', message: msg || 'Check your inputs.', type: 'error' });
  } else {
    showToast({ title: 'Request failed', message: 'Please try again.', type: 'error' });
  }
}
```
