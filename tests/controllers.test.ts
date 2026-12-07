import { describe, expect, it } from 'vitest';
import { BeatScheduler } from '../src/audio/metronome';
import { CalibrationRun } from '../src/controllers/calibration';
import { ChangesDrill } from '../src/controllers/changes';
import { chordMessage, playedStrings, rowLook, scoreWord } from '../src/controllers/chords';
import { ProgressionDrill } from '../src/controllers/progression';
import { SbsRun } from '../src/controllers/sbs';
import { Announcer, TunerProgress, arrowUp, instruction, tunerStatus } from '../src/controllers/tuner';
import { chordById } from '../src/data/chords';
import type { ChordReport, StringState } from '../src/dsp/chordCheck';
import type { TunerReading } from '../src/dsp/tuner';

const report = (o: Partial<ChordReport> & { states?: StringState[] } = {}): ChordReport => {
  const states = o.states ?? ['ringing', 'ringing', 'ringing', 'shadowed', 'shadowed', 'shadowed'];
  return {
    heard: true, score: 1, ok: 3, checkable: 3, wrongChord: false, clean: true,
    strings: states.map((state, string) => ({ string, state, level: 0.8, db: -20 - string })), ...o
  };
};
const reading = (o: Partial<TunerReading>): TunerReading => ({ string: 2, cents: 0, hz: 146.83, inTune: false, holding: false, live: true, ...o });

describe('tuner controller', () => {
  it('status follows the ±5 cent rule and the tracker in-tune state', () => {
    expect(tunerStatus(null)).toBe('none');
    expect(tunerStatus(reading({ string: -1 }))).toBe('none');
    expect(tunerStatus(reading({ cents: 14 }))).toBe('sharp');
    expect(tunerStatus(reading({ cents: -9 }))).toBe('flat');
    expect(tunerStatus(reading({ cents: 4 }))).toBe('inTune');
    expect(tunerStatus(reading({ cents: 6.5, inTune: true }))).toBe('inTune');
  });
  it('arrow direction is (cents < 0) XOR flip, and the instruction follows it', () => {
    expect(arrowUp(-10, false)).toBe(true);
    expect(arrowUp(-10, true)).toBe(false);
    expect(instruction('flat', -10, false)).toEqual({ verb: 'tighten', line: ['rollUp', 'toRaise'] });
    expect(instruction('sharp', 10, false)).toEqual({ verb: 'loosen', line: ['rollDown', 'toLower'] });
    expect(instruction('sharp', 10, true).line[0]).toBe('rollUp');
    expect(instruction('inTune', 1, false).verb).toBe('doneVerb');
  });
  it('marks a string done after 1 s in tune', () => {
    const p = new TunerProgress();
    expect(p.update(reading({ inTune: true }), 0)).toBe(false);
    expect(p.update(reading({ inTune: true }), 600)).toBe(false);
    expect(p.update(reading({ inTune: true }), 1000)).toBe(true);
    expect(p.done.has(2)).toBe(true);
    p.update(reading({ string: 4, inTune: true }), 2000);
    p.update(reading({ string: 4, inTune: false }), 2500);
    expect(p.update(reading({ string: 4, inTune: true }), 3200)).toBe(false);
  });
  it('announces only changes, at most once per 1.2 s', () => {
    const a = new Announcer(1200);
    expect(a.next('String 4, D, in tune', 0)).toBe('String 4, D, in tune');
    expect(a.next('String 4, D, in tune', 100)).toBeNull();
    expect(a.next('String 4, D, 9 cents too high', 500)).toBeNull();
    expect(a.flush(1300)).toBe('String 4, D, 9 cents too high');
  });
});

