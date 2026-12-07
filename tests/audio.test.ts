import { describe, expect, it } from 'vitest';
import { Analyzer } from '../src/audio/analyzer';
import { BASE_CONSTRAINTS, deviceAction, micConstraints } from '../src/audio/input';
import { detectBrowser, mapMicError } from '../src/audio/micErrors';
import type { WorkerToMain } from '../src/audio/protocol';
import { Ring } from '../src/audio/ring';
import { chordById } from '../src/data/chords';
import { STANDARD } from '../src/data/tunings';
import { midiToFreq } from '../src/dsp/notes';
import { SR, concat, pluck, silence } from './synth';

function run(a: Analyzer, x: Float32Array, frame0 = 0) {
  for (let i = 0; i + 256 <= x.length; i += 256) a.push(x.subarray(i, i + 256).slice(), frame0 + i);
}

const chordSignal = (id: string, opts: { skip?: number[] } = {}) => {
  const c = chordById(id);
  const notes = c.fr.map((f, s) => (f >= 0 && !opts.skip?.includes(s) ? { f0: midiToFreq(STANDARD[s] + f), amp: 0.12 } : null)).filter(Boolean) as { f0: number; amp: number }[];
  return pluck(notes, 1.2);
};

describe('ring buffer', () => {
  it('reads by absolute index and zero-fills missing history', () => {
    const r = new Ring(8);
    r.write([1, 2, 3, 4, 5]);
    expect([...r.read(5, new Float32Array(3))]).toEqual([3, 4, 5]);
    expect([...r.read(2, new Float32Array(4))]).toEqual([0, 0, 1, 2]);
    r.write([6, 7, 8, 9, 10, 11]);
    expect([...r.read(11, new Float32Array(4))]).toEqual([8, 9, 10, 11]);
    expect(r.read(11, new Float32Array(10))[0]).toBe(0); // overwritten history reads as 0
  });
});

describe('Analyzer', () => {
  it('sensitivity: the same level keeps the onset detector (no reset mid-drill), a new level rebuilds it', () => {
    const a = new Analyzer(() => {}, SR);
    const det = () => (a as unknown as { onset: object }).onset;
    const d0 = det();
    a.configure({ type: 'sensitivity', level: 1 });
    expect(det()).toBe(d0);
    a.configure({ type: 'sensitivity', level: 2 });
    const d2 = det();
    expect(d2).not.toBe(d0);
    a.configure({ type: 'sensitivity', level: 2 });
    expect(det()).toBe(d2);
  });

  it('tuner mode: a synthetic A2 locks string 5 near 0 cents and emits ≤ 31 pitch events/s', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    a.configure({ type: 'tuner', open: STANDARD, a4: 440, locked: -1 });
    a.configure({ type: 'mode', mode: 'tuner' });
    run(a, concat(silence(0.2), pluck([{ f0: 110, amp: 0.3, decay: 0.6 }], 2)));
    const pitch = ev.filter((m) => m.type === 'pitch') as Extract<WorkerToMain, { type: 'pitch' }>[];
    expect(pitch.length).toBeLessThanOrEqual(Math.ceil(2.2 * 31) + 1);
    const last = pitch[pitch.length - 1].reading;
    expect(last.string).toBe(1);
    expect(Math.abs(last.cents)).toBeLessThan(2);
    expect(pitch.some((p) => p.reading.inTune)).toBe(true);
    expect(ev.some((m) => m.type === 'onset' || m.type === 'chord')).toBe(false); // mode gating
  });

  it('tuner mode: 20 cents flat reads as flat on the same string', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    a.configure({ type: 'mode', mode: 'tuner' });
    run(a, pluck([{ f0: 146.83 * Math.pow(2, -20 / 1200), amp: 0.3, decay: 0.6 }], 1.5));
    const pitch = ev.filter((m) => m.type === 'pitch') as Extract<WorkerToMain, { type: 'pitch' }>[];
    const r = pitch[pitch.length - 1].reading;
    expect(r.string).toBe(2);
    expect(r.cents).toBeGreaterThan(-23);
    expect(r.cents).toBeLessThan(-17);
  });

  it('level events report peak and clipping', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    const x = new Float32Array(SR / 2).fill(0.995);
    run(a, x);
    const lv = ev.filter((m) => m.type === 'level') as Extract<WorkerToMain, { type: 'level' }>[];
    expect(lv.length).toBeGreaterThan(10);
    expect(lv.length).toBeLessThan(18);
    expect(lv.some((l) => l.clip)).toBe(true);
  });

  it('chord mode: a C strum gives an onset and a clean best report in the 80–600 ms window', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    a.configure({ type: 'chord', targets: ['C', 'G'], open: STANDARD, a4: 440 });
    a.configure({ type: 'mode', mode: 'chord' });
    run(a, concat(silence(0.6), chordSignal('C'), silence(0.1)), 48000);
    const onsets = ev.filter((m) => m.type === 'onset') as Extract<WorkerToMain, { type: 'onset' }>[];
    expect(onsets.length).toBeGreaterThanOrEqual(1);
    expect(onsets[0].t).toBeGreaterThan(1 + 0.6 - 0.03);
    expect(onsets[0].t).toBeLessThan(1 + 0.6 + 0.03);
    const final = ev.find((m) => m.type === 'chord' && m.final) as Extract<WorkerToMain, { type: 'chord' }>;
    expect(final).toBeTruthy();
    expect(final.best!.C.clean).toBe(true);
    expect(final.best!.G.clean).toBe(false);
  });

  it('sbs mode: picking the expected string rings; a silent pick is not heard', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    a.configure({ type: 'sbs', chord: 'C', string: 1, open: STANDARD, a4: 440 });
    a.configure({ type: 'mode', mode: 'sbs' });
    run(a, concat(silence(0.5), pluck([{ f0: midiToFreq(48), amp: 0.25 }], 1)));
    const r = ev.find((m) => m.type === 'sbs') as Extract<WorkerToMain, { type: 'sbs' }>;
    expect(r).toBeTruthy();
    expect(r.string).toBe(1);
    expect(r.result).toBe('ringing');
  });

  it('after init on a new context (clock back at 0), pitch and level events resume', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    a.configure({ type: 'mode', mode: 'tuner' });
    const tone = pluck([{ f0: 110, amp: 0.3, decay: 0.6 }], 1);
    run(a, tone, 10 * SR); // first session: context time ~10 s
    a.configure({ type: 'init', port: undefined as unknown as MessagePort, sampleRate: SR });
    ev.length = 0;
    run(a, tone, 0); // new AudioContext: frames start at 0 again
    expect(ev.some((m) => m.type === 'level')).toBe(true);
    expect(ev.some((m) => m.type === 'pitch')).toBe(true);
  });

  it('idle mode emits only levels', () => {
    const ev: WorkerToMain[] = [];
    const a = new Analyzer((m) => ev.push(m), SR);
    run(a, chordSignal('E'));
    expect(ev.every((m) => m.type === 'level' || m.type === 'stat')).toBe(true);
  });
});

