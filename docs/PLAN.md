# oscillo v1: build plan

Scope: take the tested DSP core (`src/dsp`, `src/data`, `src/store`, `src/i18n`) to a shippable v1. Product decisions are fixed in `docs/HANDOFF.md`; the design boards in `design/` are the pixel source of truth; numbers come from `docs/SPEC.md`.

## Data flow

```
mic ─► MediaStreamSource ─► GainNode (input gain) ─► AudioWorkletNode "capture" ─► GainNode(0) ─► destination
                                                        │ every 256 samples: {samples: Float32Array, frame}  (transfer)
                                                        ▼ MessageChannel port (worklet → worker, PCM never touches main)
                                              analysis.worker.ts ─► Analyzer (pure, tested in Node)
                                                ring buffer 65536 · modes idle / tuner / chord / sbs / onset
                                                tuner : pitchy MPM 4096 every 512 → TunerTracker
                                                chord : ×4 decimation + 4096 FFT every ~43 ms → checkChord (+ best 80–600 ms after onset)
                                                onset : 1024-point spectral flux every hop → OnsetDetector
                                                sbs   : pre/post onset spectra → checkSingleString
                                                level : rms / peak / clip (≈30 Hz)
                                                        │ postMessage (WorkerToMain)
                                                        ▼
main thread: engine.ts (signals) ─► controllers (pure) ─► Preact screens (signals)
             metronome.ts (25 ms timer, 100 ms lookahead, osc.start(t)) ─► destination; beat times on the audio clock
```

## Modules

| Module | Role | Tests |
|---|---|---|
| `src/audio/protocol.ts` | message types | type-checked |
| `src/audio/capture.worklet.ts` | self-contained worklet: hop 256, channel L/R/sum, frame stamp, buffer recycling | build smoke (E2E) |
| `src/audio/ring.ts` | ring buffer with absolute-frame reads | unit |
| `src/audio/analyzer.ts` | all worker DSP, mode gating, throttling | unit with synthetic plucks (tuner A2 → string 5, chord C, onset, sbs) |
| `src/audio/analysis.worker.ts` | thin adapter: port in, events out | E2E |
| `src/audio/micErrors.ts` | error → UI state mapping (spec §3.4) | unit |
| `src/audio/engine.ts` | getUserMedia (EC/NS/AGC false), settings check, audioSession, AudioContext, graph, devices, devicechange, visibility, Wake Lock | E2E fake mic |
| `src/audio/metronome.ts` | `BeatScheduler` (pure) + `Metronome` (Web Audio clicks, heard-time sync) | unit (fake clock) |
| `src/audio/refTone.ts` | harmonic reference tone | manual |
| `src/controllers/tuner.ts` | status/instruction text, done tracking, announcer throttle | unit |
| `src/controllers/chords.ts` | live row model, message priority §6.6, score word | unit |
| `src/controllers/sbs.ts` | string-by-string sequencer, 6 s timeout, summary | unit |
| `src/controllers/changes.ts` | one-minute changes: count-in, audio-clock timer, counting rule §8.6 | unit with synthetic report/onset streams |
| `src/controllers/progression.ts` | bars, judgeBar with latency K, wrong-chord verdict, tiles, tips | unit |
| `src/controllers/calibration.ts` | strum-along run on top of `calibrate()` | unit |
| `src/state/*` | persisted data/settings signals, router, mic status, PWA | unit (router) |
| `src/ui/*` | shell, nav, tab bar, components, six screens | E2E |

## Work breakdown (spec §20)

| # | Phase | Items | Acceptance |
|---|---|---|---|
| 1 | Foundations + audio platform | tokens.css, fonts (latin + latin-ext only), shell, hash router, EN/TR, worklet, worker, engine, mic flow, visibility banner, Wake Lock | typecheck/test/build green; production worklet loads; fake-mic E2E sees levels |
| 2 | Tuner | headstock SVG (pegs left, roll arrow, flip), ruler, trail (desktop), chips (auto/locked), instruction, Continue at 6/6, ref tone, throttled aria-live | unit: A2 synth → string 5; E2E: fake A2 WAV shows "String 5 · A" |
| 3 | Chords | list, static neck + finger colours/numbers, hand legend, G variant, live panel (all states), score over checkable strings, message priority, string-by-string | unit: priority + sbs; E2E: route renders |
| 4 | One-minute changes | pairs/bests, count-in, 60 s audio-clock timer, NOW/NEXT, counting rule, summary, history/streak/empty states, metronome | unit: synthetic stream counts exactly |
| 5 | Metronome, calibration, progression | lookahead scheduler, visual sync, calibration in Settings, bar judging with K, labels, tiles, tips, calibration prompt | unit: scheduler, judging, calibration |
| 6 | PWA, a11y, polish | prompt-mode update toast (never during mic session), shortcuts + "?" dialog, focus/reduced motion, export/import/reset, Settings | E2E: routes, EN/TR, no cross-origin requests |

Release prep: CI + Pages workflows, README, LICENSES, STATUS, HANDOFF code status.
