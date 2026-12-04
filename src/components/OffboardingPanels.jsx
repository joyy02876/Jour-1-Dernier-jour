import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { addDaysToDate, daysUntil, fmtDate, fmtDateTime } from '../lib/dates.js';
import { ROLE_LIST } from '../lib/constants.js';
import { closureBlockers, offboardingChecks, remindersFor } from '../lib/workflow.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import {
  Badge,
  Button,
  Callout,
  Card,
  ConfirmDialog,
  Field,
  MetaList,
  Progress,
  SectionHeader,
  Switch,
  cx,
} from './ui.jsx';
import { WaitingNotice } from './ActorHint.jsx';

function Panel({ children, className }) {
  return <Card className={cx('panel stage-panel', className)}>{children}</Card>;
}

const itAdmin = ROLE_LIST.find((r) => r.id === 'it')?.name || 'Marc Dubois';

function DayPill({ value }) {
  if (value === null || value === undefined) return <span className="muted">—</span>;
  if (value < 0) return <Badge tone="danger" icon="alert">{Math.abs(value)}d overdue</Badge>;
  if (value === 0) return <Badge tone="danger" icon="clock">Due today</Badge>;
  if (value <= 3) return <Badge tone="danger" icon="clock">In {value}d</Badge>;
  if (value <= 7) return <Badge tone="warn" icon="clock">In {value}d</Badge>;
  return <span>{value} days</span>;
}

export function ManagerConfirmPanel({ off, employee }) {
  const { act } = useStore();
  const { push } = useToast();
  const [lastDay, setLastDay] = useState(off.lastWorkingDay);
  const [handoverOwner, setHandoverOwner] = useState(off.handoverOwner || employee.manager);
  const [returnsEquipment, setReturnsEquipment] = useState(true);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (!lastDay) {
      setError('A last working day is required.');
      document.getElementById('off-last-day')?.focus();
      return;
    }
    act('OFF_MANAGER_CONFIRM', {
      offId: off.id,
      lastWorkingDay: lastDay,
      handoverOwner,
      equipmentExpectedBack: returnsEquipment,
      note: note.trim(),
    });
    push('Departure confirmed. HR can now select the retention policy.', { title: 'Manager confirmation recorded' });
  };

  return (
    <Panel>
      <SectionHeader
        title="Manager confirmation"
        sub="Confirm the last working day, equipment return and handover before retention starts."
        action={<Badge tone="warn" icon="clock">Your decision</Badge>}
      />
      <MetaList
        items={[
          { label: 'Employee', value: `${employee.name} · ${employee.title}` },
          { label: 'Department', value: employee.department },
          { label: 'Departure reason', value: off.reason || 'Not specified' },
          { label: 'Initiated', value: fmtDateTime(off.initiatedAt) },
        ]}
      />
      <div className="form mt-16">
        <div className="form-grid">
          <Field label="Last working day" htmlFor="off-last-day" required error={error}>
            <input
              id="off-last-day"
              type="date"
              className="input"
              value={lastDay}
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setLastDay(e.target.value);
                if (error) setError('');
              }}
            />
          </Field>
          <Field label="Handover owner" htmlFor="off-handover-owner" hint="Person receiving responsibilities and files.">
            <input id="off-handover-owner" className="input" value={handoverOwner} onChange={(e) => setHandoverOwner(e.target.value)} />
          </Field>
        </div>
        <Switch
          id="off-equipment-back"
          label="Company equipment expected back"
          description="Laptop, phone, badge and accessories are returned to IT."
          checked={returnsEquipment}
          onChange={setReturnsEquipment}
        />
        <Field label="Outstanding responsibilities or notes" htmlFor="off-manager-note">
          <textarea
            id="off-manager-note"
            className="textarea"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Client handover with Sales completes on the last Friday."
          />
        </Field>
      </div>
      <div className="stage-actions">
        <Button variant="primary" icon="check" onClick={submit}>Confirm departure</Button>
      </div>
    </Panel>
  );
}

