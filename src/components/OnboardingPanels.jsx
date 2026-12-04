import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { addDaysToDate, fmtDate, fmtDateTime, todayStr } from '../lib/dates.js';
import { permLabel } from '../lib/constants.js';
import { canResumePaused, equipmentShortage, firstDayProgress, hasShortage } from '../lib/workflow.js';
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
  Modal,
  Progress,
  SectionHeader,
  cx,
} from './ui.jsx';
import { ViewAsButton, WaitingNotice } from './ActorHint.jsx';
import OnboardingFormModal from './OnboardingForm.jsx';

function Panel({ children, className }) {
  return <Card className={cx('panel stage-panel', className)}>{children}</Card>;
}

function RequestRecap({ employee, wf }) {
  return (
    <div className="recap">
      <div>
        <span className="label">Start date</span>
        <strong>{fmtDate(wf.startDate)}</strong>
      </div>
      <div>
        <span className="label">Equipment</span>
        <strong>{wf.equipment.length} item{wf.equipment.length === 1 ? '' : 's'}</strong>
      </div>
      <div>
        <span className="label">Access</span>
        <strong>{wf.permissions.length} app{wf.permissions.length === 1 ? '' : 's'}</strong>
      </div>
      <div>
        <span className="label">Manager</span>
        <strong>{employee.manager}</strong>
      </div>
    </div>
  );
}

function ReasonModal({ open, onClose, title, description, label, confirmLabel, tone, onSubmit, placeholder, extraHint }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const submit = () => {
    if (!reason.trim()) {
      setError('A reason is required and will be recorded in the audit log.');
      return;
    }
    onSubmit(reason.trim());
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={tone} onClick={submit}>{confirmLabel}</Button>
        </>
      }
    >
      <Field label={label} htmlFor="reason-input" required error={error} hint={extraHint}>
        <textarea
          id="reason-input"
          className="textarea"
          rows={4}
          value={reason}
          data-autofocus
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError('');
          }}
          placeholder={placeholder}
        />
      </Field>
    </Modal>
  );
}

export function ManagerDecision({ wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const [mode, setMode] = useState(null);

  const approve = () => {
    act('ONB_MANAGER_APPROVE', { workflowId: wf.id });
    push('Request approved and routed to IT verification.', { title: 'Manager approval recorded' });
  };

  return (
    <Panel>
      <SectionHeader
        title="Manager approval"
        sub="Confirm the role, department and start date before IT reserves equipment."
        action={<Badge tone="warn" icon="clock">Your decision</Badge>}
      />
      <RequestRecap employee={employee} wf={wf} />
      {wf.notes ? <p className="note-box">{wf.notes}</p> : null}
      <div className="stage-actions">
        <Button variant="primary" icon="check" onClick={approve}>Approve request</Button>
        <Button variant="secondary" icon="edit" onClick={() => setMode('changes')}>Request changes</Button>
        <Button variant="danger" icon="x" onClick={() => setMode('reject')}>Reject</Button>
      </div>
      <ReasonModal
        open={mode === 'changes'}
        onClose={() => setMode(null)}
        title="Request changes"
        description="The request returns to HR with your note. It is not rejected."
        label="What should HR change?"
        confirmLabel="Send back to HR"
        tone="primary"
        onSubmit={(note) => {
          act('ONB_MANAGER_CHANGES', { workflowId: wf.id, note });
          push('HR has been asked to update and resubmit the request.', { tone: 'info', title: 'Changes requested' });
        }}
        placeholder="e.g. Start date must align with the shift rotation."
      />
      <ReasonModal
        open={mode === 'reject'}
        onClose={() => setMode(null)}
        title="Reject onboarding request"
        description="The reason is preserved and visible to HR."
        label="Rejection reason"
        confirmLabel="Reject request"
        tone="danger"
        onSubmit={(reason) => {
          act('ONB_MANAGER_REJECT', { workflowId: wf.id, reason });
          push('Rejected with reason. HR has been notified.', { tone: 'info', title: 'Request rejected' });
        }}
        placeholder="e.g. Headcount frozen until Q1."
      />
    </Panel>
  );
}

export function HRUpdatePanel({ wf }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel>
      <SectionHeader title="Changes requested by the manager" sub="Update the request and send it back for approval." action={<Badge tone="warn" icon="edit">HR action</Badge>} />
      <div className="quote">{wf.changeNote || 'The manager did not leave a note.'}</div>
      <div className="stage-actions">
        <Button variant="primary" icon="edit" onClick={() => setOpen(true)}>Update & resubmit</Button>
      </div>
      <OnboardingFormModal open={open} onClose={() => setOpen(false)} workflow={wf} />
    </Panel>
  );
}

