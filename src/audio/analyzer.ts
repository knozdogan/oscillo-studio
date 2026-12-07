import { PitchDetector } from 'pitchy';
import { chordById, type Chord } from '../data/chords';
import { STANDARD } from '../data/tunings';
import { checkChord, checkSingleString, type ChordReport, type SpectrumFrame } from '../dsp/chordCheck';
import { decimate4, magnitudeSpectrum } from '../dsp/fft';
import { OnsetDetector } from '../dsp/onset';
import { shadowInfo, type ShadowInfo } from '../dsp/shadow';
import { TunerTracker } from '../dsp/tuner';
import type { MainToWorker, Mode, WorkerToMain } from './protocol';
import { Ring } from './ring';

/**
 * All analysis that runs in the Worker. Pure TypeScript (no DOM, no Web Audio) so it runs in Vitest.
 * Values are starting values from the technical spec §5–§7 [E]; tune them on recorded fixtures.
 */
export const PITCH_WINDOW = 4096;
export const PITCH_HOP = 512;
export const ONSET_WINDOW = 1024;
export const ONSET_HOP = 256;
export const CHORD_FFT = 4096;
export const CHORD_RAW = CHORD_FFT * 4;
/** Onset window for chord verdicts, seconds after the onset (spec §6.5). */
export const BEST_FROM = 0.08, BEST_TO = 0.6;
/** String-by-string: post-onset window ends this long after the onset. */
export const SBS_POST = 0.42;
/** Pitch events at most ~30 Hz, level at most ~30 Hz. */
const PITCH_EVERY = 1 / 31, LEVEL_EVERY = 1 / 30;
/** RMS gate for the tuner by sensitivity (low / normal / high), dBFS. */
const PITCH_GATE_DB = [-45, -55, -62];
/** Onset threshold scale by sensitivity. */
const ONSET_DELTA = [0.18, 0.12, 0.085];

const rmsOf = (x: Float32Array, from = 0, to = x.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, to - from));
};
const toDb = (x: number) => 20 * Math.log10(x + 1e-12);
const rank = (r: ChordReport) => (r.heard ? 1 : 0) + (r.clean ? 4 : 0) + r.score - (r.wrongChord ? 2 : 0);

export class Analyzer {
  private sr = 48000;
  private ring = new Ring(1 << 16);
  /** Context frame of ring index 0 (frame = ring index + offset). */
  private offset = 0;
  private mode: Mode = 'idle';
  private sensitivity: 0 | 1 | 2 = 1;

  private pitch = PitchDetector.forFloat32Array(PITCH_WINDOW);
  private pitchBuf = new Float32Array(PITCH_WINDOW);
  private tunerOpt = { open: STANDARD, a4: 440, locked: -1 };
  private tracker = new TunerTracker(this.tunerOpt);
  private nextPitch = PITCH_WINDOW;
  private lastPitchEmit = -Infinity;

  private onsetBuf = new Float32Array(ONSET_WINDOW);
  private onset = new OnsetDetector({ delta: ONSET_DELTA[1], window: 24, minGapMs: 70, mult: 1.6, fLo: 60, fHi: 5000 });
  private nextOnset = ONSET_WINDOW;
  private lastOnsetT: number | null = null;

  private chordBuf = new Float32Array(CHORD_RAW);
  private chordHop = 2048;
  private nextChord = CHORD_RAW;
  private targets: { chord: Chord; info: ShadowInfo }[] = [];
  private open = STANDARD;
  private a4 = 440;
  private best: Record<string, ChordReport> | null = null;
  private bestClosed = true;

  private sbs: { chord: Chord; string: number } | null = null;
  private sbsPending: { at: number; pre: SpectrumFrame } | null = null;

  private levelPeak = 0;
  private lastLevelEmit = -Infinity;

  private statMs = 0;
  private statN = 0;

  constructor(private emit: (m: WorkerToMain) => void, sampleRate = 48000) {
    this.setRate(sampleRate);
  }

