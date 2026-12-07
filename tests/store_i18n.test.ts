import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { tr } from '../src/i18n/tr';
import { detectLang } from '../src/i18n';
import { defaults, exportJson, importJson, load, migrate, recordSession, save, STORAGE_KEY, today, utcDayToLocal } from '../src/store/storage';

describe('i18n', () => {
  it('TR has every EN key and no extras, and placeholders match', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect(ph(tr[k]), k).toBe(ph(en[k]));
      expect(tr[k].length, k).toBeGreaterThan(0);
    }
  });
  it('detects Turkish browsers', () => {
    expect(detectLang(['tr-TR', 'en'])).toBe('tr');
    expect(detectLang(['de-DE'])).toBe('en');
  });
});

describe('storage', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('round-trips and migrates v0 blobs', () => {
    const kv = mem();
    expect(load(kv)).toEqual(defaults());
    kv.setItem(STORAGE_KEY, JSON.stringify({ settings: { a4: 442 }, bests: { 'A-D': 20 } }));
    const d = load(kv);
    expect(d.v).toBe(2); expect(d.settings.a4).toBe(442); expect(d.settings.lang).toBeNull(); expect(d.bests['A-D']).toBe(20);
    save(d, kv); expect(load(kv)).toEqual(d);
  });
  it('ignores corrupt or future data', () => {
    const kv = mem(); kv.setItem(STORAGE_KEY, '{oops');
    expect(load(kv)).toEqual(defaults());
    expect(migrate({ v: 99 })).toEqual(defaults());
  });
  it('records sessions, bests and streaks', () => {
    let d = defaults();
    let r = recordSession(d, { drill: 'changes', key: 'A-D', count: 12 }, new Date('2026-12-01T10:00:00Z'));
    expect(r.newBest).toBe(true); d = r.data;
    r = recordSession(d, { drill: 'changes', key: 'A-D', count: 10 }, new Date('2026-12-02T10:00:00Z'));
    expect(r.newBest).toBe(false); expect(r.data.streak.days).toBe(2); d = r.data;
    r = recordSession(d, { drill: 'changes', key: 'A-D', count: 15 }, new Date('2026-12-05T10:00:00Z'));
    expect(r.data.streak.days).toBe(1); expect(r.data.bests['A-D']).toBe(15);
    expect(importJson(exportJson(r.data))).toEqual(r.data);
  });
  it('saves the first result for a key even if 0, without calling it a new best', () => {
    let r = recordSession(defaults(), { drill: 'changes', key: 'A-D', count: 0 });
    expect(r.newBest).toBe(false); expect(r.data.bests['A-D']).toBe(0);
    r = recordSession(r.data, { drill: 'changes', key: 'A-D', count: 0 });
    expect(r.newBest).toBe(false);
    r = recordSession(r.data, { drill: 'changes', key: 'A-D', count: 4 });
    expect(r.newBest).toBe(true); expect(r.data.bests['A-D']).toBe(4);
  });
});

describe('v1 → v2: streak.last from a UTC day to a local day', () => {
  const now = new Date(2026, 11, 10, 12);
  it('east of UTC takes the next day, west of (or at) UTC keeps the day', () => {
    expect(utcDayToLocal('2026-12-08', now, -180)).toBe('2026-12-09'); // UTC+3
    expect(utcDayToLocal('2026-12-08', now, 300)).toBe('2026-12-08'); // UTC−5
    expect(utcDayToLocal('2026-12-08', now, 0)).toBe('2026-12-08');
    expect(utcDayToLocal('2026-12-31', new Date(2027, 0, 5), -60)).toBe('2027-01-01');
  });
  it('never moves the day past today, and leaves odd values alone', () => {
    expect(utcDayToLocal('2026-12-10', now, -180)).toBe('2026-12-10');
    expect(utcDayToLocal('2026-12-11', now, 300)).toBe('2026-12-10');
    expect(utcDayToLocal('garbage', now, -180)).toBe('garbage');
  });
  it('a streak written in UTC late at night east of UTC is still alive the next local day', () => {
    // UTC+3, practised 2026-12-09 at 01:00 local = 2026-12-08 22:00 UTC; v1 stored "2026-12-08".
    const last = utcDayToLocal('2026-12-08', now, -180);
    const d = { ...defaults(), streak: { last, days: 4 } };
    const r = recordSession(d, { drill: 'changes', key: 'A-D', count: 1 }, now);
    expect(r.data.streak.days).toBe(5);
  });
  it('migrates stored v1 data', () => {
    const d = migrate({ v: 1, settings: defaults().settings, bests: { 'A-D': 3 }, chordBest: {}, sessions: [], streak: { last: '2026-12-01', days: 3 } });
    expect(d.v).toBe(2);
    expect(d.streak).toEqual({ last: utcDayToLocal('2026-12-01'), days: 3 });
    expect(migrate({ v: 1, streak: { last: null, days: 0 } }).streak.last).toBeNull();
    expect(today(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
});

describe('streak days are local calendar days', () => {
  it('counts a late-night session on the local day and across DST', () => {
    let d = defaults();
    d = recordSession(d, { drill: 'changes', key: 'A-D', count: 3 }, new Date(2026, 2, 28, 23, 30)).data;
    d = recordSession(d, { drill: 'changes', key: 'A-D', count: 4 }, new Date(2026, 2, 29, 0, 30)).data;
    expect(d.streak.days).toBe(2);
    d = recordSession(d, { drill: 'changes', key: 'A-D', count: 4 }, new Date(2026, 2, 30, 21, 0)).data;
    expect(d.streak.days).toBe(3);
  });
});

describe('number formats', () => {
  it('uses the Turkish decimal comma and percent position', async () => {
    const { lang } = await import('../src/i18n');
    const { fmtFixed, fmtPct } = await import('../src/i18n/format');
    lang.value = 'tr';
    expect(fmtFixed(146.83, 2)).toBe('146,83');
    expect(fmtPct(0.9)).toBe('%90');
    lang.value = 'en';
    expect(fmtFixed(146.83, 2)).toBe('146.83');
    expect(fmtPct(0.9)).toBe('90%');
  });
});

describe('import', () => {
  it('rejects files that are not oscillo progress files instead of resetting', () => {
    expect(() => importJson('{}')).toThrow();
    expect(() => importJson('[1,2]')).toThrow();
    expect(() => importJson('not json')).toThrow();
    expect(() => importJson(JSON.stringify({ v: 99, bests: {}, sessions: [] }))).toThrow();
    expect(importJson(JSON.stringify({ v: 1, bests: { 'A-D': 3 }, sessions: [] })).bests['A-D']).toBe(3);
  });
});
