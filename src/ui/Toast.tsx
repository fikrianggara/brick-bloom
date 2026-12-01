import { useEffect } from 'react';
import { useBloom } from '../state/store';

export const TOAST_MS = 4000;

/** One transient message from the store (AFD §7). */
export function Toast() {
  const toast = useBloom((s) => s.toast);
  const dismiss = useBloom((s) => s.dismissToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismiss, TOAST_MS);
    return () => clearTimeout(t);
  }, [toast, dismiss]);
  if (!toast) return null;
  return (
    <div role="status" className="panel toast">
      <span>{toast.text}</span>
      <button type="button" className="btn" onClick={dismiss}>Tutup</button>
    </div>
  );
}
