/** Synthetic plucked-string signals for DSP tests. */
export const SR = 48000;

export interface Partial { f0: number; amp?: number; harmonics?: number[]; decay?: number }

/** Sum of decaying harmonic tones. Default harmonic weights mimic an electric guitar (strong 2nd). */
export function pluck(notes: Partial[], seconds: number, sr = SR, noise = 0.0005, seed = 1): Float32Array {
  const n = Math.round(seconds * sr), out = new Float32Array(n);
  for (const p of notes) {
    const hs = p.harmonics ?? [1, 1.3, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08];
    const amp = p.amp ?? 0.2, dec = p.decay ?? 1.6;
    for (let h = 0; h < hs.length; h++) {
      const f = p.f0 * (h + 1);
      if (f > sr / 2.2) break;
      const w = (2 * Math.PI * f) / sr;
      for (let i = 0; i < n; i++) out[i] += amp * hs[h] * Math.exp(-(dec * (1 + h * 0.15) * i) / sr) * Math.sin(w * i + h);
    }
  }
  let s = seed;
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; out[i] += noise * ((s / 2147483647) * 2 - 1); }
  return out;
}

export function concat(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export const silence = (seconds: number, sr = SR) => new Float32Array(Math.round(seconds * sr));
