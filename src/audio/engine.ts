import { signal } from '@preact/signals';
import captureUrl from './capture.worklet.ts?worker&url';
import { BASE_CONSTRAINTS, deviceAction, micConstraints } from './input';
import { mapMicError, type MicProblem } from './micErrors';
import type { Channel, MainToWorker, Mode, WorkerToMain } from './protocol';

/**
 * Audio engine (spec §3–§4): opens the mic without browser voice processing, runs the capture
 * worklet and the analysis Worker, and handles devices, visibility and the Wake Lock.
 * One AudioContext for the whole app; the mic graph is built per listening session.
 */
export type EngineStatus = 'off' | 'starting' | 'on' | 'paused';
export interface Level { t: number; rmsDb: number; peak: number; clip: boolean }
export interface ProcessingReport { echoCancellation?: boolean; noiseSuppression?: boolean; autoGainControl?: boolean; sampleRate?: number; channelCount?: number }

type ConfigMsg = Extract<MainToWorker, { type: 'tuner' | 'chord' | 'sbs' | 'sensitivity' }>;

export class Engine {
  readonly status = signal<EngineStatus>('off');
  readonly problem = signal<MicProblem | null>(null);
  readonly level = signal<Level>({ t: 0, rmsDb: -120, peak: 0, clip: false });
  readonly devices = signal<{ id: string; label: string }[]>([]);
  readonly deviceLabel = signal('');
  readonly hiddenPaused = signal(false);
  readonly processing = signal<ProcessingReport | null>(null);
  /** Set when the active device disappeared and the default one was opened instead. */
  readonly deviceFallback = signal(false);

  ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private gain: GainNode | null = null;
  private node: AudioWorkletNode | null = null;
  private sink: GainNode | null = null;
  private worker: Worker | null = null;
  private moduleCtx: AudioContext | null = null;
  private wakeLock: { release(): Promise<void> } | null = null;
  private listeners = new Set<(m: WorkerToMain) => void>();
  private configs = new Map<string, ConfigMsg>();
  private mode: Mode = 'idle';
  private gen = 0;
  private gainDb = 0;
  private channel: Channel = 2;
  /** The device chosen in Settings (null = system default). */
  private preferredId: string | null = null;
  /** The device the current session opens: the preferred one, or null after a fallback to the default. */
  private useId: string | null = null;
  private devTimer: ReturnType<typeof setTimeout> | null = null;
  private wired = false;
  private pending: Promise<boolean> | null = null;

