import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { metrics, unreadCount } from '../store/selectors.js';
import { roleById, AUDIT_META } from '../lib/constants.js';
import {
  onboardingDistribution,
  roleQueue,
  needsAttention,
  onboardingStepIndex,
  offboardingStepIndex,
  firstDayProgress,
  onboardingMeta,
  offboardingMeta,
} from '../lib/workflow.js';
import { fmtDate, timeAgo, relativeDays, daysUntil } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon from '../components/icons.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Callout,
  EmptyState,
  PageHeader,
  SectionHeader,
  StatusBadge,
  Stepper,
  cx,
} from '../components/ui.jsx';
import { ViewAsButton } from '../components/ActorHint.jsx';
import FirstDayChecklist from '../components/FirstDayChecklist.jsx';
import OnboardingFormModal from '../components/OnboardingForm.jsx';

const TOUR = [
  { id: 'A', title: 'Create a request', body: 'Submit a new onboarding as HR, then approve it as manager.', to: '/onboarding', cta: 'Open onboarding' },
  { id: 'B', title: 'Pause on equipment', body: 'Follow the paused Noah Jensen case, approve the investment, deliver and resume.', to: '/workflows/ONB-2042', cta: 'Open paused case' },
  { id: 'C', title: 'Rejected request', body: 'See a manager rejection with its preserved reason.', to: '/workflows/ONB-2044', cta: 'Open rejection' },
  { id: 'D', title: 'Standard offboarding', body: 'Elena Dubois: retention active, reminders scheduled, closure upcoming.', to: '/workflows/OFF-3001', cta: 'Open case' },
  { id: 'E', title: 'Extended retention', body: 'Kenji Tanaka: 90-day legal hold with authorization on record.', to: '/workflows/OFF-3002', cta: 'Open case' },
  { id: 'F', title: 'Missed deadline', body: 'Priya Nair: closure overdue and blocked by missing confirmations.', to: '/workflows/OFF-3003', cta: 'Open overdue case' },
];

