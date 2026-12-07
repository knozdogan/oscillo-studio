import { computed, effect, signal } from '@preact/signals';
import { detectLang, lang, type Lang } from '../i18n';
import { load, save, STORAGE_KEY, type Data, type Settings } from '../store/storage';

/** Persisted app data (one versioned localStorage blob, spec §13) as signals. */
export const data = signal<Data>(load());
export const settings = computed(() => data.value.settings);

export function setSettings(p: Partial<Settings>) {
  data.value = { ...data.value, settings: { ...data.value.settings, ...p } };
}
export function setData(fn: (d: Data) => Data) { data.value = fn(data.value); }

let started = false;
/** Wire persistence, language and document attributes. Call once at startup. */
export function initStore() {
  if (started) return;
  started = true;
  lang.value = data.value.settings.lang ?? detectLang();
  effect(() => save(data.value));
  effect(() => {
    document.documentElement.lang = lang.value;
    document.title = 'oscillo';
  });
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) data.value = load(); });
}

export function setLang(l: Lang) {
  lang.value = l;
  setSettings({ lang: l });
}

/** Tuned strings for this browser session only (spec §13 "Tuned strings"). */
const TUNED_KEY = 'oscillo:tuned';
export function loadTuned(): number[] {
  try { const v = JSON.parse(sessionStorage.getItem(TUNED_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : []; } catch { return []; }
}
export function saveTuned(s: Iterable<number>) {
  try { sessionStorage.setItem(TUNED_KEY, JSON.stringify([...s])); } catch { /* private mode */ }
}
