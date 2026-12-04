import {
  DAY_MS,
  FIRST_DAY_TASKS,
  ONB_STATUS,
  OFF_STATUS,
  PERMISSION_CATALOG,
  ROLE_LIST,
} from '../lib/constants.js';
import { addDaysToDate, daysUntil, fmtDate, slugify } from '../lib/dates.js';
import { closureBlockers, equipmentShortage, offboardingChecks } from '../lib/workflow.js';
import { buildSeed } from './seed.js';

const clone = (s) => structuredClone(s);

function nextId(s, kind, prefix) {
  const n = s.meta.seq[kind]++;
  return `${prefix}-${n}`;
}

function actorInfo(s) {
  if (s.session.role === 'employee') {
    const e = s.employees.find((x) => x.id === s.session.employeeId);
    return { actor: e ? e.name : 'Employee', role: 'Employee' };
  }
  const r = ROLE_LIST.find((x) => x.id === s.session.role);
  return { actor: r ? r.person : 'LIFELINE', role: r ? r.label : 'System' };
}

function addAudit(s, now, data) {
  s.audit.unshift({
    id: nextId(s, 'audit', 'A'),
    at: now,
    ...data,
  });
}

function notify(s, now, data) {
  s.notifications.unshift({
    id: nextId(s, 'notif', 'N'),
    at: now,
    readBy: [],
    ...data,
  });
}

function findEmp(s, id) {
  return s.employees.find((e) => e.id === id);
}

function findWf(s, id) {
  return s.workflows.find((w) => w.id === id);
}

function findOff(s, id) {
  return s.offboarding.find((o) => o.id === id);
}

const onbLabel = (status) => ONB_STATUS[status]?.label || status;
const offLabel = (status) => OFF_STATUS[status]?.label || status;

function resolveEquipment(s, ids) {
  return [...new Set(ids)].map((id) => {
    const item = s.inventory.find((i) => i.id === id);
    return { id, label: item ? item.label : id, qty: 1 };
  });
}

function setOnbStatus(wf, status, now) {
  wf.status = status;
  wf.stageEnteredAt = now;
}

function setOffStatus(off, status, now) {
  off.status = status;
  off.stageEnteredAt = now;
}

function reminderPriority(daysLeft) {
  if (daysLeft <= 3) return 'urgent';
  if (daysLeft <= 7) return 'action';
  return 'info';
}

function sendClosureReminder(s, now, off, { manual = false } = {}) {
  const emp = findEmp(s, off.employeeId);
  const daysLeft = daysUntil(off.closureDate, now);
  const blockers = closureBlockers(off, now);
  const timing =
    daysLeft === 0 ? 'today' : daysLeft < 0 ? `${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} overdue` : `in ${daysLeft} days`;
  notify(s, now, {
    priority: reminderPriority(daysLeft),
    audience: ['it', 'manager', 'hr'],
    title: daysLeft < 0 ? `Account closure overdue — ${emp.name}` : `Account closure reminder — ${emp.name}`,
    body: `Scheduled closure ${fmtDate(off.closureDate)} (${timing}). ${
      blockers.length ? `Outstanding: ${blockers.join('; ')}.` : 'All checks complete — closure can be confirmed.'
    }`,
    link: `/workflows/${off.id}`,
    employeeId: emp.id,
    type: 'reminder',
  });
  addAudit(s, now, {
    ...(manual ? actorInfo(s) : { actor: 'LIFELINE automation', role: 'System' }),
    action: 'reminder.generated',
    detail: `${manual ? 'Manual reminder' : 'Automated reminder'} → IT, Manager, HR · scheduled closure ${off.closureDate}`,
    employeeId: emp.id,
    employeeName: emp.name,
    workflowId: off.id,
    from: null,
    to: null,
  });
}

function scheduleReminders(off, leadDays) {
  const unique = [...new Set(leadDays)].filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => b - a);
  off.reminders = unique.map((d, i) => ({
    id: `${off.id}-R${i + 1}`,
    daysBefore: d,
    dueAt: addDaysToDate(off.closureDate, -d),
    sentAt: null,
  }));
}

