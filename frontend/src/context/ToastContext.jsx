import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import ToastContainer from '../components/common/ToastContainer';

const ToastContext = createContext(null);
const MAX_VISIBLE_TOASTS = 4;
const EXIT_ANIMATION_MS = 220;

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const clearTimers = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry) return;
    if (entry.dismissTimer) clearTimeout(entry.dismissTimer);
    if (entry.removeTimer) clearTimeout(entry.removeTimer);
    timersRef.current.delete(id);
  }, []);

  const finalizeRemove = useCallback((id) => {
    clearTimers(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, [clearTimers]);

  const removeToast = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (entry?.dismissTimer) {
      clearTimeout(entry.dismissTimer);
      entry.dismissTimer = null;
    }
    if (entry?.removeTimer) return;

    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));

    const removeTimer = setTimeout(() => {
      finalizeRemove(id);
    }, EXIT_ANIMATION_MS);

    timersRef.current.set(id, {
      ...(entry || {}),
      dismissTimer: null,
      removeTimer,
    });
  }, [finalizeRemove]);

  const scheduleAutoDismiss = useCallback((id, remainingMs) => {
    if (remainingMs <= 0) return;
    const existing = timersRef.current.get(id) || {};
    if (existing.dismissTimer) clearTimeout(existing.dismissTimer);

    const startedAt = Date.now();
    const dismissTimer = setTimeout(() => {
      removeToast(id);
    }, remainingMs);

    timersRef.current.set(id, {
      ...existing,
      dismissTimer,
      startedAt,
      remainingMs,
    });
  }, [removeToast]);

  const pauseToast = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry || !entry.dismissTimer) return;
    clearTimeout(entry.dismissTimer);
    const elapsed = Date.now() - entry.startedAt;
    entry.dismissTimer = null;
    entry.remainingMs = Math.max(0, entry.remainingMs - elapsed);
  }, []);

  const resumeToast = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry || entry.dismissTimer || entry.removeTimer || entry.remainingMs <= 0) return;
    scheduleAutoDismiss(id, entry.remainingMs);
  }, [scheduleAutoDismiss]);

  useEffect(() => () => {
    for (const id of Array.from(timersRef.current.keys())) {
      clearTimers(id);
    }
  }, [clearTimers]);

  const addToast = useCallback(
    ({ message, type = 'info', duration = 4000, title = '' }) => {
      const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newToast = { id, message, type, duration, title, exiting: false };

      setToasts((prev) => {
        const next = [...prev, newToast];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const overflow = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          overflow.forEach((item) => clearTimers(item.id));
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      if (duration > 0) {
        scheduleAutoDismiss(id, duration);
      }

      return id;
    },
    [clearTimers, scheduleAutoDismiss]
  );

  const toast = {
    show: addToast,
    success: (message, duration = 4000, title = 'Success') =>
      addToast({ message, type: 'success', duration, title }),
    error: (message, duration = 5000, title = 'Error') =>
      addToast({ message, type: 'error', duration, title }),
    warning: (message, duration = 5000, title = 'Warning') =>
      addToast({ message, type: 'warning', duration, title }),
    info: (message, duration = 4000, title = 'Notice') =>
      addToast({ message, type: 'info', duration, title }),
    remove: removeToast,
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer
        toasts={toasts}
        onDismiss={removeToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
