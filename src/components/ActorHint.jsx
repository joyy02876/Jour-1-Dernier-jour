import React from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { roleById } from '../lib/constants.js';
import { useToast } from './Toast.jsx';
import { Button, Callout } from './ui.jsx';

export function ViewAsButton({ role, employeeId, children, size = 'sm', variant = 'secondary' }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const person =
    role === 'employee'
      ? state.employees.find((e) => e.id === employeeId)?.name || 'Employee'
      : roleById[role]?.person;
  return (
    <Button
      variant={variant}
      size={size}
      icon="refresh"
      onClick={() => {
        if (role === 'employee' && employeeId) act('EMPLOYEE_PERSONA_SET', { employeeId });
        act('ROLE_SET', { role });
        push(`Now previewing as ${person} — ${roleById[role].label}.`, { tone: 'info', title: 'Role switched' });
      }}
    >
      {children || `View as ${roleById[role]?.short || role}`}
    </Button>
  );
}

export function WaitingNotice({ owner, employeeId, title = 'Waiting for the next actor', note, children }) {
  const { state } = useStore();
  if (!owner) {
    return (
      <Callout tone="success" icon="checkCircle" title="No action required">
        This step is complete. {children}
      </Callout>
    );
  }
  const role = roleById[owner];
  const person = owner === 'employee' ? state.employees.find((e) => e.id === employeeId)?.name : role.person;
  return (
    <Callout
      tone="info"
      icon="lock"
      title={title}
      action={<ViewAsButton role={owner} employeeId={employeeId} />}
    >
      <p>
        Next action belongs to <strong>{person}</strong> ({role.label}).{note ? ` ${note}` : ''}
      </p>
      {children}
    </Callout>
  );
}
