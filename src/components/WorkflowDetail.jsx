import React from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { useRoute, navigate } from '../lib/router.js';
import { AUDIT_META, ONB_STEP_LABELS, OFF_STEP_LABELS, roleById } from '../lib/constants.js';
import { fmtDate, fmtDateTime, daysUntil, timeAgo } from '../lib/dates.js';
import { onboardingStepIndex, offboardingStepIndex, nextAction } from '../lib/workflow.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  MetaList,
  PageHeader,
  SectionHeader,
  StatusBadge,
  Stepper,
  cx,
} from './ui.jsx';
import { WaitingNotice } from './ActorHint.jsx';
import FirstDayChecklist from './FirstDayChecklist.jsx';
import {
  AccountSummaryPanel,
  ActivationSummaryPanel,
  HRUpdatePanel,
  HoldPanel,
  ITReviewPanel,
  ManagerDecision,
  PausePanel,
  ProvisionPanel,
  RejectedPanel,
} from './OnboardingPanels.jsx';
import {
  ClosurePanel,
  ClosedPanel,
  ManagerConfirmPanel,
  MonitoringPanel,
  RetentionPanel,
} from './OffboardingPanels.jsx';

function WorkflowMeta({ items }) {
  return (
    <Card className="side-card">
      <h2 className="side-card__title">Workflow facts</h2>
      <MetaList items={items} />
    </Card>
  );
}

function TalentCard({ employee, label }) {
  return (
    <Card className="side-card person-card">
      <Avatar name={employee.name} size="lg" />
      <div className="person-card__text">
        <a className="person-card__name" href={`#/directory/${employee.id}`}>{employee.name}</a>
        <span>{employee.title}</span>
        <span className="small muted">{employee.department} · {employee.office || employee.country}</span>
      </div>
      <dl className="person-card__facts">
        <div><dt>Manager</dt><dd>{employee.manager}</dd></div>
        <div><dt>Employment</dt><dd>{employee.employmentType || '—'}</dd></div>
        {label ? <div><dt>{label.k}</dt><dd>{label.v}</dd></div> : null}
      </dl>
    </Card>
  );
}

function WaitingCard({ owner, title, note, wf, employee, now }) {
  return (
    <Card className="panel stage-panel">
      <SectionHeader title={title} sub="This stage is owned by another role." />
      <WaitingNotice owner={owner} title={`Awaiting ${roleById[owner]?.short || owner}`} note={note} employeeId={employee.id} />
      <MetaList
        items={[
          { label: 'Request ID', value: wf.id },
          { label: 'Employee', value: `${employee.name} · ${employee.title}` },
          { label: 'Department', value: employee.department },
          { label: 'Stage entered', value: `${fmtDateTime(wf.stageEnteredAt)} (${timeAgo(wf.stageEnteredAt, now)})` },
        ]}
      />
    </Card>
  );
}

function OnboardingStage({ wf, employee }) {
  const { state, now } = useStore();
  const role = state.session.role;
  switch (wf.status) {
    case 'SUBMITTED':
      return role === 'manager' ? (
        <ManagerDecision wf={wf} employee={employee} />
      ) : (
        <WaitingCard owner="manager" now={now} title="Manager approval" note="The department manager approves, rejects or requests changes." wf={wf} employee={employee} />
      );
    case 'CHANGES_REQUESTED':
      return role === 'hr' ? (
        <HRUpdatePanel wf={wf} />
      ) : (
        <WaitingCard owner="hr" now={now} title="Changes requested" note="HR updates the request and resubmits it for manager approval." wf={wf} employee={employee} />
      );
    case 'IT_REVIEW':
      return <ITReviewPanel wf={wf} employee={employee} />;
    case 'ON_HOLD':
      return <HoldPanel wf={wf} />;
    case 'PAUSED_EQUIPMENT':
      return <PausePanel wf={wf} employee={employee} />;
    case 'READY_FOR_ACTIVATION':
      return <ProvisionPanel wf={wf} employee={employee} />;
    case 'PROVISIONED':
      return <AccountSummaryPanel wf={wf} employee={employee} />;
    case 'ACTIVE':
      return (
        <>
          <ActivationSummaryPanel wf={wf} employee={employee} />
          <FirstDayChecklist employee={employee} />
        </>
      );
    case 'REJECTED':
      return <RejectedPanel wf={wf} employee={employee} />;
    default:
      return null;
  }
}

