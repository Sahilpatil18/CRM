
import mockLeads from '../data/mockLeads'

// Shared localStorage key
const LEADS_STORAGE_KEY = 'crm-leads'

// Load all leads from shared storage
export const getAllLeads = () => {
  const savedLeads = localStorage.getItem(LEADS_STORAGE_KEY)

  // Use existing shared records if available
  if (savedLeads !== null) {
    return JSON.parse(savedLeads)
  }

  // First-time migration from existing individual records
  const migratedLeads = mockLeads.map((lead) => {
    const savedDetails = localStorage.getItem(
      `lead-details-${lead.id}`
    )

    const savedStage = localStorage.getItem(
      `lead-stage-${lead.id}`
    )

    const savedLostReason = localStorage.getItem(
      `lead-lost-reason-${lead.id}`
    )

    return {
      ...lead,
      ...(savedDetails ? JSON.parse(savedDetails) : {}),
      stage: savedStage || lead.stage,
      lost_reason:
        savedLostReason !== null
          ? savedLostReason
          : lead.lost_reason
    }
  })

  localStorage.setItem(
    LEADS_STORAGE_KEY,
    JSON.stringify(migratedLeads)
  )

  return migratedLeads
}

// Save or update an individual lead
export const saveLead = (updatedLead) => {
  const currentLeads = getAllLeads()

  const updatedLeads = currentLeads.map((lead) =>
    lead.id === updatedLead.id
      ? { ...lead, ...updatedLead }
      : lead
  )

  localStorage.setItem(
    LEADS_STORAGE_KEY,
    JSON.stringify(updatedLeads)
  )

  // Keep existing individual records compatible
  localStorage.setItem(
    `lead-details-${updatedLead.id}`,
    JSON.stringify(updatedLeads.find(
      (lead) => lead.id === updatedLead.id
    ))
  )

  localStorage.setItem(
    `lead-stage-${updatedLead.id}`,
    updatedLead.stage
  )

  localStorage.setItem(
    `lead-lost-reason-${updatedLead.id}`,
    updatedLead.lost_reason || ''
  )

  // Notify other components in the same browser tab
  window.dispatchEvent(new Event('crm-leads-updated'))
}
