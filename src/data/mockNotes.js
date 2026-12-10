export const INITIAL_MOCK_NOTES = [
  {
    id: 'NOTE-1001',
    leadId: 'LD-1001',
    description:
      'Shared the updated 45-seat Enterprise proposal PDF over email. Vikram requested a follow-up call to review custom pipeline permissions with his IT head.',
    authorName: 'Sharayu',
    createdAt: '2026-12-08T16:45:00',
  },
  {
    id: 'NOTE-1002',
    leadId: 'LD-1001',
    description:
      'Initial discovery call completed. FinBridge is migrating off spreadsheets and needs automated round-robin lead routing across 3 regional teams.',
    authorName: 'Shara',
    createdAt: '2026-12-02T11:20:00',
  },
  {
    id: 'NOTE-1003',
    leadId: 'LD-1002',
    description:
      'Left a WhatsApp introduction after inbound website demo request. Meera asked to connect today afternoon for a 20-minute walkthrough.',
    authorName: 'Sharayu',
    createdAt: '2026-12-08T14:10:00',
  },
  {
    id: 'NOTE-1004',
    leadId: 'LD-1003',
    description:
      'Negotiating annual billing discount for 4 metro offices. Siddharth confirmed legal review is in progress and expects sign-off next week.',
    authorName: 'Rohan Verma',
    createdAt: '2026-12-07T17:30:00',
  },
  {
    id: 'NOTE-1005',
    leadId: 'LD-1006',
    description:
      'Spoke with Kavya about franchise enquiry routing. She wants role-based access for 12 regional managers with weekly status digests.',
    authorName: 'Sharayu',
    createdAt: '2026-12-06T10:15:00',
  },
  {
    id: 'NOTE-1006',
    leadId: 'LD-1009',
    description:
      'Sent OEM supplier workflow quote. Pranav mentioned procurement committee meets on Friday before finalizing.',
    authorName: 'Sharayu',
    createdAt: '2026-12-04T15:50:00',
  },
  {
    id: 'NOTE-1007',
    leadId: 'LD-1012',
    description:
      'Confirmed 8 account lead seats and retainer tracking template requirements during quick phone check-in.',
    authorName: 'Sharayu',
    createdAt: '2026-12-05T12:05:00',
  },
];

export function formatNoteDateTime(isoTimestamp) {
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
