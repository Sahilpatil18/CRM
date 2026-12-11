import { getTodayISODate } from '../../services/leadStorage'

function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Feature 10: Export ALL matching leads across all pages into an Excel-safe
 * UTF-8 BOM CSV file (supports commas, quotes, and Hindi/Marathi text).
 */
export function exportLeadsToCsv(leads) {
  const headers = [
    'ID',
    'Name',
    'Phone',
    'Email',
    'Company',
    'Source',
    'Stage',
    'Lost Reason',
    'Expected Value (INR)',
    'Next Follow-up Date',
    'Assigned To',
    'Created By',
    'Date Added'
  ]

  const rows = leads.map((lead) => [
    lead.id,
    lead.name || '',
    lead.phone || '',
    lead.email || '',
    lead.company || '',
    lead.source || '',
    lead.stage || '',
    lead.lost_reason || '',
    lead.expected_value ?? 0,
    lead.follow_up_date || '',
    lead.assigned_to || '',
    lead.created_by || '',
    lead.created_at || ''
  ])

  const csvBody = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')

  const csvWithBom = '\uFEFF' + csvBody
  const filename = `leads-${getTodayISODate()}.csv`

  const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
