import { useEffect, useRef } from 'preact/hooks';
import { engine } from '../../audio/engine';
import { t, type Key } from '../../i18n';
import { applyUpdate, dismissUpdate, needRefresh } from '../../state/pwa';
import { alertMsg, politeMsg, shortcutsOpen } from '../../state/ui';

/** "Paused · tab hidden" (spec §3.5): never auto-resumes; a tap or Space resumes. */
export function HiddenBanner() {
  if (!engine.hiddenPaused.value) return null;
  return (
    <button type="button" class="btn-ghost" onClick={() => void engine.resume()}
      style={{ display: 'block', width: 'calc(100% - 32px)', maxWidth: '720px', margin: '0 auto 12px', textAlign: 'left', padding: '12px 14px', borderRadius: '12px', background: 'var(--surface-3)', fontSize: '13px', lineHeight: 1.5 }}>
      <b>{t('hiddenPaused')}</b>
    </button>
  );
}

export function DeviceBanner() {
  if (!engine.deviceFallback.value) return null;
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '12px', width: 'calc(100% - 32px)', maxWidth: '720px', margin: '0 auto 12px', padding: '8px 8px 8px 14px', borderRadius: '12px', background: 'var(--warn-bg)', fontSize: '13px', lineHeight: 1.5 }}>
      <span style={{ flex: 1 }}>{t('deviceLost')}</span>
      <button type="button" class="btn-ghost" onClick={() => { engine.deviceFallback.value = false; }} style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', fontSize: '13px', fontWeight: 600 }}>{t('close')}</button>
    </div>
  );
}

/** Update toast (spec §11): hidden while the mic is on, so it never interrupts a session. */
export function UpdateToast() {
  if (!needRefresh.value || engine.active) return null;
  return (
    <div role="status" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(var(--tabbar-h) + 12px)', zIndex: 30, display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 8px 8px 16px', borderRadius: '14px', background: 'var(--surface-3)', border: '1px solid var(--line)', fontSize: '13px' }}>
      <b>{t('updateReady')}</b>
      <button type="button" class="btn-primary" onClick={applyUpdate} style={{ minHeight: '44px', padding: '0 14px', borderRadius: '10px', fontSize: '13px' }}>{t('reload')}</button>
      <button type="button" class="btn-ghost" onClick={dismissUpdate} style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', fontSize: '13px' }}>{t('later')}</button>
    </div>
  );
}

const SHORTCUTS: [string, Key][] = [['Space', 'kSpace'], ['← →', 'kArrows'], ['S', 'kS'], ['↑ ↓', 'kUpDown'], ['1–6', 'kNum'], ['F', 'kF'], ['L', 'kL'], ['?', 'kQ'], ['Esc', 'kEsc']];

/** "?" dialog listing every shortcut (Components board). */
export function ShortcutsDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const open = shortcutsOpen.value;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} class="sheet" aria-labelledby="sc-title" onClose={() => { shortcutsOpen.value = false; }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 id="sc-title" style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-3)' }}>{t('shortcutsTitle')}</h2>
        <button type="button" class="btn-ghost" aria-label={t('close')} onClick={() => { shortcutsOpen.value = false; }} style={{ width: '44px', height: '44px', borderRadius: '10px', color: 'var(--text-2)' }}>✕</button>
      </div>
      <div>
        {SHORTCUTS.map(([k, key]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '7px 0', borderTop: '1px solid var(--surface-sel)' }}>
            <kbd>{k}</kbd><span style={{ fontSize: '13px' }}>{t(key)}</span>
          </div>
        ))}
      </div>
    </dialog>
  );
}

export function LiveRegions() {
  return (
    <>
      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{politeMsg.value}</div>
      <div class="sr-only" role="alert" aria-live="assertive" aria-atomic="true">{alertMsg.value}</div>
    </>
  );
}
