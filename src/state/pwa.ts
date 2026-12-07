import { signal } from '@preact/signals';

/** PWA update prompt (spec §11): never interrupts an active mic session. */
export const needRefresh = signal(false);
let update: ((reload?: boolean) => Promise<void>) | null = null;

export async function initPwa() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    update = registerSW({ onNeedRefresh() { needRefresh.value = true; } });
  } catch { /* SW unsupported */ }
}

export function applyUpdate() { void update?.(true); }
export function dismissUpdate() { needRefresh.value = false; }