export function RetentionPanel({ off, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const { standardRetentionDays, extendedRetentionDays, mailboxMonitoringDays } = state.settings;
  const [option, setOption] = useState(off.retentionPreference === 'extended' ? 'extended' : 'standard');
  const [reason, setReason] = useState('');
  const [authorizedBy, setAuthorizedBy] = useState('');
  const [errors, setErrors] = useState({});

  const days = option === 'extended' ? extendedRetentionDays : standardRetentionDays;
  const preview = useMemo(() => {
    const retentionEnd = addDaysToDate(off.lastWorkingDay, days);
    const mailboxEnd = addDaysToDate(off.lastWorkingDay, Math.min(mailboxMonitoringDays, days));
    return { retentionEnd, mailboxEnd };
  }, [off.lastWorkingDay, days, mailboxMonitoringDays]);

  const submit = () => {
    const next = {};
    if (option === 'extended' && !reason.trim()) next.reason = 'Extended retention requires a justification.';
    if (option === 'extended' && !authorizedBy.trim()) next.authorizedBy = 'Name the authorizing person (e.g. Legal / DPO).';
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`retention-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    act('OFF_RETENTION_SET', {
      offId: off.id,
      option,
      reason: reason.trim(),
      authorizedBy: authorizedBy.trim(),
      responsiblePerson: itAdmin,
    });
    push(`${option === 'extended' ? 'Extended' : 'Standard'} retention applied. Mailbox monitoring and reminders scheduled.`, {
      title: 'Retention policy selected',
    });
  };

  return (
    <Panel>
      <SectionHeader
        title="Data retention decision"
        sub="Choose how long the mailbox and data are preserved before account closure."
        action={<Badge tone="warn" icon="clock">HR action</Badge>}
      />
      <div className="radio-cards" role="radiogroup" aria-label="Retention policy">
        <label className={cx('radio-card', option === 'standard' && 'is-selected')}>
          <input type="radio" name="retention" value="standard" checked={option === 'standard'} onChange={() => setOption('standard')} />
          <span className="radio-card__head">
            <Icon name="shield" size={20} />
            <span>Standard retention</span>
            {option === 'standard' ? <Badge tone="accent">Selected</Badge> : null}
          </span>
          <span className="radio-card__days">{standardRetentionDays} days</span>
          <span className="radio-card__body">
            Company default. Mailbox monitored and account closed automatically at the end of the retention window.
          </span>
          <span className="radio-card__meta">Closure scheduled {fmtDate(preview.retentionEnd)}</span>
        </label>
        <label className={cx('radio-card', option === 'extended' && 'is-selected')}>
          <input type="radio" name="retention" value="extended" checked={option === 'extended'} onChange={() => setOption('extended')} />
          <span className="radio-card__head">
            <Icon name="lock" size={20} />
            <span>Extended retention</span>
            {option === 'extended' ? <Badge tone="accent">Selected</Badge> : null}
          </span>
          <span className="radio-card__days">{extendedRetentionDays} days</span>
          <span className="radio-card__body">
            Longer preservation for legal holds, audits or litigation. Requires a written justification and authorization.
          </span>
          <span className="radio-card__meta">Closure scheduled {fmtDate(preview.retentionEnd)}</span>
        </label>
      </div>

      {option === 'extended' ? (
        <div className="form mt-16">
          <Field label="Justification" htmlFor="retention-reason" required error={errors.reason}>
            <textarea
              id="retention-reason"
              className="textarea"
              rows={3}
              value={reason}
              aria-invalid={Boolean(errors.reason)}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((x) => ({ ...x, reason: '' }));
              }}
              placeholder="e.g. Active litigation — records must be preserved per legal counsel."
            />
          </Field>
          <Field label="Authorized by" htmlFor="retention-authorizedBy" required error={errors.authorizedBy} hint="Legal, DPO or another accountable authority.">
            <input
              id="retention-authorizedBy"
              className="input"
              value={authorizedBy}
              aria-invalid={Boolean(errors.authorizedBy)}
              onChange={(e) => {
                setAuthorizedBy(e.target.value);
                if (errors.authorizedBy) setErrors((x) => ({ ...x, authorizedBy: '' }));
              }}
              placeholder="e.g. A. Lindqvist — Legal / DPO"
            />
          </Field>
        </div>
      ) : null}

      <div className="retention-preview">
        <div><span className="label">Last working day</span><strong>{fmtDate(off.lastWorkingDay)}</strong></div>
        <div><span className="label">Retention ends / closure</span><strong>{fmtDate(preview.retentionEnd)}</strong></div>
        <div><span className="label">Mailbox monitoring until</span><strong>{fmtDate(preview.mailboxEnd)}</strong></div>
        <div><span className="label">Responsible person</span><strong>{itAdmin}</strong></div>
      </div>

      <Callout tone="info" icon="info" title="Demonstration policy" className="mt-16">
        These durations are configurable demo policies, not universal legal periods. Your company must define its actual
        retention policy with Legal / DPO. Durations can be changed in Settings.
      </Callout>

      <div className="stage-actions">
        <Button variant="primary" icon="lock" onClick={submit}>Apply retention policy</Button>
      </div>
    </Panel>
  );
}

export function MonitoringPanel({ off, employee }) {
  const { state, act, now } = useStore();
  const { push } = useToast();
  const checks = offboardingChecks(off, now);
  const daysLeft = daysUntil(off.closureDate, now);
  const retentionPct = (() => {
    if (!off.retentionStart || !off.retentionEnd) return 0;
    const start = new Date(`${off.retentionStart}T00:00:00Z`).getTime();
    const end = new Date(`${off.retentionEnd}T00:00:00Z`).getTime();
    const t = new Date(now).getTime();
    return Math.max(0, Math.min(100, Math.round(((t - start) / (end - start)) * 100)));
  })();
  const reminders = remindersFor(off);
  const sent = reminders.filter((r) => r.sentAt).length;
  const canRemind = ['it', 'hr', 'manager'].includes(state.session.role) && ['RETAINED', 'AWAITING_CLOSURE'].includes(off.status);
  const canAdvance = ['it', 'hr'].includes(state.session.role);

  return (
    <Panel>
      <SectionHeader
        title="Retention & mailbox monitoring"
        sub="Mailbox stays monitored; reminders are scheduled before closure."
        action={<Badge tone={checks.retentionSatisfied ? 'success' : 'accent'} icon="mail">
          {checks.retentionSatisfied ? 'Retention complete' : 'Retention active'}
        </Badge>}
      />
      <div className="monitor-hero">
        <div>
          <span className="label">Scheduled account closure</span>
          <strong>{fmtDate(off.closureDate)}</strong>
          <DayPill value={daysLeft} />
        </div>
        <div className="monitor-hero__progress">
          <Progress value={retentionPct} max={100} tone={retentionPct >= 100 ? 'success' : 'accent'} label="Retention progress" />
          <span className="small muted">
            {off.retentionOption === 'extended' ? 'Extended' : 'Standard'} retention · {off.retentionDays} days · {retentionPct}% elapsed
          </span>
        </div>
      </div>

      <dl className="detail-grid">
        <div><dt>Mailbox monitoring</dt><dd>{checks.mailboxComplete ? <Badge tone="success" icon="check">Complete</Badge> : <Badge tone="accent" icon="mail">Active</Badge>}</dd></div>
        <div><dt>Retention start</dt><dd>{fmtDate(off.retentionStart)}</dd></div>
        <div><dt>Retention end</dt><dd>{fmtDate(off.retentionEnd)}</dd></div>
        <div><dt>Mailbox monitored until</dt><dd>{fmtDate(off.mailboxEnd)}</dd></div>
        <div><dt>Responsible person</dt><dd>{off.responsiblePerson}</dd></div>
        <div><dt>Account state</dt><dd><Badge tone="warn" icon="lock">Suspended · mailbox-only</Badge></dd></div>
      </dl>

      {off.retentionOption === 'extended' ? (
        <Callout tone="warn" icon="shield" title="Extended retention authorized" className="mt-16">
          {off.retentionReason} — authorized by {off.retentionAuthorizedBy}.
        </Callout>
      ) : null}

      <div className="reminder-head">
        <h4>Closure reminders</h4>
        <Badge tone={sent ? 'accent' : 'neutral'} icon="bell">{sent}/{reminders.length} sent</Badge>
      </div>
      <ul className="reminder-list">
        {reminders.map((r) => {
          const d = daysUntil(r.dueAt, now);
          return (
            <li key={r.id} className={cx('reminder-item', r.sentAt && 'is-sent')}>
              <span className="reminder-item__icon" aria-hidden="true"><Icon name={r.sentAt ? 'checkCircle' : 'bell'} size={16} /></span>
              <span className="reminder-item__text">
                <strong>T-{r.daysBefore} days</strong>
                <span>{fmtDate(r.dueAt)} · IT, Manager, HR</span>
              </span>
              {r.sentAt ? <Badge tone="success" icon="check">Sent</Badge> : d <= 0 ? <Badge tone="danger" icon="alert">Due</Badge> : <Badge tone="neutral" icon="clock">Scheduled</Badge>}
            </li>
          );
        })}
      </ul>
      <div className="stage-actions">
        {canRemind ? (
          <Button variant="secondary" icon="bell" onClick={() => {
            act('OFF_SEND_REMINDER', { offId: off.id });
            push('Reminder sent to IT, the manager and HR (simulated).', { tone: 'info', title: 'Reminder generated' });
          }}>Simulate reminder now</Button>
        ) : (
          <WaitingNotice owner="it" title="Reminders managed by IT / HR" note="Deadlines generate reminders automatically as the demo clock advances." />
        )}
        {canAdvance ? (
          <div className="clock-actions" role="group" aria-label="Demo clock">
            <span className="small muted"><Icon name="clock" size={14} /> Demo clock</span>
            {[7, 30, 90].map((d) => (
              <Button key={d} variant="ghost" size="sm" onClick={() => {
                act('CLOCK_ADVANCE', { days: d });
                push(`Demo clock advanced ${d} days. Due reminders and closure transitions are applied.`, { tone: 'info', title: '+${d} days' });
              }}>+{d}d</Button>
            ))}
            {daysLeft > 0 ? (
              <Button variant="ghost" size="sm" icon="play" onClick={() => {
                act('CLOCK_ADVANCE', { days: daysLeft });
                push('Demo clock moved to the scheduled closure date.', { tone: 'info', title: 'At closure date' });
              }}>To closure</Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <p className="small muted">
        Reminders fire automatically when their date is reached (on clock advance) and can be simulated manually for the demo.
      </p>
    </Panel>
  );
}

export function ClosurePanel({ off, employee }) {
  const { state, act, now } = useStore();
  const { push } = useToast();
  const [confirm, setConfirm] = useState(false);
  const checks = offboardingChecks(off, now);
  const blockers = closureBlockers(off, now);
  const canAct = state.session.role === 'it';
  const canConfirmOps = state.session.role === 'manager';
  const daysLeft = daysUntil(off.closureDate, now);
  const closureReady = off.status === 'AWAITING_CLOSURE' && blockers.length === 0;

  const checkRows = [
    { key: 'managerApproval', label: 'Manager confirmation complete', done: checks.managerApproval, who: 'manager' },
    { key: 'equipmentReturned', label: 'Equipment return addressed', done: checks.equipmentReturned, who: 'manager' },
    { key: 'handoverComplete', label: 'Required handover complete', done: checks.handoverComplete, who: 'manager' },
    { key: 'retentionSatisfied', label: 'Retention period satisfied', done: checks.retentionSatisfied, who: 'auto', date: off.retentionEnd },
    { key: 'mailboxComplete', label: 'Mailbox monitoring complete', done: checks.mailboxComplete, who: 'auto', date: off.mailboxEnd },
  ];

  return (
    <Panel>
      <SectionHeader
        title="Final closure checklist"
        sub="Every dependency must be satisfied before IT can close the account."
        action={<Badge tone={closureReady ? 'success' : 'warn'} icon={closureReady ? 'checkCircle' : 'lock'}>
          {closureReady ? 'Ready to close' : `${blockers.length} blocker${blockers.length === 1 ? '' : 's'}`}
        </Badge>}
      />
      <div className="closure">
        {checkRows.map((c) => (
          <div key={c.key} className={cx('closure-row', c.done ? 'is-done' : 'is-open')}>
            <span className="closure-row__mark" aria-hidden="true">
              <Icon name={c.done ? 'checkCircle' : c.who === 'auto' ? 'clock' : 'alert'} size={20} />
            </span>
            <div className="closure-row__text">
              <strong>{c.label}</strong>
              <span>
                {c.done
                  ? 'Complete'
                  : c.who === 'auto'
                    ? `Not yet — completes ${fmtDate(c.date)}`
                    : c.who === 'manager'
                      ? 'Pending manager confirmation'
                      : 'Pending'}
              </span>
            </div>
            {c.who === 'manager' && c.key === 'equipmentReturned' && off.managerConfirmedAt && off.status !== 'CLOSED' ? (
              canConfirmOps ? (
                <Button variant={c.done ? 'ghost' : 'secondary'} size="sm" onClick={() => {
                  act('OFF_SET_RETURN', { offId: off.id, value: !c.done });
                  push(c.done ? 'Equipment return marked pending.' : 'Equipment return confirmed.', { tone: 'info' });
                }}>{c.done ? 'Undo' : 'Confirm return'}</Button>
              ) : (
                <Badge tone={c.done ? 'success' : 'warn'} icon={c.done ? 'check' : 'clock'}>{c.done ? 'Confirmed' : 'Manager'}</Badge>
              )
            ) : null}
            {c.who === 'manager' && c.key === 'handoverComplete' && off.managerConfirmedAt && off.status !== 'CLOSED' ? (
              canConfirmOps ? (
                <Button variant={c.done ? 'ghost' : 'secondary'} size="sm" onClick={() => {
                  act('OFF_SET_HANDOVER', { offId: off.id, value: !c.done });
                  push(c.done ? 'Handover marked pending.' : 'Handover confirmed complete.', { tone: 'info' });
                }}>{c.done ? 'Undo' : 'Confirm handover'}</Button>
              ) : (
                <Badge tone={c.done ? 'success' : 'warn'} icon={c.done ? 'check' : 'clock'}>{c.done ? 'Confirmed' : 'Manager'}</Badge>
              )
            ) : null}
            {c.who === 'auto' ? <span className="closure-row__date small muted">{fmtDate(c.date)}</span> : null}
          </div>
        ))}
      </div>

      {!checks.managerApproval && canConfirmOps ? (
        <Callout tone="warn" icon="edit" className="mt-16" title="Confirm the departure first">
          Use the manager confirmation form in the departure stage.
        </Callout>
      ) : null}

      {!checks.retentionSatisfied || !checks.mailboxComplete ? (
        <Callout tone="info" icon="clock" title="Waiting on time-based checks" className="mt-16">
          Retention ends {fmtDate(off.retentionEnd)} and mailbox monitoring ends {fmtDate(off.mailboxEnd)}.{' '}
          {['it', 'hr'].includes(state.session.role) ? (
            <Button variant="ghost" size="sm" icon="play" onClick={() => {
              const d = Math.max(1, daysLeft);
              act('CLOCK_ADVANCE', { days: d });
              push(`Demo clock advanced ${d} days to the scheduled closure date.`, { tone: 'info' });
            }}>Advance demo clock to closure</Button>
          ) : null}
        </Callout>
      ) : null}

      {blockers.length ? (
        <div className="blockers">
          <h4><Icon name="alert" size={15} /> Remaining blockers</h4>
          <ul>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      ) : null}

      {canAct ? (
        <div className="stage-actions">
          <Button variant="danger" icon="lock" onClick={() => setConfirm(true)} disabled={!closureReady}>
            Confirm final account closure
          </Button>
          {off.status === 'RETAINED' ? <span className="small muted">Closure becomes available when the retention period ends and the workflow moves to Awaiting closure.</span> : null}
        </div>
      ) : (
        <WaitingNotice owner="it" title="Final closure is performed by IT" note="All five checks must be complete first." employeeId={employee.id} />
      )}

      <ConfirmDialog
        open={confirm}
        title="Close the account permanently?"
        description={`${employee.name}'s account will be closed, the mailbox and data handled per the ${off.retentionOption} retention policy, and the final summary recorded in the audit log.`}
        confirmLabel="Close account"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          act('OFF_CLOSE', { offId: off.id });
          setConfirm(false);
          push('Account closed. Closure summary and audit entries recorded.', { tone: 'info', title: 'Account closed' });
        }}
      />
    </Panel>
  );
}

