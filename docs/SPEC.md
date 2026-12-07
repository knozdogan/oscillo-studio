# oscillo: technical specification for the app that listens to every string

**oscillo** can ship as a fully static, serverless **Vite + TypeScript + Preact/signals (or Svelte 5)** single-page app on GitHub Pages. It needs **no SharedArrayBuffer and no COOP/COEP headers**. oscillo replaces the retired working name "fretlab". An AudioWorklet captures microphone audio and passes transferable `Float32Array` chunks to a Worker, which does all the DSP. The tuner uses MPM/NSDF (pitchy) with a 4096-sample window, a 512-sample hop and parabolic interpolation, which meets the ±1 cent target on clean input. The chord trainer does not have to recognise chords from scratch. It checks a chord whose target is already known, a much easier problem than open recognition, but one with a hard physical limit. From one microphone and a single strum, you can independently verify only **3 of 6 strings for E, Em and G, 3 of 5 for C/A/Am, 3 of 4 for D/Dm and 2 of 3 for E5/A5**. The other strings sit on an octave or twelfth harmonic of a lower chord note. The approved design therefore needs three additions: a new **"Can’t check in a strum"** string state, a **string-by-string** check mode, and a match score whose denominator is "checkable strings". The drills run on a Web Audio metronome with a 25 ms / 100 ms lookahead, a strum-along latency calibration (one constant `K`) and timing windows that scale with the beat (`±min(90 ms, 0.18 × beat)` counts as "on the beat"). The biggest risks are:
- iOS Safari not fully disabling voice processing;
- laptop mics losing the low-E fundamental;
- 120–300 ms of Bluetooth output latency;
- Safari's 7-day storage-wipe rule.

The approved UI design is the single source of truth for product requirements and is carried over below in full. It still has about 25 gaps or inconsistencies to resolve. The main ones are missing mic-permission screens, missing string states, a Turkish suffix that is hard-coded to one chord, and fingers shown by colour alone, which conflicts with WCAG 1.4.1. The name is **oscillo** (domain oscillo.studio, repository `oscillo-studio`). No trademark database was searched for it (§21).

## 0. How to read this spec: four markers, one source of truth

Every number carries an origin tag:

| Tag | Meaning |
|---|---|
| **[D]** | From the approved design (`ui_design_inventory`). Binding product requirement. |
| **[S]** | Sourced fact, with an inline link. |
| **[E]** | Engineering starting value. A design choice not validated by a source; tune it on real recordings. |
| **[C]** | Computed from first principles: equal temperament with A4 = 440 Hz (`f = 440·2^((m−69)/12)`), and DFT bin width `fs/N`. Easy to recheck. |

If the design inventory and the research notes disagree on product or UI matters (screens, states, copy, tokens, chord data), the design wins. The exception is where the design promises something that is technically impossible; those cases are flagged as design gaps in §18. Code, API names, config and UI copy keep their original form. Replace the "fretlab" wordmark and the "FRETLAB — DESIGN DIRECTION v2" header in the design files with the lowercase wordmark `oscillo` (same 700 weight, 19px/18px, −0.03em). In code it comes from one `APP_NAME = 'oscillo'` constant and an `app.name` i18n key (§21).

## 1. Product scope: four screens, two languages, one instrument metaphor

### 1.1 Principles and user flow

The target user is a **beginner electric guitarist**. The languages are **English (default) · Türkçe**. Hosting is **GitHub Pages, static, HTTPS** [D]. The guiding line is "Show the guitar, not a dashboard." Every screen mirrors the instrument: the headstock when you tune, the neck when you play a chord.

