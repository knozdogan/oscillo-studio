import type { Chord } from '../data/chords';
import { STANDARD } from '../data/tunings';
import { midiToFreq } from './notes';

/**
 * A played string is "shadowed" when its fundamental lies within ~1% of the 2nd, 3rd or 4th
 * harmonic of a lower played string: one mic cannot tell whether it rang in a strum (spec §6.3).
 */
export interface ShadowInfo {
  played: number[];
  checkable: number[];
  shadowed: { string: number; by: number; harmonic: number }[];
  /** Muted (×) strings whose open note would be detectable if it rang. */
  silentCheckable: number[];
}

const TOL = 0.01;

function hiddenBy(f: number, lowers: { s: number; f: number }[]): { by: number; harmonic: number } | null {
  for (const low of lowers) {
    for (const h of [2, 3, 4]) {
      if (Math.abs(f / (low.f * h) - 1) <= TOL) return { by: low.s, harmonic: h };
    }
  }
  return null;
}

export function shadowInfo(chord: Chord, open: number[] = STANDARD): ShadowInfo {
  const played = chord.fr.map((f, s) => (f >= 0 ? s : -1)).filter((s) => s >= 0);
  const freq = (s: number) => midiToFreq(open[s] + chord.fr[s]);
  const notes = played.map((s) => ({ s, f: freq(s) }));
  const shadowed: ShadowInfo['shadowed'] = [];
  for (const n of notes) {
    const lowers = notes.filter((o) => o.f < n.f * (1 - TOL));
    const hit = hiddenBy(n.f, lowers);
    if (hit) shadowed.push({ string: n.s, ...hit });
  }
  const checkable = played.filter((s) => !shadowed.some((x) => x.string === s));
  const silentCheckable = chord.fr
    .map((f, s) => (f < 0 ? s : -1))
    .filter((s) => s >= 0)
    .filter((s) => {
      const f = midiToFreq(open[s]);
      if (notes.some((n) => Math.abs(n.f / f - 1) <= TOL)) return false;
      return !hiddenBy(f, notes.filter((n) => n.f < f * (1 - TOL)));
    });
  return { played, checkable, shadowed, silentCheckable };
}
