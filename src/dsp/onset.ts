/**
 * Online spectral-flux onset detector (log-magnitude, half-wave rectified) with an adaptive
 * median threshold. Starting values per the technical spec §7 [E].
 */
export class OnsetDetector {
  private prev: Float32Array | null = null;
  private hist: number[] = [];
  private lastOnset = -Infinity;
  constructor(private opt = { delta: 0.12, window: 24, minGapMs: 70, mult: 1.6, fLo: 60, fHi: 5000 }) {}

  /** Feed one magnitude spectrum; returns true if this frame is an onset. */
  push(mag: Float32Array, binHz: number, tMs: number, rms: number): { onset: boolean; flux: number } {
    const lo = Math.max(1, Math.floor(this.opt.fLo / binHz)), hi = Math.min(mag.length - 1, Math.ceil(this.opt.fHi / binHz));
    const cur = new Float32Array(mag.length);
    for (let i = lo; i <= hi; i++) cur[i] = Math.log1p(1000 * mag[i]);
    let flux = 0;
    if (this.prev) for (let i = lo; i <= hi; i++) { const d = cur[i] - Math.max(this.prev[i - 1] ?? 0, this.prev[i], this.prev[i + 1] ?? 0); if (d > 0) flux += d; }
    flux /= hi - lo + 1;
    this.prev = cur;
    const sorted = [...this.hist].sort((a, b) => a - b);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    this.hist.push(flux);
    if (this.hist.length > this.opt.window) this.hist.shift();
    const onset = rms > 0.002 && flux > med * this.opt.mult + this.opt.delta && tMs - this.lastOnset >= this.opt.minGapMs;
    if (onset) this.lastOnset = tMs;
    return { onset, flux };
  }

  reset() { this.prev = null; this.hist = []; this.lastOnset = -Infinity; }
}
