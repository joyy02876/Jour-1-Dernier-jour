import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { AUDIT_META, ROLE_LIST } from '../lib/constants.js';
import { fmtDateTime } from '../lib/dates.js';
import Icon from '../components/icons.jsx';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  PageHeader,
  cx,
} from '../components/ui.jsx';

export default function Audit() {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('all');
  const [actorRole, setActorRole] = useState('all');
  const [limit, setLimit] = useState(40);

  const actionOptions = useMemo(() => {
    const seen = new Set(state.audit.map((a) => a.action));
    return [...seen].map((key) => ({ key, label: AUDIT_META[key]?.label || key }));
  }, [state.audit]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.audit
      .filter((a) => {
        if (action !== 'all' && a.action !== action) return false;
        if (actorRole !== 'all' && a.role !== actorRole) return false;
        if (!q) return true;
        return [a.employeeName, a.actor, a.detail, a.action, a.role].filter(Boolean).join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [state.audit, query, action, actorRole]);

  const visible = rows.slice(0, limit);

  return (
    <div>
      <PageHeader
        eyebrow="Governance"
        title="Audit Log"
        subtitle="Immutable record of every lifecycle decision, status transition and generated reminder."
        actions={<Badge tone="neutral" icon="lock">{state.audit.length} entries · append-only</Badge>}
      />

      <Callout tone="info" icon="shield" title="Read-only by design" className="mb-16">
        Audit entries cannot be edited or deleted. Each row records the actor, role, time, affected employee and the
        status transition — even when the action is performed through a simulation.
      </Callout>

      <Card className="toolbar-card">
        <div className="search-field">
          <Icon name="search" size={16} />
          <input
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actor, employee, action or detail…"
            aria-label="Search audit entries"
          />
        </div>
        <label className="inline-field" htmlFor="audit-action">
          <span>Action</span>
          <select id="audit-action" className="select select--sm" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="all">All actions</option>
            {actionOptions.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </label>
        <label className="inline-field" htmlFor="audit-role">
          <span>Role</span>
          <select id="audit-role" className="select select--sm" value={actorRole} onChange={(e) => setActorRole(e.target.value)}>
            <option value="all">All roles</option>
            {ROLE_LIST.map((r) => <option key={r.id} value={r.label}>{r.label}</option>)}
            <option value="System">System</option>
          </select>
        </label>
        <span className="toolbar-card__count">{rows.length} result{rows.length === 1 ? '' : 's'}</span>
      </Card>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon="history" title="No matching audit entries" body="Adjust the search or filters. Audit entries are never removed." action={<Button variant="secondary" onClick={() => { setQuery(''); setAction('all'); setActorRole('all'); }}>Clear filters</Button>} />
        </Card>
      ) : (
        <Card className="table-card">
          <div className="table-wrap">
            <table className="data-table audit-table">
              <caption className="sr-only">Audit log, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Action</th>
                  <th scope="col">Employee</th>
                  <th scope="col">Transition</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((a) => {
                  const meta = AUDIT_META[a.action] || { label: a.action, icon: 'activity', tone: 'neutral' };
                  return (
                    <tr key={a.id}>
                      <td className="nowrap">
                        <span className="cell-stack">
                          <strong>{fmtDateTime(a.at)}</strong>
                          <span className="small muted">#{a.id}</span>
                        </span>
                      </td>
                      <td>
                        <span className="cell-stack">
                          <strong>{a.actor}</strong>
                          <span className="small muted">{a.role}</span>
                        </span>
                      </td>
                      <td>
                        <span className={cx('audit-action', `tone-${meta.tone}`)}>
                          <Icon name={meta.icon} size={14} />
                          {meta.label}
                        </span>
                      </td>
                      <td>
                        {a.employeeId ? <a href={`#/directory/${a.employeeId}`}>{a.employeeName}</a> : <span className="muted">—</span>}
                      </td>
                      <td className="nowrap">
                        {a.from || a.to ? (
                          <span className="transition">
                            <span>{a.from || '—'}</span>
                            <Icon name="arrowRight" size={12} />
                            <span>{a.to || '—'}</span>
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="audit-detail">{a.detail}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length > visible.length ? (
            <div className="table-more">
              <Button variant="secondary" icon="chevronDown" onClick={() => setLimit((n) => n + 40)}>
                Load more entries
              </Button>
              <span className="small muted">Showing {visible.length} of {rows.length}</span>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}
