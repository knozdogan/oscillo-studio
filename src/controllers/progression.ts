import type { Beat } from '../audio/metronome';
import type { ChordReport } from '../dsp/chordCheck';
import { judgeBar, windows } from '../dsp/timing';

/** Progression drill (spec §8.5): beat 1 of every bar is the change; latency K is subtracted from onsets. */
export type BarResult = 'clean' | 'late' | 'early' | 'missed' | 'wrong';
export type TipKey = 'tipOn' | 'tipLate' | 'tipEarly' | 'tipMissed' | 'tipWrong';

export interface Bar {
  index: number;
  chord: string;
  beat1: number;
  bpm: number;
  /** Latency-compensated first onset in the window, seconds. */
  onset: number | null;
  /** Raw onset time (for the chord window). */
  onsetRaw: number | null;
  clean: boolean;
  result: BarResult | null;
  offsetMs: number | null;
}

const RESULT_TIP: Record<Exclude<BarResult, 'clean'>, TipKey> = { late: 'tipLate', early: 'tipEarly', missed: 'tipMissed', wrong: 'tipWrong' };

export class ProgressionDrill {
  bars: Bar[] = [];
  private k: number;

  constructor(readonly chords: string[], latencyMs: number) { this.k = latencyMs / 1000; }

  setLatency(ms: number) { this.k = ms / 1000; }

  /** Feed every metronome beat (count-in beats are ignored). */
  onBeat(b: Beat) {
    if (b.countIn || b.beatInBar !== 0) return;
    const index = this.bars.length;
    this.bars.push({ index, chord: this.chords[index % this.chords.length], beat1: b.time, bpm: b.bpm, onset: null, onsetRaw: null, clean: false, result: null, offsetMs: null });
  }

  onOnset(tRaw: number) {
    const t = tRaw - this.k;
    for (const bar of this.bars) {
      if (bar.result || bar.onset !== null) continue;
      const lim = windows(bar.bpm).limit / 1000;
      if (t >= bar.beat1 - lim && t <= bar.beat1 + lim) { bar.onset = t; bar.onsetRaw = tRaw; return; }
    }
  }

  onReports(t: number, reports: Record<string, ChordReport>) {
    for (const bar of this.bars) {
      if (bar.result || bar.onsetRaw === null) continue;
      const dt = t - bar.onsetRaw;
      if (dt >= 0.08 && dt <= 0.6 && reports[bar.chord]?.clean) bar.clean = true;
    }
  }

  /** Finalises bars whose onset and chord windows have closed. Returns newly judged bars. */
  tick(now: number): Bar[] {
    const out: Bar[] = [];
    for (const bar of this.bars) {
      if (bar.result) continue;
      const lim = windows(bar.bpm).limit / 1000;
      if (now < bar.beat1 + lim + this.k + 0.62) continue;
      const j = judgeBar(bar.onset === null ? [] : [bar.onset * 1000], bar.beat1 * 1000, bar.bpm);
      bar.offsetMs = j.offset === null ? null : Math.round(j.offset);
      bar.result = j.result === 'missed' ? 'missed' : !bar.clean ? 'wrong' : j.result === 'onBeat' ? 'clean' : j.result;
      out.push(bar);
    }
    return out;
  }

  /** Discards bars that never got judged (pause / stop before their windows closed). */
  dropPending() { this.bars = this.bars.filter((b) => b.result !== null); }

  /** Bar index playing at context time `t`, or -1 before the first bar. */
  barAt(t: number): number {
    for (let i = this.bars.length - 1; i >= 0; i--) if (this.bars[i].beat1 <= t + 1e-6) return i;
    return -1;
  }

  stats() {
    const judged = this.bars.filter((b) => b.result);
    const clean = judged.filter((b) => b.result === 'clean').length;
    const offs = judged.map((b) => b.offsetMs).filter((o): o is number => o !== null);
    const onBeat = judged.filter((b) => b.offsetMs !== null && Math.abs(b.offsetMs) <= windows(b.bpm).onTime).length;
    const sorted = [...offs].sort((a, b) => a - b);
    const median = sorted.length ? sorted[sorted.length >> 1] : 0;
    let timing: 'onBeat' | 'late' | 'early' = 'onBeat';
    if (offs.length && onBeat / judged.length < 0.75) timing = median < 0 ? 'early' : 'late';
    const lastBad = [...judged].reverse().find((b) => b.result !== 'clean');
    const tip: { key: TipKey; chord: string } = lastBad && lastBad.result !== 'clean' ? { key: RESULT_TIP[lastBad.result!], chord: lastBad.chord } : { key: 'tipOn', chord: '' };
    return { clean, judged: judged.length, medianOffsetMs: median, timing, tip };
  }
}