  on(fn: (m: WorkerToMain) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  get running() { return this.status.value === 'on'; }
  get active() { return this.status.value !== 'off'; }

  /** Create or resume the AudioContext. Call synchronously inside a user gesture (spec §3.3). */
  ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx.onstatechange = () => {
        const st = this.ctx?.state as string;
        if (st === 'interrupted' && this.status.value === 'on') this.pauseForHidden();
      };
    }
    if (this.ctx.state !== 'running' && this.status.value !== 'paused') void this.ctx.resume().catch(() => {});
    this.wire();
    return this.ctx;
  }

  now(): number { return this.ctx?.currentTime ?? 0; }

  configure(opts: { gainDb?: number; channel?: Channel; deviceId?: string | null }) {
    if (opts.gainDb !== undefined) { this.gainDb = opts.gainDb; if (this.gain) this.gain.gain.value = Math.pow(10, opts.gainDb / 20); }
    if (opts.channel !== undefined) { this.channel = opts.channel; this.node?.port.postMessage({ type: 'channel', channel: opts.channel }); }
    if (opts.deviceId !== undefined && opts.deviceId !== this.preferredId) {
      this.preferredId = this.useId = opts.deviceId;
      this.deviceFallback.value = false;
      if (this.active) void this.restart();
    }
  }

  /** Worker configuration; remembered and replayed after every (re)start. */
  send(m: ConfigMsg) { this.configs.set(m.type, m); this.worker?.postMessage(m); }

  setMode(mode: Mode) { this.mode = mode; this.worker?.postMessage({ type: 'mode', mode } satisfies MainToWorker); }

  /**
   * Opens the mic and starts analysis. Resolves true when listening. Call from a user gesture when
   * possible: the AudioContext is created/resumed synchronously before the first await.
   */
  start(): Promise<boolean> {
    if (this.status.value === 'on') return Promise.resolve(true);
    if (this.status.value === 'paused') return this.resume();
    // A second call while starting (double tap, two screens) shares the first attempt.
    if (this.status.value === 'starting' && this.pending) return this.pending;
    const p = this.startInner().finally(() => { if (this.pending === p) this.pending = null; });
    this.pending = p;
    return p;
  }

  private async startInner(): Promise<boolean> {
    const ctx = this.ensureContext();
    const gen = ++this.gen;
    this.status.value = 'starting';
    this.problem.value = null;
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    try { if (nav.audioSession) nav.audioSession.type = 'play-and-record'; } catch { /* WebKit only */ }
    if (!navigator.mediaDevices?.getUserMedia) { this.fail('insecure'); return false; }
    let stream: MediaStream;
    try {
      stream = await this.openMic(this.useId);
    } catch (e) {
      if (gen === this.gen) this.fail(mapMicError(e));
      return false;
    }
    if (gen !== this.gen) { stream.getTracks().forEach((t) => t.stop()); return false; }
    try {
      if (this.moduleCtx !== ctx) { await ctx.audioWorklet.addModule(captureUrl); this.moduleCtx = ctx; }
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      if (gen === this.gen) this.fail('error');
      console.error('worklet', e);
      return false;
    }
    if (gen !== this.gen) { stream.getTracks().forEach((t) => t.stop()); return false; }
    this.stream = stream;
    this.buildGraph(ctx, stream);
    this.status.value = 'on';
    this.hiddenPaused.value = false;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    void this.requestWakeLock();
    void this.refreshDevices();
    return true;
  }

  private async openMic(deviceId: string | null): Promise<MediaStream> {
    const audio = micConstraints(deviceId);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    } catch (e) {
      if ((e as DOMException)?.name === 'OverconstrainedError' && deviceId) {
        // The chosen device is missing: use the default for this session, switch back when it reappears.
        this.deviceFallback.value = true;
        if (this.useId === deviceId) this.useId = null;
        return this.openMic(null);
      }
      throw e;
    }
    const track = stream.getAudioTracks()[0];
    let s = track.getSettings() as ProcessingReport;
    if (s.echoCancellation || s.noiseSuppression || s.autoGainControl) {
      try { await track.applyConstraints(BASE_CONSTRAINTS); s = track.getSettings() as ProcessingReport; } catch { /* keep what we have */ }
    }
    this.processing.value = { echoCancellation: s.echoCancellation, noiseSuppression: s.noiseSuppression, autoGainControl: s.autoGainControl, sampleRate: s.sampleRate, channelCount: s.channelCount };
    this.deviceLabel.value = track.label;
    track.onended = () => this.onTrackEnded();
    return stream;
  }

  private buildGraph(ctx: AudioContext, stream: MediaStream) {
    this.source = ctx.createMediaStreamSource(stream);
    this.gain = ctx.createGain();
    this.gain.gain.value = Math.pow(10, this.gainDb / 20);
    this.node = new AudioWorkletNode(ctx, 'capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
    // The worklet must be pulled by the graph, but the mic is never routed to the speakers.
    this.sink = ctx.createGain();
    this.sink.gain.value = 0;
    this.source.connect(this.gain).connect(this.node).connect(this.sink).connect(ctx.destination);
    if (!this.worker) {
      this.worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<WorkerToMain>) => this.dispatch(e.data);
      this.worker.onerror = (e) => console.error('analysis worker', e);
    }
    const ch = new MessageChannel();
    this.node.port.postMessage({ type: 'port', port: ch.port1 }, [ch.port1]);
    this.node.port.postMessage({ type: 'channel', channel: this.channel });
    this.worker.postMessage({ type: 'init', port: ch.port2, sampleRate: ctx.sampleRate } satisfies MainToWorker, [ch.port2]);
    for (const m of this.configs.values()) this.worker.postMessage(m);
    this.worker.postMessage({ type: 'mode', mode: this.mode } satisfies MainToWorker);
  }

  private dispatch(m: WorkerToMain) {
    if (m.type === 'level') this.level.value = { t: m.t, rmsDb: m.rmsDb, peak: m.peak, clip: m.clip };
    for (const fn of this.listeners) fn(m);
  }

  private teardownGraph() {
    try { this.source?.disconnect(); this.gain?.disconnect(); this.node?.disconnect(); this.sink?.disconnect(); } catch { /* already gone */ }
    this.node?.port.close();
    this.source = this.gain = this.node = this.sink = null;
    this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    this.stream = null;
  }

  /** Stops listening and releases the mic (the browser's recording indicator goes off). */
  stop() {
    this.halt();
    // The next session tries the chosen device again (a fallback lasts one session).
    this.useId = this.preferredId;
  }

  private halt() {
    this.gen++;
    this.teardownGraph();
    this.worker?.postMessage({ type: 'mode', mode: 'idle' } satisfies MainToWorker);
    this.worker?.postMessage({ type: 'reset' } satisfies MainToWorker);
    this.mode = 'idle';
    this.status.value = 'off';
    this.hiddenPaused.value = false;
    this.level.value = { t: 0, rmsDb: -120, peak: 0, clip: false };
    void this.releaseWakeLock();
    if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {});
  }

  private async restart() {
    const mode = this.mode;
    this.halt();
    this.mode = mode;
    await this.start();
  }

  private fail(p: MicProblem) {
    this.problem.value = p;
    this.status.value = 'off';
  }

  /** Visibility pause (spec §3.5, §8.7): suspend the context, keep the track, never auto-resume. */
  pauseForHidden() {
    if (this.status.value !== 'on') return;
    this.status.value = 'paused';
    this.hiddenPaused.value = true;
    void this.ctx?.suspend().catch(() => {});
    void this.releaseWakeLock();
  }

  /** Resume after a hidden-tab pause. Call from a user gesture. */
  async resume(): Promise<boolean> {
    if (this.status.value !== 'paused') return this.status.value === 'on';
    const live = this.stream?.getAudioTracks().some((t) => t.readyState === 'live');
    this.hiddenPaused.value = false;
    if (!live) { await this.restart(); return this.running; }
    try { await this.ctx?.resume(); } catch { /* ignore */ }
    this.status.value = 'on';
    void this.requestWakeLock();
    return true;
  }

  private onTrackEnded() {
    if (this.status.value === 'off') return;
    // Device unplugged or taken away: reopen the default device and tell the user. The chosen device
    // stays preferred; `devicechange` switches back once when it reappears (see deviceAction).
    this.deviceFallback.value = true;
    this.useId = null;
    void this.restart();
  }

  async refreshDevices() {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      this.devices.value = list.filter((d) => d.kind === 'audioinput' && d.deviceId).map((d) => ({ id: d.deviceId, label: d.label }));
    } catch { /* not allowed yet */ }
  }

  async permission(): Promise<PermissionState | 'unknown'> {
    try {
      const p = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      return p.state;
    } catch { return 'unknown'; }
  }

  /** Calls `fn` when the browser setting flips (a hint only; Firefox misreports, spec §3.4). */
  async watchPermission(fn: (s: PermissionState) => void): Promise<() => void> {
    try {
      const p = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      const h = () => fn(p.state);
      p.addEventListener('change', h);
      return () => p.removeEventListener('change', h);
    } catch { return () => {}; }
  }

  private async requestWakeLock() {
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
    if (!nav.wakeLock || this.wakeLock || document.visibilityState !== 'visible') return;
    try { this.wakeLock = await nav.wakeLock.request('screen'); } catch { /* low battery or unsupported: ignore */ }
  }

  private async releaseWakeLock() {
    const w = this.wakeLock;
    this.wakeLock = null;
    try { await w?.release(); } catch { /* ignore */ }
  }

  /** Global listeners, attached once. */
  private wire() {
    if (this.wired || typeof document === 'undefined') return;
    this.wired = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { this.pauseForHidden(); this.wakeLock = null; }
    });
    navigator.mediaDevices?.addEventListener?.('devicechange', () => {
      if (this.devTimer) clearTimeout(this.devTimer);
      this.devTimer = setTimeout(() => {
        void this.refreshDevices().then(() => {
          const act = deviceAction(this.preferredId, this.useId, this.devices.value.map((d) => d.id), this.active);
          if (act === 'fallback') this.onTrackEnded();
          else if (act === 'restore') { this.useId = this.preferredId; this.deviceFallback.value = false; void this.restart(); }
        });
      }, 500);
    });
  }
}

export const engine = new Engine();
