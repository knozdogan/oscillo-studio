/**
 * Lookahead metronome ("A Tale of Two Clocks", spec §8.1): a 25 ms timer books every click in the next
 * 100 ms (130 ms on phones) at exact AudioContext times. Beat times are on the audio clock and are the
 * single time base for visuals, drill timers and judging.
 */
export const LOOKAHEAD_MS = 25;
export const SCHEDULE_AHEAD_S = 0.1;
export const SCHEDULE_AHEAD_MOBILE_S = 0.13;
export const BPM_MIN = 40, BPM_MAX = 160, BPM_STEP = 5, BPM_DEFAULT = 70;

export const clampBpm = (b: number) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(b)));

export interface Beat {
  /** 0-based beat count since start (count-in included). */
  index: number;
  beatInBar: number;
  /** Bar number after the count-in (0-based), or -1 during the count-in. */
  bar: number;
  /** Seconds on the AudioContext clock. */
  time: number;
  bpm: number;
  countIn: boolean;
}

/** Pure beat grid with tempo changes on the bar line. */
export class BeatScheduler {
  private next = 0;
  private index = 0;
  private bpm: number;
  private pending: number | null = null;
  private running = false;
  readonly beatsPerBar: number;
  private countInBeats: number;
  private maxBeats = Infinity;
  private t0 = 0;
  private t1 = 0;

  constructor(opts: { bpm: number; beatsPerBar?: number; countInBars?: number }) {
    this.bpm = clampBpm(opts.bpm);
    this.beatsPerBar = opts.beatsPerBar ?? 4;
    this.countInBeats = (opts.countInBars ?? 1) * this.beatsPerBar;
  }

  get isRunning() { return this.running; }
  get tempo() { return this.pending ?? this.bpm; }
  /** Time of the first beat (set by start(), before any beat is scheduled). */
  get startTime() { return this.t0; }
  /** Time of the first beat after the count-in (the count-in plays at the start tempo). */
  get countInEnd() { return this.t1; }

  /** Starts the grid at `t0`. `maxBeats` (count-in included) stops it after that many beats. */
  start(t0: number, countInBars = 1, maxBeats = Infinity) {
    this.next = t0; this.t0 = t0; this.index = 0; this.running = true; this.maxBeats = maxBeats;
    this.countInBeats = countInBars * this.beatsPerBar;
    if (this.pending) { this.bpm = this.pending; this.pending = null; }
    this.t1 = t0 + (this.countInBeats * 60) / this.bpm;
  }

  stop() { this.running = false; }

  /** Tempo changes apply at the next bar line; before start they apply at once. */
  setBpm(bpm: number) {
    const b = clampBpm(bpm);
    if (!this.running) { this.bpm = b; this.pending = null; } else this.pending = b === this.bpm ? null : b;
  }

  /** All beats with time < until that have not been returned yet. */
  advance(until: number): Beat[] {
    const out: Beat[] = [];
    while (this.running && this.next < until) {
      if (this.index >= this.maxBeats) { this.running = false; break; }
      const i = this.index, countIn = i < this.countInBeats;
      const beatInBar = (countIn ? i : i - this.countInBeats) % this.beatsPerBar;
      out.push({ index: i, beatInBar, bar: countIn ? -1 : Math.floor((i - this.countInBeats) / this.beatsPerBar), time: this.next, bpm: this.bpm, countIn });
      this.next += 60 / this.bpm;
      this.index++;
      const nextInBar = (this.index < this.countInBeats ? this.index : this.index - this.countInBeats) % this.beatsPerBar;
      if (nextInBar === 0 && this.pending) { this.bpm = this.pending; this.pending = null; }
    }
    return out;
  }
}

export interface MetronomeOptions { bpm: number; click: boolean; volume?: number; mobile?: boolean }

/** Web Audio metronome on top of BeatScheduler. */
export class Metronome {
  readonly grid: BeatScheduler;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(b: Beat) => void>();
  private nodes = new Set<AudioScheduledSourceNode>();
  click: boolean;
  volume: number;
  private ahead: number;

  constructor(private ctx: AudioContext, opt: MetronomeOptions) {
    this.grid = new BeatScheduler({ bpm: opt.bpm });
    this.click = opt.click;
    this.volume = opt.volume ?? 1;
    this.ahead = opt.mobile ? SCHEDULE_AHEAD_MOBILE_S : SCHEDULE_AHEAD_S;
  }

  onBeat(fn: (b: Beat) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  get running() { return this.grid.isRunning; }

  /** Starts with a one-bar count-in; the first click is `delay` seconds from now. */
  start(countInBars = 1, delay = 0.12, maxBeats = Infinity) {
    this.stop();
    this.grid.start(this.ctx.currentTime + delay, countInBars, maxBeats);
    this.timer = setInterval(() => this.tick(), LOOKAHEAD_MS);
    this.tick();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.grid.stop();
    for (const n of this.nodes) { try { n.stop(); } catch { /* already stopped */ } }
    this.nodes.clear();
  }

  setBpm(bpm: number) { this.grid.setBpm(bpm); }

  private tick() {
    for (const b of this.grid.advance(this.ctx.currentTime + this.ahead)) {
      if (this.timer === null) break; // stopped by a listener
      if (this.click) this.scheduleClick(b.beatInBar === 0, b.time);
      for (const fn of this.listeners) fn(b);
    }
    if (!this.grid.isRunning && this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  private scheduleClick(accent: boolean, t: number) {
    const ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1800 : 1000;
    const peak = (accent ? 0.5 : 0.25) * this.volume;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
    this.nodes.add(osc);
    osc.onended = () => { this.nodes.delete(osc); osc.disconnect(); g.disconnect(); };
  }
}

/** The context time the listener hears now (spec §8.2): output timestamp, falling back to latency hints. */
export function heardTime(ctx: AudioContext): number {
  const ts = ctx.getOutputTimestamp?.();
  if (ts && ts.contextTime && ts.performanceTime) return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
  return ctx.currentTime - ((ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0) - (ctx.baseLatency ?? 0);
}
