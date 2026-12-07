/** One versioned JSON blob in localStorage (technical spec §13). The key is permanent. */
export const STORAGE_KEY = 'oscillo:v';
export const SCHEMA_VERSION = 1;

export interface Settings {
  lang: 'en' | 'tr' | null;
  tuning: 0 | 1 | 2;
  a4: number;
  flipArrow: boolean;
  fingerNumbers: boolean;
  reduceMotion: boolean;
  gAlt: boolean;
  deviceId: string | null;
  channel: 0 | 1 | 2;
  gainDb: number;
  sensitivity: 0 | 1 | 2;
  latencyMs: number | null;
  clickSound: boolean;
  bpm: number;
  /** Single-character shortcuts (WCAG 2.1.4: must be possible to turn off). */
  shortcuts: boolean;
}

export interface Session {
  date: string; drill: 'changes' | 'progression'; key: string; count: number;
  /** Progression only: judged bars, median offset (ms) and tempo. */
  judged?: number; medianOffsetMs?: number; bpm?: number;
}

export interface Data {
  v: number;
  settings: Settings;
  bests: Record<string, number>;
  chordBest: Record<string, number>;
  sessions: Session[];
  streak: { last: string | null; days: number };
}

export const defaults = (): Data => ({
  v: SCHEMA_VERSION,
  settings: { lang: null, tuning: 0, a4: 440, flipArrow: false, fingerNumbers: false, reduceMotion: false, gAlt: false, deviceId: null, channel: 2, gainDb: 0, sensitivity: 1, latencyMs: null, clickSound: true, bpm: 70, shortcuts: true },
  bests: {}, chordBest: {}, sessions: [], streak: { last: null, days: 0 }
});

type Migration = (d: any) => any;
/** migrations[n] upgrades version n to n+1. */
export const migrations: Record<number, Migration> = {
  0: (d) => ({ ...defaults(), ...d, settings: { ...defaults().settings, ...(d.settings ?? {}) }, v: 1 })
};

export function migrate(raw: unknown): Data {
  if (!raw || typeof raw !== 'object') return defaults();
  let d: any = raw;
  let v = typeof d.v === 'number' ? d.v : 0;
  if (v > SCHEMA_VERSION) return defaults();
  while (v < SCHEMA_VERSION) { d = migrations[v](d); v = d.v; }
  const base = defaults();
  return { ...base, ...d, settings: { ...base.settings, ...d.settings }, streak: { ...base.streak, ...d.streak } };
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function load(kv: KV | undefined = globalThis.localStorage): Data {
  try { return migrate(JSON.parse(kv?.getItem(STORAGE_KEY) ?? 'null')); } catch { return defaults(); }
}

export function save(d: Data, kv: KV | undefined = globalThis.localStorage) {
  try { kv?.setItem(STORAGE_KEY, JSON.stringify(d)); } catch { /* quota or private mode: keep in memory */ }
}

/** Local calendar day YYYY-MM-DD (spec §13: a late-night session counts on the user's own day). */
export const today = (now = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
};

/** Streak shown today: kept if the last session was today or yesterday, else 0. */
export function currentStreak(d: Data, now = new Date()): number {
  const y = new Date(now); y.setDate(y.getDate() - 1);
  return d.streak.last === today(now) || d.streak.last === today(y) ? d.streak.days : 0;
}

/** Record a finished session; updates streak and returns whether it is a new best. */
export function recordSession(d: Data, s: Omit<Session, 'date'>, now = new Date()): { data: Data; newBest: boolean } {
  const date = today(now);
  const prevBest = d.bests[s.key] ?? 0;
  const newBest = s.count > prevBest;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  const yesterday = today(y);
  const streak = d.streak.last === date ? d.streak : { last: date, days: d.streak.last === yesterday ? d.streak.days + 1 : 1 };
  return {
    newBest,
    data: { ...d, bests: newBest ? { ...d.bests, [s.key]: s.count } : d.bests, sessions: [...d.sessions, { ...s, date }].slice(-200), streak }
  };
}

export function exportJson(d: Data): string { return JSON.stringify(d, null, 2); }
/** Parses an exported progress file. Throws on anything that is not one (never silently resets data). */
export function importJson(text: string): Data {
  const raw = JSON.parse(text);
  const ok = raw && typeof raw === 'object' && typeof raw.v === 'number' && raw.v <= SCHEMA_VERSION && raw.bests && typeof raw.bests === 'object' && Array.isArray(raw.sessions);
  if (!ok) throw new Error('Not an oscillo progress file');
  return migrate(raw);
}
