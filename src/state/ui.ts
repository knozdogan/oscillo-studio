import { computed, effect, signal } from '@preact/signals';
import { settings } from './store';

/** Layout and preference signals. One breakpoint for phones (spec §1.3), 1024 for the three-column desktop. */
const mq = (q: string) => {
  const m = typeof matchMedia !== 'undefined' ? matchMedia(q) : null;
  const s = signal(m?.matches ?? false);
  m?.addEventListener('change', () => { s.value = m.matches; });
  return s;
};
export const isMobile = mq('(max-width: 767px)');
export const isTablet = mq('(min-width: 768px) and (max-width: 1023px)');
export const coarsePointer = mq('(pointer: coarse)');
const osReducedMotion = mq('(prefers-reduced-motion: reduce)');
export const reduceMotion = computed(() => osReducedMotion.value || settings.value.reduceMotion);

export const shortcutsOpen = signal(false);
/** Text for the global polite live region. */
export const politeMsg = signal('');
/** Text for the global assertive live region (errors). */
export const alertMsg = signal('');

export function initUi() {
  effect(() => { document.documentElement.classList.toggle('reduce-motion', reduceMotion.value); });
}
