import React, { useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { DAY_MS } from '../lib/constants.js';
import { offboardingChecks, remindersFor } from '../lib/workflow.js';
import { daysUntil, fmtDate, relativeDays } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon from '../components/icons.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  SectionHeader,
  StatusBadge,
  cx,
} from '../components/ui.jsx';
import InitiateDepartureModal from '../components/InitiateDeparture.jsx';

const ORDER = { AWAITING_CLOSURE: 0, RETAINED: 1, RETENTION_PENDING: 2, INITIATED: 3, CLOSED: 9 };

function retentionProgress(off, now) {
  if (!off.retentionStart || !off.closureDate) return null;
  const start = new Date(`${off.retentionStart}T12:00:00`).getTime();
  const end = new Date(`${off.closureDate}T12:00:00`).getTime();
  const total = Math.max(DAY_MS, end - start);
  const elapsed = Math.min(total, Math.max(0, new Date(now).getTime() - start));
  return {
    pct: Math.round((elapsed / total) * 100),
    day: Math.floor(elapsed / DAY_MS) + 1,
    total: Math.max(1, Math.round(total / DAY_MS)),
  };
}

function CheckPill({ ok, label, icon }) {
  return (
    <span className={cx('check-pill', ok ? 'is-ok' : 'is-missing')}>
      <Icon name={ok ? 'checkCircle' : icon || 'clock'} size={14} />
      {label}
      <span className="sr-only">{ok ? 'confirmed' : 'pending'}</span>
    </span>
  );
}

function CaseCard({ off, now }) {
  const { state } = useStore();
  const emp = state.employees.find((e) => e.id === off.employeeId);
  if (!emp) return null;
  const checks = offboardingChecks(off, now);
  const progress = retentionProgress(off, now);
  const daysLeft = off.closureDate ? daysUntil(off.closureDate, now) : null;
  const sent = remindersFor(off).filter((r) => r.sentAt).length;
  const total = off.reminders?.length || 0;
  const risk = off.status === 'AWAITING_CLOSURE';

  return (
    <a className={cx('case-card', risk && 'is-risk')} href={`#/workflows/${off.id}`}>
      <div className="case-card__head">
        <Avatar name={emp.name} size="md" />
        <div className="case-card__id">
          <span className="case-card__name">{emp.name}</span>
          <span className="case-card__role">{emp.title} · {off.department}</span>
        </div>
        <StatusBadge type="offboarding" status={off.status} short />
      </div>

      <div className="case-card__badges">
        <Badge tone="neutral">{off.id}</Badge>
        {off.retentionOption ? (
          <Badge tone={off.retentionOption === 'extended' ? 'warn' : 'accent'} icon="shield">
            {off.retentionOption === 'extended' ? 'Extended' : 'Standard'} · {off.retentionDays}d
          </Badge>
        ) : (
          <Badge tone="neutral" icon="shield">Retention pending</Badge>
        )}
        {risk ? <Badge tone="danger" icon="alert">Closure due</Badge> : null}
      </div>

      <dl className="case-card__dates">
        <div>
          <dt>Last working day</dt>
          <dd>{fmtDate(off.lastWorkingDay)}</dd>
        </div>
        <div>
          <dt>Mailbox until</dt>
          <dd>{off.mailboxEnd ? fmtDate(off.mailboxEnd) : '—'}</dd>
        </div>
        <div>
          <dt>Scheduled closure</dt>
          <dd className={cx(daysLeft !== null && daysLeft < 0 && 'text-danger')}>
            {off.closureDate ? fmtDate(off.closureDate) : '—'}
            {daysLeft !== null ? <span className="case-card__rel">{relativeDays(off.closureDate, now)}</span> : null}
          </dd>
        </div>
      </dl>

      {progress ? (
        <div className="case-card__progress">
          <div className="case-card__progress-head">
            <span>Retention timeline</span>
            <span>Day {progress.day} of {progress.total}</span>
          </div>
          <Progress value={progress.pct} max={100} tone={daysLeft !== null && daysLeft < 0 ? 'danger' : 'accent'} label="Retention period progress" />
        </div>
      ) : null}

      <div className="case-card__checks">
        <CheckPill ok={checks.managerApproval} label="Manager" icon="user" />
        <CheckPill ok={checks.equipmentReturned} label="Equipment" icon="box" />
        <CheckPill ok={checks.handoverComplete} label="Handover" icon="checkSquare" />
      </div>

      <div className="case-card__foot">
        <span className="case-card__reminders">
          <Icon name="bell" size={14} /> {sent}/{total || '—'} reminders sent
        </span>
        <span className="case-card__open">
          Open case <Icon name="arrowRight" size={14} />
        </span>
      </div>
    </a>
  );
}

