/** Timing windows and judging (technical spec §8.4–8.5). All times in ms. */
export type BarResult = 'onBeat' | 'early' | 'late' | 'missed';

export function windows(bpm: number) {
  const beat = 60000 / bpm;
  return { beat, onTime: Math.min(90, 0.18 * beat), limit: Math.min(220, 0.4 * beat) };
}

/** Judge the first onset near a bar's beat 1. `onsets` are already latency-compensated. */
export function judgeBar(onsets: number[], beat1: number, bpm: number): { result: BarResult; offset: number | null } {
  const w = windows(bpm);
  const cands = onsets.filter((t) => t >= beat1 - w.limit && t <= beat1 + w.limit).sort((a, b) => a - b);
  if (!cands.length) return { result: 'missed', offset: null };
  const off = cands[0] - beat1;
  if (Math.abs(off) <= w.onTime) return { result: 'onBeat', offset: off };
  return { result: off < 0 ? 'early' : 'late', offset: off };
}

/** Latency calibration: median offset of strums against clicks, outliers (> 250 ms off the median) rejected. */
export function calibrate(clicks: number[], onsets: number[]): { offset: number; used: number } | null {
  const offs: number[] = [];
  for (const c of clicks) {
    let best: number | null = null;
    for (const o of onsets) if (Math.abs(o - c) < 400 && (best === null || Math.abs(o - c) < Math.abs(best))) best = o - c;
    if (best !== null) offs.push(best);
  }
  if (offs.length < 6) return null;
  const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  const m = med(offs);
  const kept = offs.filter((o) => Math.abs(o - m) <= 250);
  return { offset: Math.round(med(kept)), used: kept.length };
}
