# Monophonic pitch detection for the fretlab browser guitar tuner

Scope: choosing and tuning a pitch detector plus post-processing for a static JS tuner. The tuner covers E2 82.41, A2 110, D3 146.83, G3 196, B3 246.94 and E4 329.63 Hz, plus Drop D and half-step-down tunings. Its display is a ±50 cent ruler, a 4 s trail and an in-tune band of ±5 cents. Researched 2026-12-07.

Source-quality note: items marked "(derived)" are my own arithmetic from first principles, not from a source. Items marked "(paper, not re-read this session)" come from well-known papers whose PDFs I could not open in this session. The McLeod paper host failed with an SSL error.

---

## 1. Algorithm comparison: YIN vs MPM/NSDF vs plain ACF vs HPS/cepstrum vs neural

### Takeaway
Use a time-domain lag method with parabolic interpolation, either MPM/NSDF (pitchy) or YIN. Both reach sub-cent precision on clean guitar input at around 1 ms CPU per frame in JS. Their octave-error control comes from "first peak above k·max" (MPM, k≈0.9) or "first dip below an absolute threshold" (YIN, ≈0.1–0.15). Plain FFT peak picking and HPS are too coarse at 82 Hz unless used with very long windows. Neural models (CREPE/SPICE) are more robust in noise but quantize to 20-cent bins (CREPE) or 32 ms hops (SPICE). They are heavy, and there is no maintained browser package. They are not worth it for a 6-string tuner.

