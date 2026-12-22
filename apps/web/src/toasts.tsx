import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './animated-ui';
import { AppIcon, type AppIconName } from './AppIcon';

type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; kind: ToastKind };
const toastLabels = { success: 'Success', error: 'Error', info: 'Information' };
const toastIcons: Record<ToastKind, AppIconName> = { success: 'circle-check', error: 'circle-alert', info: 'info' };
const ToastContext = createContext<(message: string, kind: ToastKind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const show = useCallback((message: string, kind: ToastKind) => {
    const entry = { id: ++nextId.current, message, kind };
    setToasts(current => [...current.slice(-3), entry]);
  }, []);
  const dismiss = useCallback((id: number) => setToasts(current => current.filter(toast => toast.id !== id)), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {createPortal(
        <ol className="toastStack" aria-label="Notifications">
          <AnimatePresence initial={false}>
            {toasts.map(toast => <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />)}
          </AnimatePresence>
        </ol>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const duration = toast.kind === 'error' ? 8000 : 5000;
  const remaining = useRef(duration);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return;
    const start = performance.now();
    const timer = window.setTimeout(() => dismiss(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [dismiss, paused, toast.id]);

  return (
    <motion.li
      className="toastItem"
      data-kind={toast.kind}
      data-paused={paused}
      layout={reduce ? false : 'position'}
      initial={{ opacity: 0, y: reduce ? 0 : 18, scale: reduce ? 1 : 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: reduce ? 0 : 12, scale: reduce ? 1 : 0.98 }}
      transition={{ duration: reduce ? 0.1 : 0.22, ease: 'easeOut' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      style={{ '--toast-duration': `${duration}ms` } as CSSProperties}
    >
      <span className="toastIcon"><AppIcon name={toastIcons[toast.kind]} /></span>
      <div className="toastMessage" role={toast.kind === 'error' ? 'alert' : 'status'}>
        <strong>{toastLabels[toast.kind]}</strong>
        <span>{toast.message}</span>
      </div>
      <Button type="button" className="toastClose" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}><AppIcon name="x" size={18} /></Button>
      <span className="toastProgress" aria-hidden="true" />
    </motion.li>
  );
}

export const useToast = () => useContext(ToastContext);

export function useToastFeedback(error: string, clearError: (value: string) => void, notice = '', clearNotice?: (value: string) => void, inlineError = false) {
  const show = useToast();
  const lastError = useRef('');
  const lastNotice = useRef('');

  useEffect(() => {
    if (error && error !== lastError.current && !inlineError) show(error, 'error');
    lastError.current = error;
    if (error && !inlineError) clearError('');
  }, [clearError, error, inlineError, show]);

  useEffect(() => {
    if (notice && notice !== lastNotice.current) show(notice, 'success');
    lastNotice.current = notice;
    if (notice) clearNotice?.('');
  }, [clearNotice, notice, show]);
}