function PauseModal({ open, onClose, wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const shortages = useMemo(() => equipmentShortage(wf, state).filter((s) => s.missing > 0), [wf, state]);
  const [selected, setSelected] = useState([]);
  const [reason, setReason] = useState('');
  const [expected, setExpected] = useState(addDaysToDate(todayStr(), 10));
  const [department, setDepartment] = useState('Procurement');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setSelected(shortages.map((s) => s.id));
      setReason('');
      setExpected(addDaysToDate(todayStr(), 10));
      setDepartment('Procurement');
      setNotes('');
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (id) => setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const submit = () => {
    const next = {};
    if (selected.length === 0) next.items = 'Select at least one missing equipment item.';
    if (!reason.trim()) next.reason = 'Explain why the equipment is unavailable.';
    if (!expected) next.expected = 'Set an expected resolution date.';
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`pause-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    const predictedInv = `INV-${state.meta.seq.inv}`;
    act('ONB_IT_PAUSE', {
      workflowId: wf.id,
      missing: wf.equipment.filter((e) => selected.includes(e.id)).map((e) => ({ id: e.id, qty: e.qty })),
      reason: reason.trim(),
      expectedDate: expected,
      responsibleDepartment: department,
      notes: notes.trim(),
    });
    push(`Onboarding paused. Investment request ${predictedInv} created with Procurement.`, {
      title: 'Pause recorded',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pause onboarding & request equipment"
      description="The request stays visible and resumes at IT verification once equipment arrives. It never restarts."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" icon="pause" onClick={submit}>Pause & create request</Button>
        </>
      }
    >
      <div className="form">
        <fieldset className="form-section">
          <legend>Missing equipment</legend>
          <p className="form-note"><Icon name="info" size={14} /> Items with insufficient stock are preselected.</p>
          <div className="check-grid" id="pause-items" tabIndex={-1}>
            {wf.equipment.map((e) => {
              const stock = state.inventory.find((i) => i.id === e.id)?.stock ?? 0;
              return (
                <label key={e.id} className={cx('check-row', selected.includes(e.id) && 'is-selected')}>
                  <input
                    type="checkbox"
                    className="check-input"
                    checked={selected.includes(e.id)}
                    onChange={() => toggle(e.id)}
                  />
                  <span className="check-box" aria-hidden="true"><Icon name="check" size={13} strokeWidth={3} /></span>
                  <span className="check-label">
                    {e.label}
                    <span className="check-hint">Requested {e.qty} · available {stock}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {errors.items ? <p className="field__error" role="alert"><Icon name="alert" size={14} />{errors.items}</p> : null}
        </fieldset>
        <Field label="Pause reason" htmlFor="pause-reason" required error={errors.reason}>
          <textarea
            id="pause-reason"
            className="textarea"
            rows={3}
            value={reason}
            aria-invalid={Boolean(errors.reason)}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Windows laptop out of stock at the Copenhagen depot."
          />
        </Field>
        <div className="form-grid">
          <Field label="Expected resolution" htmlFor="pause-expected" required error={errors.expected}>
            <input id="pause-expected" type="date" className="input" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </Field>
          <Field label="Responsible department" htmlFor="pause-department">
            <select id="pause-department" className="select" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option>Procurement</option>
              <option>IT Asset Management</option>
              <option>Facilities</option>
              <option>Finance</option>
            </select>
          </Field>
        </div>
        <Field label="Notes for procurement" htmlFor="pause-notes">
          <textarea id="pause-notes" className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <p className="form-note">
          <Icon name="info" size={14} /> {employee.name}'s request remains active. IT, HR and the manager are notified.
        </p>
      </div>
    </Modal>
  );
}

export function ITReviewPanel({ wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const [pauseOpen, setPauseOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const stock = equipmentShortage(wf, state);
  const shortage = hasShortage(wf, state);
  const canAct = state.session.role === 'it';

  return (
    <Panel>
      <SectionHeader
        title="IT verification"
        sub="Check equipment availability, licences and access. Approval reserves stock."
        action={shortage ? <Badge tone="danger" icon="box">Equipment unavailable</Badge> : <Badge tone="success" icon="checkCircle">Stock available</Badge>}
      />
      {shortage ? (
        <Callout tone="danger" icon="box" title="Required equipment is not in stock" className="mb-16">
          {stock.filter((s) => s.missing > 0).map((s) => `${s.label} (short ${s.missing})`).join(', ')}. You can pause and create an investment request.
        </Callout>
      ) : null}
      <div className="equip-table-wrap">
        <table className="mini-table">
          <caption className="sr-only">Equipment availability</caption>
          <thead>
            <tr><th scope="col">Equipment</th><th scope="col">Requested</th><th scope="col">Available</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {stock.map((s) => (
              <tr key={s.id}>
                <td>{s.label}</td>
                <td>{s.qty}</td>
                <td>{s.available}</td>
                <td>
                  {s.missing > 0 ? (
                    <Badge tone="danger" icon="x">Short {s.missing}</Badge>
                  ) : (
                    <Badge tone="success" icon="check">Ready</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="chip-group">
        {wf.permissions.map((p) => <span className="chip" key={p}><Icon name="shield" size={13} /> {permLabel(p)}</span>)}
      </div>
      {wf.notes ? <p className="note-box">{wf.notes}</p> : null}
      <div className="stage-actions">
        <Button variant="primary" icon="check" onClick={() => {
          act('ONB_IT_APPROVE', { workflowId: wf.id });
          push('Equipment reserved and access verified. Ready to provision.', { title: 'IT verification complete' });
        }} disabled={shortage || !canAct}>
          Approve equipment & access
        </Button>
        <Button variant="secondary" icon="box" onClick={() => setPauseOpen(true)} disabled={!canAct}>
          Pause & request equipment
        </Button>
        <Button variant="ghost" icon="pause" onClick={() => setMode('hold')} disabled={!canAct}>Put on hold</Button>
        <Button variant="ghost" icon="x" onClick={() => setMode('reject')} disabled={!canAct}>Reject</Button>
      </div>
      {!canAct ? (
        <WaitingNotice owner="it" title="Waiting for IT verification" note="Equipment availability and access are checked by IT." />
      ) : null}
      {shortage ? <p className="small muted">Approval is blocked while stock is insufficient — pause instead so the request stays traceable.</p> : null}
      <PauseModal open={pauseOpen} onClose={() => setPauseOpen(false)} wf={wf} employee={employee} />
      <ReasonModal
        open={mode === 'hold'}
        onClose={() => setMode(null)}
        title="Put onboarding on hold"
        description="A hold is an IT decision distinct from an equipment pause. The reason is recorded."
        label="Hold reason"
        confirmLabel="Put on hold"
        tone="primary"
        onSubmit={(reason) => {
          act('ONB_IT_HOLD', { workflowId: wf.id, reason });
          push('Request placed on hold. HR and the manager are informed.', { tone: 'info', title: 'On hold' });
        }}
        placeholder="e.g. Awaiting security clearance for the finance system."
      />
      <ReasonModal
        open={mode === 'reject'}
        onClose={() => setMode(null)}
        title="Reject onboarding request"
        description="The request is closed and the reason is retained."
        label="Rejection reason"
        confirmLabel="Reject request"
        tone="danger"
        onSubmit={(reason) => {
          act('ONB_IT_REJECT', { workflowId: wf.id, reason });
          push('Request rejected by IT. HR and the manager are notified.', { tone: 'info', title: 'Rejected' });
        }}
      />
    </Panel>
  );
}

export function HoldPanel({ wf }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const canAct = state.session.role === 'it';
  return (
    <Panel>
      <SectionHeader title="Request on hold" sub="IT paused this review without an equipment investment." action={<Badge tone="warn" icon="pause">On hold</Badge>} />
      <div className="quote">{wf.holdReason || 'No reason recorded.'}</div>
      {canAct ? (
        <div className="stage-actions">
          <Button variant="primary" icon="play" onClick={() => {
            act('ONB_IT_RESUME', { workflowId: wf.id });
            push('IT verification resumed.', { title: 'Workflow resumed' });
          }}>Resume verification</Button>
        </div>
      ) : (
        <WaitingNotice owner="it" title="Held by IT" note="IT can resume verification when the blocker is cleared." />
      )}
    </Panel>
  );
}

export function PausePanel({ wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const canAct = state.session.role === 'it';
  const inv = state.investments.find((i) => i.id === wf.pause?.investmentId);
  const stockReady = canResumePaused(wf, state);

  return (
    <Panel className="is-paused">
      <SectionHeader
        title="Paused — waiting for equipment"
        sub="This is a tracked pause, not a rejection. The request keeps its position in the workflow."
        action={<Badge tone="danger" icon="pause">Paused</Badge>}
      />
      <div className="pause-grid">
        <div><span className="label">Reason</span><strong>{wf.pause?.reason}</strong></div>
        <div><span className="label">Missing equipment</span><strong>{wf.pause?.missingEquipment.map((m) => `${m.label} ×${m.qty}`).join(', ')}</strong></div>
        <div><span className="label">Investment request</span><strong>{wf.pause?.investmentId}</strong></div>
        <div><span className="label">Responsible department</span><strong>{wf.pause?.responsibleDepartment}</strong></div>
        <div><span className="label">Paused on</span><strong>{fmtDateTime(wf.pause?.pausedAt)}</strong></div>
        <div><span className="label">Expected resolution</span><strong>{fmtDate(wf.pause?.expectedResolution)}</strong></div>
        <div><span className="label">Next action owner</span><strong>{wf.pause?.responsiblePerson} (IT)</strong></div>
        <div><span className="label">Workflow position</span><strong>IT verification — step 3 of 6</strong></div>
      </div>

      {inv ? (
        <div className="inv-card">
          <div className="inv-card__head">
            <span className="inv-card__icon" aria-hidden="true"><Icon name="box" size={18} /></span>
            <div>
              <strong>{inv.id} · equipment investment</strong>
              <p>{inv.equipment.map((e) => e.label).join(', ')} · {inv.department} · expected {fmtDate(inv.expectedDate)}</p>
            </div>
            <Badge tone={inv.status === 'DELIVERED' ? 'success' : inv.status === 'APPROVED' ? 'accent' : 'warn'} icon={inv.status === 'SUBMITTED' ? 'clock' : inv.status === 'APPROVED' ? 'truck' : 'checkCircle'}>
              {inv.status === 'SUBMITTED' ? 'Awaiting approval' : inv.status === 'APPROVED' ? 'Awaiting delivery' : 'Delivered'}
            </Badge>
          </div>
          {canAct ? (
            <div className="inv-card__actions">
              {inv.status === 'SUBMITTED' ? (
                <Button variant="primary" size="sm" icon="check" onClick={() => {
                  act('INVESTMENT_APPROVE', { investmentId: inv.id });
                  push('Investment approved. Awaiting equipment delivery.', { tone: 'info', title: `${inv.id} approved` });
                }}>Approve investment</Button>
              ) : null}
              {inv.status === 'APPROVED' ? (
                <Button variant="primary" size="sm" icon="truck" onClick={() => {
                  act('INVESTMENT_DELIVER', { investmentId: inv.id });
                  push('Equipment received. Onboarding resumed at IT verification — nothing restarted.', { title: 'Equipment delivered' });
                }}>Mark equipment delivered</Button>
              ) : null}
              {inv.status === 'DELIVERED' ? <Badge tone="success" icon="checkCircle">Stock restocked</Badge> : null}
            </div>
          ) : (
            <div className="inv-card__actions">
              <WaitingNotice owner="it" title="Procurement handled by IT" note="IT approves the purchase and records delivery." />
            </div>
          )}
        </div>
      ) : null}

      {wf.pauses?.length ? (
        <p className="small muted">Previously resolved pauses: {wf.pauses.length}. History remains in the audit log.</p>
      ) : null}

      <div className="stage-actions">
        <Button variant="secondary" icon="workflow" onClick={() => push('The request stays visible in the onboarding pipeline and Workflow Center.', { tone: 'info', title: 'Request remains active' })}>
          Where is this request visible?
        </Button>
      </div>
      {stockReady ? <p className="small muted">Stock is now sufficient — IT can mark the investment delivered to resume.</p> : null}
    </Panel>
  );
}

export function ProvisionPanel({ wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const [confirm, setConfirm] = useState(false);
  const canAct = state.session.role === 'it';

  return (
    <Panel>
      <SectionHeader
        title="Ready for activation"
        sub="Approvals are complete and equipment is reserved. Provisioning generates the account summary."
        action={<Badge tone="accent" icon="checkCircle">Ready</Badge>}
      />
      <RequestRecap employee={employee} wf={wf} />
      <ul className="plain-list">
        <li><Icon name="checkCircle" size={16} /> Manager approval recorded</li>
        <li><Icon name="checkCircle" size={16} /> Equipment reserved from inventory</li>
        <li><Icon name="checkCircle" size={16} /> Access permissions verified</li>
      </ul>
      {canAct ? (
        <div className="stage-actions">
          <Button variant="primary" icon="key" onClick={() => setConfirm(true)}>Provision account</Button>
        </div>
      ) : (
        <WaitingNotice owner="it" title="Waiting for IT provisioning" note="Only IT can generate the account and invitation." />
      )}
      <ConfirmDialog
        open={confirm}
        title="Provision account?"
        description={`A username, corporate email and simulated activation code will be generated for ${employee.name}. This cannot be undone within the demo.`}
        confirmLabel="Provision account"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          act('ONB_PROVISION', { workflowId: wf.id });
          setConfirm(false);
          push('Account provisioned. Review the activation summary with the employee.', { title: 'Provisioning complete' });
        }}
      />
    </Panel>
  );
}

export function AccountSummaryPanel({ wf, employee }) {
  const { state, act } = useStore();
  const { push } = useToast();
  const [confirm, setConfirm] = useState(false);
  const canAct = state.session.role === 'it';
  const account = employee.account;

  return (
    <>
      <Panel>
        <SectionHeader
          title="Account created — activation pending"
          sub="Verify the summary before activating. The invitation code is simulated."
          action={<Badge tone="accent" icon="key">Provisioned</Badge>}
        />
        <dl className="detail-grid detail-grid--3">
          <div><dt>Employee</dt><dd>{employee.name}</dd></div>
          <div><dt>Username</dt><dd>{account?.username}</dd></div>
          <div><dt>Corporate email</dt><dd>{account?.email}</dd></div>
          <div><dt>Department</dt><dd>{employee.department}</dd></div>
          <div><dt>Manager</dt><dd>{employee.manager}</dd></div>
          <div><dt>Created</dt><dd>{fmtDateTime(account?.createdAt)}</dd></div>
        </dl>
        <div className="split-list">
          <div>
            <span className="label">Assigned equipment</span>
            <ul className="equip-list">
              {(account?.equipment || []).map((e) => (
                <li key={e.id}><span className="equip-list__icon"><Icon name="monitor" size={15} /></span>{e.label}<Badge tone="neutral">×{e.qty}</Badge></li>
              ))}
            </ul>
          </div>
          <div>
            <span className="label">Approved access</span>
            <div className="chip-group">
              {(account?.permissions || []).map((p) => <span className="chip" key={p}><Icon name="shield" size={13} />{permLabel(p)}</span>)}
            </div>
          </div>
        </div>
        <Callout tone="warn" icon="key" title="Secure onboarding invitation (simulated)" className="mt-16">
          <p>
            Activation code <strong className="mono">{account?.invitationCode}</strong>. No real password is created or
            displayed. IT hands this code over through a secure channel.
          </p>
        </Callout>
        {canAct ? (
          <div className="stage-actions">
            <Button variant="primary" icon="checkCircle" onClick={() => setConfirm(true)}>Activate account</Button>
          </div>
        ) : (
          <WaitingNotice owner="it" title="Waiting for IT activation" note="The employee receives first-login instructions after activation." />
        )}
        <ConfirmDialog
          open={confirm}
          title="Activate the account?"
          description={`${employee.name} will become active, the first-day checklist is assigned and HR and the manager receive the activation summary.`}
          confirmLabel="Activate account"
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            act('ONB_ACTIVATE', { workflowId: wf.id });
            setConfirm(false);
            push('Account activated. The employee can start the first-day checklist.', { title: 'Account activated' });
          }}
        />
      </Panel>
    </>
  );
}

export function ActivationSummaryPanel({ wf, employee }) {
  const { state } = useStore();
  const progress = firstDayProgress(employee);
  const manager = employee.manager;

  return (
    <Panel>
      <SectionHeader
        title="Activation summary"
        sub="Automatically generated and visible to HR, IT and the manager."
        action={<Badge tone="success" icon="checkCircle">Onboarding complete</Badge>}
      />
      <dl className="detail-grid detail-grid--3">
        <div><dt>Employee name</dt><dd>{employee.name}</dd></div>
        <div><dt>Employee ID</dt><dd>{employee.id}</dd></div>
        <div><dt>Email</dt><dd>{employee.account?.email}</dd></div>
        <div><dt>Username</dt><dd>{employee.account?.username}</dd></div>
        <div><dt>Department</dt><dd>{employee.department}</dd></div>
        <div><dt>Manager</dt><dd>{manager}</dd></div>
        <div><dt>Account created</dt><dd>{fmtDateTime(employee.account?.createdAt)}</dd></div>
        <div><dt>Activated</dt><dd>{fmtDateTime(employee.account?.activatedAt)}</dd></div>
        <div><dt>Equipment</dt><dd>{employee.account?.equipment?.length || 0} items</dd></div>
      </dl>
      <div className="split-list">
        <div>
          <span className="label">Permissions activated</span>
          <div className="chip-group">
            {(employee.account?.permissions || []).map((p) => <span className="chip" key={p}><Icon name="shield" size={13} />{permLabel(p)}</span>)}
          </div>
        </div>
        <div>
          <span className="label">First-day progress</span>
          <div className="fd-inline">
            <Progress value={progress.done} max={progress.total} tone={progress.pct === 100 ? 'success' : 'accent'} label="First-day checklist" />
            <span>{progress.done}/{progress.total}</span>
          </div>
        </div>
      </div>
      <Callout tone="info" icon="bell" title="Notifications sent (simulated)" className="mt-16">
        The manager and HR have been informed automatically. The employee received first-login instructions.
      </Callout>
      <div className="stage-actions">
        <Button variant="secondary" icon="user" onClick={() => { window.location.hash = `/directory/${employee.id}`; }}>Open employee profile</Button>
        <ViewAsButton role="employee" employeeId={employee.id}>View as employee</ViewAsButton>
      </div>
      <ul className="plain-list">
        <li><Icon name="checkSquare" size={16} /> Outstanding tasks: {employee.firstDayTasks?.filter((t) => !t.done).length || 0} first-day checklist items.</li>
        <li><Icon name="arrowRight" size={16} /> Next step: the employee completes secure sign-in, MFA and equipment confirmation.</li>
      </ul>
    </Panel>
  );
}

export function RejectedPanel({ wf, employee }) {
  const daysOpen = wf.rejection?.at ? Math.max(0, Math.round((new Date(wf.rejection.at) - new Date(wf.createdAt)) / 86400000)) : null;
  return (
    <Panel>
      <SectionHeader title="Request rejected" sub="The reason is preserved and cannot be edited." action={<Badge tone="danger" icon="x">Rejected</Badge>} />
      <Callout tone="danger" icon="x" title={`Rejected by ${wf.rejection?.by} · ${wf.rejection?.role}`}>
        {wf.rejection?.reason}
      </Callout>
      <MetaList
        items={[
          { label: 'Request ID', value: wf.id },
          { label: 'Employee', value: `${employee.name} · ${employee.title}` },
          { label: 'Department', value: employee.department },
          { label: 'Rejected', value: fmtDateTime(wf.rejection?.at) },
          { label: 'Days open before rejection', value: daysOpen !== null ? `${daysOpen} days` : '—' },
        ]}
      />
      <p className="small muted">The record remains in the directory and audit log. HR can submit a new request if headcount reopens.</p>
    </Panel>
  );
}
