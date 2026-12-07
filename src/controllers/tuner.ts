import type { TunerReading } from '../dsp/tuner';

/** Pure tuner screen logic (spec §5.4, design board Tuner). */
export type TunerStatus = 'none' | 'inTune' | 'sharp' | 'flat';

export const IN_TUNE_CENTS = 5;
/** In tune held this long marks a string "✓ tuned" (spec §5.2 "String done"). */
export const DONE_MS = 1000;

export function tunerStatus(r: TunerReading | null): TunerStatus {
  if (!r || r.string < 0 || (!r.live && !r.holding)) return 'none';
  if (r.inTune || Math.abs(r.cents) <= IN_TUNE_CENTS) return 'inTune';
  return r.cents > 0 ? 'sharp' : 'flat';
}

/** The roll arrow points up when the pitch must rise, inverted by the Flip control. */
export const arrowUp = (cents: number, flip: boolean) => (cents < 0) !== flip;

export type InstrKey = { verb: 'doneVerb' | 'loosen' | 'tighten' | 'playString'; line: ('doneLine' | 'rollUp' | 'rollDown' | 'toRaise' | 'toLower')[] };

/** Which dictionary entries build the instruction bar ("{verb}. {line}"). */
export function instruction(status: TunerStatus, cents: number, flip: boolean): InstrKey {
  switch (status) {
    case 'inTune': return { verb: 'doneVerb', line: ['doneLine'] };
    case 'sharp': return { verb: 'loosen', line: [arrowUp(cents, flip) ? 'rollUp' : 'rollDown', 'toLower'] };
    case 'flat': return { verb: 'tighten', line: [arrowUp(cents, flip) ? 'rollUp' : 'rollDown', 'toRaise'] };
    default: return { verb: 'playString', line: [] };
  }
}

/** Tracks which strings were held in tune for DONE_MS. */
export class TunerProgress {
  done = new Set<number>();
  private since = new Map<number, number>();
  constructor(initial: Iterable<number> = []) { for (const s of initial) this.done.add(s); }

  /** Returns true when a string just became done. */
  update(r: TunerReading | null, tMs: number): boolean {
    if (!r || r.string < 0) return false;
    if (r.live && r.inTune) {
      const s0 = this.since.get(r.string) ?? tMs;
      this.since.set(r.string, s0);
      if (tMs - s0 >= DONE_MS && !this.done.has(r.string)) { this.done.add(r.string); return true; }
    } else if (!r.holding) this.since.delete(r.string);
    return false;
  }

  reset() { this.done.clear(); this.since.clear(); }
}

/** Throttled screen-reader announcements: only on change, at most once per `minMs` (spec §14). */
export class Announcer {
  private last = '';
  private at = -Infinity;
  private pending: string | null = null;
  constructor(private minMs = 1200) {}
  next(text: string, tMs: number): string | null {
    if (text === this.last) { this.pending = null; return null; }
    if (tMs - this.at < this.minMs) { this.pending = text; return null; }
    this.last = text; this.at = tMs; this.pending = null;
    return text;
  }
  /** Flush a change that arrived inside the throttle window. */
  flush(tMs: number): string | null {
    if (this.pending === null || tMs - this.at < this.minMs) return null;
    const p = this.pending; this.pending = null;
    return this.next(p, tMs);
  }
}
