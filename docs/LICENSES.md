# Licences

Checked on 2026-12-07 by scanning every `package.json` under `node_modules` (398 packages, including the dev-only axe-core added for E2E). The scan found **no GPL, AGPL or LGPL** package, shipped or dev-only.

## Shipped to the browser

These end up in `dist/`. Their licence texts are collected into `public/third-party-licenses.txt` by `scripts/gen-licenses.mjs` (it runs as `prebuild`), so the notice travels with the files, as MIT and OFL-1.1 require. The built site serves it at `third-party-licenses.txt`.

| Package | Version | Licence | Copyright | Where it ends up |
|---|---|---|---|---|
| preact | 11.3.0 | MIT | Jason Miller | main bundle |
| @preact/signals, @preact/signals-core | 2.11.4, 1.14.5 | MIT | Preact Team | main bundle |
| pitchy | 4.1.0 | MIT (npm). The README/GitHub say 0BSD; both are permissive | Ian Johnson | analysis worker |
| fft.js | 4.0.4 | MIT (notice is in the README; there is no LICENSE file) | Fedor Indutny | analysis worker (through pitchy) |
| workbox-window | 7.4.1 | MIT | Google LLC | update-prompt chunk |
| workbox-core, -precaching, -routing, -strategies | 7.4.1 | MIT | Google LLC | generated `sw.js` / `workbox-*.js` |
| @fontsource-variable/geist, geist-mono (Geist fonts) | 5.3.1 | SIL OFL 1.1 | The Geist Project Authors (Vercel) | `assets/*.woff2` (Latin and Latin Extended subsets only) |

Own code: the DSP (`src/dsp/`), audio platform, controllers and UI were written for this project. The headstock and hand drawings come from the project's own design boards (`design/Tuner.dc.html`, `design/Chords.dc.html`).

## Build and test only (not shipped)

| Package | Licence | Note |
|---|---|---|
| vite, @preact/preset-vite, vite-plugin-pwa, vitest | MIT | |
| typescript | Apache-2.0 | |
| @playwright/test | Apache-2.0 | |
| @axe-core/playwright, axe-core | MPL-2.0 | E2E accessibility check only; never bundled. MPL is file-level copyleft and allowed here. |
| lightningcss | MPL-2.0 | Vite's CSS minifier; build tool only. |
| caniuse-lite | CC-BY-4.0 | Browser data used by build tooling. |
| others | MIT, ISC, BSD-2/3-Clause, Apache-2.0, BlueOak-1.0.0, (MIT OR CC0-1.0) | Transitive dev dependencies. |

## Rejected during research (spec §1.10)

pitchfinder (GPL-3.0), aubiojs (wraps the GPL aubio library). Neither is a dependency.

## How to re-check

```sh
node -e 'const fs=require("fs"),p=require("path");const out=new Map();(function w(d){for(const n of fs.readdirSync(d)){if(n[0]===".")continue;const q=p.join(d,n);if(n[0]==="@"){w(q);continue}const j=p.join(q,"package.json");if(fs.existsSync(j)){const k=JSON.parse(fs.readFileSync(j));out.set(k.name+"@"+k.version,JSON.stringify(k.license??k.licenses))}const m=p.join(q,"node_modules");if(fs.existsSync(m))w(m)}})("node_modules");for(const[k,v]of out)if(/GPL/i.test(v))console.log(k,v)'
```

No output means no GPL-family licence.
