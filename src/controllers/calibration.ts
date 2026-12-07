import type { Beat } from '../audio/metronome';
import { calibrate } from '../dsp/timing';

/** Strum-along latency calibration (spec §8.3): 4 count-in clicks + 12 clicks at 80 BPM. */
export const CAL_BPM = 80, CAL_CLICKS = 12, CAL_MAX_MS = 300;

export class CalibrationRun {
  clicks: number[] = [];
  onsets: number[] = [];

  onBeat(b: Beat) { if (!b.countIn && this.clicks.length < CAL_CLICKS) this.clicks.push(b.time); }
  onOnset(t: number) { this.onsets.push(t); }

  /** Clicks heard so far. */
  progress(now: number) { return this.clicks.filter((c) => c <= now).length; }
  finished(now: number) { return this.clicks.length >= CAL_CLICKS && now > this.clicks[CAL_CLICKS - 1] + 0.45; }

  /** Offset in ms (clamped to ±300), or null if too few strums were heard. */
  result(): number | null {
    const r = calibrate(this.clicks.map((c) => c * 1000), this.onsets.map((o) => o * 1000));
    if (!r) return null;
    return Math.max(-CAL_MAX_MS, Math.min(CAL_MAX_MS, r.offset));
  }
}
