import type { Chord } from '../../data/chords';
import { STANDARD, STRING_NAMES } from '../../data/tunings';
import { NOTE_NAMES } from '../../dsp/notes';
import { t, type Key } from '../../i18n';
import type { RowLook } from '../../controllers/chords';

/** Necks drawn with HTML rows, exactly as on the boards (thinnest string on top). */
export const FINGER_COLOR = ['', 'var(--finger-1)', 'var(--finger-2)', 'var(--finger-3)', 'var(--finger-4)'];
export const FINGER_KEY: Key[] = ['index', 'index', 'middle', 'ring', 'pinky'];
const ORDER = [5, 4, 3, 2, 1, 0];
const TH_BIG = [5, 4, 3.4, 2.8, 2, 1.6];
const TH_MINI = [4, 3.4, 2.8, 2.4, 1.8, 1.4];
const radius = (k: number, r: number) => (k === 0 ? `${r}px ${r}px 0 0` : k === 5 ? `0 0 ${r}px ${r}px` : '0');
const pc = (s: number, f: number) => NOTE_NAMES[(STANDARD[s] + f) % 12];

export const fingerName = (f: number) => t('fingerWord', { name: t(FINGER_KEY[f]) });
const dotAria = (s: number, f: number, fi: number) => t('neckFret', { n: 6 - s, f, finger: fingerName(fi) });

/** Text alternative for a chord shape (spec §14 "Generated neck description"). */
export function neckDescription(c: Chord, fi: number[], full: string): string {
  const parts = ORDER.slice().reverse().map((s) => {
    const f = c.fr[s];
    if (f < 0) return t('neckMute', { n: 6 - s });
    if (f === 0) return t('neckOpen', { n: 6 - s });
    return dotAria(s, f, fi[s]);
  });
  return `${full} (${c.id}): ${parts.join('; ')}.`;
}