**Visual rules [D].**
- The UI is **dark only**: matte charcoal surfaces and warm off-white type.
- One soft green (#9AD1AC) means "right" and one amber (#E39A4F) means "not yet".
- No glow and no neon. A light theme was shown and rejected on 2026-12-07.
- Every status pairs colour with a word or an icon (✓, ↑, ↓, ×).
- Fingers are shown by colour, not by number: index blue, middle yellow, ring pink, pinky purple.

**User decisions built into the design [D].**
- Pegs on the **left**.
- Horizontal neck, thinnest string on top, **no orientation toggle**.
- Left-hand legend drawn palm towards the viewer, thumb on the left.
- Static neck on the left, live panel on the right.
- Mobile is in scope, with a bottom tab bar.
- Two Practise drills.
- A "roll the key" arrow plus "Wrong way? Flip arrow".
- Fret headers "Fret 1…" / "1. perde…".
- Plain string labels such as "6 · E".

**The five-step flow [D].**
1. **Open.** Language follows the browser; the EN/TR switch is always in the top bar.
2. **Allow microphone.** Explain why first. If permission is denied, show how to re-enable it in the browser.
3. **Tune.** Pegs turn green one by one; "Continue to chords" appears at 6/6.
4. **Play a chord.** See it on the neck, strum once, get a verdict per string.
5. **Practise changes.** 60-second drills, personal bests, and a daily streak saved in the browser.

**"Hands on the guitar" rules, also binding [D].**
- "Space = listen / pause, ← → = previous / next chord".
- Note names readable from 1.5 m.
- Readings are smoothed and the display freezes in silence.
- The screen stays awake while practising (Wake Lock).

The design board leaves three questions open: laptop or phone, amp speaker or USB interface, and 6-in-line or 3+3 headstock. This spec decides: **laptop first, phone-ready**; mic and USB interface both supported; **6-in-line only** in v1 (§18).

### 1.2 Desktop screens (1280×800)

**Shared top nav [D].**
- Left: the wordmark `oscillo` (700 weight, 19px, −0.03em).
- Centre: the Tune/Chords/Practise segmented control. Track #1C1C1E, r12, p4. Active item #2E2E33, weight 600, r9, padding 8×16.
- Right: mic status (8px dot plus label) and the EN/TR segmented control. Track r10 p3, buttons r7, 13px 600, `aria-pressed`, `role=group aria-label="Language"`.
- Layout: nav height 64, horizontal padding 28, body padding `0 28 28`, column gap 16. On three-column screens the left aside is 196px and the right aside is 300px [D].
- **In production the mic indicator is bound to real state on every screen.** The static green "Listening" on the Tuner and Chords mocks is a mock artefact.

#### Tuner: headstock view [D]

**Left section.** 440px wide, r24, #1C1C1E, `overflow:hidden`, holding the 440×708 headstock SVG.
- Top-left: "Your headstock" (13px #A09E98) with "6-in-line" (15px 600).
- Top-right: the "Wrong way? Flip arrow" pill. Icon of two opposed vertical arrows, 1px #3A3A40 border, 12px 500 #C4C1BA, min-h 32.

**Headstock geometry.**
- Path `M204 560 L204 540 L152 478 L144 96 L176 34 L316 500 L316 560 Z`: a sharp triangular 6-in-line shape, tip at top-left, no truss-rod hole.
- Fingerboard x204–316 (112 wide). Nut rect x200 y554, 120×11. First fret at y652.
- Six pegs at `y = 443 − i·62`. i = 0 is 6/E at the bottom, nearest the nut; i = 5 is 1/e at the top.
- Each peg has a post at `px = 190 − i·1.6`, drawn as washer r15, ring r10 and post r7 with a slot. A chrome shaft runs to x124, and the key shape spans x76–124.
- Each key is labelled with its string letter (E A D G B e) in Geist 15 700 #121212 at x101.
- Strings run straight up from y708 to the nut (x = 214.5, 232.7, 250.9, 269.1, 287.3, 305.5), then angle to their posts.

**Peg states.**

| State | Look |
|---|---|
| Selected and out of tune | Key fill #EDEBE6, 3px stroke in the status colour (amber), amber roll arrow |
| Selected and in tune | Fill #9AD1AC, 3px green stroke, no arrow |
| Done | Fill #9AD1AC |
| Idle | Chrome gradient |

The active string is drawn white and 1px thicker.

**Roll arrow.** Amber #E39A4F, 3.5px stroke with a filled head. It is an elliptical arc beside the key at x82, spanning ±24 around the peg y. Its direction is `up = (cents < 0) XOR flip`. The Flip toggle inverts both the arrow and the instruction line [D].

**Right section.** flex 1, padding 28×36, gap 14.
- **Top row, left:** mono caption "String {num} · {NOTE}{octave}" (e.g. "String 4 · D3") and the 150px note.
- **Top row, right:** cents label in Geist Mono 40px in the status colour ("+14¢"); "{hz} Hz → {target} Hz" (mono 14); status pill `{icon} {word}` on green #1F3327 or amber #3A2717.
- **Cents ruler.** SVG viewBox 740×96. Green zone x333–407 (about ±5¢). 21 ticks at `x = 20 + i·35`, 5¢ apart, with majors at −50/−25/0/+25/+50. Green centre line at x370. Marker circle r14 at `x = 370 + cents·7` in the status colour. Edge labels "♭ {prev semitone}" and "{next semitone} ♯" (mono 13).
- **Pitch trail.** Caption "Pitch trail · last 4 seconds", then a 740×84 SVG with a dashed baseline (`4 6`) and a 41-point, 2.5px #EDEBE6 polyline at `y = 42 − cents·0.8`.
- **Instruction bar.** #26262A, r14, `margin-top:auto`. A refresh-arrow icon in the status colour, then "**{pegVerb}.** {pegLine}".
- **String chips.** Six chips (flex 1, min-h 64, r14, 2px border; label 20px 600, sub 12px), followed by the light "Continue to chords →" button (flex 1.6, r14, 15px 600).

**Chip states.**

| State | Background | Border | Sub-label |
|---|---|---|---|
| Selected | #2E2E33 | #EDEBE6 | "listening…" |
| Done | #232326 | #3F6B4F | green "✓ tuned" |
| Idle | #232326 | transparent | "String N" |

**Status rule.** In tune if |c| ≤ 5. c > 5 shows "↓ Sharp" with "Loosen peg". c < −5 shows "↑ Flat" with "Tighten peg" [D].

**Reference frequencies.** E2 82.41, A2 110.00, D3 146.83, G3 196.00, B3 246.94, E4 329.63 Hz [D].

#### Chords: labelled neck [D]

**Left aside (196px, padding 22×18).**
- "Open chords" grid, 3 columns: C D E G A Am Em Dm.
- "Power chords" grid: E5 A5.
- Footer note: "Barre chords (F, Bm…) unlock once you hit 80% on open chords."
- Grid buttons: 44h, r10, 16px 600. Selected = #121212 text on #EDEBE6.

**Centre (padding 24×28, gap 18).**
- **Header row:** prev round button (44×44), 56px chord name, full name (16px 500), note list (mono 13, e.g. "E · B · G"), next button.
- **Column header** (mono 12 #A09E98): "String" (148px), "nut", "Fret 1".."Fret 4". Turkish: "1. perde".."4. perde" and "eşik".
- **Six rows, 58px each,** top to bottom 1 · e, 2 · B, 3 · G, 4 · D, 5 · A, 6 · E.
  - Label: "{num} ·" (mono 15 500 #A09E98) plus the string name (18px 600).
  - Hint (12px): "thinnest · ♪ E" on string 1, "thickest · ♪ E" on string 6, "♪ {note}" otherwise, "–" if the string isn't played.
  - String thickness 1.6/2/2.8/3.4/4/5 px (1→6). Played strings #B8B2A6; × strings #4E4740.
- **Cells.**
  - Nut cell: 44px with a 6px #E6DECB border. Fret wires: 3px #8A867E.
  - Open string: ○, a 26px ring, 2px #EDEBE6, #1C1C1E fill.
  - Not played: × in #A09E98.
  - Fretted: a 34px finger-coloured dot with a 2px #121212 border and `role=img aria-label=<finger name>`.
- **Hand legend strip** (#232326, r16):
  - 92×138 hand SVG and Index/Middle/Ring/Pinky chips.
  - "Your fretting hand, palm towards you. Each dot on the neck is the matching fingertip. **○** play open · **×** don’t play".
  - "Thinnest string on top, thickest at the bottom, as the guitar faces you."
- **The centre neck is static and shows no live feedback** [D]. There is no piano keyboard on this screen; that was an approved decision.

**Right panel (300px).**
- "Match" caption, a 64px score ("—" or "NN%") and a word: "Not played yet" (#A09E98), green "Clean" at ≥ 90, amber "Almost" below 90.
- "Live · what I hear" with a status chip: pulsing dot (opacity 1/0.35), green "Listening" or grey "Not listening".
- Six live rows (28px), labelled "1 e"…"6 E". Each has a mini neck (22px nut cell, frets 1–4), a 16px state dot at the expected position and a 32×6 level meter.
- Design string states:

| State | Look |
|---|---|
| Ringing | Filled and bordered #9AD1AC, opacity `0.45 + 0.55·level` |
| Muted / weak | Unfilled solid #E39A4F ring, amber meter |
| Not yet heard | Dashed #6E6B66 ring |
| × string | Line #3A332D, no dot |

- Message box:

| State | Title | Body | Colours |
|---|---|---|---|
| Not listening | "Ready when you are" | "Press Start listening, then strum the chord." | #26262A |
| Listening, nothing fresh | "Strum again" | "I’m listening. Every string lights up as it rings." | #26262A |
| Weak string | "String {n} ({name}) sounds muted" | "Press closer to the fret wire and arch your finger so it doesn’t touch the string below." | amber on #3A2717 |
| All clean | "Every string rings" | "Move on to the next chord." | green on #1F3327 |

- Primary button, 56h: "Stop listening" (square icon) / "Start listening" (mic icon).
- Shortcut hint (mono 12): "Space start/stop · ← → change chord".
- Prev/next wraps around the list.

#### Practise: one-minute changes [D]

**Left aside.**
- "Drills" list:
  - Selected: "One-minute changes" / "Two chords, back and forth".
  - Link: "Progression" / "Chords in time with a metronome".
  - Disabled: "Strumming" / "Coming later".
- "Chord pairs · best": five "X ↔ Y" rows with the best score in mono. Selecting a pair resets the drill to count 0, 0:60.

**Main.**
- Caption "One-minute changes · A ↔ D".
- 88px count with "clean changes" beneath.
- Mono 34 clock ("0:SS") and "Best {n} · {diff} to beat it" or "Best {n} · ahead of pace".
- 8px progress bar, `(60 − secs)/60`.
- NOW card: green "NOW" tag, 44px name, full name, mini neck (6×30px rows, 26px nut, 22px dots, 18px ○/×).
- NEXT card: opacity 0.7, grey tag.
- Footer tip with a green check: "Each clean chord the mic hears counts as a change. Hands on the guitar, no clicking."

**Right aside.**
- "Live · {NOW chord}" rows (26px, 14px dots, green meters only).
- "Last 7 sessions" bar chart: 7 bars, height `8 + 56·v/max`, today #EDEBE6 and the rest #3A3A40, with captions "7 sessions ago" … "Today".
- "Streak" "4 days" and "Best" tiles.
- Metronome bar: "Metronome", − / "{bpm} BPM" / +. **Range 40–160, step 5, default 70.**
- CTA states: "Start 60 seconds" (play), "Pause", "Resume", and "Go again" after 0:00.

#### Practise: progression [D]

**Left aside.** The drills list (Progression selected) and "Progressions", four rows of min-h 48:

| Progression | Style |
|---|---|
| "G – C – D – Em" | "Pop · the four-chord song" |
| "C – Am – Dm – G" | "Ballad" |
| "E5 – A5 – E5 – A5" | "Rock · power chords" |
| "A – D – E – A" | "Folk · three chords" |

**Main.**
- Caption "Progression · {style}" and title "G  –  C  –  D  –  Em" (30px).
- Meta: "Beats per chord **4**", "Loop **{n}**".
- Four-bar timeline:
  - Each bar shows the chord name (30px), a state label ("playing", "next", green "✓ clean", amber "! late") and four 8px beat dots.
  - Current bar: done beats #8A867E, current beat #EDEBE6, upcoming #3A3A40, with a 2px #EDEBE6 border on #232326.
  - Past bars #3A3A40; future bars #2E2E33.
- NOW card (3fr) and NEXT card (2fr, opacity 0.75).

**Right aside.**
- Live rows.
- "This session" tiles: "Clean bars" "{clean} / {total}"; "Timing" green "On the beat" or amber "A little late".
- Tip line, either "Change on beat 1. Start moving your fingers on beat 4 of the bar before." or "You reached D a little late. Lift your fingers on beat 4 and land on 1."
- Metronome, and the CTA "Start" / "Pause" / "Resume".

The mock's "6 ticks per beat" only drives its animation. In production, time comes from the audio clock (§8).

### 1.3 Mobile screens (390×844)

Mobile is a single-column subset of the same dictionaries and logic, not a new design [D]. **One responsive codebase with one breakpoint is enough**; 768px is proposed [E].

**Shell.**
- 56px header (padding 16): wordmark, mic status, EN/TR (12px).
- 76px bottom tab bar: padding 8/16/18, border-top 1px #26262A, `nav aria-label="Main"`.
- Three equal tabs, each with a 22px stroke icon and a 12px label. Tune icon: path `M9 3v7a3 3 0 0 0 6 0V3M12 13v8`. Chords: a grid. Practise: a stopwatch.
- Active tab #EDEBE6 600; inactive #A09E98. Practise stays active on both drills.

**MobileTuner.**
- An r22 card, 420px tall. Left: the cropped headstock (210×420, viewBox `30 30 300 600`). Right: mono "String 4 · D3", 104px note, mono 30px cents, "{hz} Hz<br>→ {target} Hz", status pill and Flip pill.
- Below the card: cents ruler (62px tall, ellipse marker rx18 ry24, 3px centre line), instruction bar (14px), and a 6-column chip grid (min-h 56, label 18px, sub 11px showing "✓", "…" or the string number).
- **Not on mobile:** the pitch trail, "Continue to chords" and the "Your headstock · 6-in-line" caption [D].

**MobileChords.**
- 44px name with 44px prev/next buttons.
- A horizontally scrolling row of all 10 chord chips (40h pills, min-w 48, no section labels).
- Neck card: row height 32, a 40px label column with "6 E"-style labels, a 30px nut cell with a 5px nut, 2px fret wires, 26px dots. No per-string "thickest/♪" hints.
- A 44×66 hand with a 2×2 legend. No orientation note.
- Live card: 15px rows, 11px dots, 28×5 meters. It shows the message **title only**, a 28px score with its word, and a 44h "Start/Stop listening" CTA. No barre note and no shortcut hint.

**MobilePractice.**
- Segmented control "One-minute changes | Progression" (`role=tablist`, track #1C1C1E r12 p3).
- Scrolling pair chips ("A ↔ D 31").
- Counter card: 54px count, 26px clock, "Best 31 · 8 to beat it", 6px progress.
- NOW card: 36px name, 24px rows, 20px dots.
- Compact NEXT row: 24px name plus dots in the finger colours the next chord uses.
- Live card.
- 44×44 metronome ± ("70" over "BPM") beside a 52h CTA.
- **Not on mobile:** history chart, streak, best tile, tip line, drill descriptions.

**MobileProgression.**
- Scrolling progression chips (label only).
- Meta line: "{style}" and "Loop **3** · Clean bars **x/y**".
- Four bar cards: 20px name, 10px state, 6px beats.
- NOW card, compact NEXT row and live card.
- One-line timing, "**On the beat** · {tip}", ellipsis-truncated.
- Metronome and CTA.

`Mobile.dc.html` is not listed in canvas.json. It is superseded; do not build from it [D].

### 1.4 Copy dictionaries (exact EN / TR)

Each screen carries an inline `L = { en, tr }` dictionary; together they become `en.json` / `tr.json` [D]. Typographic apostrophes (’) and "…" are preserved.

**Shared nav.** tune "Tune" / "Akort"; chords "Chords" / "Akorlar"; practise "Practise" / "Antrenman"; listening "Listening" / "Dinliyor"; micOff "Mic idle" / "Mikrofon beklemede".

| Screen · key | EN | TR |
|---|---|---|
| tuner.headstock | Your headstock | Gitarının başı |
| tuner.headstockAria | Headstock with six tuning pegs on the left | Burguları solda olan gitar başı |
| tuner.string | String | Tel |
| tuner.trail | Pitch trail · last 4 seconds | Perde izi · son 4 saniye |
| tuner.next | Continue to chords | Akorlara geç |
| tuner.tuned / listen | tuned / listening | akortlu / dinleniyor |
| tuner.inTune / sharp / flat | In tune / Sharp / Flat | Akortlu / Tiz / Pes |
| tuner.tighten / loosen | Tighten peg / Loosen peg | Burguyu sık / Burguyu gevşet |
| tuner.done | Peg is spot on | Burgu tam yerinde |
| tuner.rollUp | Roll the key so its front edge moves up | Anahtarı ön yüzü yukarı gidecek şekilde çevir |
| tuner.rollDown | Roll the key so its front edge moves down | Anahtarı ön yüzü aşağı gidecek şekilde çevir |
| tuner.toRaise | " to raise the pitch." | ", ses yükselir." |
| tuner.toLower | " to lower the pitch, then come back up to it." | ", ses düşer; sonra aşağıdan gelerek ayarla." |
| tuner.flip | Wrong way? Flip arrow | Ters mi? Oku çevir |
| tuner.doneLine | Pick the next string. | Sıradaki teli çal. |
| tuner (literal) | 6-in-line | 6-in-line (not translated) |
| chords.open / power | Open chords / Power chords | Açık akorlar / Power akorlar |
| chords.barre | Barre chords (F, Bm…) unlock once you hit 80% on open chords. | Barre akorlar (F, Bm…) açık akorlarda %80’e ulaşınca açılır. |
| chords.prevAria / nextAria | Previous chord / Next chord | Önceki akor / Sonraki akor |
| chords.stringCol / nut / fretWord | String / nut / Fret (→ "Fret 1") | Tel / eşik / perde (→ "1. perde") |
| chords.thickest / thinnest | thickest / thinnest | en kalın / en ince |
| chords.orient | Thinnest string on top, thickest at the bottom, as the guitar faces you. | En ince tel üstte, en kalın tel altta, gitar sana dönükken gördüğün gibi. |
| chords.handAria | Left hand, palm towards you, thumb on the left: index blue, middle yellow, ring pink, pinky purple | Sol el, avuç sana dönük, başparmak solda: işaret mavi, orta sarı, yüzük pembe, serçe mor |
| chords.index…pinky | Index / Middle / Ring / Pinky | İşaret / Orta / Yüzük / Serçe |
| chords.handNote | Your fretting hand, palm towards you. Each dot on the neck is the matching fingertip. | Perde elin, avucun sana dönük. Saptaki her nokta aynı renkli parmak ucu. |
| chords.openStr / mute | play open / don’t play | açık çal / çalma |
| chords.match / live | Match / Live · what I hear | Eşleşme / Canlı · duyduğum |
| chords.liveOn / liveOff | Listening / Not listening | Dinliyor / Dinlemiyor |
| chords.clean / almost / notYet | Clean / Almost / Not played yet | Temiz / Neredeyse / Henüz çalınmadı |
| chords.stringWord + mutedTitle | String … " sounds muted" | Tel … " boğuk duyuluyor" |
| chords.mutedBody | Press closer to the fret wire and arch your finger so it doesn’t touch the string below. | Perde teline daha yakın bas, parmağını kavisli tut ki alttaki tele değmesin. |
| chords.cleanTitle / cleanBody | Every string rings / Move on to the next chord. | Bütün teller çınlıyor / Sıradaki akora geç. |
| chords.waitTitle / waitBody | Ready when you are / Press Start listening, then strum the chord. | Hazır olduğunda / Dinlemeyi başlat, sonra akoru çal. |
| chords.againTitle / againBody | Strum again / I’m listening. Every string lights up as it rings. | Tekrar vur / Dinliyorum. Her tel çınladıkça yanar. |
| chords.listen / stop | Start listening / Stop listening | Dinlemeyi başlat / Dinlemeyi durdur |
| chords.keys | Space start/stop · ← → change chord | Boşluk başlat/durdur · ← → akor değiştir |
| chords.fullNames | C major, D major, E major, G major, A major, A minor, E minor, D minor, E power chord, A power chord | Do majör, Re majör, Mi majör, Sol majör, La majör, La minör, Mi minör, Re minör, Mi power akor, La power akor |
| practise.drills | Drills | Çalışmalar |
| practise.d1 / d1s | One-minute changes / Two chords, back and forth | 1 dakika değişim / İki akor arasında gidip gel |
| practise.d2 / d2s | Progression / Chords in time with a metronome | Akor dizisi / Metronomla, zamanında akorlar |
| practise.d3 / soon | Strumming / Coming later | Ritim / Yakında |
| practise.pairs | Chord pairs · best | Akor çiftleri · rekor |
| practise.clean / best | clean changes / Best | temiz geçiş / Rekor |
| practise.ahead / behind | ahead of pace / to beat it | tempodan önde / rekor için |
| practise.now / next | NOW / NEXT | ŞİMDİ / SIRADAKİ |
| practise.tip | Each clean chord the mic hears counts as a change. Hands on the guitar, no clicking. | Mikrofonun duyduğu her temiz akor bir geçiş sayılır. Ellerin gitarda kalsın, tıklamaya gerek yok. |
| practise.live / liveOn / liveOff | Live / Listening / Paused | Canlı / Dinliyor / Duraklatıldı |
| practise.history / weekAgo / today | Last 7 sessions / 7 sessions ago / Today | Son 7 çalışma / 7 çalışma önce / Bugün |
| practise.streak / days | Streak / days | Seri / gün |
| practise.metronome / slower / faster | Metronome / Slower / Faster | Metronom / Yavaşlat / Hızlandır |
| practise.start / resume / pause / again | Start 60 seconds / Resume / Pause / Go again | 60 saniye başlat / Devam et / Duraklat / Tekrar başla |
| progression.start | Start | Başlat |
| progression.progs | Progressions | Diziler |
| progression.beatsPer / loop | Beats per chord / Loop | Akor başına vuruş / Tur |
| progression.playing / upNext | playing / next | çalınıyor / sıradaki |
| progression.done / weak | ✓ clean / ! late | ✓ temiz / ! geç |
| progression.session / cleanBars / timing | This session / Clean bars / Timing | Bu çalışma / Temiz ölçü / Zamanlama |
| progression.onBeat / late | On the beat / A little late | Vuruşta / Biraz geç |
| progression.tipOn | Change on beat 1. Start moving your fingers on beat 4 of the bar before. | Akoru 1. vuruşta değiştir. Parmaklarını önceki ölçünün 4. vuruşunda kaldırmaya başla. |
| progression.tipLate | You reached D a little late. Lift your fingers on beat 4 and land on 1. | D’ye biraz geç geçtin. Parmaklarını 4. vuruşta kaldır, 1’de bas. |
| progression.s0–s3 | Pop · the four-chord song / Ballad / Rock · power chords / Folk · three chords | Pop · dört akorlu şarkı / Balad / Rock · power akorlar / Folk · üç akor |

**Notes on the dictionaries.**
- The mobile `d2s` differs: "G – C – D – Em with a metronome" / "Metronomla G – C – D – Em". It is unused on screen.
- The unused Chords leftovers belong to the rejected orientation toggle and result column, and are **not shipped** [D]: orientAria "String order", player "Player view", tab "Tab order", resultCol "Your strum", ringing "✓ Ringing", muted "! Muted", skip "× Don’t play", waiting "—". Exception: "✓ Ringing" / "! Muted" / "× Don’t play" can be reused as accessible text alternatives (§14).
- The hard-coded "D" / "D’ye" in `tipLate` must become a placeholder in production (§12).

### 1.5 Chord data: ten shapes, all standard open voicings

All ten shapes are standard open-position voicings. The finger assignments for the eight open chords match a Rocksmith+ beginner guide exactly ([Rocksmith+ / Ubisoft](https://www.ubisoft.com/pl-pl/game/rocksmith/plus/news-updates/2WYcBLWtT4W2IxuowmLFCw/the-best-beginner-guitar-chords-to-start-with)). The model stores `frets[6]`, `fingers[6]` and, optionally, `variants[]` and `baseFret`. Arrays run low E → high e, with −1 = × and 0 = open [D].

| Chord | Frets 6-5-4-3-2-1 | Fingers 6-5-4-3-2-1 | Sounding notes (low→high) | `notesText` |
|---|---|---|---|---|
| C (C major / Do majör) | x 3 2 0 1 0 | – 3 2 – 1 – | C E G C E | C · E · G |
| D (Re majör) | x x 0 2 3 2 | – – – 1 3 2 | D A D F# | D · A · F# |
| E (Mi majör) | 0 2 2 1 0 0 | – 2 3 1 – – | E B E G# B E | E · B · G# |
| G (Sol majör) | 3 2 0 0 0 3 | 2 1 – – – 3 | G B D G B G | G · B · D |
| A (La majör) | x 0 2 2 2 0 | – – 1 2 3 – | A E A C# E | A · E · C# |
| Am (La minör) | x 0 2 2 1 0 | – – 2 3 1 – | A E A C E | A · E · C |
| Em (Mi minör) | 0 2 2 0 0 0 | – 2 3 – – – | E B E G B E | E · B · G |
| Dm (Re minör) | x x 0 2 3 1 | – – – 2 3 1 | D A D F | D · A · F |
| E5 (Mi power akor) | 0 2 2 x x x | – 1 2 – – – | E B E | E · B |
| A5 (La power akor) | x 0 2 2 x x | – – 1 2 – – | A E A | A · E |

Notes come from the design's own formula: `OPEN = MIDI [40,45,50,55,59,64]`, pitch class `(OPEN + fret) mod 12`, deduplicated low→high [D]. The fret window is fixed at frets 1–4, so `baseFret` will be needed once barre chords unlock.

**Variants and verification.**
- **G.** The design uses 320003 with fingers 2-1-3. Guitar World documents two common G fingerings: 3-2-4 is "the more commonly used one" and better for G↔C, while 2-1-3 is better for G↔D ([Guitar World](https://www.guitarworld.com/lessons/chords/two-essential-g-chord-shapes)). Two progressions and two pairs involve G↔C, so offering the 3-2-4 variant is an optional product decision.
- **Em.** JustinGuitar recommends fingers 2+3 for beginners, as the design does ([JustinGuitar Em transcript](https://amara.org/subtitles/5IdBWt6wksyv/en/8/download/The%20Emin%20Chord%20Guitar%20Lesson%20BC-122%20Guitar%20for%20beginners%20Stage%202.en.txt)).
- **E5.** Wikibooks gives E5 the "same fingering as an E minor chord", i.e. 2+3, while the design shows 1+2. That is a defensible variant, not an error ([Wikibooks](https://en.wikibooks.org/wiki/Guitar/Intervals_and_Power_Chords)).
- **A5.** x022xx with index on the D string and middle on the G string matches akordy.kytary.cz ([akordy.kytary.cz](https://akordy.kytary.cz/en/chord/a5)).

**Fixed lists [D].**
- Chords screen: open chords C, D, E, G, A, Am, Em, Dm; power chords E5, A5.
- One-minute pairs: A↔D, E↔Am, G↔Em, Am↔C, C↔G. The bests in the design (31/24/19/16/12) are placeholders; first run has no bests (§13).
- Progressions: the four listed in §1.2.

## 2. Design tokens: fourteen greys, two status colours, four finger colours

Colours live as CSS custom properties in one `tokens.css`; components never use raw hex. All values are [D]; the variable names are [E].

```css
:root {
  color-scheme: dark;                 /* dark only; no light theme */
  /* surfaces */
  --bg: #121212;          /* app background; text on light buttons; 2px ring around finger dots; peg label */
  --surface-1: #1C1C1E;   /* panels/cards; nav track; language track; mobile cards; open-string ○ fill */
  --surface-2: #232326;   /* idle tuner chip; hand strip; NOW card; current bar */
  --surface-3: #26262A;   /* instruction bar; idle message box; stat tiles; metronome bar; mobile tab-bar top border */
  --surface-sel: #2E2E33; /* selected nav/segment/EN-TR; selected chip; selected pair; meter track; NEXT border; future beat */
  --line: #3A3A40;        /* hairlines; round button / flip borders; old history bars; trail baseline (dash 4 6) */
  /* text */
  --text: #EDEBE6;        /* primary text; primary button bg; selected chord chip; NOW border; active beat; today bar; ringing live string */
  --text-2: #C4C1BA;      /* body copy */
  --text-3: #A09E98;      /* muted labels, captions, mono meta, links; hand outline */
  --text-on-light-2: #4A4844; /* sub-caption on the light (selected) drill button */
  /* status */
  --ok: #9AD1AC;  --ok-bg: #1F3327;  --ok-border: #3F6B4F;
  --warn: #E39A4F; --warn-bg: #3A2717;
  --idle: #6E6B66;        /* "Mic idle" dot; dashed "not yet heard" ring; chrome strokes */
  /* neck */
  --fret-wire: #8A867E;   /* 2–3px fret wires; live string not ringing; completed beat in current bar */
  --tick-major: #8A8883; --tick-minor: #4A4A50;
  --wood: #2B221C;        /* rosewood fretboard for all neck rows */
  --nut: #E6DECB;         /* nut: 6px big neck, 5px mini/mobile, 4px live border-right */
  --string-played: #B8B2A6; --string-muted: #4E4740; --string-live-off: #3A332D;
  /* fingers */
  --finger-1: #7DB3E8;  /* index, blue */
  --finger-2: #E3C25B;  /* middle, yellow */
  --finger-3: #D98BB5;  /* ring, pink */
  --finger-4: #8F74D6;  /* pinky, purple */
  /* radii */
  --r-panel: 24px; --r-mtuner: 22px; --r-card: 20px; --r-nownext: 18px; --r-bar: 16px;
  --r-cta: 14px; --r-track: 12px; --r-chip: 10px; --r-navitem: 9px; --r-step: 8px; --r-lang: 7px; --r-pill: 99px;
  /* layout */
  --nav-h: 64px; --mnav-h: 56px; --tabbar-h: 76px; --aside-l: 196px; --aside-r: 300px; --headstock-col: 440px;
  --font-sans: "Geist", system-ui, sans-serif; --font-mono: "Geist Mono", ui-monospace, monospace;
}
```

**Headstock SVG palette [D].**

| Element | Values |
|---|---|
| Maple gradient | #B9844C (0) → #D9AA70 (0.18) → #E2B67E (0.6) → #BE8A52 (1) |
| Outline | #7A5530, 1.2px, miter joins |
| Edge highlight | #F3D4A6, 1.2px, opacity 0.6 |
| Fingerboard | #2A1C14 / #3D2A1E / #2A1C14 |
| Nut | #F1EADA with #9C8B6A stroke |
| First fret | #D6D3CC (5px) with a #6F6B64 shadow line (1.5px) |
| Chrome | #FAFAF8 / #C9C7C2 / #9C9993 / #D8D6D1 |
| Washer | radial #F4F3F0 → #8E8B85; strokes #6E6B66 / #7E7B75 / #5B5853; post slot #3A3835 |
| Strings | wound #5A554D, plain #6E6B66, active #FFFFFF |
| String highlight | white polyline, opacity 0.7, width 0.35×w, offset −0.4px |
| String widths (6→1) | 3.8/3.4/3/2.6/2/1.7; active string w+1 |
| Shadow | `feDropShadow dy=10 stdDeviation=12 opacity 0.5`, on the headstock and fingerboard group **only** |

**Hand SVG [D].** viewBox `0 0 100 150`. Skin gradient #4A4A52 → #303036, #A09E98 1.5px outline, creases #24242A. Fingertip dots: index (42,30) r5.5, middle (57.75,21) r6, ring (73.25,28) r5.8, pinky (87.5,49) r5.2. Thumb on the left.

**Typography [D].** Geist 400/500/600/700 and Geist Mono 400/500, fallback `system-ui, sans-serif`. The design loads them from Google Fonts. **In production, self-host the fonts as `woff2` and precache them.** Otherwise offline use breaks, and both the "no network requests" privacy promise and the CSP (`font-src 'self'`) are violated [E]. Geist's licence was not verified in the notes; check it before bundling.

| Element | Desktop / mobile |
|---|---|
| Tuner note | 150 / 104px, 600, lh 0.9, −0.06em |
| Tuner cents | Geist Mono 40 / 30px, 500 |
| Chord name | 56 / 44px, 600, −0.04em |
| Match score | 64px |
| Practise count | 88 / 54px, −0.05em |
| Clock | mono 34 / 26px |
| NOW name | 44px (Practise desktop); 36px (Progression desktop and mobile) |
| NEXT name | 28 / 24px |
| Bar chord name | 30 / 20px |
| Progression title | 30px |
| Body | 13–16px |
| Captions | 12–13px #A09E98 |
| Mono meta | 11–14px |
| NOW/NEXT tags | 12px 600, letter-spacing 0.06em |

**Touch targets [D].**
- **At or near 44px:** chord grid 44h, prev/next 44×44, pair rows 44h, progression rows 48h, tuner chips 64h/56h, primary CTA 56h (52h mobile Practise, 44h mobile Chords), mobile metronome ± 44×44.
- **Under 44px:** desktop metronome ± (36×36), "Flip arrow" pill (32h), EN/TR buttons (~28h), mobile chord/pair chips (40h).

All of these pass the WCAG 2.2 AA minimum of 24×24 ([W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). To meet a 44×44 house standard (AAA 2.5.5), either enlarge them, or keep the drawn size and extend the hit area to 44px with `::before` [E].

**Contrast audit.** Token pairs computed with the WCAG formula [C]. These are the expected values for the CI token-contrast test.

| Foreground / background | Ratio | Use | Verdict |
|---|---|---|---|
| #EDEBE6 / #121212 | 15.72 | primary text | passes AA |
| #C4C1BA / #121212 | 10.42 | body | passes |
| #A09E98 / #121212 · #1C1C1E · #26262A · #2E2E33 | 6.99 · 6.35 · 5.63 · 5.04 | muted labels | passes 4.5:1 |
| #9AD1AC / #121212 · #1F3327 | 10.79 · 7.74 | green status | passes |
| #E39A4F / #121212 · #3A2717 | 8.03 · 6.07 | amber status | passes |
| #6E6B66 / #121212 · #1C1C1E | 3.53 · 3.21 | idle dot, dashed ring | passes 3:1 as graphics; **fails if used as text** |
| #7DB3E8 · #E3C25B · #D98BB5 · #8F74D6 / #2B221C | 7.04 · 9.00 · 6.16 · 4.18 | finger dots on wood | passes 3:1 |
| #8A867E / #2B221C | 4.30 | fret wires | passes |
| #3A3A40 / #121212 · #1C1C1E | 1.66 · 1.51 | round-button borders, beat dots | **fails 1.4.11 (3:1)** |
| #2E2E33 / #1C1C1E | 1.26 | future beat, NEXT border | **fails** |
| #4E4740 · #3A332D / #2B221C | 1.71 · 1.25 | not-played string | fails, acceptable because the × mark carries the meaning |

**Consequences [E].**
- Past and future beat dots convey state by colour alone and fail 1.4.11. Add a shape difference: past = filled, future = 1px #8A867E outline only.
- Raise round icon-button borders to #8A867E on hover/focus.
- Write the "Mic idle" label text in #A09E98; keep #6E6B66 for the dot only.

## 3. Audio input platform: unprocessed capture, verification, defence against iOS

### 3.1 getUserMedia constraints

Request plain booleans, never `exact`, and verify with `track.getSettings()`.
- A plain `true/false` is a preference. `{exact: …}` is a requirement that rejects with `OverconstrainedError` if it can't be met ([MDN autoGainControl](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/autoGainControl)).
- Safari has been reported to throw `OverconstrainedError` for `echoCancellation: {exact:false}`. The WebKit workaround is to open with minimal constraints, then call `applyConstraints` ([WebKit 179411](https://bugs.webkit.org/show_bug.cgi?id=179411)).
- Chrome's WebRTC AGC can audibly reduce the loudness of sustained tones, which is direct harm for a sustained guitar note ([discuss-webrtc](https://groups.google.com/g/discuss-webrtc/c/PDZYMzAI-_Y)).
- With all three processing steps off and `latencyHint: 0`, round-trip latency on a 2016 MacBook Pro fell from about 67 ms to about 19 ms in Chrome, and from about 55 ms to about 14 ms in Firefox ([Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)).

```ts
// src/audio/mic.ts  [E; pattern S]
const BASE = { echoCancellation: false, noiseSuppression: false, autoGainControl: false,
               channelCount: { ideal: 1 } } as const;          // no sampleRate, no latency, no exact
export async function openMic(deviceId?: string) {
  const audio = deviceId ? { ...BASE, deviceId: { exact: deviceId } } : BASE;
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio, video: false }); }
  catch (e) {
    if ((e as DOMException).name === 'OverconstrainedError' && deviceId) return openMic(); // fall back to default
    throw e;
  }
  const track = stream.getAudioTracks()[0];
  let s = track.getSettings();
  if (s.echoCancellation || s.noiseSuppression || s.autoGainControl) {
    try { await track.applyConstraints(BASE); s = track.getSettings(); } catch {}
  }
  diagnostics.record(s);   // sampleRate, channelCount, EC/NS/AGC → Diagnostics panel
  return { stream, track, settings: s };
}
```

**Don't trust `channelCount: 1`.** Safari 26 on macOS returns a **stereo** track for `{echoCancellation:false, channelCount:1}` ([Apple Developer Forums 804765](https://developer.apple.com/forums/thread/804765)). The worklet therefore always does its own mono mixdown, with modes `L | R | sum | auto`. `auto` measures per-channel RMS for 1 s and picks the louder channel if the other is more than 30 dB weaker [E]. This also covers 2-input USB interfaces with the guitar on input 1.

**On iOS, `getSettings()` is not proof that processing is off.**
- WebKit 179411 re-reports the constraints as ineffective on iOS 17.6.1 and Safari 18 / macOS 15 in 2024 ([WebKit 179411](https://bugs.webkit.org/show_bug.cgi?id=179411)).
- The iOS capture path applies a low-pass that cannot be disabled ([WebKit 192932](https://bugs.webkit.org/show_bug.cgi?id=192932)).
- WebKit 311451 (filed 2026-04-03, status NEW) reports degraded playback once the mic opens on iOS 26. `echoCancellation:false` did not prevent it, and the problem persists in iOS/macOS 27 betas ([WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)).

**So iOS is a best-effort platform.** The tuner works there. For chord checking and onset detection, show the hint "For best results, use headphones or an audio interface" [E].

### 3.2 AudioContext

Create a single `new AudioContext({ latencyHint: 'interactive' })` and **never pass `sampleRate`**.
- Firefox does not implement the `sampleRate` gUM constraint and cannot connect nodes across sample rates ([Mozilla 1674892](https://bugzilla.mozilla.org/show_bug.cgi?id=1674892)).
- On iOS, a context rate that differs from the hardware rate can cause distortion ([ios-safe-audio-context](https://npmjs.com/package/ios-safe-audio-context)).

Parameterise all DSP on `ctx.sampleRate`, typically 48000 and on some devices 44100.

**Latency reporting.**
- `baseLatency` has been widely available since Safari 14.1 ([MDN baseLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency)).
- `outputLatency` became Baseline 2025 with Safari 18.4 ([MDN outputLatency](https://developer.mozilla.org/docs/Web/API/AudioContext/outputLatency)).
- There is no standard API for input latency ([Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)), hence the calibration in §8.

### 3.3 Start gesture and iOS lifecycle

**Start sequence.** Run these in one click-handler chain [E; supported by S]:
1. Create `ctx`, or call `ctx.resume()` **synchronously first**. Contexts created before a user gesture start `suspended` ([MDN Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Autoplay_guide)).
2. `if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'`.
3. `await getUserMedia(...)`.
4. `await ctx.audioWorklet.addModule(...)`.
5. Request the Wake Lock.

**Interruptions and quirks.**
- The Audio Session API has a `play-and-record` type and a `statechange` event that fires on interruptions such as phone calls. It is experimental and in practice WebKit-only ([MDN Audio Session API](https://developer.mozilla.org/en-US/docs/Web/API/Audio_Session_API)).
- When the mic opens, iOS switches to "VC" (voice-call) volume ([WebKit 271305](https://bugs.webkit.org/show_bug.cgi?id=271305)). On mobile the **visual metronome is the primary cue and the click is secondary** [E].
- Listen to `ctx.onstatechange` (`"interrupted"`/`"suspended"`), `document.visibilitychange`, `track.onended`/`onmute` and `audioSession.onstatechange`. Don't auto-resume; show a "Tap to resume" overlay [E].
- On iOS 26, capture can fail permanently after a media-services reset even with permission granted ([WebKit 319706](https://bugs.webkit.org/show_bug.cgi?id=319706)). Suggest reloading the page.
- Safari can hide the permission prompt in fullscreen ([WebKit 274820](https://bugs.webkit.org/show_bug.cgi?id=274820)). Exit fullscreen before asking.

### 3.4 Device selection and permission UX

**Device selection.**
- `enumerateDevices()` is only meaningful after permission is granted; before that, labels are empty ([MDN enumerateDevices](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/enumerateDevices)).
- Persist the chosen `deviceId`, reopen it with `{exact}`, and fall back to the default on `OverconstrainedError`.
- Debounce `devicechange` by 500 ms [E]. If the active track ends or its device disappears, stop the tracks, reopen the default and tell the user.
- Chrome switches automatically when a headset is connected; Firefox does not ([Mozilla 1771029](https://bugzilla.mozilla.org/show_bug.cgi?id=1771029)).
- AGC is off, so add an in-app input gain (−12…+24 dB) and a clip indicator (peak ≥ 0.99) [E].

**Permission state.** Treat `navigator.permissions.query({name:'microphone'})` as a hint only.
- Firefox does not reflect blocked states correctly ([Mozilla 1924572](https://bugzilla.mozilla.org/show_bug.cgi?id=1924572)).
- iOS standalone (home-screen) mode re-prompts repeatedly, reported again in 2025 ([WebKit 215884](https://bugs.webkit.org/show_bug.cgi?id=215884); [Apple Forums 788518](https://developer.apple.com/forums/thread/788518)).

**Error mapping [E].**

| Error | Meaning | UI action |
|---|---|---|
| `NotAllowedError` | user/browser denied | browser-specific re-enable steps, "Try again" |
| `NotFoundError` | no microphone | "No microphone found", suggest an interface |
| `NotReadableError` | another app is using it / OS block | macOS Privacy ▸ Microphone / Windows Privacy ▸ Microphone steps |
| `OverconstrainedError` | deviceId gone | silently retry with default |
| `SecurityError` / `TypeError`, `navigator.mediaDevices` undefined | insecure context / iframe | "Open over HTTPS"; iframes need `allow="microphone"` |

**Recovery steps.** The browser-specific paths come from general knowledge and must be re-verified before the copy ships:
- Chrome: site settings in the address bar ▸ Microphone ▸ Allow.
- Safari macOS: Settings ▸ Websites ▸ Microphone.
- iOS: "aA" ▸ Website Settings ▸ Microphone.
- Android Chrome: lock icon ▸ Permissions.

Listen to `permissionStatus.onchange` so the UI advances by itself when the user flips the setting. **Never call gUM on page load.** First show an explainer ("Audio never leaves your device"); those screens are not in the design (§18).

### 3.5 Wake Lock, visibility and battery

**Wake Lock.**
- `navigator.wakeLock.request('screen')` is Baseline 2025 ([web.dev](https://web.dev/blog/screen-wake-lock-supported-in-all-browsers)).
- The lock is released when the page is hidden and must be re-requested on `visibilitychange` → visible ([Chrome for Developers](https://developer.chrome.com/docs/capabilities/web-apis/wake-lock)).
- The lock in iOS Home Screen apps was fixed in Safari 18.4 ([Safari 18.4 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes)).
- Request it in the Start gesture; if rejected (e.g. low battery), ignore silently.

**Hidden page.** Stop analysis, call `ctx.suspend()` and pause the drill with "Paused – tab hidden". On desktop, keep the mic track open. iOS interrupts anyway and mutes the mic in the background ([Apple Forums 689182](https://developer.apple.com/forums/thread/689182)); rebuild the graph on return [E].

## 4. Architecture: the AudioWorklet captures, a Worker analyses, the main thread draws

### 4.1 Why no SharedArrayBuffer

- SharedArrayBuffer requires cross-origin isolation, i.e. COOP `same-origin` plus COEP ([web.dev](https://web.dev/articles/cross-origin-isolation-guide)).
- GitHub Pages cannot set custom headers ([GitHub community #13309](https://github.com/orgs/community/discussions/13309)).
- `coi-serviceworker` can inject the headers, but it reloads the page on first visit ([coi-serviceworker](https://github.com/gzuidhof/coi-serviceworker)). Only one service worker can control a scope, so it also clashes with the PWA service worker.
- Message cost at this scale is negligible: a 512 hop at 48 kHz is about 94 transferable messages per second [C].

**Decision: no SAB; `postMessage` with transfer.** Chrome's worklet design-pattern article recommends SAB for heavy work and notes that messaging causes repeated allocation ([Chrome: Audio Worklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern)). Recycling preallocated buffers through a pool softens that trade-off [E]. The "SAB ring" suggestion in the chord notes is therefore rejected.

### 4.2 Threads and data flow

```
 Mic ─► MediaStreamSource ─► [GainNode: input gain] ─► AudioWorkletNode "capture"
                                                          │  (numberOfOutputs:1 → GainNode(0) → destination, so it gets pulled)
                                                          │  every 512 samples: {frame0, sr, pcm:Float32Array(512)}  [transfer]
                                                          ▼  MessageChannel.port2 (worklet) ─► port1 (Worker)
                                                  analysis.worker.ts
                    ┌──────────────── pitch (MPM, 4096/512) ─────────────┐
                    │  onset (SuperFlux, 2048/256)  ·  chord (12 kHz, 4096/512, NNLS)  ·  level/clip
                    └─────────────► events to main (≤30 Hz pitch, ≤10–23 Hz chord, onsets immediately)
 Main thread: store (signals) ◄─ events          rAF loop ─► canvas/SVG transforms (needle, meters, beats)
              metronome.ts (timer Worker tick → osc.start(t)) ─► destination
```

**Worklet.** A thin adapter.
- Mixes `inputs[0]` to mono per the selected mode.
- Writes into a preallocated ring.
- Every 512 samples (`HOP`), transfers a copy stamped `frame0 = currentFrame + offset`, and tracks the peak.
- Allocates nothing in `process()` and returns `true`.
- Never hard-codes 128; it uses `inputs[0][0].length`. The render quantum became 960 after the mic opened on iOS 16.2 ([WebKit 251091](https://bugs.webkit.org/show_bug.cgi?id=251091)), and Web Audio 1.1 defines `renderSizeHint: "hardware"` ([W3C Web Audio 1.1](https://www.w3.org/TR/webaudio-1.1/)).

**Timing.** `currentFrame` is a sample counter that increments by 128 per block and shares the context clock ([MDN currentFrame](https://developer.mozilla.org/docs/Web/API/AudioWorkletGlobalScope/currentFrame)). So the Worker knows the exact context time of every sample, `t = frame / sampleRate`, and onset timestamps are sample-accurate whatever the postMessage jitter.

**Output.** The worklet output goes through a zero-gain GainNode to `destination`. The `numberOfOutputs: 0` example in the engineering notes risks the node not being pulled in some engines [E]. **The mic is never routed to the speakers** (feedback).

**Worker modes.** The Worker runs only the paths a mode needs:

| Mode | Paths |
|---|---|
| `tuner` | pitch + level |
| `chord` | onset + chord + level |
| `stringByString` | onset + single-note difference |
| `drill` | onset + chord (two templates) + level |
| `calibration` | onset only |

Filters are IIRs written in `dsp/`, not `BiquadFilterNode`s [E]. The pitch notes suggest HPF 60 Hz / LPF 1.2 kHz before capture, but the chord path needs band up to 2 kHz and the onset path up to 8 kHz. With one shared capture chain, each path has to filter separately. This also makes the filters testable in Node.

### 4.3 Message protocol

```ts
// src/audio/protocol.ts  [E]
type WorkletToWorker = { type: 'pcm'; frame0: number; sr: number; pcm: Float32Array; peak: number };
type MainToWorker =
  | { type: 'mode'; mode: 'off'|'tuner'|'chord'|'stringByString'|'drill'|'calibration' }
  | { type: 'tuner'; tuning: 'standard'|'dropD'|'halfDown'; a4: number; lockString: 1|2|3|4|5|6|null; sensitivity: 'high'|'normal'|'noisy' }
  | { type: 'chord'; targets: ChordId[]; tuningOffsetCents: number; lowEMode: 'fundamental'|'harmonic' }
  | { type: 'clicks'; times: number[]; clickHz: number[] }   // for click-bleed gating
  | { type: 'noiseFloor'; capture: boolean };
type WorkerToMain =
  | { type: 'level'; t: number; rmsDb: number; clip: boolean }
  | { type: 'pitch'; t: number; hz: number | null; clarity: number; cents: number | null; string: number | null; state: 'silent'|'attack'|'tracking'|'inTune' }
  | { type: 'onset'; t: number; strength: number }
  | { type: 'chord'; t: number; target: ChordId; strings: StringReport[]; score: number | null; wrongNote: boolean; clean: boolean }
  | { type: 'stat'; workerMsPerHop: number };
type StringReport = { string: 1|2|3|4|5|6; state: 'ringing'|'weak'|'notHeard'|'shadowed'|'shadowedLikely'|'shouldBeMuted'|'mutedOk'; level: number };
```

**Routing [E].** Transfer one end of a `MessageChannel` to the worklet with `node.port.postMessage({port}, [port])` and the other to the Worker, so PCM never touches the main thread.

**Rendering [E].** The main thread writes Worker events into a `store`. Frame-rate visuals (needle, meters, beat dots) never trigger framework renders: one rAF loop reads the latest value and sets `el.style.transform` or draws on canvas. Framework state changes only on discrete events: chord verdict, count increment, drill end.

### 4.4 Module layout

```
src/
  app/          # shell, hash router (#/tune, #/chords, #/practise/changes, #/practise/progression, #/settings)
  features/     # tuner/, chords/, practise/, settings/, onboarding/ (mic permission)
  audio/        # engine.ts, mic.ts, metronome.ts, calibration.ts, protocol.ts, worklets/capture-processor.ts
  workers/      # analysis.worker.ts, timer.worker.ts
  dsp/          # pure TS: mpm.ts, iir.ts, decimate.ts, fft.ts, superflux.ts, logspec.ts, nnls.ts, chordVerify.ts, tuning.ts
  data/         # chords.ts, pairs.ts, progressions.ts, shadowTable.ts (generated at build + tested)
  i18n/         # en.json, tr.json, index.ts, format.ts
  storage/      # schema.ts, migrate.ts, store.ts, export.ts
  ui/           # tokens.css, Headstock.svg.tsx, Neck.tsx, LiveRow.tsx, meters/ (canvas)
public/         # icons/, fonts/ (woff2), favicon.svg
tests/          # unit/, worklet/, e2e/, fixtures/audio/ (+ ATTRIBUTION.md)
```

`dsp/` stays pure: no DOM, no Web Audio. The same code runs in the Worker and in Vitest under Node; the Worker and worklet are thin adapters around it [E].

## 5. Tuner pipeline: MPM, 4096 samples, 300 ms inside ±5¢

### 5.1 Algorithm choice

The primary algorithm is **MPM/NSDF** (McLeod & Wyvill), via `pitchy` 4.1.0 or a ~150-line in-house port. YIN is an equivalent alternative. This keeps the design board's "Single notes: YIN pitch detection, ±1 cent" true at the category level, but the board text should say "MPM/YIN".

Both are time-domain lag methods with interpolation. Their error rates were measured on speech, not guitar: YIN's gross error rate is 1.03% versus 5.0% for plain ACF ([de Cheveigné & Kawahara 2003](https://www.isca-archive.org/eurospeech_2003/cheveigne03_eurospeech.pdf)).

**How pitchy works** ([pitchy source](https://raw.githubusercontent.com/ianprime0509/pitchy/main/index.js)):
1. Compute the NSDF via FFT.
2. Among the "key maxima", pick the first one ≥ `clarityThreshold` × the global max (default 0.9; suitable range 0.8–1).
3. Refine it by parabolic interpolation.
4. Return the peak height as "clarity" (0–1).

**Rejected approaches.**
- **FFT peak picking.** An 8192 FFT at 48 kHz has ≈5.9 Hz resolution, a fraction of a semitone at low E. A strong 2nd harmonic on low E also pushes FFT-max to E3 ([29a.ch](https://29a.ch/2020/04/15/guitar-tuner)).
- **Neural models such as CREPE.** 20-cent bins, heavy models, and no maintained browser package ([CREPE](https://ar5iv.labs.arxiv.org/html/1802.06182)).

### 5.2 Parameters

| Parameter | Value | Tag / rationale |
|---|---|---|
| Analysis window | 4096 samples (85 ms at 48 kHz) | [C/E] 4 periods of the lowest target C#2: 4×692 = 2768 samples. 2048 gives at least 3.5 periods of E2 |
| Adaptive window | 2048 once the locked string is ≥ A2 | [E] faster response on high strings |
| Hop | 512 samples (10.7 ms; ≈94 analyses/s) | [E] |
| Pre-filter | 2nd-order HPF 60 Hz (55 Hz if C#2 is supported), LPF 1.2 kHz | [E] cuts hum and pick noise |
| Clarity gate | accept ≥ 0.90; keep tracking down to ≥ 0.80 once locked | [E]; pitchy default 0.9 [S] |
| Sensitivity setting | high/normal/noisy → 0.93 / 0.90 / 0.85 | [E] |
| RMS gate | adaptive noise floor + 12 dB to open, 3 dB hysteresis; absolute floor −55 dBFS | [E] |
| Range gate | chromatic 60–1400 Hz; string mode ±400 cents of the tuning's strings | [E] |
| Attack suppression | display greyed for 80 ms after an onset (RMS jump > 6 dB in one hop) | [E] |
| Onset lock | search within ±1 semitone of the first stable estimate | [E]; concept from [29a.ch](https://29a.ch/2020/04/15/guitar-tuner) |
| Octave sanity | reject a 1200±50 cent jump from the locked estimate unless clarity is markedly higher | [E] |
| Smoothing | median of last 5 → EMA in cents, α = 0.25/hop (alt: Kalman, Q 0.5–1 c², R ∝ 1/clarity); reset on onset and string change | [E] |
| Needle / trail source | needle = smoothed; trail = median-filtered | [E] |
| In-tune state | enter at \|c\| ≤ 5 held ≥ 300 ms; exit at \|c\| > 7; never within the first 300 ms after an onset | ±5 [D]; 300 ms and 7 [E] |
| String "done" | in-tune held ≥ 1.0 s → chip "✓ tuned", peg green | [E] |
| Silence hold | freeze when the gate closes, dim after 1 s, reset after 3.5 s; gaps in the trail | "freezes in silence" [D]; durations [E] |
| UI event rate | pitch events ≤ 30 Hz; trail sampled at 10 Hz → 41 points over 4 s | 41 points [D]; 10 Hz [C] |
| Auto string selection | nearest string in cents; switch after 3 consecutive frames and a ≥ 30 cent margin | [E] |

**Precision maths [C].**
- 1 cent is 0.0578% of the period: 0.34 samples at E2/48 kHz and 0.084 samples at E4/48 kHz.
- Rounding to the nearest integer lag gives ≈1.5 cents of error at E2 and ≈5.9 cents at E4. That alone breaks the ±5 cent band on high e, so **parabolic interpolation is mandatory**.
- Window-induced display latency is about half the window (≈43 ms) plus the hop, which is fine for a tuner.

### 5.3 Tunings and decision boundaries

| Tuning | 6 | 5 | 4 | 3 | 2 | 1 | Note |
|---|---|---|---|---|---|---|---|
| Standard (v1, [D]) | E2 82.41 | A2 110.00 | D3 146.83 | G3 196.00 | B3 246.94 | E4 329.63 | boundaries 250 cents (200 between G3 and B3) [C] |
| Drop D ([E], v1.1) | D2 73.42 | A2 | D3 | G3 | B3 | E4 | D2–A2 midpoint +350 cents above D2 (≈90.0 Hz) [C] |
| Half-step down ([E], v1.1) | Eb2 77.78 | Ab2 103.83 | Db3 138.59 | Gb3 185.00 | Bb3 233.08 | Eb4 311.13 | [C] |

**Formulas.** `fTarget = A4ref · 2^((midi − 69)/12)` and `cents = 1200·log2(f/fTarget)`. A4ref is adjustable from 430 to 450 Hz in 1 Hz steps (−39.8…+39.0 cents relative to 440) and is persisted [C/E].

**Edge cases.**
- A badly flat low E (e.g. 75 Hz, −162 cents) still maps to E2, because the A2 boundary is far above. The ruler marker pins at −50 and the arrow says "Tighten peg" [E].
- In Drop D, D2 and D3 are an octave apart, so an octave error on string 6 can read "D3 in tune". Prefer the onset-lock octave: when clarity is similar and string 6 was recently active, choose the lower octave [E].

**The design has no tuning selector and no A4 setting.** v1 ships standard tuning at 440 Hz only; the rest goes into a Settings screen (§18).

### 5.4 Screen mapping

**State machine:** `off → silent → attack → tracking → inTune`, with hysteresis on the way back from `inTune` to `tracking`.

**Design bindings [D].**
- Ruler marker: `x = 370 + clamp(c, −50, 50)·7`.
- Trail point: `y = 42 − clamp(c,−50,50)·0.8`.
- Status colour: `inTune ? --ok : --warn`.
- Status pill: "✓ In tune", "↓ Sharp" or "↑ Flat".

**Instruction line.**

| State | Built from | Example |
|---|---|---|
| Flat | `tighten + ". " + rollUp + toRaise` | "Tighten peg 4 (D). Roll the key so its front edge moves up to raise the pitch." |
| Sharp | `loosen + ". " + rollDown + toLower` | "Loosen peg 4 (D). Roll the key so its front edge moves down to lower the pitch, then come back up to it." |
| In tune | `done + ". " + doneLine` | "Peg is spot on. Pick the next string." |

**Other bindings.**
- Arrow direction: `up = (cents < 0) XOR flip`. Flip is persisted per guitar (§13).
- The "{hz} Hz → {target} Hz" line shows the measured, smoothed f0 to two decimals via `Intl.NumberFormat` ("146,83 Hz" in TR).
- Edge labels are the semitones just below and just above the target note.
- Clicking a chip **manually locks** that string; clicking the same chip again returns to auto-detect [E]. The design's demo state (D selected) fits this manual-lock model.

**Reference tone.** Not in the design; proposed for v1.1 [E].
- `OscillatorNode` sawtooth, or a `PeriodicWave` with harmonics 1–6 decaying as 1/n.
- Envelope: 10 ms attack, 1.5–2 s exponential decay, peak gain 0.2–0.3, then a 2–3 kHz LPF.
- Mute detection while the tone plays, because the mic hears the speaker.
- That laptop and phone speakers barely reproduce an 82 Hz sine is general knowledge, not a sourced fact; it is why a harmonic-rich waveform is used.

## 6. Chord verification pipeline: the target is known, but not every string can be heard

### 6.1 Problem framing

The target chord is known, so the job is score-informed **verification**: score each expected note at its own fundamental and harmonics.

**Why plain 12-bin chroma is not enough.** It discards octave information. In E major, three Es and two Bs fold into two bins, so a missing string 4 or string 1 is invisible in chroma [C]. The board's "Chords: 12-note chroma from FFT vs. expected notes" should be updated to "log-frequency spectrum + expected notes (chroma as fallback)".

**Per-string feedback is only partly achievable from one mic.** The academic system Strummer (ICME 2017) tells learners which strings they failed to play, but for some chords its assessment covers only some fingers and strings ([Strummer](https://iis-lab.org/paper/ICME2017.pdf)).

### 6.2 Representation (slow path)

| Step | Value | Tag |
|---|---|---|
| Decimation | 48 kHz → 12 kHz (×4) after an anti-alias FIR; 44.1 kHz → 11.025 kHz | [E] |
| FFT | 4096-point Hann; 2.93 Hz bins at 12 kHz, 341 ms window | [C]; Essentia's NNLS front end uses 16384 / hop 2048 at 44.1 kHz ([S](https://essentia.upf.edu/reference/std_NNLSChroma.html)) |
| Hop | 512 (≈43 ms, ≈23 updates/s); UI ≤ 10 Hz | [E] |
| Band | 70–2000 Hz | [C] fundamentals span 82.41 (E2) to 392 (G4) |
| Whitening | subtract a ±1/3-octave moving median from the log spectrum | [E]; NNLS "spectralWhitening" idea ([S](https://essentia.upf.edu/reference/std_NNLSChroma.html)) |
| Peaks | parabolic interpolation on log magnitude | [E] |
| Tuning offset | median deviation of strong peaks from the nearest semitone, clamped to ±50; preferably pass through the tuner first | [E] |

**Why the window is 341 ms [C].** E2 to F2 is only ≈4.9 Hz. At 48 kHz, N=8192 (5.86 Hz bins) cannot separate them, because the Hann main lobe is ±11.7 Hz. 341 ms is therefore the minimum.

**Meyda's chroma is not used here.** At 48 kHz and 4096 samples its bins are 11.7 Hz wide, more than 2 semitones at E2 ([Meyda](https://meyda.js.org/audio-features); maths [C]).

### 6.3 Per-string feasibility: the harmonic-shadow table

A note is **shadowed** when its fundamental lies within about 1% of the 2nd, 3rd or 4th harmonic of a lower expected note. A single strum then cannot reliably show whether that string sounded. The table is [C] and matches the computation in the notes; the power-chord entries in the "should be silent" column are additionally computed here [C]. It ships as `data/shadowTable.ts`, generated by code at build time and pinned by a unit test.

| Chord | Checkable strings (fundamental) | Shadowed strings (why) | Should-be-silent strings: checkable? | Checkable / played |
|---|---|---|---|---|
| C x32010 | 5 C3 130.81, 4 E3 164.81, 3 G3 196.00 | 2 C4 (2×C3), 1 E4 (2×E3) | 6: open E2 82.41, yes (below the lowest note) | 3/5 |
| D xx0232 | 4 D3 146.83, 3 A3 220.00, 1 F#4 369.99 | 2 D4 (2×D3) | 6 E2 and 5 A2 110: yes | 3/4 |
| E 022100 | 6 E2 82.41, 5 B2 123.47, 3 G#3 207.65 | 4 E3 (2×E2), 2 B3 (3×E2, 2×B2), 1 E4 (4×E2) | — | 3/6 |
| G 320003 | 6 G2 98.00, 5 B2 123.47, 4 D3 146.83 | 3 G3 (2×G2), 2 B3 (2×B2), 1 G4 (4×G2) | — | 3/6 |
| A x02220 | 5 A2 110.00, 4 E3 164.81, 2 C#4 277.18 | 3 A3 (2×A2), 1 E4 (3×A2, 2×E3) | 6 E2: yes | 3/5 |
| Am x02210 | 5 A2, 4 E3, 2 C4 261.63 | 3 A3, 1 E4 | 6 E2: yes | 3/5 |
| Em 022000 | 6 E2, 5 B2, 3 G3 196.00 | 4 E3, 2 B3, 1 E4 | — | 3/6 |
| Dm xx0231 | 4 D3, 3 A3, 1 F4 349.23 | 2 D4 (2×D3) | 6 E2, 5 A2: yes | 3/4 |
| E5 022xxx | 6 E2, 5 B2 | 4 E3 (2×E2) | 3 open G3 196: yes; 2 B3 and 1 E4: no (2×B2, 4×E2) [C] | 2/3 |
| A5 x022xx | 5 A2, 4 E3 | 3 A3 (2×A2) | 6 E2: yes; 2 open B3 246.94: yes; 1 E4: no (3×A2) [C] | 2/3 |

**Inharmonicity doesn't rescue this in practice.** With a typical B ≈ 1e-4, the 2nd partial is stretched only ≈0.3 cent [C]. Inharmonicity-based string identification (Barbancho; Bastas & Koutoupis) needs pre-measured coefficients for the specific guitar and mostly targets single notes ([Bastas & Koutoupis ICASSP22](https://robotics.ntua.gr/wp-content/uploads/sites/2/BastasKoutoupis_TablatureTranscription_ICASSP22_Paper.pdf)).

**The UI consequence is binding.** Shadowed strings are never shown as amber "muted" or grey "not heard". They get a new **"Can’t check in a strum"** state, and the user is pointed to **string-by-string** mode.

### 6.4 Scoring: target-restricted NNLS "explaining away"

**Candidates.** Per frame: the chord's expected notes, the open notes of strings the shape mutes, and ±1 semitone neighbours of each expected note. About 10–20 candidates [E].

**Templates.** H = 8 partials (H = 4 if f0 > 250 Hz), amplitude 0.7^(h−1), tolerance ±35 cents at the fundamental and ±50 cents for h ≥ 4 [E]. The template shape follows Essentia's `spectralShape` range (0.5–0.9, default 0.7) ([Essentia NNLSChroma](https://essentia.upf.edu/reference/std_NNLSChroma.html)).

**Fit.** Fit the whitened log-frequency spectrum to these templates with non-negative least squares: projected gradient, 20–30 iterations [E]. NNLS chroma is Mauch & Dixon's approach and reached about 80% accuracy on open-vocabulary pop chord recognition ([chordino](https://github.com/shidephen/chordino); [Mauch thesis](https://webspace.eecs.qmul.ac.uk/s.e.dixon/phd/MatthiasMauch-PhD-Thesis.pdf)). Known-target verification is far easier, but **no empirical measurement of this pipeline exists**.

**Shadowed notes.** If a shadowed note's fitted coefficient exceeds what the lower note's harmonic would predict by more than 6 dB, its state is `shadowedLikely` ("probably ringing"). Harmonic amplitude ratios vary a lot with pick position, pickup and amp, so this is a soft hint only [E].

### 6.5 Per-string decision rules

| State (`StringReport.state`) | Rule (starting values) | Tag |
|---|---|---|
| `ringing` | unshadowed; activation ≥ floor + 12 dB and within 25 dB of the strongest expected note; ≥ 2 consecutive frames between onset+80 and onset+400 ms | [E] |
| `weak` | (a) present at the attack but drops > 15 dB from onset+60 to +300 ms while the others drop < 6 dB; or (b) present but 20–30 dB below the strongest note; or high non-harmonic energy near the expected note (buzz) | [E] |
| `notHeard` | < floor + 6 dB | [E] |
| `shadowed` | shadowed in the §6.3 table; default state | [C] |
| `shadowedLikely` | shadowed, but > 6 dB above the harmonic prediction | [E] |
| `shouldBeMuted` | open note of an × string ≥ floor + 12 dB (only where the table says "yes") | [E] |
| Wrong-note flag | a ±1 semitone neighbour stronger than the expected note; or out-of-chord chroma energy ratio > 0.25 (0.4 with distortion) | [E] |
| Extra condition for "ringing" ≥ 150 Hz | support from ≥ 2 partials (rejects tonal room noise such as fans) | [E] |
| Previous chord's tail | subtract 0.5 × the pre-onset spectrum from the post-onset spectrum; old notes not in the new chord must have dropped > 10 dB | [E] |

**Match score** = ringing checkable strings / checkable strings, with shadowed strings shown separately [E]. The design threshold stays [D]: ≥ 90% "Clean", below that "Almost". With a denominator of 2–3, "Clean" effectively means "every checkable string rings **and** there is no wrong note and no should-be-silent string ringing". Code this explicitly, because no value exists between 67% and 100%. The displayed score is the best stable value in onset+80…+600 ms after an onset, frozen until the next onset [E].

### 6.6 New live-panel states and copy

The design's three visual states (ringing / muted-weak / not yet heard) stay. The additions below are proposals [E] and need user approval.

| State | Visual (proposal) | EN | TR |
|---|---|---|---|
| `shadowed` | 16px ring, 2px **dotted** #A09E98, "≈" inside (11px) | Can’t check in a strum | Vuruşta kontrol edilemez |
| `shadowedLikely` | same ring, 45% #9AD1AC fill | Probably ringing | Muhtemelen çınlıyor |
| `shouldBeMuted` | amber "×" and amber meter on the × row | String {n} should stay silent | {n}. tel çalmamalı |
| Wrong chord | amber message box | That sounds like a different chord | Bu başka bir akor gibi duyuluyor |
| Scope caption | mono 12 under the score | {ok} of {n} checkable strings | Kontrol edilebilen {n} telin {ok} tanesi |
| Shadow tooltip / alt text | — | Same note as string {m}, an octave or two up. The mic can’t separate them in a strum. Try string by string. | {m}. telle aynı nota, bir ya da iki oktav yukarıda. Mikrofon bunları vuruşta ayıramaz. Tel tel kontrol et. |
| Mode button | secondary button, 44h | Check string by string | Tel tel kontrol et |
| String-by-string prompt | active row highlighted | Pick string {n} ({name}) and let it ring. | {n}. teli ({name}) çal, çınlasın. |
| Should-be-silent body | — | Skip it when you strum, or rest a fingertip on it. | Vururken atla ya da bir parmak ucuyla sustur. |

**Message priority [E].** If not listening, show `wait`. If there has been no onset in the last 3 s, show `again`. Otherwise check, in order: `shouldBeMuted`, wrong chord, the `weak` string with the largest drop (`muted`), then `clean`. Mobile shows the title only [D].

**Meter and dot.** The level meter is fed `level = clamp((a_k − floor)/(max − floor), 0, 1)`; dot opacity uses the design formula `0.45 + 0.55·level` [D]. The mock's "ringing ≥ 0.3" and "fresh strum ≥ 0.25" thresholds are fake and are replaced by the dB rules above.

### 6.7 String-by-string mode

This is the only reliable path for shadowed strings and the best way to diagnose muted strings for beginners.

1. The user presses "Check string by string".
2. The app highlights one string at a time, starting from the lowest played string, and waits for an onset.
3. On each onset it measures the **post-onset (80–400 ms) minus pre-onset spectral difference** at that string's f0 (±35 cents) and its 2nd harmonic. The expected note is the only new energy, so all six strings become verifiable.
4. Verdict: `ringing / weak / notHeard / wrongFret`, where `wrongFret` means a ±1 semitone neighbour dominates.
5. Timeout is 6 s per string; on timeout the string becomes `notHeard` and the next string is highlighted.
6. At the end, show a summary for all strings and write the result into the chord's best score [E].

The static centre neck still shows no live feedback in this mode. The highlight lives in the live row of the right panel, consistent with [D].

### 6.8 Input check, calibration and fallback modes

**Input check.** Expect weak or absent E2 (82 Hz) and A2 (110 Hz) fundamentals on laptop mics. This is an inference, not a sourced measurement; 29a.ch reports a MacBook mic "barely works" ([29a.ch](https://29a.ch/2020/04/15/guitar-tuner)). So the first chord session runs a ~5 s input check [E]:
1. Measure 2 s of silence to get the per-bin noise floor and the flux floor.
2. Ask the user to pluck the open low E alone.
3. If the fundamental is below floor + 10 dB, set `lowEMode = 'harmonic'`: E2/A2 evidence moves to the 2nd–3rd harmonics, and the app shows "A USB interface or a closer mic helps the low strings".

In harmonic mode, string 6 and string 4 are even harder to tell apart in E/Em, but string 4 is already shadowed there.

**Pitch-class fallback mode.** Switch to it when the input stays too noisy, distorted or bass-less, for example when the out-of-chord ratio stays above 0.4 for ten strums. It folds a 36-bin HPCP-style chroma to 12 bins. If cosine similarity with the chord template is ≥ 0.85, it says "chord sounds right" and makes no per-string claims [E]. See [Essentia HPCP](https://essentia.upf.edu/reference/std_HPCP.html) for the HPCP basis.

**Distortion.** The UI advises a clean channel. Power chords still verify well, because their intermodulation products land on chord tones [E].

**Basic Pitch.** Apache-2.0, ~16.8K parameters; considered only as an optional offline "second opinion". Its tfjs port works on fixed ~2 s windows and trims 15 frames at each window edge, which is too slow for a live meter ([inference.ts](https://cdn.jsdelivr.net/npm/@spotify/basic-pitch@1.0.1/src/inference.ts)). Not in v1.

## 7. Onset detection: SuperFlux, 256-sample hop, sample-accurate timestamps

The fast path is the SuperFlux variant of log-magnitude spectral flux. madmom's reference implementation uses a 24 bands/octave logarithmic filterbank, a 3-bin max filter and log10 magnitude, with an example setting of 200 fps. Online peak picking forces all `post_*` parameters to 0, so there is no look-ahead, and the default combine time is 30 ms ([madmom onsets.py](https://raw.githubusercontent.com/CPJKU/madmom/main/madmom/features/onsets.py)).

| Parameter | Value | Tag |
|---|---|---|
| Frame / hop | 2048 Hann / 256 samples (5.3 ms at 48 kHz, ≈188 fps); 1024/256 if CPU is tight | [E] |
| Filterbank | 24 bands/octave, 60 Hz–8 kHz; `log10(1 + 10·|X|)` | [S] madmom; range [E] |
| Flux | `d(n) = Σ_b max(0, L(n,b) − maxfilt3(L(n−μ,b)))`, μ = 1 | [S]/[E] |
| Peak picking | max of the last 30 ms AND ≥ mean of the last 100 ms + δ AND above the absolute floor | [E] |
| Absolute floor | median flux during 2 s of silence × 3 | [E] |
| Combine / refractory | 60 ms (longer than madmom's 30 ms; a slow beginner strum spreads 6 strings over 30–100 ms) | [E] |
| Timestamp refinement | first sample within the detected hop where the 80 Hz-HPF'd envelope crosses the threshold: `t = (frame0 + i)/sr` | [E] |
| Click suppression | while the metronome is audible, Q ≈ 10 notches at the click frequencies on the onset input (or zero those bands); δ ×2 inside `[beat + K_loop − 15 ms, beat + K_loop + 40 ms]` | [E] |
| Detection latency | ≈ half a frame + hop ≈ 26 ms + input latency; absorbed by calibration | [C] |

**Hop quantisation at 48 kHz [C].** 128 ≈ 2.7 ms, 256 ≈ 5.3 ms, 512 ≈ 10.7 ms. A 256 hop is below the ~6 ms JND for a displaced tone. That JND holds for inter-onset intervals of 100–1000 ms and is unaffected by musical training ([Frontiers 2017, citing Friberg & Sundberg](https://www.frontiersin.org/articles/10.3389/fpsyg.2017.01709)).

**Rules that keep timing consistent.**
- Large FFT windows smear onsets toward the window centre. This is a constant bias, absorbed by `K` **as long as calibration and drills use the same detector** [E].
- A strum is timestamped at the first threshold crossing of its first string, in calibration and in drills alike.

## 8. Metronome, latency calibration and timing: one constant K carries it all

### 8.1 Lookahead scheduler

The "A Tale of Two Clocks" pattern works like this. A JS timer wakes the scheduler about every 25 ms. On each wake, the scheduler books every click that falls in the next 100 ms at exact `AudioContext.currentTime` positions with `osc.start(t)` ([web.dev](https://web.dev/articles/audio-scheduling)).

The lookahead must be longer than the timer interval, because `setTimeout` can be skewed "by tens of milliseconds or more" by layout, rendering and garbage collection. A longer lookahead is more robust, but tempo changes then land later ([web.dev](https://web.dev/articles/audio-scheduling)).

Throttling is not a real risk while a metronome is audible. Chrome 88+ exempts pages that produced sound in the last 30 s, or that hold a live `MediaStreamTrack`, from intensive throttling ([Chrome 88 throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)). The tick still comes from a tiny Worker as a cheap safeguard.

```ts
// src/audio/metronome.ts  [E]
const LOOKAHEAD_MS = 25;                         // [S] web.dev starting value
const SCHEDULE_AHEAD_S = isMobile ? 0.13 : 0.1;  // [S] 0.1; 0.12–0.15 on mobile [E]
timerWorker.onmessage = () => scheduler();        // timer.worker.ts: setInterval(() => postMessage(0), 25)
function scheduler() {
  while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
    const beatInBar = beatIndex % beatsPerBar;
    if (clickEnabled && !(countInOnly && beatIndex >= beatsPerBar)) scheduleClick(beatInBar === 0, nextNoteTime);
    beatQueue.push({ beatIndex, beatInBar, time: nextNoteTime });   // exact times for visuals + judging
    analysisWorker.postMessage({ type: 'clicks', times: [nextNoteTime], clickHz: [beatInBar === 0 ? 1800 : 1000] });
    nextNoteTime += 60 / bpm;
    if (++beatIndex % beatsPerBar === 0 && pendingBpm) { bpm = pendingBpm; pendingBpm = null; } // tempo changes on the bar line
  }
}
function scheduleClick(accent: boolean, t: number) {
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'square'; osc.frequency.value = accent ? 1800 : 1000;   // [E] 1500–2000 / ~1000 Hz
  const peak = (accent ? 0.5 : 0.25) * clickVolume;                   // [E] accent ≈ +6 dB
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.001);                    // 1 ms attack, no DC pop
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.05);
}
```

**Settings and choices.**
- Metronome range is **40–160 BPM, step 5, default 70** [D].
- Click frequencies and envelope are engineering choices. The web.dev demo's own values (220/880/440 Hz) are inconsistent with its comments ([web.dev](https://web.dev/articles/audio-scheduling)), and the design defines no click sound.
- **There is no count-in in the design.** Add a one-bar (4-click) count-in and ignore onsets during it [E].

### 8.2 Syncing visuals to what the ear hears

Light the beat when the sound reaches the ear, not when it is scheduled. `getOutputTimestamp()` returns two values: `contextTime`, the sample frame the output device is rendering now, and `performanceTime`, the matching `performance.now()` estimate. It has been widely available since April 2021 ([MDN getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)).

```ts
function frame(now: number) {                                          // [E]
  const ts = ctx.getOutputTimestamp();
  const heard = ts.contextTime
    ? ts.contextTime + (now - ts.performanceTime!) / 1000 - settings.visualOffsetMs / 1000
    : ctx.currentTime - (ctx.outputLatency ?? 0) - ctx.baseLatency;     // fallback if it returns zeros
  while (beatQueue.length && beatQueue[0].time <= heard) highlightBeat(beatQueue.shift()!);
  requestAnimationFrame(frame);
}
```

**`outputLatency` is only a hint.** Firefox has returned less than half the true end-to-end latency, and Bluetooth headsets often under-report ([Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)).

**Bluetooth latency is large.** Measured tap-to-sound on iOS:
- AirPods (1st gen): 274 / 296 ms.
- AirPods Pro 2: 126 ms.
- iPad built-in speaker: 83 ms.

Sources: [9to5Mac](https://9to5mac.com/2019/12/22/airpods-latency-test/); [iMore](https://www.imore.com/airpods/airpods-pro-2-latency-is-much-better-but-will-still-disappoint-heres-why). At 160 BPM a beat is 375 ms, so 150–300 ms of Bluetooth delay is close to a whole beat.

**Handling it [E].**
- If `outputLatency > 0.1` or the calibration result is above 120 ms, show "Wired headphones or speakers recommended" and force calibration.
- Re-read `outputLatency` every few seconds and on `devicechange`. A change of more than 20 ms invalidates the calibration.

### 8.3 Latency calibration

No browser API reports true end-to-end (output plus input) latency. Chrome's `MediaTrackSettings.latency` returned 10 ms whatever the real value ([Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)).

Rhythm-game practice informs the design ([Rhythm Quest devlog 10](https://rhythmquestgame.com/devlog/10.html)):
- A standard tap test uses about 10 taps and drops the minimum and maximum.
- Designs with about 16 taps (close to a minute) are criticised as slow.
- Taps should make no sound during calibration.

**Model.** All unknown terms fold into one constant: `offset = onsetCtxTime − beatTime − K`, where `beatTime` is the scheduled `osc.start` time [E].

**Strum-along calibration (~20 s) [E].**
1. The user picks the setup they will drill with (headphones or speakers).
2. Play 4 count-in clicks plus 12 clicks at 80 BPM. The user strums a muted or open chord on each click.
3. Pair each onset with the nearest click within ±250 ms.
4. Drop the first 2 pairs, take the median, and reject outliers beyond median ± 2×MAD.
5. Require at least 8 valid pairs and an SD under 40 ms; otherwise retry.
6. Store `K` per output device (`deviceId` or label), clamped to 0–350 ms.

**Defaults and extras.**
- Uncalibrated default: 60 ms on wired desktop setups, based on Kaufman's 55–67 ms default-settings round trip.
- **Mobile requires calibration**, because mobile figures are unknown.
- Speaker mode adds an optional automatic loopback: play 5 clicks with the mic open and detect them to get `K_loop`. Use it as a sanity check and for click gating.
- A manual "timing offset" slider covers ±300 ms in 5 ms steps.

**Trade-off.** People tapping to a metronome tend to tap early (negative mean asynchrony), and non-musicians more so and with more variability ([Repp & Su 2013](https://link.springer.com/article/10.3758/s13423-012-0371-2)). Strum-along calibration folds that habit into `K`. That is defensible for beginners, because judging is relative to their own sense of "on time". The downside is that a habitually early or late feel will not be flagged [E]. The calibration screen is not in the design (§18).

### 8.4 Timing windows

**What the research says.**
- Human timing perception is fine: the JND for a displaced tone is about 6 ms, and offsets of about 30 ms or more start to sound like separate events ([Hove et al.](https://link.springer.com/content/pdf/10.3758/BF03193772.pdf)).
- Rhythm games use ±16–50 ms for top grades and ±100–160 ms before "miss". osu!mania uses PERFECT ±16 ms, with MEH at 121 ms and MISS at 158 ms on converted maps ([osu! wiki](https://osu.ppy.sh/wiki/id/Gameplay/Judgement/osu%21mania)).
- Some games define windows as fractions of a beat ([Steam discussion](https://steamcommunity.com/app/2073250/discussions/0/600770015625551529)).
- **No validated beginner-guitar window was found.** The values below are design choices derived from perception JNDs and rhythm-game conventions [E].

| BPM | Beat (ms) [C] | "On the beat" ±min(90, 0.18·beat) | "A little early/late" up to ±min(220, 0.4·beat) | Beyond |
|---|---|---|---|---|
| 40 | 1500 | ±90 | ±220 | missed |
| 60 | 1000 | ±90 | ±220 | missed |
| 70 (default) | 857 | ±90 | ±220 | missed |
| 100 | 600 | ±90 | ±220 | missed |
| 120 | 500 | ±90 | ±200 | missed |
| 160 | 375 | ±67.5 | ±150 | missed |

**Options.**
- Asymmetric on-time window of −100 / +80 ms. Pump It Up shows asymmetric windows are common practice ([Scrapbox Timing Window](https://scrapbox.io/0b5vr/Timing_Window)).
- A stricter "Tight" mode for later levels: ±40 / ±100 ms [E].

### 8.5 Progression drill judging

**Model.** Each chord's target is beat 1 of its bar ([D]: "Change on beat 1"). There are 4 beats per chord and 4 bars per loop [D].

**Per bar [E].**
1. Find the first onset in `[beat1 − earlyLimit, beat1 + lateLimit]`. Onsets on beats 2–4 can be drawn as dots but are not judged.
2. Classify: `|offset| ≤ onTime` → `onBeat`; otherwise `early` (negative) or `late` (positive); no onset → `missed`.
3. Verify the chord in the first half of the bar (§6, onset+80…+600 ms). A non-"Clean" verdict becomes "wrong chord", whatever the timing.
4. A bar with no onset but the right chord still ringing counts as "held", not "changed".

**Bar labels.**

| Result | Label | Status |
|---|---|---|
| `onBeat` + clean | "✓ clean" | [D] |
| `late` | "! late" | [D] |
| `early` | "! early" / "! erken" | **new**, needs approval |
| `missed` | "× missed" / "× kaçtı" | **new**, needs approval |
| wrong chord | "× wrong chord" / "× yanlış akor" | **new**, needs approval |

**Session tiles [E].**
- "Clean bars" = `{clean} / {judged}`, counting judged bars only (excluding count-in and the first beat after resume).
- "Timing" shows "On the beat" if ≥ 75% of judged bars are `onBeat`. Otherwise it shows "A little late" or the new "A little early" / "Biraz erken", by the sign of the median offset.
- `tipLate` names the target chord of the worst transition through a placeholder (§12).
- At session end, store the median offset, the % on time and the worst transition (e.g. "C→D, +120 ms").

### 8.6 One-minute changes counting

This drill counts changes instead of judging timing; the metronome is only a pacing aid [E]. The counter does what the on-screen copy promises: "Each clean chord the mic hears counts as a change."

**Counting algorithm [E].** The Worker scores both templates of the pair (e.g. A and D). A change counts when all of these hold:
- the onset comes ≥ 150 ms after the previous counted change;
- in onset+80…+600 ms, the target that **differs from the last confirmed chord** scores ≥ 0.8;
- that score is held for ≥ 250 ms (at least 3 of the 85 ms slow-path frames);
- no should-be-silent violation, and an out-of-chord ratio < 0.25.

**On each count.** `count++`, and the NOW and NEXT cards swap. The first clean NOW chord is an anchor and does not count; this is a product decision with no source.

**Clock and display.**
- Time comes from the audio clock (`ctx.currentTime`), not `setInterval`. Pause freezes it.
- "Best {n} · {diff} to beat it" uses `diff = best − count`.
- "ahead of pace" shows while `count ≥ best·(elapsed/60)`. This is an interpretation; the design does not define the condition.
- At 0:00, save the session, update the best, and switch the CTA to "Go again".
- A "new best" moment and a session summary are not designed (§18).

### 8.7 Tempo changes, pause and visibility

**Tempo.** A change applies at the next bar line; clicks already in the lookahead play as scheduled.

**Pause and resume.**
- Pause = `ctx.suspend()`. It freezes `currentTime`, so the beat grid stays valid.
- Resume = `ctx.resume()` plus a one-bar count-in. Onsets in the first beat after resume are ignored [E].

**Visibility and interruptions.**
- When the page is hidden, pause and show "Paused – tab hidden". Never auto-resume; require a tap.
- On iOS, treat `ctx.onstatechange` → `interrupted` like a pause, and suggest recalibrating if the output device changed (based on [web.dev](https://web.dev/articles/audio-scheduling); lifecycle decisions [E]).

### 8.8 Click bleed into the mic

Through speakers, the click itself shows up in the mic as an onset about `K_loop` ms after each beat, right inside the "late" window. Turning echo cancellation on would remove the click well, but it can suppress sustained tones and bring AGC/NS back. Disabling all three processing steps is part of the low-latency setup ([Jeff Kaufman](https://jefftkaufman.substack.com/p/browser-audio-latency)).

**So EC stays off, and these mitigations apply in order [E]:**
1. Recommend headphones.
2. Use short, high clicks (1.8 kHz / 1 kHz) and put Q ≈ 10 notches at those frequencies on the onset input.
3. Raise the onset threshold in `[beat + K_loop − 15, beat + K_loop + 40] ms` rather than blocking it outright, because late strums land there too.
4. Offer "visual-only metronome" and "count-in click only" options.

During calibration the clicks do sound; the user's strums are what must stay silent. Click bleed is separated out using the loopback measurement.

## 9. Libraries and licences: almost everything is in-house code

| Component | Version / size | Licence | Decision | Source |
|---|---|---|---|---|
| pitchy (MPM) | 4.1.0, 33 KB unpacked, depends on `fft.js` ^4.0.4; repo pushed 2026-12-01 | npm says "MIT", GitHub/README say 0BSD (both permissive) | **Use** (or a ~150-line port) | [npm](https://registry.npmjs.org/pitchy), [GitHub](https://github.com/ianprime0509/pitchy) |
| fft.js | pitchy dependency | not verified in the notes | Check the licence before use, or write `dsp/fft.ts` | — |
| pitchfinder | 2.3.4 (2025-12-16), 229 KB | GPL-3.0 | **Reject** (copyleft; its YIN can return "wildly incorrect" values) | [npm](https://registry.npmjs.org/pitchfinder), [README](https://github.com/peterkhayes/pitchfinder) |
| aubiojs | 0.2.1 (2022), ≈209 KB with embedded WASM | wrapper MIT; aubio C library GPL-3.0 (general knowledge, unverified) | **Reject** | [npm](https://registry.npmjs.org/aubiojs) |
| essentia.js | 0.1.3 (2021), WASM 1,987,689 bytes | AGPL-3.0 | **Reject** for v1; only an option if oscillo is AGPL open source | [npm](https://registry.npmjs.org/essentia.js), [site](https://mtg.github.io/essentia.js/) |
| Meyda | default bufferSize 512 | MIT | Not needed; RMS and flux are in-house | [GitHub](https://github.com/meyda/meyda) |
| @spotify/basic-pitch | 1.0.1 (2022), tfjs ^3.2.0 | Apache-2.0 | Not in v1; optional offline second opinion | [npm](https://registry.npmjs.org/@spotify/basic-pitch), [basic-pitch-ts](https://github.com/spotify/basic-pitch-ts) |
| ml5 | 1.5.1 (2026-12-03), ≈5 MB JS + ≈27 MB WASM | MIT | **Reject**: no pitchDetection/CREPE in 1.x | [npm](https://registry.npmjs.org/ml5) |
| CREPE | 360 bins × 20 cents | MIT | **Reject**: no maintained browser package | [marl/crepe](https://github.com/marl/crepe) |
| vite-plugin-pwa | ≥ 0.12.2 (earlier versions have an `injectRegister`/autoUpdate bug) | MIT (general knowledge) | **Use** | [guide](https://vite-pwa-org.netlify.app/guide/) |
| Preact + @preact/signals *or* Svelte 5 | ~2–5 kB compressed runtime | MIT | **Use** (one of them) | [Carniato comparison](https://dev.to/this-is-learning/javascript-framework-todomvc-size-comparison-504f) |
| coi-serviceworker | — | — | **Don't use** (first-visit reload, clashes with the PWA SW) | [GitHub](https://github.com/gzuidhof/coi-serviceworker) |
| Geist / Geist Mono | woff2, self-hosted | not verified in the notes | Use; verify the licence | — |
| chordbook/tuner | reference design (pitchy, 8192, clarity 0.9, 50 ms) | GPL-3.0 | **Don't copy** code; ideas only | [GitHub](https://github.com/chordbook/tuner) |

**Licence stance.** No GPL or AGPL code ships in the distributed app. The rest of the DSP (IIR, decimation, FFT, SuperFlux, log spectrum, NNLS, chord verification) is a few hundred lines of in-house code.

**Framework.** Not React. Brotli runtime sizes measured React at 36.22 kB, Preact at 4.39 kB and Svelte at 1.85 kB ([Carniato](https://dev.to/this-is-learning/javascript-framework-todomvc-size-comparison-504f)). That comparison predates Svelte 5, so measure your own build. The shell is small: tabs, settings, chord cards. Pick Preact + signals if the team knows React/JSX, or Svelte 5 for the smallest output.

## 10. Stack, build and deploy: Vite, the worklet trap, two workflows

### 10.1 Vite and AudioWorklet bundling

**Vite issue #6979 is still open** ([vitejs/vite#6979](https://github.com/vitejs/vite/issues/6979)):
- A `.ts?url` import is treated as a media asset. Small files get inlined as data URIs, and `assetsInlineLimit: 0` emits raw TypeScript the browser cannot run.
- The working workaround is `?worker&url`.
- One user had to use `?url` in dev and `?worker&url` in production.

Verify the pattern below against the Vite version you install, and run a CI smoke test that loads the worklet from the production build.

```ts
// src/audio/engine.ts
import captureUrlProd from './worklets/capture-processor.ts?worker&url';
import captureUrlDev from './worklets/capture-processor.ts?url';
const captureUrl = import.meta.env.PROD ? captureUrlProd : captureUrlDev;   // #6979 workaround
export async function createCapture(ctx: AudioContext) {
  await ctx.audioWorklet.addModule(captureUrl);
  const node = new AudioWorkletNode(ctx, 'capture-processor',
    { numberOfInputs: 1, numberOfOutputs: 1, channelCountMode: 'explicit', channelCount: 2,
      processorOptions: { hop: 512 } });
  const sink = ctx.createGain(); sink.gain.value = 0; node.connect(sink).connect(ctx.destination);
  return node;
}
// Worker: new Worker(new URL('../workers/analysis.worker.ts', import.meta.url), { type: 'module' })
```

Type the worklet global scope with a separate `tsconfig.worklet.json`: `"lib": ["ES2022"]` plus ambient declarations for `AudioWorkletProcessor`, `registerProcessor`, `sampleRate`, `currentTime` and `currentFrame`, or use `@types/audioworklet`. This keeps DOM types out of the worklet [E].

```ts
// vite.config.ts  [E]
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',   // '/' for oscillo.studio; '/oscillo-studio/' for <user>.github.io/oscillo-studio/
  build: { target: 'es2022', sourcemap: true },
  worker: { format: 'es' },
  plugins: [preact(), VitePWA(pwaOptions)],   // §11
});
```

### 10.2 GitHub Pages workflows

**Official flow.** configure-pages → upload-pages-artifact → deploy-pages, with Settings → Pages → Source set to "GitHub Actions" ([Vite static deploy](https://vite.dev/guide/static-deploy)). Use `base: '/<REPO>/'` for a project site, and `'/'` for a user site or custom domain.

**Repository and domain.** The repository is **`oscillo-studio`**, because the GitHub username "oscillo" is taken.
- **Recommended:** serve from the custom domain **oscillo.studio** (once registered) with `public/CNAME` and `base: '/'`. That gives a clean PWA scope.
- **Until then:** `https://<user>.github.io/oscillo-studio/` with `BASE_PATH=/oscillo-studio/`.

**Limits.** At most 1 GB published, a soft 100 GB/month bandwidth limit, and a 10-minute deploy timeout ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). Turn on "Enforce HTTPS" on the custom domain ([GitHub Docs: HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)).

```yaml
# .github/workflows/ci.yml  [E]
name: CI
on: { pull_request: {}, push: { branches: [main] } }
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7
        with: { node-version: lts/*, cache: npm }
      - run: npm ci
      - run: npx tsc --noEmit && npx tsc -p tsconfig.worklet.json --noEmit
      - run: npx eslint .
      - run: npx vitest run --coverage
      - uses: actions/cache@v4
        with: { path: ~/.cache/ms-playwright, key: pw-${{ hashFiles('package-lock.json') }} }
      - run: npx playwright install --with-deps chromium webkit
      - run: npx playwright test
      - run: npx size-limit
      - if: always()
        uses: actions/upload-artifact@v4
        with: { name: playwright-report, path: playwright-report }
```

```yaml
# .github/workflows/deploy.yml  [S: Vite's official flow; workflow_run gating E]
name: Deploy static content to Pages
on:
  workflow_run: { workflows: [CI], types: [completed], branches: [main] }
  workflow_dispatch:
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: 'pages', cancel-in-progress: true }
jobs:
  deploy:
    if: ${{ github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success' }}
    environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7
        with: { node-version: lts/*, cache: 'npm' }
      - run: npm ci
      - run: npm run build
        env: { BASE_PATH: '/' }          # '/oscillo-studio/' until the custom domain is live
      - uses: actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d # v6
      - uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5
        with: { path: './dist' }
      - id: deployment
        uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5
```

**Pinning.** The notes did not pin `actions/cache@v4` and `upload-artifact@v4` to SHAs; pin them as the deploy workflow does.

**Routing is hash-based** (`#/tune`, `#/chords`, `#/practise/changes`, `#/practise/progression`, `#/settings`). It needs no 404 tricks on Pages, survives refresh and deep links, and opens offline from the precached `index.html` [E].

**Caching.** Pages cache headers are not configurable. Vite's content-hashed filenames make that safe, and the SW is the real cache layer. Only `index.html`, `manifest.webmanifest` and `sw.js` may be unhashed.

### 10.3 Meta CSP instead of headers

Pages cannot send headers, but a meta CSP works for most directives except `frame-ancestors` [E]:

```html
<meta http-equiv="Content-Security-Policy"
  content="default-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self';
           style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; script-src 'self'">
```

Add `'wasm-unsafe-eval'` to `script-src` only if WASM is added later. Inject the CSP into the production `index.html` only, not into the Vite dev server.

## 11. PWA and offline: never update in the middle of a mic session

Use `vite-plugin-pwa` in Workbox `generateSW` mode with `registerType: 'prompt'`. From `virtual:pwa-register`:
- `onNeedRefresh` shows the update toast;
- `onOfflineReady` shows "Ready to work offline";
- the returned `updateSW()` reloads with the new content.

Source: [prompt for update](https://vite-pwa-org.netlify.app/guide/prompt-for-update).

```ts
// pwaOptions  [E]
export const pwaOptions = {
  registerType: 'prompt',
  includeAssets: ['favicon.svg', 'icons/*.png', 'fonts/*.woff2'],
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
    cacheId: 'oscillo',
  },
  manifest: {
    name: 'oscillo', short_name: 'oscillo', lang: 'en', dir: 'ltr',
    description: 'Tune, check chords and practise changes. Your guitar, heard in the browser.',
    start_url: '.', scope: '.', display: 'standalone',
    background_color: '#121212', theme_color: '#121212',   // design --bg, not the #0b0d10 in the notes
    icons: [
      { src: 'icons/192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
};
// src/pwa.ts
const updateSW = registerSW({
  onNeedRefresh() { ui.showUpdateToast(() => audio.isRunning() ? ui.deferUntilStop(() => updateSW()) : updateSW()); },
  onOfflineReady() { ui.toast(t('pwa.offlineReady')); },
});
```

**Offline coverage.** The mic chain (getUserMedia → AudioContext → worklet → Worker) needs no network. Once the worklet and Worker chunks, fonts and icons are precached, the tuner, chords and drills work fully offline. In CI, grep the generated `sw.js` precache manifest for the worklet chunk (`capture-processor-*.js`) and `analysis.worker-*.js` [E].

**Size limit.** Workbox's default per-file precache limit is 2 MiB. v1 has no WASM or audio samples, and the metronome click is synthesised.

**Install.**
- iOS: Share → Add to Home Screen; add an `apple-touch-icon`.
- Chromium only: `beforeinstallprompt`, for an optional "Install" button.

The manifest `description` is a proposal and needs a TR counterpart if it is localised.

## 12. Internationalisation: two typed dictionaries and five Turkish traps

**Approach.** About 200–400 strings in two locales need no i18n library. Hand-written typed JSON dictionaries plus native `Intl` (`PluralRules`, `NumberFormat`, `DateTimeFormat`) cost about 0 kB [E].
- `en.json` is the source of truth, with `type Dict = typeof en`.
- A CI test checks that `tr.json` has exactly the same key set.
- `tr.json` is lazy-loaded with a dynamic `import()`, so English users don't download it.
- Interpolation is a tiny `{name}` replacer.

**Language detection [D: "Language follows the browser"; "choice saved locally"].**
1. Use the saved choice if there is one.
2. Otherwise, use the first `navigator.languages` entry whose primary subtag is `tr` or `en`.
3. Otherwise `en`.

`tag.toLowerCase()` is safe here because BCP 47 tags are ASCII.

**On every switch.**
- Set `document.documentElement.lang`, update `<title>` and persist the choice. Screen readers use `lang` for pronunciation, and WCAG 3.1.1 is Level A ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)).
- The product name `oscillo` is not translated and stays lowercase in both locales.

| Trap | Wrong | Right | Rule |
|---|---|---|---|
| Dotted/dotless I | `'şimdi'.toUpperCase()` → "ŞIMDI" | "ŞİMDİ" | store tags uppercase exactly as designed ("ŞİMDİ", "SIRADAKİ"), or use `toLocaleUpperCase('tr')`; CSS `text-transform: uppercase` is correct only under `lang="tr"`; compare with `Intl.Collator(locale,{sensitivity:'base'})`; never lowercase chord names ("Bm") or keys |
| Percent sign position | "90%" | "%90" | `Intl.NumberFormat(locale,{style:'percent'})`; match score and "%80’e" copy |
| Decimal comma | "146.83 Hz" | "146,83 Hz" | `Intl.NumberFormat('tr',{minimumFractionDigits:2,maximumFractionDigits:2})`; never build numbers by string concatenation |
| Plurals | "4 günler" | "4 gün" | TR CLDR categories are `one`/`other`, and Turkish nouns take no plural after a numeral; still route through `Intl.PluralRules` so EN "1 day / 2 days" works |
| Suffix on a variable | "{chord}’ye" (D’ye, but A’ya, Em’e…) | "{chord} akoruna biraz geç geçtin." | vowel harmony can't be generated generically; rewrite sentences so the variable takes no suffix |

**Replacement for `tipLate` [E; needs approval].**
- EN: "You reached {chord} a little late. Lift your fingers on beat 4 and land on 1."
- TR: "{chord} akoruna biraz geç geçtin. Parmaklarını 4. vuruşta kaldır, 1’de bas."

"akoruna" works after every chord name. The same pattern covers the new "early" tip: "{chord} akoruna biraz erken geçtin." / "You reached {chord} a little early."

**Other conventions.**
- Note names stay in English letters in both locales, while full names use solfège ("Do majör") [D]. A "Do Re Mi" notation preference is a later product decision.
- Dates and streaks are formatted with `Intl.DateTimeFormat`.
- The EN copy uses British "Practise" for the verb and tab label [D]. Keep it consistent (e.g. "practise" for verbs, "practice" never), and decide before adding more copy (§18).

**New copy needed but not designed:** mic permission (explain, denied, re-enable), errors, calibration, settings, string-by-string mode, the states in §6.6 and §8.5, the privacy statement, the update toast and empty states. All of it is listed in §18 and needs EN and TR.

## 13. Persistence: one versioned JSON blob, backed up by export

The data set is tiny, so a single versioned JSON blob in `localStorage` is enough. Reads are synchronous, so the language and A4 setting load without a flash of the wrong state [E].

**Safari wipes storage.** WebKit's ITP deletes "all of a website's script-writable storage after seven days of Safari use without user interaction on the site". This covers localStorage, IndexedDB, and Service Worker registrations and caches. Home Screen web apps have their own day counter, and WebKit does not expect their data to be deleted ([WebKit 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). The 2023 storage policy adds that `navigator.storage.persist()` is granted by heuristics, such as being opened as a Home Screen app, and that `QuotaExceededError` must be handled ([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)). A beginner who skips practice for a week in Safari can lose their streak and personal bests.

**Mitigations, in priority order [E]:**
1. Nudge iOS users to Add to Home Screen.
2. Call `persist()` after the first completed session.
3. Offer "Export progress" (JSON download) and "Import".
4. Explain this in Settings.

```ts
// src/storage/schema.ts  [E]
export const STORAGE_KEY = 'oscillo:v';      // permanent; never derived from the display name
export const CURRENT = 1;
type ChordId = 'C'|'D'|'E'|'G'|'A'|'Am'|'Em'|'Dm'|'E5'|'A5';
type PairId = `${ChordId}>${ChordId}`;       // "A>D" (stored with a canonical order)
type ProgId = 'pop'|'ballad'|'rock'|'folk';
export type V1 = {
  v: 1;
  settings: {
    lang: 'en' | 'tr';
    a4: number;                                 // 430–450, default 440
    tuning: 'standard' | 'dropD' | 'halfDown';  // v1 ships standard only
    headstockType: '6-in-line' | '3+3';          // v1: '6-in-line'
    arrowFlip: Record<string /* headstockType */, boolean>;
    inputDeviceId?: string; channelMode: 'auto'|'L'|'R'|'sum'; inputGainDb: number;
    sensitivity: 'high'|'normal'|'noisy';
    metronome: { bpm: number /* 40–160, step 5, default 70 */; clickVolume: number; visualOnly: boolean; countIn: boolean };
    latency: Record<string /* output device key */, { kMs: number; method: 'strum'|'loopback'|'manual'; at: string; outputLatencyMs?: number }>;
    lowEMode?: 'fundamental' | 'harmonic';
    a11y: { announceTuner: boolean; showFingerNumbers: boolean; shortcuts: boolean };
  };
  chordBests: Partial<Record<ChordId, { score: number; at: string; stringByString?: boolean }>>;
  pairBests: Partial<Record<PairId, { count: number; at: string }>>;
  progressionBests: Partial<Record<ProgId, { cleanBars: number; judgedBars: number; medianOffsetMs: number; bpm: number; at: string }>>;
  sessions: { at: string; day: string /* YYYY-MM-DD local */; drill: 'changes'|'progression'; id: PairId | ProgId;
              count?: number; cleanBars?: number; judgedBars?: number; medianOffsetMs?: number; bpm: number }[]; // keep last 60
  streak: { count: number; lastDay: string };
};
```

| Rule | Value | Tag |
|---|---|---|
| Write path | `JSON.stringify` → `localStorage.setItem` in try/catch; on `QuotaExceededError` or private mode, keep state in memory and warn once | [E] |
| Read path | parse → migrate with `while (raw.v < CURRENT) raw = migrations[raw.v](raw)` → validate (hand guards or valibot) → defaults on failure | [E] |
| Streak day | local calendar date via `Intl.DateTimeFormat('en-CA')` → `YYYY-MM-DD`, not UTC (a late-night session in Istanbul, UTC+3, counts on the right day) | [E] |
| Streak rule | a day counts if ≥ 1 drill session finished; yesterday → `count+1`, today → unchanged, older → 1 | [E] |
| "Last 7 sessions" chart | last 7 entries of `sessions` for the current pair/progression; empty state below 7 | [D] chart; filter [E] |
| Tuned strings | per session only, in `sessionStorage` (the design's "tuned" chips) | [D]/[E] |
| Barre unlock | the design says "80% on open chords"; proposal: mean of `chordBests[c].score` over the 8 open chords ≥ 0.8. Barre chords are not in v1 | [D] threshold; metric [E] |
| Multi-tab | listen to the `storage` event and reload state | [E] |
| Placeholder data | the design's bests 31/24/19/16/12, history [14,17,19,22,21,27] and "4 days" are **not** seeded | [D] |

## 14. Accessibility: WCAG 2.2 AA, and a conflict with colour-only fingers

**Target: WCAG 2.2 AA.**
- Text contrast 4.5:1 and non-text contrast 3:1 (see the audit in §2).
- The AA target minimum is 24×24 px, with 44×44 as the house standard ([W3C 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)).
- Reflow at 320 CSS px without horizontal scroll. The mobile neck already fits 390px, so the fretboard must also fit 320px or scroll as a 2D-content exception.

The rest of this section is [E], with WCAG references from the [WCAG 2.2 Recommendation](https://www.w3.org/TR/WCAG22/).

**Focus.**
- No focus, hover or disabled styles are designed. Use a 2px #EDEBE6 outline with a 2px offset on `:focus-visible`, and hover = surface one step lighter.
- For 2.4.11 Focus Not Obscured, set `scroll-padding-bottom: var(--tabbar-h)` so the mobile tab bar never covers focus.

**Tuner announcements.**
- A visually hidden `<div role="status" aria-live="polite" aria-atomic="true">` updates only on a change of note or in-tune/flat/sharp bucket, at most once per 1–1.5 s. Example: "String 4, D, 14 cents sharp" → "String 4, D, in tune".
- Users can turn it off with "Announce tuner changes". Errors such as "Microphone blocked" use `assertive`.
- The cents ruler is `role="meter"` with `aria-valuemin="-50" aria-valuemax="50"` and a throttled `aria-valuenow`.
- The 1–1.5 s throttle is a judgement call; test it with VoiceOver and NVDA.

**Colour not used alone (1.4.1).** The user decided "fingers by colour, never by number" [D], but colour alone fails 1.4.1. Resolution:
- Every finger dot keeps `aria-label` (e.g. "Ring finger, string 5, fret 3").
- The visible legend names each colour.
- The chord neck gets a generated text alternative (below).
- An opt-in "Show finger numbers" setting draws 1–4 inside the dots, off by default so the approved look is unchanged.
- Status already pairs colour with words and icons [D]. The new shadowed state uses a dotted ring plus "≈", so it is shape-distinct.

**Generated neck description.** In the active locale, e.g.:
- EN: "C major: string 5 fret 3 ring finger; string 4 fret 2 middle finger; string 2 fret 1 index finger; strings 3 and 1 open; string 6 not played."
- TR: "Do majör (C): 5. tel 3. perde yüzük parmağı; 4. tel 2. perde orta parmak; 2. tel 1. perde işaret parmağı; 3. ve 1. teller açık; 6. tel çalınmaz."

Live rows get text equivalents: "✓ Ringing" / "! Muted" / "× Don’t play", reusing the leftover keys.

**Keyboard.**

| Key | Action | Scope |
|---|---|---|
| Space | start/stop listening; start/pause drill | global, unless focus is on a button/input [D] |
| ← / → | previous/next chord (Chords), pair or progression (Practise), string (Tuner) | [D] for chords; others [E] |
| ↑ / ↓ | BPM ±5 (design step); Shift+↑/↓ ±1 | [E] |
| F | flip arrow (Tuner) | [E] |
| S | string-by-string mode (Chords) | [E] |
| ? | shortcuts dialog | [E] |

- Single-letter shortcuts must be turn-off-able under 2.1.4, hence `a11y.shortcuts`.
- Only Chords shows a shortcut hint in the design; add the same mono hint line on Tuner and Practise (§18).
- The bottom tab bar is a `<nav>` of links with `aria-current="page"`.

**Motion.** Under `prefers-reduced-motion: reduce`, disable needle easing, the pulsing "Listening" dot and the beat pulse, and keep static indicators. At the 160 BPM maximum the beat flashes 2.67 times per second, under the 3-flashes rule (2.3.1); keep the flash to a small dot anyway.

## 15. Privacy: no audio leaves the device, and the code proves it

The architecture keeps audio on the device: mic → AudioContext → worklet → Worker, all in memory, with no network calls and no recording. The statement, in plain words [E; copy needs approval]:

- EN: "oscillo listens to your microphone only inside your browser, in real time. Audio is never recorded, stored or sent anywhere. Your progress and settings are saved only in this browser on this device; clearing site data deletes them. No accounts, no cookies, no tracking."
- TR: "oscillo mikrofonunu yalnızca tarayıcının içinde, anlık olarak dinler. Ses asla kaydedilmez, saklanmaz ya da bir yere gönderilmez. İlerlemen ve ayarların yalnızca bu cihazdaki bu tarayıcıda saklanır; site verilerini silersen bunlar da silinir. Hesap yok, çerez yok, takip yok."

**Enforced in code [E].**
- The meta CSP from §10.3, with `connect-src 'self'`.
- Self-hosted fonts.
- A Playwright test that fails on any request to a non-same-origin host during a tuner and a chord session.

**Analytics.** If analytics are ever added, use a cookieless, aggregate-only tool, loaded after opt-in, and update both the CSP and the statement. GDPR/KVKK applicability was not legally reviewed.

## 16. Testing strategy and fixtures: three layers, real recordings decide the thresholds

### 16.1 Layers

**1. Unit tests (Vitest, Node) on the pure `dsp/` modules.**
- Synthetic signals: a sine at 82.41 Hz ± N cents; sawtooth/additive tones, including a missing fundamental; white noise at 20/10 dB SNR; a 1.5 s Karplus-Strong pluck; silence.
- Assertions: steady-state pitch error ≤ ±1 cent after 0.5 s; octave-error rate 0 on low E; first stable estimate < 100 ms; the shadow table in §6.3 regenerated and matched exactly; the timing-window table in §8.4; streak logic across DST and the UTC+3 boundary; i18n key parity; the token contrast table in §2; the `toLocaleUpperCase('tr')` cases.

**2. Worklet integration tests**, in a real browser via Vitest browser mode or a Playwright page, against the production build (`vite preview`) to catch #6979-class bugs. Steps:
1. Create `OfflineAudioContext(1, 48000*2, 48000)`.
2. Call `addModule`.
3. Feed a fixture through an `AudioBufferSourceNode`.
4. Collect port messages.
5. Assert.

This is deterministic and faster than real time [E].

**3. End-to-end (Playwright).**
- Chromium fake-mic projects launch with `--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream`, `--use-file-for-fake-audio-capture=/abs/file.wav` (append `%noloop` to play once) and `permissions: ['microphone']`. These flags come from community docs, not official Playwright documentation ([QA Wolf docs](https://docs.qawolf.com/qawolf/web-audio-injection); [omarelb](https://omarelb.substack.com/p/til-2-set-up-playwright-with-fake)).
- WebKit cannot inject a file. For layout, i18n, persistence, keyboard and manifest checks, stub `getUserMedia` with `page.addInitScript` to return a `MediaStreamAudioDestinationNode.stream` fed by an oscillator or a decoded fixture.
- `@axe-core/playwright` scans every view in EN and TR.
- `serviceWorkers: 'block'` in most tests, plus one dedicated offline test with `context.setOffline(true)` after the first load.

```ts
// playwright.config.ts (sketch)  [E]
import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
const wav = (f: string) => path.resolve('tests/fixtures/audio', f);
const fakeMic = (f: string) => ({ ...devices['Desktop Chrome'], permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav(f)}%noloop`] } });
export default defineConfig({
  webServer: { command: 'npm run build && npx vite preview --port 4173', url: 'http://localhost:4173/' },
  use: { baseURL: 'http://localhost:4173/', serviceWorkers: 'block' },
  projects: [
    { name: 'tuner-a-in-tune', use: fakeMic('a2_in_tune.wav') },
    { name: 'tuner-a-minus20', use: fakeMic('a2_-20c.wav') },
    { name: 'chord-em-clean', use: fakeMic('em_clean_strum.wav') },
    { name: 'chord-c-string2-muted', use: fakeMic('c_s2_muted.wav') },
    { name: 'progression-70bpm', use: fakeMic('prog_pop_70bpm_late_bar3.wav') },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
  ],
});
```

### 16.2 Fixtures

**GuitarSet** v1.1.0 is **CC BY 4.0** and recorded with a hexaphonic pickup (one channel per string). Its `audio_mono-mic.zip` is 656.9 MB ([Zenodo 3371780](https://zenodo.org/records/3371780)). It is the safest public source, but it is acoustic guitar. Credit it in `tests/fixtures/audio/ATTRIBUTION.md` and keep fixtures in git under ~5 MB (or use LFS). The IDMT-SMT-Guitar licence was not confirmed; treat it as possibly NC/ND and do not redistribute it ([Zenodo 7544110](https://zenodo.org/records/7544110)).

The thresholds in §5–§8 are only as good as **our own recordings**, so a fixture matrix is mandatory before tuning [E]:

| Axis | Values |
|---|---|
| Input | USB interface DI; laptop mic 30 cm from a small amp; phone mic (iPhone Safari, Android Chrome) |
| Tone | clean; light crunch; heavy distortion (verification expected to degrade) |
| Tuner content | every open string at 0, ±5, ±20, −160 cents; hard vs soft pluck; Drop D low D |
| Chord content | all 10 chords clean; each with one deliberately muted string, one buzzing string and one should-be-silent string ringing; string-by-string arpeggios |
| Timing content | strums at 60/70/100/160 BPM with known offsets (−150…+250 ms) via a click track; speaker and headphone variants for click bleed |
| Format | 48 kHz 16-bit mono WAV, 1–10 s, labelled JSON sidecar (expected states, offsets) |

**Acceptance gates for v1 [E]:**
- Tuner: median error ≤ 1 cent and octave errors 0 on DI and laptop-mic fixtures.
- Chords: ≥ 95% correct "Clean" vs "not clean" on DI, and ≥ 85% on the laptop mic, over the labelled set.
- Onsets: median absolute timing error ≤ 10 ms after calibration on DI.

## 17. Performance budgets

| Budget | Value | Tag | How measured |
|---|---|---|---|
| Initial JS (brotli) | ≤ 60 kB | [E] | `size-limit` in CI |
| Worklet chunk | ≤ 15 kB | [E] | `size-limit` |
| Analysis Worker chunk | ≤ 40 kB | [E] | `size-limit` |
| Fonts | 4 Geist weights + 2 Geist Mono, woff2, subset Latin + Latin Extended-A (Turkish ğ ş ı İ) | [E] | build check |
| Lighthouse (mobile emulation) | performance ≥ 95; LCP < 1.5 s desktop | [E] | Lighthouse CI on `vite preview` |
| Worklet `process()` | < 25% of a 128-frame quantum (2.67 ms at 48 kHz) → < 0.7 ms on mid-range mobile | [E]; quantum [C] | offline-render benchmark |
| Worker per 512-sample hop | < 4 ms mean, < 8 ms p99 on a mid-range phone (hop period 10.7 ms) | [E] | `stat` messages |
| Main thread | no long task > 50 ms during an active session; rAF frame work < 4 ms | [E] | PerformanceObserver `longtask` in E2E |
| Mode gating | tuner runs pitch only; chords run onset + slow path only | [E] | code review |
| UI update rates | pitch ≤ 30 Hz, chord ≤ 10 Hz, trail 10 Hz, live region ≤ 1/s | [E] | — |

## 18. Design gaps: status after the 2026-12-07 design pass

All 27 gaps found in the first review were taken through a design pass on 2026-12-07. The user approved the new EN/TR copy listed in §6.6, §8.5 and below. The design canvas (boards 09–13) is the source of truth for these screens.

| # | Gap | Resolution in the design | Status |
|---|---|---|---|
| 1 | No mic-permission screens | New boards **09 · Mic access** and **12 · Mobile — Mic access**: explain → browser prompt → input check (level meter, clip zone, "Hearing your guitar") → denied (per-browser steps for Chrome, Safari Mac, Firefox, iPhone/iPad, Android) → no microphone found (macOS/Windows privacy paths). "Not now, just show me chords" skips to the static chord view. | Designed; browser menu paths must be verified on real browsers before launch |
| 2 | No state for harmonic-shadowed strings | Live rows show `shadowed` (dotted ring with "≈") and `shadowedLikely` (dotted ring, 45% green fill); a note under the message names the shadowed strings | Designed, copy approved |
| 3 | No string-by-string mode | "Check string by string" secondary button (desktop), "1·6" icon button (mobile); highlights one row at a time, prompt "Pick string {n} ({name}) and let it ring.", summary at the end; key S | Designed, copy approved |
| 4 | Score implied every string is checkable | Score = ringing checkable strings / checkable strings; caption "{ok} of {n} checkable strings"; "Clean" also requires no wrong chord and no should-be-silent string | Designed |
| 5 | No should-be-silent or wrong-chord state | Amber "×" on the muted row + "String {n} should stay silent"; amber "That sounds like a different chord" / "Wrong chord" | Designed, copy approved |
| 6 | Progression had only clean / late | Bar labels "! early", "× missed", "× wrong chord"; timing tile "A little early" | Designed, copy approved |
| 7 | `tipLate` hard-coded "D’ye" | Tips use `{chord}`: "{chord} akoruna biraz geç geçtin…", plus early / missed / wrong-chord tips | Designed |
| 8 | Colour-only fingers vs WCAG 1.4.1 | Opt-in "Show finger numbers" (Chords legend and Settings) draws 1–4 inside the dots; aria-labels stay | Designed |
| 9 | No focus / hover / disabled styles | **11 · Components & states**: 2px #EDEBE6 `:focus-visible` outline with 2px offset, hover one surface step lighter, disabled = no fill + #6E6B66 text | Designed |
| 10 | Beat dots and round borders below 3:1 | Past beats filled #8A867E, current #EDEBE6, future 1px #8A867E outline; round icon-button borders #8A867E | Designed |
| 11 | Targets under 44 px | EN/TR 44×36 inside a 44 px hit area, Flip pill 44 px, metronome ± 44 px | Designed |
| 12 | Main board mentioned YIN, chroma, mini keyboard | Board text updated (MPM, log-spectrum expected notes, no keyboard, 3+3 later) | Done |
| 13 | "Continue to chords" at 6/6 vs always visible | Always visible as a secondary button with "{n}/6 tuned"; becomes the light primary button at 6/6 | Designed |
| 14 | Mobile lacked Continue | Full-width "Continue to chords" appears on mobile at 6/6; pitch trail stays desktop-only | Designed |
| 15 | 3+3 headstock | v1 draws 6-in-line only; Settings shows "3 + 3 · later" (disabled); `headstockType` reserved | Deferred to v2 |
| 16 | No Settings screen | New boards **10 · Settings** and **13 · Mobile — Settings**: tuning (Standard / Drop D / ½ step down), A4 430–450 Hz, headstock, arrow direction, input device, channel (L/R/both), gain −12…+24 dB with level and clip, sensitivity, latency (12-strum calibration at 80 BPM, manual ±300 ms), metronome click / visual only, Bluetooth warning, finger numbers, reduce motion, language, shortcuts, export / import / reset, storage and privacy notes. A gear link was added to every header. | Designed |
| 17 | No count-in, summary or new-best moment | 1-bar count-in banner (4-3-2-1) on both drills; one-minute summary card: "Time’s up" / "New best", "Go again", "Next pair" | Designed |
| 18 | No empty / first-run states | "No sessions yet" dashed frame, best "—", streak "Start today", first-session summary text | Designed, copy approved |
| 19 | Keyboard hint only on Chords | Hints on Chords and Practice; full list in the "?" dialog on the Components board. The Tuner shows no hint line | Partly designed |
| 20 | Mobile `d2s` differed | Uses the desktop string everywhere | Done |
| 21 | `Mobile.dc.html` orphaned | Deleted | Done |
| 22 | "Practise" spelling | EN UI uses "Practice" everywhere | Done |
| 23 | G 2-1-3 vs common 3-2-4 | Chords screen offers a G fingering switch "2 · 1 · 3 / 3 · 2 · 4" with the hint "3-2-4 frees your index finger and makes G ↔ C easier." Default stays 2-1-3. Data: `fi` [2,1,0,0,0,3], `alt` [3,2,0,0,0,4]. E5 stays 1+2 | Designed (user decision) |
| 24 | Barre unlock 80% undefined | Mean best match over the 8 open chords ≥ 80% (§13) | Spec only |
| 25 | Old wordmark, no icon | Wordmark "oscillo"; app icon and 16/32/48 favicons on the Components board (a decaying wave ending on the in-tune green) | Designed |
| 26 | No tablet / landscape layout | Rules on the Components board: ≥1024 desktop, 768–1023 desktop nav with the live panel under the neck, <768 phone layout (landscape phones scroll the neck) | Rule only, no board |
| 27 | Metronome step 5 only | Keyboard Shift+↑/↓ = ±1 BPM | Engineering |

## 19. Open risks

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| iOS Safari keeps voice processing and low-pass on despite constraints ([WebKit 179411](https://bugs.webkit.org/show_bug.cgi?id=179411), [192932](https://bugs.webkit.org/show_bug.cgi?id=192932)) | chord/onset accuracy degraded on iPhone | high | "best effort" label, headphone/interface hint, pitch-class fallback, real-device fixtures |
| iOS 26/27 playback degradation and crackle while the mic is open ([WebKit 311451](https://bugs.webkit.org/show_bug.cgi?id=311451)) | poor metronome audio on iPhone | high | visual metronome primary on mobile |
| Laptop mic loses E2/A2 fundamentals | low strings misjudged | high | input check → harmonic mode; recommend an interface |
| Per-string verification physically limited (§6.3) | users expect "every string" verdicts | certain | shadowed state + string-by-string mode + honest copy |
| No published thresholds for any detector on beginner electric guitar | false "muted"/"late" verdicts | high | fixture matrix + acceptance gates before launch (§16) |
| Bluetooth output latency 120–300 ms | timing verdicts wrong | medium | detection banner, forced calibration, visual-only option |
| Click bleed through speakers | false "late" onsets | medium | notch + threshold raise + headphones recommendation |
| Safari 7-day storage wipe ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)) | lost streaks/bests | medium | Home Screen nudge, `persist()`, export/import |
| Vite #6979 worklet bundling ([issue](https://github.com/vitejs/vite/issues/6979)) | broken production audio | medium | `?worker&url` + production E2E smoke test |
| Firefox `permissions.query` misreports blocks | wrong permission UI | low | always fall back to catching `NotAllowedError` |
| Fake-mic flags change in Chromium CI | E2E flakiness | low | pin the Playwright version; keep offline-render tests as the primary DSP gate |
| No trademark clearance for "oscillo"; oscillo.app is an unrelated mic-based watch-timing app | rename later, store-search confusion | unknown | professional search before any commercial use (§21) |

## 20. Phased implementation plan

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Foundations (≈1 week) | Repo `oscillo-studio`; Vite + TS + Preact/Svelte; tokens.css; self-hosted fonts; hash router; desktop/mobile shell (nav, tab bar, EN/TR); i18n with key-parity test; storage v1 with migrations; CI + Pages deploy; meta CSP | Shell deployed on Pages; EN/TR switch persists; axe clean; contrast test green |
| 1. Audio platform (≈1 week) | Mic onboarding + denied screens; `openMic` with settings verification; AudioContext lifecycle; capture worklet + MessageChannel → Worker; level/clip meter; device/channel selection; diagnostics panel; Wake Lock; visibility handling | Production-build worklet loads in Chromium and WebKit; fake-mic E2E sees level events; no cross-origin requests |
| 2. Tuner (≈1–2 weeks) | MPM pipeline (§5); headstock SVG with peg states and roll arrow; ruler, trail, chips, instructions; auto/locked string; done tracking; live region | Unit: ≤ 1 cent, 0 octave errors; recorded fixtures pass on DI and laptop mic; manual test on 3 devices |
| 3. Chords (≈2–3 weeks) | Static neck + legend; slow path, NNLS, shadow table; live rows with all states; message priority; match score; input check; string-by-string mode; pitch-class fallback | Acceptance gates in §16.2 met on the fixture matrix; new states approved by the user |
| 4. One-minute changes (≈1 week) | Two-template scoring; counting rule; 60 s audio-clock timer; NOW/NEXT swap; bests, sessions, streak, history chart; metronome (pacing) | Fixture strum sequences count exactly; persistence survives reload |
| 5. Metronome, calibration, progression (≈2 weeks) | Lookahead scheduler; visual sync; strum-along + loopback calibration; Bluetooth detection; timing windows; bar judging; session tiles and tips; click-bleed mitigation | Timing error ≤ 10 ms median after calibration on DI; progression fixtures classified correctly |
| 6. PWA, a11y, polish (≈1 week) | `vite-plugin-pwa` prompt flow; offline test; keyboard map + "?" dialog; reduced motion; focus styles; export/import; Settings screen | Offline E2E green; Lighthouse ≥ 95; VoiceOver/NVDA spot checks |
| 7. Device validation and launch (≈1 week) | iPhone Safari, Android Chrome, macOS Safari/Chrome, Windows Chrome/Firefox; threshold tuning; copy review (EN/TR); custom domain oscillo.studio; trademark search started | No P1 bugs; thresholds frozen in config; privacy statement live |

The durations are rough single-developer estimates [E]. Phase 3 carries the most uncertainty, because its thresholds depend on recordings that don't exist yet. Start recording fixtures in Phase 1.

## 21. Name: oscillo

The product name is **oscillo**, written in lowercase in the wordmark. The user confirmed it on 2026-12-07, after a third naming round that found cleaner candidates (e.g. undello) and flagged the oscillo.app overlap. It comes from the Latin *oscillare*, "to swing", the root of "oscillate" and "oscillation". It names the thing the app actually measures: a vibrating string, whose oscillation becomes the pitch, the chord and the strum. It replaces "fretlab", which was dropped over a conflict, and supersedes the earlier pegline / tonepeg / riffhane shortlist.

**Conflict check, as reported by the user on 2026-12-07.** These are surface checks only.

| Check | Status |
|---|---|
| oscillo.studio | looked unregistered; register it before launch |
| oscillo.app | taken: "Oscillo: Watch Accuracy Meter", an iPhone app that also listens through the mic (different category, same name; may share store searches) |
| oscillo.com | taken: a homeopathy brand |
| GitHub username "oscillo" | taken → repository **`oscillo-studio`**; Pages URL `https://<user>.github.io/oscillo-studio/` until oscillo.studio is live |

**Implementation consequences.**
- `APP_NAME = 'oscillo'` and the `app.name` key: the same string in EN and TR, never translated or uppercased.
- Manifest `name`/`short_name` `oscillo`.
- Internal identifiers (`STORAGE_KEY = 'oscillo:v'`, Workbox `cacheId: 'oscillo'`) are permanent. Changing them later would orphan users' saved progress and caches.

**Caveat: no trademark database was searched.** That means none of USPTO, EUIPO, WIPO Global Brand Database or TÜRKPATENT. The domain and GitHub checks above say nothing about trademark rights. Before any commercial use, domain purchase or app-store submission, get a professional clearance search in Nice classes 9, 41 and 42. Those classes were recommended in the earlier naming research for software, education and SaaS. The existing oscillo.app timegrapher and the oscillo.com brand should be looked at specifically.

## Conclusion

The most important finding is not about code. It is that the approved Chords screen promises something one microphone cannot deliver. A per-string verdict for every string of an open chord is physically out of reach in a single strum: for E, Em and G, half the strings are acoustically indistinguishable from the harmonics of the strings below them. That turns into a product decision rather than a bug. oscillo becomes more trustworthy than tools that guess, if it says "Can’t check in a strum" and offers a ten-second string-by-string check. The same honesty applies to timing: no browser can report how late the user hears the click, so a 20-second strum-along calibration is part of the product, not a settings-page extra.

The second lesson is that almost every threshold in this spec is a starting value with no published benchmark for beginner electric guitar behind it. That covers the clarity gates, the 12 dB "ringing" rule, the 0.8 change score and the ±90 ms window. The critical path is therefore not the framework, the worklet or the PWA, which are well-trodden. It is a labelled fixture library recorded on the devices real beginners use: a laptop mic next to a small amp, an iPhone, a cheap USB interface. Start recording it in the first week, and let those recordings, not this document, freeze the numbers.
