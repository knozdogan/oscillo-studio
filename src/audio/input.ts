/**
 * Pure input-device helpers for the engine (no DOM, unit-tested in tests/audio.test.ts).
 */

/**
 * Mic constraints: browser voice processing off. `channelCount` asks for stereo so a two-input
 * interface keeps its L/R channels for the worklet's channel select; a mono mic still opens (the
 * worklet node upmixes it to L = R, so "Both", "Left" and "Right" all read the same signal).
 */
export const BASE_CONSTRAINTS: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } };

export function micConstraints(deviceId: string | null): MediaTrackConstraints {
  return deviceId ? { ...BASE_CONSTRAINTS, deviceId: { exact: deviceId } } : { ...BASE_CONSTRAINTS };
}

/**
 * What to do after the device list changed while listening.
 * - `fallback`: the device in use disappeared, open the system default.
 * - `restore`: we are on a fallback and the preferred device is back, switch to it.
 * - `null`: nothing (in particular, never restart again while the preferred device stays missing).
 * `opened` is the device the current session asked for (null = system default).
 */
export function deviceAction(preferred: string | null, opened: string | null, available: readonly string[], active: boolean): 'fallback' | 'restore' | null {
  if (!active) return null;
  if (opened && !available.includes(opened)) return 'fallback';
  if (preferred && opened !== preferred && available.includes(preferred)) return 'restore';
  return null;
}
