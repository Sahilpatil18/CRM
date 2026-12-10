import mockLeads from '../data/mockLeads'

// Shared localStorage keys
const LEADS_STORAGE_KEY = 'crm-leads'
const ACTIVE_USER_KEY = 'crm-active-user'

export const STAGES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Won',
  'Lost'
]

export const STAGE_COLORS = {
  New: '#7dd3fc',
  Contacted: '#a5b4fc',
  Qualified: '#c4b5fd',
  Proposal: '#fcd34d',
  Won: '#6ee7b7',
  Lost: '#fda4af'
}

export const SOURCE_COLORS = {
  Website: '#818cf8',
  LinkedIn: '#60a5fa',
  Referral: '#34d399',
  Advertisement: '#fbbf24',
  WhatsApp: '#2dd4bf',
  Call: '#f472b6',
  Instagram: '#f472b6',
  Other: '#94a3b8'
}

const PALETTE_FALLBACK = ['#818cf8', '#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#94a3b8']

export function getSourceColor(source, index = 0) {
  return SOURCE_COLORS[source] || PALETTE_FALLBACK[index % PALETTE_FALLBACK.length]
}

export function createUniqueId() {
  return Date.now() + Math.random()
}

// --- Formatting helpers ---

export function formatINR(value) {
  const num = Number(value)
  const safe = Number.isFinite(num) && num >= 0 ? num : 0
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(safe)
}

export function getTodayISODate() {
  const today = new Date()
  const y = today.getFullYear()
  const m = String(today.getMonth() + 1).padStart(2, '0')
  const d = String(today.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isOverdueLead(lead) {
  if (!lead?.follow_up_date) return false
  if (lead.stage === 'Won' || lead.stage === 'Lost') return false
  return String(lead.follow_up_date).slice(0, 10) < getTodayISODate()
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return 'Not scheduled'
  const parsed = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(dateStr)
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

// --- Role / User Helpers ---

export function getAvailableUsers(leads = getAllLeads()) {
  const repNames = [
    ...new Set(leads.map((l) => l.assigned_to).filter(Boolean))
  ]
  return [
    { id: 'admin', name: 'Admin', role: 'admin' },
    ...repNames.map((name) => ({
      id: `sales:${name}`,
      name,
      role: 'sales'
    }))
  ]
}

export function getActiveUser() {
  const users = getAvailableUsers()
  try {
    const savedId = localStorage.getItem(ACTIVE_USER_KEY)
    const found = users.find((u) => u.id === savedId)
    if (found) return found
  } catch {
    // Ignore storage errors
  }
  return users[0]
}

export function setActiveUser(userId) {
  const users = getAvailableUsers()
  const found = users.find((u) => u.id === userId) || users[0]
  try {
    localStorage.setItem(ACTIVE_USER_KEY, found.id)
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event('crm-user-updated'))
  return found
}

/**
 * Single shared permission helper:
 * Admin sees all leads; Sales user sees ONLY leads assigned to them or created by them.
 */
export function filterLeadsForUser(leads, user) {
  if (!user || user.role === 'admin') return leads
  return leads.filter(
    (lead) => lead.assigned_to === user.name || lead.created_by === user.name
  )
}

export function applyLeadFilters(leads, user, filters = {}) {
  const visible = filterLeadsForUser(leads, user)
  const search = (filters.search || '').trim().toLowerCase()
  const stage = filters.stage || ''
  const source = filters.source || ''
  const assignee = filters.assigned_to || ''

  return visible.filter((lead) => {
    if (stage && lead.stage !== stage) return false
    if (source && lead.source !== source) return false
    if (user?.role === 'admin' && assignee && lead.assigned_to !== assignee) return false
    if (search) {
      const hay = [lead.name, lead.phone, lead.email, lead.company]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!hay.includes(search)) return false
    }
    return true
  })
}

// --- Lead Storage ---

// Load all leads from shared storage
export const getAllLeads = () => {
  const savedLeads = localStorage.getItem(LEADS_STORAGE_KEY)

  // Use existing shared records if available
  if (savedLeads !== null) {
    try {
      return JSON.parse(savedLeads)
    } catch {
      // Fall through to re-migrate if corrupted
    }
  }

  // First-time migration from existing individual records
  const migratedLeads = mockLeads.map((lead) => {
    const savedDetails = localStorage.getItem(`lead-details-${lead.id}`)
    const savedStage = localStorage.getItem(`lead-stage-${lead.id}`)
    const savedLostReason = localStorage.getItem(`lead-lost-reason-${lead.id}`)

    return {
      ...lead,
      ...(savedDetails ? JSON.parse(savedDetails) : {}),
      stage: savedStage || lead.stage,
      lost_reason:
        savedLostReason !== null ? savedLostReason : lead.lost_reason
    }
  })

  localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(migratedLeads))
  return migratedLeads
}

// Save or update an individual lead
export const saveLead = (updatedLead) => {
  const currentLeads = getAllLeads()

  const updatedLeads = currentLeads.map((lead) =>
    lead.id === updatedLead.id ? { ...lead, ...updatedLead } : lead
  )

  localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(updatedLeads))

  // Keep existing individual records compatible
  const savedRecord = updatedLeads.find((lead) => lead.id === updatedLead.id)
  if (savedRecord) {
    localStorage.setItem(
      `lead-details-${updatedLead.id}`,
      JSON.stringify(savedRecord)
    )
  }

  localStorage.setItem(`lead-stage-${updatedLead.id}`, updatedLead.stage)
  localStorage.setItem(
    `lead-lost-reason-${updatedLead.id}`,
    updatedLead.lost_reason || ''
  )

  // Notify other components in the same browser tab
  window.dispatchEvent(new Event('crm-leads-updated'))
}

