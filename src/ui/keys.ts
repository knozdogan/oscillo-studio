import { useEffect, useRef } from 'preact/hooks';

/** Keyboard shortcuts (spec §14). Handlers return true when they handled the key. */
type Handler = (e: KeyboardEvent) => boolean | void;
const stack: { current: Handler }[] = [];

export function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** Space must not hijack a focused button or link (it activates them natively). */
export function spaceOnControl(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return !!el && (e.key === ' ' || e.code === 'Space') && (el.tagName === 'BUTTON' || el.tagName === 'A' || el.getAttribute('role') === 'button' || el.getAttribute('role') === 'radio' || el.getAttribute('role') === 'switch' || el.getAttribute('role') === 'tab');
}

/** A printable single character other than Space (WCAG 2.1.4 "character key shortcut"). */
export const isCharacterKey = (e: KeyboardEvent) => e.key.length === 1 && e.key !== ' ';

export function dispatchKey(e: KeyboardEvent, global: Handler, singleKeys = true) {
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || spaceOnControl(e) || e.defaultPrevented) return;
  if (!singleKeys && isCharacterKey(e)) return;
  for (let i = stack.length - 1; i >= 0; i--) if (stack[i].current(e)) { e.preventDefault(); return; }
  if (global(e)) e.preventDefault();
}

/** Registers a screen-level key handler while the component is mounted. */
export function useKeys(fn: Handler) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const entry = { current: (e: KeyboardEvent) => ref.current(e) };
    stack.push(entry);
    return () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); };
  }, []);
}
