# fretlab — Approved UI Design Inventory (screen by screen) + chord/headstock verification

Source files (all read in full). Design files are cited below by short name:
- [canvas.json] = /private/tmp/claude-501/s/746870956258/scratchpad/canvas/project/canvas.json (canvas title "Gitar Pratik — Tuner & Akor UX Tasarımı"; 9 boards in order: Main, Tuner, Chords, Practice, Progression, MobileTuner, MobileChords, MobilePractice, MobileProgression)
- [Main], [Tuner], [Chords], [Practice], [Progression], [MTuner], [MChords], [MPractice], [MProgression] = the matching `*.dc.html` files in the same folder
- [memory] = /Users/kaanozdogan/.claude/projects/-Users-kaanozdogan-repo-electric-guitar-practice/memory/design-direction.md (user decisions, 2026-12-07; canvas link https://claude.ai/artifact/6f28YMRM1dssNR3vSv2bvD)
- `Mobile.dc.html` is also in the folder but is **not listed in canvas.json** (an older single mobile mock with a back-arrow header, "One-minute changes" title). Treat it as superseded and do not build from it.

Artboard sizes: desktop 1280×800, mobile 390×844, Main 1440×1600 [canvas.json]. All interactive boards are `is_interactive: true`.

---

## 1. Global design principles, design tokens and component inventory

### Takeaway
Dark-only, matte charcoal UI. Text is warm off-white. There is one soft green (#9AD1AC) for "right" and one amber (#E39A4F) for "not yet". Geist is used for text and Geist Mono for numbers. Every status pairs a colour with a word or icon. Fingers are shown by colour (blue, yellow, pink, purple), never by number.

### Cited Findings

**Principles (exact copy from [Main])**
- Header label: "FRETLAB — DESIGN DIRECTION v2". H1: "Show the guitar, not a dashboard." Intro: "Every screen mirrors the instrument in your hands: the headstock when you tune, the neck when you play a chord. Dark only, matte charcoal surfaces, warm off-white type, one soft green for "right" and one amber for "not yet". No glow, no neon, no light theme." — [Main]
- Facts table: Users = "Beginner electric guitarists"; Languages = "English (default) · Türkçe"; Hosting = "GitHub Pages, static, HTTPS" — [Main]
- Visual language: "Geist for type, Geist Mono for numbers. Status always pairs colour with a word or icon (✓, ↑, ↓, ×). Dark only by design: easy on the eyes in a dim room next to the amp." — [Main]
- "Hands on the guitar": "Space = listen / pause, ← → = previous / next chord"; "Note names readable from 1.5 m"; "Smoothed readings; the display freezes in silence"; "Screen stays awake while practising (Wake Lock)" — [Main]
- "Under the hood": "Web Audio + getUserMedia, echo cancel and noise suppression off"; "Single notes: YIN pitch detection, ±1 cent"; "Chords: 12-note chroma from FFT vs. expected notes"; "i18n: one en.json / tr.json, choice saved locally" — [Main]
- User flow, 5 steps: 01 Open ("Language follows the browser; EN/TR switch is always in the top bar."), 02 Allow microphone ("Explain why first; if denied, show how to re-enable it in the browser."), 03 Tune ("Pegs turn green one by one; "Continue to chords" appears at 6/6."), 04 Play a chord ("See it on the neck, strum once, get a verdict per string."), 05 Practise changes ("60-second drills, personal bests, a daily streak saved in the browser.") — [Main]
- Open questions still on the board: laptop vs phone ("These screens assume laptop first, phone-ready."), amp speaker vs USB interface, 6-in-line vs 3+3 headstock — [Main]
- User decisions: English default with Turkish selectable; no neon or glow; dark mode only (light version was shown and rejected 2026-12-07); pegs on the LEFT; horizontal neck with thinnest string on top and **no orientation toggle**; fingering by colour, with a left-hand legend drawn palm towards the viewer and the thumb on the left; static left neck plus live right panel; mobile in scope with a bottom tab bar; two Practise drills; a "roll the key" arrow plus "Wrong way? Flip arrow"; "Fret 1…" / "1. perde…" headers; string labels as plain "6 · E" — [memory]

**Colour tokens (hex → role)**
| Hex | Role (where used) |
|---|---|
| #121212 | App background; text on light buttons; 2px outline around finger dots; peg label text |
| #1C1C1E | Panel/card surface (desktop sections, nav segmented track, language track, mobile cards); open-string ○ fill |
| #232326 | Raised surface: tuner string chip (idle), hand-legend strip, NOW card bg, current bar bg |
| #26262A | Secondary surface: tuner instruction bar, idle message box, stat tiles, metronome bar, idle chord button bg, mobile tab-bar top border |
| #2E2E33 | Selected nav item / segmented item / EN-TR active; selected tuner chip; selected pair/prog row; meter track; progress track; NEXT card border; future beat dot |
| #3A3A40 | Hairlines/borders (round icon buttons, flip pill); old history bars; past/future beat dots; trail baseline (dashed 4 6) |
| #EDEBE6 | Primary text; primary button bg; selected chord chip bg; NOW card border; selected tuner chip border; active beat; today's history bar; live string ringing colour |
| #C4C1BA | Secondary text (body copy, mic label, instruction line) |
| #A09E98 | Muted labels, captions, mono meta, link colour; hand outline stroke |
| #4A4844 | Sub-caption on the light (selected) drill button |
| #9AD1AC | Green "in tune / ringing / clean / listening" (status text, marker, centre line, mic dot, meters, tuned peg fill) |
| #1F3327 | Green tint bg (in-tune pill, ±5¢ zone in cents ruler, clean message box) |
| #3F6B4F | Border of a tuned (done) string chip |
| #E39A4F | Amber "not yet / sharp / flat / muted / late" (status, peg arrow, weak-string ring and meter) |
| #3A2717 | Amber tint bg (out-of-tune pill, muted message box) |
| #6E6B66 | Idle mic dot ("Mic idle"); dashed "not yet heard" ring; chrome strokes |
| #8A867E | Fret wires (2–3px); live string not ringing; completed beat dot in current bar |
| #8A8883 / #4A4A50 | Cents ruler major / minor ticks |
| #2B221C | Fretboard (rosewood) background for all neck rows |
| #E6DECB | Nut (border-right 6px big neck, 5px mini/mobile neck, 4px live neck) |
| #B8B2A6 / #4E4740 | Static neck: played string / not-played string |
| #3A332D | Live neck: not-played string |
| **#7DB3E8** | Index finger (blue) |
| **#E3C25B** | Middle finger (yellow) |
| **#D98BB5** | Ring finger (pink) |
| **#8F74D6** | Pinky (purple) |
— [Tuner], [Chords], [Practice], [Progression], mobile files

Headstock SVG palette [Tuner]/[MTuner]:
- Maple linear gradient: #B9844C (0) → #D9AA70 (0.18) → #E2B67E (0.6) → #BE8A52 (1). Outline #7A5530 at 1.2px with miter joins. Edge highlight #F3D4A6 at 1.2px, opacity 0.6.
- Fingerboard gradient: #2A1C14 / #3D2A1E / #2A1C14.
- Nut #F1EADA with a #9C8B6A stroke.
- First fret #D6D3CC (5px), with a #6F6B64 shadow line (1.5px).
- Chrome gradient: #FAFAF8 / #C9C7C2 / #9C9993 / #D8D6D1.
- Washer radial gradient: #F4F3F0 → #8E8B85. Stroke colours #6E6B66 / #7E7B75 / #5B5853. Post slot #3A3835.
- Strings: wound strings #5A554D, plain strings #6E6B66, active string #FFFFFF. Each string gets a highlight polyline (white, opacity 0.7, width 0.35×w, offset −0.4px).
- Drop shadow `feDropShadow dy=10 stdDeviation=12 opacity 0.5`. It applies **only** to the headstock and fingerboard group; strings and pegs have no shadow.
- Widths: string w = 3.8/3.4/3/2.6/2/1.7 (6→1). The active string is w+1.

Hand SVG (viewBox 0 0 100 150) [Chords]:
- Skin gradient #4A4A52 → #303036 with a #A09E98 1.5px outline. Creases #24242A.
- Fingertip dots: index (42,30) r5.5 #7DB3E8, middle (57.75,21) r6 #E3C25B, ring (73.25,28) r5.8 #D98BB5, pinky (87.5,49) r5.2 #8F74D6.
- Thumb on the left.

**Typography** (Google Fonts: Geist 400/500/600/700, Geist Mono 400/500; fallback `system-ui, sans-serif`) — all files
- Wordmark "fretlab": 700, 19px desktop / 18px mobile, letter-spacing −0.03em
- Tuner note: 150px desktop / 104px mobile, 600, lh 0.9, −0.06em. Cents: Geist Mono 40px / 30px, 500
- Chord name: 56px desktop / 44px mobile, 600, −0.04em. Match score 64px 600. Practise count 88px desktop / 54px mobile, −0.05em. Timer Geist Mono 34px / 26px
- NOW chord name: 44px (Practise desktop), 36px (Progression desktop and both mobile). NEXT name: 28px (Progression desktop), 24px (mobile). Bar chord name: 30px / 20px. Progression title 30px
- Body 13–16px. Captions 12–13px #A09E98. Mono meta 11–14px. NOW/NEXT tags 12px 600, letter-spacing 0.06em
- Main board: H1 72px, H2 28/22px, H3 24px

**Radii**: 24 (desktop panels), 22 (mobile tuner card), 20 (mobile cards, Main cards), 18 (practise NOW/NEXT cards), 16 (bars, hand strip, message box, mobile NEXT/live), 14 (CTA, tuner chips, instruction bar), 12 (nav track, drill rows, stat tiles, metronome bar, mobile bars, mobile CTA), 10 (chord grid buttons, language track, pair rows), 9 (nav items), 8 (metronome ± desktop, live-neck end caps), 7 (EN/TR buttons), 99 (pills, dots, meters). Neck end caps: first and last row only (12px on the big neck, 8px on mini/live necks).

**Spacing**: desktop nav height 64, horizontal padding 28; page body padding 0 28 28; column gap 16; side columns 196px (left) and 300px (right); tuner headstock column 440px. Mobile header 56 with padding 16; content gap 10–12; bottom tab bar 76 (padding 8/16/18, border-top 1px #26262A).

**Touch targets (as drawn)**
- Meets or nearly meets 44px: chord grid buttons 44h; prev/next 44×44; pair rows 44h; progression rows 48h; tuner chips 64h desktop / 56h mobile; primary CTA 56h desktop, 52h mobile Practise, 44h mobile Chords; mobile metronome ± 44×44.
- **Under 44px**: desktop metronome ± 36×36; "Flip arrow" pill 32h; EN/TR buttons about 28h (6px/5px padding); mobile chord and pair chips 40h.

**Component inventory**
1. Top nav (desktop): wordmark plus a segmented control (Tune/Chords/Practise; track #1C1C1E with r12 and padding 4; active item #2E2E33, 600 weight, r9, padding 8×16). Right side: mic status (8px dot plus label) and the EN/TR segmented control (track r10 p3, buttons r7, 13px 600, `aria-pressed`, `role=group aria-label="Language"`).
2. Mobile header (56px): wordmark, mic status, EN/TR (12px). Mobile bottom tab bar (`nav aria-label="Main"`): 3 equal tabs with 22px stroke icons (tuning-fork/peg, grid, stopwatch) and 12px labels. The active tab is #EDEBE6 600; inactive tabs use the link colour #A09E98.
3. Mobile drill segmented control (`role=tablist`): 2 columns, track #1C1C1E r12 p3, active #2E2E33, inactive text #A09E98, 13px 600.
4. Chips: chord grid buttons (desktop 3-col grid, 44h r10 16px 600; selected = #EDEBE6 bg with #121212 text); mobile horizontally scrolling pill chips (40h r99, min-w 48); pair/progression chips (mobile, 40h, 1px #2E2E33 border).
5. Tuner string chips (6, toggle buttons with `aria-pressed`).
6. Fretboard row (static "how to play"): string label, rosewood strip, string line with thickness, nut cell (○ open = 26px ring, 2px #EDEBE6, #1C1C1E fill; × mute = text × in #A09E98), fret cells 1–4, finger dot (34px desktop / 26px mobile / 22px mini / 20px mobile-mini) with a 2px #121212 border and `role=img aria-label=<finger name>`.
7. Live row: label "6 E", mini neck (nut cell 22px plus 4 frets), state dot (16/14/11/10px) and a level meter (32×6 desktop, 28×5 mobile).
8. Meters: per-string level meter, 60 s progress bar (8px desktop / 6px mobile, #EDEBE6 on #2E2E33), beat dots (8px / 6px pills).
9. Cards: NOW card (#232326 bg, 2px #EDEBE6 border, green tag) and NEXT card (transparent, 2px #2E2E33, opacity 0.7 / 0.75; mobile shows a compact row with finger-colour dots); bar cards; stat tiles (#26262A r12).
10. Buttons: primary light CTA (#EDEBE6 / #121212, with an icon: play triangle, pause bars, stop square, mic); round icon buttons (44, 1px #3A3A40); pill "Flip arrow"; metronome stepper.
11. Message box (title plus body, colour by state). Status pill (icon plus word).
12. Headstock SVG and hand SVG (see palettes above).
— all files

### Inferences
- Implement the colours as CSS custom properties (e.g. `--bg`, `--surface-1/2/3`, `--line`, `--text`, `--text-2`, `--text-3`, `--ok`, `--ok-bg`, `--warn`, `--warn-bg`, `--finger-1..4`, `--wood`, `--nut`).
- Fix the under-44px targets (EN/TR, Flip arrow, desktop metronome ±, 40px mobile chips) during build if WCAG 2.5.5-level targets are wanted. As drawn, they are design values, not requirements.

### Gaps
- No focus-ring, hover (apart from link #A09E98→#EDEBE6) or disabled styles are designed.
- No microphone-permission screens (explain or denied) are drawn, though the flow requires them [Main].
- No empty or first-run state is drawn for history, streak or personal bests.

---

## 2. Desktop screens (1280×800)

### Takeaway
There are four desktop screens, each with a shared top nav. The Tuner has two columns (headstock and readout). Chords, Practise and Progression have three columns: left selector 196px, centre "how to play", right live panel 300px.

### Cited Findings

#### 2.1 Tuner — "02 · Tuner — headstock view" [Tuner]
- **Layout**: nav, then a left `section` (440px wide, r24, #1C1C1E, overflow hidden) holding the headstock SVG (440×708), then a right `section` (flex 1, padding 28×36, gap 14).
- **Left panel elements**: caption "Your headstock" (13px #A09E98) with "6-in-line" (15px 600) at top-left. The "Wrong way? Flip arrow" pill sits at top-right (icon of two opposed vertical arrows, 1px #3A3A40 border, 12px 500 #C4C1BA, min-h 32).
- **Headstock geometry**: SVG path `M204 560 L204 540 L152 478 L144 96 L176 34 L316 500 L316 560 Z`, a sharp triangular 6-in-line shape with the tip at the top-left and no truss-rod hole. Fingerboard rect x204–316 (112 wide). Nut rect x200 y554 120×11. First fret at y652.
- **Pegs**: 6 pegs at y = 443 − i·62 (i = 0 for 6/E at the bottom, up to i = 5 for 1/e at the top), so the low E peg is nearest the nut.
  - Each peg: a post at px = 190 − i·1.6, drawn as washer r15, ring r10 and post r7 with a slot. A chrome shaft runs to x124, then a key ("button") shape spans x76–124.
  - Each key is labelled with the string letter (E A D G B e) in Geist 15 700 #121212 at x101.
  - Strings run straight up from y708 to the nut (x = 214.5, 232.7, 250.9, 269.1, 287.3, 305.5), then angle to their post.
- **Peg states**:
  - Selected and out of tune: key fill #EDEBE6, 3px stroke in the status colour (amber), amber "roll" arrow shown.
  - Selected and in tune: key fill #9AD1AC, 3px green stroke, no arrow.
  - Done (tuned earlier): key fill #9AD1AC.
  - Idle: chrome gradient.
  - The active string is drawn white and 1px thicker.
- **Roll-the-key arrow** (amber #E39A4F, 3.5px stroke plus a filled head): an elliptical arc beside the key at x82, ±24 around peg y, pointing up or down. `up = (cents < 0) XOR flip`. The flip toggle inverts the arrow and the instruction line.
- **Right panel, top row**:
  - Left side: mono caption "String {num} · {NOTE}{octave}" (e.g. "String 4 · D3"), then the big note (150px).
  - Right side: cents label (Geist Mono 40px in the status colour, e.g. "+14¢"), then "{hz} Hz → {target} Hz" (mono 14), then the status pill (`{icon} {word}`; green bg #1F3327 or amber bg #3A2717).
- **Cents ruler** (SVG viewBox 740×96, height 96, stretched):
  - Green zone rect x333–407 (about ±5¢), 21 ticks at x = 20 + i·35 (each tick 5¢, majors every 5th tick at −50/−25/0/+25/+50), green centre line at x370.
  - Marker circle r14 at x = 370 + cents·7, in the status colour.
  - Edge labels "♭ {prev semitone}" at left and "{next semitone} ♯" at right (mono 13).
- **Pitch trail**: caption "Pitch trail · last 4 seconds", then an SVG 740×84 with a dashed centre baseline and a 2.5px #EDEBE6 polyline (41 points; y = 42 − cents·0.8).
- **Instruction bar** (#26262A, r14, pinned to the bottom with `margin-top:auto`): a refresh-arrow icon in the status colour, then "**{pegVerb}.** {pegLine}".
  - Flat: "Tighten peg 4 (D). Roll the key so its front edge moves up to raise the pitch."
  - Sharp: "Loosen peg 4 (D). Roll the key so its front edge moves down to lower the pitch, then come back up to it."
  - In tune: "Peg is spot on. Pick the next string."
- **String chips row**: 6 chips (flex 1, min-h 64, r14, 2px border; label 20px 600, sub 12px). After them comes the "Continue to chords →" light button (flex 1.6, r14, 15px 600, links to Chords).
  - Chip states: selected = bg #2E2E33, border #EDEBE6, sub "listening…". Done = bg #232326, border #3F6B4F, sub "✓ tuned" in green. Idle = bg #232326, transparent border, sub "String N".
- **States (driven by `cents` prop −50..+50, default 14)**: in tune if |c| ≤ 5. Sharp (c > 5) shows "↓ Sharp" and "Loosen peg". Flat (c < −5) shows "↑ Flat" and "Tighten peg". Status colour is green or amber.
- **Demo state**: selected = D (index 2), tuned = [E, A], flip = false, lang = en.
- **Nav mic indicator**: static green dot "Listening".
- **Interactions**: click a chip to select that string; Flip arrow; EN/TR.
- **Reference frequencies**: E2 82.41, A2 110.00, D3 146.83, G3 196.00, B3 246.94, E4 329.63 Hz. Displayed Hz = target·2^(c/1200), 2 decimals.
- **"Continue to chords"**: the design always shows it. The flow text says it "appears at 6/6" [Main].

#### 2.2 Chords — "03 · Chords — labelled neck" [Chords]
- **Left aside (196px, padding 22×18)**:
  - "Open chords" grid (3 columns): C D E G A Am Em Dm.
  - "Power chords" grid: E5 A5.
  - Footer note (13px #A09E98): "Barre chords (F, Bm…) unlock once you hit 80% on open chords."
- **Centre main (flex, padding 24×28, gap 18)**:
  - Header row: prev round button, chord name (56px), full name (16px 500, e.g. "Em" / "E minor") and note list (mono 13, e.g. "E · B · G"), next round button.
  - Column header (mono 12 #A09E98): "String" (148px column), "nut", then "Fret 1".."Fret 4" (TR: "1. perde".."4. perde", nut = "eşik").
  - 6 rows (58px each), top to bottom 1 · e, 2 · B, 3 · G, 4 · D, 5 · A, 6 · E. Each label is "{num} ·" (mono 15 500 #A09E98) plus the string name (18px 600). Under it is a hint (12px): "thinnest · ♪ E" on string 1, "thickest · ♪ E" on string 6, "♪ {note}" on the others, or "–" if the string isn't played.
  - String line thickness: 1.6 / 2 / 2.8 / 3.4 / 4 / 5 px (1→6). Played strings #B8B2A6; × strings #4E4740.
  - Nut cell 44px with a 6px #E6DECB border; fret cells have 3px #8A867E wires. Open = ○ (26px ring); not played = ×; fretted = 34px finger-coloured dot.
- **Hand legend strip** (#232326, r16):
  - Hand SVG at 92×138, palm towards the viewer, thumb on the left, fingertip dots in finger colours.
  - Legend chips Index / Middle / Ring / Pinky.
  - Line: "Your fretting hand, palm towards you. Each dot on the neck is the matching fingertip. **○** play open · **×** don’t play".
  - Orientation note: "Thinnest string on top, thickest at the bottom, as the guitar faces you."
- **The centre neck is static and shows no live feedback** [Chords], [memory].
- **Right aside (300px) — live panel**:
  - "Match" caption, score (64px, "—" or "NN%") and a word: "Not played yet" (#A09E98) before a score exists, "Clean" (green) at ≥ 90, "Almost" (amber) below 90.
  - "Live · what I hear" with a status chip (pulsing dot, "Listening" green / "Not listening" grey). Pulse opacity alternates 1 / 0.35.
  - 6 live rows (28px), labels "1 e"…"6 E", each with a mini neck (nut cell 22px plus frets 1–4) and a 16px state dot at the expected position:
    - **Ringing**: filled and bordered #9AD1AC, opacity 0.45 + 0.55·level.
    - **Muted / weak**: solid #E39A4F ring, no fill, amber meter.
    - **Not yet heard**: dashed #6E6B66 ring.
    - × strings: line #3A332D, no dot.
  - Per-string meter: width = level %, green (amber for the weak string).
  - Message box states:
    - Not listening: "Ready when you are" / "Press Start listening, then strum the chord." (#26262A)
    - Listening, nothing fresh: "Strum again" / "I’m listening. Every string lights up as it rings."
    - Weak string heard: "String {n} ({name}) sounds muted" / "Press closer to the fret wire and arch your finger so it doesn’t touch the string below." (amber on #3A2717)
    - All clean: "Every string rings" / "Move on to the next chord." (green on #1F3327)
  - Primary button (56h): "Stop listening" with a square icon / "Start listening" with a mic icon.
  - Shortcut hint (mono 12): "Space start/stop · ← → change chord".
- **Interactions**: select a chord (grid, prev/next; the list wraps), toggle listening, EN/TR. Default demo: chord index 5 = Am, listening = true.
- No piano keyboard on this screen (the approved decision).

#### 2.3 Practise — One-minute changes — "04 · Practise — one-minute changes" [Practice]
- **Left aside**:
  - "Drills" list:
    - Selected (light bg): "One-minute changes" / "Two chords, back and forth".
    - Link: "Progression" / "Chords in time with a metronome".
    - Disabled: "Strumming" / "Coming later".
  - "Chord pairs · best" list of 5 rows, each "X ↔ Y" with the best score in mono: A ↔ D 31, E ↔ Am 24, G ↔ Em 19, Am ↔ C 16, C ↔ G 12. Selecting a pair resets the drill to count 0, 0:60.
- **Main**:
  - Caption "One-minute changes · A ↔ D".
  - Count (88px), then "clean changes".
  - Right side: clock (mono 34, "0:SS") and "Best {n} · {diff} to beat it" or "Best {n} · ahead of pace".
  - 8px progress bar ((60 − secs)/60).
  - Two cards in 2 columns:
    - NOW: tag "NOW" in green, 44px name, full name, mini neck 6×30px rows with a 26px nut cell and 22px finger dots, ○ / × marks at 18px.
    - NEXT: opacity 0.7, grey tag.
  - Footer tip with a green check: "Each clean chord the mic hears counts as a change. Hands on the guitar, no clicking."
- **Right aside**:
  - "Live · {NOW chord}" live rows (26px, 14px dots, green meters only).
  - "Last 7 sessions" bar chart (7 bars, height 8 + 56·v/max; today #EDEBE6, others #3A3A40) with captions "7 sessions ago" … "Today".
  - Tiles: "Streak" "4 days" and "Best" {best}.
  - Metronome bar: "Metronome", − / "{bpm} BPM" / +, range 40–160, step 5, default 70.
  - CTA states: "Start 60 seconds" (play icon), "Pause" (pause icon), "Resume", "Go again" (after 0:00).
- **Nav mic indicator**: "Listening" (green) when running, "Mic idle" (#6E6B66) otherwise.
- **Demo state**: count 23, 0:22 left, pair A ↔ D, NOW = D, NEXT = A.

#### 2.4 Practise — Progression — "04b · Practise — progression" [Progression]
- **Left aside**:
  - Drills list (Progression selected).
  - "Progressions" list of 4 rows (min-h 48), label plus style:
    - "G – C – D – Em" / "Pop · the four-chord song"
    - "C – Am – Dm – G" / "Ballad"
    - "E5 – A5 – E5 – A5" / "Rock · power chords"
    - "A – D – E – A" / "Folk · three chords"
- **Main**:
  - Caption "Progression · {style}", title "G  –  C  –  D  –  Em" (30px).
  - Meta: "Beats per chord **4**", "Loop **{n}**".
  - 4-bar timeline (4 columns):
    - Each bar card shows the chord name (30px) and a state label: "playing" (current), "next", "✓ clean" (green, past), "! late" (amber, past).
    - Each bar has 4 beat dots (8px). Current bar: done beats #8A867E, current beat #EDEBE6, upcoming #3A3A40. Past bars #3A3A40; future bars #2E2E33.
    - The current bar has a 2px #EDEBE6 border and #232326 bg.
  - NOW card (3fr) and NEXT card (2fr, opacity 0.75), mini necks as in Practise.
- **Right aside**:
  - Live rows.
  - "This session" tiles: "Clean bars" "{clean} / {total}" and "Timing" "On the beat" (green) or "A little late" (amber).
  - Tip line:
    - On the beat: "Change on beat 1. Start moving your fingers on beat 4 of the bar before."
    - Late: "You reached D a little late. Lift your fingers on beat 4 and land on 1."
  - Metronome and CTA ("Start" / "Pause" / "Resume").
- **Timing model in the mock**: 6 ticks per beat, tick interval = 60000/bpm/6 ms, 4 beats per bar, 4 bars per loop (loop++ every 96 ticks). Demo: tick 31, loop 3, prog 0.

### Inferences
- Every desktop screen shares one nav component. Only the Practise screens bind the mic indicator to state; Tuner and Chords show a static "Listening".
- The live panel on Chords and Practise checks only **expected** positions. This matches the decision note that the mic can't truly tell string or fret [memory].

### Gaps
- No keyboard shortcuts are shown on the Tuner, Practise or Progression screens. Only Chords shows "Space start/stop · ← → change chord"; [Main] defines Space and ← → globally.
- No count-in, end-of-drill summary or new-personal-best moment is designed.
- No design for the 3+3 headstock option mentioned in [Main] (only 6-in-line is drawn).

---

## 3. Mobile screens (390×844)

### Takeaway
The mobile screens reuse the desktop dictionaries and logic in a single column. They have a 56px header with EN/TR, a 76px bottom tab bar (Tune / Chords / Practise) and a 2-segment control for the two drills. Some desktop elements are dropped.

### Cited Findings
- **MobileTuner** [MTuner]:
  - Card (r22, 420px tall) with the headstock SVG cropped (210×420, viewBox 30 30 300 600) on the left. On the right: mono "String 4 · D3", note 104px, cents mono 30px, "{hz} Hz<br>→ {target} Hz", status pill, and the "Wrong way? Flip arrow" pill.
  - Below the card: cents ruler (62px tall, ellipse marker rx18 ry24, 3px centre line, 26-unit edge labels), the instruction bar (14px), and a 6-column chip grid (min-h 56, label 18px, sub 11px showing "✓", "…" or the string number).
  - **Not present on mobile**: the pitch trail (computed but not rendered), the "Continue to chords" button, and the "Your headstock · 6-in-line" caption.
- **MobileChords** [MChords]:
  - Header row: chord name 44px, full name and notes, prev/next 44px round buttons.
  - A horizontally scrolling chip row with all 10 chords (open and power together, no section labels; 40h pills).
  - Neck card: row height 32, label column 40px showing "6 E"-style labels with a mono number, nut cell 30px with a 5px nut, 2px fret wires, 26px dots, header "nut / Fret 1..4". There are **no per-string "thickest/♪" hints**.
  - Hand SVG 44×66 with a 2×2 legend and "○ play open · × don’t play". **No orientation note**.
  - Live card: "Live · what I hear" and status, 15px live rows with 11px dots and 28×5 meters. Below them: message **title only** (no body), score 28px plus word, and the CTA "Start/Stop listening" (44h).
  - No barre-unlock note, no shortcut hint.
- **MobilePractice** [MPractice]:
  - Segmented "One-minute changes | Progression".
  - Scrolling pair chips ("A ↔ D 31" …).
  - Counter card: count 54px, clock 26px, "Best 31 · 8 to beat it", 6px progress.
  - NOW card (36px name, 24px rows, 20px dots).
  - Compact NEXT row: tag, 24px name, full name, plus coloured dots for the fingers the next chord uses.
  - Live card (11px rows).
  - Metronome stepper (44×44 ±, "70" over "BPM") next to the CTA (52h).
  - **Not present**: history chart, streak, best tile, tip line, drill descriptions.
  - Dictionary difference: d2s = "G – C – D – Em with a metronome" / "Metronomla G – C – D – Em" (unused on screen).
- **MobileProgression** [MProgression]:
  - Segmented control (Progression active).
  - Scrolling progression chips (label only, no style).
  - Meta line: "{style}" and "Loop **3** · Clean bars **x/y**".
  - 4 bar cards (20px name, 10px state, 6px beats).
  - NOW card, compact NEXT row with finger dots, live card.
  - One-line timing: "**On the beat** · {tip}" (ellipsis-truncated).
  - Metronome and CTA.
- **Tab bar**:
  - Icons: Tune = peg/fork path `M9 3v7a3 3 0 0 0 6 0V3M12 13v8`; Chords = grid rect with lines; Practise = stopwatch.
  - Active tab #EDEBE6 600. Practise stays active on both drills.
— files as cited

### Inferences
- Mobile is a content subset, not a new design. One responsive codebase with a breakpoint can serve both, if the dropped elements are hidden rather than redesigned.

### Gaps
- No mobile landscape layout and no tablet breakpoint are defined.
- Whether the pitch trail and "Continue to chords" are deliberately omitted on mobile or lost to space limits is not stated. Confirm with the user.

---

## 4. Copy dictionaries (exact EN / TR strings)

### Takeaway
Every screen carries an inline `L = { en, tr }` dictionary. These become `en.json` / `tr.json` [Main]. The strings below are copied exactly, including typographic apostrophes (’) and "…".

### Cited Findings
**Shared nav** — tune: "Tune" / "Akort"; chords: "Chords" / "Akorlar"; practise: "Practise" / "Antrenman"; listening: "Listening" / "Dinliyor"; micOff: "Mic idle" / "Mikrofon beklemede".

**Tuner** [Tuner]/[MTuner]
| key | EN | TR |
|---|---|---|
| headstock | Your headstock | Gitarının başı |
| headstockAria | Headstock with six tuning pegs on the left | Burguları solda olan gitar başı |
| string | String | Tel |
| trail | Pitch trail · last 4 seconds | Perde izi · son 4 saniye |
| next | Continue to chords | Akorlara geç |
| tuned | tuned | akortlu |
| listen | listening | dinleniyor |
| inTune / sharp / flat | In tune / Sharp / Flat | Akortlu / Tiz / Pes |
| tighten / loosen | Tighten peg / Loosen peg | Burguyu sık / Burguyu gevşet |
| done | Peg is spot on | Burgu tam yerinde |
| rollUp | Roll the key so its front edge moves up | Anahtarı ön yüzü yukarı gidecek şekilde çevir |
| rollDown | Roll the key so its front edge moves down | Anahtarı ön yüzü aşağı gidecek şekilde çevir |
| toRaise | " to raise the pitch." | ", ses yükselir." |
| toLower | " to lower the pitch, then come back up to it." | ", ses düşer; sonra aşağıdan gelerek ayarla." |
| flip | Wrong way? Flip arrow | Ters mi? Oku çevir |
| doneLine | Pick the next string. | Sıradaki teli çal. |
| (literal) | 6-in-line | (not translated) |

**Chords** [Chords]/[MChords]
| key | EN | TR |
|---|---|---|
| open / power | Open chords / Power chords | Açık akorlar / Power akorlar |
| barre | Barre chords (F, Bm…) unlock once you hit 80% on open chords. | Barre akorlar (F, Bm…) açık akorlarda %80’e ulaşınca açılır. |
| prevAria / nextAria | Previous chord / Next chord | Önceki akor / Sonraki akor |
| stringCol / nut / fretWord | String / nut / Fret (→ "Fret 1") | Tel / eşik / perde (→ "1. perde") |
| thickest / thinnest | thickest / thinnest | en kalın / en ince |
| orient | Thinnest string on top, thickest at the bottom, as the guitar faces you. | En ince tel üstte, en kalın tel altta, gitar sana dönükken gördüğün gibi. |
| handAria | Left hand, palm towards you, thumb on the left: index blue, middle yellow, ring pink, pinky purple | Sol el, avuç sana dönük, başparmak solda: işaret mavi, orta sarı, yüzük pembe, serçe mor |
| index/middle/ring/pinky | Index / Middle / Ring / Pinky | İşaret / Orta / Yüzük / Serçe |
| handNote | Your fretting hand, palm towards you. Each dot on the neck is the matching fingertip. | Perde elin, avucun sana dönük. Saptaki her nokta aynı renkli parmak ucu. |
| openStr / mute | play open / don’t play | açık çal / çalma |
| match / live | Match / Live · what I hear | Eşleşme / Canlı · duyduğum |
| liveOn / liveOff | Listening / Not listening | Dinliyor / Dinlemiyor |
| clean / almost / notYet | Clean / Almost / Not played yet | Temiz / Neredeyse / Henüz çalınmadı |
| stringWord + mutedTitle | String … " sounds muted" | Tel … " boğuk duyuluyor" |
| mutedBody | Press closer to the fret wire and arch your finger so it doesn’t touch the string below. | Perde teline daha yakın bas, parmağını kavisli tut ki alttaki tele değmesin. |
| cleanTitle / cleanBody | Every string rings / Move on to the next chord. | Bütün teller çınlıyor / Sıradaki akora geç. |
| waitTitle / waitBody | Ready when you are / Press Start listening, then strum the chord. | Hazır olduğunda / Dinlemeyi başlat, sonra akoru çal. |
| againTitle / againBody | Strum again / I’m listening. Every string lights up as it rings. | Tekrar vur / Dinliyorum. Her tel çınladıkça yanar. |
| listen / stop | Start listening / Stop listening | Dinlemeyi başlat / Dinlemeyi durdur |
| keys | Space start/stop · ← → change chord | Boşluk başlat/durdur · ← → akor değiştir |
| chord full names | C major, D major, E major, G major, A major, A minor, E minor, D minor, E power chord, A power chord | Do majör, Re majör, Mi majör, Sol majör, La majör, La minör, Mi minör, Re minör, Mi power akor, La power akor |
| **unused leftovers** | orientAria "String order", player "Player view", tab "Tab order", resultCol "Your strum", ringing "✓ Ringing", muted "! Muted", skip "× Don’t play", waiting "—", fingers "" | Tel sırası, Çalan gözüyle, Tab sırası, Senin vuruşun, ✓ Çınlıyor, ! Boğuk, × Çalma, —, "" |

**Practise (one-minute)** [Practice]/[MPractice]
| key | EN | TR |
|---|---|---|
| drills | Drills | Çalışmalar |
| d1 / d1s | One-minute changes / Two chords, back and forth | 1 dakika değişim / İki akor arasında gidip gel |
| d2 / d2s | Progression / Chords in time with a metronome (mobile: G – C – D – Em with a metronome) | Akor dizisi / Metronomla, zamanında akorlar (mobile: Metronomla G – C – D – Em) |
| d3 / soon | Strumming / Coming later | Ritim / Yakında |
| pairs | Chord pairs · best | Akor çiftleri · rekor |
| clean / best | clean changes / Best | temiz geçiş / Rekor |
| ahead / behind | ahead of pace / to beat it | tempodan önde / rekor için |
| now / next | NOW / NEXT | ŞİMDİ / SIRADAKİ |
| tip | Each clean chord the mic hears counts as a change. Hands on the guitar, no clicking. | Mikrofonun duyduğu her temiz akor bir geçiş sayılır. Ellerin gitarda kalsın, tıklamaya gerek yok. |
| live / liveOn / liveOff | Live / Listening / Paused | Canlı / Dinliyor / Duraklatıldı |
| history / weekAgo / today | Last 7 sessions / 7 sessions ago / Today | Son 7 çalışma / 7 çalışma önce / Bugün |
| streak / days | Streak / days | Seri / gün |
| metronome / slower / faster | Metronome / Slower / Faster | Metronom / Yavaşlat / Hızlandır |
| start / resume / pause / again | Start 60 seconds / Resume / Pause / Go again | 60 saniye başlat / Devam et / Duraklat / Tekrar başla |

**Progression** [Progression]/[MProgression] (shares the drill and metronome keys above; start = "Start" / "Başlat")
| key | EN | TR |
|---|---|---|
| progs | Progressions | Diziler |
| beatsPer / loop | Beats per chord / Loop | Akor başına vuruş / Tur |
| playing / upNext | playing / next | çalınıyor / sıradaki |
| done / weak | ✓ clean / ! late | ✓ temiz / ! geç |
| session / cleanBars / timing | This session / Clean bars / Timing | Bu çalışma / Temiz ölçü / Zamanlama |
| onBeat / late | On the beat / A little late | Vuruşta / Biraz geç |
| tipOn | Change on beat 1. Start moving your fingers on beat 4 of the bar before. | Akoru 1. vuruşta değiştir. Parmaklarını önceki ölçünün 4. vuruşunda kaldırmaya başla. |
| tipLate | You reached D a little late. Lift your fingers on beat 4 and land on 1. | D’ye biraz geç geçtin. Parmaklarını 4. vuruşta kaldır, 1’de bas. |
| s0–s3 | Pop · the four-chord song / Ballad / Rock · power chords / Folk · three chords | Pop · dört akorlu şarkı / Balad / Rock · power akorlar / Folk · üç akor |

### Inferences
- `tipLate` hard-codes "D" / "D’ye". In production it needs a `{chord}` placeholder, and Turkish needs the right suffix for each chord name (vowel harmony, e.g. "C’ye", "Em’e", "A’ya"). Plan an ICU-style or per-chord suffix table.
- The unused Chords keys belong to the rejected orientation toggle and result column. Do not ship them.
- Note naming stays in English letters (C, D, E…) in Turkish copy, while full names use solfège ("Do majör").

### Gaps
- No copy exists yet for mic permission (explain, denied, re-enable), errors, onboarding or the 3+3 headstock setup.

---

## 5. Chord data and web verification

### Takeaway
All 10 chord shapes in the design match standard open-position voicings. A third-party Rocksmith+ (Ubisoft) beginner guide matches every finger assignment for the 8 open chords exactly. The documented variants are:
- G: 320003 is used; the 320033 "four-finger"/rock voicing is not.
- Em: fingers 2+3 are used; 1+2 is an accepted alternative.
- A5: 3-string x022xx is used; a 2-string x02xxx exists.
- E5: fingered 1+2, while Wikibooks says "same fingering as E minor" (2+3).

### Cited Findings
**Design data** (strings listed low E→high e as `fr` = fret, −1 = ×, 0 = open; `fi` = finger 1 index … 4 pinky). Identical in [Chords], [MChords], [Practice], [Progression]:

| Chord | Frets 6-5-4-3-2-1 | Fingers 6-5-4-3-2-1 | Sounding notes (low→high) | `notesText` shown |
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

(Notes derived from the design's own formula: OPEN = MIDI [40,45,50,55,59,64], pitch class = (OPEN + fret) mod 12, deduplicated in low→high order — [Chords].) The fret window is fixed at frets 1–4 for every chord.

**Lists used**
- Chords screen: Open = C, D, E, G, A, Am, Em, Dm. Power = E5, A5. The order is fixed and prev/next wraps — [Chords]
- One-minute pairs (best): A↔D 31, E↔Am 24, G↔Em 19, Am↔C 16, C↔G 12 — [Practice]
- Progressions: [G, C, D, Em] Pop · the four-chord song; [C, Am, Dm, G] Ballad; [E5, A5, E5, A5] Rock · power chords; [A, D, E, A] Folk · three chords — [Progression]

**Verification**
- Rocksmith+ beginner guide gives exactly the same fingers as the design for all 8 open chords:
  - C: index 2nd string fret 1, middle 4th string fret 2, ring 5th string fret 3, skip 6th.
  - D: index 3rd string fret 2, middle 1st string fret 2, ring 2nd string fret 3, skip 5th and 6th.
  - E: index 3rd string fret 1, middle 5th string fret 2, ring 4th string fret 2, strum all.
  - G: index 5th string fret 2, middle 6th string fret 3, ring 1st string fret 3, strum all. This is 320003 with fingers 2-1-3.
  - A: index 4th string, middle 3rd string, ring 2nd string, all fret 2, skip 6th.
  - Am: index 2nd string fret 1, middle 4th string fret 2, ring 3rd string fret 2.
  - Em: middle 5th string fret 2, ring 4th string fret 2.
  - Dm: index 1st string fret 1, middle 3rd string fret 2, ring 2nd string fret 3, skip 5th and 6th.
  — [Rocksmith+ / Ubisoft: The best beginner guitar chords to start with](https://www.ubisoft.com/pl-pl/game/rocksmith/plus/news-updates/2WYcBLWtT4W2IxuowmLFCw/the-best-beginner-guitar-chords-to-start-with)
- **G variants**: Guitar World documents two common G fingerings.
  - "3-2-4" (ring on low E, middle on A, pinky on high E) is "the more commonly used one", best for G↔C and to or from Am, Em, E, F.
  - "2-1-3" (middle on low E, index on A, ring on high E) is better for G↔D.
  - A separate voicing frets the B string at the 3rd fret (D note), i.e. 320033.
  - The design uses 2-1-3 (fingers 2,1,…,3). That suits the Progression G→C→D→Em less well for G→C but well for D, and it matches Rocksmith+.
  — [Guitar World: Two essential G chord shapes](https://www.guitarworld.com/lessons/chords/two-essential-g-chord-shapes)
- JustinGuitar teaches the traditional three-finger G first and lets learners choose a grip. Later (Grade 2 Module 10, "Weak Finger G") it introduces a simplified 3-4 shape that helps fast G↔C changes. This is search-snippet level only; the page returned 403 on fetch. — [JustinGuitar G chord hacked](https://justinguitar.com/guitar-lessons/the-g-chord-hacked-b1-602); [JustinGuitar community](https://community.justinguitar.com/t/the-g-chord-hacked/2394)
- **Em finger choice**: JustinGuitar recommends fingers **2 and 3** for beginners (as the design does) and notes that 1 and 2 makes the change to G easier. Forum opinion says 1+2 is also commonly taught. — [JustinGuitar Em lesson transcript (Amara)](https://amara.org/subtitles/5IdBWt6wksyv/en/8/download/The%20Emin%20Chord%20Guitar%20Lesson%20BC-122%20Guitar%20for%20beginners%20Stage%202.en.txt); [JustinGuitar community: The E minor chord](https://community.justinguitar.com/t/the-e-minor-chord/1839). Rocksmith+ also uses 2+3 — [Rocksmith+](https://www.ubisoft.com/pl-pl/game/rocksmith/plus/news-updates/2WYcBLWtT4W2IxuowmLFCw/the-best-beginner-guitar-chords-to-start-with)
- **Fender**: Fender lists the open C as one of the five foundational shapes (C, A, G, E, D) and suggests muting the 6th string with the edge of the ring finger, consistent with C = x32010. Fender pages returned 403 on direct fetch, so this is a search summary only. — [Fender: learn how to play C chord](https://www.fender.com/articles/chords/learn-how-to-play-c-guitar-chord)
- **E5**: Wikibooks says the open E5 "uses the same fingering as an E minor chord, except only the thickest three strings are played", with notes E–B–E (root, fifth, octave). This matches the design's frets 022xxx but implies fingers 2+3 (if Em = 2+3), whereas the design shows 1+2. — [Wikibooks: Guitar/Intervals and Power Chords](https://en.wikibooks.org/wiki/Guitar/Intervals_and_Power_Chords)
- **Power-chord voicings**: Wikipedia says a common voicing is 1–5, "to which the octave can be added, 1-5-1", and that a bare fifth is the same fingering minus the highest string. Both 2- and 3-string versions are legitimate. — [Wikipedia: Power chord](https://en.wikipedia.org/wiki/Power_chord)
- **A5**: the open A5 is x022xx played with index and middle on frets 2. Akordy.kytary.cz assigns index to the D string and middle to the G string, matching the design's fingers 1, 2. All-Guitar-Chords instead uses middle and ring. A 2-string x02xxx version is also listed by guitartuner.io (search snippet, not fetched). — [akordy.kytary.cz A5](https://akordy.kytary.cz/en/chord/a5); [All-Guitar-Chords A5](https://www.all-guitar-chords.com/chords/index/a/5); [guitartuner.io A5](https://guitartuner.io/chords/a5)
- Wikibooks' main Chords page gives open shapes only as images, so it could not be used for text-level verification. — [Wikibooks Guitar/Chords](https://en.wikibooks.org/wiki/Guitar/Chords)

### Inferences
- Verdicts:
  - C, D, E, A, Am, Dm, Em: agree with Rocksmith+ (and JustinGuitar for Em).
  - G 320003 / 2-1-3: agrees with Rocksmith+ and Guitar World's "2nd-position" fingering.
  - E5 and A5 frets: agree.
  - E5 finger numbers (1+2) are a defensible variant, not an error.
- Optional product decision: offer the G "3-2-4" (or 320033) alternative, since two of the four progressions and two pairs involve G↔C.
- The chord model should store `frets[6]`, `fingers[6]` and optionally `variants[]` and `baseFret`. The design's fixed 1–4 fret window will need `baseFret` once barre chords unlock.

### Gaps
- I could not fetch JustinGuitar or Fender chord pages directly (HTTP 403). Their confirmations above are search-snippet level, apart from the JustinGuitar Em transcript.
- I found no single source that explicitly lists E5 as fingered 1+2.

---

## 6. 6-in-line headstock reference dimensions

### Takeaway
A 42 mm nut is confirmed for Fender Strat necks (1.650"), with 42.8 mm (1.685") on some modern models. About 120 mm between the outer tuner centres is supported: 0.945" "standard" spacing × 5 = 4.725" ≈ 120.0 mm, and a measured Kluson 6-in-line gives about 120.5 mm. I found **no source for an overall headstock length of about 186 mm**.

### Cited Findings
- Fender lists the nut width of a Classic Series 50s Stratocaster replacement neck as 1.650" (42 mm), and the headstock thickness on vintage-style Strat necks as 0.540" (13.71 mm). — [Fender 50s Stratocaster neck](https://www.fender.com/en-DE/parts/necks/classic-series-50s-stratocaster-neck-with-lacquer-finish-soft-v-shape---maple-fingerboard/0990061921.html) (search summary)
- Guitarchalk: nut 1.650" (42 mm) on Player II / American Vintage II; 1.685" (42.8 mm) on American Professional II / American Ultra II; tuner holes 10 mm. — [Guitarchalk Stratocaster dimensions](https://www.guitarchalk.com/stratocaster-dimensions/); [Guitarchalk Player II](https://www.guitarchalk.com/fender-player-ii-stratocaster-dimensions/)
- An Electric Herald Fender headstock diagram lists 0.945" as "current standard spacing", with a total of 4.725" (≈ 120.0 mm). The Ed Hawley CMM-67 figures are 0.961" / 4.805" (≈ 122.0 mm). The PDF text was not machine-readable; figures come from search snippets. — [Electric Herald Fender headstocks PDF](https://www.electricherald.com/diagrams/telecaster/Fenderheadstocks.pdf)
- A forum measurement gives about 120.50 mm between outer post centres on a 6-in-line Kluson setup. — [The Fretboard forum](https://www.thefretboard.co.uk/discussion/comment/1906784/) (snippet; page 403)
- Design geometry [Tuner]:
  - Nut rect 120 units wide (fingerboard 112).
  - Peg pitch 62 units, so 310 units between outer peg centres.
  - Nut (y≈554) to headstock tip (y34) = 520 units.

### Inferences
- Taking 112 units = 42 mm (2.67 u/mm): outer pegs ≈ 116 mm apart, headstock length ≈ 195 mm.
- Taking 120 units = 42 mm (2.86 u/mm): outer pegs ≈ 109 mm, length ≈ 182 mm.
- Either way the drawing is within about 5–10% of the cited references. It is a stylised (triangular, non-Fender-trademark) shape, so these proportions are reasonable. Keep it non-identical to Fender's trademarked headstock outline.

### Gaps
- No reliable source was found for the ~186 mm headstock length. Fender does not publish it on the neck pages I could see, and the Electric Herald PDF was unreadable. Treat 186 mm as unverified.

---

## 7. Placeholders, simulated values and design inconsistencies to resolve

### Takeaway
Every number on the Practise and Progression screens, and every live or mic signal on every screen, is simulated with timers and sine functions. In production these must come from audio analysis and from persisted browser storage.

### Cited Findings
- **Tuner**:
  - Cents come from a design prop (`cents`, default 14).
  - The tuned set [E, A] and the selected string D are hard-coded.
  - The pitch trail is a synthetic curve from −38¢ easing to the current value.
  - The nav "Listening" dot is always green.
  — [Tuner]
- **Chords**:
  - Live levels are fake: an exponential decay every 22 ticks of 120 ms, with a sine wobble.
  - The "weak/muted" string is always the second-highest played string when more than 3 strings are played. This gives a fake "String 2 (B) sounds muted" message for most chords.
  - The score = (played − 1)/played. Real thresholds in the design are ≥ 90% = "Clean" and the 80% barre unlock.
  — [Chords]
- **Practise**:
  - The count increments every 2.4 s and the seconds tick every 1 s (200 ms ticks). Starting values are count 23 and 0:22.
  - Personal bests 31/24/19/16/12 are placeholders.
  - History [14, 17, 19, 22, 21, 27, today] and "Streak 4 days" are placeholders.
  - The metronome only changes a number; no click is designed.
  — [Practice]
- **Progression**:
  - The "late" bar is hard-coded to bar 3 of progression 0 (D), and the tip text hard-codes "D".
  - Clean bars = total − 1 (fake). The loop starts at 3 and the tick at 31.
  — [Progression]
- **Persistence implied**: personal best per pair, last 7 sessions, daily streak "saved in the browser"; language "choice saved locally" — [Main]
- **Inconsistencies**:
  - [Main] still says "A pitch trail and a mini keyboard show what was actually heard". The user approved **no piano keyboard** (the live mini fretboard replaces it).
  - [Main] mentions "One-time setup: 6-in-line (Strat) or 3+3 (Les Paul)", but only 6-in-line is designed.
  - "Continue to chords appears at 6/6" [Main] versus the button always being visible [Tuner].
  - Mobile omits the pitch trail and Continue to chords.
  - The mobile d2s string differs from desktop.
  - `Mobile.dc.html` is orphaned (not in canvas.json).
  — files as cited

### Inferences
- Build a data layer (localStorage) for: `bests[pairId]`, `sessions[] {date, pairId, count}`, `streak` (consecutive days with at least one session), `lang`, `arrowFlip` (per guitar), `headstockType`, `tunedStrings` (per session).
- The live panel should evaluate expected pitch classes per string (chroma vs expected notes [Main]) and expose per-string state {ringing, weak, notHeard} plus a level of 0–1. The UI is already designed around those three states.

### Gaps
- Real thresholds for "ringing" (the mock uses level ≥ 0.3), "fresh strum" (envelope ≥ 0.25) and "late" (timing tolerance) are not specified. They need tuning with real audio.
