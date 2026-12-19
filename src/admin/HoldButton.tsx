import { useEffect, useRef, useState, type PointerEvent } from 'react';

const duration = 850;

/** Complete on release so dragging away, switching tabs or cancelling can still abort a full hold. */
export function HoldButton({ action, busy, confirm }: { action: string; busy: boolean; confirm: () => void }) {
  const press = useRef<{ id: number; started: number; timer: number } | null>(null);
  const [state, setState] = useState<'idle' | 'holding' | 'ready' | 'armed'>('idle');
  const cancel = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
    setState('idle');
  };
  useEffect(() => {
    if (busy) cancel();
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      clearTimeout(press.current?.timer);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [busy]);

  const inside = (event: PointerEvent<HTMLButtonElement>) => {
    const r = event.currentTarget.getBoundingClientRect();
    return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
  };
  const begin = (event: PointerEvent<HTMLButtonElement>) => {
    if (busy || press.current || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { id: event.pointerId, started: performance.now(), timer: window.setTimeout(() => setState('ready'), duration) };
    setState('holding');
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerId !== press.current?.id) return;
    const complete = performance.now() - press.current.started >= duration && inside(event);
    cancel();
    if (complete && !busy) confirm();
  };
  const label = state === 'armed' ? 'Confirm ' + action : state === 'ready' ? 'Release to ' + action : 'Hold to ' + action;
  return <button type="button" className="adm-button adm-danger bb-hold" aria-busy={busy} disabled={busy}
    data-hold={state} onPointerDown={begin} onPointerUp={release} onBlur={cancel}
    onPointerMove={e => { if (e.pointerId === press.current?.id && !inside(e)) cancel(); }}
    onPointerCancel={cancel} onLostPointerCapture={e => { if (e.pointerId === press.current?.id) cancel(); }}
    onContextMenu={e => e.preventDefault()} onKeyDown={e => { if (e.repeat) e.preventDefault(); }}
    onClick={e => {
      // Keyboard and assistive technology can confirm with two untimed activations.
      if (busy || e.detail !== 0 || press.current) return;
      if (state === 'armed') { cancel(); confirm(); } else setState('armed');
    }}>
    <i aria-hidden="true" style={{ animationDuration: duration + 'ms' }} />
    <span aria-live="polite">{busy ? 'Working…' : label}</span>
  </button>;
}
