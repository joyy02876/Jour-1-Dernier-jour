import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { AUDIT_META, permLabel } from '../lib/constants.js';
import {
  lifecycleLabel,
  onboardingMeta,
  offboardingMeta,
  onboardingStepIndex,
  offboardingStepIndex,
  nextAction,
  offboardingChecks,
  closureBlockers,
  firstDayProgress,
} from '../lib/workflow.js';
import { fmtDate, fmtDateTime, timeAgo, relativeDays } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon from '../components/icons.jsx';
import {
  Avatar,
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  MetaList,
  Progress,
  SectionHeader,
  StatusBadge,
  Stepper,
  Tabs,
  cx,
} from '../components/ui.jsx';
import { ViewAsButton } from '../components/ActorHint.jsx';
import FirstDayChecklist from '../components/FirstDayChecklist.jsx';
import InitiateDepartureModal from '../components/InitiateDeparture.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'lifecycle', label: 'Lifecycle' },
  { id: 'activity', label: 'Activity' },
];

const ACCOUNT_BADGE = {
  active: { tone: 'success', icon: 'checkCircle', label: 'Active account' },
  provisioned: { tone: 'accent', icon: 'key', label: 'Provisioned' },
  suspended: { tone: 'warn', icon: 'lock', label: 'Suspended — mailbox only' },
  closed: { tone: 'neutral', icon: 'lock', label: 'Closed' },
};

