import type { ComponentChildren } from 'preact';
import type { Beat } from '../../audio/metronome';
import { t } from '../../i18n';

/** Left "Drills" list on the desktop Practice / Progression boards. */
export function DrillsAside({ active, children }: { active: 'changes' | 'progression'; children: ComponentChildren }) {
  const item = (href: string, title: string, sub: string, on: boolean) => (
    <a href={href} aria-current={on ? 'page' : undefined} class={on ? '' : 'hover-row'}
      style={{ display: 'block', borderRadius: '12px', padding: '10px 12px', background: on ? 'var(--text)' : 'transparent', color: on ? 'var(--bg)' : 'var(--text)' }}>
      <div style={{ fontSize: '14px', fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: '12px', color: on ? 'var(--text-on-light-2)' : 'var(--text-3)' }}>{sub}</div>
    </a>
  );
  return (
    <aside class="panel aside-l" style={{ width: '196px', flexShrink: 0, padding: '22px 16px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <nav aria-label={t('drills')} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <h2 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 600, padding: '0 4px' }}>{t('drills')}</h2>
        {item('#/practice', t('d1'), t('d1s'), active === 'changes')}
        {item('#/progression', t('d2'), t('d2s'), active === 'progression')}
        <div aria-disabled="true" style={{ borderRadius: '12px', padding: '10px 12px', color: 'var(--text-3)' }}>
          <div style={{ fontSize: '14px', fontWeight: 600 }}>{t('d3')}</div>
          <div style={{ fontSize: '12px' }}>{t('soon')}</div>
        </div>
      </nav>
      {children}
    </aside>
  );
}

/** Mobile segmented switch between the two drills (links, so each drill keeps its own URL). */
export function DrillTabs({ active }: { active: 'changes' | 'progression' }) {
  const tab = (href: string, label: string, on: boolean) => (
    <a href={href} aria-current={on ? 'page' : undefined}
      style={{ textAlign: 'center', padding: '12px 0', borderRadius: '9px', fontSize: '13px', fontWeight: 600, background: on ? 'var(--surface-sel)' : 'transparent', color: on ? 'var(--text)' : 'var(--text-3)' }}>{label}</a>
  );
  return (
    <nav aria-label={t('drills')} style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', padding: '3px', borderRadius: '12px', background: 'var(--surface-1)' }}>
      {tab('#/practice', t('d1'), active === 'changes')}
      {tab('#/progression', t('d2'), active === 'progression')}
    </nav>
  );
}

/** The beat the listener hears at `heard` (last scheduled beat at or before it). */
export function beatAt(beats: Beat[], heard: number): Beat | null {
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i].time <= heard) return beats[i];
  return null;
}

/** Count-in number 4-3-2-1 for the heard beat. */
export const countInNumber = (b: Beat | null) => (b && b.countIn ? 4 - b.beatInBar : 4);

export const clock = (s: number) => {
  const v = Math.ceil(s);
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};
