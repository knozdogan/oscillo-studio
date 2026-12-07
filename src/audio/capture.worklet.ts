/**
 * Capture AudioWorklet. Self-contained (no imports): mixes the input to mono per the selected channel,
 * cuts it into 256-sample hops stamped with their context frame and posts them to the analysis Worker
 * over a MessageChannel with transfer. Buffers come back from the Worker for reuse, so `process()`
 * allocates only until the pool is warm. Never assumes a 128-frame quantum (iOS can use 960).
 */
declare const currentFrame: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: unknown);
}

const HOP = 256;

class CaptureProcessor extends AudioWorkletProcessor {
  private out: MessagePort | null = null;
  private channel = 2;
  private pool: Float32Array[] = [];
  private buf: Float32Array = new Float32Array(HOP);
  private fill = 0;
  private start = 0;
  private peak = 0;

  constructor(options?: unknown) {
    super(options);
    this.port.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m?.type === 'port') {
        this.out = m.port as MessagePort;
        this.out.onmessage = (ev: MessageEvent) => {
          if (ev.data?.type === 'recycle' && ev.data.samples?.length === HOP && this.pool.length < 64) this.pool.push(ev.data.samples);
        };
      } else if (m?.type === 'channel') this.channel = m.channel;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0];
    if (!input || input.length === 0 || !this.out) return true;
    const l = input[0], r = input.length > 1 ? input[1] : input[0];
    const ch = this.channel, n = l.length;
    for (let i = 0; i < n; i++) {
      if (this.fill === 0) this.start = currentFrame + i;
      const v = ch === 0 ? l[i] : ch === 1 ? r[i] : 0.5 * (l[i] + r[i]);
      this.buf[this.fill++] = v;
      const a = v < 0 ? -v : v;
      if (a > this.peak) this.peak = a;
      if (this.fill === HOP) {
        const samples = this.buf;
        this.out.postMessage({ type: 'pcm', samples, frame: this.start, peak: this.peak }, [samples.buffer]);
        this.buf = this.pool.pop() ?? new Float32Array(HOP);
        this.fill = 0;
        this.peak = 0;
      }
    }
    return true;
  }
}

registerProcessor('capture', CaptureProcessor);
