import type { Chord } from '../data/chords';
import { STANDARD } from '../data/tunings';
import { midiToFreq } from './notes';
import { shadowInfo, type ShadowInfo } from './shadow';

export type StringState = 'ringing' | 'weak' | 'notHeard' | 'shadowed' | 'shadowedLikely' | 'skip' | 'shouldBeMuted';

export interface StringReport { string: number; state: StringState; level: number; db: number }

export interface ChordReport {
  heard: boolean;
  strings: StringReport[];
  /** ringing checkable / checkable, 0..1 */
  score: number;
  ok: number;
  checkable: number;
  wrongChord: boolean;
  clean: boolean;
}

export interface SpectrumFrame { mag: Float32Array; binHz: number }

const db = (x: number) => 20 * Math.log10(x + 1e-9);

/** Peak magnitude (dB) within ±cents of f. */
export function bandDb(s: SpectrumFrame, f: number, centsTol = 35): number {
  const lo = Math.floor((f * Math.pow(2, -centsTol / 1200)) / s.binHz);
  const hi = Math.ceil((f * Math.pow(2, centsTol / 1200)) / s.binHz);
  let m = 0;
  for (let b = Math.max(1, lo); b <= Math.min(s.mag.length - 1, hi); b++) m = Math.max(m, s.mag[b]);
  return db(m);
}

export function noiseFloorDb(s: SpectrumFrame, fLo = 70, fHi = 1500): number {
  const a = Math.max(1, Math.floor(fLo / s.binHz)), b = Math.min(s.mag.length - 1, Math.ceil(fHi / s.binHz));
  const vals: number[] = [];
  for (let i = a; i <= b; i++) vals.push(db(s.mag[i]));
  vals.sort((x, y) => x - y);
  return vals[Math.floor(vals.length * 0.5)] ?? -120;
}

export interface CheckOptions { open?: number[]; a4?: number; distortion?: boolean }

// Starting values from the technical spec §6.5 [E]; tune on recorded fixtures.
const RING_OVER_FLOOR = 12, WEAK_OVER_FLOOR = 6, RING_WITHIN_MAX = 25, HEARD_OVER_FLOOR = 15, LIKELY_OVER_PRED = 6;
const HARMONIC_DB_STEP = 20 * Math.log10(0.7);

export function checkChord(spec: SpectrumFrame, chord: Chord, opt: CheckOptions = {}, info: ShadowInfo = shadowInfo(chord, opt.open)): ChordReport {
  const open = opt.open ?? STANDARD, a4 = opt.a4 ?? 440;
  const fOf = (s: number) => midiToFreq(open[s] + Math.max(0, chord.fr[s]), a4);
  const floor = noiseFloorDb(spec);
  // Activation: fundamental, or the 2nd harmonic when a small mic loses the low fundamentals.
  const act = (f: number) => Math.max(bandDb(spec, f), f < 130 ? bandDb(spec, 2 * f) - 6 : -Infinity);
  const acts = new Map<number, number>();
  info.played.forEach((s) => acts.set(s, act(fOf(s))));
  const max = Math.max(...[...acts.values()], floor);
  const heard = max >= floor + HEARD_OVER_FLOOR;
  const strings: StringReport[] = [];
  const levelOf = (a: number) => Math.max(0, Math.min(1, (a - floor) / Math.max(1, max - floor)));
  for (let s = 0; s < 6; s++) {
    if (chord.fr[s] < 0) {
      let state: StringState = 'skip', a = -120;
      if (heard && info.silentCheckable.includes(s)) {
        a = bandDb(spec, midiToFreq(open[s], a4));
        if (a >= floor + RING_OVER_FLOOR && a >= max - 20) state = 'shouldBeMuted';
      }
      strings.push({ string: s, state, level: state === 'shouldBeMuted' ? levelOf(a) : 0, db: a });
      continue;
    }
    const a = acts.get(s)!;
    const sh = info.shadowed.find((x) => x.string === s);
    let state: StringState;
    if (!heard) state = sh ? 'shadowed' : 'notHeard';
    else if (sh) {
      const pred = (acts.get(sh.by) ?? -120) + HARMONIC_DB_STEP * (sh.harmonic - 1);
      state = a >= floor + RING_OVER_FLOOR && a > pred + LIKELY_OVER_PRED ? 'shadowedLikely' : 'shadowed';
    } else if (a >= floor + RING_OVER_FLOOR && a >= max - RING_WITHIN_MAX) state = 'ringing';
    else if (a >= floor + WEAK_OVER_FLOOR) state = 'weak';
    else state = 'notHeard';
    strings.push({ string: s, state, level: heard ? levelOf(a) : 0, db: a });
  }
  // Wrong chord: too much energy in pitch classes the chord doesn't contain.
  let wrongChord = false;
  if (heard) {
    const pcs = new Set(info.played.map((s) => (open[s] + chord.fr[s]) % 12));
    let inE = 0, outE = 0;
    for (let b = Math.ceil(70 / spec.binHz); b < Math.min(spec.mag.length, 1300 / spec.binHz); b++) {
      const f = b * spec.binHz, m = spec.mag[b] ** 2;
      const pc = ((Math.round(12 * Math.log2(f / a4) + 69) % 12) + 12) % 12;
      if (pcs.has(pc)) inE += m; else outE += m;
    }
    const limit = opt.distortion || chord.group === 'power' ? 0.4 : 0.25;
    wrongChord = outE / (inE + outE + 1e-12) > limit;
  }
  const ok = info.checkable.filter((s) => strings[s].state === 'ringing').length;
  const score = info.checkable.length ? ok / info.checkable.length : 0;
  const silentRinging = strings.some((x) => x.state === 'shouldBeMuted');
  return { heard, strings, score, ok, checkable: info.checkable.length, wrongChord, clean: heard && score >= 0.9 && !wrongChord && !silentRinging };
}

/** String-by-string check: energy that appeared after the pick at the string's pitch. */
export function checkSingleString(post: SpectrumFrame, pre: SpectrumFrame, chord: Chord, s: number, opt: CheckOptions = {}): 'ringing' | 'weak' | 'notHeard' | 'wrongFret' {
  const open = opt.open ?? STANDARD, a4 = opt.a4 ?? 440;
  const f = midiToFreq(open[s] + chord.fr[s], a4);
  const floor = noiseFloorDb(post);
  const gain = (fx: number) => bandDb(post, fx) - bandDb(pre, fx);
  const here = bandDb(post, f), up = bandDb(post, f * Math.pow(2, 1 / 12)), down = bandDb(post, f * Math.pow(2, -1 / 12));
  if (Math.max(up, down) > here + 6 && Math.max(up, down) >= floor + RING_OVER_FLOOR) return 'wrongFret';
  if (here >= floor + RING_OVER_FLOOR && gain(f) >= 6) return 'ringing';
  if (here >= floor + WEAK_OVER_FLOOR) return 'weak';
  return 'notHeard';
}
