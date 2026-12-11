export const SESSION_DURATION_HOURS = 12;
export const SESSION_DURATION_MS = SESSION_DURATION_HOURS * 60 * 60 * 1000;

export const MOCK_USERS = {
  Admin: {
    id: 'usr-admin-1',
    name: 'Shara',
    email: 'shara@gmail.com',
    role: 'Admin',
    title: 'Sales Director',
    avatarInitials: 'SH',
    status: 'active',
  },
  Sales: {
    id: 'usr-sales-1',
    name: 'Sharayu',
    email: 'sharayu@gmail.com',
    role: 'Sales',
    title: 'Senior Sales Executive',
    avatarInitials: 'SY',
    status: 'active',
  },
};

export const MOCK_ACCOUNTS = [
  {
    ...MOCK_USERS.Admin,
    password: '123456789',
  },
  {
    ...MOCK_USERS.Sales,
    password: '123456789',
  },
  {
    id: 'usr-sales-2',
    name: 'Rohan Verma',
    email: 'rohan@pulsecrm.in',
    password: '123456789',
    role: 'Sales',
    title: 'Account Executive',
    avatarInitials: 'RV',
    status: 'active',
  },
  {
    id: 'usr-sales-3',
    name: 'Ananya Iyer',
    email: 'ananya@pulsecrm.in',
    password: '123456789',
    role: 'Sales',
    title: 'Account Executive',
    avatarInitials: 'AI',
    status: 'active',
  },
  {
    id: 'usr-inactive-1',
    name: 'Vikram Deshmukh',
    email: 'deactivated@gmail.com',
    password: '123456789',
    role: 'Sales',
    title: 'Former Sales Rep',
    avatarInitials: 'VD',
    status: 'deactivated',
  },
];
