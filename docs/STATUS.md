# oscillo: status

Branch `feat/app-v1` (local only: not pushed, no remote, not merged). Last updated 2026-12-07.

## Progress

- [x] Phase A · Plan (`docs/PLAN.md`)
- [x] Phase B · Build: audio platform, controllers, app shell, all six screens
- [x] Phase C · Verify: typecheck, unit tests, build, budgets, Playwright E2E with a fake microphone
- [x] Phase D · Review: races, leaks, a11y (axe, WCAG 2.2 A/AA), CSP/privacy, licences, budgets. Fixes applied, then Phase C re-run.
- [x] Phase E · Release prep: CI and Pages workflows, README, `docs/LICENSES.md`, this file, HANDOFF code status

## Numbers (last run)

| Check | Result |
|---|---|
| `npm run typecheck` (tsgo; includes `e2e/` and configs) | clean |
| `npm test` (Vitest) | **167 passed**, 7 files (103 at the start of this branch) |
| `npm run build` | ok, ~130 ms. 16 precache entries |
| `npm run budgets` (spec §17) | initial JS **45.2 kB** brotli (≤ 60) · worklet **0.5 kB** (≤ 15) · worker **7.2 kB** (≤ 40) · worklet and worker precached · 4 self-hosted variable woff2 (Latin + Latin Ext) |
| `npm run e2e` (Chromium headless shell 1255, desktop 1280×800 and phone 390×844) | **22 passed** (11 tests × 2 viewports) |

The E2E suite (`e2e/app.spec.ts`) checks:
- every route renders with no console errors;
- the EN/TR switch translates the UI, persists over a reload, and `L` toggles it;
- no request leaves the origin;
- with a fake-mic WAV of a synthetic A2 (`scripts/make-fixture.mjs`, Chromium `--use-file-for-fake-audio-capture`), the tuner shows "String 5 · A2" (110.00 Hz). Only the worklet → worker path produces PCM, so this proves the production worklet runs;
- the tuner still listens (and stays on the tuner) when `permissions.query` cannot report the mic;
- the built page carries the strict CSP;
- the production worklet chunk is served same-origin as JavaScript;
- the mic flow reaches the input check;
- `?` opens the shortcuts dialog and Escape closes it;
- axe-core finds no WCAG 2.2 A/AA violations on any screen in its initial state;
- there are no main-thread long tasks (> 50 ms) during an active tuner session.

Playwright cannot observe worklet fetches (`page.on('response')` and Resource Timing both miss them). The "worklet loads" check is therefore the listening state, the A2 reading, and a direct fetch of the built chunk.

## What was built

- **Audio platform** (`src/audio/`):
  - `capture.worklet.ts`: self-contained, hop 256, L/R/both, buffers transferred and recycled.
  - `analysis.worker.ts` + `analyzer.ts`: ring buffer and mode gating.
    - Tuner path: pitchy MPM 4096 every 512.
    - Chord path: 4× decimation + 4096 FFT every ~43 ms, plus the best report in the 80–600 ms window.
    - Also: onsets every hop, string-by-string pre/post spectra, and level/clip.
  - `engine.ts`:
    - getUserMedia with EC/NS/AGC off, verified via `getSettings`;
    - `latencyHint: 'interactive'` and iOS `audioSession = 'play-and-record'`;
    - gain, channel and device selection, `devicechange`, and track-ended fallback to the default mic;
    - error mapping per §3.4;
    - a hidden tab suspends and never auto-resumes;
    - Wake Lock;
    - a generation token plus a shared in-flight start against races.
  - `metronome.ts`: 25 ms / 100 ms lookahead (130 ms on phones), accented square click, beats on the audio clock, heard time via `getOutputTimestamp`.
  - `refTone.ts`.
- **Controllers** (`src/controllers/`, pure and unit-tested):
  - tuner instruction and progress;
  - chord row looks and message priority (§6.6);
  - string-by-string;
  - one-minute changes (counting rule §8.6);
  - progression judging with latency K;
  - calibration.
