export const INITIAL_MOCK_ACTIVITIES = [
  {
    id: 'ACT-1001',
    leadId: 'LD-1001',
    action: 'Note Added',
    description: 'Sharayu added a note.',
    user: 'Sharayu',
    createdAt: '2026-12-08T16:45:00',
  },
  {
    id: 'ACT-1002',
    leadId: 'LD-1001',
    action: 'Stage Changed',
    description: 'Sharayu changed stage from Qualified to Proposal.',
    user: 'Sharayu',
    createdAt: '2026-12-05T14:20:00',
  },
  {
    id: 'ACT-1003',
    leadId: 'LD-1001',
    action: 'Lead Updated',
    description: 'Shara updated Expected Value from ₹4,20,000 to ₹4,80,000.',
    user: 'Shara',
    createdAt: '2026-12-03T11:10:00',
  },
  {
    id: 'ACT-1004',
    leadId: 'LD-1001',
    action: 'Lead Created',
    description: 'Admin created this lead.',
    user: 'Shara',
    createdAt: '2026-12-02T09:30:00',
  },
  {
    id: 'ACT-1005',
    leadId: 'LD-1002',
    action: 'Note Added',
    description: 'Sharayu added a note.',
    user: 'Sharayu',
    createdAt: '2026-12-08T14:10:00',
  },
  {
    id: 'ACT-1006',
    leadId: 'LD-1002',
    action: 'Lead Created',
    description: 'Admin created this lead.',
    user: 'Shara',
    createdAt: '2026-12-07T10:00:00',
  },
  {
    id: 'ACT-1007',
    leadId: 'LD-1003',
    action: 'Note Added',
    description: 'Rohan Verma added a note.',
    user: 'Rohan Verma',
    createdAt: '2026-12-07T17:30:00',
  },
  {
    id: 'ACT-1008',
    leadId: 'LD-1003',
    action: 'Stage Changed',
    description: 'Rohan Verma changed stage from Qualified to Proposal.',
    user: 'Rohan Verma',
    createdAt: '2026-11-29T12:15:00',
  },
  {
    id: 'ACT-1009',
    leadId: 'LD-1006',
    action: 'Stage Changed',
    description: 'Sharayu changed stage from New to Contacted.',
    user: 'Sharayu',
    createdAt: '2026-12-06T10:20:00',
  },
  {
    id: 'ACT-1010',
    leadId: 'LD-1006',
    action: 'Lead Created',
    description: 'Admin created this lead.',
    user: 'Shara',
    createdAt: '2026-12-05T09:45:00',
  },
];

export function buildDefaultLeadActivities(lead) {
  if (!lead) return [];
  const createdTimestamp = lead.dateAdded
    ? `${lead.dateAdded}T09:30:00`
    : new Date().toISOString();

  const entries = [
    {
      id: `ACT-DEFAULT-CREATE-${lead.id}`,
      leadId: lead.id,
      action: 'Lead Created',
      description: 'Admin created this lead.',
      user: 'Shara',
      createdAt: createdTimestamp,
    },
  ];

  if (lead.stage && lead.stage !== 'New') {
    entries.unshift({
      id: `ACT-DEFAULT-STAGE-${lead.id}`,
      leadId: lead.id,
      action: 'Stage Changed',
      description: `${lead.assignedTo || 'Admin'} changed stage from New to ${lead.stage}.`,
      user: lead.assignedTo || 'Admin',
      createdAt: createdTimestamp,
    });
  }

  return entries;
}
