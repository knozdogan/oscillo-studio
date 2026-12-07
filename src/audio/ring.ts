/** Mono ring buffer addressed by an absolute sample index (samples written so far). */
export class Ring {
  readonly buf: Float32Array;
  private mask: number;
  /** Total samples ever written. */
  total = 0;

  constructor(capacityPow2 = 1 << 16) {
    if (capacityPow2 & (capacityPow2 - 1)) throw new Error('capacity must be a power of two');
    this.buf = new Float32Array(capacityPow2);
    this.mask = capacityPow2 - 1;
  }

  get capacity() { return this.buf.length; }

  write(x: ArrayLike<number>) {
    for (let i = 0; i < x.length; i++) this.buf[(this.total + i) & this.mask] = x[i];
    this.total += x.length;
  }

  /** Copies `out.length` samples ending (exclusive) at absolute index `end`. Missing history reads as 0. */
  read(end: number, out: Float32Array): Float32Array {
    const n = out.length, start = end - n;
    for (let i = 0; i < n; i++) {
      const k = start + i;
      out[i] = k < 0 || k >= this.total || k < this.total - this.capacity ? 0 : this.buf[k & this.mask];
    }
    return out;
  }

  reset() { this.total = 0; this.buf.fill(0); }
}