function buildOnboardingRecord(s, now, data) {
  const email = (data.email || '').trim();
  const name = (data.name || '').trim();
  if (!name || !email || !data.department || !data.country || !data.startDate) return null;

  const empId = nextId(s, 'emp', 'emp');
  const wfId = nextId(s, 'onb', 'ONB');
  const employee = {
    id: empId,
    name,
    title: data.title || 'Employee',
    department: data.department,
    country: data.country,
    office: data.office || '',
    manager: data.manager || 'Henrik Sørensen',
    employmentType: data.employmentType || 'Permanent',
    email,
    startDate: data.startDate,
    lifecycleStatus: 'onboarding',
    firstDayTasks: null,
    createdAt: now,
    notes: data.notes || '',
    account: null,
  };
  const wf = {
    id: wfId,
    type: 'onboarding',
    employeeId: empId,
    status: 'SUBMITTED',
    createdAt: now,
    stageEnteredAt: now,
    createdBy: actorInfo(s).actor,
    managerApprovedAt: null,
    itVerifiedAt: null,
    rejection: null,
    changeNote: null,
    pause: null,
    pauses: [],
    investmentId: null,
    startDate: data.startDate,
    equipment: resolveEquipment(s, data.equipment || []),
    permissions: [...new Set(data.permissions || [])],
    notes: data.notes || '',
    provisioning: null,
    activation: null,
  };
  s.employees.push(employee);
  s.workflows.unshift(wf);

  addAudit(s, now, {
    ...actorInfo(s),
    action: 'request.created',
    detail: `Onboarding request submitted for ${name}`,
    employeeId: empId,
    employeeName: name,
    workflowId: wfId,
    from: null,
    to: onbLabel('SUBMITTED'),
  });
  notify(s, now, {
    priority: 'action',
    audience: ['manager'],
    title: `Onboarding approval needed: ${name}`,
    body: `${employee.title} · ${employee.department} · starts ${fmtDate(data.startDate)}.`,
    link: `/workflows/${wfId}`,
    employeeId: empId,
    type: 'approval',
  });
  return { employee, wf };
}

