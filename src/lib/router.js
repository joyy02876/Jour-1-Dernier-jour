import { useEffect, useState } from 'react';

export function navigate(to) {
  const target = to.startsWith('#') ? to : `#${to}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
}

export function useRoute() {
  const getPath = () => {
    const raw = window.location.hash.replace(/^#/, '');
    return raw || '/overview';
  };
  const [path, setPath] = useState(getPath);

  useEffect(() => {
    const onChange = () => setPath(getPath());
    window.addEventListener('hashchange', onChange);
    if (!window.location.hash) window.location.replace('#/overview');
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return { path, segments: path.split('/').filter(Boolean) };
}
