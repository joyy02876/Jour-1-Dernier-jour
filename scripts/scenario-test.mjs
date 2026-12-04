import assert from 'node:assert/strict';
import { reducer } from '../src/store/reducer.js';
import { buildSeed } from '../src/store/seed.js';
import { closureBlockers, canResumePaused } from '../src/lib/workflow.js';

const DAY = 86400000;
const BASE = Date.UTC(2026, 11, 4, 9, 0, 0);
const at = (days = 0, hours = 0) => new Date(BASE + days * DAY + hours * 3600000).toISOString();
const dateAt = (days = 0) => new Date(BASE + days * DAY).toISOString().slice(0, 10);

let state = buildSeed(BASE);
const run = (now, type, payload = {}) => {
  state = reducer(state, { type, now, ...payload });
  return state;
};
const wf = (id) => state.workflows.find((w) => w.id === id);
const off = (id) => state.offboarding.find((o) => o.id === id);
const emp = (id) => state.employees.find((e) => e.id === id);
const setRole = (role, employeeId) => run(at(), 'ROLE_SET', { role, ...(employeeId ? { employeeId } : {}) });

const checks = [];
const ok = (name) => checks.push(name);

// ---------- Scenario A: full onboarding ----------
setRole('hr');
const before = state.employees.length;
run(at(), 'ONBOARDING_CREATE', {
  data: {
    name: 'Anna Keller',
    email: 'anna.keller@flaktgroup.example',
    title: 'Controls Engineer',
    department: 'Engineering',
    country: 'Germany',
    office: 'Munich',
    manager: 'Henrik Sørensen',
    employmentType: 'Permanent',
    startDate: dateAt(12),
    equipment: ['dell7440', 'mon27', 'headset'],
    permissions: ['m365', 'slack', 'jira'],
    notes: 'Needs a Windows workstation.',
  },
});
const newWf = state.workflows.find((w) => w.employeeId === state.employees[state.employees.length - 1].id);
assert.equal(newWf.status, 'SUBMITTED');
assert.equal(state.employees.length, before + 1);
assert.equal(state.audit[0].action, 'request.created');
assert.ok(state.notifications[0].audience.includes('manager'));
ok('A1 HR creates request → SUBMITTED, audit + manager notification');

setRole('manager');
run(at(), 'ONB_MANAGER_APPROVE', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'IT_REVIEW');
assert.ok(wf(newWf.id).managerApprovedAt);
ok('A2 Manager approves → IT_REVIEW');

setRole('it');
run(at(), 'ONB_PROVISION', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'IT_REVIEW', 'IT cannot provision before verification');
run(at(), 'ONB_ACTIVATE', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'IT_REVIEW', 'IT cannot activate before provisioning');
ok('A3 Mandatory steps cannot be skipped');

run(at(), 'ONB_IT_PAUSE', {
  workflowId: newWf.id,
  missing: [{ id: 'dell7440', qty: 1 }],
  reason: 'Dell Latitude 7440 out of stock in Munich.',
  expectedDate: dateAt(10),
  responsibleDepartment: 'Procurement',
});
assert.equal(wf(newWf.id).status, 'PAUSED_EQUIPMENT');
assert.ok(wf(newWf.id).pause.missingEquipment.length === 1);
const inv = state.investments.find((i) => i.workflowId === newWf.id);
assert.ok(inv && inv.status === 'SUBMITTED');
run(at(), 'ONB_IT_APPROVE', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'PAUSED_EQUIPMENT', 'cannot approve while paused');
ok('A4 Equipment missing → PAUSED + investment request; approval blocked');

run(at(), 'INVESTMENT_DELIVER', { investmentId: inv.id });
assert.equal(state.investments.find((i) => i.id === inv.id).status, 'SUBMITTED', 'delivery requires approval');
run(at(), 'INVESTMENT_APPROVE', { investmentId: inv.id });
assert.equal(state.investments.find((i) => i.id === inv.id).status, 'APPROVED');
const stockBefore = state.inventory.find((i) => i.id === 'dell7440').stock;
run(at(1), 'INVESTMENT_DELIVER', { investmentId: inv.id });
assert.equal(state.investments.find((i) => i.id === inv.id).status, 'DELIVERED');
assert.equal(state.inventory.find((i) => i.id === 'dell7440').stock, stockBefore + 1);
assert.equal(wf(newWf.id).status, 'IT_REVIEW', 'resumes from paused stage without restarting');
ok('A5 Investment approved + delivered → stock restocked, workflow resumes at IT review');

run(at(1), 'ONB_IT_APPROVE', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'READY_FOR_ACTIVATION');
assert.equal(state.inventory.find((i) => i.id === 'dell7440').stock, stockBefore, 'equipment reserved');
ok('A6 IT verification approves and reserves equipment');

