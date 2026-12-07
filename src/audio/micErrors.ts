/** UI states for the mic-access flow (spec §3.4 error mapping). */
export type MicProblem = 'denied' | 'noMic' | 'busy' | 'insecure' | 'error';

export function mapMicError(e: unknown): MicProblem {
  const name = (e as { name?: string } | null)?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'noMic';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'busy';
    case 'SecurityError':
    case 'TypeError':
      return 'insecure';
    default:
      return 'error';
  }
}

/** Which browser's re-enable steps to show first (denied screen). */
export function detectBrowser(ua: string): 0 | 1 | 2 | 3 | 4 {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))) return 3;
  if (/Android/.test(ua)) return 4;
  if (/Firefox\//.test(ua)) return 2;
  if (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)) return 1;
  return 0;
}
