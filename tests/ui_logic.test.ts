import { describe, expect, it } from 'vitest';
import type { Beat } from '../src/audio/metronome';
import { chordById } from '../src/data/chords';
import { STANDARD, TUNINGS } from '../src/data/tunings';
import { beatAt, chordNotes, clock, countInNumber, levelPct, noteOf, StartGuard, summaryCopy } from '../src/ui/logic';
import { dispatchKey, isCharacterKey, pushKeys } from '../src/ui/keys';

const beat = (time: number, beatInBar: number, countIn: boolean): Beat => ({ index: 0, beatInBar, bar: countIn ? -1 : 0, time, bpm: 60, countIn });
const key = (k: string, extra: Partial<KeyboardEvent> = {}) =>
  ({ key: k, code: k === ' ' ? 'Space' : '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, defaultPrevented: false, target: { tagName: 'BODY', getAttribute: () => null }, preventDefault() { (this as { defaultPrevented: boolean }).defaultPrevented = true; }, ...extra }) as unknown as KeyboardEvent;

describe('ui helpers', () => {
  it('maps peak to a −60…0 dBFS meter', () => {
    expect(levelPct(1)).toBe(100);
    expect(levelPct(0.001)).toBe(0);
    expect(levelPct(0.0316)).toBe(50);
    expect(levelPct(0)).toBe(0);
  });
  it('names notes, in flats for ½ step down', () => {
    expect(noteOf(45, false)).toEqual({ name: 'A', octave: 2 });
    expect(noteOf(TUNINGS[2].open[0], true).name).toBe('E♭');
    expect(noteOf(TUNINGS[2].open[0], false).name).toBe('D#');
  });
  it('lists chord pitch classes low to high without repeats', () => {
    expect(chordNotes(chordById('C'), STANDARD)).toBe('C · E · G');
    expect(chordNotes(chordById('A5'), STANDARD)).toBe('A · E');
    expect(chordNotes(chordById('D'), TUNINGS[1].open)).toBe('D · A · F#');
  });
  it('finds the heard beat and the count-in number', () => {
    const beats = [beat(1, 0, true), beat(2, 1, true), beat(3, 2, true), beat(4, 3, true), beat(5, 0, false)];
    expect(beatAt(beats, 0.5)).toBeNull();
    expect(countInNumber(beatAt(beats, 0.5))).toBe(4);
    expect(countInNumber(beatAt(beats, 2.1))).toBe(3);
    expect(countInNumber(beatAt(beats, 4.5))).toBe(1);
    expect(beatAt(beats, 5.2)?.countIn).toBe(false);
  });
  it('formats the drill clock', () => {
    expect(clock(60)).toBe('1:00');
    expect(clock(59.2)).toBe('1:00');
    expect(clock(58.9)).toBe('0:59');
    expect(clock(0)).toBe('0:00');
  });
});

describe('keyboard dispatch', () => {
  it('treats letters, digits and ? as character keys, not Space or arrows', () => {
    expect(isCharacterKey(key('l'))).toBe(true);
    expect(isCharacterKey(key('?'))).toBe(true);
    expect(isCharacterKey(key('3'))).toBe(true);
    expect(isCharacterKey(key(' '))).toBe(false);
    expect(isCharacterKey(key('ArrowLeft'))).toBe(false);
  });
  it('skips single-key shortcuts when they are turned off (WCAG 2.1.4)', () => {
    const seen: string[] = [];
    const global = (e: KeyboardEvent) => { seen.push(e.key); return true; };
    dispatchKey(key('l'), global, false);
    dispatchKey(key(' '), global, false);
    dispatchKey(key('ArrowUp'), global, false);
    dispatchKey(key('l'), global, true);
    expect(seen).toEqual([' ', 'ArrowUp', 'l']);
  });
  it('lets the app-level first handler win over screen handlers (Space resumes a hidden-tab pause)', () => {
    const seen: string[] = [];
    const off = pushKeys((e) => { seen.push('screen:' + e.key); return true; });
    let paused = true;
    const first = (e: KeyboardEvent) => { if (e.key === ' ' && paused) { paused = false; seen.push('resume'); return true; } return false; };
    const global = (e: KeyboardEvent) => { seen.push('global:' + e.key); return true; };
    const ev = key(' ');
    dispatchKey(ev, global, true, first);
    expect(seen).toEqual(['resume']);
    expect(ev.defaultPrevented).toBe(true);
    dispatchKey(key(' '), global, true, first); // not paused any more: the screen gets Space again
    expect(seen).toEqual(['resume', 'screen: ']);
    off();
  });
  it('never steals keys from text fields or modified shortcuts', () => {
    const seen: string[] = [];
    const global = (e: KeyboardEvent) => { seen.push(e.key); return true; };
    dispatchKey(key('l', { target: { tagName: 'INPUT', getAttribute: () => null } as unknown as EventTarget }), global);
    dispatchKey(key('l', { metaKey: true }), global);
    dispatchKey(key(' ', { target: { tagName: 'BUTTON', getAttribute: () => null } as unknown as EventTarget }), global);
    expect(seen).toEqual([]);
  });
});

describe('StartGuard', () => {
  it('ignores a second start while the first is awaiting the mic, and allows one after it settles', async () => {
    const g = new StartGuard();
    let release!: () => void;
    const mic = new Promise<void>((r) => { release = r; });
    let metronomes = 0;
    const begin = () => g.run(async () => { await mic; metronomes++; });
    const a = begin();
    expect(g.pending).toBe(true);
    const b = begin(); // Space again during the permission prompt
    expect(await b).toBe(false);
    release();
    expect(await a).toBe(true);
    expect(metronomes).toBe(1);
    expect(g.pending).toBe(false);
    expect(await begin()).toBe(true);
    expect(metronomes).toBe(2);
  });
  it('clears the guard when the start throws', async () => {
    const g = new StartGuard();
    await expect(g.run(async () => { throw new Error('x'); })).rejects.toThrow('x');
    expect(g.pending).toBe(false);
  });
});

describe('changes summary copy', () => {
  it('says "New best" only for a run that beat the saved best', () => {
    expect(summaryCopy({ count: 7, prev: undefined, newBest: true })).toEqual({ title: 'newBest', body: 'firstBest' });
    expect(summaryCopy({ count: 9, prev: 7, newBest: true })).toEqual({ title: 'newBest', body: 'newBestBody', vars: { n: 2 } });
    expect(summaryCopy({ count: 5, prev: 7, newBest: false })).toEqual({ title: 'timeUp', body: 'noBest', vars: { n: 7 } });
    // A first run with 0 clean changes is saved, but is not a "New best".
    expect(summaryCopy({ count: 0, prev: undefined, newBest: false })).toEqual({ title: 'timeUp', body: 'noBest', vars: { n: 0 } });
  });
});
