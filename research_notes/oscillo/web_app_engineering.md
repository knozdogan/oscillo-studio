# Fretlab web app engineering: stack, delivery, i18n, persistence, a11y, offline, testing

Scope: static SPA on GitHub Pages, AudioWorklet DSP, dark UI only, EN default with TR selectable, local-only progress. Researched 2026-12-07. Source marking: "[fetched]" means I read the page this session. Items under Inferences that cite MDN or spec URLs come from well-established platform behaviour and were not re-fetched this session. Check them against the linked pages before relying on them.

## 1. Framework choice and Vite + TypeScript + AudioWorklet bundling

### Takeaway
Use Vite + TypeScript with either Preact (with `@preact/signals`) or Svelte 5 for the UI shell. Write the 60 fps meters (tuner needle, level meter, strum feedback) as framework-free imperative code that draws on `<canvas>` or sets CSS transforms in a `requestAnimationFrame` loop. Bundle the AudioWorklet with `?worker&url`, not `?url`, because Vite bug #6979 is still open.

### Cited Findings
- Framework runtime sizes, from a TodoMVC-style comparison measured with brotli: Preact vendor 4.39 kB, Solid 3.86 kB, Svelte 1.85 kB, React 36.22 kB. Component code was about 1.2 to 1.9 kB in each. Preact's core is smaller than Solid's, but Solid comes out ahead once hooks are counted — [Carniato, DEV](https://dev.to/this-is-learning/javascript-framework-todomvc-size-comparison-504f) (search snippet; an older benchmark that predates Svelte 5)
- Other blog figures vary: Preact around 3 to 4 kB gzip, React plus ReactDOM around 40 to 45 kB gzip. No reproducible side-by-side hello-world benchmark for Preact, Svelte 5 and Solid exists — [DEV Preact port](https://dev.to/sendotltd/preact-port-same-react-source-code-swap-the-runtime-get-875-kb-gzip-82-series-finale-33i); [tech-insider 2026](https://tech-insider.org/solidjs-vs-react-vs-svelte-2026/) (low-quality secondary sources)
- **Vite bug #6979 is still open** ("paintWorklet broken with production build (`.ts?url`)", labelled bug p3). A `.ts?url` import is treated as a media asset. Small files are inlined as data URIs, and setting `assetsInlineLimit: 0` emits raw TypeScript that the browser cannot run. The `.ts` extension maps to MIME `video/mp2t`. A maintainer said worklets should be handled like workers — [vitejs/vite#6979](https://github.com/vitejs/vite/issues/6979) [fetched]
- Workarounds from that thread:
  - `import url from './processor.ts?worker&url'` followed by `audioWorklet.addModule(url)` works in production builds.
  - One user found that `?worker&url` gave a bogus URL in dev and switched on `import.meta.env.PROD` (`?url` in dev, `?worker&url` in prod).
  - `new URL('./file.ts', import.meta.url)` failed in production with the wrong MIME type.
  - Renaming the file to `.js` also avoids the bug.
  — [vitejs/vite#6979](https://github.com/vitejs/vite/issues/6979) [fetched]
- `?url` on a TypeScript file returns the untranspiled file. Vite issue #9606 is also cited for AudioWorklet — [Lightrun mirror of Vite issue](https://lightrun.com/answers/vitejs-vite-importing-typescript-files-with-url-suffix-result-in-the-file-not-being-transpiled); [Vercel community thread](https://community.vercel.com/t/unable-to-load-a-worklets-module/26486)

### Inferences
- **Recommendation: Preact + signals, or Svelte 5. Not React.** The UI shell is small: tabs, settings, chord cards and a drill list. Either option keeps the framework near 2 to 5 kB compressed. The 60 fps rule is the same for every framework: never re-render a component tree per audio frame. The worklet posts pitch/RMS data through `port.postMessage`, at most about 30 to 60 messages per second, or ideally a shared `Float32Array` ring buffer. A single rAF loop on the main thread reads the latest value and writes `ctx.drawImage`/canvas paths or `el.style.transform`. Framework state updates only for discrete events (chord detected, drill finished) and for throttled text output (see section 6). A meter written in vanilla TS inside a framework component is the practical hybrid.
- Choose Preact if the team knows React and JSX. Choose Svelte 5 for the smallest output and built-in transitions. Solid is equally fast but has a smaller ecosystem.
- A plain vanilla TS app is viable for this size, but i18n re-rendering, settings forms and routing then need hand-written plumbing. The few kB a framework costs is worth it.
- **Recommended worklet pattern**, a consolidation of the #6979 workarounds. Verify it against the Vite version you install:
  ```ts
  // src/audio/engine.ts
  import pitchProcessorUrl from './worklets/pitch-processor.ts?worker&url';
  export async function createEngine(ctx: AudioContext) {
    await ctx.audioWorklet.addModule(pitchProcessorUrl);
    return new AudioWorkletNode(ctx, 'pitch-processor', { numberOfInputs: 1, numberOfOutputs: 0 });
  }
  ```
  - If dev-mode URLs break, branch on `import.meta.env.DEV` and use `?url` in dev.
  - Inside the worklet file, use only `import`s that Vite can bundle into one file. Worklets are module scripts, but bare imports must be resolved at build time.
  - Add a CI smoke test: the production build must load the worklet in Playwright (section 8), because this bug only shows up in production builds.
- Type the worklet global scope with `@types/audioworklet`, or with a `tsconfig.worklet.json` that sets `"lib": ["ES2022"]` plus ambient declarations for `AudioWorkletProcessor`, `registerProcessor`, `sampleRate` and `currentTime`. Keep a separate tsconfig so DOM types do not leak into the worklet.
- **Wasm** (optional, e.g. a Rust/C YIN or MPM pitch detector): import it with `?url` and fetch it on the main thread. Pass the bytes, or a compiled `WebAssembly.Module`, to the worklet through `processorOptions` or `port.postMessage`, because worklet scope has no `fetch`. Compile with `WebAssembly.compile` on the main thread and post the Module. Do not use wasm threads: they need SharedArrayBuffer and therefore COOP/COEP (section 2). Plain JS/TS YIN at a 2048-sample window is cheap enough that wasm is probably unnecessary for a v1.
- Suggested layout:
  ```
  src/
    app/        # shell, router, tabs
    features/   # tuner/, chords/, drills/, settings/
    audio/      # engine.ts, mic.ts, metronome.ts (lookahead scheduler), worklets/*.ts
    dsp/        # pure TS: yin.ts, chroma.ts, onset.ts (no DOM, unit-testable in Node)
    i18n/       # en.json, tr.json, index.ts
    storage/    # schema.ts, migrate.ts, store.ts
    ui/         # meters (canvas), fretboard SVG
  public/       # icons, 404.html (if needed)
  tests/        # unit/, e2e/, fixtures/audio/
  ```
  Keep `dsp/` pure and identical between the worklet and Node tests. The worklet should be a thin adapter that calls the `dsp/` functions.

### Gaps
- No authoritative, current (2026) size benchmark covers Preact, Svelte 5 and Solid. Measure your own build with `rollup-plugin-visualizer` / `vite build --report`.
- #6979 shows no fix version. Whether Vite 7/8 (Rolldown-based) changed worklet handling was not confirmed this session.

## 2. GitHub Pages deployment

### Takeaway
Deploy with the official Actions flow: configure-pages, then upload-pages-artifact, then deploy-pages. Set `base: '/<repo>/'` for a project site, or `'/'` for a user site or custom domain. Use hash routing or a single-view app with in-app tabs. Pages cannot set response headers, so no COOP/COEP. Do not design anything that needs SharedArrayBuffer.

### Cited Findings
- Vite's official GitHub Pages workflow, current version. Settings → Pages → Source: "GitHub Actions" — [Vite static deploy](https://vite.dev/guide/static-deploy) [fetched]:
  ```yaml
  name: Deploy static content to Pages
  on:
    push: { branches: ['main'] }
    workflow_dispatch:
  permissions: { contents: read, pages: write, id-token: write }
  concurrency: { group: 'pages', cancel-in-progress: true }
  jobs:
    deploy:
      environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
        - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7
          with: { node-version: lts/*, cache: 'npm' }
        - run: npm ci
        - run: npm run build
        - uses: actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d # v6
        - uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5
          with: { path: './dist' }
        - id: deployment
          uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5
  ```
- `base` setting: `'/'` (the default) for `https://<user>.github.io/` or a custom domain, `'/<REPO>/'` for `https://<user>.github.io/<REPO>/` — [Vite static deploy](https://vite.dev/guide/static-deploy) [fetched]
- Limits:
  - Published site at most 1 GB.
  - Soft bandwidth limit of 100 GB per month.
  - Deployments time out after 10 minutes.
  - Soft limit of 10 builds per hour, which does not apply to custom Actions workflows.
  - Rate limiting can return HTTP 429.
  — [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- A custom `404.html` in the publishing source is served for nonexistent paths. The docs do not say which HTTP status it is served with — [GitHub Docs: custom 404](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site) [fetched]
- HTTPS: `github.io` sites created after 15 June 2016 are served over HTTPS automatically. "Enforce HTTPS" (Settings → Pages) redirects HTTP to HTTPS. For a custom domain, GitHub runs a DNS check and then provisions a Let's Encrypt certificate. If provisioning stalls, remove the domain and re-save it. Extra A/AAAA/ALIAS/ANAME records on `@` can block certificate generation. Mixed content must be eliminated — [GitHub Docs: HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https) [fetched]
- GitHub Pages cannot set COOP/COEP. The long-running community request remains a request — [community discussion #13309](https://github.com/orgs/community/discussions/13309)
- Workaround: `coi-serviceworker`. A service worker injects COOP/COEP and the page reloads once on the first visit. It requires HTTPS or localhost. The npm file must be copied next to the bundle by hand. COEP can block cross-origin subresources. Verify with `self.crossOriginIsolated` — [gzuidhof/coi-serviceworker](https://github.com/gzuidhof/coi-serviceworker); [stefnotch, DEV](https://dev.to/stefnotch/enabling-coop-coep-without-touching-the-server-2d3n)

### Inferences
- **Avoid needing cross-origin isolation.**
  - AudioWorklet itself does not need it. Only SharedArrayBuffer and wasm threads do, and high-resolution `performance.now()` is also affected.
  - Use `MessagePort` transfers, which are fine at about 50 messages per second.
  - `coi-serviceworker` conflicts with a Workbox PWA service worker, since only one SW can control a scope, and it adds a forced reload. If SAB is ever needed, merge the COOP/COEP header injection into the single Workbox SW with a custom `injectManifest` SW rather than running two.
- **Routing.** Fretlab has three or four top-level views (Tuner, Chords, Drills, Settings), so use hash routing (`#/tuner`). It works on Pages with no 404 tricks, survives refresh and deep links, and works offline from the precached `index.html`. The `404.html` redirect trick (spa-github-pages) serves the deep link with a 404 status first and adds complexity. Not worth it.
- Use a custom domain (optional) to get `base: '/'` and a cleaner PWA scope. Add a `public/CNAME` file, or set the domain in Settings. With the Actions deploy, the Settings value is authoritative. Then enable Enforce HTTPS. HTTPS is needed anyway for `getUserMedia` and service workers.
- **Caching.**
  - Pages serves its own Cache-Control headers, which cannot be configured. Commonly observed as `max-age=600`, but not verified this session.
  - Vite's content-hashed filenames (`assets/*-[hash].js`) make that safe. The precaching service worker (section 3) becomes the real cache layer.
  - Never hand-name files that change without a hash, except `index.html`, `manifest.webmanifest` and `sw.js`.
- Add a `ci.yml` (lint, typecheck, unit, e2e) that runs on PRs, and run deploy only on `main` after CI passes: `needs:`, or `workflow_run`, or a single workflow with a build job then a deploy job.

### Gaps
- The exact current Pages Cache-Control value is not confirmed from an official doc.
- Whether `404.html` is served with status 404 is not stated in GitHub docs.

## 3. PWA and offline

### Takeaway
Use `vite-plugin-pwa` (Workbox `generateSW`) with `registerType: 'prompt'` and an in-app "Update available, reload" toast. Never auto-reload while the mic or metronome is running. Everything, including the worklet JS and any wasm, must be in the precache so tuner, chords and drills work fully offline.

### Cited Findings
- Minimal setup: `VitePWA({ registerType: 'autoUpdate' })` generates the manifest, the SW (via workbox-build) and the registration script. `devOptions: { enabled: true }` enables the SW in dev. Versions before 0.12.2 have an `injectRegister`/autoUpdate bug. Vite requires Node 18/20+ — [vite-plugin-pwa guide](https://vite-pwa-org.netlify.app/guide/) [fetched]
- Prompt for update is the default behaviour (`registerType: 'prompt'`).
  - Call `registerSW` from `virtual:pwa-register` with `onNeedRefresh` (show refresh/cancel) and `onOfflineReady` (show "ready to work offline").
  - Calling the returned `updateSW()` reloads with the new content.
  - A separate guide covers periodic update checks.
  — [vite-plugin-pwa: prompt for update](https://vite-pwa-org.netlify.app/guide/prompt-for-update) [fetched]

### Inferences
- Config sketch:
  ```ts
  // vite.config.ts
  import { defineConfig } from 'vite';
  import { VitePWA } from 'vite-plugin-pwa';
  export default defineConfig({
    base: '/fretlab/',               // or '/' with custom domain
    build: { target: 'es2022' },
    plugins: [VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,wasm,wav}'],
        navigateFallback: 'index.html',   // hash routing makes this mostly moot
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'Fretlab', short_name: 'Fretlab', lang: 'en',
        start_url: '.', scope: '.', display: 'standalone',
        background_color: '#0b0d10', theme_color: '#0b0d10',
        icons: [
          { src: 'icons/192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    })],
  });
  ```
  ```ts
  // src/pwa.ts
  import { registerSW } from 'virtual:pwa-register';
  const updateSW = registerSW({
    onNeedRefresh() { ui.showUpdateToast(() => { if (!audio.isRunning()) updateSW(); else ui.deferUntilStop(updateSW); }); },
    onOfflineReady() { ui.toast(t('pwa.offlineReady')); },
  });
  ```
- Check that the `?worker&url` worklet chunk actually lands in `dist/assets` and matches `globPatterns`. Assert it in CI by grepping the generated `sw.js` precache manifest. Workbox's default maximum file size to precache is 2 MiB (`maximumFileSizeToCacheInBytes`). Raise it if you bundle wasm or audio click samples.
- Audio processing has no network dependency (getUserMedia → AudioContext → worklet), so offline works once assets are cached. Synthesize metronome clicks with an OscillatorNode, or ship small WAVs in the precache.
- iOS:
  - Installation is through Share → Add to Home Screen.
  - Add `<link rel="apple-touch-icon">` and `<meta name="apple-mobile-web-app-capable">`, or rely on the manifest on modern iOS.
  - An installed PWA has its own storage and day counter (section 5).
  - Mic permission in a standalone iOS PWA is historically re-prompted more often than in Safari. This was not verified this session, so test on a device.
  - AudioContext must be created or resumed inside a user gesture (the Start button) on iOS and Chrome.
- Android/Chrome shows an install prompt when the manifest and SW criteria are met. Optionally capture `beforeinstallprompt` for a custom "Install" button. That event is Chromium-only.

### Gaps
- The periodic-update guide was not fetched. Recommended interval polling (e.g. `registration.update()` every hour) is unverified here.
- iOS 26-era standalone-PWA mic permission behaviour is unverified.

## 4. Internationalisation (EN default, TR selectable)

### Takeaway
With about 200 to 400 strings and two locales, hand-rolled typed JSON dictionaries plus native `Intl` (`PluralRules`, `NumberFormat`, `DateTimeFormat`, `RelativeTimeFormat`) are enough and add about 0 kB. Use i18next only if you want its ecosystem. Always call `toLocaleUpperCase/LowerCase` with the active locale, and set `<html lang>` on every switch.

### Cited Findings
- I found no fresh 2026 comparison of i18n libraries this session (see Gaps).

### Inferences
- Detection order:
  1. Saved choice in storage.
  2. Otherwise, the first `navigator.languages` entry whose primary subtag is `tr` or `en`.
  3. Otherwise `en`.
  ```ts
  const SUPPORTED = ['en','tr'] as const; type Locale = typeof SUPPORTED[number];
  export function detect(saved?: Locale): Locale {
    if (saved) return saved;
    for (const tag of navigator.languages ?? [navigator.language]) {
      const base = tag.toLowerCase().split('-')[0];
      if ((SUPPORTED as readonly string[]).includes(base)) return base as Locale;
    }
    return 'en';
  }
  ```
  Note that `tag.toLowerCase()` is safe here because BCP 47 tags are ASCII. Locale-aware casing matters for UI text, not tags. References: [MDN navigator.languages](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/languages)
- On every switch, set `document.documentElement.lang = locale`, update `<title>`, and persist the choice. Screen readers use `lang` for pronunciation. WCAG 3.1.1 Language of Page is Level A. Mark any inline foreign text, such as English chord names inside Turkish UI, with its own `lang` if needed (3.1.2, Level AA) — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- **Turkish dotted/dotless I.** `'i'.toUpperCase()` → `'I'`, which is wrong for TR (should be `'İ'`), and `'I'.toLowerCase()` → `'i'`, also wrong (should be `'ı'`).
  - Use `str.toLocaleUpperCase(locale)` and `str.toLocaleLowerCase(locale)`.
  - CSS `text-transform: uppercase` is correct only if `lang="tr"` is set on an ancestor.
  - For case-insensitive comparison and search, use `Intl.Collator(locale, { sensitivity: 'base' })`, not lowercasing.
  - Do not lowercase translation keys or chord names, e.g. "Bm" must stay "Bm".
  References: [MDN toLocaleUpperCase](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/toLocaleUpperCase)
- **Plurals.** Turkish CLDR plural categories are `one` and `other`. Turkish nouns do not take a plural suffix after numerals ("3 gün", not "3 günler"), so most TR strings need just one form. Still route strings through `new Intl.PluralRules(locale).select(n)` so EN "1 day / 2 days" works. Turkish vowel-harmony suffixes on interpolated values (e.g. "A4'e", "Am'ye") cannot be generated generically. Write sentences so the variable is not suffixed, e.g. "Referans: 440 Hz".
- Use the Turkish decimal comma via `Intl.NumberFormat('tr', { maximumFractionDigits: 1 }).format(440.5)` → "440,5". Never build numbers by string concatenation. Format dates and streak displays with `Intl.DateTimeFormat`.
- Keep note names (C, D, E…) in English letter notation in both locales; Turkish guitar pedagogy generally uses them with optional Do-Re-Mi. Offer a "Do Re Mi" notation preference later, as a product decision.
- Typed dictionary pattern: `en.json` is the source of truth. `type Dict = typeof en`, and `tr.json` is checked against it in CI by a test that compares key sets. Lazy-load `tr.json` with a dynamic `import()` so EN users don't download it (about 5 to 10 kB). Interpolation is a tiny `{name}` replacer.

### Gaps
- No current library-size comparison (i18next about 40 kB minified vs typesafe-i18n vs @formatjs) was fetched. Note that typesafe-i18n's maintenance status should be checked before adopting it.

## 5. Persistence

### Takeaway
The data set is tiny (personal bests per chord pair, 7 sessions, streak, settings), so a single versioned JSON blob in `localStorage` is simplest and synchronous, which avoids a flash of the wrong language or A4 setting on load. Wrap it with a schema version, migrations and a `QuotaExceededError`/unavailable fallback. Call `navigator.storage.persist()` after meaningful use. On Safari, data in the browser tab can be wiped after 7 days of Safari use without interaction. An installed Home Screen app has its own counter, and WebKit says it does not expect that data to be deleted. Offer export/import as a backup.

### Cited Findings
- WebKit's 7-day cap: ITP deletes "all of a website's script-writable storage after seven days of Safari use without user interaction on the site". This covers IndexedDB, LocalStorage, SessionStorage, media keys, and Service Worker registrations and caches. Home Screen web apps "are not part of Safari and thus have their own counter of days of use", and WebKit does not expect their website data to be deleted — [WebKit: Full Third-Party Cookie Blocking and More (2020)](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) [fetched]
- WebKit storage policy (Safari 17+). Further details — [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/) [fetched]:
  - Origin quota is up to 60% of total disk for browser apps (15% for other apps).
  - Overall quota is 80% / 20%.
  - Cross-origin frames get 10% of the main frame's quota.
  - Eviction can follow storage pressure, overall quota overflow, or no user interaction for some time. Whole origins are evicted, least recently used first. Origins with an active page or persistent mode may be excluded.
  - Home Screen web apps have the same quotas as the browser.
  - `navigator.storage.persist()` is granted by heuristics, such as whether the site is opened as a Home Screen web app, and is not guaranteed. Check with `persisted()`.
  - `estimate()` gives usage and quota, where the quota is an upper bound and may be fuzzed.
  - Handle `QuotaExceededError`.

### Inferences
- The 7-day ITP counter counts days of Safari use without interaction. A beginner who skips practice for more than a week in Safari, not installed, can lose streaks and personal bests. Mitigations, in priority order:
  1. Nudge iOS users to Add to Home Screen.
  2. Call `persist()` after the first completed session.
  3. Offer "Export progress" (JSON download) and "Import".
  4. Show a small note in Settings explaining this.
- localStorage vs IndexedDB:
  - localStorage gives sync reads at boot (language, A4, tuning) with no async flash, but has a limit of about 5 MiB per origin (not verified this session) and blocks the main thread on large writes, which is irrelevant at about 10 kB.
  - Move to IndexedDB (e.g. `idb-keyval`, about 600 B) only if you add recorded audio or long histories.
  - A hybrid is valid: settings in localStorage, history in IndexedDB.
- Schema sketch:
  ```ts
  type V1 = { v: 1; settings: { lang: 'en'|'tr'; a4: number; tuning: string; flipArrow: boolean };
              bests: Record<string /* "C>G" */, { cpm: number; at: string }>;
              sessions: { at: string; minutes: number; drills: string[] }[]; // keep last 7
              streak: { count: number; lastDay: string /* YYYY-MM-DD local */ } };
  const KEY = 'fretlab:v'; const CURRENT = 1;
  const migrations: Record<number, (d: any) => any> = { /* 1: d => ({...d, v: 2, settings: {...d.settings, newField: x}}) */ };
  export function load(): V1 {
    let raw: any; try { raw = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { raw = null; }
    if (!raw || typeof raw.v !== 'number') return defaults();
    while (raw.v < CURRENT) raw = migrations[raw.v](raw);
    return validate(raw) ?? defaults();   // e.g. valibot/zod-mini or hand guards
  }
  export function save(d: V1) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* QuotaExceeded / Safari private mode: keep in-memory, warn once */ } }
  ```
- Streak "day" logic: use the user's local calendar date, `Intl.DateTimeFormat('en-CA')` → `YYYY-MM-DD`, not UTC, so a late-night session in Istanbul (UTC+3) counts on the right day. Add a unit test across the DST and timezone boundary.
- Listen to the `storage` event to sync multiple open tabs.

### Gaps
- Whether the 2020 Home Screen exemption language still holds under the 2023+ storage policy is not explicitly restated by WebKit. The 2023 post only says persistence heuristics favour Home Screen apps.
- Chromium and Firefox quota figures were not fetched this session (Chromium is roughly 60% of disk per origin, from background knowledge only).

## 6. Accessibility (WCAG 2.2 AA, dark UI)

### Takeaway
Target WCAG 2.2 AA:
- 4.5:1 text contrast and 3:1 non-text contrast on the dark background.
- 24×24 px minimum targets, which is the AA rule, with 44×44 px as the house standard (that matches AAA 2.5.5 and Apple's HIG).
- A polite, throttled live region for tuner text, never per-frame announcements.
- Full keyboard operation with Space and arrow keys.
- `prefers-reduced-motion` handling.
- Colour plus label or shape for finger colours.
- Text alternatives for fretboard diagrams.

### Cited Findings
- **SC 2.5.8 Target Size (Minimum)**, Level AA: pointer targets at least 24×24 CSS px. Exceptions:
  - spacing (a 24 px circle around each target does not overlap another)
  - equivalent control elsewhere
  - inline in text
  - user-agent controlled
  - essential
  
  2.5.5 Target Size (Enhanced) is 44×44 px (AAA) and is recommended for important controls — [W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) [fetched]

### Inferences
WCAG references below are to the [WCAG 2.2 Recommendation](https://www.w3.org/TR/WCAG22/) and were not re-fetched.
- Contrast:
  - 1.4.3: 4.5:1 for body text, 3:1 for large text (at least 24 px, or at least 18.66 px bold).
  - 1.4.11: 3:1 for UI component boundaries, focus indicators, meter needles and graph lines that convey information.
  - On a near-black background (#0b0d10), avoid pure #fff body text on large surfaces (halation). Use about #e6e8eb, which still exceeds 15:1.
  - Make sure saturated finger colours (e.g. blue #3b82f6) meet 3:1 against the background as non-text graphics. Darker blues and reds often fail. Run a token-level contrast test in CI, e.g. a small Vitest test using a WCAG contrast function over the design-token pairs.
- Focus: 2.4.7 (visible focus) and 2.4.11 Focus Not Obscured (Minimum) (AA, new in 2.2). The bottom tab bar must not cover the focused element: use `scroll-padding-bottom` equal to the tab bar height.
- **Tuner live region.**
  - Put a visually hidden `<div role="status" aria-live="polite" aria-atomic="true">`. Update it only when the state changes (note changes, or the in-tune / flat / sharp bucket changes) and at most about once every 1 to 1.5 s.
  - Never push cents values at frame rate, because screen readers queue and spam them.
  - Example text: "A string, 12 cents flat" → "A string, in tune".
  - Provide a user toggle "Announce tuner changes", and optionally an audible in-tune tone as a non-visual alternative.
  - Use `aria-live="assertive"` only for errors such as "Microphone blocked".
  - The visual meter itself: a `role="meter"` (or `img` with `aria-label`) with `aria-valuenow`, `aria-valuemin="-50"` and `aria-valuemax="50"`, updated throttled.
- **Keyboard.**
  - Space starts and stops the tuner, metronome or drill. Ignore it when focus is on a button or input, where Space has its native role. Let it bubble from `document` only when `activeElement` is body or a non-interactive element.
  - ←/→ change the chord pair or string. ↑/↓ change BPM ±1, Shift ±5.
  - `T`/`C`/`D` switch tabs. Don't steal single keys while typing.
  - Document the shortcuts in a "?" dialog.
  - 2.1.4 Character Key Shortcuts (A) requires single-letter shortcuts to be turn-off-able or remappable, or active only on focus. Modifier-free arrow and Space keys on focused widgets are fine.
  - Bottom tab bar: `role="tablist"` with roving tabindex, or simply `<nav>` with links and `aria-current="page"`. The latter is simpler and robust.
- **Reduced motion.** Under `@media (prefers-reduced-motion: reduce)`, disable needle easing, animated transitions and the metronome's flashing pulse. Keep a static indicator. Avoid flashing more than 3 times per second at large size (2.3.1). A metronome at 200 BPM flashes 3.3 times per second, so use a small dot rather than a full-screen flash.
- **Colour not alone (1.4.1).** Finger dots get colour plus the number (1 to 4) inside the dot. Use T for thumb if used. In-tune, flat and sharp states get colour plus text or an icon plus needle position. Pass/fail in drills gets ✓/✗ plus text.
- **Fretboard diagrams.** Render them as SVG with `role="img"` and an `aria-label` generated from data in the active locale. For example EN "C major: string 5 fret 3 ring finger; string 4 fret 2 middle finger; string 2 fret 1 index finger; strings 3 and 1 open; string 6 muted". TR: "Do majör (C): 5. tel 3. perde yüzük parmağı; …". Optionally add a "Show as text" toggle that renders a table. The "flip arrow" (left-handed or orientation) setting must also flip the description order if it describes spatial layout.
- **Mic permission UX.** Explain before calling `getUserMedia`. Handle the `NotAllowedError` state with recovery instructions, as text rather than colour alone.
- 1.4.10 Reflow (AA): 320 CSS px width without horizontal scrolling, which matters for the fretboard on phones. Allow horizontal scroll of the fretboard only as a 2D-content exception, or rotate it vertically on mobile.

### Gaps
- No empirical source was fetched for a recommended live-region throttle interval. The 1 to 1.5 s figure is a design judgement and should be tested with VoiceOver and NVDA.

## 7. Privacy statement

### Takeaway
Architecturally, no audio leaves the device: mic → AudioContext → worklet, all in-memory, with no network calls. State this plainly in EN and TR. If analytics are added, use cookieless, aggregate-only, opt-in analytics.

### Inferences
- Proposed statement: "Fretlab processes microphone audio only in your browser, in real time. Audio is never recorded, stored, or sent anywhere. Your progress and settings are saved only in this browser's local storage on this device. Clearing site data deletes them. No accounts, no cookies, no tracking." The TR translation is needed.
- Enforce this in code:
  - Add a CSP meta tag, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'">`. Pages cannot send headers, but a meta CSP works for most directives (not `frame-ancestors`).
  - A Playwright test asserts no requests to non-same-origin hosts during a tuner session.
- If analytics are added: self-hostable or cookieless tools (e.g. Plausible, GoatCounter), loaded only after opt-in, counting page views only. Update the CSP `connect-src` and the statement. Under GDPR and KVKK (Turkey), cookieless aggregate analytics usually reduce but don't remove disclosure obligations. Seek legal review; no source for this was fetched.

### Gaps
- No legal source on KVKK or GDPR applicability was fetched.

## 8. Testing strategy and CI

### Takeaway
Use three layers:
1. Vitest unit tests for pure DSP (`dsp/*.ts`) with synthetic signals and short licensed guitar fixtures.
2. Offline-render integration tests that run the real worklet through `OfflineAudioContext` in a browser, via Vitest browser mode or Playwright.
3. Playwright E2E on Chromium using `--use-file-for-fake-audio-capture` to feed WAVs into the mic path, plus WebKit for UI, storage and i18n. WebKit cannot inject a fake audio file.

GuitarSet is CC BY 4.0 (confirmed) and is the safest public fixture source. IDMT-SMT-Guitar's licence was not confirmed. Record your own fixtures for chords on a beginner-typical setup.

### Cited Findings
- **GuitarSet** v1.1.0 on Zenodo has licence **CC BY 4.0**. Files total 8.2 GB:
  - `annotation.zip` 39.1 MB (JAMS)
  - `audio_mono-mic.zip` 656.9 MB
  - `audio_mono-pickup_mix.zip` 683.1 MB
  - `audio_hex-pickup_original.zip` 3.2 GB
  - `audio_hex-pickup_debleeded.zip` 3.6 GB
  
  — [Zenodo 3371780](https://zenodo.org/records/3371780) [fetched]. The recordings were made with a hexaphonic pickup, one channel per string. Cite Xi et al., ISMIR 2018 — [ISMIR 2018 paper](https://ismir2018.ismir.net/doc/pdfs/188_Paper.pdf)
- **IDMT-SMT-Guitar** is on Zenodo (v1.0.0, 17 Jan 2023, open access), but the licence field was not visible in search results. A sibling Fraunhofer IDMT dataset (audio effects) is CC BY-NC-ND 4.0 — [Zenodo 7544110](https://zenodo.org/records/7544110); [Fraunhofer IDMT guitar dataset](https://www.idmt.fraunhofer.de/en/publications/datasets/guitar.html); [IDMT audio effects](https://www.idmt.fraunhofer.de/en/publications/datasets/audio_effects.html)
- Fake mic in Chromium:
  - Launch args `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream` (suppresses the prompt) and `--use-file-for-fake-audio-capture=/abs/path.wav`, plus context `permissions: ['microphone']`, placed under `projects[].use.launchOptions.args`.
  - The WAV loops by default. Append `%noloop` to play it once.
  - One report says some audio features needed `channel: 'chrome'` instead of bundled Chromium. That claim may be dated.
  
  — [QA Wolf docs](https://docs.qawolf.com/qawolf/web-audio-injection); [omarelb](https://omarelb.substack.com/p/til-2-set-up-playwright-with-fake); [maddevs](https://maddevs.io/writeups/testing-web-apps-with-speech-and-image-recognition/); [dkarlovi](https://dkarlovi.github.io/testing-speech-recognition) (secondary or community sources; no official Playwright page)

### Inferences
- **Unit (Vitest, Node).**
  - Synthetic signals: sine at 82.41 Hz (E2) ±N cents; a sawtooth or additive tone with a missing fundamental (harmonic-rich guitar-like signal); white noise at SNR 20/10 dB; a 1.5 s plucked-string signal (Karplus-Strong) with decay; silence.
  - Assertions: the pitch error stays within ±1 cent at 0.5 s steady state; octave-error rate is 0 on low E; latency to first stable estimate is under 100 ms; chord-chroma classification on synthesized triads.
  - Fixtures: cut 1 to 3 s 16-bit mono 48 kHz WAVs from GuitarSet `audio_mono-mic` (or the per-string hex-debleeded audio for single-string tuner ground truth). Keep `tests/fixtures/audio/ATTRIBUTION.md` with the CC BY 4.0 credit. Keep the fixture total under about 5 MB in git, or use Git LFS.
  - Record your own fixtures: a beginner electric guitar through a phone or laptop mic, both clean and amp-through-speaker, open chords plus deliberately muted and buzzing strings. These are what the "live feedback" must handle, and GuitarSet is acoustic guitar.
- **Worklet integration.**
  - Run in a real browser via Vitest browser mode (Playwright provider) or a Playwright test page.
  - Build an `OfflineAudioContext(1, 48000*2, 48000)`, call `audioWorklet.addModule(url)`, feed an `AudioBufferSourceNode` with the fixture, collect the processor's `port` messages, call `startRendering()`, then assert.
  - Deterministic and faster than real time. Run it against the production build (`vite preview`) to catch the #6979 class of bugs.
  - `node-web-audio-api` (a Rust-backed Node implementation) can run some Web Audio graphs in Node. Its AudioWorklet support and parity were not verified this session, so treat it as optional.
- **E2E (Playwright).**
  - Projects: `chromium-fake-mic`, one per fixture WAV with `%noloop` (e.g. tuner shows "A" and "in tune" for `a110_in_tune.wav`, and "flat" for `a110_-20c.wav`). Add `webkit` and `mobile-safari` (device emulation) for layout, bottom tab bar, i18n switch, persistence across reloads, keyboard shortcuts and PWA manifest presence.
  - For WebKit mic tests, stub `navigator.mediaDevices.getUserMedia` with `page.addInitScript` to return a `MediaStreamAudioDestinationNode.stream` fed by an `OscillatorNode` or a decoded fixture buffer. This exercises the same worklet path.
  - Add `@axe-core/playwright` scans per view in both EN and TR.
  - Make sure the test env and the SW interplay are deterministic: block the SW in most tests via `serviceWorkers: 'block'`, and run a dedicated offline test with `context.setOffline(true)` after the first load.
  ```ts
  // playwright.config.ts (sketch)
  import { defineConfig, devices } from '@playwright/test';
  import path from 'node:path';
  const wav = (f: string) => path.resolve('tests/fixtures/audio', f);
  export default defineConfig({
    webServer: { command: 'npm run build && npx vite preview --port 4173', url: 'http://localhost:4173/fretlab/' },
    use: { baseURL: 'http://localhost:4173/fretlab/' },
    projects: [
      { name: 'chromium-mic', use: { ...devices['Desktop Chrome'], permissions: ['microphone'],
          launchOptions: { args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
            `--use-file-for-fake-audio-capture=${wav('a110_in_tune.wav')}`] } } },
      { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
    ],
  });
  ```
- **CI.**
  - In GitHub Actions `ci.yml`: `npm ci`, then `tsc --noEmit`, `eslint`, `vitest run --coverage`, `npx playwright install --with-deps chromium webkit`, and `playwright test`. Upload the Playwright report as an artifact.
  - The deploy workflow (section 2) depends on CI success.
  - Cache `~/.cache/ms-playwright` keyed on the Playwright version.
- **Performance budgets.** These are proposals; enforce them with `size-limit` or a custom check in CI, plus Lighthouse CI on `vite preview`:
  - Initial JS at most 60 kB brotli. Worklet chunk at most 15 kB.
  - Lighthouse performance score at least 95 on mobile emulation. LCP under 1.5 s on desktop.
  - No main-thread long task over 50 ms during an active tuner session. Measure with the PerformanceObserver `longtask` API in an E2E test.
  - Worklet `process()` time under 25% of the render quantum budget (128 frames at 48 kHz is 2.67 ms), so under about 0.7 ms on mid-range mobile. Measure with an offline-render benchmark, or by timing in Chrome's Web Audio perf panel.
  - Meter frame time under 4 ms per rAF.

### Gaps
- The IDMT-SMT-Guitar licence is unconfirmed. Check the Zenodo licence field before use, and treat it as possibly NC/ND, which means no redistribution in a public repo.
- No official Playwright documentation was found for the fake-audio flags (they are Chromium switches). Behaviour with bundled Chromium vs `channel: 'chrome'` should be checked in the actual CI image.
- `node-web-audio-api` AudioWorklet support was not verified this session.
- Firefox has equivalent prefs (`media.navigator.streams.fake`), not researched here. Firefox is optional for this audience.
