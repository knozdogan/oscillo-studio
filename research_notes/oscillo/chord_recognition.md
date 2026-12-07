# Live chord verification from one microphone (fretlab chord trainer)

Scope: checking which expected notes and strings of a known target chord are sounding, how accurate that can be, how to detect strums and chord changes, and a concrete browser pipeline. Research date: 2026-12-07.

Note on derived numbers: string and fret fundamentals, harmonic coincidences and FFT resolutions below are computed from equal temperament (A4 = 440 Hz, f = 440·2^((m−69)/12)) and basic DFT maths (bin width = fs/N). They are marked as inferences because no web source was fetched for them. They are easy to re-check.

---

## 1. Which chroma or spectral representation suits guitar in the browser (PCP, HPCP, NNLS, CQT chroma, whitening, harmonic suppression), and with what parameters?

### Takeaway
Plain 12-bin chroma (Meyda) throws away the octave and string information fretlab needs, and at small FFT sizes it cannot resolve the low strings. The best fit is a custom log-frequency (semitone or third-of-semitone) spectrum from a long FFT (about 340 ms window), with spectral whitening and tuning correction. Expected notes are then scored at their exact fundamentals, with an NNLS-style harmonic-template "explaining away" step in the spirit of NNLS chroma. Keep a 12-bin chroma only as a coarse secondary check for "wrong chord / wrong notes".