export default function Offboarding() {
  const { state, now } = useStore();
  const [departOpen, setDepartOpen] = useState(false);
  const isHR = state.session.role === 'hr';

  const open = state.offboarding
    .filter((o) => o.status !== 'CLOSED')
    .sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (a.closureDate || '').localeCompare(b.closureDate || ''));
  const closed = state.offboarding.filter((o) => o.status === 'CLOSED');

  const stats = [
    { label: 'Active cases', value: open.length, icon: 'userMinus', tone: 'blue' },
    { label: 'Awaiting manager', value: open.filter((o) => o.status === 'INITIATED').length, icon: 'clock', tone: 'amber' },
    { label: 'In retention', value: open.filter((o) => o.status === 'RETAINED').length, icon: 'shield', tone: 'cyan' },
    { label: 'Closure due', value: open.filter((o) => o.status === 'AWAITING_CLOSURE').length, icon: 'alert', tone: 'red' },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Departures"
        title="Offboarding"
        subtitle="Manager confirmation → retention policy → mailbox monitoring → reminders → final closure. Nothing closes without every check."
        actions={
          isHR ? (
            <Button variant="primary" icon="userMinus" onClick={() => setDepartOpen(true)}>
              Initiate departure
            </Button>
          ) : (
            <Button variant="secondary" icon="workflow" onClick={() => navigate('/workflows')}>
              Workflow center
            </Button>
          )
        }
      />

      <div className="mini-stats">
        {stats.map((s) => (
          <Card key={s.label} className="mini-stat">
            <span className={cx('mini-stat__icon', `kpi__icon--${s.tone}`)} aria-hidden="true"><Icon name={s.icon} size={17} /></span>
            <span className="mini-stat__text">
              <span>{s.label}</span>
              <strong>{s.value}</strong>
            </span>
          </Card>
        ))}
      </div>

      {open.length === 0 ? (
        <EmptyState icon="userMinus" title="No active departures" body="Initiate a departure from HR to start the controlled offboarding workflow." action={isHR ? <Button variant="primary" icon="plus" onClick={() => setDepartOpen(true)}>Initiate departure</Button> : null} />
      ) : (
        <div className="case-grid">
          {open.map((o) => <CaseCard key={o.id} off={o} now={now} />)}
        </div>
      )}

      <Card className="panel closed-panel">
        <SectionHeader title={`Recently closed · ${closed.length}`} sub="Final summaries are preserved for audit." />
        {closed.length === 0 ? (
          <p className="muted small">No closed cases yet.</p>
        ) : (
          <ul className="closed-list">
            {closed.map((o) => {
              const emp = state.employees.find((e) => e.id === o.employeeId);
              return (
                <li key={o.id}>
                  <a href={`#/workflows/${o.id}`} className="closed-row">
                    <span className="closed-row__icon" aria-hidden="true"><Icon name="lock" size={15} /></span>
                    <span className="closed-row__main">
                      <strong>{emp?.name}</strong>
                      <span className="muted small">{o.id} · {o.retentionOption} retention · closed {fmtDate(o.closedAt?.slice(0, 10))}</span>
                    </span>
                    <Badge tone="neutral" icon="checkCircle">All checks passed</Badge>
                    <Icon name="chevronRight" size={16} />
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <InitiateDepartureModal open={departOpen} onClose={() => setDepartOpen(false)} />
    </>
  );
}
