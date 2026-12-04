import { ONB_STATUS, OFF_STATUS, ONB_STEP_LABELS, OFF_STEP_LABELS, roleById } from './constants.js';
import { daysUntil } from './dates.js';

export const onboardingMeta = (wf) => ONB_STATUS[wf.status] || ONB_STATUS.SUBMITTED;
export const offboardingMeta = (off) => OFF_STATUS[off.status] || OFF_STATUS.INITIATED;

export function workflowEmployee(state, wf) {
  return state.employees.find((e) => e.id === wf.employeeId);
}

export function workflowsForEmployee(state, employeeId) {
  return {
    onboarding: state.workflows.filter((w) => w.type === 'onboarding' && w.employeeId === employeeId),
    offboarding: state.offboarding.filter((o) => o.employeeId === employeeId),
  };
}

export function onboardingStepIndex(status) {
  switch (status) {
    case 'SUBMITTED':
    case 'CHANGES_REQUESTED':
      return 1;
    case 'IT_REVIEW':
    case 'ON_HOLD':
    case 'PAUSED_EQUIPMENT':
      return 2;
    case 'READY_FOR_ACTIVATION':
      return 3;
    case 'PROVISIONED':
      return 4;
    case 'ACTIVE':
      return 6;
    default:
      return 1;
  }
}

export function offboardingStepIndex(status) {
  switch (status) {
    case 'INITIATED':
      return 1;
    case 'RETENTION_PENDING':
      return 2;
    case 'RETAINED':
      return 3;
    case 'AWAITING_CLOSURE':
      return 4;
    case 'CLOSED':
      return 5;
    default:
      return 1;
  }
}

export function nextAction(wf) {
  if (wf.type === 'onboarding') {
    const meta = onboardingMeta(wf);
    return {
      owner: meta.owner,
      ownerLabel: meta.owner ? roleById[meta.owner].short : 'None',
      label: meta.hint,
      deadline: wf.startDate,
    };
  }
  const meta = offboardingMeta(wf);
  return {
    owner: meta.owner,
    ownerLabel: meta.owner ? roleById[meta.owner].short : 'None',
    label: meta.hint,
    deadline: ['RETAINED', 'AWAITING_CLOSURE', 'CLOSED'].includes(wf.status) ? wf.closureDate : wf.lastWorkingDay,
  };
}

export function equipmentShortage(wf, state) {
  return (wf.equipment || []).map((item) => {
    const stockItem = state.inventory.find((i) => i.id === item.id);
    const available = stockItem ? stockItem.stock : 0;
    return { ...item, available, missing: Math.max(0, item.qty - available) };
  });
}

export function hasShortage(wf, state) {
  return equipmentShortage(wf, state).some((i) => i.missing > 0);
}

export function canResumePaused(wf, state) {
  if (!wf.pause) return false;
  return wf.pause.missingEquipment.every((item) => {
    const stockItem = state.inventory.find((i) => i.id === item.id);
    return (stockItem?.stock || 0) >= item.qty;
  });
}

export function offboardingChecks(off, nowIso) {
  const now = new Date(nowIso).getTime();
  const managerApproval = Boolean(off.managerConfirmedAt);
  const equipmentReturned = Boolean(off.equipmentReturnedAt);
  const handoverComplete = Boolean(off.handoverCompletedAt);
  const retentionSatisfied = off.closureDate ? now >= new Date(`${off.closureDate}T00:00:00`).getTime() : false;
  const mailboxComplete = off.mailboxEnd ? now >= new Date(`${off.mailboxEnd}T00:00:00`).getTime() : false;
  return {
    managerApproval,
    equipmentReturned,
    handoverComplete,
    retentionSatisfied,
    mailboxComplete,
  };
}

export function closureBlockers(off, nowIso) {
  const checks = offboardingChecks(off, nowIso);
  const labels = {
    managerApproval: 'Manager confirmation missing',
    equipmentReturned: 'Equipment return not confirmed',
    handoverComplete: 'Handover not completed',
    retentionSatisfied: 'Retention period not finished',
    mailboxComplete: 'Mailbox monitoring not complete',
  };
  return Object.entries(checks)
    .filter(([, ok]) => !ok)
    .map(([key]) => labels[key]);
}

export function canCloseAccount(off, nowIso) {
  return off.status === 'AWAITING_CLOSURE' && closureBlockers(off, nowIso).length === 0;
}

export const isOnboardingActive = (status) =>
  ['SUBMITTED', 'CHANGES_REQUESTED', 'IT_REVIEW', 'ON_HOLD', 'PAUSED_EQUIPMENT', 'READY_FOR_ACTIVATION', 'PROVISIONED'].includes(status);

export const isOffboardingActive = (status) =>
  ['INITIATED', 'RETENTION_PENDING', 'RETAINED', 'AWAITING_CLOSURE'].includes(status);

export function lifecycleLabel(employee) {
  switch (employee.lifecycleStatus) {
    case 'onboarding':
      return 'Onboarding in progress';
    case 'rejected':
      return 'Request rejected';
    case 'provisioned':
      return 'Provisioned — not yet active';
    case 'active':
      return 'Active account';
    case 'offboarding':
      return 'Departure in progress';
    case 'closed':
      return 'Account closed';
    default:
      return 'Unknown';
  }
}