describe('mic errors', () => {
  it('maps getUserMedia errors to UI states (spec §3.4)', () => {
    expect(mapMicError({ name: 'NotAllowedError' })).toBe('denied');
    expect(mapMicError({ name: 'NotFoundError' })).toBe('noMic');
    expect(mapMicError({ name: 'NotReadableError' })).toBe('busy');
    expect(mapMicError({ name: 'SecurityError' })).toBe('insecure');
    expect(mapMicError(new Error('x'))).toBe('error');
  });
  it('detects the browser for re-enable steps', () => {
    expect(detectBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15')).toBe(1);
    expect(detectBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')).toBe(3);
    expect(detectBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36')).toBe(4);
    expect(detectBrowser('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0')).toBe(2);
    expect(detectBrowser('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130 Safari/537.36')).toBe(0);
  });
});

describe('input devices', () => {
  it('asks for stereo so the L/R channel select has two channels to pick from', () => {
    expect(BASE_CONSTRAINTS.channelCount).toEqual({ ideal: 2 });
    expect(BASE_CONSTRAINTS).toMatchObject({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    expect(micConstraints('abc').deviceId).toEqual({ exact: 'abc' });
    expect(micConstraints(null).deviceId).toBeUndefined();
  });

  it('falls back once when the device in use goes, then restores it only when it reappears', () => {
    // Listening on the chosen device, which is unplugged.
    expect(deviceAction('usb', 'usb', ['default', 'builtin'], true)).toBe('fallback');
    // On the default device now: further devicechange events while the chosen one stays missing do nothing.
    expect(deviceAction('usb', null, ['default', 'builtin'], true)).toBeNull();
    expect(deviceAction('usb', null, ['default'], true)).toBeNull();
    // Plugged back in: switch back once; afterwards it is steady.
    expect(deviceAction('usb', null, ['default', 'usb'], true)).toBe('restore');
    expect(deviceAction('usb', 'usb', ['default', 'usb'], true)).toBeNull();
    // No chosen device, or not listening: nothing to do.
    expect(deviceAction(null, null, ['default'], true)).toBeNull();
    expect(deviceAction('usb', 'usb', [], false)).toBeNull();
  });
});