describe('chords controller', () => {
  const C = chordById('C');
  const checkable = [1, 2, 3];
  it('maps string states to live-row looks', () => {
    expect(rowLook('ringing', true)).toBe('ring');
    expect(rowLook('shadowedLikely', true)).toBe('likely');
    expect(rowLook('notHeard', true)).toBe('wait');
    expect(rowLook('shouldBeMuted', false)).toBe('extra');
    expect(rowLook('skip', false)).toBe('skip');
    expect(playedStrings(C)).toEqual([1, 2, 3, 4, 5]);
  });
  it('follows the message priority: wait, again, silent, wrong, muted, clean', () => {
    expect(chordMessage({ listening: false, sinceOnsetS: 0.5, report: report(), checkable }).kind).toBe('wait');
    expect(chordMessage({ listening: true, sinceOnsetS: null, report: null, checkable }).kind).toBe('again');
    expect(chordMessage({ listening: true, sinceOnsetS: 3.5, report: report(), checkable }).kind).toBe('again');
    const silent = report({ states: ['shouldBeMuted', 'ringing', 'weak', 'ringing', 'shadowed', 'shadowed'], wrongChord: true, clean: false });
    expect(chordMessage({ listening: true, sinceOnsetS: 1, report: silent, checkable })).toEqual({ kind: 'silent', string: 0, tone: 'warn' });
    const wrong = report({ states: ['skip', 'ringing', 'weak', 'ringing', 'shadowed', 'shadowed'], wrongChord: true, clean: false });
    expect(chordMessage({ listening: true, sinceOnsetS: 1, report: wrong, checkable }).kind).toBe('wrong');
    const muted = report({ states: ['skip', 'ringing', 'weak', 'notHeard', 'shadowed', 'shadowed'], clean: false, score: 1 / 3 });
    const m = chordMessage({ listening: true, sinceOnsetS: 1, report: muted, checkable });
    expect(m.kind).toBe('muted');
    expect(m.string).toBe(3); // lowest level (db) among weak / not heard
    expect(chordMessage({ listening: true, sinceOnsetS: 1, report: report({ states: ['skip', 'ringing', 'ringing', 'ringing', 'shadowed', 'shadowedLikely'] }), checkable }).kind).toBe('clean');
  });
  it('score word: not played yet, wrong chord, clean, almost', () => {
    expect(scoreWord(null).word).toBe('notYet');
    expect(scoreWord(report({ wrongChord: true, clean: false })).word).toBe('wrongWord');
    expect(scoreWord(report()).word).toBe('clean');
    expect(scoreWord(report({ clean: false, score: 0.67 })).word).toBe('almost');
  });
});

describe('string-by-string run', () => {
  it('walks the played strings low to high, times out after 6 s, summarises', () => {
    const r = new SbsRun([1, 2, 3, 4, 5], 0);
    expect(r.current).toBe(1);
    expect(r.onResult(1, 'ringing', 1)).toBe(2);
    expect(r.onResult(4, 'ringing', 1.2)).toBe(2); // not the armed string: ignored
    expect(r.tick(6.5)).toBe(false);
    expect(r.tick(7.1)).toBe(true);
    expect(r.current).toBe(3);
    r.onResult(3, 'ringing', 8); r.onResult(4, 'weak', 9); r.onResult(5, 'ringing', 10);
    expect(r.done).toBe(true);
    expect(r.summary()).toEqual({ ok: 3, n: 5, firstBad: { string: 2, result: 'notHeard' } });
  });
});

describe('one-minute changes', () => {
  const both = (a: ChordReport, d: ChordReport) => ({ A: a, D: d });
  const good = report(), bad = report({ score: 0.33, clean: false });
  /** Strum `id` at time t: frames every 43 ms through the 80–600 ms window. */
  function strum(dr: ChangesDrill, t: number, id: 'A' | 'D') {
    dr.onOnset(t);
    let counted = false;
    for (let dt = 0.02; dt <= 0.65; dt += 0.043) counted = dr.onReports(t + dt, id === 'A' ? both(good, bad) : both(bad, good)) || counted;
    return counted;
  }
  it('anchors on the first clean chord, then counts each clean change', () => {
    const dr = new ChangesDrill(['A', 'D']);
    dr.start(2);
    expect(dr.tick(1)).toBeNull();
    expect(strum(dr, 1.5, 'A')).toBe(false); // count-in: ignored
    dr.tick(2);
    expect(dr.phase).toBe('running');
    expect(strum(dr, 3, 'A')).toBe(false); // anchor
    expect(dr.now).toBe('A');
    expect(strum(dr, 4, 'A')).toBe(false); // same chord again: no change
    expect(strum(dr, 5, 'D')).toBe(true);
    expect(strum(dr, 6, 'A')).toBe(true);
    expect(dr.count).toBe(2);
    expect(dr.now).toBe('A');
    expect(dr.next).toBe('D');
  });
  it('rejects wrong chords, should-be-silent strings and too-short holds', () => {
    const dr = new ChangesDrill(['A', 'D']);
    dr.start(0); dr.tick(0);
    strum(dr, 1, 'A');
    dr.onOnset(2);
    expect(dr.onReports(2.1, both(bad, report({ wrongChord: true })))).toBe(false);
    dr.onOnset(3);
    const silent = report({ states: ['shouldBeMuted', 'ringing', 'ringing', 'ringing', 'shadowed', 'shadowed'] });
    for (let dt = 0.1; dt < 0.6; dt += 0.043) dr.onReports(3 + dt, both(bad, silent));
    dr.onOnset(4);
    dr.onReports(4.1, both(bad, good)); dr.onReports(4.143, both(bad, good)); dr.onReports(4.186, both(bad, good));
    expect(dr.count).toBe(0);
  });
  it('times 60 s on the audio clock, pauses, and ends', () => {
    const dr = new ChangesDrill(['A', 'D']);
    dr.start(1); dr.tick(1);
    expect(dr.remaining(31)).toBeCloseTo(30, 6);
    dr.pause(31);
    expect(dr.remaining(100)).toBeCloseTo(30, 6);
    dr.start(101); dr.tick(101);
    expect(dr.tick(130)).toBeNull();
    expect(dr.tick(131.01)).toBe('done');
    expect(dr.phase).toBe('done');
    expect(dr.remaining(200)).toBe(0);
    dr.start(300);
    expect(dr.count).toBe(0);
    expect(dr.remaining(300)).toBe(60);
  });
  it('ahead of pace while count ≥ best · elapsed/60', () => {
    const dr = new ChangesDrill(['A', 'D']);
    dr.start(0); dr.tick(0);
    expect(dr.ahead(30, 30)).toBe(false);
    dr.count = 15;
    expect(dr.ahead(30, 30)).toBe(true);
  });
});

