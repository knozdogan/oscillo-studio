import { describe, expect, it } from 'vitest';
import { PitchDetector } from 'pitchy';
import { CHORDS, chordById } from '../src/data/chords';
import { STANDARD, TUNINGS } from '../src/data/tunings';
import { cents, midiToFreq, noteName } from '../src/dsp/notes';
import { shadowInfo } from '../src/dsp/shadow';
import { TunerTracker } from '../src/dsp/tuner';
import { checkChord } from '../src/dsp/chordCheck';
import { decimate4, magnitudeSpectrum } from '../src/dsp/fft';
import { OnsetDetector } from '../src/dsp/onset';
import { calibrate, judgeBar, windows } from '../src/dsp/timing';
import { SR, concat, pluck, silence } from './synth';

describe('notes', () => {
  it('maps A4 and E2', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6);
    expect(midiToFreq(40)).toBeCloseTo(82.41, 2);
    expect(noteName(40)).toBe('E2');
    expect(cents(440 * Math.pow(2, 5 / 1200), 440)).toBeCloseTo(5, 6);
  });
});

describe('shadow table (spec §6.3)', () => {
  const expected: Record<string, { checkable: number[]; silent: number[] }> = {
    // strings as spec numbers (6 = low E)
    C: { checkable: [5, 4, 3], silent: [6] },
    D: { checkable: [4, 3, 1], silent: [6, 5] },
    E: { checkable: [6, 5, 3], silent: [] },
    G: { checkable: [6, 5, 4], silent: [] },
    A: { checkable: [5, 4, 2], silent: [6] },
    Am: { checkable: [5, 4, 2], silent: [6] },
    Em: { checkable: [6, 5, 3], silent: [] },
    Dm: { checkable: [4, 3, 1], silent: [6, 5] },
    E5: { checkable: [6, 5], silent: [3] },
    A5: { checkable: [5, 4], silent: [6, 2] }
  };
  for (const c of CHORDS) {
    it(c.id, () => {
      const info = shadowInfo(c);
      expect(info.checkable.map((s) => 6 - s).sort()).toEqual(expected[c.id].checkable.sort());
      expect(info.silentCheckable.map((s) => 6 - s).sort()).toEqual(expected[c.id].silent.sort());
    });
  }
});

describe('pitch detection (MPM via pitchy)', () => {
  const det = PitchDetector.forFloat32Array(4096);
  const allOpen = TUNINGS.flatMap((t) => t.open);
  for (const m of [...new Set(allOpen)]) {
    for (const off of [-30, -4, 0, 7, 25]) {
      it(`${noteName(m)} ${off}¢ within 1 cent, no octave error`, () => {
        const f = midiToFreq(m) * Math.pow(2, off / 1200);
        const sig = pluck([{ f0: f }], 0.4);
        const [hz, clarity] = det.findPitch(sig.subarray(4800, 4800 + 4096), SR);
        expect(clarity).toBeGreaterThan(0.9);
        expect(Math.abs(cents(hz, f))).toBeLessThan(1);
      });
    }
  }
});

describe('TunerTracker', () => {
  const frames = (hz: number, n: number, t0: number) => Array.from({ length: n }, (_, i) => ({ hz, clarity: 0.97, rms: 0.1, t: t0 + i * 11 }));
  it('enters in-tune after 300 ms within ±5¢ and leaves beyond ±7¢', () => {
    const tr = new TunerTracker({ open: STANDARD, a4: 440, locked: -1 });
    let r = tr.push(frames(midiToFreq(45), 1, 0)[0]);
    expect(r.string).toBe(1);
    for (const f of frames(midiToFreq(45) * Math.pow(2, 3 / 1200), 20, 11)) r = tr.push(f);
    expect(r.inTune).toBe(false);
    for (const f of frames(midiToFreq(45) * Math.pow(2, 3 / 1200), 20, 231)) r = tr.push(f);
    expect(r.inTune).toBe(true);
    for (const f of frames(midiToFreq(45) * Math.pow(2, 6 / 1200), 30, 451)) r = tr.push(f);
    expect(r.inTune).toBe(true); // hysteresis: 6¢ is still inside the 7¢ exit band
    for (const f of frames(midiToFreq(45) * Math.pow(2, 15 / 1200), 30, 800)) r = tr.push(f);
    expect(r.inTune).toBe(false);
  });
  it('switches string only after consistent frames', () => {
    const tr = new TunerTracker({ open: STANDARD, a4: 440, locked: -1 });
    let r = tr.push({ hz: midiToFreq(40), clarity: 0.97, rms: 0.1, t: 0 });
    expect(r.string).toBe(0);
    r = tr.push({ hz: midiToFreq(50), clarity: 0.97, rms: 0.1, t: 11 });
    expect(r.string).toBe(0);
    for (let i = 0; i < 6; i++) r = tr.push({ hz: midiToFreq(50), clarity: 0.97, rms: 0.1, t: 22 + i * 11 });
    expect(r.string).toBe(2);
  });
  it('holds the last reading in silence for 1.5 s', () => {
    const tr = new TunerTracker({ open: STANDARD, a4: 440, locked: -1 });
    tr.push({ hz: midiToFreq(55), clarity: 0.97, rms: 0.1, t: 0 });
    expect(tr.push({ hz: 0, clarity: 0, rms: 0, t: 1000 }).holding).toBe(true);
    expect(tr.push({ hz: 0, clarity: 0, rms: 0, t: 2000 }).holding).toBe(false);
  });
});