  private setRate(sr: number) {
    this.sr = sr;
    this.chordHop = sr >= 44100 ? 2048 : 1024;
  }

  configure(m: MainToWorker) {
    switch (m.type) {
      case 'init': this.setRate(m.sampleRate); this.reset(); break;
      case 'mode':
        if (m.mode !== this.mode) { this.mode = m.mode; this.resetPaths(); }
        break;
      case 'tuner':
        this.tunerOpt = { open: m.open, a4: m.a4, locked: m.locked };
        this.tracker = new TunerTracker(this.tunerOpt);
        break;
      case 'chord':
        this.open = m.open; this.a4 = m.a4;
        this.targets = m.targets.map((id) => { const chord = chordById(id); return { chord, info: shadowInfo(chord, m.open) }; });
        this.best = null; this.bestClosed = true; this.lastOnsetT = null;
        break;
      case 'sbs':
        this.open = m.open; this.a4 = m.a4;
        this.sbs = { chord: chordById(m.chord), string: m.string };
        this.sbsPending = null;
        break;
      case 'sensitivity':
        // Rebuilding the detector drops its history (and any onset in progress): only on a real change.
        if (m.level === this.sensitivity) break;
        this.sensitivity = m.level;
        this.onset = new OnsetDetector({ delta: ONSET_DELTA[m.level], window: 24, minGapMs: 70, mult: 1.6, fLo: 60, fHi: 5000 });
        break;
      case 'reset': this.reset(); break;
    }
  }

  private resetPaths() {
    this.onset.reset();
    this.best = null; this.bestClosed = true; this.lastOnsetT = null; this.sbsPending = null;
    this.tracker = new TunerTracker(this.tunerOpt);
  }

  reset() {
    this.ring.reset();
    this.offset = 0;
    this.nextPitch = PITCH_WINDOW; this.nextOnset = ONSET_WINDOW; this.nextChord = CHORD_RAW;
    this.levelPeak = 0;
    // A new session may run on a new AudioContext whose clock starts again at 0.
    this.lastPitchEmit = -Infinity; this.lastLevelEmit = -Infinity;
    this.resetPaths();
  }

  /** Seconds on the context clock for ring index `i`. */
  private time(i: number) { return (i + this.offset) / this.sr; }