export function reducer(state, action) {
  switch (action.type) {
    case 'ROLE_SET': {
      if (!ROLE_LIST.some((r) => r.id === action.role)) return state;
      const s = clone(state);
      s.session.role = action.role;
      if (action.role === 'employee' && !findEmp(s, s.session.employeeId)) {
        s.session.employeeId = s.employees.find((e) => e.lifecycleStatus === 'active')?.id || null;
      }
      return s;
    }

    case 'EMPLOYEE_PERSONA_SET': {
      const emp = findEmp(state, action.employeeId);
      if (!emp) return state;
      const s = clone(state);
      s.session.employeeId = action.employeeId;
      return s;
    }

    case 'ONBOARDING_CREATE': {
      const s = clone(state);
      const created = buildOnboardingRecord(s, action.now, action.data || {});
      return created ? s : state;
    }

    case 'ONBOARDING_RESUBMIT': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'CHANGES_REQUESTED') return state;
      const data = action.data || {};
      if (!data.name?.trim() || !data.email?.trim() || !data.department || !data.country || !data.startDate) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      const from = onbLabel(w.status);
      Object.assign(emp, {
        name: data.name.trim(),
        title: data.title || emp.title,
        department: data.department,
        country: data.country,
        office: data.office || '',
        manager: data.manager || emp.manager,
        employmentType: data.employmentType || emp.employmentType,
        email: data.email.trim(),
        startDate: data.startDate,
        notes: data.notes || '',
      });
      Object.assign(w, {
        status: 'SUBMITTED',
        stageEnteredAt: action.now,
        equipment: resolveEquipment(s, data.equipment || []),
        permissions: [...new Set(data.permissions || [])],
        startDate: data.startDate,
        notes: data.notes || '',
        changeNote: null,
      });
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.created',
        detail: 'Request updated and resubmitted after manager feedback',
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from,
        to: onbLabel('SUBMITTED'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['manager'],
        title: `Onboarding resubmitted: ${emp.name}`,
        body: 'HR updated the request. Your approval is required again.',
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'approval',
      });
      return s;
    }

    case 'ONB_MANAGER_APPROVE': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'SUBMITTED') return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.managerApprovedAt = action.now;
      setOnbStatus(w, 'IT_REVIEW', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.approved',
        detail: 'Manager approved the onboarding request',
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('SUBMITTED'),
        to: onbLabel('IT_REVIEW'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['it'],
        title: `IT review ready: ${emp.name}`,
        body: 'Manager approved. Verify equipment availability and access permissions.',
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'review',
      });
      return s;
    }

    case 'ONB_MANAGER_REJECT': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'SUBMITTED' || !action.reason?.trim()) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.rejection = { ...actorInfo(s), reason: action.reason.trim(), at: action.now };
      w.changeNote = null;
      setOnbStatus(w, 'REJECTED', action.now);
      emp.lifecycleStatus = 'rejected';
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.rejected',
        detail: action.reason.trim(),
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('SUBMITTED'),
        to: onbLabel('REJECTED'),
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['hr'],
        title: `Onboarding request rejected: ${emp.name}`,
        body: `${actorInfo(s).actor}: ${action.reason.trim()}`,
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'rejection',
      });
      return s;
    }

    case 'ONB_MANAGER_CHANGES': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'SUBMITTED' || !action.note?.trim()) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.changeNote = action.note.trim();
      setOnbStatus(w, 'CHANGES_REQUESTED', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.changes_requested',
        detail: action.note.trim(),
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('SUBMITTED'),
        to: onbLabel('CHANGES_REQUESTED'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['hr'],
        title: `Changes requested: ${emp.name}`,
        body: action.note.trim(),
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'changes',
      });
      return s;
    }

    case 'ONB_IT_APPROVE': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'IT_REVIEW') return state;
      if (equipmentShortage(wf, state).some((i) => i.missing > 0)) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      for (const item of w.equipment) {
        const stockItem = s.inventory.find((i) => i.id === item.id);
        if (stockItem) stockItem.stock -= item.qty;
      }
      w.itVerifiedAt = action.now;
      setOnbStatus(w, 'READY_FOR_ACTIVATION', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'access.reviewed',
        detail: 'Equipment reserved and access permissions verified',
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('IT_REVIEW'),
        to: onbLabel('READY_FOR_ACTIVATION'),
      });
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.approved',
        detail: 'IT verification approved',
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('IT_REVIEW'),
        to: onbLabel('READY_FOR_ACTIVATION'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['it'],
        title: `Ready to provision: ${emp.name}`,
        body: 'Equipment reserved. Provision the account when ready.',
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'provisioning',
      });
      return s;
    }

    case 'ONB_IT_REJECT': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'IT_REVIEW' || !action.reason?.trim()) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.rejection = { ...actorInfo(s), reason: action.reason.trim(), at: action.now };
      setOnbStatus(w, 'REJECTED', action.now);
      emp.lifecycleStatus = 'rejected';
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.rejected',
        detail: action.reason.trim(),
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('IT_REVIEW'),
        to: onbLabel('REJECTED'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['hr', 'manager'],
        title: `Onboarding rejected by IT: ${emp.name}`,
        body: action.reason.trim(),
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'rejection',
      });
      return s;
    }

    case 'ONB_IT_HOLD': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'IT_REVIEW' || !action.reason?.trim()) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.holdReason = action.reason.trim();
      setOnbStatus(w, 'ON_HOLD', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.held',
        detail: action.reason.trim(),
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('IT_REVIEW'),
        to: onbLabel('ON_HOLD'),
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['hr', 'manager'],
        title: `Onboarding on hold: ${emp.name}`,
        body: action.reason.trim(),
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'hold',
      });
      return s;
    }

    case 'ONB_IT_RESUME': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'ON_HOLD') return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      w.holdReason = null;
      setOnbStatus(w, 'IT_REVIEW', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.resumed',
        detail: 'IT verification resumed',
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('ON_HOLD'),
        to: onbLabel('IT_REVIEW'),
      });
      return s;
    }

    case 'ONB_IT_PAUSE': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'IT_REVIEW') return state;
      const missing = (action.missing || []).filter((m) => m && m.id);
      if (!missing.length || !action.reason?.trim() || !action.expectedDate) return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      const invId = nextId(s, 'inv', 'INV');
      const missingEquipment = missing.map((m) => {
        const req = w.equipment.find((e) => e.id === m.id);
        const stock = s.inventory.find((i) => i.id === m.id);
        return {
          id: m.id,
          label: req ? req.label : stock ? stock.label : m.id,
          qty: Math.max(1, m.qty || 1),
        };
      });
      w.pause = {
        reason: action.reason.trim(),
        missingEquipment,
        expectedResolution: action.expectedDate,
        responsibleDepartment: action.responsibleDepartment || 'Procurement',
        responsiblePerson: 'Marc Dubois',
        pausedAt: action.now,
        investmentId: invId,
      };
      w.investmentId = invId;
      setOnbStatus(w, 'PAUSED_EQUIPMENT', action.now);
      s.investments.unshift({
        id: invId,
        workflowId: w.id,
        employeeId: emp.id,
        equipment: missingEquipment.map((m) => ({ ...m })),
        reason: action.reason.trim(),
        department: action.responsibleDepartment || 'Procurement',
        requestedBy: actorInfo(s).actor,
        requestedAt: action.now,
        expectedDate: action.expectedDate,
        status: 'SUBMITTED',
        approvedAt: null,
        deliveredAt: null,
        notes: action.notes || '',
      });
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'request.paused',
        detail: `${missingEquipment.map((m) => m.label).join(', ')} unavailable — ${action.reason.trim()}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('IT_REVIEW'),
        to: onbLabel('PAUSED_EQUIPMENT'),
      });
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'investment.created',
        detail: `${invId} · ${missingEquipment.map((m) => m.label).join(', ')} · ${action.responsibleDepartment || 'Procurement'}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: null,
        to: 'Submitted',
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['it', 'hr'],
        title: `Onboarding paused — equipment unavailable`,
        body: `${emp.name}: ${missingEquipment.map((m) => m.label).join(', ')}. Investment request ${invId} created.`,
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'pause',
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['it'],
        title: `Investment request ${invId} awaiting approval`,
        body: `${missingEquipment.map((m) => m.label).join(', ')} · ${action.responsibleDepartment || 'Procurement'}.`,
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'investment',
      });
      return s;
    }

    case 'INVESTMENT_APPROVE': {
      const inv = state.investments.find((i) => i.id === action.investmentId);
      if (!inv || inv.status !== 'SUBMITTED') return state;
      const s = clone(state);
      const i = s.investments.find((x) => x.id === inv.id);
      i.status = 'APPROVED';
      i.approvedAt = action.now;
      const emp = findEmp(s, i.employeeId);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'investment.approved',
        detail: `${i.id} approved · ${i.department}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: i.workflowId,
        from: 'Submitted',
        to: 'Approved',
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['it', 'hr'],
        title: `Investment request ${i.id} approved`,
        body: 'Awaiting delivery to the depot. Onboarding remains paused until equipment arrives.',
        link: `/workflows/${i.workflowId}`,
        employeeId: i.employeeId,
        type: 'investment',
      });
      return s;
    }

    case 'INVESTMENT_DELIVER': {
      const inv = state.investments.find((i) => i.id === action.investmentId);
      if (!inv || !['APPROVED', 'SUBMITTED'].includes(inv.status)) return state;
      if (inv.status === 'SUBMITTED') return state;
      const s = clone(state);
      const i = s.investments.find((x) => x.id === inv.id);
      i.status = 'DELIVERED';
      i.deliveredAt = action.now;
      for (const item of i.equipment) {
        const stockItem = s.inventory.find((x) => x.id === item.id);
        if (stockItem) stockItem.stock += item.qty;
      }
      const w = findWf(s, i.workflowId);
      const emp = findEmp(s, i.employeeId);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'investment.delivered',
        detail: `${i.id} · equipment received and added to inventory`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: i.workflowId,
        from: 'Approved',
        to: 'Delivered',
      });
      if (w && w.status === 'PAUSED_EQUIPMENT') {
        if (w.pause) w.pauses = [...(w.pauses || []), { ...w.pause, resumedAt: action.now }];
        w.pause = null;
        setOnbStatus(w, 'IT_REVIEW', action.now);
        addAudit(s, action.now, {
          ...actorInfo(s),
          action: 'request.resumed',
          detail: 'Equipment available — onboarding resumed at IT verification',
          employeeId: emp.id,
          employeeName: emp.name,
          workflowId: w.id,
          from: onbLabel('PAUSED_EQUIPMENT'),
          to: onbLabel('IT_REVIEW'),
        });
        notify(s, action.now, {
          priority: 'action',
          audience: ['it', 'hr', 'manager'],
          title: `Equipment delivered — onboarding resumed`,
          body: `${emp.name}: ${i.equipment.map((e) => e.label).join(', ')} received. IT can complete verification.`,
          link: `/workflows/${w.id}`,
          employeeId: emp.id,
          type: 'delivery',
        });
      }
      return s;
    }

    case 'ONB_PROVISION': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'READY_FOR_ACTIVATION') return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      const taken = new Set(
        s.employees.filter((e) => e.account?.username).map((e) => e.account.username)
      );
      let username = slugify(emp.name) || 'employee';
      let n = 1;
      while (taken.has(username)) {
        n += 1;
        username = `${slugify(emp.name)}${n}`;
      }
      const code = `LFLN-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      emp.account = {
        username,
        email: emp.email,
        createdAt: action.now,
        activatedAt: null,
        status: 'provisioned',
        equipment: w.equipment.map((e) => ({ ...e })),
        permissions: [...w.permissions],
        invitationCode: code,
        mfa: 'required',
        suspendedAt: null,
        closedAt: null,
      };
      emp.lifecycleStatus = 'provisioned';
      w.provisioning = {
        at: action.now,
        by: actorInfo(s).actor,
        username,
        email: emp.email,
        invitationCode: code,
      };
      setOnbStatus(w, 'PROVISIONED', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'account.provisioned',
        detail: `Username ${username} · invitation code issued (simulated)`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('READY_FOR_ACTIVATION'),
        to: onbLabel('PROVISIONED'),
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['hr', 'manager'],
        title: `Account provisioned: ${emp.name}`,
        body: `Username ${username}. Activation pending IT confirmation.`,
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'provisioning',
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['employee'],
        employeeId: emp.id,
        title: 'Your LIFELINE account is ready',
        body: `Username ${username}. Your secure activation invitation is waiting — open your profile for details.`,
        link: `/directory/${emp.id}`,
        type: 'activation',
      });
      return s;
    }

    case 'ONB_ACTIVATE': {
      const wf = findWf(state, action.workflowId);
      if (!wf || wf.status !== 'PROVISIONED') return state;
      const s = clone(state);
      const w = findWf(s, wf.id);
      const emp = findEmp(s, w.employeeId);
      emp.account.activatedAt = action.now;
      emp.account.status = 'active';
      emp.account.mfa = 'enabled';
      emp.lifecycleStatus = 'active';
      const fdSeq = s.meta.seq.firstday++;
      emp.firstDayTasks = FIRST_DAY_TASKS.map((label, i) => ({
        id: `fd-${fdSeq}-${i + 1}`,
        label,
        done: false,
      }));
      w.activation = { at: action.now, by: actorInfo(s).actor };
      setOnbStatus(w, 'ACTIVE', action.now);
      s.session.employeeId = emp.id;
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'account.activated',
        detail: `Account activated · ${emp.account.email} · ${w.equipment.length} equipment item(s) assigned`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: w.id,
        from: onbLabel('PROVISIONED'),
        to: onbLabel('ACTIVE'),
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['hr', 'manager'],
        title: `Account activated: ${emp.name}`,
        body: 'Activation summary available. First-day checklist assigned to the employee.',
        link: `/workflows/${w.id}`,
        employeeId: emp.id,
        type: 'activation',
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['employee'],
        employeeId: emp.id,
        title: 'Welcome to FläktGroup — your first-day checklist is ready',
        body: 'Complete your secure sign-in, MFA setup and equipment confirmation.',
        link: `/directory/${emp.id}`,
        type: 'welcome',
      });
      return s;
    }

    case 'FIRST_DAY_TOGGLE': {
      const emp = findEmp(state, action.employeeId);
      if (!emp || !emp.firstDayTasks) return state;
      const task = emp.firstDayTasks.find((t) => t.id === action.taskId);
      if (!task) return state;
      const s = clone(state);
      const e = findEmp(s, emp.id);
      const t = e.firstDayTasks.find((x) => x.id === task.id);
      t.done = !t.done;
      t.doneAt = t.done ? action.now : null;
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'firstday.task',
        detail: `${t.done ? 'Completed' : 'Reopened'} first-day task: ${t.label}`,
        employeeId: e.id,
        employeeName: e.name,
        workflowId: null,
        from: null,
        to: null,
      });
      return s;
    }

    case 'OFFBOARDING_CREATE': {
      const emp = findEmp(state, action.employeeId);
      if (!emp || emp.lifecycleStatus !== 'active' || !action.lastWorkingDay) return state;
      if (state.offboarding.some((o) => o.employeeId === emp.id && o.status !== 'CLOSED')) return state;
      const s = clone(state);
      const e = findEmp(s, emp.id);
      const id = nextId(s, 'off', 'OFF');
      const off = {
        id,
        type: 'offboarding',
        employeeId: e.id,
        status: 'INITIATED',
        createdAt: action.now,
        stageEnteredAt: action.now,
        createdBy: actorInfo(s).actor,
        lastWorkingDay: action.lastWorkingDay,
        reason: action.reason || '',
        manager: e.manager,
        department: e.department,
        instructions: action.instructions || '',
        retentionPreference: action.retentionPreference || 'standard',
        managerConfirmedAt: null,
        managerNote: '',
        equipmentExpectedBack: true,
        handoverOwner: e.manager,
        equipmentReturnedAt: null,
        handoverCompletedAt: null,
        retentionOption: null,
        retentionDays: null,
        retentionReason: null,
        retentionAuthorizedBy: null,
        retentionDecidedAt: null,
        retentionStart: null,
        retentionEnd: null,
        mailboxMonitoringDays: null,
        mailboxEnd: null,
        closureDate: null,
        responsiblePerson: 'Marc Dubois',
        reminders: [],
        closureDueNotifiedAt: null,
        overdueNotifiedAt: null,
        closedAt: null,
        closedBy: null,
        closureSummary: null,
      };
      s.offboarding.unshift(off);
      e.lifecycleStatus = 'offboarding';
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'offboarding.initiated',
        detail: `Departure initiated · last working day ${fmtDate(action.lastWorkingDay)}`,
        employeeId: e.id,
        employeeName: e.name,
        workflowId: id,
        from: null,
        to: offLabel('INITIATED'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['manager'],
        title: `Departure confirmation needed: ${e.name}`,
        body: `Last working day ${fmtDate(action.lastWorkingDay)}. Confirm responsibilities, equipment return and handover.`,
        link: `/workflows/${id}`,
        employeeId: e.id,
        type: 'departure',
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['it', 'hr'],
        title: `Departure initiated: ${e.name}`,
        body: 'Awaiting manager confirmation before retention policy is selected.',
        link: `/workflows/${id}`,
        employeeId: e.id,
        type: 'departure',
      });
      return s;
    }

    case 'OFF_MANAGER_CONFIRM': {
      const off = findOff(state, action.offId);
      if (!off || off.status !== 'INITIATED') return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const emp = findEmp(s, o.employeeId);
      o.managerConfirmedAt = action.now;
      o.managerNote = action.note || '';
      o.equipmentExpectedBack = action.equipmentExpectedBack !== false;
      o.handoverOwner = action.handoverOwner || o.manager;
      if (action.lastWorkingDay) o.lastWorkingDay = action.lastWorkingDay;
      setOffStatus(o, 'RETENTION_PENDING', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'offboarding.confirmed',
        detail: `Last working day confirmed · handover owner ${o.handoverOwner}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: o.id,
        from: offLabel('INITIATED'),
        to: offLabel('RETENTION_PENDING'),
      });
      notify(s, action.now, {
        priority: 'action',
        audience: ['hr'],
        title: `Retention policy required: ${emp.name}`,
        body: 'Manager confirmed the departure. Select standard or extended retention.',
        link: `/workflows/${o.id}`,
        employeeId: emp.id,
        type: 'retention',
      });
      return s;
    }

    case 'OFF_RETENTION_SET': {
      const off = findOff(state, action.offId);
      if (!off || off.status !== 'RETENTION_PENDING') return state;
      const option = action.option === 'extended' ? 'extended' : 'standard';
      if (option === 'extended' && (!action.reason?.trim() || !action.authorizedBy?.trim())) return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const emp = findEmp(s, o.employeeId);
      const days = option === 'extended' ? s.settings.extendedRetentionDays : s.settings.standardRetentionDays;
      const mailboxDays = Math.min(s.settings.mailboxMonitoringDays, days);
      o.retentionOption = option;
      o.retentionDays = days;
      o.retentionReason = option === 'extended' ? action.reason.trim() : null;
      o.retentionAuthorizedBy = option === 'extended' ? action.authorizedBy.trim() : null;
      o.retentionDecidedAt = action.now;
      o.retentionStart = o.lastWorkingDay;
      o.retentionEnd = addDaysToDate(o.lastWorkingDay, days);
      o.mailboxMonitoringDays = mailboxDays;
      o.mailboxEnd = addDaysToDate(o.lastWorkingDay, mailboxDays);
      o.closureDate = o.retentionEnd;
      o.responsiblePerson = action.responsiblePerson || 'Marc Dubois';
      o.closureDueNotifiedAt = null;
      o.overdueNotifiedAt = null;
      scheduleReminders(o, s.settings.reminderLeadDays);
      if (emp.account) {
        emp.account.status = 'suspended';
        emp.account.suspendedAt = action.now;
      }
      setOffStatus(o, 'RETAINED', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'retention.selected',
        detail:
          option === 'extended'
            ? `Extended retention · ${days} days · authorized by ${o.retentionAuthorizedBy}`
            : `Standard retention · ${days} days · closure scheduled ${o.closureDate}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: o.id,
        from: offLabel('RETENTION_PENDING'),
        to: offLabel('RETAINED'),
      });
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'account.suspended',
        detail: `Mailbox-only access during ${option} retention · closure ${o.closureDate}`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: o.id,
        from: 'Active',
        to: 'Suspended',
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['it', 'manager', 'hr'],
        title: `Retention period started for ${emp.name}`,
        body: `${option === 'extended' ? 'Extended' : 'Standard'} · mailbox monitored until ${o.mailboxEnd} · scheduled closure ${o.closureDate}.`,
        link: `/workflows/${o.id}`,
        employeeId: emp.id,
        type: 'retention',
      });
      return s;
    }

    case 'OFF_SET_RETURN': {
      const off = findOff(state, action.offId);
      if (!off || !off.managerConfirmedAt || off.status === 'CLOSED') return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const emp = findEmp(s, o.employeeId);
      o.equipmentReturnedAt = action.value ? action.now : null;
      if (action.value) {
        addAudit(s, action.now, {
          ...actorInfo(s),
          action: 'equipment.returned',
          detail: 'Equipment return confirmed',
          employeeId: emp.id,
          employeeName: emp.name,
          workflowId: o.id,
          from: null,
          to: null,
        });
      }
      return s;
    }

    case 'OFF_SET_HANDOVER': {
      const off = findOff(state, action.offId);
      if (!off || !off.managerConfirmedAt || off.status === 'CLOSED') return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const emp = findEmp(s, o.employeeId);
      o.handoverCompletedAt = action.value ? action.now : null;
      if (action.value) {
        addAudit(s, action.now, {
          ...actorInfo(s),
          action: 'handover.completed',
          detail: 'Handover confirmed complete',
          employeeId: emp.id,
          employeeName: emp.name,
          workflowId: o.id,
          from: null,
          to: null,
        });
      }
      return s;
    }

    case 'OFF_SEND_REMINDER': {
      const off = findOff(state, action.offId);
      if (!off || !['RETAINED', 'AWAITING_CLOSURE'].includes(off.status)) return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const next = [...o.reminders].sort((a, b) => a.dueAt.localeCompare(b.dueAt)).find((r) => !r.sentAt);
      if (next) next.sentAt = action.now;
      sendClosureReminder(s, action.now, o, { manual: true });
      return s;
    }

    case 'OFF_CLOSE': {
      const off = findOff(state, action.offId);
      if (!off || off.status !== 'AWAITING_CLOSURE') return state;
      if (closureBlockers(off, action.now).length > 0) return state;
      const s = clone(state);
      const o = findOff(s, off.id);
      const emp = findEmp(s, o.employeeId);
      const checks = offboardingChecks(o, action.now);
      o.closedAt = action.now;
      o.closedBy = actorInfo(s).actor;
      o.closureSummary = {
        closedAt: action.now,
        closedBy: actorInfo(s).actor,
        retentionOption: o.retentionOption,
        retentionDays: o.retentionDays,
        checks,
      };
      if (emp.account) {
        emp.account.status = 'closed';
        emp.account.closedAt = action.now;
      }
      emp.lifecycleStatus = 'closed';
      setOffStatus(o, 'CLOSED', action.now);
      addAudit(s, action.now, {
        ...actorInfo(s),
        action: 'account.closed',
        detail: `Closure checklist complete · ${o.retentionOption} retention (${o.retentionDays} days)`,
        employeeId: emp.id,
        employeeName: emp.name,
        workflowId: o.id,
        from: offLabel('AWAITING_CLOSURE'),
        to: offLabel('CLOSED'),
      });
      notify(s, action.now, {
        priority: 'info',
        audience: ['hr', 'manager'],
        title: `Account closed: ${emp.name}`,
        body: 'Final closure confirmed. Retention obligations marked complete.',
        link: `/workflows/${o.id}`,
        employeeId: emp.id,
        type: 'closure',
      });
      return s;
    }

    case 'NOTIF_READ': {
      const n = state.notifications.find((x) => x.id === action.notificationId);
      if (!n) return state;
      const key =
        state.session.role === 'employee' ? `employee:${state.session.employeeId}` : state.session.role;
      if (n.readBy.includes(key)) return state;
      const s = clone(state);
      const n2 = s.notifications.find((x) => x.id === action.notificationId);
      n2.readBy.push(key);
      return s;
    }

    case 'NOTIF_READ_ALL': {
      const key =
        state.session.role === 'employee' ? `employee:${state.session.employeeId}` : state.session.role;
      const s = clone(state);
      for (const n of s.notifications) {
        const visible =
          n.audience.includes(state.session.role) &&
          (state.session.role !== 'employee' || n.employeeId === state.session.employeeId);
        if (visible && !n.readBy.includes(key)) n.readBy.push(key);
      }
      return s;
    }

    case 'SETTINGS_UPDATE': {
      const patch = action.patch || {};
      const s = clone(state);
      const st = s.settings;
      let changedPolicy = false;
      for (const key of ['standardRetentionDays', 'extendedRetentionDays', 'mailboxMonitoringDays']) {
        if (patch[key] !== undefined) {
          const value = Math.round(Number(patch[key]));
          if (Number.isFinite(value) && value >= 1 && value <= 730) {
            st[key] = value;
            changedPolicy = true;
          }
        }
      }
      if (Array.isArray(patch.reminderLeadDays)) {
        const clean = [...new Set(patch.reminderLeadDays.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 365))].sort(
          (a, b) => b - a
        );
        if (clean.length) {
          st.reminderLeadDays = clean;
          changedPolicy = true;
        }
      }
      if (patch.accessibility) {
        st.accessibility = { ...st.accessibility, ...patch.accessibility };
      }
      if (patch.appearance) {
        st.appearance = { ...st.appearance, ...patch.appearance };
      }
      if (changedPolicy) {
        addAudit(s, action.now, {
          ...actorInfo(s),
          action: 'settings.updated',
          detail: `Retention policy · standard ${st.standardRetentionDays}d · extended ${st.extendedRetentionDays}d · mailbox ${st.mailboxMonitoringDays}d · reminders T-${st.reminderLeadDays.join('/T-')}`,
          employeeId: null,
          employeeName: '—',
          workflowId: null,
          from: null,
          to: null,
        });
      }
      return s;
    }

    case 'CLOCK_ADVANCE': {
      const days = Number(action.days);
      if (!Number.isFinite(days) || days === 0) return state;
      const s = clone(state);
      s.clockOffsetMs += days * DAY_MS;
      return s;
    }

    case 'SWEEP': {
      let s = state;
      let changed = false;
      const ensure = () => {
        if (!changed) {
          s = clone(state);
          changed = true;
        }
        return s;
      };
      const now = action.now;
      for (const off of state.offboarding) {
        if (!['RETAINED', 'AWAITING_CLOSURE'].includes(off.status)) continue;
        const dueReminders = [...off.reminders]
          .filter((r) => !r.sentAt && new Date(`${r.dueAt}T00:00:00`).getTime() <= new Date(now).getTime())
          .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
        if (dueReminders.length) {
          ensure();
          const o = findOff(s, off.id);
          for (const r of dueReminders) {
            const target = o.reminders.find((x) => x.id === r.id);
            if (target && !target.sentAt) {
              target.sentAt = now;
              sendClosureReminder(s, action.now, o);
            }
          }
        }
        const due =
          off.closureDate && new Date(`${off.closureDate}T00:00:00`).getTime() <= new Date(now).getTime();
        if (due && off.status === 'RETAINED') {
          ensure();
          const o = findOff(s, off.id);
          o.closureDueNotifiedAt = now;
          setOffStatus(o, 'AWAITING_CLOSURE', now);
          const emp = findEmp(s, o.employeeId);
          addAudit(s, action.now, {
            actor: 'LIFELINE automation',
            role: 'System',
            action: 'closure.due',
            detail: 'Scheduled closure date reached',
            employeeId: emp.id,
            employeeName: emp.name,
            workflowId: o.id,
            from: offLabel('RETAINED'),
            to: offLabel('AWAITING_CLOSURE'),
          });
          notify(s, action.now, {
            priority: 'action',
            audience: ['it', 'manager', 'hr'],
            title: `Closure date reached — ${emp.name}`,
            body: 'Final closure requires every checklist item to be confirmed.',
            link: `/workflows/${o.id}`,
            employeeId: emp.id,
            type: 'closure',
          });
        }
        if (due && !off.overdueNotifiedAt) {
          const blockers = closureBlockers(off, now);
          if (blockers.length) {
            ensure();
            const o = findOff(s, off.id);
            o.overdueNotifiedAt = now;
            const emp = findEmp(s, o.employeeId);
            notify(s, action.now, {
              priority: 'urgent',
              audience: ['it', 'manager', 'hr'],
              title: `Closure blocked — ${emp.name}`,
              body: `Scheduled closure ${o.closureDate} has passed. Outstanding: ${blockers.join('; ')}.`,
              link: `/workflows/${o.id}`,
              employeeId: emp.id,
              type: 'reminder',
            });
            addAudit(s, action.now, {
              actor: 'LIFELINE automation',
              role: 'System',
              action: 'reminder.generated',
              detail: `Overdue escalation — ${blockers.join('; ')}`,
              employeeId: emp.id,
              employeeName: emp.name,
              workflowId: o.id,
              from: null,
              to: null,
            });
          }
        }
      }
      return changed ? s : state;
    }

    case 'DEMO_RESET': {
      return buildSeed(Date.now());
    }

    default:
      return state;
  }
}