### Cited Findings
- Meyda's chroma is a dot product of the amplitude spectrum with a chroma filterbank, normalised so that the maximum bin equals 1.0. The filterbank and the frequency range are set elsewhere, not in the extractor. — [Meyda chroma.ts](https://raw.githubusercontent.com/meyda/meyda/main/src/extractors/chroma.ts)
- In Meyda, bufferSize defaults to 512 and the FFT size equals bufferSize, so spectral outputs have bufferSize/2 bins. spectralFlux is the difference between the current and previous spectrum. — [Meyda audio features](https://meyda.js.org/audio-features)
- Meyda is MIT-licensed and advertises real-time feature extraction with the Web Audio API. The repo page does not say whether it uses AudioWorklet or ScriptProcessor. — [Meyda GitHub](https://github.com/meyda/meyda)
- Essentia HPCP takes spectral peaks (frequencies + magnitudes), not a raw spectrum. Defaults: minFrequency 40 Hz, maxFrequency 5000 Hz, harmonics 0 (fundamental only), bandPreset true (bandSplitFrequency 500 Hz), weightType squaredCosine, windowSize 1 semitone, size 12 (multiples of 12 allowed, e.g. 36), referenceFrequency 440 Hz, normalized unitMax, optional nonLinear. — [Essentia HPCP reference](https://essentia.upf.edu/reference/std_HPCP.html)
- Essentia NNLSChroma parameters: spectralWhitening 0–1 (default 1), spectralShape 0.5–0.9 (default 0.7, the shape of note templates in the NNLS dictionary), tuningMode global/local, useNNLS true, chromaNormalization none/max/L1/L2. Outputs: tuned log-frequency spectrum, a **semitoneSpectrum (one bin per semitone)**, a bass chromagram and a chromagram. The suggested front end is 44.1 kHz, frame 16384, hop 2048, Hann, then Spectrum, then LogSpectrum. — [Essentia NNLSChroma](https://essentia.upf.edu/reference/std_NNLSChroma.html)
- NNLS chroma (Mauch & Dixon, ISMIR 2010) runs an approximate note transcription with non-negative least squares over a dictionary of harmonic note templates whose partials decay geometrically, then folds the result into chroma. It reached about 80% chord accuracy on pop music, with the largest gains on harmonically ambiguous chords. — [chordino repo summary](https://github.com/shidephen/chordino); [musicmachinery summary](https://musicmachinery.com/2010/08/10/approximate-note-transcription-for-the-improved-identification-of-difficult-chords/); [Mauch PhD thesis](https://webspace.eecs.qmul.ac.uk/s.e.dixon/phd/MatthiasMauch-PhD-Thesis.pdf) (thesis reports 79% best accuracy)
- Basic Pitch's input is a CQT with 3 bins per semitone plus harmonic stacking (7 harmonics + 1 sub-harmonic) at about 11 ms hop and 22,050 Hz. This shows that harmonic-aware log-frequency input is the modern standard for multi-pitch on guitar. — [Basic Pitch paper (ar5iv)](https://ar5iv.labs.arxiv.org/html/2203.09893)

### Inferences
- **Why plain chroma is not enough.** fretlab's per-string UI needs octave information. E major (022100) is E2 82.41, B2 123.47, E3 164.81, G#3 207.65, B3 246.94, E4 329.63. Chroma folds three Es and two Bs into two bins, so a missing string 4 or string 1 is invisible in chroma.
- **Resolution needed.** One semitone at E2 is about 4.9 Hz (82.41→87.31). At 48 kHz, N=8192 gives 5.86 Hz bins and a 171 ms window, which is not enough to separate E2/F2 fundamentals (Hann main lobe ±2 bins ≈ ±11.7 Hz). N=16384 at 48 kHz (2.93 Hz bins, 341 ms) is the minimum for clean fundamentals below 100 Hz. That matches Essentia's NNLS front end (16384 @ 44.1 kHz).
- **Cheaper equivalent.** Low-pass and decimate 48 kHz to 12 kHz (factor 4), then use a 4096-point FFT (2.93 Hz bins, 341 ms window, Nyquist 6 kHz). Analysis hop: 1024 samples at 12 kHz ≈ 85 ms, or 512 ≈ 43 ms. Add quadratic (parabolic) peak interpolation on log magnitude for sub-bin frequency estimates.
- **Frequency range for verification.** Fundamentals in fretlab's chord set span 82.41 Hz (E2) to 392 Hz (G4 on string 1 fret 3 of G). Score harmonics up to about 1300–2000 Hz (e.g. 4th harmonic of G4 = 1568 Hz). So analyse roughly 70–2000 Hz, and use up to 6–8 harmonics only for notes below 200 Hz.
- **Spectral whitening.** Subtract a running median or moving-average of the log spectrum over about ±1/3 octave (the NNLS "spectralWhitening" idea). This flattens amp EQ and distortion tilt and laptop-mic low-end loss before peak decisions.
- **Tuning correction.** Before the session (or continuously), estimate the global offset in cents as the median deviation of strong interpolated peaks from the nearest equal-tempered semitone. Clamp to ±50 cents and shift all expected frequencies accordingly (cf. HPCP/NNLS referenceFrequency and tuningMode). Better still, require a pass through the app's tuner first. Use about ±35 cents tolerance for fundamentals and a wider tolerance for upper partials, because string inharmonicity stretches partials upwards.
- **HPCP harmonics.** If HPCP is used at all, set harmonics to about 4–8 with a decay weight. Otherwise a lower string's 2nd and 3rd harmonics inflate the octave and fifth bins of other notes.

### Gaps
- No published browser benchmark compares HPCP, NNLS and CQT chroma specifically on GuitarSet. No source was found for laptop-mic low-frequency roll-off figures (typical −3 dB points); this should be measured on target devices.
- The essentia.js WASM bundle size was not found on the project pages.

---

## 2. Template matching vs. "expected-note presence" scoring when the chord is known; per-string feasibility from one mic; what the UI should say when it cannot tell

### Takeaway
When the target chord is known, the task is score-informed verification, not open recognition. Score each expected note at its exact fundamental (plus harmonics), explain away energy that lower notes' harmonics would produce, and check selected "should be muted" or wrong-neighbour frequencies. Per-string verification from one mic works for notes whose fundamentals are not harmonics of lower chord notes. For octave- or twelfth-related duplicates (very common in open chords), a single strum cannot reliably tell whether the upper string sounded. The UI should mark those as "covered by another string / can't verify in strum" and offer a string-by-string (arpeggio) check that verifies every string reliably.

### Cited Findings
- Strummer (ICME 2017) is an interactive guitar chord practice system. After an unsuccessful attempt it tells learners which strings they failed to play, but its assessment covers only some fingers/strings for some chords. This shows that per-string feedback is only partly achievable. — [Strummer, ICME 2017](https://iis-lab.org/paper/ICME2017.pdf) (as summarised by search; the full PDF text could not be extracted, so accuracy numbers were not obtained)
- ISMIR 2025 late-breaking work describes score-informed transcription plus alignment to a reference to flag pitch, rhythm, tempo and intonation errors for guitar, piano and violin. It is work in progress. — [ISMIR 2025 LBD](https://ismir2025program.ismir.net/lbd_482.html)
- String identification from audio is possible using inharmonicity. Barbancho et al. infer string/fret combinations of chords from inharmonicity and do best when the inharmonicity coefficients are estimated beforehand for the specific guitar. Bastas et al. (ICASSP 2022) use a few-sample inharmonicity-based string detector plus playability constraints. Kehling et al. (DAFx 2014) use an inharmonicity-aware partial tracker for electric guitar tablature. — [Bastas & Koutoupis ICASSP22](https://robotics.ntua.gr/wp-content/uploads/sites/2/BastasKoutoupis_TablatureTranscription_ICASSP22_Paper.pdf); [Barbancho et al., RIUMA](https://riuma.uma.es/bitstreams/89ab6cc3-f197-4c4e-8876-e44e5fc87905/download); [Kehling et al. DAFx14](https://www.dafx14.fau.de/papers/dafx14_christian_kehling_automatic_tablature_trans.pdf)
- A WASPAA 2019 paper estimates string, fret and plucking position from monophonic recordings using a pitch estimator that also estimates string inharmonicity. — [WASPAA19 paper](https://vbn.aau.dk/ws/portalfiles/portal/307980405/WASPAA19_paper.pdf)
- NNLS approximate transcription with harmonic templates (geometrically decaying partials, Essentia spectralShape 0.5–0.9) is the established way to separate note energy from overtone energy. — [Essentia NNLSChroma](https://essentia.upf.edu/reference/std_NNLSChroma.html); [chordino](https://github.com/shidephen/chordino)

### Inferences

**Expected fundamentals (Hz; strings 6→1, x = muted/not played):**

| Chord | Shape | 6 | 5 | 4 | 3 | 2 | 1 |
|---|---|---|---|---|---|---|---|
| C | x32010 | x | C3 130.81 | E3 164.81 | G3 196.00 | C4 261.63 | E4 329.63 |
| D | xx0232 | x | x | D3 146.83 | A3 220.00 | D4 293.66 | F#4 369.99 |
| E | 022100 | E2 82.41 | B2 123.47 | E3 164.81 | G#3 207.65 | B3 246.94 | E4 329.63 |
| G | 320003 | G2 98.00 | B2 123.47 | D3 146.83 | G3 196.00 | B3 246.94 | G4 392.00 |
| A | x02220 | x | A2 110.00 | E3 164.81 | A3 220.00 | C#4 277.18 | E4 329.63 |
| Am | x02210 | x | A2 110.00 | E3 164.81 | A3 220.00 | C4 261.63 | E4 329.63 |
| Em | 022000 | E2 82.41 | B2 123.47 | E3 164.81 | G3 196.00 | B3 246.94 | E4 329.63 |
| Dm | xx0231 | x | x | D3 146.83 | A3 220.00 | D4 293.66 | F4 349.23 |
| E5 | 022xxx | E2 82.41 | B2 123.47 | E3 164.81 | x | x | x |
| A5 | x022xx | x | A2 110.00 | E3 164.81 | A3 220.00 | x | x |

Every string/fret position in these shapes has a different fundamental within one chord, except the reuse of identical pitches across chords. So "exact expected fundamental" scoring is well defined. The ambiguity comes from **harmonics**, not from identical fundamentals.

**Harmonic-collision ambiguity (computed).** A note is "shadowed" when its fundamental is within about 1% of the 2nd, 3rd or 4th harmonic of a lower expected note.
- E / Em: E3 (s4) = 2×E2; B3 (s2) = 3×E2 (247.2 vs 246.94) and 2×B2; E4 (s1) = 4×E2. Only E2, B2 and G#3 (E) or G3 (Em) are independently verifiable in a full strum. That is 3 of 6 strings; the rest are shadowed.
- G: B3 (s2) = 2×B2; G3 (s3) = 2×G2; G4 (s1) = 4×G2; D3 (s4) is 1.5×G2, so its fundamental is not shadowed but its 2nd harmonic equals 3×G2. Verifiable: G2, B2, D3. Shadowed: G3, B3, G4.
- A / Am: A3 (s3) = 2×A2; E3 (s4) = 1.5×A2 (not shadowed), E4 (s1) = 2×E3 = 3×A2; C#4/C4 (s2) are unique. Verifiable: A2, E3, C#4/C4. Shadowed: A3, E4.
- C: C4 (s2) = 2×C3; G3 (s3) = 1.5×C3 (2nd harmonic of G3 = 3×C3); E4 (s1) = 2×E3. Verifiable: C3, E3, G3. Shadowed: C4, E4.
- D / Dm: D4 (s2) = 2×D3; A3 (s3) = 1.5×D3. Verifiable: D3, A3, F#4/F4. Shadowed: D4.
- E5 / A5: the octave note (E3 in E5, A3 in A5) is shadowed by the root's 2nd harmonic; root and fifth are verifiable.
- Inharmonicity cannot rescue this in practice. With a typical stiffness coefficient B of order 1e-4, the 2nd partial is stretched by only about 0.3 cent, far below the analysis resolution. String-ID methods based on inharmonicity (Barbancho, Bastas) need calibrated coefficients and mostly target isolated notes.

**How to score shadowed notes ("explaining away").** Fit the observed log-frequency magnitude spectrum with NNLS over the expected notes' harmonic templates (partial amplitude decaying about 0.6–0.8 per harmonic, ±35 cent tolerance). Optionally add the notes of strings that should be muted (e.g. open E2/A2 for C and D) and ±1 semitone neighbours. If a shadowed note's fitted coefficient is well above what the lower note's harmonic would predict (e.g. more than 6 dB excess), it is "probably ringing". Otherwise say "can't confirm". Harmonic amplitude ratios vary a lot with pluck position, pickup and amp, so this is a soft hint, not a verification.

**Per-note decision rules (starting values, to tune on recordings):**
- **Salience.** S_k = max over harmonics h=1..H of (peak dB at h·f_k ± tol) − h-dependent weight, measured on the whitened spectrum. For f_k < 120 Hz on built-in laptop mics, allow h=2–3 to carry the evidence (missing fundamental).
- **Ringing (green).** Unshadowed note with peak ≥ local noise floor + 12 dB AND within 20–25 dB of the strongest expected note, sustained in at least 2 consecutive analysis frames between onset+80 ms and onset+400 ms.
- **Muted / weak (orange).** One of two cases:
  - (a) Present at the attack but decays more than about 15 dB between onset+60 ms and onset+300 ms while the other notes decay less than 6 dB. This is the signature of a finger touching the string or dead fretting.
  - (b) Present but 20–30 dB below the strongest note. Buzz shows up as broadband energy and partials around the fret; treat high non-harmonic energy near an expected note as "buzzing/weak".
- **Not heard (grey).** Below floor + 6 dB.
- **Wrong extra string.** For chords with x strings (C, D, Dm, A, Am, power chords), check open E2 82.41 and A2 110.00 when they are muted in the shape. They sit below the lowest expected note, so they are unshadowed and detectable when the mic passes low end. Also flag energy at ±1 semitone of expected notes (wrong fret) and an out-of-chord chroma energy ratio greater than about 0.25.
- **Match score.** Score = verified-ringing / verifiable expected strings, with shadowed strings shown separately. Example: "E major: 3/3 verifiable strings ringing; strings 4, 2, 1 can't be checked in a full strum".

**UI wording when it can't tell.**
- Mark shadowed positions with a distinct state (e.g. outlined or hatched, not orange) and a tooltip: "Same note as string 6 one or two octaves up. The mic can't separate them in a strum. Use 'check string by string'."
- **String-by-string check mode.** The user picks each string slowly, low to high. Each pluck is a new onset, and the expected note is the only new energy, so you can test just the spectral difference (post-onset minus pre-onset spectrum) at that string's fundamental. This gives reliable per-string verification for all 6 strings. It is also the best way to diagnose muted strings for beginners.

### Gaps
- No published accuracy figures were found for per-string muted/ringing detection of strummed chords from one mic. Strummer's numbers could not be extracted from its PDF.
- No source was found that quantifies how much the harmonic amplitude ratios of electric guitar through an amp vary, which limits explaining-away reliability. This needs in-house test recordings.

---

## 3. Multi-pitch and library options: Klapuri, basic-pitch, essentia.js, Meyda (license, size, maintenance, web runtime, AudioWorklet)

### Takeaway
For a static, possibly closed-source app, the clean choice is a custom DSP module of a few hundred lines in an AudioWorklet or Worker, optionally borrowing Meyda (MIT) utilities. essentia.js is AGPL-3.0 and pulls in a large WASM bundle. Basic Pitch is Apache-2.0 and tiny (about 16.8K parameters), but its tfjs port is built around 2-second windows. Use it at most as an optional "second opinion" or offline validation tool, not for the live per-frame UI.

### Cited Findings
- **Basic Pitch model.** 16,782 parameters; CQT input at 3 bins/semitone with harmonic stacking; about 11 ms frame hop. Benchmarked on a 2017 MacBook Pro (Python): 490 MB / 7 s for a 0.35 s file and 951 MB / 24 s for 7 min 45 s (much of this is fixed overhead). It reported state-of-the-art results vs. TENT on the solo half of GuitarSet. — [Basic Pitch paper](https://ar5iv.labs.arxiv.org/html/2203.09893)
- **Basic Pitch training data.** The Hugging Face model card lists GuitarSet among the training sets (with iKala, MAESTRO, MedleyDB pitch, Slakh). — [HF model card](https://huggingface.co/spotify/basic-pitch/raw/main/README.md)
- **basic-pitch-ts.** Apache-2.0. Installed with `@spotify/basic-pitch`, it depends on `@tensorflow/tfjs ^3.2.0` (an older TF.js major). It takes mono 22,050 Hz audio and outputs frames, onsets and contours, plus helpers for note events with pitch bends. — [basic-pitch-ts](https://github.com/spotify/basic-pitch-ts); [package.json](https://github.com/spotify/basic-pitch-ts/blob/main/package.json)
- **basic-pitch-ts windowing.** AUDIO_SAMPLE_RATE 22050, FFT_HOP 256 (86 fps), window = 43,844 samples (≈1.99 s), N_OVERLAPPING_FRAMES 30, and 15 frames trimmed at each window edge. Input is processed as fixed 2-second windows via evaluateSingleFrame. — [inference.ts (npm 1.0.1)](https://cdn.jsdelivr.net/npm/@spotify/basic-pitch@1.0.1/src/inference.ts)
- **No published latency benchmark** was found for Basic Pitch in the browser. — [search, no result]; see [web.dev microphone processing](https://web.dev/articles/media/microphone-process.md.txt) for the capture side.
- **essentia.js.** AGPL-3.0; Essentia C++ compiled to WASM with Emscripten; supports real-time and offline analysis; "backwards compatibility is not yet guaranteed"; some algorithms not manually tested in JS. — [essentia.js site](https://mtg.github.io/essentia.js/); [GitHub](https://github.com/MTG/essentia.js)
- **essentia.js real-time tutorial.** Shows ScriptProcessor (bufferSize 1024, deprecated) and AudioWorklet paths. In worklets `fetch`/XHR are unavailable and ES module imports worked only in Chrome, so the docs concatenate the essentia.js files into a Blob URL for Firefox/Edge. An "HPCP Chroma RT" demo exists. — [essentia.js real-time tutorial](https://mtg.github.io/essentia.js/docs/api/tutorial-2.%20Real-time%20analysis.html)
- **Essentia C++ algorithms** relevant to this task: HPCP (peaks in), NNLSChroma (LogSpectrum in). — [HPCP](https://essentia.upf.edu/reference/std_HPCP.html); [NNLSChroma](https://essentia.upf.edu/reference/std_NNLSChroma.html)
- **Meyda.** MIT; 1,487 commits; 45 open issues and 26 open PRs at fetch time; default bufferSize 512. — [Meyda GitHub](https://github.com/meyda/meyda); [Meyda features](https://meyda.js.org/audio-features)

### Inferences
- **Basic Pitch for live use.** The tfjs port expects 2 s windows, and the last 15 frames (about 174 ms) of each window are trimmed as unreliable. Sliding a 2 s window every 250–500 ms would therefore give note activations with roughly 0.2–0.7 s latency plus inference time. That is acceptable for a "progression bar result" but too slow and heavy for a per-frame meter.
- **Basic Pitch accuracy caveat.** It is instrument-agnostic, outputs pitch not string, and has the same octave-shadowing problem as any single-channel method, although its harmonic stacking helps.
- **essentia.js licensing.** AGPL-3.0 requires releasing the app's source under AGPL-compatible terms when distributed to users. That is fine for an open-source fretlab and a blocker otherwise. MultiPitchKlapuri and ChordsDetection exist in Essentia C++, but ChordsDetection is an open-vocabulary major/minor recogniser, which is not what a known-target trainer needs.
- **Meyda.** Fine for RMS and spectral flux. Its chroma at bufferSize 512–4096 has too coarse low-frequency resolution (at 48 kHz and 4096, bins are 11.7 Hz wide, more than 2 semitones at E2), so do not use it for verification.
- **Klapuri-style iterative multi-F0 estimation** (estimate the predominant F0, cancel its harmonics, repeat) is essentially the "explaining away" in §2. Implementing a target-restricted version (only candidate F0s = expected notes + muted-open + ±1 semitone neighbours) is cheap: about 10–20 candidates × 8 harmonics per frame.

### Gaps
- Release dates and last-commit dates for essentia.js, Meyda and basic-pitch-ts in late 2026 were not visible on the fetched pages. Check the GitHub releases pages before choosing.
- No data was found on tfjs inference time per 2 s window in browsers for Basic Pitch, or on essentia.js WASM size.
- MultiPitchKlapuri and ChordsDetection parameter pages were not fetched.

---

## 4. Onset / strum detection and "clean chord change" detection

### Takeaway
Use log-magnitude spectral flux (SuperFlux variant with a 3-bin max filter on a 24-band/octave log filterbank) at about 100–200 fps on a short window (1024–2048 samples at 48 kHz). Use online peak picking with a moving median/mean threshold and merge peaks within about 30–80 ms, because a strum is a 20–60 ms burst of 6 plucks. Count a "clean change" when a new onset is followed by the target-chord match staying above threshold for at least about 250–300 ms.

### Cited Findings
- **SuperFlux** = spectral flux with a maximum-filter vibrato-suppression stage. diff_max_bins defaults to 3 (the max over bins k−1..k+1 of the reference frame). "Filter banks with 24 bands per octave (quarter-tone resolution) usually yield good results." madmom's example uses fps=200, LogarithmicFilterbank with num_bands=24, and log10 magnitude. — [madmom onsets.py](https://raw.githubusercontent.com/CPJKU/madmom/main/madmom/features/onsets.py)
- **madmom OnsetPeakPicking defaults:** FPS 100, THRESHOLD 0.5, COMBINE 0.03 s (onsets within 30 ms merged), pre/post avg and max 0. **Online mode forces all post_* parameters (and smoothing) to 0**, meaning no look-ahead and therefore minimal latency. Its online RNN onset detector uses frame sizes 512/1024/2048. — [madmom onsets.py](https://raw.githubusercontent.com/CPJKU/madmom/main/madmom/features/onsets.py)
- **SuperFlux paper:** Böck & Widmer, DAFx-13. — [DAFx-13 paper PDF](https://www.dafx.de/paper-archive/2013/papers/09.dafx2013_submission_12.pdf) (PDF text not extractable in this session; parameters above are from madmom's reference implementation)
- **Basic Pitch** also outputs an onset posteriorgram at 86 fps, which can serve as an onset source in offline/second-opinion mode. — [inference.ts](https://cdn.jsdelivr.net/npm/@spotify/basic-pitch@1.0.1/src/inference.ts)

### Inferences
**Concrete onset detector (starting values):**
- 48 kHz input. Frame 2048 (42.7 ms) Hann, hop 480 (10 ms → 100 fps). Use hop 240 for 200 fps if CPU allows.
- Map magnitudes to a 24 bands/octave log filterbank, 60 Hz–8 kHz, then log10(1 + 10·|X|).
- SuperFlux: d(n) = Σ_b max(0, L(n,b) − maxfilt3(L(n−μ,b))) with μ = 1–2 frames.
- Adaptive threshold: a peak at n if d(n) is the max over the previous 30 ms (pre_max) AND d(n) ≥ mean(d over the previous 100 ms) + δ AND d(n) ≥ an absolute floor. Calibrate the floor during 2 s of silence at session start as noise-flux median × 3.
- Refractory/combine time 50–80 ms, longer than madmom's 30 ms, because a slow beginner strum spreads 6 string attacks over 30–100 ms.
- **Latency:** About half a frame plus one hop (≈30 ms), plus the AudioContext input latency.
- An HFC (high-frequency content) detector is a cheap alternative for pick attacks. Through heavy distortion, however, sustain stays loud, so flux on log magnitudes with an adaptive threshold is more robust.

**Clean chord change (practice mode, 60 s count):**
1. Onset detected at t0, at least 150 ms after the previous counted change. This helps ignore strum-pattern re-strikes, which count as the same chord.
2. In frames from t0+80 ms to t0+400 ms (skip the attack transient, which is noisy and inharmonic), compute the match score on the long-window spectrum.
3. **Clean** = score ≥ 0.8 of verifiable strings ringing AND no muted-string-should-be-silent violation AND out-of-chord energy ratio < 0.25, held in ≥3 consecutive 85 ms analysis frames (≈250 ms) AND the previous confirmed chord was the other target chord.
4. Show orange/grey per-string states in real time anyway, so the user sees partial success.

**Progression mode:** Accept an onset within a window around each bar's downbeat, e.g. −120 ms to +250 ms after latency compensation. Then verify the chord as above within the first half of the bar. Measure round-trip latency once: play a metronome click through the speakers and detect it in the mic. This matters because browsers do not report true end-to-end latency (see §5).

### Gaps
- Published optimal δ and threshold values for strummed electric guitar through amps were not found. Tune them on recordings from target users.
- The SuperFlux paper's own F-measure numbers were not extracted.

---

## 5. Robustness (noise, amp distortion, reverb, laptop mic roll-off, buzzing) and existing projects / papers

### Takeaway
The biggest practical risks are:
- browser voice processing (AGC, noise suppression, echo cancellation), which must be disabled;
- laptop mics losing the low E/A fundamentals, which must be handled by relying on the 2nd–3rd harmonics;
- distortion adding intermodulation products, so recommend a clean tone for chord checking;
- reverb and sustain smearing chord changes, handled by onset gating and "new energy" (spectral difference) analysis.

Few open-source projects do per-string chord feedback; Strummer (academic) is the closest published analogue.

### Cited Findings
- **Constraints recipe.** The standard recipe for instruments is getUserMedia with `{echoCancellation:false, noiseSuppression:false, autoGainControl:false}`. AGC otherwise readjusts levels on guitar input and adds latency. Firefox recommends disabling all three for minimal latency. — [Google Groups WebRTC discussion](https://groups.google.com/a/chromium.org/g/chromium-discuss/c/WHcn3TmFZAc); [Mozilla bug 1375466](https://bugzilla.mozilla.org/show_bug.cgi?id=1375466); [addpipe constraints guide](https://blog.addpipe.com/getusermedia-audio-constraints.md)
- **Browser behaviour.**
  - Safari enables echoCancellation by default, so set it explicitly to false.
  - `echoCancellation:{exact:false}` reportedly throws OverconstrainedError in Safari.
  - Chrome may apply hardware noise suppression when echoCancellation is enabled.
  - Verify the result with `track.getSettings()`.

  — [Apple developer forum](https://developer.apple.com/forums/thread/832452); [Chrome blog: disabling hardware noise suppression](https://developer.chrome.com/blog/disabling-hardware-noise-suppression.md.txt); [Firefox default constraints test](https://arai.searchfox.org/firefox-main/source/dom/media/webrtc/tests/mochitests/test_defaultAudioConstraints.html)
- **Latency reporting.** Browsers do not expose true end-to-end audio latency. MediaTrackSettings.latency was reported as a constant 0.01 s in Chrome, so measure with a test tone. — [Browser audio latency (Jeff Kaufman)](https://jefftkaufman.substack.com/p/browser-audio-latency)
- **Worklet loading.** AudioWorklet runs on the audio rendering thread, separate from the UI. Worklets cannot fetch, and module import support varies by browser. — [essentia.js real-time tutorial](https://mtg.github.io/essentia.js/docs/api/tutorial-2.%20Real-time%20analysis.html)
- **Related systems.**
  - Strummer (per-string missed-string feedback, partial coverage). — [ICME 2017](https://iis-lab.org/paper/ICME2017.pdf)
  - FretMate (ACM 2025, ChatGPT-powered adaptive guitar learning; feedback on finger pressure/placement errors). — [ACM DL](https://dl.acm.org/doi/10.1145/3708359.3712080)
  - ISMIR 2025 score-informed assessment LBD. — [link](https://ismir2025program.ismir.net/lbd_482.html)
  - GS-Detector (open-source guitar string detector on GitHub). — [GitHub](https://github.com/mogeadis/GS-Detector)
- **Commentary.** TrueFire's blog says consumer AI guitar tools tend to give estimates rather than checked transcriptions. This is non-peer-reviewed opinion. — [TrueFire blog](https://blog.truefire.com/guitar-lessons/learning-guitar-with-ai/)

### Inferences
- **Laptop mic.** Expect weak or absent E2 (82 Hz) and A2 (110 Hz) fundamentals. Let the 2nd and 3rd harmonics (165/247 Hz for E2; 220/330 Hz for A2) carry the evidence for those strings. Note that this makes string 6 and string 4 harder to distinguish in E/Em. Show a one-time "input check" (pluck low E alone) and, if the fundamental is below floor + 10 dB, switch to harmonic-evidence mode and tell the user that a USB interface or closer mic improves the low strings.
- **Distortion.** Clipping creates sum and difference tones and dense upper partials. Power chords (E5/A5) still verify well because their intermodulation products land on chord tones. For full open chords, recommend a clean or low-gain channel during checking, or loosen the out-of-chord ratio threshold to about 0.4 and rely on fundamental peaks only.
- **Reverb and sustain from the previous chord.** Judge the new chord from the post-onset spectrum minus a decayed copy of the pre-onset spectrum (e.g. the pre-onset spectrum × 0.5). Also require old notes not in the new chord to have dropped more than 10 dB. Otherwise a lingering G3 can pass as part of the next chord.
- **Noise.** Calibrate the noise floor per bin over 2 s of silence. Require harmonic support (≥2 partials) for any "ringing" verdict on notes above 150 Hz, to reject tonal room noise such as fans.
- **Beginner buzzing.** Shows up as broadband bursts and rapidly decaying partials near a fretted note. Report it as "weak/buzzing" (orange) via the fast-decay rule in §2 rather than as "missing".

### Gaps
- No public dataset of beginner chord errors (muted strings, buzz) was found. GuitarSet contains clean performances and would need synthetic muting (e.g. dropping strings using its hexaphonic stems) to build a test set. Its use for this purpose was not verified in this session.
- Yousician's internal method is not publicly documented. No source was found.

---

## 6. Recommended concrete pipeline (with numbers) and fallback

### Takeaway
A custom, dependency-light JS pipeline that is fully informed by the known chord, with two time scales:
- a fast path (10 ms hop SuperFlux onsets, RMS meter);
- a slow path (341 ms window, about 43–85 ms hop, log-frequency peaks at expected fundamentals with NNLS explaining-away).

Show per-string states with an explicit "can't verify in a strum" state, and fall back to a string-by-string check and a pitch-class (chroma) check when per-string evidence is unreliable.

### Cited Findings
- The long-window front end follows the NNLS chroma reference setup (16384 @ 44.1 kHz, hop 2048, Hann → LogSpectrum → NNLS). — [Essentia NNLSChroma](https://essentia.upf.edu/reference/std_NNLSChroma.html)
- Onset parameters follow madmom SuperFlux (24 bands/octave, max filter 3 bins, fps 100–200; online peak picking with no post-window; combine 30 ms). — [madmom onsets.py](https://raw.githubusercontent.com/CPJKU/madmom/main/madmom/features/onsets.py)
- Use HPCP-style harmonic weighting and unit-max normalisation for the coarse chroma check (harmonics > 0, squaredCosine weighting, windowSize 1 semitone). — [Essentia HPCP](https://essentia.upf.edu/reference/std_HPCP.html)
- Capture with an AudioWorklet and voice processing off. — [essentia.js RT tutorial](https://mtg.github.io/essentia.js/docs/api/tutorial-2.%20Real-time%20analysis.html); [addpipe](https://blog.addpipe.com/getusermedia-audio-constraints.md)

### Inferences
**Pipeline (numbers are starting points):**

0. **Capture.**
   - getUserMedia `{audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:1}}`; verify with getSettings().
   - AudioContext at the native rate (usually 48 kHz). An AudioWorklet copies 128-sample blocks into a SharedArrayBuffer ring (needs COOP/COEP headers on the static host) or posts 1024-sample chunks to a Worker.
1. **Calibration (≈5 s).**
   - 2 s silence: per-bin noise floor and flux floor.
   - Pluck the open low E: check whether the fundamental is present, which selects harmonic-evidence mode.
   - Optional: play the open strings to estimate the tuning offset (median cents) and per-guitar harmonic decay (template shape, cf. spectralShape 0.7).
   - Round-trip latency: metronome click into the mic.
2. **Fast path (Worker, 100 fps).**
   - 2048-sample Hann frames, hop 480.
   - RMS meter, and SuperFlux on a 24 bands/oct log filterbank (60 Hz–8 kHz), log10(1+10|X|), μ=1, 3-bin max filter.
   - Online peak picking (pre_max 30 ms, pre_avg 100 ms, δ from calibration, combine 60 ms).
   - Onset → event {t, strength}.
3. **Slow path (Worker).**
   - Decimate to 12 kHz. 4096-point Hann (341 ms), hop 512 (43 ms, about 23 updates/s).
   - Log magnitude; whitening (subtract a ±1/3-octave moving median); parabolic peak picking.
4. **Informed scoring per frame.**
   - Candidate set: the chord's expected notes, plus open E2/A2 if muted in the shape, plus ±1 semitone neighbours of each expected note. That is about 10–20 candidates.
   - Templates: H=8 partials (H=4 for f0 > 250 Hz), amplitude 0.7^(h−1), ±35 cents (fundamental) to ±50 cents (h ≥ 4) tolerance after tuning shift.
   - NNLS fit (projected gradient, 20–30 iterations, which is cheap) gives per-note activations a_k in dB.
   - Static shadow table per chord (computed in §2): verifiable vs shadowed strings.
5. **Per-string state.**
   - Ringing: unshadowed, a_k ≥ floor + 12 dB and within 25 dB of max, for ≥2 frames.
   - Muted/weak: present at the attack but falls more than 15 dB by onset+300 ms, or 20–30 dB below max.
   - Not heard: below floor + 6 dB.
   - Shadowed: show "can't check in strum" unless a_k exceeds the harmonic prediction by more than 6 dB ("probably ringing").
   - Should-be-muted string ringing: red/warning.
6. **Match score.** Ringing verifiable strings / verifiable strings, with a separate wrong-note flag (neighbour or open-string activation, or out-of-chord chroma ratio > 0.25).
7. **Chord change / practice count.** Onset, then score ≥ 0.8 for ≥250 ms within onset+80…+600 ms, and the target differs from the last confirmed chord. Count it.
8. **Progression mode.** Latency-compensated onset within −120/+250 ms of the bar start, then a chord verified within the first half of the bar. A bar without an onset but with the correct chord still ringing counts as "held", not "changed".

**Fallbacks:**
- (a) **String-by-string check mode** (arpeggio, one onset per string, spectral-difference test at that string's f0). This is the reliable per-string verification path and the answer for shadowed strings.
- (b) **Pitch-class-only mode** when the input is too noisy, distorted or bass-less: 36-bin HPCP-style chroma folded to 12, cosine similarity with the chord's pitch-class template ≥ 0.85, and the UI shows "chord sounds right" without per-string claims.
- (c) **Optional offline "second opinion"** using basic-pitch-ts (Apache-2.0, tfjs) on a recorded 2 s clip, for the results screen, not for the live meter.

**Expected accuracy (inference, to validate).**
- Chord-level right/wrong for this 10-chord known-target vocabulary with clean or USB input should be high, because NNLS-chroma-style methods reach about 80% on open-vocabulary pop recognition, and known-target verification is a much easier problem.
- Per-string verdicts are reliable only for the verifiable strings: about 3 of 6 for E/Em/G, 3 of 5 for C, 3 of 5 for A/Am, 3 of 4 for D/Dm, 2 of 3 for E5/A5.

### Gaps
- No empirical measurement of this exact pipeline exists. Numbers are design starting points and must be validated on recordings: laptop mic vs USB interface, clean vs distorted, beginner errors.
- SharedArrayBuffer requires cross-origin isolation headers. Whether fretlab's static host can set COOP/COEP was not checked; postMessage of Float32Array chunks is the fallback.
