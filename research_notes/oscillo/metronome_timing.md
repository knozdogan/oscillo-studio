# Metronome Scheduling and Strum-Timing Feedback in the Browser (fretlab Progression / One-Minute-Changes drills)

Research date: 2026-12-07. Scope: Web Audio metronome scheduling, audio/visual sync, input/output latency compensation for mic-detected strums, AudioWorklet onset timestamps, timing tolerance windows, click bleed into the mic, and lifecycle (tempo change, pause, visibility).

## 1. Lookahead scheduler ("A Tale of Two Clocks"): values, Worker timer, click synthesis

### Takeaway
Use a JS timer only to wake a scheduler about every 25 ms. Each wake schedules all clicks that fall in the next 100 ms at exact `AudioContext.currentTime` positions using `osc.start(t)`. While a metronome is audible, Chrome keeps the page at "minimal throttling" even in a background tab, so a Worker timer is a cheap extra safeguard, not a requirement. Synthesize clicks with a short oscillator burst and a gain envelope, with a different pitch for the accent on beat 1.

### Cited Findings
- Canonical values: the scheduler runs every 25 ms, and each call schedules notes for the next 100 ms (scheduleAheadTime = 0.1 s). The article frames these as starting points. — [web.dev, A Tale of Two Clocks](https://web.dev/articles/audio-scheduling)
- Why: `setTimeout` callbacks "can easily be skewed by tens of milliseconds or more by layout, rendering, garbage collection." The example shows a callback due at about 270 ms firing at about 320 ms. The lookahead must be larger than the timer interval so that worst-case main-thread stalls do not drop notes. A longer lookahead is more robust, but tempo and parameter changes then take effect later (around a tenth of a second). — [web.dev](https://web.dev/articles/audio-scheduling)
- The same article puts OS audio block latency anywhere from "low single digits of milliseconds to around 50ms." — [web.dev](https://web.dev/articles/audio-scheduling)
- The demo's oscillator pitches: 220 Hz on the bar downbeat (`beatNumber % 16 == 0`), 880 Hz on quarter notes, and 440 Hz on other 16ths. The demo's code comments and branch values are inconsistent, so choose your own mapping. The demo stops each note with `osc.stop(time + noteLength)`. — [web.dev](https://web.dev/articles/audio-scheduling)
- Chrome 88+ throttling tiers:
  - Minimal throttling applies when the page is visible **or has produced sound in the last 30 seconds**. A silent audio track does not count.
  - Under minimal throttling, timers run unthrottled, except that chained timeouts under 4 ms are clamped to 4 ms after a chain count of 5.
  - "Throttling" aligns timers to once per second. It applies to pages hidden for less than 5 minutes, among other conditions.
  - "Intensive throttling" aligns timers to once per minute. It applies to pages hidden for more than 5 minutes, with chain count ≥5, silent for at least 30 s, and not using WebRTC. A live `MediaStreamTrack` (such as a mic) also keeps a page out of intensive throttling.
  — [Chrome for Developers, Timer throttling in Chrome 88](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
- That Chrome article does not say whether dedicated-Worker timers are throttled. — [Chrome for Developers](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
- The `worker-timers` library replaces `setTimeout`/`setInterval` with Worker-based timers "to prevent timer throttling in unfocused browser windows." This is a community claim, not browser documentation. — [worker-timers (chrisguttandin)](https://docsearch.algolia.com/mcp/docs/repo/chrisguttandin/worker-timers)
- Older Chrome policies: since Chrome 11, background timers run at most once per second. Since Chrome 57, background pages get a timer time budget, enforced after 10 s in the background. — [Chromium Blog 2011](https://blog.chromium.org/2011/03/getting-smoother-animated-web-content.html?hl=en_GB); [Chrome 57 background tabs](https://developer.chrome.com/blog/background_tabs?hl=en)

### Inferences
- Recommended config for fretlab: `LOOKAHEAD_MS = 25`, `SCHEDULE_AHEAD_S = 0.1`. Mobile main threads are busier, so 0.12–0.15 s is reasonable there. Raising `SCHEDULE_AHEAD_S` delays tempo changes by at most that amount, which is harmless for this drill.
- Run the tick from a tiny inline Blob Worker (`setInterval(() => postMessage('tick'), 25)`). The main thread receives `tick` and runs `scheduler()`. Even if a Worker timer is not exempt from throttling, an audible metronome keeps the page under minimal throttling in Chrome, so throttling is not a real risk while the click plays. A practical fallback: if `document.hidden` is true, pause the drill anyway (see section 7).
- Scheduler core:
  ```js
  while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
    scheduleClick(beatInBar, nextNoteTime);
    beatQueue.push({ beatIndex, time: nextNoteTime });   // for visuals + judging
    nextNoteTime += 60 / bpm;
    beatIndex++;
  }
  ```
  Keep the absolute beat index and its exact `time`. The strum judge needs the expected beat times, not times derived from the rAF loop.
- Click synthesis:
  - Use an `OscillatorNode` (square or sine) with 1500–2000 Hz on beat 1 (accent) and about 1000 Hz on beats 2–4. Accent beat 1 with about +6 dB of gain.
  - Gain envelope: `setValueAtTime(0, t)`, then `linearRampToValueAtTime(peak, t + 0.001)`, then `exponentialRampToValueAtTime(0.001, t + 0.03)`, then `osc.stop(t + 0.05)`.
  - Alternatively, use a pre-rendered `AudioBuffer`, either a noise burst or a `OfflineAudioContext`-rendered click.
  - The ~1 ms attack avoids a DC pop. Keeping the click short (≤50 ms) and high-pitched also helps with mic bleed (section 6).
  - These specific frequencies and timings are engineering choices, not values taken from a cited source.
- Create the `AudioContext` with `latencyHint: 'interactive'` (the default). Create it, or call `resume()` on it, from the Start button's user gesture.

### Gaps
- No authoritative 2026 source confirms whether dedicated-Worker timers in Chrome, Safari or Firefox escape background throttling. Safari/WebKit and Firefox background-timer policies were not verified.

## 2. Syncing visuals (rAF) to audio time: getOutputTimestamp, outputLatency, baseLatency, Bluetooth

### Takeaway
Light beats when the sound actually reaches the ear, not when it is scheduled. Convert the rAF timestamp into audio-context time with `getOutputTimestamp()`, which already accounts for output latency. Treat `outputLatency` as a hint only, because Bluetooth outputs add roughly 120–300 ms that browsers often under-report. Offer a manual or calibrated offset.

### Cited Findings
- `getOutputTimestamp()` returns two values:
  - `contextTime`: the sample frame currently being rendered by the output device, in the `currentTime` timebase.
  - `performanceTime`: an estimate of when that frame was rendered, in the `performance.now()` timebase (ms).
  It is Baseline "widely available" (since April 2021). `performanceTime` is an estimate. `contextTime` lags `currentTime` by roughly the output latency. — [MDN getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)
- Pattern for estimating the audio time currently being heard: `ts.contextTime + (performance.now() - ts.performanceTime)/1000`. MDN shows only the basic read-out example; this formula is its extrapolation. — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)
- Spec definitions:
  - `baseLatency` is "the number of seconds of processing latency incurred by the AudioContext" in passing audio from the destination node to the audio subsystem.
  - `outputLatency` is "the estimation in seconds of audio output latency," that is, from when the UA asks the host system to play a buffer until the first sample is processed by the device. It "depends on the platform and the connected audio output device hardware."
  - latencyHint values: `"interactive"` (lowest latency without glitching; the default), `"balanced"` and `"playback"`.
  - Web Audio 1.1 adds `renderSizeHint` (`"default"` = 128 frames, or `"hardware"`).
  — [W3C Web Audio API 1.1](https://www.w3.org/TR/webaudio-1.1/)
- `outputLatency` support: Chrome/Edge 102, Firefox 70, Safari 18.4 (including iOS Safari). Its purpose includes Bluetooth earbuds. The web.dev demo updates the value "in real time." — [web.dev, Synchronize audio and video playback](https://web.dev/articles/audio-output-latency); [caniuse](https://caniuse.com/mdn-api_audiocontext_outputlatency)
- Accuracy concerns:
  - Firefox's `outputLatency` returned values less than half of the true end-to-end latency in Jeff Kaufman's tests. This was tested when only Firefox had it.
  - Bluetooth headsets often report lower latency than they actually have.
  - A change in the reported value is a signal to re-measure.
  — [Jeff Kaufman, Browser Audio Latency](https://jefftkaufman.substack.com/p/browser-audio-latency)
- Firefox's value is higher for Bluetooth outputs, and A/V sync with Bluetooth remains imperfect. — [Mozilla bug 1671323](https://bugzilla.mozilla.org/show_bug.cgi?id=1671323)
- Fingerprinting concern: Firefox changes `outputLatency` and `getOutputTimestamp` when resistFingerprinting is on. — [Mozilla bug 1564422](https://bugzilla.mozilla.org/show_bug.cgi?id=1564422)
- Measured Bluetooth latencies (tap-to-sound on iOS):

  | Device | 2019 test | 2022 retest |
  |---|---|---|
  | AirPods (1st gen) | 274 ms | 296 ms |
  | AirPods 2 | about 178 ms | 153 ms |
  | AirPods Pro | about 144 ms | 167 ms |
  | AirPods Pro 2 | not tested | 126 ms |
  | Beats Studio3 | about 250 ms | not reported |
  | Sony WH-CH700N | about 225 ms | not reported |
  | iPad built-in speaker (baseline) | not reported | 83 ms |

  — [9to5Mac 2019](https://9to5mac.com/2019/12/22/airpods-latency-test/); [MacRumors](https://www.macrumors.com/2019/12/23/airpods-pro-bluetooth-latency/); [iMore 2022](https://www.imore.com/airpods/airpods-pro-2-latency-is-much-better-but-will-still-disappoint-heres-why)
- AirPods latency measured about 215–220 ms right after connecting and then decreased over time. iOS's predicted latency differed from the actual latency. — [Apple Developer Forums](https://developer.apple.com/forums/thread/679274)
- The draw loop in "Two Clocks" pops queued notes whose `time <= currentTime` on each rAF. It does not compensate for output latency. — [web.dev](https://web.dev/articles/audio-scheduling)

### Inferences
- Visual loop:
  ```js
  function frame(now) {
    const ts = ctx.getOutputTimestamp();
    const heard = ts.contextTime + (now - ts.performanceTime) / 1000 - userVisualOffset;
    while (beatQueue.length && beatQueue[0].time <= heard) highlight(beatQueue.shift());
    requestAnimationFrame(frame);
  }
  ```
  If `getOutputTimestamp` returns zeros, which can happen early or in some browsers, fall back to `ctx.currentTime - ctx.outputLatency - ctx.baseLatency`.
- Bluetooth is fatal for timing judgment unless the app calibrates. At about 150–300 ms, the user strums to a click they hear 150–300 ms late, which is a full beat at 160 BPM (375 ms per beat). Detect a likely Bluetooth or high-latency output (`outputLatency > 0.1`, or a calibration result above 120 ms) and show a "Wired headphones or speakers recommended" banner. Force calibration in that case.
- Re-read `outputLatency` every few seconds, or on `devicechange`. If it changes by more than 20 ms, invalidate the calibration and prompt again.

### Gaps
- No primary measurements of `outputLatency` accuracy on Chrome or Safari in 2025–2026 were found. Kaufman's accuracy data is Firefox-only and older.
- No data on Android Bluetooth latency (codec-dependent: SBC/AAC/aptX LL/LC3) was gathered.

## 3. Measuring round-trip latency and compensating strum timestamps; calibration flows

### Takeaway
No browser API reports true end-to-end (output plus input) latency. The reliable method is measurement:
- **Loopback beep:** play a click, detect it in the mic, and time the gap. This works with speakers only.
- **Strum-along calibration:** the user strums to 8–16 clicks; take the median offset. This captures output latency, input latency and the user's habitual anticipation together, and it also works with headphones.

Subtract the measured offset from every strum timestamp before judging.

### Cited Findings
- Measured round-trip latency (2016 MacBook Pro, macOS 11):

  | Browser | Default settings | Low-latency settings |
  |---|---|---|
  | Chrome | about 67 ms | about 19 ms |
  | Firefox | about 55 ms | about 14 ms |

  Low-latency settings means `latencyHint: 0` plus echoCancellation, noiseSuppression and autoGainControl disabled. — [Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)
- "There is not yet any way to ask a browser how much end-to-end latency there is." `MediaTrackSettings.latency` (Chrome) reported 10 ms regardless of the real value. The beep-and-detect loopback with an AudioWorklet is the most dependable method. — [Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)
- A guitar pedalboard web project reported about 15 ms input latency on macOS with Chrome and `echoCancellation: false`. — [Georgia Tech repository paper](https://repository.gatech.edu/server/api/core/bitstreams/35dcd5cd-c0a1-409a-a3b5-08e581c37938/content)
- Rhythm-game calibration design (Rhythm Quest devlog):
  - Distinguish audio latency, visual latency and input latency. Audio "is usually the largest," and Android is especially bad.
  - Tapping to an audio cue measures audio plus input latency. Tapping to a visual cue measures visual plus input latency. Subtracting the two gives the A/V offset.
  - A "standard" tap test uses about 10 taps with the min and max discarded. Designs with about 16 taps (around a minute) are criticized as slow.
  - Do not play sounds on taps during calibration.
  - Rhythm Doctor uses two phases: A/V alignment, then a "seventh beat" tap test for input.
  — [Rhythm Quest devlog 10](https://rhythmquestgame.com/devlog/10.html)
- Rock Band splits calibration into audio (strum along to drum beats) and video (strum when a needle crosses a meter). — [Harmonix, How to calibrate](https://www.harmonixmusic.com/blog/how-to-calibrate)
- Guitar Hero Live auto-calibrates, and an advanced slider shifts where in the note the strum registers. — [Activision support](https://support.activision.com/au/en/guitar-hero-live/articles/advanced-calibration-for-a-guitar-hero-live-controller)
- Yousician has a latency-calibration option in its Game tab. For mobile piano it recommends a buffer size of 256 or below. No public description of the algorithm or tolerance was found. — [Yousician support, Game tab](https://support.yousician.com/hc/en-us/articles/203751452-Game-tab); [Yousician piano calibration](https://support.yousician.com/hc/en-us/articles/115005198305-Calibrating-your-piano)
- Rocksmith+ says its own input and tone-chain processing adds negligible delay. It advises reducing system or TV audio latency instead (for example, game mode). — [Ubisoft, Minimizing audio latency on console](https://www.ubisoft.com/en-au/game/rocksmith/plus/news-updates/0ObO0tPaR4kiGmmgpkeJZ/minimizing-audio-latency-on-console)
- Humans tapping to a metronome typically tap *before* the beat, a pattern called negative mean asynchrony (NMA). Non-musicians show more NMA and more variability than musicians. — [Repp & Su 2013, Psychon Bull Rev](https://link.springer.com/article/10.3758/s13423-012-0371-2); [NCI student thesis](https://norma.ncirl.ie/4850/1/daeganfinlay.pdf) (small study, treat cautiously)

### Inferences
- Model: `judgedOffset = (onsetCtxTime - inputLatency) - (beatTime + outputLatencyEff)`. In practice, fold the unknown terms into one calibrated constant `K`: `offset = onsetCtxTime - beatTime - K`.
  - `onsetCtxTime` is the onset frame from the worklet converted to seconds (section 4).
  - `beatTime` is the scheduled `osc.start` time.
- Calibration flow (about 20 s):
  1. Ask for the setup the user will drill with (headphones or speakers).
  2. Play 4 count-in clicks, then 12 clicks at 80 BPM, and ask the user to strum a muted or open chord on each click.
  3. Pair each detected onset with the nearest click within ±250 ms.
  4. Discard the first 2 pairs, take the median, and reject outliers beyond the median ±2×MAD.
  5. Require at least 8 valid pairs and an SD below about 40 ms; otherwise ask the user to retry.
  6. Store `K` per output device (keyed by `deviceId`/label when available) in localStorage.
- A strum-along `K` includes the user's NMA, which is roughly tens of ms early. That is acceptable and arguably desirable for beginners, because judging is then relative to their own "feels on time." The downside: if `K` absorbs a habitually early or late feel, the app will not flag it. Optionally clamp `K` to a plausible range (for example 0–350 ms), or compare it with a loopback measurement.
- Optional automatic loopback (speakers only): play 5 clicks with the mic open and echoCancellation off, then detect the click onsets in the worklet. This gives output plus input latency without the human. Use it as a sanity check, or as the default `K` before the user calibrates.
- Default `K` if uncalibrated: about 50–70 ms on desktop wired setups, based on Kaufman's 55–67 ms default round trip. Mobile values are unknown, so require calibration on mobile.
- Always provide a manual "timing offset" slider (±300 ms, 5 ms steps), as rhythm games do.

### Gaps
- No published typical round-trip values for iOS Safari or Android Chrome in 2025–2026 were found. Android's historical variability is noted only qualitatively.
- The algorithms and tolerance windows Yousician and Rocksmith use for guitar onset timing are not public.

## 4. Onset timestamp accuracy from an AudioWorklet (currentFrame/currentTime, hop size)

### Takeaway
Inside `process()`, `currentFrame` (the integer sample index of the block start, stepping by 128) and `currentTime` share the context clock. The onset time is `(currentFrame + sampleOffsetWithinBlock) / sampleRate`, which is sample-accurate in principle. The real error comes from the detector's hop and window (a 128–512 sample hop gives 3–12 ms quantization at 44.1/48 kHz), plus the unknown input latency, which calibration absorbs. Do not assume blocks are 128 frames on iOS while the mic is active.

### Cited Findings
- `AudioWorkletGlobalScope.currentFrame` is an ever-increasing sample-frame counter for the block being processed. It increments by 128, the render quantum, after each block. `currentTime` equals the owning context's `currentTime`. — [MDN currentFrame](https://developer.mozilla.org/docs/Web/API/AudioWorkletGlobalScope/currentFrame); [MDN AudioWorkletGlobalScope](https://developer.mozilla.org/docs/Web/API/AudioWorkletGlobalScope)
- A WPT test verifies that worklet and main-thread timing match at 0, 128, 256 and 384 frames. — [WPT audioworkletglobalscope-timing-info](https://searchfox.org/firefox-main/source/testing/web-platform/tests/webaudio/the-audio-api/the-audioworklet-interface/audioworkletglobalscope-timing-info.https.html)
- AudioWorklet adds no internal buffering latency. Processing that needs a different block size, such as an FFT, requires a ring buffer. — [Chrome, Audio worklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern?hl=en)
- WebKit bug 251091: after `getUserMedia`, the render quantum became 960 frames instead of 128 on iOS 16.2, breaking Web Audio. — [WebKit bug 251091](https://bugs.webkit.org/show_bug.cgi?id=251091)
- Web Audio 1.1's `renderSizeHint: "hardware"` lets the UA choose a non-128 quantum. — [W3C Web Audio 1.1](https://www.w3.org/TR/webaudio-1.1/)

### Inferences
- In the worklet, compute a cheap per-sample or per-128-block onset feature:
  - high-pass filter at about 80 Hz, then an energy envelope or spectral flux on a 512–1024-sample window with a 128-sample hop;
  - adaptive threshold: `median + k·MAD` over about 0.5 s;
  - refractory period of about 80–100 ms, because a strum spans several strings.
- Refine the onset to the sample where the envelope first crosses the threshold within the block, then `postMessage({t: (currentFrame + i)/sampleRate})`. Messages carry exact timestamps, so `postMessage` delivery jitter does not matter.
- Use `inputs[0][0].length` instead of hard-coding 128, to cope with variable quanta (the iOS bug, `renderSizeHint`).
- Hop impact at 48 kHz: 128 hop ≈ 2.7 ms, 256 ≈ 5.3 ms, 512 ≈ 10.7 ms, 1024 ≈ 21 ms quantization. A 128–256 hop is comfortably below the 6 ms timing JND (section 5). Larger FFT windows smear onsets toward the window centre, which adds a constant bias; calibration absorbs that bias as long as calibration and drilling use the same detector.
- A guitar strum spreads over about 10–50 ms from the first to the last string (no source found; an engineering estimate). Timestamp the first string (the first threshold crossing), consistently in both calibration and judging.
- The input timebase: the onset's context time equals the moment the sample entered the graph. Physical sound happened about `inputLatency` earlier, which `K` covers.

### Gaps
- No source gives a standard formula or measured values for mic-input latency per browser. No API equivalent to `outputLatency` exists for input (Chrome's `MediaTrackSettings.latency` is unreliable per Kaufman).
- No verified figure for typical strum duration across strings was found.

## 5. Timing tolerance windows for beginners; early/late classification; chord changes

### Takeaway
Human timing perception is fine-grained: the JND for a displaced tone is about 6 ms, and offsets of about 30 ms or more start to sound like separate events. Beginners' strums with mic-detection noise, however, need generous windows. Rhythm games use ±16–50 ms for top grades and up to about ±100–160 ms before "miss." For a beginner chord-change drill, ±80–100 ms as "on the beat," up to about ±200 ms (or 25–30% of a beat) as "a little early/late," and beyond that "missed" is defensible. It is best expressed as a fraction of the beat, capped in ms.

### Cited Findings
- Friberg & Sundberg (1995): the JND for a timing shift of one tone in an isochronous sequence is about 6 ms absolute, for IOIs of 100–1000 ms. It is unaffected by musical training. — [Frontiers in Psychology 2017, citing Friberg & Sundberg](https://www.frontiersin.org/articles/10.3389/fpsyg.2017.01709); [abstract](https://typeset.io/pdf/time-discrimination-in-a-monotonic-isochronous-sequence-ynslrz5yhj.pdf)
- Tempo-change JND is about 2.5%, also unaffected by training. — [Frontiers 2017](https://www.frontiersin.org/articles/10.3389/fpsyg.2017.01709)
- Tone sequences offset by about 30 ms or more tend to be heard as separate streams. — [Hove et al., Psychon Bull Rev](https://link.springer.com/content/pdf/10.3758/BF03193772.pdf)
- osu!mania judgement windows:
  - PERFECT ±16 ms;
  - GREAT ±(64 − 3·OD) ms;
  - GOOD ±(97 − 3·OD) ms;
  - converted maps: MEH 121 ms, MISS 158 ms.
  — [osu! wiki, osu!mania judgement](https://osu.ppy.sh/wiki/id/Gameplay/Judgement/osu%21mania)
- Pump It Up uses asymmetric windows: Perfect −32/+96 ms, and in Rank Mode −8/+24 ms. — [Scrapbox Timing Window (secondary)](https://scrapbox.io/0b5vr/Timing_Window)
- Example implementations: Perfect 45 ms / Great 90 ms; another uses 25/50/100/150 ms for Perfect/Great/Good/Bad. These are illustrative, not standards. — [DEV, fair rhythm-game judgement windows](https://dev.to/skywalker_2de7de5f97df567/building-fair-rhythm-game-judgement-windows-in-javascript-1og9); [Godot rhythm skill](https://raw.githubusercontent.com/xGameBuilder/City-of-Voltures-AAA-Game-Title-/main/.agents/skills/godot-genre-rhythm/SKILL.md)
- Some games, such as Rift of the NecroDancer, define windows as fractions of a beat, so they scale with BPM. — [Steam discussion](https://steamcommunity.com/app/2073250/discussions/0/600770015625551529)
- Tappers anticipate the beat (NMA), and non-musicians are more variable. — [Repp & Su 2013](https://link.springer.com/article/10.3758/s13423-012-0371-2)

### Inferences
- Proposed fretlab windows, applied to `offset` after `K` compensation:
  - **On the beat:** |offset| ≤ min(90 ms, 0.18 × beat).
    - At 60 BPM (1000 ms beat): ±90 ms.
    - At 160 BPM (375 ms beat): ±67 ms.
  - **A little early / a little late:** up to min(220 ms, 0.4 × beat).
    - At 160 BPM: ±150 ms.
  - **Missed / no change:** beyond that, or no onset found.
  - A stricter "Tight" mode for later levels: ±40 ms / ±100 ms.
- The 90 ms figure stacks about 6–30 ms perceptual resolution, about 10–20 ms detector jitter, about 10–20 ms calibration residual and beginner variability. It roughly matches the rhythm-game "Good" tier (about 80–100 ms). It is a design choice, not a research-validated beginner threshold.
- Optional asymmetry: slightly widen the early side (for example −100/+80 ms), because NMA makes early strums the norm and the drill's main failure is being late after a chord change. Pump It Up's asymmetric windows show this is common practice.
- Chord-change judging: for each chord, the target is beat 1 of its bar.
  - Search for the first onset in [beat1 − earlyLimit, beat1 + lateLimit]. Ignore onsets on beats 2–4 for the judgment, though they can be shown as dots.
  - If the user strums only every bar, or every beat, both work.
  - Classify as early if offset < −onTimeWindow, late if offset > +onTimeWindow.
  - Report "a little late (+120 ms)" with the signed value.
  - Aggregate per session: median offset, % on time, and the worst transition (e.g. C→D).
- Optional chord verification: if the chord detector (another workstream) disagrees, label the change as "wrong chord" rather than as a timing result.
- In the one-minute-changes drill, count changes rather than judge timing. The metronome there is a pacing aid.

### Gaps
- No music-education study was found that specifies "on-time" tolerance windows for beginner guitarists. The proposed windows are extrapolated from perception JNDs and rhythm-game conventions.
- Repp & Su's numerical NMA values (often cited as roughly 20–80 ms for non-musicians) were not verified: the full text was behind a redirect.
- No official DDR or Yousician window values were found.

## 6. Mic picking up the metronome click (feedback / false onsets)

### Takeaway
Through speakers, the click itself becomes an onset in the mic about `K` ms after each beat, right inside the "late" window. Mitigations:
- headphones (best);
- gating detection during each click's expected arrival window;
- a click whose spectrum differs from guitar (very short, high-frequency);
- optionally echoCancellation, but it degrades music input and may add latency.

### Cited Findings
- Setting `echoCancellation: false` is the standard route for musical input. Developers report that it also stops AGC, which otherwise adjusts the level and adds latency. In Chrome (historically), `echoCancellation: false` turns off all of its audio processing. — [W3C public-audio list](https://lists.w3.org/Archives/Public/public-audio/2017JulSep/0078.html); [Mozilla bug 1274392](https://bugzilla.mozilla.org/show_bug.cgi?id=1274392)
- Hardware noise suppression may remain active unless `echoCancellation` is enabled or disabled appropriately. Chrome leaves hardware NS alone when `echoCancellation` is not enabled. — [Chrome, Disabling hardware noise suppression](https://developer.chrome.com/blog/disabling-hardware-noise-suppression/)
- `noiseSuppression`/`autoGainControl: false` had no audible effect on some devices. Safari rejects `{exact:false}`. Chrome 126 threw OverconstrainedError where Chrome 124 had accepted it. — [discuss-webrtc thread](https://groups.google.com/g/discuss-webrtc/c/PDZYMzAI-_Y)
- Disabling echoCancellation, noiseSuppression and autoGainControl is part of the low-latency configuration: round trip went from about 55–67 ms down to about 14–19 ms. — [Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)
- Rhythm Quest advises against audible sounds during tap calibration, because scheduled sounds carry latency and confuse the player. — [Rhythm Quest devlog 10](https://rhythmquestgame.com/devlog/10.html)

### Inferences
- Request the mic with ideal (not exact) constraints: `{audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}}`. Read back `track.getSettings()` and record what was actually applied.
- Click gating: every click is scheduled, so its arrival in the mic is predictable at `beatTime + K_loop`, where `K_loop` is the loopback delay. Suppress or desensitize onsets in [beatTime + K_loop − 15 ms, beatTime + K_loop + 40 ms].
  - The catch: this overlaps exactly with a "late" strum when `K` is roughly the same as `K_loop`.
  - Better: run detection on a band or feature where the click is distinguishable. For example, use a 1.5–2 kHz sine click and high-pass the click band out of the onset function, or notch it. Guitar strum energy concentrates roughly in 80 Hz–5 kHz with broadband transients, so a notch at the click frequency (Q≈10) removes most click energy while keeping strum transients. This is an engineering inference.
  - Alternatively, subtract a learned click template: during calibration in silence, record the click's mic response.
- The UI should recommend headphones (wired) or a low metronome volume in speaker mode. Offer a "visual-only metronome" option (no click, only the flashing timeline) during judged bars, or a count-in-only click.
- Turning echoCancellation on removes the click well, since the click is the far-end reference. However, it can suppress or warp sustained guitar tones and may re-enable AGC and NS, which hurts chord detection. Keep it off by default. A possible fallback is a second analysis path (EC on, timing only) if the click is a persistent problem.

### Gaps
- No measurement was found of how well browser AEC removes a metronome click from a guitar signal, or how much latency AEC adds.

## 7. Tempo changes mid-session, pause/resume, Page Visibility

### Takeaway
Change tempo at the next beat boundary: the scheduler reads `bpm` on each beat increment. Clicks already scheduled within the 100 ms lookahead play out. Pause with `ctx.suspend()`, which freezes `currentTime` so the beat grid stays valid. Alternatively, stop scheduling and re-anchor `nextNoteTime = ctx.currentTime + 0.1` on resume. Auto-pause on `visibilitychange` → hidden, because mic analysis and visuals are pointless in a hidden tab.

### Cited Findings
- A larger lookahead delays parameter changes such as tempo: changes take effect about one lookahead (about 0.1 s) later. — [web.dev](https://web.dev/articles/audio-scheduling)
- A page that produced sound in the last 30 s, or uses a live MediaStreamTrack, avoids intensive throttling. Hidden pages otherwise get 1 s timer alignment, and after 5 min 1 min alignment. — [Chrome 88 throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)

### Inferences
- Tempo change: apply it to `nextNoteTime` increments from the next beat onward. To avoid a bar with mixed tempos, queue the change for the next bar line (beat 1). Clear and rebuild the visual beat queue for beats not yet scheduled.
- Pause: call `ctx.suspend()`. Both clicks and the mic worklet stop advancing, and `currentTime` freezes. On resume, call `ctx.resume()`. Clicks already scheduled continue seamlessly.
  - Caveat: if the user stays paused while the mic stream keeps running, the input is not processed while suspended. That is fine.
  - Alternative "stop" semantics: stop the timer, drop pending beats, and on resume set `nextNoteTime = ctx.currentTime + 0.1` plus a 1-bar count-in.
- Visibility: on `document.visibilitychange` with `hidden`, pause and show "Paused – tab hidden". Do not auto-resume; require a tap, because iOS may also have interrupted the AudioContext.
- Handle `ctx.onstatechange`: on iOS the state can become `"interrupted"` or `"suspended"`, for example on a phone call. Treat this like a pause and re-calibrate if the output device changed.
- Ignore onsets in the first beat after resume or count-in. Compute session statistics only over judged bars.

### Gaps
- Safari/iOS-specific AudioContext interruption behaviour and background-timer policy were not verified with sources in this pass.
