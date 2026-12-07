import { describe, expect, it } from 'vitest';
import { BeatScheduler, clampBpm } from '../src/audio/metronome';

describe('BeatScheduler', () => {
  it('books beats inside the lookahead window only, with a one-bar count-in', () => {
    const s = new BeatScheduler({ bpm: 120 });
    s.start(1);
    expect(s.advance(1.05).map((b) => b.time)).toEqual([1]);
    expect(s.advance(1.05)).toEqual([]);
    const beats = s.advance(4.01);
    expect(beats.map((b) => b.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(beats.filter((b) => b.countIn).length).toBe(3);
    const first = beats.find((b) => !b.countIn)!;
    expect(first.time).toBeCloseTo(3, 9);
    expect(first.bar).toBe(0);
    expect(first.beatInBar).toBe(0);
  });

  it('knows the count-in end at start, before any beat is booked', () => {
    const s = new BeatScheduler({ bpm: 120 });
    s.start(1.12);
    expect(s.startTime).toBe(1.12);
    expect(s.countInEnd).toBeCloseTo(3.12, 9);
    const first = s.advance(10).find((b) => !b.countIn)!;
    expect(first.time).toBeCloseTo(s.countInEnd, 9);
    s.setBpm(60); // a later tempo change does not move the recorded count-in end
    s.advance(20);
    expect(s.countInEnd).toBeCloseTo(3.12, 9);
  });

  it('applies tempo changes on the next bar line', () => {
    const s = new BeatScheduler({ bpm: 60 });
    s.start(0, 0);
    s.advance(1.5); // beats 0, 1
    s.setBpm(120);
    const b = s.advance(6);
    // beats 2 and 3 stay at 60 BPM; bar 1 starts at t = 4 at 120 BPM
    expect(b.slice(0, 3).map((x) => x.time)).toEqual([2, 3, 4]);
    expect(b[2].bpm).toBe(120);
    expect(b[3].time).toBeCloseTo(4.5, 9);
  });

  it('clamps BPM to 40–160', () => {
    expect(clampBpm(20)).toBe(40);
    expect(clampBpm(400)).toBe(160);
  });

  it('stops booking when stopped', () => {
    const s = new BeatScheduler({ bpm: 100 });
    s.start(0);
    s.stop();
    expect(s.advance(10)).toEqual([]);
  });
});

describe('BeatScheduler limits', () => {
  it('stops after maxBeats (calibration: 4 count-in + 12 clicks)', () => {
    const s = new BeatScheduler({ bpm: 80 });
    s.start(0, 1, 16);
    const b = s.advance(100);
    expect(b.length).toBe(16);
    expect(b.filter((x) => !x.countIn).length).toBe(12);
    expect(s.isRunning).toBe(false);
  });
});