- **App shell** (`src/ui/`, `src/state/`, `src/styles/`):
  - hash router;
  - top nav on desktop and tablet, bottom tab bar below 768 px;
  - EN/TR (detected on first visit, persisted, `lang` set on `<html>`);
  - gear link to Settings;
  - tokens and self-hosted Geist;
  - skip link, focus-visible rings, 44 px targets, reduced motion (OS or setting);
  - per-screen page titles;
  - live regions;
  - "?" dialog;
  - "Paused · tab hidden" banner;
  - device-lost banner;
  - PWA update toast (prompt mode; hidden while the mic is on).
- **Screens** (desktop and phone layouts from the boards):
  - **Mic access:** explain → asking → input check with a live meter, plus denied (per-browser steps, auto-advance on permission change), no mic, and insecure context.
  - **Tuner:**
    - headstock with pegs on the left, peg states, roll arrow and flip;
    - cents ruler, and the pitch trail (desktop only, frozen under reduced motion);
    - chips with auto/locked string;
    - reference tone;
    - "Continue to chords" becomes primary at 6/6;
    - throttled announcements.
  - **Chords:**
    - all live states: ringing, ≈ shadowed/likely, muted, not heard, should-be-silent ×, and wrong chord;
    - score over checkable strings;
    - message priority;
    - G 2·1·3 / 3·2·4 switch, finger numbers;
    - string by string;
    - a generated text description of each shape for screen readers.
  - **Practice (one-minute changes):**
    - pairs with bests, count-in, and a 60 s audio-clock timer;
    - NOW/NEXT;
    - the counting rule;
    - summary card (new best / time's up / first best);
    - last-7 history, streak and empty states;
    - metronome.
  - **Progression:**
    - 4 progressions, bar timeline with beat dots, count-in;
    - judging with the stored latency, and bar labels;
    - session tiles, tips with `{chord}`;
    - calibration prompt when no latency is stored.
  - **Settings:**
    - all five sections;
    - live input meter;
    - strum-along calibration (12 clicks at 80 BPM through `calibrate()`);
    - manual offset;
    - export / import (rejects foreign files) / two-tap reset;
    - single-key shortcut switch.
- **Keyboard:**
  - Space: listen / start / pause;
  - ← →: chord, pair, progression or string;
  - ↑ ↓: tempo (Shift ±1);
  - 1–6, F, S, L, ? and Esc.
  - Space never hijacks a focused control.

## Decisions taken where the brief was open (spec proposal used where one exists)

1. **Dictionary copy wins over older board copy** (for example sharp = "Too high" / "Çok tiz", done verb = "Leave it").
   - New keys were added to both dictionaries: `start60`, `nut`, `liveShort`, `annIn/annSharp/annFlat`, `rowAria`, `lgSilent`, `neckFret/neckOpen/neckMute/fingerWord`, `deviceLost`, `changesTip`, `shortcutsSwitch(+Help)`.
   - **The Turkish wording of these keys needs a native review.**
2. **Single-key shortcuts can be turned off** (WCAG 2.1.4, spec "a11y.shortcuts").
   - This is a new Settings row under Display & help. No board shows it.
   - Space, arrows and Esc stay active.
3. **Pausing a drill doesn't suspend the AudioContext.**
   - The drill controller stops its clock and the metronome; the mic stays open.
   - Only a hidden tab suspends the context (§3.5).
4. **Session keys:**
   - Practice records sessions under `A-D`-style keys, with count = clean changes.
   - Progression records under `prog-0…3`, with count = clean bars, plus judged bars, median offset and BPM.
   - A progression session is saved when you leave the screen or switch progression, if at least one bar was judged.
5. **Reference tone:** a pill in the tuner's right column ("Play reference tone"; "Reference" on phones). It plays the selected string, or string 6 if none is selected. Analysis is paused while it plays.
6. **The Settings input meter goes live only if the browser already allows the mic.** Settings never triggers a permission prompt.
7. **Accessibility tweaks on top of the boards:**
   - The dimmed NEXT card dims only the neck drawing, not its labels (the boards' 0.7 opacity on the whole card fails contrast).
   - The mobile "1·6" button's accessible name starts with "1·6" (label-in-name).
   - Tuner chips have no `aria-label`; their visible text is the name.
8. **Tablet (768–1023 px):** desktop nav with stacked panels. This is an approximation; no tablet board exists.
9. **The "Timing" tile shows "—"** until a bar with a strum has been judged. Before, it said "On the beat" when every bar was missed.
10. **Strict CSP:** `style-src 'self'` with no `'unsafe-inline'`. All runtime styles go through the CSSOM.
    - The meta CSP is added to `dist/index.html` by a build-only plugin in `vite.config.ts` (the dev server injects inline `<style>`, which the policy would block).
    - A meta CSP can't set `frame-ancestors`, and GitHub Pages can't send headers, so clickjacking protection is not possible on Pages.
11. **Licence notices** ship as `third-party-licenses.txt`. No UI links to it, because no board has a slot for it.

## Code review fixes (2026-12-07)

A review after release prep found ten correctness bugs; each is fixed at its root.

1. **Start re-entry** (Practice, Progression, Settings calibration): `StartGuard` (`src/ui/logic.ts`) ignores a second start while the mic is opening; any existing metronome or run is stopped first; nothing is built after unmount. Test: `tests/ui_logic.test.ts`.
2. **Space on the hidden-tab banner** now resumes before screen handlers run (`dispatchKey(…, first)`, `resumeKey` in `App.tsx`). Test: `tests/ui_logic.test.ts`.
3. **Sensitivity** is sent only when it changes, and `Analyzer.configure` keeps the onset detector for the same level (BPM changes no longer reset onsets). Test: `tests/audio.test.ts`.
4. **CSP** moved from `index.html` to a build-only plugin; `npm run dev` works, and `dist/index.html` has the identical policy. Test: E2E.
5. **Unplugged device:** the Settings device stays preferred; the engine falls back once and switches back only when it reappears (`deviceAction`, `src/audio/input.ts`). Test: `tests/audio.test.ts`.
6. **Channel select:** constraints ask for `channelCount: { ideal: 2 }`; a mono mic is upmixed to L = R. Test: `tests/audio.test.ts`.
7. **Count-in end** comes from the metronome grid (`BeatScheduler.countInEnd`), so the drill no longer starts ~120 ms early on desktop. Test: `tests/metronome.test.ts`.
8. **Reference tone end** no longer sets the engine mode after the Tuner unmounts or after a newer tone started. No automated test (needs real audio output timing); checked by reading.
9. **Permission 'unknown'** on the Tuner tries to listen instead of redirecting to `#/mic`. Test: E2E.
10. **Chords string-by-string** reads tuning and A4 through a ref (no stale closure). No automated test (component closure); checked by reading.

## Second review fixes (2026-12-07)

A second review found nine more bugs; each is fixed at its root.

1. **Settings input meter vs. Tuner:** `engine.start()` now hands out a claim (`engine.claim`), and `engine.release(claim)` stops only if no later `start()` joined the session. The Settings meter releases its claim on leave, so it no longer stops the Tuner's session; leaving mid-start cancels the start. The Tuner joins a start in flight (`status 'starting'`) instead of staying idle. Test: `tests/engine.test.ts`.
2. **Progression timing word** divides on-the-beat bars by the bars that had a strum (missed bars have no offset). Test: `tests/controllers.test.ts`.
3. **Restart while paused** (hidden tab: device change, track ended) is deferred to `resume()`; the context stays suspended and the pause banner stays. Test: `tests/engine.test.ts`.
4. **Restart during a pending start:** the superseded start resolves with the restart's result (a chain of restarts is followed); a start cut short by `stop()` still resolves false. Test: `tests/engine.test.ts`.
5. **Analyzer `reset()`** clears the pitch and level emit times, so a new AudioContext (clock back at 0) gets pitch and level events again. Test: `tests/audio.test.ts`.
6. **"New best"** shows only when the run beat the saved best (`summaryCopy`, `src/ui/logic.ts`). `recordSession` saves the first result per key even if 0; a first 0 run reads "Time's up · Best stays at 0", and the next non-zero run is a new best. Tests: `tests/store_i18n.test.ts`, `tests/ui_logic.test.ts`.
7. **Schema v2:** v1 stored `streak.last` as a UTC day; `today()` is local. The v1→v2 migration (`utcDayToLocal`) maps it to the later of the two possible local days, never after today, so the switch never breaks a running streak (worst case: one day does not add to it). Session dates stay as written; nothing reads them. Test: `tests/store_i18n.test.ts`.
8. **Progression session tempo** is the median `bpm` of the judged bars (`stats().bpm`), not the BPM setting at save time. Test: `tests/controllers.test.ts`.
9. **Wake lock:** one request at a time; a lock granted after release (stop, pause) or while another is held is released at once. Test: `tests/engine.test.ts`.

`tests/engine.test.ts` runs the engine against fake browser globals (AudioContext, getUserMedia, Worker, Wake Lock) with deferred promises, so each race is played out step by step.

## Known gaps and limitations

- **[E] thresholds are untested on real guitars.** These include the pitch gate by sensitivity, onset deltas, chord ringing/weak dB margins, the counting rule (score ≥ 0.8, 3 frames over 0.2 s), and timing windows. The synthetic tests pass, but real recordings (spec §16.2) are needed before the numbers can be trusted.
- **iOS / Safari:**
  - `audioSession` is WebKit-only and was not tested on a device.
  - iOS may still route to the receiver or apply voice processing.
  - The iOS "use headphones" hint from the spec is not shown.
  - Wake Lock needs iOS 18.4 or later.
  - Safari may evict `localStorage` after 7 days without a visit (the Settings note says so).
- **Firefox:** `permissions.query({name: 'microphone'})` may be unsupported. The Tuner then always goes through the mic screen first.
- **Not implemented:**
  - the progression "held" bar case (a chord held over the bar line);
  - the 3+3 headstock (disabled, as the board says);
  - the strumming drill (shown as "Coming later");
  - barre chords.
- **Bluetooth output latency** is only handled by calibration (the warning text is shown).
- **Single-instance assumption:** two tabs open at once both use the mic. `storage` events keep their data in sync, but both write.
- **Long tasks:** the check covers only the tuner. The chord path's main-thread cost was not profiled on a phone. Worker timing (`stat` messages) is emitted but not shown anywhere.
- **E2E browsers:** E2E runs only on Chromium. WebKit and Firefox were not installed or run.
- **GitHub Actions versions** (`checkout@v4`, `setup-node@v4`, `configure-pages@v5`, `upload-pages-artifact@v3`, `deploy-pages@v4`): check them against the current majors when the repo is created.

## Human steps to ship

1. **Create the GitHub repository** `oscillo-studio` (public or private with Pages enabled).
2. **Add the remote and push** from this folder:
   ```sh
   git remote add origin git@github.com:<user>/oscillo-studio.git
   git push -u origin feat/app-v1
   git push origin main
   ```
   Then open a PR from `feat/app-v1` to `main`, let CI run, and merge it.
3. **Enable Pages:** Settings ▸ Pages ▸ Source: **GitHub Actions**. The `Deploy to GitHub Pages` workflow publishes on every push to `main`, to `https://<user>.github.io/oscillo-studio/`. For oscillo.studio, set `BASE: /` in `deploy.yml` and configure the custom domain.
4. **Verify the browser permission steps** on real browsers: Chrome, Safari macOS, Firefox, iOS Safari and Android Chrome. Check the denied → allow → auto-advance path and that the step text matches each browser's current UI.
5. **Record labelled guitar fixtures** (spec §16.2): open strings, each chord clean, muted and wrong, at quiet and loud levels, on a USB interface and on a laptop mic. Then tune the [E] thresholds against them.
6. **Run a trademark clearance search** for "oscillo" before any commercial use. oscillo.app is an unrelated, mic-based watch-timing app.
7. **Have a native speaker review** the Turkish copy, especially the keys added in this branch (decision 1).
