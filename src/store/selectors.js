import { daysUntil } from '../lib/dates.js';

export function readerKey(session) {
  return session.role === 'employee' ? `employee:${session.employeeId}` : session.role;
}

export function isNotificationVisible(n, session) {
  if (!n.audience.includes(session.role)) return false;
  if (session.role === 'employee' && n.employeeId !== session.employeeId) return false;
  return true;
}

export function visibleNotifications(state) {
  return state.notifications.filter((n) => isNotificationVisible(n, state.session));
}

export function unreadCount(state) {
  const key = readerKey(state.session);
  return visibleNotifications(state).filter((n) => !n.readBy.includes(key)).length;
}

export function metrics(state, nowIso) {
  const pendingStatuses = [
    'SUBMITTED',
    'CHANGES_REQUESTED',
    'IT_REVIEW',
    'ON_HOLD',
    'PAUSED_EQUIPMENT',
    'READY_FOR_ACTIVATION',
    'PROVISIONED',
  ];
  const upcomingClosures = state.offboarding.filter((o) => {
    if (o.status !== 'RETAINED') return false;
    const d = daysUntil(o.closureDate, nowIso);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  return {
    totalEmployees: state.employees.filter((e) => e.lifecycleStatus !== 'rejected').length,
    activeAccounts: state.employees.filter(
      (e) => e.account?.status === 'active' && e.lifecycleStatus === 'active'
    ).length,
    pendingOnboarding: state.workflows.filter((w) => pendingStatuses.includes(w.status)).length,
    pausedRequests: state.workflows.filter((w) => w.status === 'PAUSED_EQUIPMENT').length,
    activeOffboarding: state.offboarding.filter((o) => o.status !== 'CLOSED').length,
    awaitingClosure: state.offboarding.filter((o) => o.status === 'AWAITING_CLOSURE').length,
    upcomingClosures,
  };
}

export function employeeById(state, id) {
  return state.employees.find((e) => e.id === id);
}

export function onboardingFor(state, employeeId) {
  return state.workflows.find((w) => w.employeeId === employeeId);
}

export function offboardingFor(state, employeeId) {
  return state.offboarding.find((o) => o.employeeId === employeeId);
}
