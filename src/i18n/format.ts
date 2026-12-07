import { lang } from './index';

/** Locale-aware numbers (spec §12): "146,83" and "%90" in Turkish. */
const loc = () => (lang.value === 'tr' ? 'tr-TR' : 'en-US');
export const fmtFixed = (n: number, digits: number) => new Intl.NumberFormat(loc(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
export const fmtPct = (x: number) => new Intl.NumberFormat(loc(), { style: 'percent', maximumFractionDigits: 0 }).format(x);
export const fmtSigned = (n: number, unit = '') => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + unit;
