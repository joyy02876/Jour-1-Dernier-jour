export const DAY_MS = 86400000;

export const ORG = {
  name: 'FläktGroup',
  product: 'LIFELINE',
  domain: 'flaktgroup.example',
};

export const DEPARTMENTS = [
  'Analytics',
  'Customer Care',
  'Design',
  'Engineering',
  'Facilities',
  'Finance',
  'IT',
  'Manufacturing',
  'Marketing',
  'Operations',
  'People',
  'Procurement',
  'Sales',
  'Service',
];

export const COUNTRIES = [
  'Belgium',
  'Czechia',
  'Denmark',
  'France',
  'Germany',
  'India',
  'Italy',
  'Japan',
  'Portugal',
  'Sweden',
  'United Kingdom',
];

export const OFFICES = [
  'Brno',
  'Brussels',
  'Copenhagen',
  'Lisbon',
  'Lyon',
  'Munich',
  'Nantes',
  'Osaka',
  'Paris',
  'Pune',
  'Stockholm',
  'Turin',
];

export const EMPLOYMENT_TYPES = ['Permanent', 'Fixed-term', 'Apprenticeship', 'Contractor', 'Internship'];

export const EQUIPMENT_CATALOG = [
  { id: 'mbp14', label: 'MacBook Pro 14" M3', category: 'Laptop' },
  { id: 'mba13', label: 'MacBook Air 13" M2', category: 'Laptop' },
  { id: 'dell7440', label: 'Dell Latitude 7440', category: 'Laptop' },
  { id: 't14', label: 'ThinkPad T14 Gen 5', category: 'Laptop' },
  { id: 'mon27', label: 'Dell UltraSharp 27" monitor', category: 'Display' },
  { id: 'dock', label: 'USB-C docking station', category: 'Accessory' },
  { id: 'headset', label: 'Jabra Evolve2 headset', category: 'Accessory' },
  { id: 'iphone15', label: 'iPhone 15', category: 'Mobile' },
  { id: 'yubikey', label: 'YubiKey 5 NFC', category: 'Security key' },
];

export const PERMISSION_CATALOG = [
  { id: 'm365', label: 'Microsoft 365' },
  { id: 'slack', label: 'Slack' },
  { id: 'jira', label: 'Jira & Confluence' },
  { id: 'salesforce', label: 'Salesforce' },
  { id: 'sap', label: 'SAP ERP' },
  { id: 'github', label: 'GitHub' },
  { id: 'figma', label: 'Figma' },
  { id: 'vpn', label: 'Corporate VPN' },
  { id: 'admin', label: 'Admin console (IT approval required)' },
  { id: 'finance', label: 'Finance reporting' },
];

export const ROLE_LIST = [
  {
    id: 'hr',
    label: 'HR Manager',
    short: 'HR',
    person: 'Claire Fontaine',
    title: 'People Operations',
    description: 'Creates onboarding requests, initiates departures, owns retention policy.',
  },
  {
    id: 'manager',
    label: 'Department Manager',
    short: 'Manager',
    person: 'Henrik Sørensen',
    title: 'Engineering & Operations',
    description: 'Approves arrivals, confirms departures, signs off equipment returns.',
  },
  {
    id: 'it',
    label: 'IT Administrator',
    short: 'IT',
    person: 'Marc Dubois',
    title: 'IT Service Desk',
    description: 'Verifies equipment, provisions accounts, owns pauses, reminders and closures.',
  },
  {
    id: 'employee',
    label: 'Employee',
    short: 'Employee',
    person: null,
    title: 'Self-service',
    description: 'Follows onboarding, first-day tasks and departure status.',
  },
];

export const roleById = Object.fromEntries(ROLE_LIST.map((r) => [r.id, r]));

export const ONB_STATUS = {
  SUBMITTED: {
    label: 'Submitted',
    short: 'Awaiting manager',
    tone: 'info',
    icon: 'clock',
    owner: 'manager',
    hint: 'Awaiting manager approval',
  },
  CHANGES_REQUESTED: {
    label: 'Changes requested',
    short: 'Changes requested',
    tone: 'warn',
    icon: 'edit',
    owner: 'hr',
    hint: 'Update the request and resubmit',
  },
  IT_REVIEW: {
    label: 'IT review',
    short: 'IT review',
    tone: 'info',
    icon: 'search',
    owner: 'it',
    hint: 'Verify equipment and access',
  },
  ON_HOLD: {
    label: 'On hold',
    short: 'On hold',
    tone: 'warn',
    icon: 'pause',
    owner: 'it',
    hint: 'Resume IT verification',
  },
  PAUSED_EQUIPMENT: {
    label: 'Paused — equipment',
    short: 'Paused',
    tone: 'danger',
    icon: 'box',
    owner: 'it',
    hint: 'Resolve equipment and resume',
  },
  READY_FOR_ACTIVATION: {
    label: 'Ready for activation',
    short: 'Ready',
    tone: 'accent',
    icon: 'checkCircle',
    owner: 'it',
    hint: 'Provision the account',
  },
  PROVISIONED: {
    label: 'Provisioned',
    short: 'Provisioned',
    tone: 'accent',
    icon: 'key',
    owner: 'it',
    hint: 'Activate the account',
  },
  ACTIVE: {
    label: 'Active',
    short: 'Active',
    tone: 'success',
    icon: 'check',
    owner: null,
    hint: 'No action required',
  },
  REJECTED: {
    label: 'Rejected',
    short: 'Rejected',
    tone: 'danger',
    icon: 'x',
    owner: null,
    hint: 'Request closed',
  },
};