export function firstDayProgress(employee) {
  const tasks = employee.firstDayTasks || [];
  const done = tasks.filter((t) => t.done).length;
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

export function roleQueue(state, role, nowIso) {
  const items = [];
  for (const wf of state.workflows) {
    const n = nextAction(wf);
    if (n.owner === role && wf.status !== 'ACTIVE' && wf.status !== 'REJECTED') {
      const emp = workflowEmployee(state, wf);
      const d = daysUntil(n.deadline, nowIso);
      items.push({
        id: wf.id,
        type: 'onboarding',
        title: emp ? `${emp.name} · onboarding` : 'Onboarding',
        sub: n.label,
        status: wf.status,
        deadline: n.deadline,
        overdue: d !== null && d < 0,
        link: `/workflows/${wf.id}`,
        priority: wf.status === 'PAUSED_EQUIPMENT' || (d !== null && d < 0) ? 'urgent' : 'normal',
      });
    }
  }
  for (const off of state.offboarding) {
    const n = nextAction({ ...off, type: 'offboarding' });
    if (n.owner === role && off.status !== 'CLOSED') {
      const emp = state.employees.find((e) => e.id === off.employeeId);
      const d = daysUntil(n.deadline, nowIso);
      items.push({
        id: off.id,
        type: 'offboarding',
        title: emp ? `${emp.name} · departure` : 'Departure',
        sub: n.label,
        status: off.status,
        deadline: n.deadline,
        overdue: d !== null && d < 0,
        link: `/workflows/${off.id}`,
        priority: off.status === 'AWAITING_CLOSURE' || (d !== null && d < 0) ? 'urgent' : 'normal',
      });
    }
  }
  if (role === 'it') {
    for (const inv of state.investments) {
      if (inv.status !== 'DELIVERED') {
        const emp = state.employees.find((e) => e.id === inv.employeeId);
        items.push({
          id: inv.id,
          type: 'investment',
          title: `${inv.id} · ${emp ? emp.name : 'Equipment'}`,
          sub: inv.status === 'SUBMITTED' ? 'Approve equipment investment' : 'Mark equipment as delivered',
          status: inv.status,
          deadline: inv.expectedDate,
          overdue: false,
          link: `/workflows/${inv.workflowId}`,
          priority: 'urgent',
        });
      }
    }
  }
  return items.sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'urgent' ? -1 : 1));
}

export function remindersFor(off) {
  return [...(off.reminders || [])].sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
}

export function needsAttention(state, nowIso) {
  const items = [];
  for (const wf of state.workflows) {
    if (wf.status === 'PAUSED_EQUIPMENT') {
      const emp = state.employees.find((e) => e.id === wf.employeeId);
      items.push({
        id: `att-${wf.id}`,
        severity: 'danger',
        title: 'Onboarding paused — equipment unavailable',
        body: `${emp?.name || 'Employee'} · ${wf.pause?.missingEquipment.map((m) => m.label).join(', ') || 'Equipment missing'}`,
        link: `/workflows/${wf.id}`,
        cta: 'Review pause',
      });
    }
    if (wf.status === 'SUBMITTED' || wf.status === 'IT_REVIEW' || wf.status === 'READY_FOR_ACTIVATION' || wf.status === 'PROVISIONED') {
      const emp = state.employees.find((e) => e.id === wf.employeeId);
      const n = nextAction(wf);
      const d = daysUntil(n.deadline, nowIso);
      if (d !== null && d <= 3) {
        items.push({
          id: `due-${wf.id}`,
          severity: d < 0 ? 'danger' : 'warn',
          title: d < 0 ? 'Start date passed before activation' : 'Activation deadline approaching',
          body: `${emp?.name || 'Employee'} · start date ${wf.startDate}`,
          link: `/workflows/${wf.id}`,
          cta: 'Open workflow',
        });
      }
    }
  }
  for (const off of state.offboarding) {
    if (off.status === 'CLOSED') continue;
    const emp = state.employees.find((e) => e.id === off.employeeId);
    const d = daysUntil(off.closureDate, nowIso);
    if (off.status === 'AWAITING_CLOSURE') {
      items.push({
        id: `closure-${off.id}`,
        severity: 'danger',
        title: 'Account closure overdue or due',
        body: `${emp?.name || 'Employee'} · scheduled ${off.closureDate}`,
        link: `/workflows/${off.id}`,
        cta: 'Verify closure',
      });
    } else if (off.status === 'RETAINED' && d !== null && d <= 7) {
      items.push({
        id: `up-${off.id}`,
        severity: 'warn',
        title: 'Scheduled account closure approaching',
        body: `${emp?.name || 'Employee'} · closes ${off.closureDate}`,
        link: `/workflows/${off.id}`,
        cta: 'Open case',
      });
    } else if (off.status === 'INITIATED' && d !== null && d <= 3) {
      items.push({
        id: `mgr-${off.id}`,
        severity: 'warn',
        title: 'Departure waiting for manager confirmation',
        body: `${emp?.name || 'Employee'} · last day ${off.lastWorkingDay}`,
        link: `/workflows/${off.id}`,
        cta: 'Open case',
      });
    }
  }
  return items;
}

export function onboardingDistribution(state) {
  const groups = [
    { key: 'submitted', label: 'Submitted', statuses: ['SUBMITTED', 'CHANGES_REQUESTED'], tone: 'info' },
    { key: 'it', label: 'IT review / hold', statuses: ['IT_REVIEW', 'ON_HOLD'], tone: 'accent' },
    { key: 'paused', label: 'Paused — equipment', statuses: ['PAUSED_EQUIPMENT'], tone: 'danger' },
    { key: 'ready', label: 'Ready / provisioning', statuses: ['READY_FOR_ACTIVATION', 'PROVISIONED'], tone: 'warn' },
    { key: 'active', label: 'Active', statuses: ['ACTIVE'], tone: 'success' },
    { key: 'rejected', label: 'Rejected', statuses: ['REJECTED'], tone: 'neutral' },
  ];
  return groups.map((g) => ({
    ...g,
    count: state.workflows.filter((w) => g.statuses.includes(w.status)).length,
  }));
}