// --- Activity History Helpers (shared between LeadBoard and LeadDetail) ---

export function getActivitiesForLead(leadId, initialStage = 'New') {
  const primaryKey = `lead-activities-${leadId}`
  let saved = localStorage.getItem(primaryKey)

  if (saved === null && Number(leadId) === 1) {
    saved = localStorage.getItem('lead-activities')
  }

  if (saved !== null) {
    try {
      return JSON.parse(saved)
    } catch {
      // Fall through to default activities
    }
  }

  const nowIso = new Date().toISOString()
  return [
    {
      id: 1,
      action: 'Lead Created',
      description: 'Lead was created successfully.',
      user: 'Admin',
      date: nowIso
    },
    ...(initialStage && initialStage !== 'New'
      ? [
          {
            id: 2,
            action: 'Stage Changed',
            description: `Stage changed from New to ${initialStage}.`,
            user: 'Admin',
            date: nowIso
          }
        ]
      : [])
  ]
}

export function saveActivitiesForLead(leadId, activities) {
  localStorage.setItem(`lead-activities-${leadId}`, JSON.stringify(activities))
}

export function recordLeadActivity(leadId, action, description, actorName = 'Admin', initialStage = 'New') {
  const existing = getActivitiesForLead(leadId, initialStage)
  const entry = {
    id: Date.now() + Math.random(),
    action,
    description,
    user: actorName || 'Admin',
    date: new Date().toISOString()
  }
  const updated = [entry, ...existing]
  saveActivitiesForLead(leadId, updated)
  return updated
}

// --- Feature 9: Dashboard Summary ---

export function getDashboardSummary(user) {
  const allLeads = getAllLeads()
  const visibleLeads = filterLeadsForUser(allLeads, user)

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()

  let newThisMonth = 0
  let wonLeads = 0
  let lostLeads = 0
  let openPipelineValue = 0

  const stageMap = Object.fromEntries(
    STAGES.map((stage) => [stage, { stage, count: 0, totalValue: 0 }])
  )
  const sourceCounts = {}

  for (const lead of visibleLeads) {
    if (lead.created_at) {
      const createdDate = new Date(
        lead.created_at.length === 10 ? `${lead.created_at}T00:00:00` : lead.created_at
      )
      if (
        !Number.isNaN(createdDate.getTime()) &&
        createdDate.getFullYear() === currentYear &&
        createdDate.getMonth() === currentMonth
      ) {
        newThisMonth += 1
      }
    }

    const numericVal = Number(lead.expected_value)
    const safeVal = Number.isFinite(numericVal) && numericVal > 0 ? numericVal : 0

    if (lead.stage === 'Won') {
      wonLeads += 1
    } else if (lead.stage === 'Lost') {
      lostLeads += 1
    } else {
      openPipelineValue += safeVal
    }

    if (stageMap[lead.stage]) {
      stageMap[lead.stage].count += 1
      stageMap[lead.stage].totalValue += safeVal
    }

    const src = (lead.source || 'Other').trim() || 'Other'
    sourceCounts[src] = (sourceCounts[src] || 0) + 1
  }

  const closedTotal = wonLeads + lostLeads
  const conversionRate =
    closedTotal === 0 ? 0 : Number(((wonLeads / closedTotal) * 100).toFixed(1))

  const leadsBySource = Object.entries(sourceCounts)
    .map(([source, count], idx) => ({
      source,
      count,
      color: getSourceColor(source, idx)
    }))
    .sort((a, b) => b.count - a.count)

  return {
    totalLeads: visibleLeads.length,
    newThisMonth,
    wonLeads,
    lostLeads,
    conversionRate,
    openPipelineValue,
    leadsByStage: STAGES.map((s) => stageMap[s]),
    leadsBySource
  }
}
