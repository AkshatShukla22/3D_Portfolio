import React from 'react';
import { Check, AlertCircle, AlertTriangle, X } from 'lucide-react';
import styles from './ToastContainer.module.css';

const VARIANT_CONFIG = {
  success: {
    className: styles.toastSuccess,
    Icon: Check,
    fallbackTitle: 'Success',
  },
  error: {
    className: styles.toastError,
    Icon: AlertCircle,
    fallbackTitle: 'Error',
  },
  warning: {
    className: styles.toastWarning,
    Icon: AlertTriangle,
    fallbackTitle: 'Warning',
  },
  info: {
    className: styles.toastInfo,
    Icon: null,
    fallbackTitle: 'Notice',
  },
};

const ToastContainer = ({ toasts, onDismiss, onPause, onResume }) => {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      className={styles.toastViewport}
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const config = VARIANT_CONFIG[toast.type] || VARIANT_CONFIG.info;
        const { Icon, className: variantClass, fallbackTitle } = config;
        const heading = toast.title || fallbackTitle;
        const durationBucket = toast.duration >= 5000 ? '5000' : '4000';

        return (
          <div
            key={toast.id}
            className={`${styles.toastItem} ${variantClass} ${toast.exiting ? styles.toastExiting : ''}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
            data-duration={toast.duration > 0 ? durationBucket : 'none'}
            onMouseEnter={() => onPause?.(toast.id)}
            onMouseLeave={() => onResume?.(toast.id)}
            onFocus={() => onPause?.(toast.id)}
            onBlur={() => onResume?.(toast.id)}
          >
            <div className={styles.toastContent}>
              <div className={styles.toastHeader}>
                <span className={styles.toastMarker} aria-hidden="true">
                  {Icon ? <Icon size={13} strokeWidth={2.2} /> : '✦'}
                </span>
                <h4 className={styles.toastTitle}>
                  {heading}
                  <span className={styles.toastTitleDot} aria-hidden="true">.</span>
                </h4>
              </div>
              <p className={styles.toastMessage}>{toast.message}</p>
            </div>

            <button
              type="button"
              className={styles.toastCloseBtn}
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>

            {toast.duration > 0 && <span className={styles.toastProgress} aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;
