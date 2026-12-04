import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { ROLE_LIST, roleById } from '../lib/constants.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import { Avatar, cx } from './ui.jsx';

export default function RoleSwitcher() {
  const { state, act } = useStore();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  const currentRole = roleById[state.session.role];
  const employee = state.employees.find((e) => e.id === state.session.employeeId);
  const personaName = state.session.role === 'employee' ? employee?.name || 'Employee' : currentRole.person;
  const personaMeta = state.session.role === 'employee' ? employee?.title || 'Self-service' : currentRole.label;

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const chooseRole = (role) => {
    act('ROLE_SET', { role });
    setOpen(false);
    buttonRef.current?.focus();
    push(`Previewing as ${roleById[role].label}`, { tone: 'info', title: 'Role switched' });
  };

  const chooseEmployee = (id) => {
    act('EMPLOYEE_PERSONA_SET', { employeeId: id });
  };

  const employees = state.employees.filter((e) => ['active', 'provisioned'].includes(e.lifecycleStatus));

  return (
    <div className="role-switcher" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={cx('role-switch', open && 'is-open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar name={personaName} size="sm" />
        <span className="role-switch__meta">
          <span className="role-switch__eyebrow">Viewing as</span>
          <span className="role-switch__name">
            {personaName}
            <span className="role-switch__role"> · {personaMeta}</span>
          </span>
        </span>
        <Icon name="chevronDown" size={15} className="role-switch__chev" />
      </button>

      {open ? (
        <div className="role-menu" role="dialog" aria-label="Demo role switcher">
          <div className="role-menu__head">
            <p className="role-menu__title">Demo role switcher</p>
            <p className="role-menu__sub">Every role sees its own queue and actions. No sign-in required.</p>
          </div>
          <div className="role-menu__list" role="group" aria-label="Choose a role">
            {ROLE_LIST.map((r) => {
              const isActive = r.id === state.session.role;
              const name = r.id === 'employee' ? (employee?.name || 'Employee') : r.person;
              return (
                <button
                  key={r.id}
                  type="button"
                  className={cx('role-option', isActive && 'is-active')}
                  aria-pressed={isActive}
                  onClick={() => chooseRole(r.id)}
                >
                  <Avatar name={name} size="sm" />
                  <span className="role-option__text">
                    <span className="role-option__title">
                      {r.label}
                      <span className="role-option__person">{name}</span>
                    </span>
                    <span className="role-option__desc">{r.description}</span>
                  </span>
                  {isActive ? <Icon name="check" size={16} /> : null}
                </button>
              );
            })}
          </div>
          {state.session.role === 'employee' ? (
            <div className="role-menu__employee">
              <label htmlFor="employee-persona">Employee view</label>
              <select
                id="employee-persona"
                className="select"
                value={state.session.employeeId || ''}
                onChange={(e) => chooseEmployee(e.target.value)}
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.title}
                  </option>
                ))}
              </select>
              <p className="role-menu__hint">Switch employee to preview another person's checklist or departure.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
