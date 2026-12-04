import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { buildSeed, SEED_VERSION } from './seed.js';
import { reducer } from './reducer.js';

const KEY = 'lifeline.state.v4';

function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === SEED_VERSION) return parsed;
    }
  } catch {
    /* corrupted storage falls back to a fresh demo */
  }
  return buildSeed(Date.now());
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const offsetRef = useRef(state.clockOffsetMs);
  offsetRef.current = state.clockOffsetMs;

  const act = useMemo(
    () => (type, payload = {}) =>
      dispatch({
        ...payload,
        type,
        now: new Date(Date.now() + offsetRef.current).toISOString(),
      }),
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* demo keeps working in memory if storage is unavailable */
    }
  }, [state]);

  useEffect(() => {
    dispatch({
      type: 'SWEEP',
      now: new Date(Date.now() + offsetRef.current).toISOString(),
    });
  }, [state.clockOffsetMs]);

  useEffect(() => {
    const a = state.settings.accessibility;
    const root = document.documentElement;
    root.classList.toggle('theme-dark', Boolean(state.settings.appearance?.darkMode));
    root.classList.toggle('a11y-large', Boolean(a.largeText));
    root.classList.toggle('a11y-contrast', Boolean(a.highContrast));
    root.classList.toggle('a11y-reduce-motion', Boolean(a.reduceMotion));
    root.classList.toggle('a11y-focus', Boolean(a.enhancedFocus));
  }, [state.settings.accessibility, state.settings.appearance]);

  const now = new Date(Date.now() + state.clockOffsetMs).toISOString();

  const value = useMemo(() => ({ state, act, now }), [state, act, now]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