export const OFF_STATUS = {
  INITIATED: {
    label: 'Departure initiated',
    short: 'Awaiting manager',
    tone: 'info',
    icon: 'userMinus',
    owner: 'manager',
    hint: 'Confirm departure details',
  },
  RETENTION_PENDING: {
    label: 'Retention selection',
    short: 'Retention',
    tone: 'warn',
    icon: 'shield',
    owner: 'hr',
    hint: 'Choose the retention policy',
  },
  RETAINED: {
    label: 'Retention period',
    short: 'Monitoring',
    tone: 'accent',
    icon: 'clock',
    owner: 'it',
    hint: 'Mailbox monitored — closure scheduled',
  },
  AWAITING_CLOSURE: {
    label: 'Awaiting final closure',
    short: 'Closure due',
    tone: 'warn',
    icon: 'alert',
    owner: 'it',
    hint: 'Verify closure checklist',
  },
  CLOSED: {
    label: 'Closed',
    short: 'Closed',
    tone: 'neutral',
    icon: 'lock',
    owner: null,
    hint: 'Account closed',
  },
};

export const ONB_STEP_LABELS = [
  'Request submitted',
  'Manager approval',
  'IT verification',
  'Account provisioning',
  'Activation',
  'First day',
];

export const OFF_STEP_LABELS = [
  'Departure initiated',
  'Manager confirmation',
  'Retention policy',
  'Monitoring & reminders',
  'Final closure',
];

export const AUDIT_META = {
  'request.created': { label: 'Request created', tone: 'info', icon: 'userPlus' },
  'request.approved': { label: 'Request approved', tone: 'success', icon: 'check' },
  'request.rejected': { label: 'Request rejected', tone: 'danger', icon: 'x' },
  'request.changes_requested': { label: 'Changes requested', tone: 'warn', icon: 'edit' },
  'request.held': { label: 'Request put on hold', tone: 'warn', icon: 'pause' },
  'request.resumed': { label: 'Request resumed', tone: 'info', icon: 'play' },
  'request.paused': { label: 'Onboarding paused — equipment', tone: 'danger', icon: 'box' },
  'investment.created': { label: 'Investment request created', tone: 'warn', icon: 'box' },
  'investment.approved': { label: 'Investment request approved', tone: 'info', icon: 'check' },
  'investment.delivered': { label: 'Equipment delivered', tone: 'success', icon: 'truck' },
  'account.provisioned': { label: 'Account provisioned', tone: 'accent', icon: 'key' },
  'account.activated': { label: 'Account activated', tone: 'success', icon: 'checkCircle' },
  'account.suspended': { label: 'Account suspended', tone: 'warn', icon: 'lock' },
  'account.closed': { label: 'Account closed', tone: 'neutral', icon: 'lock' },
  'firstday.task': { label: 'First-day task updated', tone: 'info', icon: 'checkSquare' },
  'offboarding.initiated': { label: 'Departure initiated', tone: 'info', icon: 'userMinus' },
  'offboarding.confirmed': { label: 'Departure confirmed by manager', tone: 'success', icon: 'check' },
  'retention.selected': { label: 'Retention policy selected', tone: 'accent', icon: 'shield' },
  'equipment.returned': { label: 'Equipment return confirmed', tone: 'success', icon: 'box' },
  'handover.completed': { label: 'Handover completed', tone: 'success', icon: 'checkSquare' },
  'reminder.generated': { label: 'Reminder generated', tone: 'warn', icon: 'bell' },
  'closure.due': { label: 'Closure date reached', tone: 'warn', icon: 'calendar' },
  'access.reviewed': { label: 'Access reviewed', tone: 'info', icon: 'shield' },
  'settings.updated': { label: 'Policy settings updated', tone: 'neutral', icon: 'settings' },
};

export const FIRST_DAY_TASKS = [
  'Access your corporate account',
  'Set up your password securely',
  'Configure multi-factor authentication',
  'Review company policies',
  'Confirm equipment receipt',
  'Meet your manager',
];

export function permLabel(id) {
  const p = PERMISSION_CATALOG.find((x) => x.id === id);
  return p ? p.label : id;
}

export function equipmentLabel(id) {
  const e = EQUIPMENT_CATALOG.find((x) => x.id === id);
  return e ? e.label : id;
}
