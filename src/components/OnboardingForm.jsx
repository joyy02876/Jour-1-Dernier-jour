import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import {
  COUNTRIES,
  DEPARTMENTS,
  EMPLOYMENT_TYPES,
  OFFICES,
  PERMISSION_CATALOG,
  EQUIPMENT_CATALOG,
} from '../lib/constants.js';
import { addDaysToDate, todayStr, slugify } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import { useToast } from './Toast.jsx';
import Icon from './icons.jsx';
import { Button, Checkbox, Field, Modal } from './ui.jsx';

const FORM_ID = 'onboarding-form';

const emptyForm = () => ({
  name: '',
  email: '',
  title: '',
  department: '',
  country: '',
  office: '',
  manager: 'Henrik Sørensen',
  employmentType: 'Permanent',
  startDate: addDaysToDate(todayStr(), 14),
  equipment: ['mba13', 'mon27', 'headset'],
  permissions: ['m365', 'slack'],
  notes: '',
});

export default function OnboardingFormModal({ open, onClose, workflow = null }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const mode = workflow ? 'resubmit' : 'create';
  const employee = workflow ? state.employees.find((e) => e.id === workflow.employeeId) : null;

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [emailTouched, setEmailTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (workflow && employee) {
      setForm({
        name: employee.name,
        email: employee.email,
        title: employee.title,
        department: employee.department,
        country: employee.country,
        office: employee.office,
        manager: employee.manager,
        employmentType: employee.employmentType,
        startDate: workflow.startDate,
        equipment: workflow.equipment.map((e) => e.id),
        permissions: [...workflow.permissions],
        notes: workflow.notes || '',
      });
      setEmailTouched(true);
    } else {
      setForm(emptyForm());
      setEmailTouched(false);
    }
    setErrors({});
  }, [open, workflow, employee]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const toggleInList = (key, id) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id],
    }));

  const managerOptions = useMemo(() => {
    const names = new Set(['Henrik Sørensen', ...state.employees.map((e) => e.manager)]);
    return [...names].filter(Boolean).sort();
  }, [state.employees]);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Full name is required.';
    if (!form.email.trim()) next.email = 'Work email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!form.title.trim()) next.title = 'Job title is required.';
    if (!form.department) next.department = 'Choose a department.';
    if (!form.country) next.country = 'Choose a country.';
    if (!form.startDate) next.startDate = 'Choose a start date.';
    if (form.equipment.length === 0) next.equipment = 'Select at least one equipment item.';
    return next;
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) {
      const first = document.getElementById(`f-${Object.keys(next)[0]}`);
      first?.focus();
      return;
    }
    const data = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      title: form.title.trim(),
      notes: form.notes.trim(),
    };
    if (mode === 'resubmit') {
      act('ONBOARDING_RESUBMIT', { workflowId: workflow.id, data });
      push('Request updated and resubmitted. The manager has been notified.', {
        title: `${workflow.id} resubmitted`,
      });
      onClose();
      navigate(`/workflows/${workflow.id}`);
    } else {
      const predictedId = `ONB-${state.meta.seq.onb}`;
      act('ONBOARDING_CREATE', { data });
      push(`${data.name}'s onboarding request is now with the department manager.`, {
        title: `Request ${predictedId} submitted`,
      });
      onClose();
      navigate(`/workflows/${predictedId}`);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'resubmit' ? `Update onboarding request · ${workflow.id}` : 'New employee onboarding request'}
      description={
        mode === 'resubmit'
          ? 'Apply the requested changes and send the request back to the manager.'
          : 'HR submits the request. The manager approves, then IT verifies equipment and access.'
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID} icon="arrowRight">
            {mode === 'resubmit' ? 'Resubmit request' : 'Submit request'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} className="form" onSubmit={onSubmit} noValidate>
        {Object.keys(errors).length ? (
          <div className="form-error-summary" role="alert">
            <Icon name="alert" size={17} />
            <span>Please correct the highlighted fields before submitting.</span>
          </div>
        ) : null}

        <fieldset className="form-section">
          <legend>Employee details</legend>
          <div className="form-grid">
            <Field label="Full name" htmlFor="f-name" required error={errors.name}>
              <input
                id="f-name"
                className="input"
                value={form.name}
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-required="true"
                onChange={(e) => {
                  const value = e.target.value;
                  set('name', value);
                  if (!emailTouched) set('email', value ? `${slugify(value)}@flaktgroup.example` : '');
                }}
              />
            </Field>
            <Field
              label="Work email"
              htmlFor="f-email"
              required
              error={errors.email}
              hint="Simulated corporate address — no real email is sent."
            >
              <input
                id="f-email"
                type="email"
                className="input"
                value={form.email}
                aria-invalid={Boolean(errors.email)}
                aria-required="true"
                onChange={(e) => {
                  setEmailTouched(true);
                  set('email', e.target.value);
                }}
              />
            </Field>
            <Field label="Job title" htmlFor="f-title" required error={errors.title}>
              <input
                id="f-title"
                className="input"
                value={form.title}
                aria-invalid={Boolean(errors.title)}
                aria-required="true"
                onChange={(e) => set('title', e.target.value)}
              />
            </Field>
            <Field label="Employment type" htmlFor="f-employment">
              <select id="f-employment" className="select" value={form.employmentType} onChange={(e) => set('employmentType', e.target.value)}>
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Department" htmlFor="f-department" required error={errors.department}>
              <select
                id="f-department"
                className="select"
                value={form.department}
                aria-invalid={Boolean(errors.department)}
                aria-required="true"
                onChange={(e) => set('department', e.target.value)}
              >
                <option value="">Select department…</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Country" htmlFor="f-country" required error={errors.country}>
              <select
                id="f-country"
                className="select"
                value={form.country}
                aria-invalid={Boolean(errors.country)}
                aria-required="true"
                onChange={(e) => set('country', e.target.value)}
              >
                <option value="">Select country…</option>
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Office location" htmlFor="f-office">
              <select id="f-office" className="select" value={form.office} onChange={(e) => set('office', e.target.value)}>
                <option value="">Select office…</option>
                {OFFICES.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Field>
            <Field label="Manager" htmlFor="f-manager" required>
              <select id="f-manager" className="select" value={form.manager} onChange={(e) => set('manager', e.target.value)}>
                {managerOptions.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <Field label="Start date" htmlFor="f-startDate" required error={errors.startDate}>
              <input
                id="f-startDate"
                type="date"
                className="input"
                value={form.startDate}
                aria-invalid={Boolean(errors.startDate)}
                aria-required="true"
                onChange={(e) => set('startDate', e.target.value)}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend>Equipment</legend>
          <p className="form-note">
            <Icon name="info" size={14} /> IT verifies availability. If an item is out of stock, onboarding pauses and an investment request is created — it never restarts from scratch.
          </p>
          <div className="check-grid" id="f-equipment" tabIndex={-1}>
            {EQUIPMENT_CATALOG.map((item) => (
              <Checkbox
                key={item.id}
                id={`eq-${item.id}`}
                label={item.label}
                hint={item.category}
                checked={form.equipment.includes(item.id)}
                onChange={() => toggleInList('equipment', item.id)}
              />
            ))}
          </div>
          {errors.equipment ? (
            <p className="field__error" role="alert">
              <Icon name="alert" size={14} />
              {errors.equipment}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="form-section">
          <legend>Software & access permissions</legend>
          <div className="check-grid">
            {PERMISSION_CATALOG.map((p) => (
              <Checkbox
                key={p.id}
                id={`perm-${p.id}`}
                label={p.label}
                checked={form.permissions.includes(p.id)}
                onChange={() => toggleInList('permissions', p.id)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend>Additional notes</legend>
          <Field label="Notes for IT and the manager" htmlFor="f-notes">
            <textarea
              id="f-notes"
              className="textarea"
              rows={3}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Access needs, delivery constraints, specific software…"
            />
          </Field>
        </fieldset>
      </form>
    </Modal>
  );
}
