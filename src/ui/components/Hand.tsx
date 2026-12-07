import { t } from '../../i18n';

/** Left fretting hand, palm towards the viewer, thumb on the left (design board Chords). */
export function HandSvg({ w, h, id }: { w: number; h: number; id: string }) {
  return (
    <svg width={w} height={h} viewBox="0 0 100 150" role="img" aria-label={t('handAria')} style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#4A4A52" />
          <stop offset="1" stop-color="#303036" />
        </linearGradient>
      </defs>
      <path d="M38 148 C36 132 30 120 22 110 C14 100 6 86 5 76 C4 68 10 64 15 66 C20 68 24 76 28 84 C31 89 34 88 35 82 L35.5 30 C35.5 22 48.5 22 48.5 30 L49 64 C49.5 67 50 67 50.2 64 L50.5 21 C50.5 12 65 12 65 21 L65 63 C65.3 66 66 66 66.3 63 L66.5 28 C66.5 20 80 20 80 28 L80 69 C80.3 72 81 72 81.3 69 L81.5 49 C81.5 41 93.5 41 93.5 49 L94 80 C95 96 92 116 86 128 C83 136 81 142 80 148 Z" fill={`url(#${id})`} stroke="#A09E98" stroke-width="1.5" stroke-linejoin="round" />
      <g fill="none" stroke="#24242A" stroke-width="1.2" stroke-linecap="round">
        <path d="M37 44 L47 44 M37 56 L47 56" />
        <path d="M52 36 L63 36 M52 50 L63 50" />
        <path d="M68 42 L78 42 M68 55 L78 55" />
        <path d="M83 60 L92 60 M83 70 L92 70" />
        <path d="M92 92 C80 88 66 88 54 83" />
        <path d="M34 93 C50 96 66 100 82 104" />
        <path d="M36 87 C40 104 44 122 49 140" />
        <path d="M13 80 C17 83 21 88 23 94" />
      </g>
      <circle cx="42" cy="30" r="5.5" fill="#7DB3E8" />
      <circle cx="57.75" cy="21" r="6" fill="#E3C25B" />
      <circle cx="73.25" cy="28" r="5.8" fill="#D98BB5" />
      <circle cx="87.5" cy="49" r="5.2" fill="#8F74D6" />
    </svg>
  );
}

export function FingerLegend({ dot = 14, gap = '7px' }: { dot?: number; gap?: string }) {
  const item = (c: string, label: string) => (
    <span style={{ display: 'flex', alignItems: 'center', gap }}><span aria-hidden="true" style={{ width: dot + 'px', height: dot + 'px', borderRadius: '99px', background: c }} />{label}</span>
  );
  return (
    <>
      {item('var(--finger-1)', t('index'))}
      {item('var(--finger-2)', t('middle'))}
      {item('var(--finger-3)', t('ring'))}
      {item('var(--finger-4)', t('pinky'))}
    </>
  );
}
