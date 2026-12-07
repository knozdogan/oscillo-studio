import type { Chord } from '../data/chords';
import type { ChordReport, StringState } from '../dsp/chordCheck';

/** Pure Chords screen logic: live-row looks, message priority (spec §6.6) and score words. */
export type RowLook = 'ring' | 'likely' | 'shadow' | 'weak' | 'wait' | 'skip' | 'extra';

export function rowLook(state: StringState | undefined, played: boolean): RowLook {
  if (!played) return state === 'shouldBeMuted' ? 'extra' : 'skip';
  switch (state) {
    case 'ringing': return 'ring';
    case 'shadowedLikely': return 'likely';
    case 'shadowed': return 'shadow';
    case 'weak': return 'weak';
    default: return 'wait';
  }
}

export type MsgKind = 'wait' | 'again' | 'silent' | 'wrong' | 'muted' | 'clean';
export interface ChordMsg { kind: MsgKind; string?: number; tone: 'neutral' | 'warn' | 'ok' }

/** Strum-again timeout: no onset in the last 3 s (spec §6.6). */
export const AGAIN_AFTER_S = 3;

export function chordMessage(o: { listening: boolean; sinceOnsetS: number | null; report: ChordReport | null; checkable: number[] }): ChordMsg {
  if (!o.listening) return { kind: 'wait', tone: 'neutral' };
  const r = o.report;
  if (o.sinceOnsetS === null || o.sinceOnsetS > AGAIN_AFTER_S || !r || !r.heard) return { kind: 'again', tone: 'neutral' };
  const silent = r.strings.find((s) => s.state === 'shouldBeMuted');
  if (silent) return { kind: 'silent', string: silent.string, tone: 'warn' };
  if (r.wrongChord) return { kind: 'wrong', tone: 'warn' };
  // The weakest checkable string that isn't ringing (the largest drop shows as the lowest level).
  const bad = r.strings.filter((s) => o.checkable.includes(s.string) && (s.state === 'weak' || s.state === 'notHeard')).sort((a, b) => a.db - b.db)[0];
  if (bad) return { kind: 'muted', string: bad.string, tone: 'warn' };
  if (r.clean) return { kind: 'clean', tone: 'ok' };
  return { kind: 'again', tone: 'neutral' };
}

export type ScoreWord = 'notYet' | 'wrongWord' | 'clean' | 'almost';
export function scoreWord(r: ChordReport | null): { word: ScoreWord; tone: 'muted' | 'ok' | 'warn' } {
  if (!r || !r.heard) return { word: 'notYet', tone: 'muted' };
  if (r.wrongChord) return { word: 'wrongWord', tone: 'warn' };
  return r.clean ? { word: 'clean', tone: 'ok' } : { word: 'almost', tone: 'warn' };
}

/** Played strings from low to high (spec index 0 = string 6). */
export const playedStrings = (c: Chord) => c.fr.map((f, s) => (f >= 0 ? s : -1)).filter((s) => s >= 0);
