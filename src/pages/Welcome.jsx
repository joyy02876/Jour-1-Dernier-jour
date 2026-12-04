import React from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { metrics } from '../store/selectors.js';
import { DAY_MS } from '../lib/constants.js';
import { daysUntil } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon, { LogoMark } from '../components/icons.jsx';
import { Avatar, Badge, Button, StatusBadge, cx } from '../components/ui.jsx';

const FLOW = [
  {
    n: '01',
    icon: 'userPlus',
    title: 'Request',
    copy: 'HR opens a case with role, start date, equipment and access needs.',
  },
  {
    n: '02',
    icon: 'shieldCheck',
    title: 'Approve',
    copy: 'Manager sign-off, then IT verification. A rejection must carry a reason.',
  },
  {
    n: '03',
    icon: 'box',
    title: 'Prepare',
    copy: 'Equipment is reserved. A stock-out pauses the case and raises an investment request.',
  },
  {
    n: '04',
    icon: 'key',
    title: 'Activate',
    copy: 'Invitation code, permissions and a first-day checklist, in one handoff.',
  },
  {
    n: '05',
    icon: 'lock',
    title: 'Retire',
    copy: 'Retention clock, mailbox monitoring, reminders and a five-check closure.',
  },
];

const ROLES = [
  {
    role: 'HR operations',
    icon: 'users',
    tone: 'blue',
    copy: 'Owns requests, retention policy and the audit trail.',
  },
  {
    role: 'IT operations',
    icon: 'monitor',
    tone: 'cyan',
    copy: 'Verifies equipment, provisions accounts and closes cases.',
  },
  {
    role: 'Managers',
    icon: 'briefcase',
    tone: 'violet',
    copy: 'Approve hires, confirm departures and hand over work.',
  },
  {
    role: 'Employees',
    icon: 'user',
    tone: 'green',
    copy: 'See a first-day plan or a calm, fully checked exit.',
  },
];