function OffboardingStage({ off, employee }) {
  const { state, now } = useStore();
  const role = state.session.role;
  switch (off.status) {
    case 'INITIATED':
      return role === 'manager' ? (
        <ManagerConfirmPanel off={off} employee={employee} />
      ) : (
        <WaitingCard owner="manager" now={now} title="Manager confirmation" note="The manager confirms the last day, equipment return and handover." wf={off} employee={employee} />
      );
    case 'RETENTION_PENDING':
      return role === 'hr' ? (
        <RetentionPanel off={off} employee={employee} />
      ) : (
        <WaitingCard owner="hr" now={now} title="Retention policy selection" note="HR selects standard or extended retention before monitoring starts." wf={off} employee={employee} />
      );
    case 'RETAINED':
      return (
        <>
          <MonitoringPanel off={off} employee={employee} />
          <ClosurePanel off={off} employee={employee} />
        </>
      );
    case 'AWAITING_CLOSURE':
      return (
        <>
          <ClosurePanel off={off} employee={employee} />
          <MonitoringPanel off={off} employee={employee} />
        </>
      );
    case 'CLOSED':
      return <ClosedPanel off={off} employee={employee} />;
    default:
      return null;
  }
}

function AuditTimeline({ entries, now }) {
  return (
    <Card className="side-card">
      <h2 className="side-card__title">Workflow activity</h2>
      {entries.length === 0 ? (
        <p className="small muted">No activity recorded for this workflow yet.</p>
      ) : (
        <ol className="mini-timeline">
          {entries.map((a) => {
            const meta = AUDIT_META[a.action] || { label: a.action, icon: 'activity', tone: 'neutral' };
            return (
              <li key={a.id} className="mini-timeline__item">
                <span className={cx('mini-timeline__dot', `tone-${meta.tone}`)} aria-hidden="true"><Icon name={meta.icon} size={12} /></span>
                <div>
                  <strong>{meta.label}</strong>
                  <p>{a.detail}</p>
                  <span className="mini-timeline__meta">{a.actor} · {a.role} · {timeAgo(a.at, now)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

export default function WorkflowDetail() {
  const { state, now } = useStore();
  const { push } = useToast();
  const { segments } = useRoute();
  const id = segments[1] ? decodeURIComponent(segments[1]) : '';
  const wf = state.workflows.find((w) => w.id === id);
  const off = state.offboarding.find((o) => o.id === id);

  if (!wf && !off) {
    return (
      <EmptyState
        icon="workflow"
        title="Workflow not found"
        body={`No workflow matches “${id}”. It may have been reset with the demo data.`}
        action={<Button icon="arrowLeft" onClick={() => navigate('/workflows')}>Back to Workflow Center</Button>}
      />
    );
  }

  const isOnboarding = Boolean(wf);
  const record = wf || off;
  const employee = state.employees.find((e) => e.id === record.employeeId);
  if (!employee) {
    return <EmptyState icon="alert" title="Employee record missing" body="This workflow references an employee that no longer exists." />;
  }

  const next = nextAction(isOnboarding ? wf : { ...off, type: 'offboarding' });
  const deadline = isOnboarding ? wf.startDate : off.closureDate;
  const days = daysUntil(deadline, now);
  const inStage = timeAgo(record.stageEnteredAt, now);
  const workflowAudit = state.audit
    .filter((a) => a.workflowId === record.id)
    .sort((a, b) => new Date(b.at) - new Date(a.at));

  const stepCurrent = isOnboarding
    ? wf.status === 'REJECTED'
      ? wf.rejection?.role?.toLowerCase().includes('it')
        ? 2
        : 0
      : wf.status === 'ACTIVE'
        ? employee.firstDayTasks?.every((t) => t.done)
          ? 6
          : 5
        : onboardingStepIndex(wf.status)
    : off.status === 'CLOSED'
      ? OFF_STEP_LABELS.length
      : offboardingStepIndex(off.status);

  return (
    <div className="detail-page">
      <div className="detail-back">
        <Button variant="ghost" size="sm" icon="arrowLeft" onClick={() => navigate('/workflows')}>Workflow Center</Button>
      </div>

      <PageHeader
        eyebrow={`${isOnboarding ? 'Onboarding' : 'Offboarding'} · ${record.id}`}
        title={employee.name}
        subtitle={
          isOnboarding
            ? `${employee.title} · ${employee.department} · starts ${fmtDate(wf.startDate)}`
            : `${employee.title} · last working day ${fmtDate(off.lastWorkingDay)}`
        }
        actions={
          <>
            <Button variant="secondary" icon="user" onClick={() => navigate(`/directory/${employee.id}`)}>Employee profile</Button>
            <span className="header-status"><StatusBadge type={isOnboarding ? 'onboarding' : 'offboarding'} status={record.status} /></span>
          </>
        }
      />

      <Card className="stepper-card" aria-label="Workflow steps">
        <Stepper
          steps={isOnboarding ? ONB_STEP_LABELS : OFF_STEP_LABELS}
          current={stepCurrent}
          failed={isOnboarding && wf.status === 'REJECTED'}
          label={isOnboarding ? 'Onboarding progress' : 'Offboarding progress'}
        />
        <div className="stepper-card__meta">
          <span><Icon name="clock" size={14} /> In stage {inStage}</span>
          <span><Icon name="calendar" size={14} /> {isOnboarding ? 'Start' : 'Closure'} {fmtDate(deadline)} {days !== null ? `(${days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'today' : `in ${days}d`})` : ''}</span>
          {record.status !== 'CLOSED' && record.status !== 'ACTIVE' && record.status !== 'REJECTED' ? (
            <span><Icon name="user" size={14} /> Next: {next.label} · {roleById[next.owner]?.short || 'No owner'}</span>
          ) : null}
        </div>
      </Card>

      <div className="detail-layout">
        <div className="detail-main">
          {isOnboarding ? <OnboardingStage wf={wf} employee={employee} /> : <OffboardingStage off={off} employee={employee} />}
        </div>

        <aside className="detail-side" aria-label="Workflow context">
          <TalentCard
            employee={employee}
            label={isOnboarding ? { k: 'Start date', v: fmtDate(wf.startDate) } : { k: 'Last working day', v: fmtDate(off.lastWorkingDay) }}
          />
          <WorkflowMeta
            items={[
              { label: 'Request ID', value: record.id },
              { label: 'Status', value: <StatusBadge type={isOnboarding ? 'onboarding' : 'offboarding'} status={record.status} short /> },
              { label: 'Submitted', value: `${fmtDateTime(record.createdAt || record.initiatedAt)}` },
              { label: 'Stage entered', value: `${fmtDateTime(record.stageEnteredAt)}` },
              { label: isOnboarding ? 'Start date' : 'Scheduled closure', value: fmtDate(deadline) },
              isOnboarding
                ? { label: 'Equipment', value: `${wf.equipment.length} items` }
                : { label: 'Retention', value: off.retentionDays ? `${off.retentionDays} days (${off.retentionOption})` : 'Not selected' },
              { label: 'Audit events', value: `${workflowAudit.length}` },
            ]}
          />
          {isOnboarding ? (
            <Card className="side-card">
              <h2 className="side-card__title">Equipment & access</h2>
              <ul className="side-list">
                {wf.equipment.map((e) => (
                  <li key={e.id}><Icon name="monitor" size={14} />{e.label}<Badge tone="neutral">×{e.qty}</Badge></li>
                ))}
              </ul>
              <div className="chip-group">
                {wf.permissions.map((p) => <span className="chip chip--sm" key={p}>{p}</span>)}
              </div>
            </Card>
          ) : (
            <Card className="side-card">
              <h2 className="side-card__title">Departure</h2>
              <MetaList
                items={[
                  { label: 'Reason', value: off.reason || 'Not specified' },
                  { label: 'Retention start', value: off.retentionStart ? fmtDate(off.retentionStart) : 'Not started' },
                  { label: 'Mailbox until', value: off.mailboxEnd ? fmtDate(off.mailboxEnd) : '—' },
                  { label: 'Responsible', value: off.responsiblePerson || '—' },
                ]}
              />
            </Card>
          )}
          <AuditTimeline entries={workflowAudit} now={now} />
          <Button variant="secondary" icon="bell" onClick={() => {
            push('Notifications for this workflow are listed in the Notification Center and sidebar indicator.', { tone: 'info', title: 'Where to find alerts' });
            navigate('/notifications');
          }}>Related notifications</Button>
        </aside>
      </div>
    </div>
  );
}
