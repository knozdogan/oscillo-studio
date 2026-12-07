import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Engine lifecycle with fake browser globals (no real audio). Each getUserMedia / wake-lock request
 * is a deferred promise the test resolves, so races can be played out step by step.
 */
type Deferred<T> = { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void };
const deferred = <T,>(): Deferred<T> => {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

class FakeNode {
  port = { postMessage() {}, close() {} };
  gain = { value: 1 };
  connect<T>(n: T) { return n; }
  disconnect() {}
}
class FakeContext {
  state: 'running' | 'suspended' | 'closed' = 'running';
  sampleRate = 48000; currentTime = 0; destination = {};
  onstatechange: (() => void) | null = null;
  resumes = 0; suspends = 0;
  audioWorklet = { addModule: async () => {} };
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  suspend() { this.suspends++; this.state = 'suspended'; return Promise.resolve(); }
  createMediaStreamSource() { return new FakeNode(); }
  createGain() { return new FakeNode(); }
}
class FakeTrack {
  readyState: 'live' | 'ended' = 'live'; label = 'mic'; onended: (() => void) | null = null;
  getSettings() { return { sampleRate: 48000, channelCount: 2 }; }
  async applyConstraints() {}
  stop() { this.readyState = 'ended'; }
}
const fakeStream = () => { const tr = new FakeTrack(); return { track: tr, getTracks: () => [tr], getAudioTracks: () => [tr] }; };
type FakeStream = ReturnType<typeof fakeStream>;
class FakeLock { released = false; async release() { this.released = true; } }

let mics: Deferred<FakeStream>[];
let locks: Deferred<FakeLock>[];
let ctxs: FakeContext[];
let visibility: 'visible' | 'hidden';

beforeEach(() => {
  mics = []; locks = []; ctxs = []; visibility = 'visible';
  vi.stubGlobal('AudioContext', class extends FakeContext { constructor() { super(); ctxs.push(this); } });
  vi.stubGlobal('AudioWorkletNode', FakeNode);
  vi.stubGlobal('Worker', class { onmessage = null; onerror = null; postMessage() {} });
  vi.stubGlobal('document', { get visibilityState() { return visibility; }, addEventListener() {} });
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: () => { const d = deferred<FakeStream>(); mics.push(d); return d.promise; },
      enumerateDevices: async () => [],
      addEventListener() {}
    },
    permissions: { query: async () => ({ state: 'granted', addEventListener() {}, removeEventListener() {} }) },
    wakeLock: { request: () => { const d = deferred<FakeLock>(); locks.push(d); return d.promise; } }
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

async function freshEngine() {
  vi.resetModules();
  const { Engine } = await import('../src/audio/engine');
  return new Engine();
}
/** The engine's private wake-lock state, for the race tests. */
const wake = (e: object) => e as unknown as { requestWakeLock(): Promise<void>; wakeLock: unknown };

describe('engine session ownership (Settings meter → Tuner)', () => {
  it('release() stops only when no later start() joined the session', async () => {
    const e = await freshEngine();
    const meter = e.start(); const mine = e.claim;
    const tuner = e.start(); // joins the pending start (status 'starting')
    expect(e.status.value).toBe('starting');
    e.release(mine); // Settings leaves: the session is the Tuner's now
    expect(e.status.value).toBe('starting');
    mics[0].resolve(fakeStream()); await flush();
    expect(await meter).toBe(true); expect(await tuner).toBe(true);
    expect(e.status.value).toBe('on');
    e.release(mine);
    expect(e.status.value).toBe('on');
  });
  it('release() by the only owner mid-start cancels it, so the next screen can start', async () => {
    const e = await freshEngine();
    const meter = e.start(); const mine = e.claim;
    e.release(mine);
    expect(e.active).toBe(false);
    mics[0].resolve(fakeStream()); await flush();
    expect(await meter).toBe(false);
    expect(e.status.value).toBe('off');
  });
});

describe('engine restart', () => {
  it('a start replaced by a restart resolves with the restart’s result', async () => {
    const e = await freshEngine();
    const first = e.start();
    e.configure({ deviceId: 'usb' }); // device change while starting → restart
    mics[0].resolve(fakeStream()); await flush();
    expect(mics.length).toBe(2);
    mics[1].resolve(fakeStream()); await flush();
    expect(await first).toBe(true);
    expect(e.status.value).toBe('on');
  });
  it('a start replaced by two restarts follows the chain', async () => {
    const e = await freshEngine();
    const first = e.start();
    e.configure({ deviceId: 'a' });
    e.configure({ deviceId: 'b' });
    for (const m of mics) m.resolve(fakeStream());
    await flush();
    mics[mics.length - 1].resolve(fakeStream()); await flush();
    expect(await first).toBe(true);
  });
  it('a start cut short by stop() resolves false', async () => {
    const e = await freshEngine();
    const first = e.start();
    e.stop();
    mics[0].resolve(fakeStream()); await flush();
    expect(await first).toBe(false);
  });
  it('a restart while paused for a hidden tab keeps the pause until resume()', async () => {
    const e = await freshEngine();
    const p = e.start(); mics[0].resolve(fakeStream()); await flush(); await p;
    e.pauseForHidden();
    const ctx = ctxs[0];
    const resumes = ctx.resumes;
    e.configure({ deviceId: 'usb' });
    await flush();
    expect(e.status.value).toBe('paused');
    expect(e.hiddenPaused.value).toBe(true);
    expect(ctx.state).toBe('suspended');
    expect(ctx.resumes).toBe(resumes);
    expect(mics.length).toBe(1);
    const r = e.resume(); await flush();
    expect(mics.length).toBe(2); // the deferred restart happens on resume
    mics[1].resolve(fakeStream()); await flush();
    expect(await r).toBe(true);
    expect(e.status.value).toBe('on');
    expect(e.hiddenPaused.value).toBe(false);
  });
});

describe('engine wake lock', () => {
  it('overlapping requests hold one lock', async () => {
    const e = await freshEngine();
    const p = e.start(); mics[0].resolve(fakeStream()); await flush(); await p;
    void wake(e).requestWakeLock(); // second request while the first is pending
    expect(locks.length).toBe(1);
    const l = new FakeLock(); locks[0].resolve(l); await flush();
    expect(wake(e).wakeLock).toBe(l);
  });
  it('a lock granted after stop() is released at once', async () => {
    const e = await freshEngine();
    const p = e.start(); mics[0].resolve(fakeStream()); await flush(); await p;
    e.stop();
    const l = new FakeLock(); locks[0].resolve(l); await flush();
    expect(l.released).toBe(true);
    expect(wake(e).wakeLock).toBeNull();
    // A new session can take a new lock.
    const p2 = e.start(); mics[1].resolve(fakeStream()); await flush(); await p2;
    expect(locks.length).toBe(2);
  });
});
