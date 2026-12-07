import type { ComponentChildren } from 'preact';
import { t } from '../../i18n';
import { clampBpm } from '../../audio/metronome';

/** "Live" caption with the pulsing listening chip. */
export function LiveHeader({ label, on, onLabel, offLabel, small = false }: { label: string; on: boolean; onLabel: string; offLabel: string; small?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ fontSize: small ? '12px' : '13px', color: 'var(--text-3)' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: on ? 'var(--ok)' : 'var(--text-3)' }}>
        <span aria-hidden="true" class={on ? 'pulse' : ''} style={{ width: '8px', height: '8px', borderRadius: '99px', background: on ? 'var(--ok)' : 'var(--text-3)' }} />
        {on ? onLabel : offLabel}
      </div>
    </div>
  );
}

/** Metronome tempo control. Range 40–160, step 5 (spec §8.1); ± are 44 px targets. */
export function MetronomeBox({ bpm, onChange, mobile }: { bpm: number; onChange: (b: number) => void; mobile: boolean }) {
  const btn = (label: string, aria: string, d: number) => (
    <button type="button" class="btn-step" aria-label={aria} onClick={() => onChange(clampBpm(bpm + d))} style={{ width: '44px', height: '44px', borderRadius: '9px', fontSize: '18px' }}>{label}</button>
  );
  if (mobile) {
    return (
      <div role="group" aria-label={t('metronome')} style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px', borderRadius: '12px', background: 'var(--surface-1)' }}>
        {btn('−', t('slower'), -5)}
        <span class="mono" aria-live="polite" style={{ minWidth: '54px', textAlign: 'center', fontSize: '13px' }}>{bpm}<br /><span style={{ fontSize: '10px', color: 'var(--text-3)' }}>BPM</span></span>
        {btn('+', t('faster'), 5)}
      </div>
    );
  }
  return (
    <div role="group" aria-label={t('metronome')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 6px 6px 14px', borderRadius: '12px', background: 'var(--surface-3)' }}>
      <span style={{ fontSize: '14px', color: 'var(--text-2)' }}>{t('metronome')}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {btn('−', t('slower'), -5)}
        <span class="mono" aria-live="polite" style={{ minWidth: '64px', textAlign: 'center', fontSize: '14px' }}>{bpm} BPM</span>
        {btn('+', t('faster'), 5)}
      </div>
    </div>
  );
}

/** One-bar count-in banner (4-3-2-1). */
export function CountIn({ n, mobile }: { n: number; mobile: boolean }) {
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: mobile ? '8px 12px' : '12px 16px', borderRadius: '14px', background: 'var(--surface-3)' }}>
      <span class="mono" style={{ fontSize: mobile ? '28px' : '40px', fontWeight: 500, lineHeight: 1 }}>{n}</span>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: '13px', fontWeight: 600 }}>{t('countIn')}</span>
        <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('countSub')}</span>
      </div>
      <div aria-hidden="true" style={{ display: 'flex', gap: '6px' }}>
        {[4, 3, 2, 1].map((k) => <span key={k} style={{ width: '10px', height: '10px', borderRadius: '99px', border: '1px solid var(--text)', background: k >= n ? 'var(--text)' : 'transparent' }} />)}
      </div>
    </div>
  );
}

/** Board-style radio group (settings, fingering). */
export function Segmented<T extends string | number>({ label, value, options, onChange, disabled, mono = false, small = false }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: T[]; mono?: boolean; small?: boolean;
}) {
  const move = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    let j = i;
    for (let k = 0; k < options.length; k++) { j = (j + d + options.length) % options.length; if (!disabled?.includes(options[j].value)) break; }
    onChange(options[j].value);
    const el = (e.currentTarget as HTMLElement).parentElement?.children[j] as HTMLElement | undefined;
    el?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexShrink: 0, padding: '3px', borderRadius: '10px', background: 'var(--surface-3)' }}>
      {options.map((o, i) => {
        const on = o.value === value, dis = disabled?.includes(o.value);
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={on ? 'true' : 'false'} aria-disabled={dis ? 'true' : undefined} tabIndex={on ? 0 : -1}
            onClick={() => { if (!dis) onChange(o.value); }} onKeyDown={(e) => move(e as unknown as KeyboardEvent, i)}
            class={mono ? 'mono chip-opt' : 'chip-opt'}
            style={{ minHeight: small ? '36px' : '40px', minWidth: '44px', padding: '0 12px', border: 0, borderRadius: '8px', background: on ? 'var(--text)' : 'transparent', color: on ? 'var(--bg)' : dis ? 'var(--text-3)' : 'var(--text)', fontSize: mono ? '12px' : '13px', fontWeight: 600 }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Message box (Chords right panel). */
export function MessageBox({ title, body, tone }: { title: string; body?: string; tone: 'neutral' | 'warn' | 'ok' }) {
  const bg = tone === 'warn' ? 'var(--warn-bg)' : tone === 'ok' ? 'var(--ok-bg)' : 'var(--surface-3)';
  const fg = tone === 'warn' ? 'var(--warn)' : tone === 'ok' ? 'var(--ok)' : 'var(--text)';
  return (
    <div role="status" aria-live="polite" style={{ padding: '12px 14px', borderRadius: '14px', background: bg, fontSize: '13px', lineHeight: 1.5, color: 'var(--text)' }}>
      <div style={{ fontWeight: 600, color: fg }}>{title}</div>
      {body && <div>{body}</div>}
    </div>
  );
}

export function Card({ children, style }: { children: ComponentChildren; style?: Record<string, string | number> }) {
  return <section style={{ borderRadius: '20px', background: 'var(--surface-1)', ...style }}>{children}</section>;
}
