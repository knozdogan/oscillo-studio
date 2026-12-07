import { engine } from '../audio/engine';
import { navigate } from '../state/router';

/**
 * Starts listening. On a real failure (denied, no mic…) it opens the mic help screen; a start that
 * was superseded by stop() (the user left the screen mid-start) resolves false without navigating.
 */
export async function startMic(): Promise<boolean> {
  const ok = await engine.start();
  if (!ok && engine.problem.value) navigate('mic');
  return ok;
}
