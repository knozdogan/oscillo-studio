import { t } from '../../i18n';

/** Cents ruler: green ±5¢ zone, 21 ticks 5¢ apart, marker at x = 370 + c·7 (spec §1.2, §5.4). */
export function CentsRuler({ cents, color, prev, next, mobile, show }: { cents: number; color: string; prev: string; next: string; mobile: boolean; show: boolean }) {
  const c = Math.max(-50, Math.min(50, cents));
  const x = 370 + c * 7;
  const ticks = Array.from({ length: 21 }, (_, i) => ({ x: 20 + i * 35, major: i % 5 === 0 }));
  return (
    <svg width="100%" height={mobile ? 62 : 96} viewBox="0 0 740 96" preserveAspectRatio="none" role="meter" aria-label={t('centsAria', { cents: Math.round(c) })}
      aria-valuemin={-50} aria-valuemax={50} aria-valuenow={Math.round(c)} style={{ display: 'block', flexShrink: 0 }}>
      <rect x="333" y="8" width="74" height="56" rx="8" fill="#1F3327" />
      {ticks.map((k) => <line key={k.x} x1={k.x} x2={k.x} y1={k.major ? 14 : 30} y2="56" stroke={k.major ? '#8A8883' : '#4A4A50'} stroke-width={k.major ? 2 : 1.5} />)}
      <line x1="370" x2="370" y1="0" y2="64" stroke="#9AD1AC" stroke-width={mobile ? 3 : 2} />
      {show && (mobile ? <ellipse cx={x} cy="36" rx="18" ry="24" fill={color} /> : <circle cx={x} cy="36" r="14" fill={color} />)}
      <text x="6" y={mobile ? 90 : 88} font-family="Geist Mono, monospace" font-size={mobile ? 26 : 13} fill="#A09E98">♭ {prev}</text>
      <text x="734" y={mobile ? 90 : 88} text-anchor="end" font-family="Geist Mono, monospace" font-size={mobile ? 26 : 13} fill="#A09E98">{next} ♯</text>
    </svg>
  );
}

/** Pitch trail: last 4 s at 10 Hz (41 points), y = 42 − c·0.8; silence leaves gaps. Desktop only. */
export function PitchTrail({ points }: { points: (number | null)[] }) {
  const segs: string[][] = [];
  let cur: string[] = [];
  const n = points.length;
  points.forEach((c, i) => {
    if (c === null) { if (cur.length) segs.push(cur); cur = []; return; }
    const v = Math.max(-50, Math.min(50, c));
    cur.push(`${((i / Math.max(1, n - 1)) * 740).toFixed(0)},${(42 - v * 0.8).toFixed(1)}`);
  });
  if (cur.length) segs.push(cur);
  return (
    <svg width="100%" height="84" viewBox="0 0 740 84" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block' }}>
      <line x1="0" x2="740" y1="42" y2="42" stroke="#3A3A40" stroke-dasharray="4 6" />
      {segs.map((s, i) => <polyline key={i} points={s.join(' ')} fill="none" stroke="#EDEBE6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />)}
    </svg>
  );
}
