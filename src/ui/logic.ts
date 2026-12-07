import type { Beat } from '../audio/metronome';
import type { Chord } from '../data/chords';
import { NOTE_NAMES } from '../dsp/notes';
import type { Key } from '../i18n';

/** Small pure helpers used by the screens (unit-tested in tests/ui_logic.test.ts). */

/** Peak level → 0–100 meter (−60 dBFS … 0 dBFS); the top 12 % is the clip zone. */
export const levelPct = (peak: number) => Math.max(0, Math.min(100, Math.round(((20 * Math.log10(peak + 1e-9) + 60) / 60) * 100)));

const FLATS: Record<string, string> = { 'C#': 'D♭', 'D#': 'E♭', 'F#': 'G♭', 'G#': 'A♭', 'A#': 'B♭' };
/** Note name for a MIDI number; the ½-step-down tuning reads in flats like the Settings board. */
export function noteOf(midi: number, flats: boolean) {
  const n = NOTE_NAMES[((midi % 12) + 12) % 12];
  return { name: flats ? FLATS[n] ?? n : n, octave: Math.floor(midi / 12) - 1 };
}

/** Pitch classes of the played notes, low to high, without repeats. */
export function chordNotes(c: Chord, open: number[]): string {
  const out: string[] = [];
  c.fr.forEach((f, s) => { if (f >= 0) { const n = NOTE_NAMES[(open[s] + f) % 12]; if (!out.includes(n)) out.push(n); } });
  return out.join(' · ');
}

/** The beat the listener hears at `heard` (last scheduled beat at or before it). */
export function beatAt(beats: Beat[], heard: number): Beat | null {
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i].time <= heard) return beats[i];
  return null;
}

/** Count-in number 4-3-2-1 for the heard beat. */
export const countInNumber = (b: Beat | null) => (b && b.countIn ? 4 - b.beatInBar : 4);

/**
 * Re-entry guard for async starts (a double tap or Space while the mic prompt is open): a call made
 * while one is in flight is ignored, so a screen never builds a second metronome it cannot stop.
 */
export class StartGuard {
  private busy = false;
  get pending() { return this.busy; }
  /** Runs `fn` unless a run is in flight; resolves false when the call was ignored. */
  async run(fn: () => Promise<void>): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    try { await fn(); return true; } finally { this.busy = false; }
  }
}

/** m:ss, rounding up so the clock reads 1:00 at the start and 0:00 only at the end. */
export const clock = (s: number) => {
  const v = Math.ceil(s);
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

/** Changes drill result: `prev` is the best before this run (undefined on the first run of a pair). */
export type Summary = { count: number; prev: number | undefined; newBest: boolean };

/**
 * Summary card copy. "New best" only when the run beat the saved best; a first run of 0 is saved as
 * the best but reads "Time's up · Best stays at 0".
 */
export function summaryCopy(s: Summary): { title: Key; body: Key; vars?: Record<string, number> } {
  if (s.newBest) return s.prev === undefined ? { title: 'newBest', body: 'firstBest' } : { title: 'newBest', body: 'newBestBody', vars: { n: s.count - s.prev } };
  return { title: 'timeUp', body: 'noBest', vars: { n: s.prev ?? s.count } };
}