describe('progression drill', () => {
  function beats(bpm: number, bars: number) {
    const s = new BeatScheduler({ bpm });
    s.start(1);
    return s.advance(1 + (4 + bars * 4) * (60 / bpm) - 0.001);
  }
  it('labels bars clean / late / early / missed / wrong with latency compensation', () => {
    const d = new ProgressionDrill(['G', 'C', 'D', 'Em'], 60);
    const bs = beats(70, 5);
    bs.forEach((b) => d.onBeat(b));
    expect(d.bars.length).toBe(5);
    const b1 = d.bars.map((b) => b.beat1);
    const play = (t: number, id: string, clean = true) => {
      d.onOnset(t);
      for (let dt = 0.1; dt < 0.6; dt += 0.05) d.onReports(t + dt, { [id]: report({ clean }) });
    };
    play(b1[0] + 0.06 + 0.01, 'G'); // +10 ms after K → clean
    play(b1[1] + 0.06 + 0.15, 'C'); // +150 ms → late
    play(b1[2] + 0.06 - 0.15, 'D'); // −150 ms → early
    // bar 3: nothing → missed
    play(b1[4] + 0.06, 'G', false); // on time, wrong chord
    const judged = d.tick(b1[4] + 5);
    expect(judged.map((b) => b.result)).toEqual(['clean', 'late', 'early', 'missed', 'wrong']);
    const st = d.stats();
    expect(st.clean).toBe(1);
    expect(st.judged).toBe(5);
    expect(st.tip).toEqual({ key: 'tipWrong', chord: 'G' });
    expect(d.barAt(b1[2] + 0.1)).toBe(2);
  });
  it('timing tile: on the beat when ≥ 75 % of bars are on time, else by the median sign', () => {
    const d = new ProgressionDrill(['E5', 'A5', 'E5', 'A5'], 0);
    beats(100, 4).forEach((b) => d.onBeat(b));
    d.bars.forEach((b) => { d.onOnset(b.beat1 + 0.12); d.onReports(b.beat1 + 0.3, { [b.chord]: report() }); });
    d.tick(100);
    const st = d.stats();
    expect(st.timing).toBe('late');
    expect(st.tip.key).toBe('tipLate');
  });
  it('timing tile: missed bars do not count against on-the-beat bars', () => {
    const d = new ProgressionDrill(['E5', 'A5', 'E5', 'A5'], 0);
    beats(100, 8).forEach((b) => d.onBeat(b));
    // Four bars on time, four bars missed: every strum was on the beat.
    d.bars.slice(0, 4).forEach((b) => { d.onOnset(b.beat1 + 0.01); d.onReports(b.beat1 + 0.3, { [b.chord]: report() }); });
    d.tick(100);
    const st = d.stats();
    expect(st.judged).toBe(8);
    expect(st.timing).toBe('onBeat');
  });
  it('stats report the tempo the bars were played at, not a later setting', () => {
    const d = new ProgressionDrill(['G', 'C'], 0);
    beats(80, 5).forEach((b) => d.onBeat(b));
    d.tick(100);
    expect(d.stats().bpm).toBe(80);
    const mixed = new ProgressionDrill(['G', 'C'], 0);
    [...beats(60, 1), ...beats(90, 3)].filter((b) => !b.countIn).forEach((b, i) => mixed.onBeat({ ...b, time: i }));
    mixed.tick(1000);
    expect(mixed.stats().bpm).toBe(90);
  });
});

describe('calibration run', () => {
  it('estimates the offset from 12 strums and rejects too few', () => {
    const s = new BeatScheduler({ bpm: 80 });
    s.start(0, 1, 16);
    const cal = new CalibrationRun();
    s.advance(100).forEach((b) => cal.onBeat(b));
    expect(cal.clicks.length).toBe(12);
    cal.clicks.forEach((c, i) => cal.onOnset(c + 0.05 + (i % 3) * 0.004));
    expect(cal.result()).toBeGreaterThanOrEqual(50);
    expect(cal.result()).toBeLessThanOrEqual(58);
    expect(cal.finished(cal.clicks[11] + 0.5)).toBe(true);
    const none = new CalibrationRun();
    none.clicks = cal.clicks;
    none.onOnset(cal.clicks[0] + 0.05);
    expect(none.result()).toBeNull();
  });
});
