import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { ONB_STATUS, OFF_STATUS, roleById } from '../lib/constants.js';
import { nextAction } from '../lib/workflow.js';
import { daysUntil, durationLabel, fmtDate, relativeDays } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/icons.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
  StatusBadge,
  Tabs,
  cx,
} from '../components/ui.jsx';
import { ViewAsButton } from '../components/ActorHint.jsx';

const STATUS_RANK = {
  PAUSED_EQUIPMENT: 0,
  AWAITING_CLOSURE: 0,
  SUBMITTED: 1,
  IT_REVIEW: 2,
  ON_HOLD: 3,
  READY_FOR_ACTIVATION: 4,
  RETENTION_PENDING: 2,
  INITIATED: 3,
  PROVISIONED: 4,
  RETAINED: 5,
  ACTIVE: 8,
  REJECTED: 9,
  CLOSED: 9,
};

function InvestmentPanel() {
  const { state, act } = useStore();
  const { push } = useToast();
  const canAct = state.session.role === 'it';
  const items = state.investments;

  const approve = (inv) => {
    act('INVESTMENT_APPROVE', { investmentId: inv.id });
    push(`${inv.id} approved. Onboarding stays paused until the equipment is delivered.`, {
      tone: 'info',
      title: 'Investment approved',
    });
  };
  const deliver = (inv) => {
    act('INVESTMENT_DELIVER', { investmentId: inv.id });
    push(`${inv.equipment.map((e) => e.label).join(', ')} received. The workflow resumes at IT review.`, {
      title: 'Equipment delivered',
    });
  };

  return (
    <Card className="panel">
      <SectionHeader
        title="Equipment investment requests"
        sub="Created when IT cannot source requested hardware. Delivery resumes the paused workflow automatically."
        action={<Badge tone={items.some((i) => i.status !== 'DELIVERED') ? 'warn' : 'success'}>{items.filter((i) => i.status !== 'DELIVERED').length} open</Badge>}
      />
      {items.length === 0 ? (
        <p className="muted small">No investment requests.</p>
      ) : (
        <ul className="inv-list">
          {items.map((inv) => {
            const emp = state.employees.find((e) => e.id === inv.employeeId);
            return (
              <li key={inv.id} className="inv-item">
                <span className="inv-item__icon" aria-hidden="true"><Icon name="box" size={18} /></span>
                <div className="inv-item__main">
                  <div className="inv-item__title">
                    <strong>{inv.id}</strong>
                    <Badge tone={inv.status === 'DELIVERED' ? 'success' : inv.status === 'APPROVED' ? 'accent' : 'warn'} icon={inv.status === 'DELIVERED' ? 'checkCircle' : inv.status === 'APPROVED' ? 'truck' : 'clock'}>
                      {inv.status === 'SUBMITTED' ? 'Awaiting approval' : inv.status === 'APPROVED' ? 'Awaiting delivery' : 'Delivered'}
                    </Badge>
                  </div>
                  <p>
                    {inv.equipment.map((e) => e.label).join(', ')} · {emp?.name} · {inv.department}
                  </p>
                  <p className="muted small">Requested {fmtDate(inv.requestedAt?.slice(0, 10))} · expected {fmtDate(inv.expectedDate)}</p>
                </div>
                <div className="inv-item__actions">
                  <a className="link" href={`#/workflows/${inv.workflowId}`}>{inv.workflowId}</a>
                  {canAct ? (
                    inv.status === 'SUBMITTED' ? (
                      <Button size="sm" variant="primary" icon="check" onClick={() => approve(inv)}>Approve</Button>
                    ) : inv.status === 'APPROVED' ? (
                      <Button size="sm" variant="primary" icon="truck" onClick={() => deliver(inv)}>Mark delivered</Button>
                    ) : (
                      <Badge tone="success" icon="checkCircle">Resumed</Badge>
                    )
                  ) : (
                    <ViewAsButton role="it" size="sm">View as IT</ViewAsButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default function WorkflowCenter() {
  const { state, now } = useStore();
  const [tab, setTab] = useState('all');
  const [status, setStatus] = useState('');
  const [owner, setOwner] = useState('');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const list = [
      ...state.workflows.map((w) => ({ kind: 'onboarding', item: w })),
      ...state.offboarding.map((o) => ({ kind: 'offboarding', item: o })),
    ].map(({ kind, item }) => {
      const action = nextAction({ ...item, type: kind });
      return {
        kind,
        item,
        employee: state.employees.find((e) => e.id === item.employeeId),
        ownerRole: action.owner,
        nextLabel: action.label,
        deadline: action.deadline,
      };
    });

    return list
      .filter((r) => (tab === 'all' ? true : r.kind === tab))
      .filter((r) => (status ? r.item.status === status : true))
      .filter((r) => (owner ? (r.ownerRole || 'none') === owner : true))
      .filter((r) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return `${r.item.id} ${r.employee?.name || ''} ${r.employee?.department || ''} ${r.nextLabel}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ra = STATUS_RANK[a.item.status] ?? 6;
        const rb = STATUS_RANK[b.item.status] ?? 6;
        if (ra !== rb) return ra - rb;
        return (a.deadline || '').localeCompare(b.deadline || '');
      });
  }, [state.workflows, state.offboarding, state.employees, tab, status, owner, query]);

  const onbCount = state.workflows.length;
  const offCount = state.offboarding.length;
  const tabs = [
    { id: 'all', label: 'All processes', count: onbCount + offCount },
    { id: 'onboarding', label: 'Onboarding', count: onbCount },
    { id: 'offboarding', label: 'Offboarding', count: offCount },
  ];

  const statusOptions = [...Object.entries(ONB_STATUS), ...Object.entries(OFF_STATUS)];

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Workflow Center"
        subtitle="Every active process with its current step, responsible owner, deadline and time in stage. Act directly from the case."
        actions={<Badge tone="accent" icon="workflow">{rows.length} shown</Badge>}
      />

      <Tabs label="Workflow type" items={tabs} value={tab} onChange={setTab} className="mb-20" />

      <div className="toolbar toolbar--compact">
        <div className="toolbar__search">
          <Icon name="search" size={17} />
          <label htmlFor="wf-search" className="sr-only">Search workflows</label>
          <input id="wf-search" className="toolbar__input" placeholder="Search by employee, request ID or next action…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="toolbar__filters">
          <label htmlFor="wf-status" className="sr-only">Status</label>
          <select id="wf-status" className="select select--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statusOptions.map(([key, meta]) => (
              <option key={key} value={key}>{meta.label}</option>
            ))}
          </select>
          <label htmlFor="wf-owner" className="sr-only">Responsible role</label>
          <select id="wf-owner" className="select select--sm" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">All owners</option>
            <option value="hr">HR Manager</option>
            <option value="manager">Department Manager</option>
            <option value="it">IT Administrator</option>
            <option value="none">No action</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon="workflow" title="No workflows match" body="Adjust the filters or search to see active processes." />
      ) : (
        <div className="table-wrap">
          <table className="data-table wf-table">
            <caption className="sr-only">All onboarding and offboarding workflows</caption>
            <thead>
              <tr>
                <th scope="col">Case</th>
                <th scope="col">Employee</th>
                <th scope="col">Current stage</th>
                <th scope="col">Next required action</th>
                <th scope="col">Deadline</th>
                <th scope="col">In stage</th>
                <th scope="col"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = daysUntil(r.deadline, now);
                const ownerMeta = r.ownerRole ? roleById[r.ownerRole] : null;
                return (
                  <tr key={r.item.id}>
                    <td>
                      <span className="case-id">
                        <span className={cx('case-id__icon', r.kind === 'offboarding' && 'is-off')} aria-hidden="true">
                          <Icon name={r.kind === 'offboarding' ? 'userMinus' : 'userPlus'} size={15} />
                        </span>
                        <span>
                          <a className="case-id__link" href={`#/workflows/${r.item.id}`}>{r.item.id}</a>
                          <span className="case-id__type">{r.kind === 'offboarding' ? 'Offboarding' : 'Onboarding'}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      {r.employee ? (
                        <a className="table-person" href={`#/directory/${r.employee.id}`}>
                          <Avatar name={r.employee.name} size="xs" />
                          <span>
                            <span>{r.employee.name}</span>
                            <span className="muted small">{r.employee.department}</span>
                          </span>
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td><StatusBadge type={r.kind} status={r.item.status} /></td>
                    <td>
                      <span className="next-cell">
                        <span>{r.nextLabel}</span>
                        {ownerMeta ? (
                          <span className={cx('role-chip', `role-chip--${ownerMeta.id}`)}>
                            <span className="role-chip__dot" aria-hidden="true" />
                            {ownerMeta.short}
                          </span>
                        ) : (
                          <span className="role-chip role-chip--muted">—</span>
                        )}
                      </span>
                    </td>
                    <td>
                      {r.deadline ? (
                        <span className={cx('deadline', d !== null && d < 0 && 'is-late')}>
                          {fmtDate(r.deadline, { noYear: true })}
                          <span className="deadline__rel">{d !== null ? (d < 0 ? `${Math.abs(d)}d late` : relativeDays(r.deadline, now)) : ''}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="nowrap">{durationLabel(r.item.stageEnteredAt, now)}</td>
                    <td>
                      <a className="row-open" href={`#/workflows/${r.item.id}`} aria-label={`Open ${r.item.id} for ${r.employee?.name || 'employee'}`}>
                        <Icon name="arrowRight" size={16} />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <InvestmentPanel />
    </>
  );
}
