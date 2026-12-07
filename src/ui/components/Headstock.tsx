import { t } from '../../i18n';
import { arrowUp, type TunerStatus } from '../../controllers/tuner';

/**
 * Realistic 6-in-line headstock with pegs on the left (design board Tuner; geometry from spec §1.2).
 * i = 0 is string 6 (low E, nearest the nut); i = 5 is string 1 at the top.
 */
const S = [
  { nx: 214.5, w: 3.8, wound: true }, { nx: 232.7, w: 3.4, wound: true }, { nx: 250.9, w: 3, wound: true },
  { nx: 269.1, w: 2.6, wound: true }, { nx: 287.3, w: 2, wound: false }, { nx: 305.5, w: 1.7, wound: false }
];

export function Headstock({ id, labels, selected, status, cents, flip, done, width, height, viewBox }: {
  id: string; labels: string[]; selected: number; status: TunerStatus; cents: number; flip: boolean; done: Set<number>;
  width: number; height: number; viewBox: string;
}) {
  const ok = status === 'inTune';
  const statusColor = status === 'none' ? '#EDEBE6' : ok ? '#9AD1AC' : '#E39A4F';
  const u = (x: string) => `url(#${id}-${x})`;
  const pegs = S.map((s, i) => {
    const on = i === selected, isDone = done.has(i) || (on && ok);
    const y = 443 - i * 62, px = 190 - i * 1.6;
    const up = arrowUp(cents, flip);
    const arrow = up ? `M 82 ${y + 24} A 16 24 0 0 1 82 ${y - 24}` : `M 82 ${y - 24} A 16 24 0 0 0 82 ${y + 24}`;
    const head = up ? `M 94 ${y - 24} L 80 ${y - 32} L 80 ${y - 16} Z` : `M 94 ${y + 24} L 80 ${y + 16} L 80 ${y + 32} Z`;
    const strPts = `${s.nx},708 ${s.nx},556 ${(px + 6).toFixed(1)},${y}`;
    const btn = `M 124 ${y - 9} C 118 ${y - 17} 104 ${y - 19} 90 ${y - 18} C 80 ${y - 17} 76 ${y - 10} 76 ${y} C 76 ${y + 10} 80 ${y + 17} 90 ${y + 18} C 104 ${y + 19} 118 ${y + 17} 124 ${y + 9} Z`;
    return {
      i, y, px, strPts, btn, label: labels[i],
      strColor: on ? '#FFFFFF' : s.wound ? '#5A554D' : '#6E6B66', strW: on ? s.w + 1 : s.w, hiW: s.w * 0.35,
      keyFill: on ? (ok ? '#9AD1AC' : '#EDEBE6') : isDone ? '#9AD1AC' : u('chrome'),
      keyStroke: on ? statusColor : '#6E6B66', keyStrokeW: on ? 3 : 0.8,
      showArrow: on && (status === 'flat' || status === 'sharp'), arrow, head
    };
  });
  return (
    <svg width={width} height={height} viewBox={viewBox} role="img" aria-label={t('headstockAria')} style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <linearGradient id={`${id}-maple`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#B9844C" /><stop offset="0.18" stop-color="#D9AA70" /><stop offset="0.6" stop-color="#E2B67E" /><stop offset="1" stop-color="#BE8A52" />
        </linearGradient>
        <linearGradient id={`${id}-board`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#2A1C14" /><stop offset="0.5" stop-color="#3D2A1E" /><stop offset="1" stop-color="#2A1C14" />
        </linearGradient>
        <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FAFAF8" /><stop offset="0.45" stop-color="#C9C7C2" /><stop offset="0.55" stop-color="#9C9993" /><stop offset="1" stop-color="#D8D6D1" />
        </linearGradient>
        <radialGradient id={`${id}-washer`} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stop-color="#F4F3F0" /><stop offset="1" stop-color="#8E8B85" />
        </radialGradient>
        <filter id={`${id}-shadow`} x="-20%" y="-10%" width="140%" height="130%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000000" flood-opacity="0.5" /></filter>
      </defs>
      <g filter={u('shadow')}>
        <path d="M204 560 L204 540 L152 478 L144 96 L176 34 L316 500 L316 560 Z" stroke-linejoin="miter" fill={u('maple')} stroke="#7A5530" stroke-width="1.2" />
        <rect x="204" y="560" width="112" height="160" fill={u('board')} />
      </g>
      <path d="M157 478 L149 98 L176 46" fill="none" stroke="#F3D4A6" stroke-width="1.2" opacity="0.6" />
      <rect x="204" y="652" width="112" height="5" fill="#D6D3CC" />
      <rect x="204" y="657" width="112" height="1.5" fill="#6F6B64" />
      {pegs.map((p) => (
        <g key={'s' + p.i}>
          <polyline points={p.strPts} fill="none" stroke={p.strColor} stroke-width={p.strW} stroke-linejoin="round" stroke-linecap="round" />
          <polyline points={p.strPts} fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width={p.hiW.toFixed(2)} stroke-linejoin="round" stroke-linecap="round" transform="translate(-0.4 0)" />
        </g>
      ))}
      <rect x="200" y="554" width="120" height="11" rx="2" fill="#F1EADA" stroke="#9C8B6A" stroke-width="0.8" />
      {pegs.map((p) => (
        <g key={'p' + p.i}>
          <rect x="124" y={p.y - 3.5} width={(p.px - 124).toFixed(1)} height="7" fill={u('chrome')} stroke="#6E6B66" stroke-width="0.6" />
          <path d={p.btn} fill={p.keyFill} stroke={p.keyStroke} stroke-width={p.keyStrokeW} />
          <text x="101" y={p.y + 5} text-anchor="middle" font-family="Geist, system-ui, sans-serif" font-size="15" font-weight="700" fill="#121212">{p.label}</text>
          <circle cx={p.px.toFixed(1)} cy={p.y} r="15" fill={u('washer')} stroke="#6E6B66" stroke-width="0.8" />
          <circle cx={p.px.toFixed(1)} cy={p.y} r="10" fill="none" stroke="#7E7B75" stroke-width="1" />
          <circle cx={p.px.toFixed(1)} cy={p.y} r="7" fill={u('chrome')} stroke="#5B5853" stroke-width="0.8" />
          <line x1={(p.px - 4).toFixed(1)} y1={p.y} x2={(p.px + 4).toFixed(1)} y2={p.y} stroke="#3A3835" stroke-width="1.6" stroke-linecap="round" />
          {p.showArrow && (
            <>
              <path d={p.arrow} fill="none" stroke="#E39A4F" stroke-width="3.5" stroke-linecap="round" />
              <path d={p.head} fill="#E39A4F" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
