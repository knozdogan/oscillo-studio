import type { SbsResult } from '../audio/protocol';

/** String-by-string check (spec §6.7): one string at a time, lowest first, 6 s timeout per string. */
export const SBS_TIMEOUT_S = 6;

export class SbsRun {
  readonly results = new Map<number, SbsResult>();
  private i = 0;
  private stepStart: number;

  constructor(readonly order: number[], now: number) { this.stepStart = now; }

  get current(): number { return this.i < this.order.length ? this.order[this.i] : -1; }
  get step() { return Math.min(this.i + 1, this.order.length); }
  get done() { return this.i >= this.order.length; }

  /** Returns the next string to arm, or -1 when finished. */
  onResult(string: number, result: SbsResult, now: number): number {
    if (string !== this.current) return this.current;
    this.results.set(string, result);
    this.i++; this.stepStart = now;
    return this.current;
  }

  /** Times out the current string. Returns true if the string changed. */
  tick(now: number): boolean {
    if (this.done || now - this.stepStart < SBS_TIMEOUT_S) return false;
    this.onResult(this.current, 'notHeard', now);
    return true;
  }

  summary(): { ok: number; n: number; firstBad: { string: number; result: SbsResult } | null } {
    let ok = 0, firstBad: { string: number; result: SbsResult } | null = null;
    for (const s of this.order) {
      const r = this.results.get(s);
      if (r === 'ringing') ok++;
      else if (r && !firstBad) firstBad = { string: s, result: r };
    }
    return { ok, n: this.order.length, firstBad };
  }
}