export function ClosedPanel({ off, employee }) {
  const checks = off.closureSummary?.checks || {};
  const labels = {
    managerApproval: 'Manager approval',
    equipmentReturned: 'Equipment returned',
    handoverComplete: 'Handover complete',
    retentionSatisfied: 'Retention satisfied',
    mailboxComplete: 'Mailbox monitoring complete',
  };
  return (
    <Panel>
      <SectionHeader
        title="Account closed"
        sub="Final closure summary generated for HR, IT and the manager."
        action={<Badge tone="neutral" icon="lock">Closed</Badge>}
      />
      <div className="closure-hero">
        <span className="closure-hero__icon" aria-hidden="true"><Icon name="checkCircle" size={26} /></span>
        <div>
          <strong>{employee.name}'s account was closed</strong>
          <p className="muted">Closed {fmtDateTime(off.closedAt)} by {off.closedBy}. Retention obligations marked complete.</p>
        </div>
      </div>
      <dl className="detail-grid detail-grid--3">
        <div><dt>Retention option</dt><dd>{off.retentionOption === 'extended' ? 'Extended' : 'Standard'}</dd></div>
        <div><dt>Retention duration</dt><dd>{off.retentionDays} days</dd></div>
        <div><dt>Closed on</dt><dd>{fmtDate(off.closedAt?.slice(0, 10))}</dd></div>
        <div><dt>Last working day</dt><dd>{fmtDate(off.lastWorkingDay)}</dd></div>
        <div><dt>Mailbox monitored until</dt><dd>{fmtDate(off.mailboxEnd)}</dd></div>
        <div><dt>Closed by</dt><dd>{off.closedBy}</dd></div>
      </dl>
      <h4 className="minor-heading">Closure checklist</h4>
      <ul className="check-summary">
        {Object.entries(labels).map(([key, label]) => (
          <li key={key} className={checks[key] ? 'is-done' : ''}>
            <Icon name={checks[key] ? 'checkCircle' : 'x'} size={16} />
            {label}
          </li>
        ))}
      </ul>
      {off.retentionReason ? (
        <Callout tone="warn" icon="shield" title="Extended retention record" className="mt-16">
          {off.retentionReason} — authorized by {off.retentionAuthorizedBy}.
        </Callout>
      ) : null}
      <p className="small muted">This closure is immutable in the audit log. Access to the mailbox and data ends here.</p>
      <div className="stage-actions">
        <Button variant="secondary" icon="user" onClick={() => { window.location.hash = `/directory/${employee.id}`; }}>Open employee profile</Button>
      </div>
    </Panel>
  );
}