run(at(1), 'ONB_PROVISION', { workflowId: newWf.id });
const employee = emp(wf(newWf.id).employeeId);
assert.equal(wf(newWf.id).status, 'PROVISIONED');
assert.ok(employee.account.username);
assert.match(employee.account.invitationCode, /^LFLN-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
ok('A7 Account provisioned with simulated invitation code');

run(at(1), 'ONB_ACTIVATE', { workflowId: newWf.id });
assert.equal(wf(newWf.id).status, 'ACTIVE');
assert.equal(emp(employee.id).lifecycleStatus, 'active');
assert.equal(emp(employee.id).firstDayTasks.length, 6);
assert.equal(state.session.employeeId, employee.id);
ok('A8 Account activated + first-day checklist generated');

const fd = emp(employee.id).firstDayTasks[0];
run(at(1), 'FIRST_DAY_TOGGLE', { employeeId: employee.id, taskId: fd.id });
assert.equal(emp(employee.id).firstDayTasks[0].done, true);
ok('A9 Employee completes a first-day task');

// ---------- Scenario B: rejection retains reason ----------
setRole('hr');
run(at(2), 'ONBOARDING_CREATE', {
  data: {
    name: 'Ben Silva',
    email: 'ben.silva@flaktgroup.example',
    title: 'Planner',
    department: 'Operations',
    country: 'Portugal',
    office: 'Lisbon',
    manager: 'Henrik Sørensen',
    startDate: dateAt(20),
    equipment: ['mba13'],
    permissions: ['m365'],
  },
});
const benWf = state.workflows[0];
setRole('manager');
run(at(2), 'ONB_MANAGER_REJECT', { workflowId: benWf.id, reason: '' });
assert.equal(wf(benWf.id).status, 'SUBMITTED', 'rejection requires a reason');
run(at(2), 'ONB_MANAGER_REJECT', { workflowId: benWf.id, reason: 'Role on hold.' });
assert.equal(wf(benWf.id).status, 'REJECTED');
assert.equal(wf(benWf.id).rejection.reason, 'Role on hold.');
assert.equal(emp(benWf.employeeId).lifecycleStatus, 'rejected');
ok('B1 Rejection requires + retains a reason');

// ---------- Scenario C: offboarding with retention, reminders, closure ----------
setRole('hr');
run(at(2), 'OFFBOARDING_CREATE', {
  employeeId: employee.id,
  lastWorkingDay: dateAt(0),
  reason: 'Relocation',
  retentionPreference: 'standard',
  instructions: 'Return badge at reception.',
});
const newOff = state.offboarding[0];
assert.equal(newOff.status, 'INITIATED');
setRole('it');
run(at(2), 'OFF_RETENTION_SET', { offId: newOff.id, option: 'standard' });
assert.equal(off(newOff.id).status, 'INITIATED', 'retention requires manager confirmation');
setRole('manager');
run(at(2), 'OFF_MANAGER_CONFIRM', { offId: newOff.id, note: 'Handover plan agreed.' });
assert.equal(off(newOff.id).status, 'RETENTION_PENDING');
setRole('hr');
run(at(2), 'OFF_RETENTION_SET', { offId: newOff.id, option: 'extended', reason: 'Legal hold', authorizedBy: '' });
assert.equal(off(newOff.id).status, 'RETENTION_PENDING', 'extended needs authorization');
run(at(2), 'OFF_RETENTION_SET', {
  offId: newOff.id,
  option: 'extended',
  reason: 'Legal hold — external counsel may need mailbox evidence.',
  authorizedBy: 'Legal / DPO',
});
const offObj = off(newOff.id);
assert.equal(offObj.status, 'RETAINED');
assert.equal(offObj.closureDate, dateAt(90));
assert.equal(offObj.mailboxEnd, dateAt(30));
assert.equal(offObj.reminders.length, 4);
assert.equal(emp(employee.id).account.status, 'suspended');
ok('C1 Manager confirm + extended retention validation → RETAINED with dates & reminders');

setRole('it');
run(at(2), 'OFF_CLOSE', { offId: newOff.id });
assert.equal(off(newOff.id).status, 'RETAINED', 'cannot close before retention + checks');
setRole('manager');
run(at(2), 'OFF_SET_RETURN', { offId: newOff.id, value: true });
run(at(2), 'OFF_SET_HANDOVER', { offId: newOff.id, value: true });
setRole('it');
run(at(2), 'OFF_SEND_REMINDER', { offId: newOff.id });
assert.ok(state.notifications[0].type === 'reminder');
ok('C2 Manual reminder generated with audience IT/Manager/HR');

run(at(91), 'SWEEP');
assert.equal(off(newOff.id).status, 'AWAITING_CLOSURE');
assert.ok(off(newOff.id).reminders.every((r) => r.sentAt));
assert.equal(closureBlockers(off(newOff.id), at(91)).length, 0);
run(at(91), 'OFF_CLOSE', { offId: newOff.id });
assert.equal(off(newOff.id).status, 'CLOSED');
assert.equal(emp(employee.id).lifecycleStatus, 'closed');
assert.equal(emp(employee.id).account.status, 'closed');
assert.ok(off(newOff.id).closureSummary.checks.retentionSatisfied);
ok('C3 Automated reminders on dates + final closure after all checks');

// ---------- Existing seeded paused case resumes ----------
setRole('it');
const seededInv = state.investments.find((i) => i.id === 'INV-3001');
assert.equal(wf('ONB-2042').status, 'PAUSED_EQUIPMENT');
state = reducer(state, { type: 'INVESTMENT_APPROVE', now: at(2), investmentId: seededInv.id });
state = reducer(state, { type: 'INVESTMENT_DELIVER', now: at(2), investmentId: seededInv.id });
assert.equal(wf('ONB-2042').status, 'IT_REVIEW');
assert.ok(canResumePaused(wf('ONB-2042'), state) || wf('ONB-2042').pause === null);
ok('D1 Seeded paused workflow resumes after delivery');

// ---------- Overdue seeded closure ----------
setRole('it');
assert.equal(off('OFF-3003').status, 'AWAITING_CLOSURE');
assert.ok(closureBlockers(off('OFF-3003'), at()).length > 0);
state = reducer(state, { type: 'OFF_CLOSE', now: at(), offId: 'OFF-3003' });
assert.equal(off('OFF-3003').status, 'AWAITING_CLOSURE', 'blocked closure stays blocked');
ok('D2 Overdue closure correctly blocked by missing confirmations');

console.log(`\n✔ ${checks.length} workflow checks passed`);
for (const line of checks) console.log(`  · ${line}`);
console.log(`\nAudit entries: ${state.audit.length} · Notifications: ${state.notifications.length}`);