### Cited Findings
- **YIN** (de Cheveigné & Kawahara, JASA 2002) is "based on the well-known autocorrelation method with a number of modifications that combine to prevent errors". Its error rates are about 3× lower than the best competing methods on a laryngograph-labelled speech database. — [YIN paper PDF](https://cagnazzo.wp.imt.fr/files/2013/05/2002_JASA_YIN.pdf)
- A gross-error table in a 2003 follow-up gives plain ACF 5.0%, normalized ACF 4.8%, cross-correlation 4.5% and YIN 1.03%. This is speech data, not guitar. — [de Cheveigné & Kawahara, Eurospeech 2003](https://www.isca-archive.org/eurospeech_2003/cheveigne03_eurospeech.pdf) (via search snippet)
- The YIN steps are difference function, cumulative mean normalized difference (CMND), absolute threshold (paper default 0.1), parabolic interpolation and best local estimate. (paper, not re-read this session) — [YIN paper PDF](https://cagnazzo.wp.imt.fr/files/2013/05/2002_JASA_YIN.pdf)
- **MPM (McLeod & Wyvill 2005, "A Smarter Way to Find Pitch")** as implemented in pitchy works as follows:
  - NSDF n'(τ) = 2r'(τ)/m'(τ), with the autocorrelation computed by FFT on input zero-padded to the next power of two ≥ 2N.
  - "Key maxima" are the highest peak between each positive-going and the next negative-going zero crossing.
  - It picks the first key maximum ≥ clarityThreshold × the global max. The default k is 0.9, and the docs say 0.8–1 is the suitable range.
  - The chosen peak is refined by parabolic interpolation. The interpolated peak height is returned as "clarity" (0–1).
  - Source: [pitchy source](https://raw.githubusercontent.com/ianprime0509/pitchy/main/index.js)
- A web tuner author (29a.ch) implemented the McLeod approach and reported these points:
  - The FFT-peak approach was abandoned. At 48 kHz with an 8192-sample FFT the resolution is ≈5.9 Hz, which is "a fraction of a semitone" at low E.
  - With autocorrelation the period of 82 Hz is ≈585 samples, and a 1-sample error gives ≈82.19 Hz. Parabolic interpolation is needed to reach the target of ≈1 cent.
  - FFT-based autocorrelation was 10–100× faster than the O(n²) version. It runs in a Web Worker and works on an old Galaxy S7.
  - Source: [Jonas Wagner, 29a.ch guitar tuner](https://29a.ch/2020/04/15/guitar-tuner)
- pitchfinder README:
  - YIN has "the best balance of accuracy and speed" but "occasionally provides values that are wildly incorrect".
  - McLeod works well, and some users report better results on low frequencies.
  - AMDF is slow and accurate only to about ±2%.
  - DynamicWavelet is fast but bad at low frequencies.
  - Source: [pitchfinder README](https://github.com/peterkhayes/pitchfinder)
- SPICE paper: "time-domain autocorrelation methods are prone to octave errors, and YIN was designed to avoid them." — [SPICE, arXiv 1910.11664](https://ar5iv.labs.arxiv.org/html/1910.11664)
- **CREPE**: 1024-sample frames at 16 kHz, 360 output bins of 20 cents each from C1 (32.70 Hz) to B7 (1975.5 Hz), 10 ms default hop, optional Viterbi smoothing, MIT license. — [CREPE paper](https://ar5iv.labs.arxiv.org/html/1802.06182), [marl/crepe](https://github.com/marl/crepe)
- CREPE raw pitch accuracy (RPA) at 50 / 25 / 10 cents:

  | Dataset | CREPE | pYIN | SWIPE |
  |---|---|---|---|
  | RWC-synth | 0.999 / 0.999 / 0.995 | 0.990 / 0.972 / 0.908 | 0.963 / 0.949 / 0.833 |
  | MDB-stem-synth | 0.967 / 0.953 / 0.909 | 0.919 / 0.890 / 0.826 | — |

  - CREPE was best below 10 dB SNR for white, pink and pub noise.
  - Under brown (low-frequency) noise, pYIN was almost unaffected while CREPE was not.
  - Source: [CREPE paper](https://ar5iv.labs.arxiv.org/html/1802.06182)
- **SPICE**:
  - Model size: 2.38M parameters, or 180k for the slimmed version. For comparison, CREPE tiny has 487k and CREPE full has 22.2M.
  - Input: CQT with 24 bins per octave from C1, at 16 kHz with a 512-sample hop (≈32 ms).
  - RPA on MIR-1k: SPICE 90.6%, CREPE tiny 90.7%, CREPE full 90.1%, SWIPE 86.6%. On MDB-stem-synth: SPICE 89.1%, CREPE 92.7–93.1%.
  - Released on TF Hub (tfhub.dev/google/spice/1). The paper does not mention a TF.js port.
  - Source: [SPICE paper](https://ar5iv.labs.arxiv.org/html/1910.11664), [Google blog](https://research.google/blog/spice-self-supervised-pitch-estimation/)
- **basic-pitch** (Spotify) is published on npm as `@spotify/basic-pitch` 1.0.1 (Aug 2022), Apache-2.0, 1.76 MB unpacked. The TS repo was last pushed May 2023. — [npm registry](https://registry.npmjs.org/@spotify/basic-pitch), [spotify/basic-pitch-ts](https://github.com/spotify/basic-pitch-ts)

### Inferences
**Octave errors on guitar.** The low E string often has a 2nd harmonic stronger than its fundamental, and laptop and phone mics roll off the fundamental. Each method fails differently:
- An FFT-max or HPS-light approach reports E3 (164.8 Hz).
- Plain ACF tends to pick the τ = 2T peak (sub-octave), or the T/2 peak if not normalized.
- MPM's "first key max ≥ 0.9·max" and YIN's "first dip below threshold" both favour the shortest true period. They resist the 2nd-harmonic problem because harmonic strength does not move the period peak in the lag domain. The remaining risk is that with heavy high-pass filtering (phone mic) the T/2 peak can approach the T peak. That is why k should not be lowered much below 0.85, and why the string-range prior in section 3 matters.

**Accuracy.** Time-domain methods with interpolation give well under 1 cent of bias on steady guitar tones (see section 2). CREPE's raw output is binned at 20 cents. The paper reaches finer estimates by weighted averaging around the peak bin, but it adds no precision a tuner needs over MPM/YIN.

**CPU cost.**
- MPM via FFT on a 4096-sample buffer means two real FFTs of size 8192 per frame. In JS that is roughly sub-millisecond to a few ms on a laptop (from the 29a.ch experience).
- YIN's difference function is O(N·τmax) unless FFT-accelerated, e.g. aubio's "yinfft".
- CREPE full (22M params) per 10 ms frame is far heavier and needs TF.js with WebGL/WebGPU, so it is not AudioWorklet-friendly.

**HPS/cepstrum.** Needs long FFTs (≥16k samples ≈ 340 ms at 48 kHz for ≈3 Hz bins) plus interpolation to approach 1 cent at 82 Hz. Cepstrum also has poor quefrency resolution at short lags (high notes). Use it at most as an octave-check vote, not as the primary estimator.

**Recommendation.** MPM (pitchy or a ~150-line in-house port) as primary, with YIN as an alternative. Both are fine. MPM's clarity value maps directly to a UI confidence gate.

### Gaps
- No published benchmark of YIN vs MPM in cents on real electric-guitar DI or mic recordings was found. The paper numbers above are speech, singing or synthetic data.
- No measured JS per-frame CPU timings for pitchy/pitchfinder were found. Benchmark in-app with `performance.now()` inside the worker or worklet.

---

## 2. Window/buffer size, hop, interpolation, and precision for ±1 cent

### Takeaway
At 48 kHz, low E has a period of ≈582 samples. Drop D low D and half-step-down Eb2 reach 654 and 617 samples. Use a 4096-sample analysis buffer (≈85 ms, ≈7 periods of E2) for stable low-string readings, or 2048 (≈43 ms, ≈3.5 periods) as a minimum. Use a 512–1024-sample hop (≈10–21 ms). Parabolic interpolation is mandatory: without it, quantization error is about ±1.5 cents at E2 and about ±6 cents at E4.

### Cited Findings
- 1 sample of lag error at an 82 Hz period (≈585 samples at 48 kHz) shifts the estimate to ≈82.19 Hz, about 4 cents. Parabolic interpolation over three neighbouring ACF values fixes this. — [29a.ch](https://29a.ch/2020/04/15/guitar-tuner)
- An FFT bin of 48000/8192 ≈ 5.9 Hz is far too coarse for tuning. — [29a.ch](https://29a.ch/2020/04/15/guitar-tuner)
- pitchy requires the `findPitch` input length to equal the `inputLength` given at construction. It zero-pads to the next power of two ≥ 2N for linear (non-circular) autocorrelation. — [pitchy source](https://raw.githubusercontent.com/ianprime0509/pitchy/main/index.js)
- chordbook/tuner (built on pitchy) defaults: `bufferSize` 8192, `updateInterval` 50 ms, `sampleRate` 44100, `clarityThreshold` 0.9, range 27.5–4186 Hz with low/high-pass filters. — [chordbook/tuner](https://github.com/chordbook/tuner)
- pitchfinder's McLeod defaults to `bufferSize` 1024 with `cutoff` 0.93. All its detectors default to `sampleRate` 44100. — [pitchfinder](https://github.com/peterkhayes/pitchfinder)
- CREPE uses 1024 samples at 16 kHz, i.e. 64 ms frames. — [CREPE paper](https://ar5iv.labs.arxiv.org/html/1802.06182)

### Inferences (derived numbers)
Period in samples, from f = A4 · 2^((n−69)/12) with A4 = 440:

| Note | Hz | @44.1k | @48k |
|---|---|---|---|
| C#2 (Drop D half-step down) | 69.30 | 636.4 | 692.6 |
| D2 (Drop D) | 73.42 | 600.7 | 653.8 |
| Eb2 | 77.78 | 567.0 | 617.1 |
| E2 | 82.41 | 535.1 | 582.4 |
| A2 | 110.0 | 400.9 | 436.4 |
| E4 | 329.63 | 133.8 | 145.6 |

- **Precision.** 1 cent is a factor of 2^(1/1200) = 1.000578, so the lag must be correct to 0.0578% of the period. That is 0.34 samples at E2/48k and 0.084 samples at E4/48k. In Hz, 1 cent is 0.048 Hz at E2 and 0.19 Hz at E4.
- **Integer-lag quantization.** Rounding to the nearest lag (max error 0.5 samples) gives up to ≈1.5 cents at E2 and ≈5.9 cents at E4 (48 kHz). That alone would break the ±5-cent in-tune band on high E. With parabolic (or Gaussian) interpolation the bias on a clean periodic signal is typically well below 0.1 sample.
- **Window and periods.**
  - YIN needs an integration window W plus τmax. With τmax at 65 Hz (≈738 samples at 48 kHz), a 2048 buffer leaves W ≈ 1310 (≈2.2 periods).
  - MPM's NSDF normalizes by the overlap m'(τ). For a lag of τ in an N-sample buffer only N−τ samples overlap, so a buffer of only 2 periods gives a noisy peak at τ = T.
  - Recommended: ≥4 periods of the lowest target, i.e. 4096 samples at 44.1/48 kHz, because 4×692 = 2768.
  - At 4096 / 48 kHz (85 ms), the window-induced display latency is about half the window (≈43 ms) plus the hop. That is acceptable for a tuner.
- **Adaptive window (optional).** Once the string is known (e.g. ≥ A2), drop to 2048 for faster response on the high strings. Keep 4096 for E2, D2 and Eb2.
- **Hop.** AudioWorklet render quanta are 128 frames. Accumulate into a ring buffer and analyse every 4–8 quanta (512–1024 samples ≈ 10.7–21.3 ms at 48 kHz), giving ≈47–94 analyses/s. The 4 s pitch trail then holds about 190–375 points. Throttle UI posting to rAF (60 Hz).
- **Sample rate.** Don't force 44.1k. Read `AudioContext.sampleRate`, which is often 48000 on modern devices, and pass it to the detector.

### Gaps
- I could not open the MPM paper to confirm its stated minimum number of periods. Often quoted as "two periods", but unverified here.
- No measured interpolation bias for pitchy on guitar was found.

---

## 3. Thresholds, gating, smoothing, note-hold, auto string detection, Drop D

### Takeaway
Gate on RMS first, then on clarity (MPM ≥ 0.9, or ≥ 0.85 on noisy mics), then on range: 60–1400 Hz, or a tighter 65–350 Hz for the fundamentals of the six strings. Skip the first ≈50–100 ms after an onset. Smooth with a short median (5 frames) followed by EMA or a Kalman filter. Hold the last reading for ≈1–2 s after the signal drops out. Choose the target string by nearest-in-cents within the selected tuning, with a 2–3 consecutive-frame switch rule plus hysteresis.

### Cited Findings
- pitchy:
  - `clarityThreshold` defaults to 0.9 (range 0–1, suitable 0.8–1). Low clarity indicates noise rather than pitch.
  - `minVolumeDecibels` sets the gate as `minVolumeAbsolute = maxInputAmplitude·10^(dB/10)`, compared against RMS.
  - `[0, 0]` is returned when the input is below the volume gate or no key maximum exists.
  - Source: [pitchy source](https://raw.githubusercontent.com/ianprime0509/pitchy/main/index.js), [pitchy README](https://github.com/ianprime0509/pitchy)
- chordbook/tuner uses clarityThreshold 0.9 by default, and band-limits the input with lowpass/highpass filters to the min/max frequency. — [chordbook/tuner](https://github.com/chordbook/tuner)
- 29a.ch:
  - Spectral subtraction and simple filters "mainly helped with 50/60 Hz hum" and otherwise did poorly.
  - The better approach was "onset locking": use the high-SNR period right after the pluck for an initial guess, then narrow the autocorrelation search window around it and smooth with a simple Kalman filter.
  - A MacBook mic "barely works", and fan noise can cause complete failure. Electric guitar through an audio interface works well.
  - Source: [29a.ch](https://29a.ch/2020/04/15/guitar-tuner)
- YIN's probability or aperiodicity value can suppress estimates. pitchfinder YIN has a `probabilityThreshold`, and McLeod has `cutoff` 0.93. — [pitchfinder](https://github.com/peterkhayes/pitchfinder)
- CREPE optionally applies Viterbi decoding over the bin posteriors for temporal smoothing. — [marl/crepe](https://github.com/marl/crepe)

### Inferences (recommended settings, to be tuned empirically)

**Pre-filter.**
- 2nd-order high-pass at ≈60 Hz, which removes 50/60 Hz hum and its rumble while keeping D2 73 Hz. If C#2 69 Hz must be supported, use ≈55 Hz with a gentler slope.
- Low-pass at ≈1–1.5 kHz, which reduces fizz and pick noise and helps distortion (section 4).
- Use `BiquadFilterNode`s before the worklet.

**getUserMedia constraints.** Set `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`. The browser voice DSP otherwise gates and pitch-mangles sustained tones.

**RMS gate.**
- Adaptive: track the noise floor as a slow minimum of frame RMS, and open the gate at noise floor + 10–15 dB.
- Absolute floor ≈ −50 to −60 dBFS RMS.
- Close the gate at about 3 dB below the open level (hysteresis).

**Clarity gate.**
- Accept a reading at MPM clarity ≥ 0.90. Keep tracking down to ≈0.80 once locked (hysteresis), for decay tails.
- Expose a "sensitivity" setting mapped to 0.93/0.90/0.85.

**Range gate.** Accept 60–1400 Hz for chromatic mode. In string mode, accept only within about ±400 cents of a string of the current tuning.

**Attack handling.**
- Detect onsets with RMS jumping more than 6 dB within a hop, or with spectral flux.
- Suppress display for ≈60–100 ms, or show it greyed out. The pluck transient is noisy and sharp (section 4).
- Then do "onset locking" as in 29a.ch: lock the search range to ±1 semitone (or ±0.5 octave) around the first stable estimate.

**Octave sanity.** If a new estimate is ≈1200 cents (±50) away from the locked estimate and clarity is not markedly higher, treat it as an octave error. Keep the locked octave.

**Smoothing chain.**
1. Median of the last 5 estimates (≈50–100 ms at a 10–20 ms hop). This kills single-frame outliers and octave jumps.
2. EMA in the cents domain, α ≈ 0.2–0.3 per 10 ms hop, or a 1-D Kalman filter with process noise ≈0.5–1 cent²/frame and measurement noise scaled by 1/clarity.
3. Reset the filter on onset or a string change so it doesn't drag.
4. Draw the needle from the smoothed value. Draw the trail from median-filtered values so it shows real movement.

**In-tune state.**
- Enter when |cents| ≤ 5 for ≥ 300 ms. Exit when |cents| > 7, a 2-cent hysteresis that prevents flicker.
- Optionally show a "locked" glow after ≈0.5 s.

**Note hold / freeze.**
- When the gate closes, freeze the needle at its last value, dim it after ≈1 s and reset after ≈3–4 s.
- The trail shows gaps (no points) rather than drawing to zero.

**Auto string detection.**
- Compute the cents distance from the detected f0 to each target string in the selected tuning. Choose the minimum.
- Switch strings only if the new candidate wins for ≥3 consecutive frames (≈30–60 ms) and is closer by a margin of ≥ 30–50 cents than the current one.
- Midpoints, i.e. decision boundaries, in standard tuning: E2–A2 is +250 cents above E2 (≈95.2 Hz). A2–D3, D3–G3 and B3–E4 are 250 cents. G3–B3 is 200 cents.
- A beginner tuning a badly flat string (e.g. low E at 75 Hz = −162 cents) still maps to E2, because the A2 boundary is far above. Show "▲ tune up" with the ruler pinned at −50.
- Also offer a manual string lock (tap a string) that overrides auto-detect.

**Drop D.**
- The target set becomes D2 73.42, A2, D3, G3, B3, E4.
- D2 and D3 are an octave apart, so an octave error on the 6th string displays as "D3 in tune". Use the onset-lock octave check, and prefer the lower octave when clarity is similar and the 6th string was recently active.
- In Drop D the midpoint D2–A2 is +350 cents above D2 (≈90.0 Hz). A standard-tuned E2 (82.4 Hz, +200 cents vs D2) therefore maps to D2 with "tune down 200 cents". That is the desired UX.

**Half-step down.** Targets are Eb2 77.78, Ab2 103.83, Db3 138.59, Gb3 185.00, Bb3 233.08 and Eb4 311.13 Hz at A4 = 440, computed from the equal-temperament formula.

### Gaps
- No published, validated parameter set for browser guitar tuners (clarity, gate dB, hold times) was found. The numbers above are engineering starting points to calibrate on recorded test clips from a laptop mic, a phone and a USB interface.

---

## 4. Electric-guitar specifics: harmonics, distortion, pitch drift, inharmonicity

### Takeaway
Tune on a clean channel with the neck pickup and tone rolled down. Expect a pitch that is sharp at the attack and glides down exponentially, so measure the sustain portion. Distortion and harmonic-rich pickups raise octave-error and jitter risk. Low-pass filtering and the range prior mitigate them. String inharmonicity is small but matters for harmonic-based (frequency-domain) methods, much less for period-based ones.

### Cited Findings
- **Tension-modulation pitch glide.** Large-amplitude vibration raises the average string tension, so pitch rises at the attack and then relaxes exponentially back to nominal. All partial frequencies relax with a time constant tied to the decay of transverse vibration.
  - Low-tension, light-gauge and detuned strings are more susceptible.
  - In an example with a low E electric string (f0 = 82.1 Hz, ≈3 mm pluck), Bank notes "it is not typical to have such a large pitch glide in electric guitars" for the larger 10 mm illustrations.
  - Sources: [J.O. Smith, PASP: Tension Modulation](https://ccrma.stanford.edu/~jos/pasp/Tension_Modulation.html), [Bank DAFx-09 pitch glide](https://home.mit.bme.hu/~bank/publist/dafx09/index.html), [UIUC PHYS406 slide](https://timan.cs.illinois.edu/pdfjs_csintro//static/slides/PHYS406/Waves_2/PHYS406---Waves_2---slide35.pdf)
- **Noise.** Laptop mics and fan noise severely degrade autocorrelation tuners, while DI through an interface is clean. — [29a.ch](https://29a.ch/2020/04/15/guitar-tuner)
- **Harmonic-rich signals.** Most SPICE errors were on harmonic signals whose energy sits above the 5th harmonic, i.e. non-voice timbres. A distorted guitar fits that profile. — [SPICE paper](https://ar5iv.labs.arxiv.org/html/1910.11664)

### Inferences
**Pitch glide.**
- Expect a few cents sharp in the first ~100–500 ms after a hard pluck on low strings.
- UX copy: "pluck gently, read after the attack". Weight the steady state (onset suppression plus the smoothing in section 3).
- Don't trigger "in tune" during the first ~300 ms after an onset.

**Distortion.**
- Clipping creates strong odd harmonics and intermodulation, so the NSDF/CMND has sharper but more numerous peaks.
- The period itself is preserved for a single note, so MPM/YIN still work. But chords or open-string ringing create intermod "difference tones" that can confuse the detector.
- Recommend in the UI: "turn off drive pedals; use clean channel; mute other strings".
- A low-pass at ~1 kHz in the analysis path helps.

**Inharmonicity.** Stiff strings have partial n at f_n = n·f0·√(1 + B·n²). Period-domain methods lock to the composite period, which is dominated by low partials, so error stays small. HPS or harmonic-sum methods would be biased upward by stretched upper partials. This is another reason to prefer MPM/YIN.

**Strong 2nd harmonic on low E.** Common with bridge pickups and with mics that roll off below ≈100–150 Hz (laptops, phones). Addressed by MPM's k-rule, the range prior and onset-lock octave consistency.

### Gaps
- No source quantified the typical attack-sharpness of electric-guitar strings in cents. Bank's page gives no numeric glide magnitude or time constant in its abstract.
- No guitar-specific B (inharmonicity) values were retrieved in this session.

---

## 5. JS libraries: license, size, maintenance, API, AudioWorklet fit

### Takeaway
**pitchy** (MPM, 0BSD/MIT, ≈33 KB unpacked plus fft.js, ESM, maintained) is the best fit. It is pure JS with no DOM or WebAudio dependency, so it runs inside an AudioWorkletProcessor or a Worker.

The alternatives each have a drawback:
- **pitchfinder** is GPL-3.0 and its YIN is reportedly erratic. GPL is a problem for a closed or static app unless it is GPL-compatible.
- **aubiojs** ships WASM wrapping aubio (multiple methods, including yinfft) but is effectively unmaintained since 2022–23.
- **essentia.js** is AGPL-3.0 with a ≈2 MB WASM and an unmaintained npm release (0.1.3, 2021).
- **ml5 1.x** no longer includes CREPE pitch detection. The legacy ml5 0.12.2 does, but it is stale.

### Cited Findings

**pitchy**
- npm 4.1.0, published 2024-01-04, 33,090 bytes unpacked, depends on `fft.js` ^4.0.4. — [npm registry](https://registry.npmjs.org/pitchy), [unpkg package.json](https://unpkg.com/pitchy@4.1.0/package.json)
- License conflict:
  - npm metadata and package.json say "MIT".
  - The GitHub repo license is 0BSD, and the README says Zero-Clause BSD.
  - Both are permissive.
  - Sources: [npm](https://registry.npmjs.org/pitchy), [GitHub API / README](https://github.com/ianprime0509/pitchy)
- Repo last pushed 2026-12-01, 141 stars. — [GitHub](https://github.com/ianprime0509/pitchy)
- API: `PitchDetector.forFloat32Array(n)`, then `detector.findPitch(Float32Array, sampleRate)` → `[pitchHz, clarity]`. Settable `clarityThreshold`, `minVolumeDecibels`/`minVolumeAbsolute` and `maxInputAmplitude`. A separate `Autocorrelator` class is also exposed. Pure ESM since v4. — [pitchy README](https://github.com/ianprime0509/pitchy), [source](https://raw.githubusercontent.com/ianprime0509/pitchy/main/index.js)
- Used by chordbook/tuner, which is GPL-3.0 with no releases. — [chordbook/tuner](https://github.com/chordbook/tuner)

**pitchfinder**
- npm 2.3.4, published 2025-12-16, license "GNU v3" (GPL-3.0), 228,607 bytes unpacked, 506 stars. — [npm registry](https://registry.npmjs.org/pitchfinder), [GitHub](https://github.com/peterkhayes/pitchfinder)
- Detectors: YIN (`threshold`, `probabilityThreshold`), AMDF, DynamicWavelet and Macleod (`bufferSize` 1024, `cutoff` 0.93). Plus a `frequencies()` helper.
- API: `const detect = Pitchfinder.YIN({sampleRate})`, then `detect(float32)` → Hz or null.
- Source: [pitchfinder README](https://github.com/peterkhayes/pitchfinder)

**aubiojs**
- npm 0.2.1, published 2022-11-08. Repo last pushed 2023-08-17. MIT wrapper, 173 stars.
- Build ≈209 KB JS with WASM embedded.
- The `Pitch` class exposes `do(buffer): number`. Methods include yin, yinfft, yinfast, mcomb, fcomb, schmitt and specacf (per index.d.ts).
- Async init: `aubio().then(({Pitch}) => new Pitch(method, bufSize, hopSize, sampleRate))`.
- Sources: [npm registry](https://registry.npmjs.org/aubiojs), [unpkg index.d.ts](https://unpkg.com/aubiojs@0.2.1/index.d.ts), [GitHub](https://github.com/qiuxiang/aubiojs)

**essentia.js**
- npm 0.1.3, published 2021-06-24, AGPL-3.0. Repo pushed 2025-12-10, 875 stars.
- `essentia-wasm.web.wasm` is 1,987,689 bytes. The core JS is ≈43 KB minified.
- Includes PitchYin, PitchYinFFT, PitchMelodia and PredominantPitchMelodia, plus a TF.js model helper.
- Sources: [npm registry](https://registry.npmjs.org/essentia.js), [unpkg file listing](https://unpkg.com/essentia.js@0.1.3/dist/?meta), [GitHub](https://github.com/MTG/essentia.js)

**ml5**
- npm 1.5.1, published 2026-12-03, MIT. Bundle: ml5.min.js ≈5.07 MB plus a ≈26.9 MB WASM. — [npm registry](https://registry.npmjs.org/ml5), [unpkg listing](https://unpkg.com/ml5@1.5.1/?meta)
- A grep of the 1.5.1 bundle finds handPose, bodySegmentation and soundClassifier but no "pitchDetection" or "crepe" strings. — [ml5@1.5.1 dist](https://unpkg.com/ml5@1.5.1/dist/ml5.min.js)
- The legacy ml5 docs (≈0.12.x, last 0.12.2 on 2022-04-25) say "ml5.js only supports the CREPE model" for pitch detection. — [legacy ml5 pitch-detection doc mirror](https://unpkg.com/ml5-save@1.0.0/docs/reference/pitch-detection.md), [npm registry](https://registry.npmjs.org/ml5)

**cwilso/PitchDetect** is the classic minimal Web Audio autocorrelation demo. MIT, 1,391 stars, last pushed 2022-09-14. — [GitHub](https://github.com/cwilso/PitchDetect)

**@spotify/basic-pitch** is 1.0.1, Apache-2.0, polyphonic note transcription. — [npm](https://registry.npmjs.org/@spotify/basic-pitch)

### Inferences
- **pitchy in an AudioWorklet.** pitchy and fft.js are plain JS, so they can be bundled into the worklet module with `audioWorklet.addModule(url)` and an ESM bundle.
  - Allocate the detector once in the constructor and run `findPitch` every N quanta.
  - Post `{hz, clarity, rms, t}` to the main thread via `port.postMessage`.
  - Doing an FFT of 8192 inside the audio thread every ~21 ms is fine on desktops. On weak phones, the safer pattern is a worklet that only copies into a SharedArrayBuffer ring (needs COOP/COEP headers, which may be awkward on static hosts) or posts chunks, with analysis in a Worker.
  - A simpler alternative is main-thread `AnalyserNode.getFloatTimeDomainData()` (fftSize 4096/8192) polled in rAF. That is adequate for a tuner, and it is what many web tuners (chordbook/tuner, PitchDetect) do.
- **aubiojs/essentia** need async WASM instantiation. In a worklet that means compiling the module on the main thread and transferring it, or using sync instantiation inside the worklet. Workable but fiddly. The AGPL (essentia) and GPL (pitchfinder, and the aubio C library) licenses would impose copyleft on a distributed app.
- **The aubio C library is GPL-3.0.** The aubiojs wrapper's MIT label therefore doesn't clear the bundled aubio code. Verify before use. (This comes from general knowledge of aubio's licensing and was not fetched this session.)
- **Neural options.** No maintained, small, browser-ready CREPE or SPICE package for 2026 was found. Porting would need TF.js or ONNX Runtime Web and multi-MB weights (CREPE tiny has 487k params, ≈2 MB float32). That is not justified for this use case.

### Gaps
- The exact minified+gzipped bundle sizes (bundlephobia) were not retrieved. The figures above are npm unpacked or unpkg file sizes.
- The ml5 1.x changelog entry for removing pitchDetection was not located. The conclusion rests on the bundle grep.

---

## 6. Reference tone generation and A4 calibration

### Takeaway
Generate reference tones with an `OscillatorNode` at `f = A4ref · 2^((midi−69)/12)`, with A4ref adjustable 430–450 Hz in 1 Hz steps. Use the same A4ref for the cents math of the detector. Use a harmonic-rich waveform (sawtooth, or a PeriodicWave with a few harmonics) through a gain envelope, because laptop and phone speakers barely reproduce an 82 Hz sine.

### Cited Findings
- chordbook/tuner exposes `a4` (default 440) as a config option. — [chordbook/tuner](https://github.com/chordbook/tuner)

### Inferences (derived/implementation)
**Formulas.**
- `cents = 1200·log2(f / fTarget)`
- `fTarget = A4ref · 2^((midi − 69)/12)`
- MIDI numbers: E2 = 40, A2 = 45, D3 = 50, G3 = 55, B3 = 59, E4 = 64, D2 = 38, Eb2 = 39, C#2 = 37.

**Calibration range.** 430–450 Hz is about −39.8 to +39.0 cents relative to 440. Changing A4ref shifts all targets equally. Persist it in localStorage.

**OscillatorNode.**
- `osc.type = 'sawtooth'` or `'triangle'`, or `ctx.createPeriodicWave(real, imag)` with harmonics 1–6 decaying roughly 1/n.
- Set `osc.frequency.value = fTarget`.
- Envelope via `GainNode`: attack 10 ms with `setTargetAtTime` or `linearRampToValueAtTime`, then a 1.5–2 s exponential decay to imitate a pluck. Peak gain ≈0.2–0.3 to avoid clipping.
- A low-pass `BiquadFilterNode` at ~2–3 kHz softens the sawtooth.

**Feedback loop.** While the reference plays, mute or pause detection, or ignore readings, because the mic will hear the speaker.

**Mobile.** The AudioContext must be resumed from a user gesture before any tone plays, as with mic start.

**Optional "calibrate from reference".** Let the user play a known A (e.g. a 440 Hz fork or app) and set A4ref = detected value, clamped to 430–450.

### Gaps
- No source measured laptop/phone speaker low-frequency rolloff. The "82 Hz sine is barely audible" claim is general audio knowledge, not cited.

---

## 7. How open-source/commercial web tuners implement it; published benchmarks

### Takeaway
Open-source web tuners almost universally use time-domain autocorrelation variants: cwilso/PitchDetect (plain ACF), the 29a.ch tuner (McLeod NSDF + Kalman + onset lock), and chordbook/tuner (pitchy MPM, 8192 buffer, clarity 0.9, 50 ms update). None publish quantitative cent-accuracy benchmarks. The only rigorous accuracy numbers are academic, on speech and synthetic datasets.

### Cited Findings
- **cwilso/PitchDetect.** Web Audio autocorrelation demo, MIT, the long-standing reference implementation. — [GitHub](https://github.com/cwilso/PitchDetect)
- **29a.ch tuner.** Details:
  - Signal path: McLeod autocorrelation via FFT, parabolic interpolation, onset locking, Kalman smoothing.
  - Runs in Web Workers, built with React/TS.
  - Targets ≈1 cent. Works with DI and poorly with a MacBook mic.
  - No measured error figures.
  - Source: [29a.ch](https://29a.ch/2020/04/15/guitar-tuner)
- **chordbook/tuner.** pitchy MPM; defaults bufferSize 8192, smoothingTimeConstant 0.8, clarity 0.9, updateInterval 50 ms, 27.5–4186 Hz band filters; GPL-3.0. — [GitHub](https://github.com/chordbook/tuner)
- **Other autocorrelation web tuners:** omar-diop/perfect-pitch (React/Next.js) and indjoov/pitchcraft (≈200 lines of JS). — [perfect-pitch](https://github.com/omar-diop/perfect-pitch), [DEV post](https://dev.to/niki_indjov_791e4c9df1/i-replaced-my-guitar-tuner-with-200-lines-of-javascript-4onj)
- **Academic benchmarks:**
  - CREPE vs pYIN vs SWIPE RPA (section 1).
  - YIN 1.03% vs ACF 5.0% gross error (speech).
  - SPICE vs CREPE RPA on MIR-1k (≈90–91%).
  - Sources: [CREPE](https://ar5iv.labs.arxiv.org/html/1802.06182), [Eurospeech 2003](https://www.isca-archive.org/eurospeech_2003/cheveigne03_eurospeech.pdf), [SPICE](https://ar5iv.labs.arxiv.org/html/1910.11664)

### Inferences
**Suggested fretlab pipeline:**
- **Input.**
  - `getUserMedia` with DSP off.
  - HPF at 60 Hz, LPF at 1.2 kHz.
- **Analysis (AudioWorklet).**
  - Ring buffer; every 512 samples run pitchy MPM on the last 4096 samples (2048 for strings above A2).
  - Clarity ≥ 0.9, with hysteresis down to 0.8.
  - Adaptive RMS gate.
- **Post-processing.**
  - Onset suppression of 80 ms, then octave lock.
  - Median of 5, then EMA or Kalman in cents.
  - String selection by nearest-in-cents with a 3-frame plus 30-cent hysteresis.
  - In-tune at ±5 cents for 300 ms, released at ±7 cents.
  - Hold for 1.5 s.

**Test plan.**
- Record WAV fixtures: each open string in standard, Drop D and half-step down, from DI, a laptop mic near the amp and a phone.
- Add synthetic sawtooth and additive tones at known ±1/±5/±20-cent offsets.
- Run the detector offline in Node (pitchy works there) and assert median error under 1 cent and an octave-error rate near 0.

### Gaps
- Commercial web tuners (e.g. Fender Tune web, GuitarTuna web) don't publish their algorithms. I found no reliable source on their internals.
- No public benchmark of browser tuner accuracy on real guitar recordings was found.
