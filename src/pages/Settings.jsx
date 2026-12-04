import React, { useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { DAY_MS, ORG } from '../lib/constants.js';
import { fmtDate } from '../lib/dates.js';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/icons.jsx';
import {
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  ConfirmDialog,
  Field,
  PageHeader,
  SectionHeader,
  Switch,
} from '../components/ui.jsx';

const LEAD_OPTIONS = [30, 14, 7, 3, 1];

export default function Settings() {
  const { state, act, now } = useStore();
  const { push } = useToast();
  const settings = state.settings;
  const a11y = settings.accessibility;
  const darkMode = Boolean(settings.appearance?.darkMode);
  const offsetDays = Math.round(state.clockOffsetMs / DAY_MS);

  const [standard, setStandard] = useState(String(settings.standardRetentionDays));
  const [extended, setExtended] = useState(String(settings.extendedRetentionDays));
  const [mailbox, setMailbox] = useState(String(settings.mailboxMonitoringDays));
  const [leads, setLeads] = useState(settings.reminderLeadDays);
  const [errors, setErrors] = useState({});
  const [resetOpen, setResetOpen] = useState(false);

  const toggleLead = (d) => {
    setLeads((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));
  };

  const savePolicy = () => {
    const next = {};
    for (const [key, value, label] of [
      ['standard', standard, 'Standard retention'],
      ['extended', extended, 'Extended retention'],
      ['mailbox', mailbox, 'Mailbox monitoring'],
    ]) {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 1 || num > 730) next[key] = `${label} must be between 1 and 730 days.`;
    }
    if (Number(standard) > Number(extended)) next.standard = 'Standard retention cannot exceed extended retention.';
    if (leads.length === 0) next.leads = 'Select at least one reminder lead time.';
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`policy-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    act('SETTINGS_UPDATE', {
      patch: {
        standardRetentionDays: Number(standard),
        extendedRetentionDays: Number(extended),
        mailboxMonitoringDays: Number(mailbox),
        reminderLeadDays: leads,
      },
    });
    push('Retention and reminder policy saved. Existing departures keep their configured schedule.', {
      title: 'Settings saved',
    });
  };

  const setA11y = (key, value) => {
    act('SETTINGS_UPDATE', { patch: { accessibility: { [key]: value } } });
    push(value ? 'Accessibility option enabled.' : 'Accessibility option disabled.', { tone: 'info' });
  };

  const setDarkMode = (value) => {
    act('SETTINGS_UPDATE', { patch: { appearance: { darkMode: value } } });
    push(value ? 'Dark mode enabled.' : 'Light mode enabled.', { tone: 'info' });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        subtitle="Configurable retention policies, reminder cadence, accessibility preferences and demonstration controls."
      />

      <div className="settings-layout">
        <div className="settings-main">
          <Card className="settings-card">
            <SectionHeader
              title="Retention & reminder policy"
              sub="Applied to new departure cases. Disclosure: these are demonstration policies, not universal GDPR retention periods."
              action={<Badge tone="accent" icon="shield">{settings.standardRetentionDays}d / {settings.extendedRetentionDays}d</Badge>}
            />
            <div className="form-grid">
              <Field
                label="Standard retention (days)"
                htmlFor="policy-standard"
                required
                error={errors.standard}
                hint="Used when HR selects the standard policy at departure."
              >
                <input
                  id="policy-standard"
                  className="input"
                  type="number"
                  min="1"
                  max="730"
                  value={standard}
                  aria-invalid={Boolean(errors.standard)}
                  onChange={(e) => setStandard(e.target.value)}
                />
              </Field>
              <Field
                label="Extended retention (days)"
                htmlFor="policy-extended"
                required
                error={errors.extended}
                hint="Requires a justification and authorization per departure."
              >
                <input
                  id="policy-extended"
                  className="input"
                  type="number"
                  min="1"
                  max="730"
                  value={extended}
                  aria-invalid={Boolean(errors.extended)}
                  onChange={(e) => setExtended(e.target.value)}
                />
              </Field>
              <Field
                label="Mailbox monitoring (days)"
                htmlFor="policy-mailbox"
                required
                error={errors.mailbox}
                hint="Capped at the retention duration when applied."
              >
                <input
                  id="policy-mailbox"
                  className="input"
                  type="number"
                  min="1"
                  max="730"
                  value={mailbox}
                  aria-invalid={Boolean(errors.mailbox)}
                  onChange={(e) => setMailbox(e.target.value)}
                />
              </Field>
            </div>
            <fieldset className="form-section" id="policy-leads" tabIndex="-1">
              <legend>Reminder lead times</legend>
              <p className="form-note">Automated reminders are generated this many days before the scheduled closure.</p>
              <div className="check-grid check-grid--inline">
                {LEAD_OPTIONS.map((d) => (
                  <Checkbox
                    key={d}
                    id={`lead-${d}`}
                    label={`T-${d} days`}
                    checked={leads.includes(d)}
                    onChange={() => toggleLead(d)}
                  />
                ))}
              </div>
              {errors.leads ? <p className="field__error" role="alert"><Icon name="alert" size={14} />{errors.leads}</p> : null}
            </fieldset>
            <Callout tone="warn" icon="info" title="Company policy must be defined with Legal / DPO">
              Changing durations does not modify existing departures. New retention selections and newly generated
              reminders use the saved values. LIFELINE does not assert legal compliance on its own.
            </Callout>
            <div className="stage-actions">
              <Button variant="primary" icon="check" onClick={savePolicy}>Save policy</Button>
            </div>
          </Card>

          <Card className="settings-card">
            <SectionHeader
              title="Appearance & accessibility"
              sub="WCAG 2.2 AA is the design target. Preferences apply immediately across the application."
            />
            <div className="switch-list">
              <Switch
                id="a11y-dark"
                label="Dark mode"
                description="Switches the interface to a low-light palette. The preference is saved in this browser."
                checked={darkMode}
                onChange={setDarkMode}
              />
              <Switch
                id="a11y-large"
                label="Increase text size"
                description="Raises the base font size and line height for readability."
                checked={a11y.largeText}
                onChange={(v) => setA11y('largeText', v)}
              />
              <Switch
                id="a11y-contrast"
                label="High contrast mode"
                description="Stronger text, border and status contrast."
                checked={a11y.highContrast}
                onChange={(v) => setA11y('highContrast', v)}
              />
              <Switch
                id="a11y-motion"
                label="Reduce animations"
                description="Disables transitions and motion effects."
                checked={a11y.reduceMotion}
                onChange={(v) => setA11y('reduceMotion', v)}
              />
              <Switch
                id="a11y-focus"
                label="Enhanced focus visibility"
                description="Thicker, higher-contrast keyboard focus rings."
                checked={a11y.enhancedFocus}
                onChange={(v) => setA11y('enhancedFocus', v)}
              />
            </div>
            <div className="a11y-notes">
              <span><Icon name="check" size={14} /> Status is never conveyed by color alone — badges include icons and text.</span>
              <span><Icon name="check" size={14} /> Modals trap focus, close with Escape and return focus to the trigger.</span>
              <span><Icon name="check" size={14} /> Tables, tabs and progress indicators expose semantic roles and labels.</span>
            </div>
          </Card>
        </div>

        <aside className="settings-side" aria-label="Demo controls">
          <Card className="settings-card">
            <SectionHeader title="Demo clock" sub="Advance time to see reminders fire and retention periods finish." />
            <div className="clock-readout">
              <span className="label">Simulated date</span>
              <strong>{fmtDate(now.slice(0, 10))}</strong>
              <Badge tone={offsetDays ? 'accent' : 'neutral'} icon="clock">
                {offsetDays ? `+${offsetDays} days` : 'Real time'}
              </Badge>
            </div>
            <div className="clock-buttons">
              {[7, 30, 90].map((d) => (
                <Button key={d} variant="secondary" size="sm" onClick={() => {
                  act('CLOCK_ADVANCE', { days: d });
                  push(`Clock advanced ${d} days. Due reminders and closures are applied.`, { tone: 'info', title: `+${d} days` });
                }}>+{d} days</Button>
              ))}
            </div>
            <Button variant="ghost" icon="rotate" onClick={() => {
              act('CLOCK_ADVANCE', { days: -offsetDays });
              push('Clock returned to real time.', { tone: 'info' });
            }} disabled={!offsetDays}>Reset clock</Button>
            <p className="small muted">
              The demo clock is persisted locally. Advancing it generates due reminders and moves retention cases to
              Awaiting closure — it does not alter real dates.
            </p>
          </Card>

          <Card className="settings-card">
            <SectionHeader title="Demo data" sub="Seeded scenarios A–F so the judges see a working system immediately." />
            <ul className="plain-list plain-list--tight">
              <li><Icon name="checkCircle" size={15} /> {state.employees.length} fictional employees across {new Set(state.employees.map((e) => e.country)).size} countries</li>
              <li><Icon name="checkCircle" size={15} /> Paused equipment case with investment request</li>
              <li><Icon name="checkCircle" size={15} /> Extended retention and overdue closure cases</li>
            </ul>
            <Button variant="danger" icon="refresh" onClick={() => setResetOpen(true)}>Reset demo data</Button>
            <p className="small muted">All local changes, audit entries and notifications are replaced by the seeded dataset.</p>
            <ConfirmDialog
              open={resetOpen}
              title="Reset the demonstration?"
              description="Every locally persisted change will be discarded and the original seeded scenarios restored, including the demo clock. This cannot be undone."
              confirmLabel="Reset demo data"
              onClose={() => setResetOpen(false)}
              onConfirm={() => {
                act('DEMO_RESET');
                setResetOpen(false);
                push('Demo data restored to the seeded scenarios.', { tone: 'info', title: 'Demo reset' });
              }}
            />
          </Card>

          <Card className="settings-card about-card">
            <div className="about-card__brand"><span aria-hidden="true">◈</span> LIFELINE</div>
            <p>Employee lifecycle platform for {ORG.name}. Built for Nuit de l'Info 2026 — Jour 1 → Dernier jour.</p>
            <dl className="meta-list">
              <div className="meta-list__row"><dt>Storage</dt><dd>Browser localStorage</dd></div>
              <div className="meta-list__row"><dt>Credentials</dt><dd>Simulated only</dd></div>
              <div className="meta-list__row"><dt>Accessibility</dt><dd>WCAG 2.2 AA target</dd></div>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
