import type { ChordReport } from '../dsp/chordCheck';

/**
 * One-minute changes (spec §8.6). Driven by the audio clock: `now` and event times are AudioContext
 * seconds, so pausing (ctx.suspend) freezes the timer. The metronome is only a pacing aid.
 */
export type ChangesPhase = 'idle' | 'countIn' | 'running' | 'paused' | 'done';

export const DRILL_S = 60;
export const MIN_GAP_S = 0.15;
export const WIN_FROM = 0.08, WIN_TO = 0.6;
export const MIN_SCORE = 0.8;
export const MIN_FRAMES = 3;
/** Score held ≥ 250 ms: first to last qualifying frame plus one ≈43 ms frame. */
export const HOLD_S = 0.2;

const qualifies = (r: ChordReport | undefined) => !!r && r.heard && r.score >= MIN_SCORE && !r.wrongChord && !r.strings.some((s) => s.state === 'shouldBeMuted');

export class ChangesDrill {
  phase: ChangesPhase = 'idle';
  count = 0;
  /** Last confirmed chord (the anchor does not count). */
  last: string | null = null;
  private acc = 0;
  private runFrom = 0;
  private countInEnd = 0;
  private lastCountT = -Infinity;
  private win: { t: number; frames: Map<string, number[]> } | null = null;

  constructor(readonly pair: [string, string], readonly duration = DRILL_S) {}

  get now(): string { return this.last ?? this.pair[0]; }
  get next(): string { return this.now === this.pair[0] ? this.pair[1] : this.pair[0]; }

  /** Start (or start again after the end) with a count-in that ends at `countInEnd`. */
  start(countInEnd: number) {
    if (this.phase === 'idle' || this.phase === 'done') {
      this.count = 0; this.last = null; this.acc = 0; this.lastCountT = -Infinity;
    }
    this.phase = 'countIn';
    this.countInEnd = countInEnd;
    this.win = null;
  }

  pause(now: number) {
    if (this.phase === 'running') this.acc += Math.max(0, now - this.runFrom);
    if (this.phase === 'running' || this.phase === 'countIn') this.phase = 'paused';
    this.win = null;
  }

  elapsed(now: number): number {
    const e = this.phase === 'running' ? this.acc + Math.max(0, now - this.runFrom) : this.acc;
    return Math.min(this.duration, e);
  }

  remaining(now: number) { return Math.max(0, this.duration - this.elapsed(now)); }

  /** Advances phases. Returns 'done' on the tick that ends the drill. */
  tick(now: number): 'done' | null {
    if (this.phase === 'countIn' && now >= this.countInEnd) { this.phase = 'running'; this.runFrom = this.countInEnd; }
    if (this.phase === 'running' && this.acc + (now - this.runFrom) >= this.duration) {
      this.acc = this.duration; this.phase = 'done'; this.win = null;
      return 'done';
    }
    return null;
  }

  onOnset(t: number) {
    if (this.phase !== 'running' || t < this.runFrom) return;
    if (t - this.lastCountT < MIN_GAP_S) return;
    this.win = { t, frames: new Map() };
  }

  /** Feed per-frame chord reports for both chords of the pair. Returns true when a change was counted. */
  onReports(t: number, reports: Record<string, ChordReport>): boolean {
    const w = this.win;
    if (!w || this.phase !== 'running') return false;
    const dt = t - w.t;
    if (dt > WIN_TO) { this.win = null; return false; }
    if (dt < WIN_FROM) return false;
    for (const id of this.pair) {
      if (id === this.last || !qualifies(reports[id])) continue;
      const f = w.frames.get(id) ?? [];
      f.push(t);
      w.frames.set(id, f);
      if (f.length >= MIN_FRAMES && f[f.length - 1] - f[0] >= HOLD_S) {
        this.win = null;
        if (this.last === null) { this.last = id; return false; }
        this.last = id; this.count++; this.lastCountT = w.t;
        return true;
      }
    }
    return false;
  }

  /** "ahead of pace" while count ≥ best·(elapsed/60) (spec §8.6, an interpretation). */
  ahead(best: number, now: number): boolean { return this.count >= best * (this.elapsed(now) / this.duration); }
}
