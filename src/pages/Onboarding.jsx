import React, { useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { roleById } from '../lib/constants.js';
import { durationLabel, fmtDate, relativeDays, daysUntil, timeAgo } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon from '../components/icons.jsx';
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SectionHeader, StatusBadge, cx } from '../components/ui.jsx';
import OnboardingFormModal from '../components/OnboardingForm.jsx';

const COLUMNS = [
  { key: 'submitted', label: 'Submitted', statuses: ['SUBMITTED', 'CHANGES_REQUESTED'], tone: 'info', sub: 'Awaiting manager' },
  { key: 'it', label: 'IT review', statuses: ['IT_REVIEW', 'ON_HOLD'], tone: 'accent', sub: 'Verification' },
  { key: 'paused', label: 'Paused — equipment', statuses: ['PAUSED_EQUIPMENT'], tone: 'danger', sub: 'Investment required' },
  { key: 'ready', label: 'Ready for activation', statuses: ['READY_FOR_ACTIVATION', 'PROVISIONED'], tone: 'warn', sub: 'Provision & activate' },
  { key: 'active', label: 'Active', statuses: ['ACTIVE'], tone: 'success', sub: 'First day' },
];

function OnbCard({ wf, now }) {
  const { state } = useStore();
  const emp = state.employees.find((e) => e.id === wf.employeeId);
  if (!emp) return null;
  const d = daysUntil(wf.startDate, now);
  const owner =
    wf.status === 'SUBMITTED'
      ? 'manager'
      : wf.status === 'CHANGES_REQUESTED'
        ? 'hr'
        : wf.status === 'ACTIVE'
          ? null
          : 'it';
  const paused = wf.status === 'PAUSED_EQUIPMENT';
  const rejected = wf.status === 'REJECTED';
  return (
    <a className={cx('pipe-card', paused && 'is-paused', rejected && 'is-rejected')} href={`#/workflows/${wf.id}`}>
      <div className="pipe-card__head">
        <Avatar name={emp.name} size="sm" />
        <div className="pipe-card__id">
          <span className="pipe-card__name">{emp.name}</span>
          <span className="pipe-card__role">{emp.title} · {emp.department}</span>
        </div>
        <span className="pipe-card__chev" aria-hidden="true"><Icon name="chevronRight" size={15} /></span>
      </div>
      <div className="pipe-card__badges">
        <StatusBadge type="onboarding" status={wf.status} short />
        <Badge tone="neutral">{wf.id}</Badge>
      </div>
      {paused ? (
        <p className="pipe-card__pause"><Icon name="box" size={14} /> {wf.pause?.missingEquipment.map((m) => m.label).join(', ')} unavailable</p>
      ) : null}
      {rejected ? (
        <p className="pipe-card__pause pipe-card__pause--rejected">Reason retained · {wf.rejection?.by}</p>
      ) : null}
      <div className="pipe-card__meta">
        <span><Icon name="calendar" size={13} /> Starts {relativeDays(wf.startDate, now)}</span>
        <span><Icon name="clock" size={13} /> {durationLabel(wf.stageEnteredAt, now)} in stage</span>
      </div>
      <div className="pipe-card__foot">
        {owner ? (
          <span className={cx('role-chip', `role-chip--${owner}`)}><span className="role-chip__dot" aria-hidden="true" /> {roleById[owner].short}</span>
        ) : (
          <span className="role-chip role-chip--muted">No action</span>
        )}
        <span className={cx('pipe-card__due', d < 0 && 'is-late')}>{d < 0 ? `${Math.abs(d)}d late` : d === 0 ? 'Starts today' : `${d}d to start`}</span>
      </div>
    </a>
  );
}

export default function Onboarding() {
  const { state, now } = useStore();
  const [newOpen, setNewOpen] = useState(false);
  const isHR = state.session.role === 'hr';
  const active = state.workflows.filter((w) => w.status !== 'REJECTED');
  const rejected = state.workflows.filter((w) => w.status === 'REJECTED');
  const paused = state.workflows.filter((w) => w.status === 'PAUSED_EQUIPMENT').length;

  return (
    <>
      <PageHeader
        eyebrow="Arrivals"
        title="Onboarding"
        subtitle={`${active.length} active request${active.length === 1 ? '' : 's'} · ${paused} paused for equipment. Each request keeps its owner, deadline and next action.`}
        actions={
          isHR ? (
            <Button variant="primary" icon="plus" onClick={() => setNewOpen(true)}>
              New employee
            </Button>
          ) : (
            <Button variant="secondary" icon="workflow" onClick={() => navigate('/workflows')}>
              Workflow center
            </Button>
          )
        }
      />

      <div className="pipeline-board-wrap">
        <div className="board" role="list" aria-label="Onboarding pipeline">
          {COLUMNS.map((col) => {
            const items = state.workflows.filter((w) => col.statuses.includes(w.status));
            return (
              <section className={cx('board__col', `board__col--${col.tone}`)} key={col.key} aria-label={`${col.label}: ${items.length} requests`}>
                <header className="board__head">
                  <div>
                    <h2>{col.label}</h2>
                    <p>{col.sub}</p>
                  </div>
                  <span className="board__count">{items.length}</span>
                </header>
                <div className="board__list" role="list">
                  {items.length === 0 ? <p className="board__empty">No requests</p> : items.map((w) => <OnbCard key={w.id} wf={w} now={now} />)}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <Card className="panel rejected-panel">
        <SectionHeader
          title={`Rejected requests · ${rejected.length}`}
          sub="Reasons are preserved and visible to HR."
          action={<Badge tone="danger" icon="x">{rejected.length} closed</Badge>}
        />
        {rejected.length === 0 ? (
          <p className="muted small">No rejected requests.</p>
        ) : (
          <ul className="rejected-list">
            {rejected.map((w) => {
              const emp = state.employees.find((e) => e.id === w.employeeId);
              return (
                <li key={w.id}>
                  <a href={`#/workflows/${w.id}`} className="rejected-row">
                    <Avatar name={emp?.name || ''} size="sm" />
                    <span className="rejected-row__text">
                      <span><strong>{emp?.name}</strong> · {emp?.title} — {w.id}</span>
                      <span className="muted small">{w.rejection?.reason}</span>
                    </span>
                    <span className="rejected-row__meta">
                      <span className="muted small">Rejected {timeAgo(w.rejection?.at, now)}</span>
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <OnboardingFormModal open={newOpen} onClose={() => setNewOpen(false)} />
    </>
  );
}
