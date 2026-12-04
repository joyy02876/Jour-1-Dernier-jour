import React, { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { COUNTRIES, DEPARTMENTS } from '../lib/constants.js';
import { lifecycleLabel } from '../lib/workflow.js';
import { fmtDate } from '../lib/dates.js';
import { navigate } from '../lib/router.js';
import Icon from '../components/icons.jsx';
import { Avatar, Badge, Button, EmptyState, PageHeader, cx } from '../components/ui.jsx';
import OnboardingFormModal from '../components/OnboardingForm.jsx';

const ACCOUNT_TONE = {
  active: { tone: 'success', label: 'Active' },
  provisioned: { tone: 'accent', label: 'Provisioned' },
  suspended: { tone: 'warn', label: 'Suspended' },
  closed: { tone: 'neutral', label: 'Closed' },
};

function AccountBadge({ employee }) {
  if (!employee.account) return <Badge tone="neutral">No account</Badge>;
  const meta = ACCOUNT_TONE[employee.account.status] || { tone: 'neutral', label: employee.account.status };
  return <Badge tone={meta.tone} icon={employee.account.status === 'active' ? 'checkCircle' : employee.account.status === 'suspended' ? 'lock' : 'key'}>{meta.label}</Badge>;
}

export default function Directory() {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('');
  const [country, setCountry] = useState('');
  const [status, setStatus] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const isHR = state.session.role === 'hr';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.employees
      .filter((e) => {
        if (dept && e.department !== dept) return false;
        if (country && e.country !== country) return false;
        if (status && e.lifecycleStatus !== status) return false;
        if (!q) return true;
        return `${e.name} ${e.email} ${e.title} ${e.department} ${e.office} ${e.manager}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.employees, query, dept, country, status]);

  const hasFilters = Boolean(query || dept || country || status);

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Employee Directory"
        subtitle={`${state.employees.length} people on record across ${new Set(state.employees.map((e) => e.country)).size} countries. Account lifecycle is visible at a glance.`}
        actions={
          isHR ? (
            <Button variant="primary" icon="plus" onClick={() => setNewOpen(true)}>
              New employee
            </Button>
          ) : (
            <Button variant="secondary" icon="workflow" onClick={() => navigate('/workflows')}>
              Workflow center
            </Button>
          )
        }
      />

      <div className="toolbar" role="search" aria-label="Filter employees">
        <div className="toolbar__search">
          <Icon name="search" size={17} />
          <label htmlFor="dir-search" className="sr-only">Search employees</label>
          <input
            id="dir-search"
            className="toolbar__input"
            placeholder="Search by name, title, email, manager…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="toolbar__filters">
          <label htmlFor="dir-dept" className="sr-only">Department</label>
          <select id="dir-dept" className="select select--sm" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <label htmlFor="dir-country" className="sr-only">Country</label>
          <select id="dir-country" className="select select--sm" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">All countries</option>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label htmlFor="dir-status" className="sr-only">Lifecycle status</label>
          <select id="dir-status" className="select select--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All lifecycle states</option>
            <option value="onboarding">Onboarding</option>
            <option value="active">Active</option>
            <option value="offboarding">Departure in progress</option>
            <option value="closed">Closed</option>
            <option value="rejected">Rejected request</option>
          </select>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              icon="x"
              onClick={() => {
                setQuery('');
                setDept('');
                setCountry('');
                setStatus('');
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      <div className="table-meta">
        <span>
          {filtered.length} of {state.employees.length} people
        </span>
        <span className="muted small">Click a person to open their lifecycle profile.</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="users"
          title="No people match these filters"
          body="Adjust the search or clear the filters to see the full directory."
          action={<Button variant="secondary" onClick={() => { setQuery(''); setDept(''); setCountry(''); setStatus(''); }}>Clear filters</Button>}
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table directory-table">
            <caption className="sr-only">Employee directory</caption>
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Role</th>
                <th scope="col">Department</th>
                <th scope="col">Country</th>
                <th scope="col">Manager</th>
                <th scope="col">Account</th>
                <th scope="col">Joined / starts</th>
                <th scope="col">Lifecycle</th>
                <th scope="col"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td>
                    <a className="person-cell" href={`#/directory/${e.id}`}>
                      <Avatar name={e.name} size="sm" />
                      <span>
                        <span className="person-cell__name">{e.name}</span>
                        <span className="person-cell__email">{e.email}</span>
                      </span>
                    </a>
                  </td>
                  <td>{e.title}</td>
                  <td>{e.department}</td>
                  <td>{e.country}</td>
                  <td>{e.manager}</td>
                  <td><AccountBadge employee={e} /></td>
                  <td className="nowrap">{fmtDate(e.startDate, { noYear: true })}</td>
                  <td><span className={cx('lifecycle', `lifecycle--${e.lifecycleStatus}`)}>{lifecycleLabel(e)}</span></td>
                  <td>
                    <a className="row-open" href={`#/directory/${e.id}`} aria-label={`Open profile for ${e.name}`}>
                      <Icon name="chevronRight" size={16} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <OnboardingFormModal open={newOpen} onClose={() => setNewOpen(false)} />
    </>
  );
}
