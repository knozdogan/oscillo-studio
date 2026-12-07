import { computed, signal } from '@preact/signals';
import { en, type Key } from './en';
export type { Key } from './en';
import { tr } from './tr';

export type Lang = 'en' | 'tr';
export const DICTS = { en, tr };

export function detectLang(langs: readonly string[] = globalThis.navigator?.languages ?? []): Lang {
  return langs.some((l) => l.toLowerCase().startsWith('tr')) ? 'tr' : 'en';
}

export const lang = signal<Lang>('en');
export const dict = computed(() => DICTS[lang.value]);

/** Translate with {name} placeholders. Turkish suffixes are avoided by phrasing (spec §12). */
export function t(key: Key, vars?: Record<string, string | number>): string {
  let s: string = dict.value[key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
  return s;
}

/** Locale-aware upper-casing (Turkish dotted/dotless i). */
export const upper = (s: string) => s.toLocaleUpperCase(lang.value === 'tr' ? 'tr-TR' : 'en-US');
