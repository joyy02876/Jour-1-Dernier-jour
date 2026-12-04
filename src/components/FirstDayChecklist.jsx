import React from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { firstDayProgress } from '../lib/workflow.js';
import { fmtDateTime } from '../lib/dates.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import { Card, Progress, cx } from './ui.jsx';

export default function FirstDayChecklist({ employee, title = 'First-day checklist', compact = false }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const editable = state.session.role === 'employee' && state.session.employeeId === employee.id;
  const { done, total, pct } = firstDayProgress(employee);

  if (!employee.firstDayTasks) return null;

  const toggle = (task) => {
    if (!editable) return;
    act('FIRST_DAY_TOGGLE', { employeeId: employee.id, taskId: task.id });
    push(task.done ? `Reopened: ${task.label}` : `Completed: ${task.label}`, {
      tone: task.done ? 'info' : 'success',
      title: task.done ? 'Task reopened' : 'Task complete',
    });
  };

  return (
    <Card className={cx('checklist-card', compact && 'is-compact')}>
      <div className="checklist-card__head">
        <div>
          <h2>{title}</h2>
          <p>
            {done} of {total} tasks complete
          </p>
        </div>
        <div className="ring" style={{ '--pct': pct }} aria-hidden="true">
          <span>{pct}%</span>
        </div>
      </div>
      <Progress value={done} max={total} tone={pct === 100 ? 'success' : 'accent'} label="First-day checklist progress" />
      <ul className="checklist">
        {employee.firstDayTasks.map((task) => (
          <li key={task.id}>
            <button
              type="button"
              className={cx('checklist__row', task.done && 'is-done')}
              aria-pressed={task.done}
              onClick={() => toggle(task)}
              disabled={!editable}
            >
              <span className="checklist__box" aria-hidden="true">
                {task.done ? <Icon name="check" size={13} strokeWidth={3} /> : null}
              </span>
              <span className="checklist__label">{task.label}</span>
              <span className="checklist__meta">
                {task.done
                  ? task.doneAt
                    ? `Done ${fmtDateTime(task.doneAt)}`
                    : 'Done'
                  : editable
                  ? 'Mark complete'
                  : 'Pending'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!editable ? (
        <p className="checklist-card__hint">
          <Icon name="info" size={14} /> Switch to the employee's view to update this checklist.
        </p>
      ) : null}
    </Card>
  );
}
