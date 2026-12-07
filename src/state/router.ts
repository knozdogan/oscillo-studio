import { signal } from '@preact/signals';

/** Hash routes (spec §10.2): no 404 tricks on Pages, deep links and offline work. */
export const ROUTES = ['mic', 'tune', 'chords', 'practice', 'progression', 'settings'] as const;
export type Route = (typeof ROUTES)[number];

export function parseRoute(hash: string): { route: Route; arg: string | null } {
  const [head, arg] = hash.replace(/^#\/?/, '').split('/');
  const r = (ROUTES as readonly string[]).includes(head) ? (head as Route) : 'tune';
  return { route: r, arg: arg ?? null };
}

const initial = typeof location !== 'undefined' ? parseRoute(location.hash) : { route: 'tune' as Route, arg: null };
export const route = signal<Route>(initial.route);
export const routeArg = signal<string | null>(initial.arg);

export function navigate(r: Route, arg?: string) {
  const h = '#/' + r + (arg ? '/' + arg : '');
  if (location.hash !== h) location.hash = h;
  else { route.value = r; routeArg.value = arg ?? null; }
}

export function initRouter() {
  window.addEventListener('hashchange', () => {
    const p = parseRoute(location.hash);
    route.value = p.route;
    routeArg.value = p.arg;
  });
}
