import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { metrics, unreadCount } from '../store/selectors.js';
import { DAY_MS } from '../lib/constants.js';
import { useRoute } from '../lib/router.js';
import Icon, { LogoMark } from './icons.jsx';
import { Modal, cx } from './ui.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import RoleSwitcher from './RoleSwitcher.jsx';

const NAV = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: 'grid', to: '/overview' },
      { id: 'directory', label: 'Employee Directory', icon: 'users', to: '/directory' },
    ],
  },
  {
    label: 'Lifecycle',
    items: [
      { id: 'onboarding', label: 'Onboarding', icon: 'userPlus', to: '/onboarding', countKey: 'onboarding' },
      { id: 'offboarding', label: 'Offboarding', icon: 'userMinus', to: '/offboarding', countKey: 'offboarding' },
      { id: 'workflows', label: 'Workflow Center', icon: 'workflow', to: '/workflows', countKey: 'workflows' },
    ],
  },
  {
    label: 'Governance',
    items: [
      { id: 'notifications', label: 'Notifications', icon: 'bell', to: '/notifications', countKey: 'notifications' },
      { id: 'audit', label: 'Audit Log', icon: 'history', to: '/audit' },
      { id: 'settings', label: 'Settings', icon: 'settings', to: '/settings' },
    ],
  },
];

function Sidebar({ open, onClose }) {
  const { state, now } = useStore();
  const { segments } = useRoute();
  const m = metrics(state, now);
  const unread = unreadCount(state);
  const activeId = segments[0] || 'overview';
  const navRef = useRef(null);
  const clockDays = Math.round(state.clockOffsetMs / DAY_MS);

  const counts = {
    onboarding: m.pendingOnboarding,
    offboarding: m.activeOffboarding,
    workflows: m.pendingOnboarding + m.activeOffboarding,
    notifications: unread,
  };

  useEffect(() => {
    if (open) {
      const first = navRef.current?.querySelector('a');
      first?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <aside className={cx('sidebar', open && 'is-open')} aria-label="Main navigation">
      <div className="sidebar__brand">
        <a className="sidebar__brand-link" href="#/welcome" aria-label="LIFELINE — open the welcome page">
          <LogoMark size={36} />
          <span className="sidebar__brand-text">
            <span className="sidebar__product">LIFELINE</span>
            <span className="sidebar__tagline">FläktGroup lifecycle ops</span>
          </span>
        </a>
        <button type="button" className="sidebar__close" aria-label="Close navigation" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </div>

      <nav className="sidebar__nav" ref={navRef}>
        {NAV.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-group__label">{group.label}</p>
            <ul>
              {group.items.map((item) => {
                const active = activeId === item.id;
                const count = item.countKey ? counts[item.countKey] : 0;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.to}`}
                      className={cx('nav-item', active && 'is-active')}
                      aria-current={active ? 'page' : undefined}
                      onClick={onClose}
                    >
                      <Icon name={item.icon} size={18} />
                      <span className="nav-item__label">{item.label}</span>
                      {count > 0 ? (
                        <span
                          className={cx(
                            'nav-item__count',
                            item.countKey === 'notifications' && 'is-alert',
                            active && 'is-active'
                          )}
                        >
                          {count}
                          <span className="sr-only">
                            {' '}
                            {item.countKey === 'notifications' ? 'unread notifications' : 'active items'}
                          </span>
                        </span>
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="sidebar__foot">
        <a className={cx('demo-clock', clockDays > 0 && 'is-shifted')} href="#/settings">
          <span className="demo-clock__icon" aria-hidden="true">
            <Icon name="clock" size={15} />
          </span>
          <span>
            <span className="demo-clock__label">Demo clock</span>
            <span className="demo-clock__value">{clockDays > 0 ? `+${clockDays} days` : 'Live'}</span>
          </span>
          <Icon name="chevronRight" size={14} />
        </a>
        <p className="sidebar__legal">Prototype · fictional data stored in this browser.</p>
      </div>
    </aside>
  );
}

export default function Layout({ children }) {
  const { state } = useStore();
  const { segments } = useRoute();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const unread = unreadCount(state);
  const activeId = segments[0] || 'overview';

  useEffect(() => {
    setMobileOpen(false);
  }, [activeId, segments[1]]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Sidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      {mobileOpen ? (
        <button
          type="button"
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <div className="shell__content">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="btn btn--ghost btn--icon topbar__menu"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="topbar__search">
              <GlobalSearch />
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--icon topbar__search-mobile"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
            >
              <Icon name="search" size={19} />
            </button>
          </div>
          <div className="topbar__right">
            <span className="env-pill">
              <span className="env-pill__dot" aria-hidden="true" />
              Demo
            </span>
            <a
              className="bell"
              href="#/notifications"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ', none unread'}`}
            >
              <Icon name="bell" size={20} />
              {unread > 0 ? (
                <span className="bell__count" aria-hidden="true">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </a>
            <RoleSwitcher />
          </div>
        </header>

        <main id="main" className="main" tabIndex={-1}>
          {children}
          <footer className="app-foot">
            <span>LIFELINE · FläktGroup employee lifecycle prototype</span>
            <span>All people, emails and credentials are fictional. Data persists locally in this browser.</span>
          </footer>
        </main>
      </div>

      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search"
        description="Find an employee, onboarding request or departure case."
      >
        <GlobalSearch autoFocus idPrefix="gsearch-mobile" onNavigate={() => setSearchOpen(false)} />
      </Modal>
    </div>
  );
}