function retentionProgress(off, now) {
  if (!off?.retentionStart || !off?.closureDate) return null;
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

function scrollToHow() {
  document.getElementById('landing-how')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function skipToMain(event) {
  event.preventDefault();
  document.getElementById('main')?.focus();
}

export default function Welcome() {
  const { state, act, now } = useStore();
  const m = metrics(state, now);
  const dark = Boolean(state.settings.appearance?.darkMode);
  const openCases = m.pendingOnboarding + m.activeOffboarding;

  const pausedCase =
    state.workflows.find((w) => w.status === 'PAUSED_EQUIPMENT') ||
    state.workflows.find((w) => !['ACTIVE', 'REJECTED'].includes(w.status)) ||
    state.workflows[0];
  const pausedEmployee = state.employees.find((e) => e.id === pausedCase?.employeeId);

  const holdCase =
    state.offboarding.find((o) => o.retentionOption === 'extended' && o.status === 'RETAINED') ||
    state.offboarding.find((o) => o.status === 'RETAINED') ||
    state.offboarding.find((o) => o.status !== 'CLOSED') ||
    state.offboarding[0];
  const holdEmployee = state.employees.find((e) => e.id === holdCase?.employeeId);
  const progress = retentionProgress(holdCase, now);
  const daysLeft = holdCase?.closureDate ? daysUntil(holdCase.closureDate, now) : null;
  const closureLine =
    daysLeft === null
      ? 'Retention scheduled'
      : daysLeft < 0
        ? `Closure overdue by ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'}`
        : `Closure in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;

  const gateCase =
    state.offboarding.find((o) => o.status === 'AWAITING_CLOSURE') ||
    state.offboarding.find((o) => o.status === 'RETAINED') ||
    state.offboarding[0];
  const gateEmployee = state.employees.find((e) => e.id === gateCase?.employeeId);

  const pausedNote =
    pausedCase?.status === 'PAUSED_EQUIPMENT'
      ? `Equipment paused · ${pausedCase.pause?.responsibleDepartment || 'Procurement'}`
      : 'Case in progress · HR and IT';

  const holdNote =
    holdCase?.status === 'AWAITING_CLOSURE'
      ? 'Awaiting final closure · IT owns the last check'
      : 'Retention and mailbox watch · reminders scheduled';

  const toggleTheme = () => {
    act('SETTINGS_UPDATE', { patch: { appearance: { darkMode: !dark } } });
  };

  return (
    <div className="landing">
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to main content
      </a>

      <header className="landing-nav">
        <a className="landing-brand" href="#/welcome" aria-label="LIFELINE — back to the opening page">
          <span className="landing-brand__mark">
            <LogoMark size={32} />
          </span>
          <span className="landing-brand__text">
            <span className="landing-brand__name">LIFELINE</span>
            <span className="landing-brand__sub">FläktGroup lifecycle ops</span>
          </span>
        </a>
        <div className="landing-nav__actions">
          <button
            type="button"
            className="landing-theme"
            onClick={toggleTheme}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <Button variant="primary" iconRight="arrowRight" onClick={() => navigate('/overview')}>
            Enter demo
          </Button>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero__copy">
            <p className="landing-kicker">
              <span className="landing-kicker__dot" aria-hidden="true" />
              Nuit de l&apos;Info 2026 · FläktGroup
            </p>
            <h1 id="landing-title" className="landing-title">
              Every account has a beginning.
              <span className="landing-title__accent">Every departure has a process.</span>
            </h1>
            <p className="landing-lede">
              LIFELINE orchestrates the whole employee lifecycle — approvals, equipment, access,
              retention and closure — in one calm workspace that never loses a handoff.
            </p>
            <div className="landing-actions">
              <Button variant="primary" size="lg" iconRight="arrowRight" onClick={() => navigate('/overview')}>
                Enter the demo
              </Button>
              <button type="button" className="landing-jump" onClick={scrollToHow}>
                Explore the lifecycle <Icon name="chevronDown" size={16} />
              </button>
            </div>
            <dl className="landing-proof">
              <div>
                <dt>People in the demo</dt>
                <dd>{String(state.employees.length).padStart(2, '0')}</dd>
              </div>
              <div>
                <dt>Open lifecycle cases</dt>
                <dd>{String(openCases).padStart(2, '0')}</dd>
              </div>
              <div>
                <dt>Role-aware views</dt>
                <dd>04</dd>
              </div>
            </dl>
          </div>

          <div className="landing-hero__visual">
            <div className="landing-console" aria-label="Preview of the LIFELINE lifecycle console">
              <div className="lconsole__head">
                <span className="lconsole__title">
                  <span className="lconsole__window" aria-hidden="true"><i /><i /><i /></span>
                  Lifecycle control
                </span>
                <span className="lconsole__live">
                  <span aria-hidden="true" /> Live demo
                </span>
              </div>

              <div className="lconsole__body">
                <div className="lcase">
                  <Avatar name={pausedEmployee?.name || 'New hire'} size="sm" />
                  <div className="lcase__main">
                    <div className="lcase__line">
                      <span className="lcase__id">{pausedCase?.id || 'ONB-2042'}</span>
                      {pausedCase ? <StatusBadge type="onboarding" status={pausedCase.status} short /> : null}
                    </div>
                    <strong>{pausedEmployee?.name || 'Incoming hire'}</strong>
                    <span className="lcase__note">{pausedNote}</span>
                    <div className="lbar" aria-hidden="true">
                      <span style={{ width: pausedCase?.status === 'PAUSED_EQUIPMENT' ? '52%' : '68%' }} />
                    </div>
                  </div>
                </div>

                <div className="lcase">
                  <Avatar name={holdEmployee?.name || 'Leaving employee'} size="sm" />
                  <div className="lcase__main">
                    <div className="lcase__line">
                      <span className="lcase__id">{holdCase?.id || 'OFF-3002'}</span>
                      {holdCase ? <StatusBadge type="offboarding" status={holdCase.status} short /> : null}
                    </div>
                    <strong>{holdEmployee?.name || 'Leaving employee'}</strong>
                    <span className="lcase__note">{holdNote}</span>
                    <div className="lbar" aria-hidden="true">
                      <span className="lbar__cyan" style={{ width: `${progress?.pct ?? 46}%` }} />
                    </div>
                    <span className="lcase__progress">
                      {progress ? `Day ${progress.day} of ${progress.total}` : 'Retention timeline'}
                      <span>{closureLine}</span>
                    </span>
                  </div>
                </div>

                <div className="lcase__checks">
                  <span className="lcheck is-done"><Icon name="checkCircle" size={13} /> Manager</span>
                  <span className="lcheck is-done"><Icon name="checkCircle" size={13} /> Equipment</span>
                  <span className="lcheck is-done"><Icon name="checkCircle" size={13} /> Handover</span>
                  <span className="lcheck"><Icon name="lock" size={13} /> Closure</span>
                </div>
                <p className="lconsole__foot">Final closure stays locked until all five checks pass.</p>
              </div>
            </div>

            <div className="landing-float landing-float--top" aria-hidden="true">
              <span className="landing-float__icon tone-green"><Icon name="bell" size={15} /></span>
              <span><strong>Reminder sent</strong><small>7 days before closure</small></span>
            </div>
            <div className="landing-float landing-float--bottom" aria-hidden="true">
              <span className="landing-float__icon tone-blue"><Icon name="checkCircle" size={15} /></span>
              <span><strong>Investment approved</strong><small>Workflow resumed automatically</small></span>
            </div>
          </div>
        </section>

        <section className="landing-band" id="landing-how" aria-labelledby="landing-how-title">
          <div className="landing-section">
            <div className="landing-section__head">
              <p className="landing-kicker">
                <span className="landing-kicker__dot" aria-hidden="true" />
                One lifecycle, end to end
              </p>
              <h2 id="landing-how-title">The handoffs are the product.</h2>
              <p className="landing-section__intro">
                Most lifecycle tools stop at a checklist. LIFELINE owns the space between the
                steps — who is blocking, what is missing and what happens next.
              </p>
            </div>

            <ol className="landing-flow">
              {FLOW.map((step) => (
                <li className="landing-step" key={step.n}>
                  <div className="landing-step__top">
                    <span className="landing-step__num">{step.n}</span>
                    <span className="landing-step__icon" aria-hidden="true">
                      <Icon name={step.icon} size={17} />
                    </span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-section landing-section--tight" aria-labelledby="landing-inside-title">
          <div className="landing-section__head">
            <p className="landing-kicker">
              <span className="landing-kicker__dot" aria-hidden="true" />
              Inside the demo
            </p>
            <h2 id="landing-inside-title">Three cases are already waiting.</h2>
            <p className="landing-section__intro">
              The demo opens with seeded scenarios that show the difficult parts, not just the
              happy path. Open one and follow it through.
            </p>
          </div>

          <div className="landing-scenarios">
            <article className="landing-scenario">
              <div className="landing-scenario__top">
                <span className="landing-scenario__icon tone-warn" aria-hidden="true"><Icon name="pause" size={18} /></span>
                <Badge tone="warn">{pausedCase?.id || 'ONB-2042'}</Badge>
              </div>
              <p className="landing-scenario__tag">Paused onboarding</p>
              <h3>A stock-out should not stall day one.</h3>
              <p>
                When equipment is unavailable, the workflow pauses with an owner and an
                investment request. Approval resumes it exactly where it stopped.
              </p>
              <a className="landing-scenario__link" href={pausedCase ? `#/workflows/${pausedCase.id}` : '#/overview'}>
                Open this case <Icon name="arrowRight" size={15} />
              </a>
            </article>

            <article className="landing-scenario">
              <div className="landing-scenario__top">
                <span className="landing-scenario__icon tone-cyan" aria-hidden="true"><Icon name="shield" size={18} /></span>
                <Badge tone="accent">{holdCase?.id || 'OFF-3002'}</Badge>
              </div>
              <p className="landing-scenario__tag">Extended retention</p>
              <h3>Ninety days, fully accounted for.</h3>
              <p>
                The mailbox stays monitored, every reminder is logged and the retention clock is
                visible to HR, IT and the manager.
              </p>
              <a className="landing-scenario__link" href={holdCase ? `#/workflows/${holdCase.id}` : '#/overview'}>
                Open this case <Icon name="arrowRight" size={15} />
              </a>
            </article>

            <article className="landing-scenario">
              <div className="landing-scenario__top">
                <span className="landing-scenario__icon tone-danger" aria-hidden="true"><Icon name="lock" size={18} /></span>
                <Badge tone="danger">{gateCase?.id || 'OFF-3003'}</Badge>
              </div>
              <p className="landing-scenario__tag">Closure gate</p>
              <h3>Nothing closes with a check missing.</h3>
              <p>
                Equipment, handover, manager confirmation, retention and reminders must all pass
                before IT can archive {gateEmployee?.name || 'the case'}.
              </p>
              <a className="landing-scenario__link" href={gateCase ? `#/workflows/${gateCase.id}` : '#/overview'}>
                Open this case <Icon name="arrowRight" size={15} />
              </a>
            </article>
          </div>
        </section>

        <section className="landing-band" aria-labelledby="landing-roles-title">
          <div className="landing-section">
            <div className="landing-section__head">
              <p className="landing-kicker">
                <span className="landing-kicker__dot" aria-hidden="true" />
                One source of truth
              </p>
              <h2 id="landing-roles-title">Every role sees exactly what they need.</h2>
              <p className="landing-section__intro">
                Switch between HR, IT, manager and employee views without losing the thread. The
                data stays the same; the work in front of you changes.
              </p>
            </div>
            <div className="landing-roles">
              {ROLES.map((role) => (
                <article className="landing-role" key={role.role}>
                  <span className={cx('landing-role__icon', `tone-${role.tone}`)} aria-hidden="true">
                    <Icon name={role.icon} size={19} />
                  </span>
                  <h3>{role.role}</h3>
                  <p>{role.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-cta-wrap" aria-labelledby="landing-cta-title">
          <div className="landing-cta">
            <div className="landing-cta__mark" aria-hidden="true"><LogoMark size={64} /></div>
            <p className="landing-kicker landing-kicker--light">
              <span className="landing-kicker__dot" aria-hidden="true" />
              Ready when you are
            </p>
            <h2 id="landing-cta-title">Walk the whole lifecycle.</h2>
            <p>
              Start as HR, approve as a manager, provision as IT, then step into the employee
              view. Every action writes to the same audit trail.
            </p>
            <Button variant="primary" size="lg" iconRight="arrowRight" onClick={() => navigate('/overview')}>
              Enter the workspace
            </Button>
            <p className="landing-cta__note">No sign-up · fictional people and credentials · data stays in this browser</p>
          </div>
        </section>
      </main>

      <footer className="landing-foot">
        <span className="landing-foot__brand">
          <LogoMark size={24} /> LIFELINE · FläktGroup
        </span>
        <p>Prototype for Nuit de l&apos;Info 2026. Every person, email and credential is fictional.</p>
        <span className="landing-foot__meta">Every account has a beginning.</span>
      </footer>
    </div>
  );
}