function greeting(nowIso) {
  const h = new Date(nowIso).getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

function QueueCard() {
  const { state, now } = useStore();
  const role = state.session.role;
  const queue = roleQueue(state, role, now);
  const shown = queue.slice(0, 4);
  return (
    <Card className="panel">
      <SectionHeader
        title={`Your queue · ${roleById[role].label}`}
        sub="Workflows where the next action belongs to you."
        action={
          <a className="link" href="#/workflows">
            Workflow center <Icon name="arrowRight" size={14} />
          </a>
        }
      />
      {shown.length === 0 ? (
        <EmptyState
          icon="checkCircle"
          title="Nothing waiting for you"
          body="Your queue is clear. Items appear here as soon as a workflow reaches your role."
        />
      ) : (
        <ul className="queue">
          {shown.map((item) => {
            const d = daysUntil(item.deadline, now);
            return (
              <li key={`${item.type}-${item.id}`}>
                <a className={cx('queue-item', item.overdue && 'is-overdue')} href={`#${item.link}`}>
                  <span className={cx('queue-item__icon', `queue-item__icon--${item.type}`)} aria-hidden="true">
                    <Icon name={item.type === 'offboarding' ? 'userMinus' : item.type === 'investment' ? 'box' : 'userPlus'} size={17} />
                  </span>
                  <span className="queue-item__text">
                    <span className="queue-item__title">{item.title}</span>
                    <span className="queue-item__sub">{item.sub}</span>
                  </span>
                  <span className="queue-item__meta">
                    {item.type === 'investment' ? (
                      <Badge tone={item.status === 'SUBMITTED' ? 'warn' : 'accent'}>{item.status === 'SUBMITTED' ? 'Submitter approval' : 'Awaiting delivery'}</Badge>
                    ) : (
                      <StatusBadge type={item.type === 'onboarding' ? 'onboarding' : 'offboarding'} status={item.status} short />
                    )}
                    {item.deadline ? (
                      <span className={cx('queue-item__due', d !== null && d < 0 && 'is-late')}>
                        {d !== null && d < 0 ? `Overdue by ${Math.abs(d)}d` : `Due ${relativeDays(item.deadline, now)}`}
                      </span>
                    ) : null}
                  </span>
                  <Icon name="chevronRight" size={16} className="queue-item__chev" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {queue.length > shown.length ? (
        <p className="panel__foot">
          +{queue.length - shown.length} more in <a className="link" href="#/workflows">Workflow center</a>
        </p>
      ) : null}
    </Card>
  );
}

function AttentionCard() {
  const { state, now } = useStore();
  const items = needsAttention(state, now).slice(0, 4);
  return (
    <Card className="panel">
      <SectionHeader title="Needs attention" sub="Pauses, deadlines and missing confirmations." />
      {items.length === 0 ? (
        <EmptyState icon="checkCircle" title="No risks detected" body="Paused requests, overdue closures and missing confirmations will surface here." />
      ) : (
        <ul className="attention">
          {items.map((item) => (
            <li key={item.id}>
              <a className={cx('attention__item', `attention__item--${item.severity}`)} href={`#${item.link}`}>
                <span className="attention__icon" aria-hidden="true">
                  <Icon name={item.severity === 'danger' ? 'alert' : 'clock'} size={17} />
                </span>
                <span className="attention__text">
                  <span className="attention__title">{item.title}</span>
                  <span className="attention__body">{item.body}</span>
                </span>
                <span className="attention__cta">
                  {item.cta} <Icon name="arrowRight" size={14} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PipelineCard() {
  const { state } = useStore();
  const groups = onboardingDistribution(state);
  const max = Math.max(1, ...groups.map((g) => g.count));
  return (
    <Card className="panel">
      <SectionHeader
        title="Onboarding pipeline"
        sub="Requests by current stage."
        action={
          <a className="link" href="#/onboarding">
            Open <Icon name="arrowRight" size={14} />
          </a>
        }
      />
      <ul className="pipeline">
        {groups.map((g) => (
          <li key={g.key}>
            <a href="#/onboarding" className="pipeline__row">
              <span className="pipeline__label">
                <span className={cx('pipeline__dot', `tone-${g.tone}`)} aria-hidden="true" />
                {g.label}
              </span>
              <span className="pipeline__bar">
                <span className={cx('pipeline__fill', `tone-${g.tone}`)} style={{ width: `${g.count ? Math.max(6, (g.count / max) * 100) : 0}%` }} />
              </span>
              <span className="pipeline__count">{g.count}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="pipeline__foot">
        <span>Offboarding active</span>
        <strong>{state.offboarding.filter((o) => o.status !== 'CLOSED').length}</strong>
      </div>
    </Card>
  );
}

function ActivityCard() {
  const { state, now } = useStore();
  const entries = [...state.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  return (
    <Card className="panel">
      <SectionHeader
        title="Recent activity"
        sub="Every transition is recorded."
        action={
          <a className="link" href="#/audit">
            Audit log <Icon name="arrowRight" size={14} />
          </a>
        }
      />
      <ul className="timeline">
        {entries.map((entry) => {
          const meta = AUDIT_META[entry.action] || { icon: 'activity', tone: 'neutral', label: entry.action };
          return (
            <li key={entry.id} className="timeline__item">
              <span className={cx('timeline__dot', `tone-${meta.tone}`)} aria-hidden="true">
                <Icon name={meta.icon} size={13} />
              </span>
              <div className="timeline__body">
                <p className="timeline__text">
                  <strong>{entry.actor}</strong> — {meta.label}
                  {entry.workflowId ? (
                    <a className="timeline__link" href={`#/workflows/${entry.workflowId}`}>
                      {entry.workflowId}
                    </a>
                  ) : null}
                </p>
                {entry.detail ? <p className="timeline__detail">{entry.detail}</p> : null}
                <p className="timeline__time">
                  {timeAgo(entry.at, now)} · <span className="timeline__role">{entry.role}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function EmployeeHome() {
  const { state, now } = useStore();
  const emp = state.employees.find((e) => e.id === state.session.employeeId);
  if (!emp) {
    return <EmptyState icon="users" title="No employee selected" body="Use the role switcher to choose an employee persona." />;
  }
  const wf = state.workflows.find((w) => w.employeeId === emp.id);
  const off = state.offboarding.find((o) => o.employeeId === emp.id && o.status !== 'CLOSED') || state.offboarding.find((o) => o.employeeId === emp.id);
  const progress = firstDayProgress(emp);
  const myNotifications = state.notifications.filter((n) => n.audience.includes('employee') && n.employeeId === emp.id).slice(0, 3);
  const wfMeta = wf ? onboardingMeta(wf) : null;

  return (
    <>
      <PageHeader
        eyebrow="My LIFELINE"
        title={`Welcome, ${emp.name.split(' ')[0]}.`}
        subtitle={`${emp.title} · ${emp.department} · ${emp.office}, ${emp.country}`}
        actions={
          <Button variant="secondary" icon="user" onClick={() => navigate(`/directory/${emp.id}`)}>
            My profile
          </Button>
        }
      />

      {emp.lifecycleStatus === 'onboarding' && wf ? (
        <>
          {wf.status === 'PAUSED_EQUIPMENT' ? (
            <Callout tone="danger" icon="pause" title="Your start is paused — equipment unavailable" className="mb-20">
              IT is sourcing {wf.pause?.missingEquipment.map((m) => m.label).join(', ')}. Expected resolution{' '}
              {fmtDate(wf.pause?.expectedResolution)}. Your request stays active and resumes where it left off.
            </Callout>
          ) : wf.status === 'REJECTED' ? (
            <Callout tone="danger" icon="x" title="Your onboarding request was not approved" className="mb-20">
              {wf.rejection?.reason}
            </Callout>
          ) : (
            <Callout tone="info" icon="clock" title="Your onboarding is in progress" className="mb-20">
              Current stage: <strong>{wfMeta.label}</strong>. Next action: {wfMeta.hint.toLowerCase()}.
            </Callout>
          )}
          <div className="emp-grid">
            <Card className="panel">
              <SectionHeader title="Your onboarding progress" sub={`Request ${wf.id} · starts ${fmtDate(emp.startDate)}`} />
              <Stepper steps={['Request submitted', 'Manager approval', 'IT verification', 'Account provisioning', 'Activation', 'First day']} current={onboardingStepIndex(wf.status)} failed={wf.status === 'REJECTED'} />
              <div className="onb-next">
                <div>
                  <span className="label">Next step owned by</span>
                  <strong>{wfMeta.owner ? roleById[wfMeta.owner].person : 'No action required'}</strong>
                  <p>{wfMeta.hint}</p>
                </div>
                {wfMeta.owner ? <ViewAsButton role={wfMeta.owner} /> : null}
              </div>
            </Card>
            <Card className="panel">
              <SectionHeader title="What happens next" />
              <ul className="plain-list">
                <li><Icon name="search" size={16} /> IT verifies equipment and access after manager approval.</li>
                <li><Icon name="key" size={16} /> You receive a simulated activation code through a secure channel.</li>
                <li><Icon name="checkSquare" size={16} /> On your first day, complete the guided checklist.</li>
              </ul>
            </Card>
          </div>
        </>
      ) : null}

      {emp.lifecycleStatus === 'provisioned' && emp.account ? (
        <Card className="panel mb-20 activation-panel">
          <div className="activation-panel__head">
            <div>
              <Badge tone="accent" icon="key">Account provisioned</Badge>
              <h2>Your account is ready — activation is the last IT step</h2>
              <p>IT will confirm activation. Until then, keep your invitation code private.</p>
            </div>
            <div className="code-box">
              <span>Simulated activation code</span>
              <strong>{emp.account.invitationCode}</strong>
              <small>Demo only — no real credentials are issued.</small>
            </div>
          </div>
        </Card>
      ) : null}

      {emp.lifecycleStatus === 'active' ? (
        <div className="emp-grid">
          <div className="emp-main">
            <FirstDayChecklist employee={emp} />
            <Card className="panel">
              <SectionHeader title="Your account" sub="Managed by IT · simulated credentials" />
              <dl className="detail-grid">
                <div><dt>Username</dt><dd>{emp.account?.username}</dd></div>
                <div><dt>Corporate email</dt><dd>{emp.account?.email}</dd></div>
                <div><dt>Manager</dt><dd>{emp.manager}</dd></div>
                <div><dt>Start date</dt><dd>{fmtDate(emp.startDate)}</dd></div>
                <div><dt>MFA</dt><dd><Badge tone="success" icon="shield">Enabled</Badge></dd></div>
                <div><dt>First-day progress</dt><dd>{progress.done}/{progress.total} tasks</dd></div>
              </dl>
              <div className="chip-group" aria-label="Assigned equipment">
                {(emp.account?.equipment || []).map((e) => (
                  <span className="chip" key={e.id}><Icon name="monitor" size={13} /> {e.label}</span>
                ))}
              </div>
            </Card>
          </div>
          <aside className="emp-side">
            <Card className="panel profile-mini">
              <Avatar name={emp.name} size="xl" />
              <h2>{emp.name}</h2>
              <p>{emp.title}</p>
              <Badge tone="success" icon="checkCircle">Active account</Badge>
              <MetaMini items={[['Department', emp.department], ['Office', `${emp.office}, ${emp.country}`], ['Employment', emp.employmentType], ['Joined', fmtDate(emp.startDate)]]} />
            </Card>
            {off ? (
              <Card className="panel">
                <SectionHeader title="Departure status" />
                <StatusBadge type="offboarding" status={off.status} />
                <MetaMini
                  items={[
                    ['Last working day', fmtDate(off.lastWorkingDay)],
                    ['Scheduled closure', off.closureDate ? fmtDate(off.closureDate) : 'Pending retention'],
                    ['Mailbox monitored until', off.mailboxEnd ? fmtDate(off.mailboxEnd) : 'Pending'],
                  ]}
                />
                <p className="small muted">{offboardingMeta(off).hint}.</p>
                <a className="link" href={`#/directory/${emp.id}`}>See departure details <Icon name="arrowRight" size={13} /></a>
              </Card>
            ) : null}
            <Card className="panel">
              <SectionHeader title="Your updates" />
              {myNotifications.length === 0 ? (
                <p className="muted small">No new updates.</p>
              ) : (
                <ul className="mini-notifs">
                  {myNotifications.map((n) => (
                    <li key={n.id}>
                      <span className={cx('mini-notifs__dot', `tone-${n.priority === 'urgent' ? 'danger' : n.priority === 'action' ? 'warn' : 'info'}`)} aria-hidden="true" />
                      <div>
                        <p>{n.title}</p>
                        <small>{timeAgo(n.at, now)}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </aside>
        </div>
      ) : null}

      {emp.lifecycleStatus === 'offboarding' && off ? (
        <div className="emp-grid">
          <Card className="panel">
            <SectionHeader title="Your departure" sub={`Case ${off.id}`} />
            <StatusBadge type="offboarding" status={off.status} />
            <Stepper steps={['Departure initiated', 'Manager confirmation', 'Retention policy', 'Monitoring & reminders', 'Final closure']} current={offboardingStepIndex(off.status)} />
            <div className="callout-inline">
              <Icon name="clock" size={16} />
              {off.closureDate
                ? `Your mailbox stays monitored until ${fmtDate(off.mailboxEnd)}; the account is scheduled to close on ${fmtDate(off.closureDate)}.`
                : 'Your manager must confirm the departure, then HR selects the retention policy.'}
            </div>
          </Card>
          <Card className="panel">
            <SectionHeader title="Access summary" />
            <MetaMini
              items={[
                ['Account state', emp.account?.status === 'suspended' ? 'Suspended — mailbox only' : 'Active'],
                ['Mailbox monitoring ends', off.mailboxEnd ? fmtDate(off.mailboxEnd) : 'Pending'],
                ['Scheduled closure', off.closureDate ? fmtDate(off.closureDate) : 'Pending'],
                ['Responsible for closure', off.responsiblePerson || 'Marc Dubois'],
              ]}
            />
            <p className="small muted">Your manager and HR remain responsible for handover and equipment return.</p>
          </Card>
        </div>
      ) : null}

      {emp.lifecycleStatus === 'closed' ? (
        <Card className="panel">
          <EmptyState icon="lock" title="This account is closed" body="The retention period is complete and all closure checks were satisfied. Historical activity remains in the audit log." action={<Button variant="secondary" onClick={() => navigate('/audit')}>Open audit log</Button>} />
        </Card>
      ) : null}
    </>
  );
}

function MetaMini({ items }) {
  return (
    <dl className="meta-mini">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Overview() {
  const { state, now } = useStore();
  const [newOpen, setNewOpen] = useState(false);
  if (state.session.role === 'employee') return <EmployeeHome />;

  const role = roleById[state.session.role];
  const m = metrics(state, now);
  const attention = needsAttention(state, now);
  const countries = new Set(state.employees.map((e) => e.country)).size;
  const unread = unreadCount(state);

  const kpis = [
    { label: 'Total employees', value: m.totalEmployees, icon: 'users', tone: 'blue', sub: `${countries} countries · active records`, to: '/directory' },
    { label: 'Active accounts', value: m.activeAccounts, icon: 'shieldCheck', tone: 'green', sub: 'Provisioned and in use', to: '/directory' },
    { label: 'Pending onboarding', value: m.pendingOnboarding, icon: 'userPlus', tone: 'cyan', sub: 'Across all workflow stages', to: '/onboarding' },
    { label: 'Paused requests', value: m.pausedRequests, icon: 'box', tone: m.pausedRequests ? 'red' : 'slate', sub: 'Waiting for equipment', to: '/onboarding' },
    { label: 'Active offboarding', value: m.activeOffboarding, icon: 'userMinus', tone: 'amber', sub: `${m.upcomingClosures} closure${m.upcomingClosures === 1 ? '' : 's'} within 7 days`, to: '/offboarding' },
    { label: 'Awaiting closure', value: m.awaitingClosure, icon: 'lock', tone: m.awaitingClosure ? 'red' : 'slate', sub: 'Final IT confirmation', to: '/offboarding' },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Lifecycle overview"
        title={`Good ${greeting(now)}, ${role.person.split(' ')[0]}.`}
        subtitle={`${attention.length} item${attention.length === 1 ? '' : 's'} need attention · ${unread} unread update${unread === 1 ? '' : 's'} · every step has an owner.`}
        actions={
          <>
            {state.session.role === 'hr' ? (
              <Button variant="primary" icon="plus" onClick={() => setNewOpen(true)}>
                New employee
              </Button>
            ) : (
              <Button variant="primary" icon="workflow" onClick={() => navigate('/workflows')}>
                Open workflow center
              </Button>
            )}
          </>
        }
      />

      <div className="kpi-grid">
        {kpis.map((k) => (
          <a key={k.label} className="kpi" href={`#${k.to}`}>
            <span className={cx('kpi__icon', `kpi__icon--${k.tone}`)} aria-hidden="true">
              <Icon name={k.icon} size={19} />
            </span>
            <span className="kpi__label">{k.label}</span>
            <span className="kpi__value">{k.value}</span>
            <span className="kpi__sub">{k.sub}</span>
            <Icon name="arrowUpRight" size={15} className="kpi__arrow" />
          </a>
        ))}
      </div>

      <div className="overview-grid">
        <div className="overview-main">
          <QueueCard />
          <AttentionCard />
        </div>
        <div className="overview-side">
          <PipelineCard />
          <ActivityCard />
        </div>
      </div>

      <section className="tour" aria-labelledby="tour-title">
        <div className="tour__head">
          <div>
            <p className="eyebrow">Judge's rapid demo</p>
            <h2 id="tour-title">Six scenarios, seeded and ready</h2>
            <p>Switch roles from the top bar at any point. Every seeded case is live and editable.</p>
          </div>
          <Badge tone="accent" icon="zap">Presentation mode</Badge>
        </div>
        <div className="tour__grid">
          {TOUR.map((t) => (
            <a key={t.id} href={`#${t.to}`} className="tour__card">
              <span className="tour__tag">{t.id}</span>
              <span className="tour__text">
                <strong>{t.title}</strong>
                <span>{t.body}</span>
              </span>
              <span className="tour__cta">
                {t.cta} <Icon name="arrowRight" size={13} />
              </span>
            </a>
          ))}
        </div>
      </section>

      <OnboardingFormModal open={newOpen} onClose={() => setNewOpen(false)} />
    </>
  );
}
