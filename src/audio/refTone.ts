/**
 * Reference tone (spec §5.4): a harmonic-rich PeriodicWave (harmonics 1–6 at 1/n) so laptop and phone
 * speakers reproduce low strings, 10 ms attack, 2 s exponential decay, peak 0.25, 2.5 kHz low-pass.
 */
export function playRefTone(ctx: AudioContext, hz: number, seconds = 2): { stop: () => void; done: Promise<void> } {
  const n = 7, real = new Float32Array(n), imag = new Float32Array(n);
  for (let h = 1; h < n; h++) imag[h] = 1 / h;
  const wave = ctx.createPeriodicWave(real, imag);
  const osc = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  osc.setPeriodicWave(wave);
  osc.frequency.value = hz;
  lp.type = 'lowpass';
  lp.frequency.value = 2500;
  const t = ctx.currentTime + 0.01;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.25, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(lp).connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
  const done = new Promise<void>((res) => { osc.onended = () => { osc.disconnect(); lp.disconnect(); g.disconnect(); res(); }; });
  return {
    done,
    stop: () => {
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, 0.01);
      try { osc.stop(now + 0.05); } catch { /* already stopped */ }
    }
  };
}
