# oscillo: handoff

Read this first. It replaces the design conversation; everything decided there is recorded here or in the linked files.

## What it is

**oscillo** (oscillo.studio) is a free static web app on GitHub Pages for beginner electric guitarists. It has:

- A microphone **tuner** drawn as a realistic headstock.
- A **chord trainer** that listens live and checks the expected strings.
- **Practice** drills: one-minute chord changes, and chord progressions in time with a metronome, with timing feedback.

The UI is English by default with Turkish selectable, and dark-only. No audio leaves the device.

## Sources of truth (in priority order)

1. `design/*.dc.html` + `design/canvas.json`: the approved, interactive design boards.
   - **Live canvas:** https://claude.ai/artifact/6f28YMRM1dssNR3vSv2bvD
   - **File format:** each board is HTML with inline styles. A `class Component extends DCLogic { renderVals() }` script computes the displayed values and holds the exact EN/TR copy. `{{x}}` are template holes; `<sc-for>`/`<sc-if>` are loops and conditionals.
   - **Boards:**

     | Board | Desktop (1280×800) | Mobile (390×844) |
     |---|---|---|
     | Brainstorm / UX flow | Main | — |
     | Tuner | Tuner | MobileTuner |
     | Chords | Chords | MobileChords |
     | One-minute changes | Practice | MobilePractice |
     | Progression | Progression | MobileProgression |
     | Mic access | MicAccess | MobileMicAccess |
     | Settings | Settings | MobileSettings |
     | Components & states (1440×1100) | Components | — |
2. `docs/SPEC.md`: the technical specification, about 20k words, in English.
   - **Topics:** architecture, DSP pipelines and parameters, timing, libraries and licences, build/deploy, PWA, i18n, storage, accessibility, privacy, testing, performance budgets.
   - **Decisions:** §18 lists every design decision; §20 is the phased plan.
   - **Value tags:** every number is tagged [D] design, [S] sourced, [E] engineering starting value or [C] computed.
3. `research_notes/oscillo/*.md`: the raw research behind the spec, with citations.

## Decisions already made by the user (do not re-open)

- **Name:** `oscillo`, lowercase wordmark. The user confirmed it after three naming rounds.
  - **Repo:** `oscillo-studio`, because the GitHub user "oscillo" is taken.
  - **No trademark search has been done yet.**
- **Look:**
  - Dark only: matte charcoal `#121212`/`#1C1C1E`, text `#EDEBE6`. No neon, no glow, no light mode.
  - Fonts: Geist and Geist Mono, self-hosted.
  - Status colours: green `#9AD1AC` for in tune / ringing, amber `#E39A4F` for not yet / muted.
- **Tuner:**
  - A realistic, sharp triangular 6-in-line headstock with the pegs on the LEFT and maple colours. Strings are visible, with no shadow on them.
  - The active peg shows a "roll the key" arrow, plus a "Wrong way? Flip arrow" control.
  - Continue to chords is always visible and becomes the primary button at 6/6.
  - The pitch trail is desktop-only.
- **Chords:**
  - Horizontal neck: string 1 (e) on top, string 6 (E) at the bottom. Labels read "6 · E"; fret headers read "Fret 1…" / "1. perde".
  - Fingers are shown by colour, with a realistic left-hand legend (palm towards the viewer, thumb on the left):
    - index `#7DB3E8`
    - middle `#E3C25B`
    - ring `#D98BB5`
    - pinky `#8F74D6`
  - An optional "Show finger numbers" setting adds numbers to the dots.
  - The big neck is static ("how to play"). Live feedback lives only in the right-hand panel (mini fretboard, meters, score, message).
  - Per-string limits:
    - Strings shadowed by a lower string's harmonic show a "≈ can't check in a strum" state.
    - A "Check string by string" mode checks each string individually.
    - The score counts checkable strings only.
  - Other states: should-be-silent string ringing, and wrong chord.
  - The G chord offers fingering 2·1·3 (default) or 3·2·4.
- **Practice:**
  - Both drills have a 1-bar count-in.
  - One-minute changes ends with a summary ("New best", "Go again", "Next pair") and shows first-run empty states.
  - Progression labels each bar as clean, late, early, missed or wrong chord. Tips use `{chord}` placeholders.
- **Other screens:**
  - Mic access flow: explain → asking → input check → denied (per-browser steps) → no mic.
  - Settings: tuning, A4, input device, channel, gain, sensitivity, latency calibration, click on/off, display options, export/import/reset.
  - EN navigation uses "Practice" (not "Practise"). TR uses "Antrenman".
- **Copy approval:** the user approved all new EN/TR copy in the design.

## Code status (as of 2026-12-07, branch `feat/app-v1`)

v1 is feature-complete on the local branch `feat/app-v1`. It has not been pushed or merged. **Read `docs/STATUS.md` for:**
- test, build and E2E numbers;
- the decisions taken during the build;
- known limitations;
- the exact steps to publish.

**Stack:**
- Vite 8, TypeScript 7, Preact 11 + @preact/signals;
- pitchy (MPM);
- vite-plugin-pwa (prompt mode);
- self-hosted Geist via Fontsource;
- Vitest, and Playwright + axe-core for E2E.

**Commands:**

```sh
npm test            # unit tests
npm run typecheck
npm run build
npm run budgets
npm run e2e
```

**Layout:**

| Path | Contents |
|---|---|
| `src/dsp/`, `src/data/`, `src/store/`, `src/i18n/` | The tested core from before this branch, plus small additions (local-day streaks, import validation, new copy keys) |
| `src/audio/` | Capture worklet, analysis worker (`analyzer.ts` is pure and unit-tested), engine, metronome, reference tone |
| `src/controllers/` | Pure screen logic: tuner, chords, string-by-string, one-minute changes, progression, calibration |
| `src/state/` | Persisted store, hash router, UI signals, PWA update state |
| `src/ui/` | App shell, components (headstock, necks, hand, ruler, trail, metronome, count-in) and the six screens |
| `e2e/`, `scripts/` | Playwright suite and fake-mic fixture generator; budget and licence scripts |
| `.github/workflows/` | `ci.yml` (typecheck, test, build, budgets, E2E) and `deploy.yml` (GitHub Pages, Node 24, `BASE=/oscillo-studio/`) |

**Setup notes that still hold:**
- The worklet is loaded with `?worker&url`.
- There is no SharedArrayBuffer (Pages can't set COOP/COEP).
- The meta CSP allows the same origin only (`style-src 'self'`, no inline styles). It is injected into the production build by `vite.config.ts`, not written in `index.html`.
- `gh` is not installed.

## Open items that need a human

- Create the GitHub repo `oscillo-studio`, push, and enable Pages ("GitHub Actions" source).
- Verify the browser permission steps (Chrome, Safari, Firefox, iOS, Android) on real browsers.
- Record labelled guitar fixtures (spec §16.2) and tune the detector thresholds.
- Run a trademark clearance search for "oscillo" before any commercial use. oscillo.app is an unrelated mic-based watch-timing app.
- Have a native speaker review the Turkish copy added during the v1 build (listed in `docs/STATUS.md`, decision 1).
