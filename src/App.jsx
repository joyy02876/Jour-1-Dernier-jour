import React, { useEffect } from 'react';
import { StoreProvider } from './store/StoreContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import Layout from './components/Layout.jsx';
import WorkflowDetail from './components/WorkflowDetail.jsx';
import Welcome from './pages/Welcome.jsx';
import Overview from './pages/Overview.jsx';
import Directory from './pages/Directory.jsx';
import EmployeeProfile from './pages/EmployeeProfile.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Offboarding from './pages/Offboarding.jsx';
import WorkflowCenter from './pages/WorkflowCenter.jsx';
import Notifications from './pages/Notifications.jsx';
import Audit from './pages/Audit.jsx';
import Settings from './pages/Settings.jsx';
import { useRoute, navigate } from './lib/router.js';
import { Button, EmptyState } from './components/ui.jsx';

const TITLES = {
  welcome: 'LIFELINE · Every account has a beginning',
  overview: 'Overview',
  directory: 'Employee Directory',
  onboarding: 'Onboarding',
  offboarding: 'Offboarding',
  workflows: 'Workflow Center',
  notifications: 'Notifications',
  audit: 'Audit Log',
  settings: 'Settings',
};

function NotFound() {
  return (
    <EmptyState
      icon="search"
      title="Page not found"
      body="That address does not match a LIFELINE section. Use the sidebar or return to the overview."
      action={<Button icon="grid" onClick={() => navigate('/overview')}>Back to overview</Button>}
    />
  );
}

function Routes() {
  const { segments, path } = useRoute();
  const root = segments[0] || 'overview';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const main = document.getElementById('main');
    if (main && typeof main.focus === 'function') main.focus({ preventScroll: true });
    document.title = root === 'welcome' ? TITLES.welcome : `${TITLES[root] || 'Workflow'} · LIFELINE`;
  }, [path, root]);

  if (root === 'welcome') {
    return <Welcome />;
  }

  let page;
  switch (root) {
    case 'overview':
      page = <Overview />;
      break;
    case 'directory':
      page = segments[1] ? <EmployeeProfile employeeId={decodeURIComponent(segments[1])} /> : <Directory />;
      break;
    case 'onboarding':
      page = <Onboarding />;
      break;
    case 'offboarding':
      page = <Offboarding />;
      break;
    case 'workflows':
      page = segments[1] ? <WorkflowDetail /> : <WorkflowCenter />;
      break;
    case 'notifications':
      page = <Notifications />;
      break;
    case 'audit':
      page = <Audit />;
      break;
    case 'settings':
      page = <Settings />;
      break;
    default:
      page = <NotFound />;
  }

  return <Layout>{page}</Layout>;
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Routes />
      </ToastProvider>
    </StoreProvider>
  );
}