/** The big static "how to play" neck on the Chords screen. */
export function BigNeck({ chord, fi, nums, mobile }: { chord: Chord; fi: number[]; nums: boolean; mobile: boolean }) {
  const m = mobile;
  const rowH = m ? 32 : 58, labelW = m ? 40 : 148, nutW = m ? 30 : 44, nutB = m ? 5 : 6, wire = m ? 2 : 3, dot = m ? 26 : 34, ring = m ? 20 : 26;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }} aria-hidden="false">
      <div aria-hidden="true" class="mono" style={{ display: 'flex', alignItems: 'flex-end', height: m ? '18px' : '24px', fontSize: m ? '11px' : '12px', color: 'var(--text-3)' }}>
        <div style={{ width: labelW + 'px' }}>{m ? '' : t('string')}</div>
        <div style={{ flex: 1, display: 'flex' }}>
          <div style={{ width: nutW + 'px', textAlign: 'center' }}>{t('nut')}</div>
          {[1, 2, 3, 4].map((n) => <div key={n} style={{ flex: 1, textAlign: 'center' }}>{t('fretWord', { n })}</div>)}
        </div>
      </div>
      {ORDER.map((s, k) => {
        const f = chord.fr[s];
        const hint = (s === 0 ? t('thickest') + ' · ' : s === 5 ? t('thinnest') + ' · ' : '') + (f >= 0 ? '♪ ' + pc(s, f) : '–');
        return (
          <div key={s} style={{ display: 'flex', alignItems: 'stretch', height: rowH + 'px' }}>
            {m ? (
              <div style={{ width: labelW + 'px', display: 'flex', alignItems: 'center', fontSize: '15px', fontWeight: 600 }}>
                <span class="mono" style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-3)', marginRight: '4px' }}>{6 - s}</span>{STRING_NAMES[s]}
              </div>
            ) : (
              <div style={{ width: labelW + 'px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
                  <span style={{ fontSize: '18px', fontWeight: 600 }}><span class="mono" style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text-3)' }}>{6 - s} ·</span> {STRING_NAMES[s]}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{hint}</span>
                </div>
              </div>
            )}
            <div style={{ flex: 1, position: 'relative', display: 'flex', background: 'var(--wood)', borderRadius: radius(k, 12) }}>
              <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: TH_BIG[s] + 'px', marginTop: -TH_BIG[s] / 2 + 'px', background: f < 0 ? 'var(--string-muted)' : 'var(--string-played)' }} />
              <div style={{ width: nutW + 'px', borderRight: `${nutB}px solid var(--nut)`, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span aria-label={f === 0 ? t('neckOpen', { n: 6 - s }) : f < 0 ? t('neckMute', { n: 6 - s }) : undefined} role={f <= 0 ? 'img' : undefined}
                  style={{ position: 'relative', width: ring + 'px', height: ring + 'px', borderRadius: '99px', background: f === 0 ? 'var(--surface-1)' : f < 0 ? 'var(--wood)' : 'transparent', border: `2px solid ${f === 0 ? 'var(--text)' : 'transparent'}`, color: 'var(--text-3)', fontSize: m ? '13px' : '15px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {f < 0 ? '×' : ''}
                </span>
              </div>
              {[1, 2, 3, 4].map((n) => (
                <div key={n} style={{ flex: 1, borderRight: `${wire}px solid var(--fret-wire)`, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {f === n && (
                    <span role="img" aria-label={dotAria(s, f, fi[s])} class="mono"
                      style={{ position: 'relative', width: dot + 'px', height: dot + 'px', borderRadius: '99px', background: FINGER_COLOR[fi[s]], border: '2px solid var(--bg)', color: 'var(--bg)', fontSize: m ? '12px' : '15px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {nums ? fi[s] : ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Small static neck for NOW / NEXT cards. */
export function MiniNeck({ chord, mobile, dim = false }: { chord: Chord; mobile: boolean; dim?: boolean }) {
  const rowH = mobile ? 24 : 30, labelW = mobile ? 26 : 28, dot = mobile ? 20 : 22, mark = mobile ? 16 : 18;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {ORDER.map((s, k) => {
        const f = chord.fr[s];
        return (
          <div key={s} style={{ display: 'flex', alignItems: 'center', height: rowH + 'px', gap: mobile ? '6px' : '8px' }}>
            <span class="mono" aria-hidden="true" style={{ width: labelW + 'px', fontSize: mobile ? '11px' : '12px', color: 'var(--text-3)' }}>{6 - s} {STRING_NAMES[s]}</span>
            <div style={{ flex: 1, height: '100%', position: 'relative', display: 'flex', background: 'var(--wood)', borderRadius: radius(k, 8), opacity: dim ? 0.7 : 1 }}>
              <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: TH_MINI[s] + 'px', marginTop: -TH_MINI[s] / 2 + 'px', background: f < 0 ? 'var(--string-muted)' : 'var(--string-played)' }} />
              {[0, 1, 2, 3, 4].map((n) => (
                <div key={n} style={{ flex: n === 0 ? '0 0 26px' : '1', borderRight: n === 0 ? '5px solid var(--nut)' : '2px solid var(--fret-wire)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {n > 0 && f === n && <span role="img" aria-label={dotAria(s, f, chord.fi[s])} style={{ position: 'relative', width: dot + 'px', height: dot + 'px', borderRadius: '99px', background: FINGER_COLOR[chord.fi[s]], border: '2px solid var(--bg)' }} />}
                  {n === 0 && f <= 0 && (
                    <span role="img" aria-label={f === 0 ? t('neckOpen', { n: 6 - s }) : t('neckMute', { n: 6 - s })}
                      style={{ position: 'relative', width: mark + 'px', height: mark + 'px', borderRadius: '99px', background: f === 0 ? 'var(--surface-1)' : 'transparent', border: `2px solid ${f === 0 ? 'var(--text)' : 'transparent'}`, color: 'var(--text-3)', fontSize: mobile ? '12px' : '13px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {f < 0 ? '×' : ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Finger-colour dots of a chord, for the compact mobile NEXT row. */
export function NextDots({ chord }: { chord: Chord }) {
  const dots = ORDER.map((s) => s).reverse().filter((s) => chord.fr[s] > 0);
  return (
    <div style={{ display: 'flex', gap: '4px' }}>
      {dots.map((s) => <span key={s} role="img" aria-label={dotAria(s, chord.fr[s], chord.fi[s])} style={{ width: '12px', height: '12px', borderRadius: '99px', background: FINGER_COLOR[chord.fi[s]] }} />)}
    </div>
  );
}

type LiveSize = 'chords' | 'practice' | 'chordsMobile' | 'practiceMobile';
const LIVE = {
  chords: { rowH: 26, labelW: 26, font: 12, dot: 16, markFont: 11, meterW: 32, meterH: 6, gap: 2, th: (s: number) => Math.max(1, TH_BIG[s] * 0.6), pad: 6 },
  practice: { rowH: 26, labelW: 26, font: 12, dot: 14, markFont: 0, meterW: 32, meterH: 6, gap: 2, th: (s: number) => Math.max(1, TH_MINI[s] * 0.55), pad: 0 },
  chordsMobile: { rowH: 15, labelW: 28, font: 10, dot: 12, markFont: 8, meterW: 28, meterH: 5, gap: 1, th: (s: number) => Math.max(1, TH_BIG[s] * 0.6), pad: 4 },
  practiceMobile: { rowH: 11, labelW: 26, font: 10, dot: 10, markFont: 0, meterW: 28, meterH: 5, gap: 1, th: (s: number) => Math.max(1, TH_MINI[s] * 0.55), pad: 0 }
};
const LOOK: Record<RowLook, { bg: string; border: string; style: string; mark: string }> = {
  ring: { bg: 'var(--ok)', border: 'var(--ok)', style: 'solid', mark: '' },
  likely: { bg: 'rgba(154,209,172,0.45)', border: 'var(--text-3)', style: 'dotted', mark: '≈' },
  shadow: { bg: 'transparent', border: 'var(--text-3)', style: 'dotted', mark: '≈' },
  weak: { bg: 'transparent', border: 'var(--warn)', style: 'solid', mark: '' },
  wait: { bg: 'transparent', border: 'var(--idle)', style: 'dashed', mark: '' },
  skip: { bg: 'transparent', border: 'transparent', style: 'solid', mark: '' },
  extra: { bg: 'transparent', border: 'transparent', style: 'solid', mark: '' }
};
const LOOK_WORD: Record<RowLook, Key> = { ring: 'lgRing', likely: 'lgLikely', shadow: 'lgShadow', weak: 'lgWeak', wait: 'lgWait', skip: 'mute', extra: 'lgSilent' };

/** "Live · what I hear" rows: expected position, state dot and level meter per string. */
export function LiveNeck({ chord, looks, levels, current = -1, size }: { chord: Chord; looks: RowLook[]; levels: number[]; current?: number; size: LiveSize }) {
  const z = LIVE[size];
  const greenOnly = size === 'practice' || size === 'practiceMobile';
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: z.gap + 'px' }}>
      {ORDER.map((s, k) => {
        const f = chord.fr[s], look = looks[s], lv = Math.max(0, Math.min(1, levels[s] ?? 0)), lk = LOOK[look], cur = s === current, th = z.th(s);
        const strColor = f < 0 ? (look === 'extra' ? 'var(--warn)' : 'var(--string-live-off)') : look === 'ring' || look === 'likely' ? 'var(--text)' : 'var(--fret-wire)';
        const meterColor = greenOnly ? 'var(--ok)' : look === 'weak' || look === 'extra' ? 'var(--warn)' : look === 'shadow' ? 'var(--idle)' : 'var(--ok)';
        return (
          <li key={s} aria-label={t('rowAria', { n: 6 - s, state: t(LOOK_WORD[look]) })}
            style={{ display: 'flex', alignItems: 'center', height: z.rowH + 'px', gap: '8px', margin: z.pad ? `0 -${z.pad}px` : 0, padding: z.pad ? `0 ${z.pad}px` : 0, borderRadius: z.pad ? '6px' : 0, background: cur ? 'var(--surface-sel)' : 'transparent' }}>
            <span class="mono" aria-hidden="true" style={{ width: z.labelW + 'px', fontSize: z.font + 'px', color: cur ? 'var(--text)' : 'var(--text-3)', fontWeight: cur ? 700 : 400 }}>{6 - s} {STRING_NAMES[s]}</span>
            <div aria-hidden="true" style={{ flex: 1, height: '100%', position: 'relative', display: 'flex', background: 'var(--wood)', borderRadius: radius(k, 8) }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: th + 'px', marginTop: -th / 2 + 'px', background: strColor }} />
              {[0, 1, 2, 3, 4].map((n) => {
                const isX = n === 0 && f < 0 && look === 'extra';
                const show = f === n || isX;
                return (
                  <div key={n} style={{ flex: n === 0 ? '0 0 22px' : '1', borderRight: n === 0 ? '4px solid var(--nut)' : '2px solid var(--fret-wire)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {show && (
                      <span style={{ position: 'relative', width: z.dot + 'px', height: z.dot + 'px', borderRadius: '99px', background: isX ? 'var(--warn-bg)' : lk.bg, border: `2px ${isX ? 'solid' : lk.style} ${isX ? 'var(--warn)' : lk.border}`, opacity: look === 'ring' ? 0.45 + 0.55 * Math.min(1, lv + 0.3) : 1, color: isX ? 'var(--warn)' : 'var(--text)', fontSize: z.markFont + 'px', fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {z.markFont ? (isX ? '×' : lk.mark) : ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div aria-hidden="true" style={{ width: z.meterW + 'px', height: z.meterH + 'px', borderRadius: '99px', background: 'var(--surface-sel)', overflow: 'hidden' }}>
              <div style={{ width: Math.round(lv * 100) + '%', height: '100%', borderRadius: '99px', background: meterColor }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