  /** Feed one chunk. `frame` is the AudioContext frame of samples[0]. */
  push(samples: Float32Array, frame: number, peak = 0) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    // Keep the frame mapping exact even if the context was suspended (frame jumps).
    this.offset = frame - this.ring.total;
    this.ring.write(samples);
    const end = this.ring.total;
    this.levelPeak = Math.max(this.levelPeak, peak);
    for (let i = 0; i < samples.length; i++) this.levelPeak = Math.max(this.levelPeak, Math.abs(samples[i]));
    this.level(end);
    if (this.mode === 'idle') { this.skipTo(end); return; }
    if (this.mode === 'tuner') {
      while (this.nextPitch <= end) { this.pitchAt(this.nextPitch); this.nextPitch += PITCH_HOP; }
    } else {
      while (this.nextOnset <= end) { this.onsetAt(this.nextOnset); this.nextOnset += ONSET_HOP; }
      if (this.mode === 'chord') {
        while (this.nextChord <= end) { this.chordAt(this.nextChord); this.nextChord += this.chordHop; }
      }
      if (this.mode === 'sbs' && this.sbsPending && end >= this.sbsPending.at) this.sbsFinish();
    }
    this.skipTo(end);
    if (t0) {
      this.statMs += performance.now() - t0; this.statN++;
      if (this.statN >= 400) { this.emit({ type: 'stat', msPerPush: this.statMs / this.statN }); this.statMs = 0; this.statN = 0; }
    }
  }

  /** Paths that are off don't build a backlog. */
  private skipTo(end: number) {
    if (this.mode !== 'tuner') this.nextPitch = Math.max(this.nextPitch, end + PITCH_HOP);
    if (this.mode === 'tuner' || this.mode === 'idle') this.nextOnset = Math.max(this.nextOnset, end + ONSET_HOP);
    if (this.mode !== 'chord') this.nextChord = Math.max(this.nextChord, end + this.chordHop);
  }

  private level(end: number) {
    const t = this.time(end);
    if (t - this.lastLevelEmit < LEVEL_EVERY) return;
    const n = Math.min(Math.round(this.sr * LEVEL_EVERY), end, 2048);
    const buf = this.ring.read(end, new Float32Array(Math.max(1, n)));
    this.emit({ type: 'level', t, rmsDb: toDb(rmsOf(buf)), peak: this.levelPeak, clip: this.levelPeak >= 0.99 });
    this.lastLevelEmit = t;
    this.levelPeak = 0;
  }

  private pitchAt(end: number) {
    const buf = this.ring.read(end, this.pitchBuf);
    const t = this.time(end);
    const rms = rmsOf(buf, PITCH_WINDOW - 2048);
    let hz = 0, clarity = 0;
    if (toDb(rms) >= PITCH_GATE_DB[this.sensitivity]) [hz, clarity] = this.pitch.findPitch(buf, this.sr);
    const reading = this.tracker.push({ hz, clarity, rms, t: t * 1000 });
    if (t - this.lastPitchEmit >= PITCH_EVERY) {
      this.emit({ type: 'pitch', t, reading });
      this.lastPitchEmit = t;
    }
  }

  private onsetAt(end: number) {
    const buf = this.ring.read(end, this.onsetBuf);
    const mag = magnitudeSpectrum(buf, ONSET_WINDOW);
    const rms = rmsOf(buf, ONSET_WINDOW - ONSET_HOP);
    // The onset is stamped at the start of the newest hop: a constant bias that calibration absorbs (spec §7).
    const t = this.time(end - ONSET_HOP);
    const r = this.onset.push(mag, this.sr / ONSET_WINDOW, t * 1000, rms);
    if (!r.onset) return;
    this.emit({ type: 'onset', t, strength: r.flux });
    if (this.mode === 'chord') { this.lastOnsetT = t; this.best = null; this.bestClosed = false; }
    if (this.mode === 'sbs' && this.sbs && !this.sbsPending) {
      const at = end - ONSET_HOP;
      this.sbsPending = { at: at + Math.round(SBS_POST * this.sr), pre: this.spectrumAt(at - ONSET_WINDOW) };
    }
  }

  /** Magnitude spectrum (×4 decimated, 4096 points) of the raw window ending at ring index `end`. */
  private spectrumAt(end: number): SpectrumFrame {
    const raw = this.ring.read(end, this.chordBuf);
    const dec = decimate4(raw);
    return { mag: magnitudeSpectrum(dec, CHORD_FFT), binHz: this.sr / 4 / CHORD_FFT };
  }

  private chordAt(end: number) {
    if (!this.targets.length) return;
    const spec = this.spectrumAt(end);
    const t = this.time(end);
    const reports: Record<string, ChordReport> = {};
    for (const { chord, info } of this.targets) reports[chord.id] = checkChord(spec, chord, { open: this.open, a4: this.a4 }, info);
    let final = false;
    if (this.lastOnsetT !== null && !this.bestClosed) {
      const dt = t - this.lastOnsetT;
      if (dt >= BEST_FROM && dt <= BEST_TO) {
        const best = this.best ?? {};
        for (const id in reports) if (!best[id] || rank(reports[id]) > rank(best[id])) best[id] = reports[id];
        this.best = best;
      } else if (dt > BEST_TO) { this.bestClosed = true; final = true; }
    }
    this.emit({ type: 'chord', t, reports, onsetT: this.lastOnsetT, best: this.best, final });
  }

  private sbsFinish() {
    const p = this.sbsPending!, s = this.sbs!;
    this.sbsPending = null;
    const post = this.spectrumAt(p.at);
    const result = checkSingleString(post, p.pre, s.chord, s.string, { open: this.open, a4: this.a4 });
    this.emit({ type: 'sbs', t: this.time(p.at), string: s.string, result });
  }
}
