export function formatINR(value) {
  if (value === '' || value === null || value === undefined) return '₹0';
  const num = Number(value);
  const safe = Number.isFinite(num) && num >= 0 ? num : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function sanitizePhone(value) {
  return String(value || '').replace(/[\s-]/g, '');
}

export function formatPhone(phone) {
  if (!phone) return '—';
  const str = String(phone);
  if (str.length === 10) {
    return `${str.slice(0, 5)} ${str.slice(5)}`;
  }
  return str;
}

export function toLocalISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalISODate(offsetDays, baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
  return toLocalISODate(d);
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const raw = String(isoDate).slice(0, 10);
  const parsed = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeParts(isoTimestamp) {
  if (!isoTimestamp) {
    return { date: '—', time: '—' };
  }
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { date: String(isoTimestamp), time: '' };
  }
  return {
    date: parsed.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: parsed.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
  };
}

export function isOverdueLead(lead, baseDate = new Date()) {
  if (!lead?.followUpDate) return false;
  if (lead.stage === 'Won' || lead.stage === 'Lost' || lead.stage === 'Converted') {
    return false;
  }
  return String(lead.followUpDate).slice(0, 10) < toLocalISODate(baseDate);
}

export function formatRemainingSession(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return '12h 00m';
  const expiresMs = new Date(expiresAtIso).getTime();
  const diff = Math.max(0, expiresMs - nowMs);
  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}
