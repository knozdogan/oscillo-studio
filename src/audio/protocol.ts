import type { ChordReport } from '../dsp/chordCheck';
import type { TunerReading } from '../dsp/tuner';

/** Analysis modes. The worker runs only the paths a mode needs (spec §4.2, §17 "mode gating"). */
export type Mode = 'idle' | 'tuner' | 'chord' | 'sbs' | 'onset';

/** 0 = left, 1 = right, 2 = both (average). Matches `Settings.channel`. */
export type Channel = 0 | 1 | 2;

/** Worklet → worker, through the MessageChannel. `frame` is the context frame of samples[0]. */
export interface PcmMsg { type: 'pcm'; samples: Float32Array; frame: number; peak: number }
/** Worker → worklet: give a buffer back for reuse (no allocation in steady state). */
export interface RecycleMsg { type: 'recycle'; samples: Float32Array }

/** Main → worklet (node.port). */
export type MainToWorklet = { type: 'port'; port: MessagePort } | { type: 'channel'; channel: Channel };

export type SbsResult = 'ringing' | 'weak' | 'notHeard' | 'wrongFret';

/** Main → worker. */
export type MainToWorker =
  | { type: 'init'; port: MessagePort; sampleRate: number }
  | { type: 'mode'; mode: Mode }
  | { type: 'tuner'; open: number[]; a4: number; locked: number }
  | { type: 'chord'; targets: string[]; open: number[]; a4: number }
  | { type: 'sbs'; chord: string; string: number; open: number[]; a4: number }
  | { type: 'sensitivity'; level: 0 | 1 | 2 }
  | { type: 'reset' };

/** Worker → main. All `t` values are seconds on the AudioContext clock. */
export type WorkerToMain =
  | { type: 'level'; t: number; rmsDb: number; peak: number; clip: boolean }
  | { type: 'pitch'; t: number; reading: TunerReading }
  | { type: 'onset'; t: number; strength: number }
  | {
      type: 'chord'; t: number;
      /** Live per-frame reports, one per target chord. */
      reports: Record<string, ChordReport>;
      /** Time of the onset the `best` reports belong to, or null before the first onset. */
      onsetT: number | null;
      /** Best report per target in onset+80…+600 ms (frozen once the window closes). */
      best: Record<string, ChordReport> | null;
      /** True on the frame that closes the onset window. */
      final: boolean;
    }
  | { type: 'sbs'; t: number; string: number; result: SbsResult }
  | { type: 'stat'; msPerPush: number };
