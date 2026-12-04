import React, { useEffect, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { addDaysToDate, todayStr, fmtDate } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import { Button, Field, Modal, cx } from './ui.jsx';

const FORM_ID = 'departure-form';

export default function InitiateDepartureModal({ open, onClose, employeeId = '' }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const active = state.employees.filter((e) => e.lifecycleStatus === 'active');
  const [form, setForm] = useState({
    employeeId: employeeId || '',
    lastWorkingDay: addDaysToDate(todayStr(), 14),
    reason: '',
    retentionPreference: 'standard',
    instructions: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm({
        employeeId: employeeId || active[0]?.id || '',
        lastWorkingDay: addDaysToDate(todayStr(), 14),
        reason: '',
        retentionPreference: 'standard',
        instructions: '',
      });
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employeeId]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.employeeId) next.employeeId = 'Choose the departing employee.';
    if (!form.lastWorkingDay) next.lastWorkingDay = 'Choose the last working day.';
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`d-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    const predictedId = `OFF-${state.meta.seq.off}`;
    act('OFFBOARDING_CREATE', {
      employeeId: form.employeeId,
      lastWorkingDay: form.lastWorkingDay,
      reason: form.reason.trim(),
      retentionPreference: form.retentionPreference,
      instructions: form.instructions.trim(),
    });
    push('The manager has been notified. Retention is selected after manager confirmation.', {
      title: `Departure ${predictedId} initiated`,
    });
    onClose();
    navigate(`/workflows/${predictedId}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Initiate employee departure"
      description="Departure is a controlled workflow: manager confirmation → retention policy → monitoring → final closure."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" icon="userMinus">
            Initiate departure
          </Button>
        </>
      }
    >
      <form id={FORM_ID} className="form" onSubmit={onSubmit} noValidate>
        {Object.keys(errors).length ? (
          <div className="form-error-summary" role="alert">
            <Icon name="alert" size={17} />
            <span>Please correct the highlighted fields.</span>
          </div>
        ) : null}
        <Field label="Employee" htmlFor="d-employeeId" required error={errors.employeeId}>
          <select
            id="d-employeeId"
            className="select"
            value={form.employeeId}
            aria-invalid={Boolean(errors.employeeId)}
            onChange={(e) => set('employeeId', e.target.value)}
          >
            <option value="">Select employee…</option>
            {active.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.title} · {e.department}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-grid">
          <Field label="Last working day" htmlFor="d-lastWorkingDay" required error={errors.lastWorkingDay}>
            <input
              id="d-lastWorkingDay"
              type="date"
              className="input"
              value={form.lastWorkingDay}
              aria-invalid={Boolean(errors.lastWorkingDay)}
              onChange={(e) => set('lastWorkingDay', e.target.value)}
            />
          </Field>
          <Field label="Reason for departure" htmlFor="d-reason" hint="Optional — visible to HR and the manager.">
            <input
              id="d-reason"
              className="input"
              value={form.reason}
              onChange={(e) => set('reason', e.target.value)}
              placeholder="Resignation, end of contract…"
            />
          </Field>
        </div>

        <fieldset className="form-section">
          <legend>Retention preference</legend>
          <p className="form-note">
            <Icon name="info" size={14} /> Final retention is decided after manager confirmation. Extended retention
            requires a documented reason and authorization.
          </p>
          <div className="radio-cards">
            <label className={cx('radio-card', form.retentionPreference === 'standard' && 'is-checked')}>
              <input
                type="radio"
                name="retention"
                value="standard"
                checked={form.retentionPreference === 'standard'}
                onChange={() => set('retentionPreference', 'standard')}
              />
              <span className="radio-card__dot" aria-hidden="true" />
              <span>
                <strong>Standard retention</strong>
                <span className="radio-card__desc">
                  {state.settings.standardRetentionDays} days of mailbox monitoring, then scheduled closure.
                </span>
              </span>
            </label>
            <label className={cx('radio-card', form.retentionPreference === 'extended' && 'is-checked')}>
              <input
                type="radio"
                name="retention"
                value="extended"
                checked={form.retentionPreference === 'extended'}
                onChange={() => set('retentionPreference', 'extended')}
              />
              <span className="radio-card__dot" aria-hidden="true" />
              <span>
                <strong>Extended retention</strong>
                <span className="radio-card__desc">
                  {state.settings.extendedRetentionDays} days. Justification and authorization required.
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <Field label="Additional instructions" htmlFor="d-instructions" hint="Handover owner, access notes, equipment return logistics.">
          <textarea
            id="d-instructions"
            className="textarea"
            rows={3}
            value={form.instructions}
            onChange={(e) => set('instructions', e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
}
