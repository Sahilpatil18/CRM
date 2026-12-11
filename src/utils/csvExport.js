import { toLocalISODate } from './formatters';

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Feature 10: Export ALL matching leads into an Excel-compatible UTF-8 BOM CSV file.
 * Supports commas, quotes, newlines, and Hindi/Marathi Devanagari Unicode text.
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
    'Date Added',
    'Requirement',
  ];

  const rows = leads.map((lead) => [
    lead.id || '',
    lead.name || '',
    lead.phone || '',
    lead.email || '',
    lead.company || '',
    lead.source || '',
    lead.stage || '',
    lead.lostReason || '',
    lead.expectedValue ?? 0,
    lead.followUpDate || '',
    lead.assignedTo || '',
    lead.dateAdded || '',
    lead.requirement || '',
  ]);

  const csvBody = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const csvWithBom = '\uFEFF' + csvBody;
  const filename = `leads-${toLocalISODate()}.csv`;

  const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
