# Browser Microphone Input & Audio Platform Constraints (fretlab)

Scope: capturing clean, low-latency guitar audio in a static HTTPS GitHub Pages app (desktop first; iOS Safari, Android Chrome) for tuner, chord checker and metronome drill. Research date: 2026-12-07. Items marked "(older)" predate 2025. Items marked "(well-established, spec/MDN)" are long-stable platform facts cited to the canonical spec/MDN page rather than a freshly fetched compat table.

## 1. getUserMedia constraints for instrument input (echoCancellation / noiseSuppression / autoGainControl / channelCount / sampleRate / latency) and per-browser honouring

### Takeaway
Request `{echoCancellation:false, noiseSuppression:false, autoGainControl:false}` as plain booleans (never `exact`), then verify with `track.getSettings()`. Chrome/Firefox desktop honour these well; Safari is the problem child: iOS Safari has a long-standing, still-open history of not fully disabling voice processing, and Safari 26 macOS returns stereo when EC is off even if `channelCount:1` is requested. `sampleRate`/`latency` constraints are weak or unimplemented in several engines, so treat the AudioContext rate as authoritative and design for whatever comes in.

### Cited Findings
- Plain `true/false` is a *preference* (browser tries, won't fail); `{exact: ...}` is a *requirement* that rejects with `OverconstrainedError` if unmet. Feature-detect with `navigator.mediaDevices.getSupportedConstraints()`. MDN lists autoGainControl as "Limited availability" (not Baseline). — [MDN autoGainControl](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/autoGainControl)
- Safari has been reported to throw `OverconstrainedError` for `echoCancellation: {exact:false}`; workaround suggested in WebKit thread: request audio with no/minimal constraints and then call `track.applyConstraints({echoCancellation:false,...})`. — [WebKit bug 179411 (older, 2017–2024 comments)](https://bugs.webkit.org/show_bug.cgi?id=179411); [WebKit list 2024-10](https://lists.webkit.org/pipermail/webkit-unassigned/2024-October/1191611.html)
- WebKit 179411 (2017): constraints "have no effect" on Safari 11 iPhone while Chrome/Firefox gave raw input; a 2024 comment reports same behaviour on iOS 17.6.1 and Safari 18.0/macOS 15. — [WebKit bug 179411](https://bugs.webkit.org/show_bug.cgi?id=179411)
- WebKit bug 192932 "Can not disable audio processing (lowpass)" — iOS capture path applies processing/low-pass that cannot be disabled (older). — [WebKit bug 192932](https://bugs.webkit.org/show_bug.cgi?id=192932)
- WebKit bug 311451 (filed 2026-04-03, status NEW, last modified 2026-10-08, rdar://174529097): once getUserMedia activates the mic on iOS 26, playback degrades (lower sample rate, stereo→mono); reporter states Safari effectively only uses the `echoCancellation` constraint, and `echoCancellation:false` did not prevent the degradation. A later comment says it persists in iOS/macOS 27 betas; related bug 326286 "REGRESSION (iOS 26.2 – 27): Audio output crackles while getUserMedia mic capture with echo cancellation is active". Reporter says macOS unaffected, later comment conflicts. No WebKit response/workaround. — [WebKit bug 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)
- Safari 26 macOS: `{echoCancellation:false, channelCount:1}` yields a **stereo** track; `{echoCancellation:true, channelCount:1}` yields mono. No Apple reply (Oct 2025). — [Apple Developer Forums 804765](https://developer.apple.com/forums/thread/804765)
- Safari iOS did not expose `echoCancellation` in `getSupportedConstraints()` until 13.3 (older). — [caniuse getSupportedConstraints echoCancellation](https://caniuse.com/mdn-api_mediadevices_getsupportedconstraints_return_object_property_echocancellation)
- Chrome 141 shipped `echoCancellation` as a non-boolean too: values `"all"` (remove all system playout) and `"remote-only"` (only PeerConnection audio), on desktop, Android, WebView; Chromium-only for the foreseeable future. Boolean `false` still disables. — [blink-dev Intent to Ship: echoCancellationMode](https://groups.google.com/a/chromium.org/g/blink-dev/c/x5nfoaUAUWY)
- Chrome's WebRTC AGC can audibly reduce loudness of sustained tones (relevant to sustained guitar notes) — reason to disable AGC. — [discuss-webrtc thread](https://groups.google.com/g/discuss-webrtc/c/PDZYMzAI-_Y)
- Firefox does not implement the `sampleRate` gUM constraint and (historically) could not connect a MediaStreamSource into an AudioContext with a different sample rate: "Connecting AudioNodes from AudioContexts with different sample-rate is currently not supported." — [Mozilla bug 1674892](https://bugzilla.mozilla.org/show_bug.cgi?id=1674892); [Mozilla bug 1725336](https://bugzilla.mozilla.org/show_bug.cgi?id=1725336); [Mozilla bug 1388586](https://bugzilla.mozilla.org/show_bug.cgi?id=1388586)

### Inferences
- Recommended capture code:
  ```js
  const base = { echoCancellation:false, noiseSuppression:false, autoGainControl:false,
                 channelCount:{ ideal:1 } };            // no sampleRate, no latency, no exact
  const audio = deviceId ? { ...base, deviceId:{ exact: deviceId } } : base;
  const stream = await navigator.mediaDevices.getUserMedia({ audio, video:false });
  const track = stream.getAudioTracks()[0];
  let s = track.getSettings();
  if (s.echoCancellation || s.noiseSuppression || s.autoGainControl) {
    try { await track.applyConstraints(base); s = track.getSettings(); } catch {}
  }
  // log s.sampleRate, s.channelCount, s.echoCancellation… to diagnostics panel
  ```
- Always down-mix in your own code (take channel 0 or the louder channel) rather than trusting `channelCount:1`, because of the Safari 26 stereo behaviour.
- Expect iOS to deliver processed ("voice") audio regardless of settings: tuner pitch detection (YIN/MPM on fundamentals 82–330 Hz plus harmonics) is robust to this, but chord checking (chroma/harmonic content) and onset detection should be tuned against real iPhone recordings; treat iOS as "best effort" and show a quality hint ("use headphones / an interface for best results").
- `getSettings()` reliably reflects EC/NS/AGC in Chromium/Firefox; on Safari it may report `echoCancellation:false` while voice processing still colours the signal (inferred from 179411/311451) — do not use getSettings as proof of a raw signal on iOS.
- Also inferred: with EC disabled, metronome clicks played through laptop speakers will leak into the mic. Gate onset detection around scheduled click times (you know them exactly from the AudioContext clock) instead of re-enabling EC, which would damage guitar sustain.

### Gaps
- Could not retrieve a reliable per-browser/version compat table for autoGainControl/noiseSuppression/channelCount/latency constraints (MDN/caniuse table did not render). Verify via [MDN browser-compat-data](https://github.com/mdn/browser-compat-data).
- No authoritative source found on whether Android Chrome actually bypasses the OS-level (VOICE_COMMUNICATION vs UNPROCESSED/VOICE_RECOGNITION) input preset when all three are false; device-dependent in practice.
- `latency` constraint support: no current source found; assume ignored.

## 2. AudioContext options (latencyHint, sampleRate), baseLatency/outputLatency, typical latency figures

### Takeaway
Create one AudioContext with `{latencyHint:'interactive'}` and **do not force sampleRate** (let it match the hardware, typically 48 kHz; 44.1 kHz on some macOS/Windows devices). `baseLatency` is broadly available (Safari 14.1+); `outputLatency` only since Safari 18.4 (Baseline 2025). Input latency has no standard API, so for practice-drill timing you need a calibration step (loopback/clap test) rather than reported numbers.

### Cited Findings
- `baseLatency`: Baseline widely available since April 2021; Safari 14.1+. — [MDN baseLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency); [caniuse baseLatency](https://caniuse.com/mdn-api_audiocontext_baselatency)
- `outputLatency`: Safari 18.4+; "Baseline 2025" (since March 2025). — [MDN outputLatency](https://developer.mozilla.org/docs/Web/API/AudioContext/outputLatency); [caniuse outputLatency](https://caniuse.com/mdn-api_audiocontext_outputlatency); [web.dev audio output latency](https://web.dev/articles/audio-output-latency)
- `latencyHint` in Safari: WebKit tracking bug from 2020; caniuse shows Safari 27.0 as supported but intermediate rows were unclear — treat as uncertain for Safari <27. — [WebKit bug 214258](https://bugs.webkit.org/show_bug.cgi?id=214258); [caniuse latencyHint](https://caniuse.com/mdn-api_audiocontext_audiocontext_options_latencyhint_parameter)
- AudioContext constructor options (`latencyHint`: `"interactive" | "balanced" | "playback" | seconds`; `sampleRate`). — [MDN AudioContext()](https://developer.mozilla.org/en-US/docs/Web/API/AudioContextOptions)
- iOS: known bug where `AudioContext.sampleRate` is not what you expect, causing heavily distorted playback; workaround libraries recreate the context if its rate differs from the hardware rate (older). — [ios-safe-audio-context](https://npmjs.com/package/ios-safe-audio-context); [WebKit bug 154538](https://bugs.webkit.org/show_bug.cgi?id=154538); [gist workaround](https://gist.github.com/aarongeorge/5249e062ad4bac1204c009185e4793bf)
- WebKit iOS 16 report: PCM delivered from an AudioWorklet arrives at fewer frames/sec than the requested context sampleRate (older). — [WebKit bug 251350 list post](https://lists.webkit.org/pipermail/webkit-unassigned/2023-January/1084367.html)
- Android CDD: recommended continuous **input** latency ≤ 30 ms and cold input latency ≤ 100 ms (recommendation, not requirement; older doc). — [Android CDD 5.6](https://android.googlesource.com/platform/compatibility/cdd/+/android-cts-9.0_r3/5_multimedia/5_6_audio-latency.md)
- Popular Android phones' average round-trip latency < 40 ms as of Jan 2021 (native apps, older). — [Android Developers Blog 2021](https://android-developers.googleblog.com/2021/03/an-update-on-androids-audio-latency.html)
- Chromium docs on measuring gUM→output latency note the figure excludes hardware buffer latency. — [Chromium latency tracing](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/docs/media/latency_tracing.md)

### Inferences
- Recommended: `const ctx = new AudioContext({ latencyHint: 'interactive' });` then `createMediaStreamSource(stream)`. Never pass `sampleRate` (Firefox would throw on mismatch with the mic; iOS can misbehave). Read `ctx.sampleRate` and parameterise all DSP (FFT bin width, YIN window) on it.
- Metronome: schedule clicks via `ctx.currentTime` lookahead scheduling; display/compare user onsets using `ctx.getOutputTimestamp()` and `outputLatency ?? baseLatency`, plus a user-run calibration offset stored in localStorage. Browser round-trip latency (mic→analysis→screen) is likely tens of ms on desktop and higher on Android/Bluetooth; Bluetooth output (AirPods) adds 100–300 ms (general knowledge; not verified in this pass) — warn users against BT headphones for the drill.
- For the tuner, latency is irrelevant beyond ~50 ms; only the drill timing judgement needs calibration.

### Gaps
- No 2025–2026 measured per-browser web input latency figures found (Chrome macOS/Windows, Safari iOS, Chrome Android). Recommend in-app loopback calibration instead of relying on published numbers.
- Could not confirm whether Chrome Android routes getUserMedia via AAudio low-latency path.

## 3. AudioWorklet vs AnalyserNode vs ScriptProcessorNode; frame transport, SharedArrayBuffer, cross-origin isolation on GitHub Pages

### Takeaway
Use **AudioWorklet** (supported in all current engines) to grab raw 128-frame quanta, accumulate into a ring buffer, and ship blocks (e.g. 2048 frames, hop 512) to the main thread or a Worker via `postMessage` with transferable `Float32Array`s — this is cheap enough at ~20–90 messages/s and needs no cross-origin isolation. SharedArrayBuffer requires COOP/COEP, which GitHub Pages cannot set; `coi-serviceworker` works but adds a first-load reload and complexity — not worth it for this app. AnalyserNode is fine for a VU meter/visuals; ScriptProcessorNode is deprecated.

### Cited Findings
- AudioWorklet render quantum is 128 frames per `process()` call; budget ≈ 3 ms per quantum at 44.1 kHz; use ring buffers to adapt 128-frame quanta to larger analysis blocks (example 512). Ring buffers fix size mismatch but code overrunning the budget still glitches. — [Chrome: Audio Worklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern)
- Same article: for heavy work, run processing in a DedicatedWorker and use SAB + Atomics instead of postMessage, because messaging causes repeated allocation and latency; ScriptProcessorNode buffer sizes were 256–16384. — [Chrome: Audio Worklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern)
- ScriptProcessorNode is deprecated in favour of AudioWorklet; runs on the main thread (well-established, spec/MDN). — [MDN ScriptProcessorNode](https://developer.mozilla.org/en-US/docs/Web/API/ScriptProcessorNode); [W3C Web Audio API](https://www.w3.org/TR/webaudio/)
- SharedArrayBuffer requires cross-origin isolation (COOP `same-origin` + COEP `require-corp`/`credentialless`); check `self.crossOriginIsolated`. — [web.dev cross-origin isolation guide](https://web.dev/articles/cross-origin-isolation-guide)
- GitHub Pages does not allow setting custom headers (COOP/COEP); long-standing community request. — [GitHub community discussion #13309](https://github.com/orgs/community/discussions/13309)
- `coi-serviceworker`: drop `coi-serviceworker.js` next to index.html, add `<script src="coi-serviceworker.js">`; must be same-origin, not bundled, HTTPS/localhost; **reloads the page on first visit**; options on `window.coi`: `shouldRegister`, `shouldDeregister`, `coepCredentialless` (default true), `coepDegrade` (fallback to require-corp), `doReload`, `quiet`. — [gzuidhof/coi-serviceworker](https://github.com/gzuidhof/coi-serviceworker)
- Such service-worker workarounds "can cause other problems" and COEP may block cross-origin subresources (fonts, CDNs, analytics). — [DEV: enabling COOP/COEP without touching the server](https://dev.to/stefnotch/enabling-coop-coep-without-touching-the-server-2d3n); [Wasmer docs](https://docs.wasmer.io/javascript-sdk/how-to/coop-coep-headers)

### Inferences
- Recommended pipeline (no SAB):
  - `capture-processor.js` (AudioWorkletProcessor): mixdown to mono (pick channel per user setting), write into a preallocated Float32Array of N=2048 or 4096; every HOP=512 frames, `this.port.postMessage(copy, [copy.buffer])`. At 48 kHz that's ~94 msgs/s — trivial. Return `true` from `process()`; connect the worklet to a muted GainNode → destination (or nowhere if the engine pulls disconnected nodes — Chromium/Safari require the node to be pulled; safest is output to a gain of 0 → destination).
  - Analysis (YIN/MPM pitch, chroma for chords, spectral-flux onsets) in a dedicated Worker (forward the MessagePort via `new AudioWorkletNode(..., {})` + `node.port` transfer, or relay through main). Keep analysis off the audio thread; never allocate inside `process()`.
  - Use AnalyserNode only for the level meter/waveform.
- Do not ship coi-serviceworker unless you later add WASM threads; it costs a reload on first visit, complicates caching/PWA service worker (only one SW per scope), and can break iOS edge cases. If needed later, prefer moving hosting to Cloudflare Pages/Netlify where `_headers` can set COOP/COEP.
- Tuner detection window: low E (82.4 Hz) needs ≥ ~2–3 periods → 2048 samples at 48 kHz (≈43 ms) is a good minimum; drop-D/7-string would need 4096.

### Gaps
- Did not fetch a fresh caniuse AudioWorklet table; AudioWorklet support in Chrome 66+, Firefox 76+, Safari 14.1+ is from memory — verify at [caniuse audio worklet](https://caniuse.com/mdn-api_audioworklet).
- No quantitative benchmark found for postMessage cost per message in AudioWorklet across browsers.

## 4. iOS Safari quirks (gesture resume, audio session, sample rate, interruptions, routing, silent switch) and Android Chrome quirks

### Takeaway
On iOS: create/resume the AudioContext inside a user tap, set `navigator.audioSession.type = 'play-and-record'` before getUserMedia where available, listen for interruptions (`audioSession` statechange, `ctx.onstatechange` → `"interrupted"`/`"suspended"`, track `mute`/`ended`), and rebuild the graph on resume. Expect output-quality degradation/crackle and volume ducking while the mic is open (open bugs in iOS 26/27). Re-prompting for mic permission is common.

### Cited Findings
- Audio Session API: `navigator.audioSession.type` values `auto | playback | transient | transient-solo | ambient | play-and-record`; under `auto`, a gUM mic track implies `play-and-record`, AudioContext implies `ambient`. `navigator.audioSession.state`: `active | interrupted | inactive`; `statechange` event fires on interruptions such as phone calls. Experimental, "Limited availability" (WebKit-only in practice). — [MDN Audio Session API](https://developer.mozilla.org/en-US/docs/Web/API/Audio_Session_API); [W3C Audio Session](https://www.w3.org/TR/audio-session/)
- MDN notes `play-and-record` may change routing on mobile (e.g. earpiece instead of speaker). — [MDN Audio Session API](https://developer.mozilla.org/en-US/docs/Web/API/Audio_Session_API)
- iOS 17.4: setting `play-and-record` still pauses other apps' audio when the mic is accessed; transient types could silence HTMLAudioElement output. — [WebKit bug 264473](https://bugs.webkit.org/show_bug.cgi?id=264473)
- Audio level switches to "VC" (voice-call) volume level when mic capture starts even with `play-and-record` set beforehand; volume drop when mic permission granted. — [WebKit bug 271305](https://bugs.webkit.org/show_bug.cgi?id=271305); [WebKit bug 218012](https://bugs.webkit.org/show_bug.cgi?id=218012)
- iOS 26/27: playback degraded (sample rate drop, mono) and crackling while gUM capture active; open. — [WebKit bug 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)
- iOS 26: mic capture can fail permanently after a media-services reset despite granted permission. — [WebKit bug 319706](https://bugs.webkit.org/show_bug.cgi?id=319706)
- iOS AudioContext sample-rate mismatch → distortion; recreate context. — [ios-safe-audio-context](https://npmjs.com/package/ios-safe-audio-context); [WebKit bug 215314](https://bugs.webkit.org/show_bug.cgi?id=215314)
- AudioContext autoplay policy: contexts created before a user gesture start `suspended`; call `ctx.resume()` in a gesture handler (well-established). — [MDN Web Audio best practices / autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Autoplay_guide)
- Microphone permission popup can be hidden in fullscreen on Safari. — [WebKit bug 274820](https://bugs.webkit.org/show_bug.cgi?id=274820)
- Android/Chrome: Oboe guidance — low latency requires requesting low-latency/exclusive mode and native sample rate (native apps; browsers choose internally). — [Android Oboe low latency](https://developer.android.com/games/sdk/oboe/low-latency-audio)

### Inferences
- "Start" button flow (single gesture): `ctx = new AudioContext(...)` (or `ctx.resume()`), `if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'`, then `await getUserMedia(...)`, then `await ctx.audioWorklet.addModule(...)`. Keep all of this in one click handler chain; on iOS, calling `resume()` after an await that isn't gesture-bound can fail, so call `ctx.resume()` synchronously first.
- Handle `ctx.onstatechange` (Safari exposes a non-standard `"interrupted"` state — from memory, verify), `document.visibilitychange`, `track.onended`/`onmute`, and `audioSession.onstatechange`; show a "Tap to resume" overlay rather than trying to auto-resume (requires gesture).
- Silent/ring switch: Web Audio on iOS is muted by the hardware silent switch when session is `ambient`/`auto` without mic; with mic active (`play-and-record`) output generally plays (behaviour has varied; from memory, unverified). Show a hint "metronome silent? check ring switch / volume".
- Routing: on iPhone with mic open, output may go to the earpiece or at reduced "call" volume (see 271305/218012) — offer a visual metronome (flash) as the primary cue on mobile and an audio click as secondary.
- Wired/USB-C interface on iPhone (class-compliant) becomes the input automatically; there is no deviceId choice granularity beyond what iOS exposes.

### Gaps
- No confirmed source on silent-switch behaviour for Web Audio + active mic in iOS 26/27.
- No authoritative per-version Safari support table for `navigator.audioSession` fetched (believed Safari 16.4+/17; MDN table did not render).
- Android Chrome specific quirks (e.g., OEM input presets, Bluetooth SCO switching when mic opens) not sourced in this pass.

## 5. Device selection, devicechange, stereo interfaces with guitar on one channel

### Takeaway
Call `enumerateDevices()` only after permission is granted (labels/deviceIds are empty before), persist the chosen `deviceId` and re-open with `{deviceId:{exact:id}}`, fall back to default on `OverconstrainedError`, and re-enumerate on `devicechange`. For 2-input USB interfaces (guitar on input 1 = left), request `channelCount:{ideal:2}` and let the user pick L/R/sum in the worklet.

### Cited Findings
- Bluetooth/headset routing differences: Chrome auto-switches on headset connection; Firefox does not (devicechange handling differs). — [Mozilla bug 1771029](https://bugzilla.mozilla.org/show_bug.cgi?id=1771029)
- Safari macOS with EC off produces stereo tracks regardless of channelCount:1 — so your code must handle 2-channel input anyway. — [Apple Developer Forums 804765](https://developer.apple.com/forums/thread/804765)
- `enumerateDevices()` returns empty labels until a gUM grant; `devicechange` event on `navigator.mediaDevices` (well-established, spec/MDN). — [MDN enumerateDevices](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/enumerateDevices); [MDN devicechange](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/devicechange_event); [W3C Media Capture and Streams](https://www.w3.org/TR/mediacapture-streams/)

### Inferences
- With EC/NS/AGC on in Chrome, stereo is downmixed to mono; disabling processing is what allows true 2-channel capture of interfaces in Chromium (from memory; verify with `getSettings().channelCount`).
- In the worklet: `const ch = inputs[0]; mono = mode==='L'?ch[0]: mode==='R'?(ch[1]??ch[0]) : avg`. Auto-detect: compute RMS per channel for 1 s, pick the louder if the other is < -30 dB relative.
- On `devicechange`: if the active track's `readyState === 'ended'` or its deviceId vanished, stop tracks, re-open default, notify user. Debounce (events fire in bursts).
- Input level: guitar into an interface with gain set low may be quiet; since AGC is off, provide an in-app input gain (GainNode before worklet or scale in analysis) and a clip indicator.

### Gaps
- iOS does not offer meaningful audioinput enumeration (generally one "iPhone Microphone"/external device); not verified with 2026 source.

## 6. Permission UX: Permissions API, denied-state recovery, secure context, iframes/permissions-policy

### Takeaway
`navigator.permissions.query({name:'microphone'})` works in Chrome, Safari (16+), and Firefox (shipped ~118/119, with Firefox-specific semantics: blocks may not show as "denied"). Always treat query results as hints, fall back to catching `NotAllowedError` from getUserMedia, and show per-browser recovery instructions. GitHub Pages is HTTPS so secure-context is satisfied; if ever embedded, the iframe needs `allow="microphone"`.

### Cited Findings
- Firefox intent-to-ship (2023): add "camera"/"microphone" to `permissions.query()` in Firefox 118/119 with adaptations: `"granted"` means persistent or one-time grant not revoked. — [Mozilla dev-platform intent](https://groups.google.com/a/mozilla.org/g/dev-platform/c/auH04v5gGk8)
- Firefox: blocked states not reflected correctly by permissions.query (temporary grants are). — [Mozilla bug 1924572](https://bugzilla.mozilla.org/show_bug.cgi?id=1924572); [Mozilla bug 1609427](https://bugzilla.mozilla.org/show_bug.cgi?id=1609427)
- Previously Firefox threw on `permissions.query({name:'camera'|'microphone'})` (older). — [Mozilla bug 1609427](https://bugzilla.mozilla.org/show_bug.cgi?id=1609427)
- iOS Safari re-prompts for camera/mic in standalone (home-screen) mode on navigation/hash change; repeated prompts reported again June 2025. — [WebKit bug 215884](https://bugs.webkit.org/show_bug.cgi?id=215884); [Apple Developer Forums 788518](https://developer.apple.com/forums/thread/788518)
- `permissions.query()` semantics and descriptors. — [MDN Permissions.query](https://developer.mozilla.org/docs/Web/API/Permissions/query); [W3C Permissions](https://www.w3.org/TR/permissions/)
- getUserMedia only exposed in secure contexts (`navigator.mediaDevices` undefined on http); iframe access governed by Permissions-Policy `microphone` / `allow="microphone"` (well-established). — [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia); [MDN Permissions-Policy: microphone](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Permissions-Policy/microphone)

### Inferences
- Error mapping: `NotAllowedError` → denied (show recovery), `NotFoundError` → no mic, `NotReadableError` → mic in use by another app / OS-level block (macOS System Settings ▸ Privacy ▸ Microphone for the browser), `OverconstrainedError` → retry without deviceId, `SecurityError`/`TypeError` → insecure context.
- Recovery copy: Chrome desktop — click the site-settings icon left of URL ▸ Microphone ▸ Allow, reload. Firefox — click the mic/permissions icon in the address bar ▸ clear "Blocked" ▸ reload. Safari macOS — Safari ▸ Settings ▸ Websites ▸ Microphone ▸ set site to Allow. iOS Safari — "aA" button ▸ Website Settings ▸ Microphone ▸ Allow (or Settings ▸ Apps ▸ Safari ▸ Microphone). Android Chrome — lock icon ▸ Permissions ▸ Microphone; also Android Settings ▸ Apps ▸ Chrome ▸ Permissions. Plus OS-level: macOS Privacy & Security, Windows Settings ▸ Privacy ▸ Microphone. (Menu paths from general knowledge; re-verify before shipping copy.)
- Use `permissionStatus.onchange` to auto-advance the UI when user flips the setting (Chromium/Safari).
- Don't call gUM on page load; show a "Connect guitar" screen explaining "audio never leaves your device" then request on tap.

### Gaps
- Exact Safari version that added `microphone` to permissions.query not confirmed in this pass (believed Safari 16).

## 7. Screen Wake Lock API: support, re-acquire on visibilitychange, iOS behaviour

### Takeaway
`navigator.wakeLock.request('screen')` is Baseline 2025 (Chrome, Safari 16.4+, Firefox 126+). It is released automatically whenever the page is hidden, so re-request on `visibilitychange` → visible. Home-screen web apps on iOS were broken until Safari 18.4.

### Cited Findings
- Screen Wake Lock now supported in all major browsers (Chrome, Safari, Firefox); MDN: Baseline 2025. — [web.dev: Screen Wake Lock supported in all browsers](https://web.dev/blog/screen-wake-lock-supported-in-all-browsers); [MDN Screen Wake Lock API](https://developer.mozilla.org/docs/Web/API/Screen_Wake_Lock_API); [caniuse wake-lock](https://caniuse.com/wake-lock)
- Lock released when page hidden; listen for `visibilitychange` and re-request. — [Chrome: Stay awake with the Screen Wake Lock API](https://developer.chrome.com/docs/capabilities/web-apis/wake-lock)
- WebKit bug 254545: wake lock failed in iOS 16.4 home-screen apps; Safari 18.4 release notes (2025-03-31): "Fixed Wake Lock API for Home Screen Web Apps." — [WebKit bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545); [Safari 18.4 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes)

### Inferences
- ```js
  let lock = null;
  async function keepAwake(){ try{ lock = await navigator.wakeLock?.request('screen'); }catch{} }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && practicing) keepAwake();
  });
  ```
  Request inside the Start gesture; it can be rejected (low battery/power saver) — ignore silently.
- Active getUserMedia capture doesn't by itself keep the screen on, so wake lock is needed for the drill/tuner views.

### Gaps
- No independent device testing found confirming the 18.4 standalone fix.

## 8. Battery/CPU, suspending analysis when tab hidden

### Takeaway
On `visibilitychange` → hidden: stop analysis and `ctx.suspend()`; optionally stop the mic tracks (turns off the OS recording indicator, saves battery) and re-acquire on return via a "Resume" tap. iOS will interrupt/mute capture in background regardless.

### Cited Findings
- iOS/WKWebView mutes getUserMedia mic in background. — [Apple Developer Forums 689182](https://developer.apple.com/forums/thread/689182)
- Audio processing must stay within ~3 ms per 128-frame quantum; overruns glitch — keep heavy DSP out of the worklet. — [Chrome: Audio Worklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern)
- `AudioContext.suspend()/resume()` release/reacquire the audio hardware (well-established). — [MDN AudioContext.suspend](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/suspend)

### Inferences
- Throttle analysis to what the UI needs: tuner ~20–30 Hz updates; chord checker 10 Hz; onset detection needs every hop (~10 ms) but is cheap (spectral flux on 512-hop). Drive UI with `requestAnimationFrame`, which auto-pauses when hidden.
- Gate expensive analysis with an RMS noise gate (skip pitch/chord when signal < threshold).
- Reuse preallocated typed arrays in Worker to avoid GC jank; avoid `AnalyserNode.getFloatFrequencyData` at 60 fps on mobile when the worklet path already provides frames.
- Stopping tracks when hidden on iOS may cause a new permission prompt on return (see §6 re-prompt bugs) — trade-off: prefer `ctx.suspend()` + keep track on desktop; on iOS, expect the system to interrupt anyway and rebuild on return.

### Gaps
- No measured battery/CPU figures for web pitch detection on mobile found.