/** Strum a chord shape as synthetic plucks; optionally drop or add strings. */
function strum(id: string, opts: { drop?: number[]; add?: number[]; amp?: number } = {}) {
  const c = chordById(id);
  const notes = c.fr.map((f, s) => ({ f, s })).filter((x) => x.f >= 0 && !(opts.drop ?? []).includes(x.s))
    .map((x) => ({ f0: midiToFreq(STANDARD[x.s] + x.f), amp: opts.amp ?? 0.08 }));
  for (const s of opts.add ?? []) notes.push({ f0: midiToFreq(STANDARD[s]), amp: opts.amp ?? 0.08 });
  return pluck(notes, 0.6);
}
function spectrumOf(sig: Float32Array) {
  const seg = sig.subarray(4800, 4800 + 16384);
  const dec = decimate4(seg);
  return { mag: magnitudeSpectrum(dec, 4096), binHz: SR / 4 / 4096 };
}

describe('chord verification (spec §6)', () => {
  for (const c of CHORDS) {
    it(`${c.id}: full strum is clean`, () => {
      const r = checkChord(spectrumOf(strum(c.id)), c);
      expect(r.heard).toBe(true);
      expect(r.wrongChord).toBe(false);
      expect(r.score).toBe(1);
      expect(r.clean).toBe(true);
    });
  }
  it('C with a dead G string: string 3 is not ringing and the score drops', () => {
    const c = chordById('C');
    const r = checkChord(spectrumOf(strum('C', { drop: [3] })), c);
    expect(r.strings[3].state).not.toBe('ringing');
    expect(r.score).toBeCloseTo(2 / 3, 5);
    expect(r.clean).toBe(false);
  });
  it('C with the low E ringing: string 6 should stay silent', () => {
    const r = checkChord(spectrumOf(strum('C', { add: [0] })), chordById('C'));
    expect(r.strings[0].state).toBe('shouldBeMuted');
    expect(r.clean).toBe(false);
  });
  it('playing D when C is expected is flagged as a wrong chord', () => {
    const r = checkChord(spectrumOf(strum('D')), chordById('C'));
    expect(r.wrongChord || r.score < 0.9).toBe(true);
    expect(r.clean).toBe(false);
  });
  it('silence is not heard', () => {
    const r = checkChord(spectrumOf(silence(0.6)), chordById('G'));
    expect(r.heard).toBe(false);
  });
});

describe('onset detection', () => {
  it('finds strums within one hop', () => {
    const times = [0.3, 0.9, 1.5, 2.1];
    const sig = new Float32Array(Math.round(2.6 * SR));
    for (const t of times) { const p = strum('G', { amp: 0.06 }); sig.set(p.subarray(0, Math.min(p.length, sig.length - Math.round(t * SR))), Math.round(t * SR)); }
    const det = new OnsetDetector(), hop = 256, n = 1024, found: number[] = [];
    for (let i = 0; i + n <= sig.length; i += hop) {
      const fr = sig.subarray(i, i + n);
      let e = 0; for (const v of fr) e += v * v;
      const r = det.push(magnitudeSpectrum(fr, n), SR / n, ((i + n) / SR) * 1000, Math.sqrt(e / n));
      if (r.onset) found.push((i + n) / SR);
    }
    expect(found.length).toBe(times.length);
    found.forEach((f, k) => expect(Math.abs(f - times[k])).toBeLessThan((n + hop) / SR));
  });
});

describe('timing', () => {
  it('windows scale with tempo', () => {
    expect(windows(70).onTime).toBe(90);
    expect(windows(160).onTime).toBeCloseTo(67.5, 5);
    expect(windows(160).limit).toBeCloseTo(150, 5);
  });
  it('judges bars', () => {
    expect(judgeBar([1030], 1000, 70).result).toBe('onBeat');
    expect(judgeBar([1150], 1000, 70).result).toBe('late');
    expect(judgeBar([850], 1000, 70).result).toBe('early');
    expect(judgeBar([1400], 1000, 70).result).toBe('missed');
  });
  it('calibrates with outlier rejection', () => {
    const clicks = Array.from({ length: 12 }, (_, i) => i * 750);
    const onsets = clicks.map((c, i) => c + 50 + (i % 3) * 4);
    onsets[5] = clicks[5] + 380;
    expect(calibrate(clicks, onsets)?.offset).toBeGreaterThanOrEqual(50);
    expect(calibrate(clicks, onsets)?.offset).toBeLessThanOrEqual(58);
  });
});

it('silence helper', () => expect(concat(silence(0.01), silence(0.01)).length).toBe(960));
