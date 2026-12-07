import { cents, midiToFreq } from './notes';

/** One raw pitch estimate from the detector. */
export interface PitchFrame { hz: number; clarity: number; rms: number; t: number }

export interface TunerReading {
  /** Index into the tuning (0 = string 6). -1 until a string has been heard. */
  string: number;
  /** Smoothed deviation from the target string, cents. */
  cents: number;
  hz: number;
  inTune: boolean;
  /** True while showing a held value in silence. */
  holding: boolean;
  /** True when a fresh, confident reading arrived in this frame. */
  live: boolean;
}

export interface TunerOptions {
  open: number[];
  a4: number;
  /** Manual string lock, or -1 for automatic. */
  locked: number;
}

// Starting values from the technical spec §5 (engineering values, to be tuned on recordings).
const ACCEPT = 0.9, KEEP = 0.8, MEDIAN = 5, ALPHA = 0.35, SWITCH_FRAMES = 3, SWITCH_MARGIN = 40;
const IN_ENTER = 5, IN_LEAVE = 7, IN_HOLD_MS = 300, HOLD_MS = 1500, ATTACK_MS = 80, ATTACK_JUMP = 4;

export class TunerTracker {
  private hist: number[] = [];
  private smooth = NaN;
  private string = -1;
  private pending = -1;
  private pendingCount = 0;
  private inTune = false;
  private inSince = -1;
  private lastGood = -Infinity;
  private lastHz = 0;
  private tracking = false;
  private prevRms = 0;
  private attackUntil = -Infinity;

  constructor(private opt: TunerOptions) {}

  setOptions(opt: Partial<TunerOptions>) {
    this.opt = { ...this.opt, ...opt };
    if (opt.locked !== undefined && opt.locked >= 0) this.string = opt.locked;
  }

  private targetHz(s: number) { return midiToFreq(this.opt.open[s], this.opt.a4); }

  private nearestString(hz: number): number {
    let best = 0, bestD = Infinity;
    this.opt.open.forEach((_, s) => {
      const d = Math.abs(cents(hz, this.targetHz(s)));
      if (d < bestD) { bestD = d; best = s; }
    });
    return best;
  }

  push(f: PitchFrame): TunerReading {
    // A sudden rise in level marks a pluck; skip the noisy attack.
    if (this.prevRms > 0 && f.rms / this.prevRms > ATTACK_JUMP) this.attackUntil = f.t + ATTACK_MS;
    this.prevRms = f.rms;
    const threshold = this.tracking ? KEEP : ACCEPT;
    const good = f.hz > 0 && f.clarity >= threshold && f.t >= this.attackUntil && f.hz > 30 && f.hz < 1400;
    if (good) {
      this.tracking = true;
      this.lastGood = f.t;
      this.hist.push(f.hz);
      if (this.hist.length > MEDIAN) this.hist.shift();
      const med = [...this.hist].sort((a, b) => a - b)[this.hist.length >> 1];
      this.lastHz = med;
      // String selection with hysteresis.
      if (this.opt.locked >= 0) this.string = this.opt.locked;
      else {
        const cand = this.nearestString(med);
        if (this.string < 0) this.string = cand;
        else if (cand !== this.string) {
          const dCur = Math.abs(cents(med, this.targetHz(this.string)));
          const dNew = Math.abs(cents(med, this.targetHz(cand)));
          if (dCur - dNew > SWITCH_MARGIN) {
            if (this.pending === cand) this.pendingCount++; else { this.pending = cand; this.pendingCount = 1; }
            if (this.pendingCount >= SWITCH_FRAMES) { this.string = cand; this.pendingCount = 0; this.smooth = NaN; this.hist = [med]; }
          } else this.pendingCount = 0;
        } else this.pendingCount = 0;
      }
      const c = cents(med, this.targetHz(this.string));
      this.smooth = Number.isNaN(this.smooth) ? c : this.smooth + ALPHA * (c - this.smooth);
      const a = Math.abs(this.smooth);
      if (this.inTune) { if (a > IN_LEAVE) { this.inTune = false; this.inSince = -1; } }
      else if (a <= IN_ENTER) {
        if (this.inSince < 0) this.inSince = f.t;
        if (f.t - this.inSince >= IN_HOLD_MS) this.inTune = true;
      } else this.inSince = -1;
    } else if (f.clarity < KEEP || f.hz <= 0) {
      this.tracking = false;
    }
    const holding = !good && f.t - this.lastGood <= HOLD_MS && this.string >= 0;
    if (!good && !holding) { this.inSince = -1; this.hist = []; }
    return {
      string: this.string,
      cents: Number.isNaN(this.smooth) ? 0 : Math.max(-50, Math.min(50, this.smooth)),
      hz: this.lastHz,
      inTune: this.inTune && (good || holding),
      holding,
      live: good
    };
  }
}
