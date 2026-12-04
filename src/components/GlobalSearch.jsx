import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { navigate } from '../lib/router.js';
import { onboardingMeta, offboardingMeta } from '../lib/workflow.js';
import Icon from './icons.jsx';
import { Avatar, cx } from './ui.jsx';

function buildResults(state, query) {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];
  const results = [];

  for (const e of state.employees) {
    const hay = `${e.name} ${e.email} ${e.title} ${e.department} ${e.country} ${e.office}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        key: `emp-${e.id}`,
        kind: 'employee',
        title: e.name,
        sub: `${e.title} · ${e.department} · ${e.country}`,
        to: `/directory/${e.id}`,
        name: e.name,
      });
    }
  }
  for (const w of state.workflows) {
    const emp = state.employees.find((e) => e.id === w.employeeId);
    const hay = `${w.id} ${emp?.name || ''} onboarding ${emp?.department || ''}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        key: `wf-${w.id}`,
        kind: 'workflow',
        title: `${w.id} · ${emp ? emp.name : 'Onboarding'}`,
        sub: `Onboarding · ${onboardingMeta(w).label}`,
        to: `/workflows/${w.id}`,
        name: emp?.name || 'Onboarding',
      });
    }
  }
  for (const o of state.offboarding) {
    const emp = state.employees.find((e) => e.id === o.employeeId);
    const hay = `${o.id} ${emp?.name || ''} departure offboarding`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        key: `off-${o.id}`,
        kind: 'workflow',
        title: `${o.id} · ${emp ? emp.name : 'Departure'}`,
        sub: `Offboarding · ${offboardingMeta(o).label}`,
        to: `/workflows/${o.id}`,
        name: emp?.name || 'Departure',
      });
    }
  }
  return results.slice(0, 8);
}

export default function GlobalSearch({ autoFocus = false, onNavigate, idPrefix = 'gsearch' }) {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const listId = useId();
  const results = useMemo(() => buildResults(state, query), [state, query]);

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        const tag = document.activeElement?.tagName;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
        if (inputRef.current?.offsetParent) {
          e.preventDefault();
          inputRef.current.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const pick = (result) => {
    if (!result) return;
    navigate(result.to);
    setQuery('');
    setOpen(false);
    onNavigate?.();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && results.length) {
        e.preventDefault();
        pick(results[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showPanel = open && query.trim().length > 0;

  return (
    <div className={cx('searchbox')} ref={wrapRef} role="search">
      <label htmlFor={`${idPrefix}-input`} className="sr-only">
        Search employees and workflows
      </label>
      <span className="searchbox__icon" aria-hidden="true">
        <Icon name="search" size={17} />
      </span>
      <input
        id={`${idPrefix}-input`}
        ref={inputRef}
        type="text"
        className="searchbox__input"
        placeholder="Search employees, requests, IDs…"
        autoComplete="off"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && results[active] ? `${listId}-${active}` : undefined}
        value={query}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (query.trim()) setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <kbd className="searchbox__kbd" aria-hidden="true">
        /
      </kbd>
      {showPanel ? (
        <div className="search-panel">
          <ul className="search-results" id={listId} role="listbox" aria-label="Search results">
            {results.length === 0 ? (
              <li className="search-empty">No matches for “{query}”.</li>
            ) : (
              results.map((r, i) => (
                <li
                  key={r.key}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={cx('search-result', i === active && 'is-active')}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(r);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  {r.kind === 'employee' ? (
                    <Avatar name={r.name} size="sm" />
                  ) : (
                    <span className="search-result__icon" aria-hidden="true">
                      <Icon name="workflow" size={16} />
                    </span>
                  )}
                  <span className="search-result__text">
                    <span className="search-result__title">{r.title}</span>
                    <span className="search-result__sub">{r.sub}</span>
                  </span>
                  <span className="search-result__kind">{r.kind === 'employee' ? 'People' : 'Workflow'}</span>
                </li>
              ))
            )}
          </ul>
          <div className="search-foot">
            <span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span>
            <span><kbd>Enter</kbd> to open</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
