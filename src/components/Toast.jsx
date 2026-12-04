import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from './icons.jsx';

const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message, options = {}) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const toast = { id, message, tone: options.tone || 'success', title: options.title };
      setToasts((list) => [...list.slice(-3), toast]);
      const timer = window.setTimeout(() => dismiss(id), options.duration || 5200);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss]
  );

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`} role="status">
            <span className="toast__icon" aria-hidden="true">
              <Icon name={t.tone === 'error' ? 'alert' : t.tone === 'info' ? 'info' : 'checkCircle'} size={19} />
            </span>
            <div className="toast__text">
              {t.title ? <strong>{t.title}</strong> : null}
              <span>{t.message}</span>
            </div>
            <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <Icon name="x" size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