export default function EmployeeProfile({ employeeId }) {
  const { state, now } = useStore();
  const [tab, setTab] = useState('overview');
  const [departOpen, setDepartOpen] = useState(false);
  const emp = state.employees.find((e) => e.id === employeeId);
  const isHR = state.session.role === 'hr';

  const onboarding = useMemo(
    () => state.workflows.filter((w) => w.employeeId === employeeId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.workflows, employeeId]
  );
  const departures = useMemo(
    () => state.offboarding.filter((o) => o.employeeId === employeeId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.offboarding, employeeId]
  );
  const activity = useMemo(
    () => state.audit.filter((a) => a.employeeId === employeeId).sort((a, b) => b.at.localeCompare(a.at)),
    [state.audit, employeeId]
  );

  if (!emp) {
    return (
      <EmptyState
        icon="users"
        title="Employee not found"
        body="This profile may have been reset with the demo data."
        action={<Button variant="secondary" onClick={() => navigate('/directory')}>Back to directory</Button>}
      />
    );
  }

  const wf = onboarding[0];
  const off = departures.find((o) => o.status !== 'CLOSED') || departures[0];
  const account = emp.account;
  const accountMeta = account ? ACCOUNT_BADGE[account.status] || ACCOUNT_BADGE.active : null;
  const equipment = account?.equipment?.length ? account.equipment : wf?.equipment || [];
  const permissions = account?.permissions?.length ? account.permissions : wf?.permissions || [];
  const progress = firstDayProgress(emp);
  const openDeparture = departures.some((o) => o.status !== 'CLOSED');

  const action = (() => {
    const next = wf ? nextAction(wf) : null;
    if (wf && next?.owner) return { owner: next.owner, label: `Next: ${next.label}`, link: `/workflows/${wf.id}` };
    if (off && off.status !== 'CLOSED') {
      const n = nextAction({ ...off, type: 'offboarding' });
      if (n.owner) return { owner: n.owner, label: `Next: ${n.label}`, link: `/workflows/${off.id}` };
    }
    return null;
  })();

  return (
    <>
      <div className="profile-hero">
        <div className="profile-hero__top">
          <a className="backlink" href="#/directory">
            <Icon name="arrowLeft" size={15} /> Directory
          </a>
          <div className="profile-hero__actions">
            {isHR && emp.lifecycleStatus === 'active' && !openDeparture ? (
              <Button variant="secondary" icon="userMinus" onClick={() => setDepartOpen(true)}>
                Initiate departure
              </Button>
            ) : null}
            {wf ? (
              <Button variant="secondary" icon="workflow" onClick={() => navigate(`/workflows/${wf.id}`)}>
                Onboarding {wf.id}
              </Button>
            ) : null}
            {off ? (
              <Button variant="secondary" icon="clock" onClick={() => navigate(`/workflows/${off.id}`)}>
                Departure {off.id}
              </Button>
            ) : null}
            {state.session.role !== 'employee' && emp.lifecycleStatus === 'active' ? (
              <ViewAsButton role="employee" employeeId={emp.id}>View as employee</ViewAsButton>
            ) : null}
          </div>
        </div>

        <div className="profile-hero__body">
          <Avatar name={emp.name} size="xl" />
          <div className="profile-hero__id">
            <h1 tabIndex={-1}>{emp.name}</h1>
            <p>
              {emp.title} · {emp.department} · {emp.office}, {emp.country}
            </p>
            <div className="badge-row">
              <Badge tone={emp.lifecycleStatus === 'active' ? 'success' : emp.lifecycleStatus === 'rejected' ? 'danger' : emp.lifecycleStatus === 'closed' ? 'neutral' : 'accent'} icon={emp.lifecycleStatus === 'active' ? 'checkCircle' : 'user'}>
                {lifecycleLabel(emp)}
              </Badge>
              {accountMeta ? (
                <Badge tone={accountMeta.tone} icon={accountMeta.icon}>
                  {accountMeta.label}
                </Badge>
              ) : (
                <Badge tone="neutral" icon="mail">No account yet</Badge>
              )}
              <Badge tone="info" icon="briefcase">{emp.employmentType}</Badge>
            </div>
          </div>
          <dl className="profile-hero__facts">
            <div>
              <dt>Manager</dt>
              <dd>{emp.manager}</dd>
            </div>
            <div>
              <dt>Start date</dt>
              <dd>{fmtDate(emp.startDate)}</dd>
            </div>
            <div>
              <dt>Employee ID</dt>
              <dd>{emp.id}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{emp.email}</dd>
            </div>
          </dl>
        </div>
        {action ? (
          <div className="profile-hero__next">
            <span>Next action</span>
            <strong>{action.label}</strong>
            <a className="link" href={`#${action.link}`}>
              Open case <Icon name="arrowRight" size={13} />
            </a>
          </div>
        ) : null}
      </div>

      {emp.lifecycleStatus === 'offboarding' && off ? (
        <Callout
          tone={off.status === 'AWAITING_CLOSURE' ? 'danger' : 'warn'}
          icon={off.status === 'AWAITING_CLOSURE' ? 'alert' : 'clock'}
          title={off.status === 'AWAITING_CLOSURE' ? 'Account closure is due' : 'Departure in progress'}
          className="mb-20"
          action={<Button variant="secondary" size="sm" onClick={() => navigate(`/workflows/${off.id}`)}>Open departure case</Button>}
        >
          {off.closureDate
            ? `Mailbox monitored until ${fmtDate(off.mailboxEnd)}. Scheduled closure ${fmtDate(off.closureDate)} (${relativeDays(off.closureDate, now)}).`
            : 'Awaiting manager confirmation and retention selection.'}
        </Callout>
      ) : null}

      {emp.lifecycleStatus === 'rejected' && wf?.rejection ? (
        <Callout tone="danger" icon="x" title="Onboarding request rejected" className="mb-20">
          <strong>{wf.rejection.by}</strong>: {wf.rejection.reason}
        </Callout>
      ) : null}

      <Tabs label="Employee profile sections" items={TABS} value={tab} onChange={setTab} className="mb-20" />

      {tab === 'overview' ? (
        <div className="profile-grid">
          <Card className="panel">
            <SectionHeader title="Professional details" />
            <MetaList
              items={[
                { label: 'Job title', value: emp.title },
                { label: 'Department', value: emp.department },
                { label: 'Country', value: emp.country },
                { label: 'Office', value: emp.office || '—' },
                { label: 'Manager', value: emp.manager },
                { label: 'Employment type', value: emp.employmentType },
                { label: 'Start date', value: fmtDate(emp.startDate) },
                { label: 'Work email', value: emp.email },
              ]}
            />
            {emp.notes ? <p className="note-box">{emp.notes}</p> : null}
          </Card>

          <Card className="panel">
            <SectionHeader
              title="Account"
              sub={account ? 'Simulated credentials — no real secrets' : 'Not provisioned yet'}
              action={wf ? <a className="link" href={`#/workflows/${wf.id}`}>Workflow <Icon name="arrowRight" size={13} /></a> : null}
            />
            {account ? (
              <>
                <MetaList
                  items={[
                    { label: 'Status', value: <span className="inline-status">{accountMeta.icon ? <Icon name={accountMeta.icon} size={14} /> : null}{accountMeta.label}</span> },
                    { label: 'Username', value: account.username },
                    { label: 'Corporate email', value: account.email },
                    { label: 'MFA', value: account.mfa === 'enabled' ? 'Enabled' : 'Required at first sign-in' },
                    { label: 'Provisioned', value: account.createdAt ? fmtDateTime(account.createdAt) : '—' },
                    { label: 'Activated', value: account.activatedAt ? fmtDateTime(account.activatedAt) : 'Pending' },
                    account.suspendedAt ? { label: 'Suspended', value: fmtDateTime(account.suspendedAt) } : null,
                    account.closedAt ? { label: 'Closed', value: fmtDateTime(account.closedAt) } : null,
                  ]}
                />
                {account.invitationCode ? (
                  <div className="code-box code-box--sm">
                    <span>Simulated activation code</span>
                    <strong>{account.invitationCode}</strong>
                    <small>Prototype only — never a real credential.</small>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="empty empty--inline">
                <p>No account is provisioned. {wf ? `This request is at “${onboardingMeta(wf).label}”.` : 'No onboarding workflow exists.'}</p>
                {wf ? <Button variant="secondary" size="sm" onClick={() => navigate(`/workflows/${wf.id}`)}>Open onboarding</Button> : null}
              </div>
            )}
          </Card>

          <Card className="panel">
            <SectionHeader title="Assigned equipment" sub={equipment.length ? `${equipment.length} item${equipment.length === 1 ? '' : 's'}` : 'None assigned'} />
            {equipment.length ? (
              <ul className="equip-list">
                {equipment.map((e) => (
                  <li key={e.id}>
                    <span className="equip-list__icon" aria-hidden="true"><Icon name="monitor" size={16} /></span>
                    <span>{e.label}</span>
                    <Badge tone="neutral">×{e.qty}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No equipment recorded for this employee.</p>
            )}
          </Card>

          <Card className="panel">
            <SectionHeader title="Access permissions" sub={`${permissions.length} application${permissions.length === 1 ? '' : 's'}`} />
            {permissions.length ? (
              <ul className="perm-list">
                {permissions.map((p) => (
                  <li key={p} className="chip"><Icon name="shield" size={13} /> {permLabel(p)}</li>
                ))}
              </ul>
            ) : (
              <p className="muted small">No access permissions recorded.</p>
            )}
          </Card>

          {emp.firstDayTasks ? (
            <div className="profile-grid__wide">
              <FirstDayChecklist employee={emp} title="First-day checklist" compact />
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'lifecycle' ? (
        <div className="stack">
          {onboarding.length === 0 && departures.length === 0 ? (
            <EmptyState icon="workflow" title="No lifecycle records" body="This employee has no onboarding or offboarding case in the demo." />
          ) : null}

          {onboarding.map((w) => {
            const meta = onboardingMeta(w);
            return (
              <Card key={w.id} className="panel">
                <SectionHeader
                  title={`Onboarding · ${w.id}`}
                  sub={`Created ${fmtDate(w.createdAt)} by ${w.createdBy}`}
                  action={<Button variant="secondary" size="sm" onClick={() => navigate(`/workflows/${w.id}`)}>Open workflow</Button>}
                />
                <div className="badge-row mb-16">
                  <StatusBadge type="onboarding" status={w.status} />
                  <Badge tone="neutral">Starts {fmtDate(w.startDate)}</Badge>
                </div>
                <Stepper steps={['Request submitted', 'Manager approval', 'IT verification', 'Account provisioning', 'Activation', 'First day']} current={onboardingStepIndex(w.status)} failed={w.status === 'REJECTED'} />
                <MetaList
                  className="two-col"
                  items={[
                    { label: 'Manager approved', value: w.managerApprovedAt ? fmtDateTime(w.managerApprovedAt) : '—' },
                    { label: 'IT verified', value: w.itVerifiedAt ? fmtDateTime(w.itVerifiedAt) : '—' },
                    { label: 'Provisioned', value: w.provisioning ? fmtDateTime(w.provisioning.at) : '—' },
                    { label: 'Activated', value: w.activation ? fmtDateTime(w.activation.at) : '—' },
                    w.rejection ? { label: 'Rejection reason', value: w.rejection.reason } : null,
                    w.pause ? { label: 'Pause reason', value: w.pause.reason } : null,
                  ]}
                />
              </Card>
            );
          })}

          {departures.map((o) => {
            const checks = offboardingChecks(o, now);
            const blockers = closureBlockers(o, now);
            return (
              <Card key={o.id} className="panel">
                <SectionHeader
                  title={`Offboarding · ${o.id}`}
                  sub={`Initiated ${fmtDate(o.createdAt)} by ${o.createdBy}`}
                  action={<Button variant="secondary" size="sm" onClick={() => navigate(`/workflows/${o.id}`)}>Open case</Button>}
                />
                <div className="badge-row mb-16">
                  <StatusBadge type="offboarding" status={o.status} />
                  <Badge tone="neutral">Last working day {fmtDate(o.lastWorkingDay)}</Badge>
                  {o.retentionOption ? <Badge tone={o.retentionOption === 'extended' ? 'warn' : 'accent'} icon="shield">{o.retentionOption === 'extended' ? 'Extended' : 'Standard'} · {o.retentionDays} days</Badge> : null}
                </div>
                <Stepper steps={['Departure initiated', 'Manager confirmation', 'Retention policy', 'Monitoring & reminders', 'Final closure']} current={offboardingStepIndex(o.status)} />
                <div className="retention-bar">
                  <div>
                    <span>Mailbox monitoring ends</span>
                    <strong>{o.mailboxEnd ? fmtDate(o.mailboxEnd) : 'Pending'}</strong>
                  </div>
                  <div>
                    <span>Scheduled closure</span>
                    <strong>{o.closureDate ? fmtDate(o.closureDate) : 'Pending'}</strong>
                  </div>
                  <div>
                    <span>Responsible</span>
                    <strong>{o.responsiblePerson || 'Marc Dubois'}</strong>
                  </div>
                </div>
                <ul className="checks" aria-label="Closure checks">
                  {[
                    ['Manager approval', checks.managerApproval],
                    ['Equipment return', checks.equipmentReturned],
                    ['Handover complete', checks.handoverComplete],
                    ['Retention satisfied', checks.retentionSatisfied],
                    ['Mailbox monitoring', checks.mailboxComplete],
                  ].map(([label, ok]) => (
                    <li key={label} className={cx(ok ? 'is-ok' : 'is-missing')}>
                      <Icon name={ok ? 'checkCircle' : 'clock'} size={15} />
                      {label}
                      <span className="sr-only">{ok ? 'complete' : 'pending'}</span>
                    </li>
                  ))}
                </ul>
                {blockers.length ? <p className="small muted">Outstanding: {blockers.join(' · ')}</p> : null}
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'activity' ? (
        <Card className="panel">
          <SectionHeader title="Activity" sub={`${activity.length} audit event${activity.length === 1 ? '' : 's'} for this employee`} />
          {activity.length === 0 ? (
            <EmptyState icon="history" title="No activity yet" body="Audit events will appear here as the lifecycle progresses." />
          ) : (
            <ul className="activity-list">
              {activity.map((entry) => {
                const meta = AUDIT_META[entry.action] || { icon: 'activity', tone: 'neutral', label: entry.action };
                return (
                  <li key={entry.id}>
                    <span className={cx('activity-list__icon', `tone-${meta.tone}`)} aria-hidden="true"><Icon name={meta.icon} size={15} /></span>
                    <div className="activity-list__body">
                      <p><strong>{meta.label}</strong> · <span>{entry.actor}</span> <span className="muted">({entry.role})</span></p>
                      {entry.detail ? <p className="muted small">{entry.detail}</p> : null}
                      <p className="activity-list__time">{fmtDateTime(entry.at)} · {timeAgo(entry.at, now)}</p>
                    </div>
                    {entry.workflowId ? <a className="link" href={`#/workflows/${entry.workflowId}`}>{entry.workflowId}</a> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}

      <InitiateDepartureModal open={departOpen} onClose={() => setDepartOpen(false)} employeeId={emp.id} />
    </>
  );
}
