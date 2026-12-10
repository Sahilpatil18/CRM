export const FOLLOW_UP_TABS = [
  {
    key: 'overdue',
    label: 'Overdue',
    description: 'Scheduled before today',
    tone: 'red',
  },
  {
    key: 'today',
    label: 'Today',
    description: 'Due for callback today',
    tone: 'blue',
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    description: 'Next 7 days',
    tone: 'green',
  },
];

/**
 * Excluded lead stages that should never appear in Follow-ups.
 * Includes both 'Won' and 'Converted' (the CRM's closed-won stage) plus 'Lost'.
 */
export const EXCLUDED_FOLLOW_UP_STAGES = ['Won', 'Converted', 'Lost'];

/**
 * Relative day offsets applied to initial mock leads on first seed
 * so Overdue, Today, and Upcoming tabs always have realistic demo records
 * regardless of the current system date.
 */
const INITIAL_FOLLOW_UP_DAY_OFFSETS = {
  'LD-1009': -3,
  'LD-1020': -2,
  'LD-1012': -1,
  'LD-1002': 0,
  'LD-1006': 0,
  'LD-1008': 0,
  'LD-1015': 0,
  'LD-1026': 0,
  'LD-1001': 1,
  'LD-1021': 1,
  'LD-1003': 2,
  'LD-1013': 2,
  'LD-1005': 3,
  'LD-1018': 3,
  'LD-1022': 4,
  'LD-1025': 4,
  'LD-1011': 5,
  'LD-1016': 6,
};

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

export function seedInitialFollowUpDates(leads, baseDate = new Date()) {
  return leads.map((lead) => {
    if (Object.prototype.hasOwnProperty.call(INITIAL_FOLLOW_UP_DAY_OFFSETS, lead.id)) {
      return {
        ...lead,
        followUpDate: addDaysToLocalISODate(INITIAL_FOLLOW_UP_DAY_OFFSETS[lead.id], baseDate),
      };
    }
    return lead;
  });
}

export function isEligibleFollowUpLead(lead) {
  if (!lead) return false;
  if (!lead.followUpDate) return false;
  if (EXCLUDED_FOLLOW_UP_STAGES.includes(lead.stage)) return false;
  return true;
}

export function getFollowUpCategory(followUpDate, baseDate = new Date()) {
  if (!followUpDate) return null;
  const todayStr = toLocalISODate(baseDate);
  const sevenDaysStr = addDaysToLocalISODate(7, baseDate);

  if (followUpDate < todayStr) return 'overdue';
  if (followUpDate === todayStr) return 'today';
  if (followUpDate > todayStr && followUpDate <= sevenDaysStr) return 'upcoming';
  return null;
}

export function categorizeFollowUps(leads, baseDate = new Date()) {
  const buckets = {
    overdue: [],
    today: [],
    upcoming: [],
  };

  leads.forEach((lead) => {
    if (!isEligibleFollowUpLead(lead)) return;
    const category = getFollowUpCategory(lead.followUpDate, baseDate);
    if (category && buckets[category]) {
      buckets[category].push(lead);
    }
  });

  // Sort oldest date first, then alphabetically by lead name for stable ordering
  const sortOldestFirst = (a, b) => {
    const dateDiff = a.followUpDate.localeCompare(b.followUpDate);
    if (dateDiff !== 0) return dateDiff;
    return (a.name || '').localeCompare(b.name || '');
  };

  buckets.overdue.sort(sortOldestFirst);
  buckets.today.sort(sortOldestFirst);
  buckets.upcoming.sort(sortOldestFirst);

  return buckets;
}

export function getRelativeFollowUpLabel(followUpDate, baseDate = new Date()) {
  if (!followUpDate) return '';
  const target = new Date(`${followUpDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return '';

  const todayMidnight = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate()
  );
  const diffDays = Math.round((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1) return `In ${diffDays} days`;
  if (diffDays === -1) return '1 day overdue';
  return `${Math.abs(diffDays)} days overdue`;
}

export function formatFollowUpDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
