import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ArrowUpRight, Check, Loader2, X } from 'lucide-react';

export function Button({ children, variant = 'secondary', busy, type = 'button', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; busy?: boolean }) {
  return <button {...props} type={type} disabled={props.disabled || busy} className={`button ${variant} ${className}`}>{busy && <Loader2 size={15} className="spin" />}{children}</button>;
}
export function Badge({ children, tone = 'neutral', dot = false }: { children: ReactNode; tone?: string; dot?: boolean }) {
  return <span className={`badge ${tone}`}>{dot && <span className="status-dot" />}{children}</span>;
}
export function Modal({ title, subtitle, children, onClose, wide = false }: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current; dialog?.showModal();
    return () => { dialog?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} aria-label={title} className={`modal ${wide ? 'wide' : ''}`} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}
export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h2>{title}</h2><p>{children}</p></div>;
}
export function MeshLogo({ small = false }: { small?: boolean }) {
  return <div className={`brand-mark ${small ? 'small' : ''}`}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m7 8 9 8 9-8M7 24l9-8 9 8M7 8v16M25 8v16" stroke="currentColor" strokeWidth="1.7"/><g fill="currentColor"><circle cx="7" cy="8" r="2.7"/><circle cx="25" cy="8" r="2.7"/><circle cx="16" cy="16" r="2.7"/><circle cx="7" cy="24" r="2.7"/><circle cx="25" cy="24" r="2.7"/></g></svg></div>;
}
export function CopyValue({ value }: { value: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  return <button type="button" ref={ref} className="copy-value" title={`Copy ${value}`} onClick={async () => { try { await navigator.clipboard.writeText(value); if (ref.current) ref.current.dataset.copied = 'true'; setTimeout(() => { if (ref.current) delete ref.current.dataset.copied; }, 1500); } catch { /* Value remains selectable. */ } }}><code>{value.length > 16 ? value.slice(0, 12) : value}</code><ArrowUpRight className="copy-arrow" size={12}/><Check className="copy-check" size={12}/></button>;
}
export function timeAgo(date: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 1000));
  if (seconds < 60) return 'just now'; if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`; return new Date(date).toLocaleDateString();
}
export function duration(start: string, end?: string) {
  const seconds = Math.max(0, Math.floor(((end ? Date.parse(end) : Date.now()) - Date.parse(start)) / 1000));
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}
