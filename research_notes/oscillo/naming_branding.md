# Naming & Branding: replacing "fretlab"

Research date: 2026-12-07. This is not legal advice. Every check below is an automated, surface-level screen. Before any commercial use, get a proper clearance search (USPTO, EUIPO, WIPO Madrid and TÜRKPATENT, classes 9/41/42) from a trademark professional.

**Method / what was and wasn't checked (applies to every candidate)**
- DONE: Domain registration via official registry RDAP. A 404 means "not registered" at the time of the check; 200 means registered. Endpoints: `.com` https://rdap.verisign.com/com/v1/domain/<name>.com, `.app` https://pubapi.registry.google/rdap/domain/<name>.app, `.io` https://rdap.identitydigital.services/rdap/domain/<name>.io. DNS (`dig`) was used as a cross-check, plus a fetch of the live `.com` homepage title where one existed.
- DONE: GitHub user/org existence (https://api.github.com/users/<name>, 200 = taken, 404 = free) and repo-name search (https://api.github.com/search/repositories?q=<name>+in:name).
- DONE: Apple App Store via the iTunes Search API (https://itunes.apple.com/search?term=<name>&entity=software) and Google Play search page (https://play.google.com/store/search?q=<name>&c=apps). Both are fuzzy searches, so a non-match is weak evidence.
- DONE: General web searches for guitar/music use.
- NOT DONE (could not query):
  - USPTO: the tmsearch API rejected automated POST requests ("MethodNotAllowed").
  - WIPO Global Brand Database: CAPTCHA/JS-only (https://branddb.wipo.int).
  - EUIPO eSearch: no response to automated fetch.
  - TMview (https://www.tmdn.org/tmview/): JS-only SPA.
  - TÜRKPATENT (https://www.turkpatent.gov.tr/arastirma-yap): the page loads, but the search is interactive.
  - **No trademark database was actually queried for any candidate.**
- The microlaunch/FretLabs conflict that killed "fretlab" was taken as given and not re-checked.

## Q1: Candidate generation (EN + TR fit)

### Takeaway
The "Fret-" prefix is crowded, and "six"-based names are unsafe in Turkish. The strongest space is hardware words from the headstock and nut, such as *peg* and *nut*, which match the app's signature visual (the 6-in-line headstock tuner), plus optional Turkish words (*hane*, *burgu*, *perde*, *akort*).

### Cited Findings
- Many existing apps use the "Fret" prefix: FretGenius, Fretuoso and similar come up in App Store results for "fretday" — [iTunes search](https://itunes.apple.com/search?term=fretday&entity=software&limit=5). Fretello also exists — [App Store](https://apps.apple.com/us/app/fretello-learn-to-play-guitar/id1107957482).
- **OpenFret is a direct conflict (rejected).** It is "a browser-based guitar platform where real note detection powers an RPG", hosted at openfret.com — [GitHub BChip/OpenFret](https://github.com/BChip/OpenFret), [openfret.com](https://openfret.com/) (title: "OpenFret | Track Guitars, Practice, and Play Guitar Quest").
- **"Open String" is taken (rejected).** "Open String Guitar Chords" is a paid iPad app — [App Store](https://apps.apple.com/us/app/open-string-guitar-chords/id969215522).
- **Avoid "six" names (Sixline, Sixpeg) for a Turkish audience.** "six" is pronounced /sɪks/, which sounds like the Turkish vulgar root *sik-*; Wiktionary labels *sikmek* "vulgar" ("to fuck, to screw") — [Wiktionary](https://en.wiktionary.org/wiki/sikmek). In addition, sixline.com is a Thai lottery site (homepage title fetched) and GitHub user "Sixline" exists — [api.github.com/users/sixline](https://api.github.com/users/sixline).
- "SixStrings - Chords and Tuner" already exists on the App Store, a further reason to avoid "six" — [App Store](https://apps.apple.com/app/id6761410925).
- Other names dropped during screening:
  - "Akorda": akorda.com is registered.
  - "Telli": telli.com/.app/.io are all registered and there are 5,000+ GitHub repo hits.
  - "Pegboard": generic word; .com/.io registered, 261 repos.
  - "Ringout": ringout.com is registered and managed by MarkMonitor (a corporate brand-protection registrar).
  - Source for all four: RDAP/DNS and GitHub API checks listed above.

### Inferences
- I avoided "six" in any position, because Turkish speakers will read "six" aloud. "Line 6" is also a major guitar-amp brand, so "Sixline"/"Line…six" names add trademark proximity. Line 6 is from general knowledge; it was not checked in a trademark database.
- Turkish-friendly sounds: *peg, nut, tone, riff, line* are all easy to say in Turkish (no th/w clusters). *pegline* → "peg-layn", *tonepeg* → "ton-peg"; Turkish "ton" already means a musical tone.

### Gaps
- Pronunciation and connotation for Turkish speakers is my own analysis, not tested with users. A quick 5-person hallway test (EN + TR) is recommended.

## Q2: Conflict checks per candidate (shortlist of 10)

### Takeaway
Three candidates have no registered .com/.app/.io and no GitHub/App Store/Play hits: **Tonepeg, Riffhane, and the "six" names already rejected**. **Pegline** has a free .app and .io and a free GitHub username, but must live with "Peglin", a popular pachinko game. No trademark DB could be queried for any of them.

### Cited Findings

| # | Name | Meaning / fit | .com | .app | .io | GitHub user / repos | Stores / web | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | **pegline** | Six tuning pegs in a line = the 6-in-line headstock tuner | registered (pegline.com behind Cloudflare challenge; NameBright NS, likely parked) | **free** | **free** | user **free** (404); 9 repos, top one is an unrelated Chinese screenshot tool [2829632740/Pegline](https://github.com/2829632740/Pegline) | No "Pegline" app; **"Peglin" (Red Nexus Games, pachinko roguelike)** shows on App Store & Play — [App Store](https://apps.apple.com/us/app/peglin/id6446336622), [Play search](https://play.google.com/store/search?q=pegline&c=apps) | Different category (game vs music/education), but adds search clutter |
| 2 | **tonepeg** | Tone + peg: you turn a peg to find the tone | **free** | **free** | **free** | user free; 0 repos | No App Store match ([iTunes](https://itunes.apple.com/search?term=tonepeg&entity=software)); Play returned no app tiles; web search found no product named Tonepeg | Crowded "Tone…" guitar-gear space nearby: ToneAdapt, TonePrint (TC Electronic), ToneMatcher appear in the same search |
| 3 | **riffhane** | riff + Turkish *-hane* ("house of", as in kahvehane) = "riff house" | **free** | **free** | **free** | user free; 0 repos | No App Store/Play/web hits ([iTunes](https://itunes.apple.com/search?term=riffhane&entity=software)) | Cleanest record of all. EN speakers may say "riff-hane" (rhymes with "lane") |
| 4 | **nutline** | The nut line, where every string starts; drawn in nut colour #E6DECB | registered (no live site found) | **free** | **free** | user free; 5 tiny repos | **"NutLine: Puzzle Fusion"** on App Store ([iTunes](https://itunes.apple.com/search?term=nutline&entity=software)) | "nut" carries EN "crazy/food" connotations |
| 5 | **burgu** | Turkish for a tuning peg (*akort burgusu*); a Turkish nod | registered (Network Solutions NS) | free | free | user **taken**; repo search noisy (burgundy/burger) | Play search drifts to "Burgundy"/burger apps | EN readers may hear "burger" |
| 6 | **fretday** | Fret + "Friday": a daily practice ritual | registered: **Fretday Media**, Patterson NY (homepage title) | free | free | user free; 0 repos | Play drifts to "Friday Night Funkin'"; "Fret-" prefix crowded | Medium risk, given the "fretlab" history |
| 7 | **pegrow** | A row of pegs | registered | free | free | user free; 0 repos | — | Misreads as "pe-grow" |
| 8 | **inlay** | Fret-marker inlay dots | registered (wood-marquetry site) | registered | registered | user taken; 368 repos (e.g. davis7dotsh/inlay, 54 stars) | "Inlay: Block Puzzle" on App Store | Generic word, weak distinctiveness |
| 9 | **perde** | Turkish for "fret" (also "curtain") | registered: perde.com is a curtain retailer | registered | registered | user taken; 773 repos | — | Swamped by curtain results in Turkish search |
| 10 | **akort** | Turkish for "tuning" | registered (Turkish host) | registered | free | user taken; 28 repos incl. Turkish tuner apps (e.g. [NurullahBilgic/Akort](https://github.com/NurullahBilgic/Akort), "Enstrümanlar için mobil akort cihazı") | — | Opaque to EN users; already used by small TR tuner projects |

Notes on the table:
- Domain columns come from the RDAP queries at the endpoints listed in Method.
- GitHub columns come from the API endpoints listed in Method.

### Inferences
- "Free" domains here means unregistered at the time of the check. That can change any day, and premium or aftermarket pricing was not checked.
- github.io paths are per-user, so a repo named `pegline` or `tonepeg` is always possible. Owning the GitHub org name (free for pegline, tonepeg, riffhane, nutline) is a nice-to-have, not a requirement.

### Gaps
- **No USPTO/EUIPO/WIPO/TÜRKPATENT results for any candidate** (see Method).
- Google Play results were parsed from the HTML search page, which is fuzzy. Absence there is weak evidence.
- Social handles (Instagram/TikTok/X) were not checked.

## Q3: Ranking

### Takeaway
Recommended order: **1. pegline, 2. tonepeg, 3. riffhane.** Nutline is a solid 4th. Pegline has the best product fit, tonepeg the cleanest record with a good fit, and riffhane is the only distinctive Turkish nod with a clean record.

### Cited Findings
- Evidence as in the Q2 table.

### Inferences
Scores are 1–5 (5 = best) and are judgement, not measurement. Conflict risk: 5 = lowest risk.

| Rank | Name | Distinctiveness | Conflict risk | Meaning/fit | EN pron. | TR pron./meaning | Total |
|---|---|---|---|---|---|---|---|
| 1 | pegline | 4 | 3 (Peglin game nearby, .com taken) | 5 (literally the headstock) | 5 | 4 | 21 |
| 2 | tonepeg | 4 | 4 (all domains free; "Tone-" space busy) | 4 | 5 | 5 ("ton" is a TR word) | 22 |
| 3 | riffhane | 5 | 5 | 3 (riff skews lead/rock; app is chords) | 3 | 5 | 21 |
| 4 | nutline | 3 | 3 (NutLine puzzle game) | 4 | 5 | 4 | 19 |
| 5 | fretday | 3 | 2 | 4 | 5 | 4 | 18 |
| 6 | pegrow | 3 | 4 | 3 | 3 | 4 | 17 |
| 7 | burgu | 3 | 3 | 4 (TR) / 1 (EN) | 3 | 5 | 16–19 |
| 8 | akort | 2 | 2 | 5 (TR) / 1 (EN) | 3 | 5 | 15–18 |
| 9 | inlay | 1 | 1 | 3 | 5 | 4 | 14 |
| 10 | perde | 1 | 1 | 4 (TR) | 4 | 3 (curtain) | 13 |

Why pegline ranks above tonepeg despite a lower total: it names the one thing users see first (the 6-in-line headstock with pegs on the left), so it is the most memorable for this product. If clean domains matter most, swap ranks 1 and 2.

### Gaps
- No user testing. Rankings are analyst judgement.

## Q4: Branding brief for the top 3

### Takeaway
All three briefs keep the approved direction: dark matte only, no glow, Geist / Geist Mono. Each brief covers taglines, voice, logo, icon and nav treatment. The brand mark should reuse the in-app headstock or neck drawing, so logo and product look like one object.

### Cited Findings
- No external sources. This section is design proposal work based on the palette and constraints given in the brief.

### Inferences

#### 1. pegline
- **Tagline**
  - EN: "Tune it. Fret it. Play it." Alt: "Your guitar, in tune and in time."
  - TR: "Akort et. Bas. Çal." Alt: "Gitarın akortta, ritmin yerinde."
- **Tone of voice:** a calm teacher standing next to you. Short, concrete, instrument-first; it names the string and the fret, never "awesome!". Second person, present tense, no exclamation marks, no emoji. TR uses informal "sen", matching how Turkish guitar teachers speak.
  - In tune: EN "A string — in tune." / TR "A teli — akortta."
  - All six in tune: EN "All six strings in tune. Ready to play." / TR "Altı tel de akortta. Çalmaya hazırsın."
    - Note: "altı" is safe. Only the English word "six" is the TR problem.
  - Empty state (no mic yet / no practice history): EN "Nothing played yet. Pick up your guitar and pluck the low E." / TR "Henüz bir şey çalınmadı. Gitarını al, kalın Mi telini çek."
- **Logo / wordmark**
  - Mark: a narrow headstock tip (rounded-top slab, fill maple dark #2B221C, 1px inner edge in #3A2F27 for matte depth) with **six round pegs stacked on its left side**, each a 3px circle in nut ivory #E6DECB. The bottom peg (low E) is in-tune green #9AD1AC, signalling "tuned". No gradients, no shadows, no glow.
  - Wordmark: lowercase `pegline` in Geist Medium, text colour #EDEBE6, tracking −1%.
  - Lockup: the mark sits to the left of the wordmark, mirroring the pegs-on-left layout.
- **Favicon / app icon**
  - App icon: #121212 rounded square, card-tone #1C1C1E inner tile, a vertical column of six #E6DECB dots on the left third, top or bottom dot #9AD1AC.
  - Favicon (16–32 px): reduce to **three** dots in a column (two ivory, one green) for legibility.
- **Nav header:** `pegline` (Geist Medium 15–16px, #EDEBE6) │ `Tune · Chords · Practise` (Geist Regular, #EDEBE6 at ~65% opacity; active item full opacity plus a 2px underline in #E6DECB). TR: `pegline │ Akort · Akorlar · Pratik`. Seven lowercase letters sit well beside three short nav words. Keep the mark at 20px height so it doesn't compete with the nav.

#### 2. tonepeg
- **Tagline**
  - EN: "Every string, in tune." Alt: "Small turns. Real progress."
  - TR: "Her tel akortta." Alt: "Küçük dokunuşlar, gerçek ilerleme."
- **Tone of voice:** precise and quiet, like a good tuner. Short, measured statements, numbers where useful (cents, BPM), set in Geist Mono for readouts.
  - In tune: EN "In tune. 0 cents." / TR "Akortta. 0 sent."
  - Slightly sharp: EN "A bit sharp — loosen slightly." / TR "Biraz tiz — hafifçe gevşet."
  - Empty state: EN "Quiet so far. Play a string and we'll listen." / TR "Şimdilik sessiz. Bir tel çal, dinliyoruz."
- **Logo / wordmark**
  - Mark: a single tuning peg seen from the front: a 12px circle outline in #E6DECB with a short horizontal "key" wing. A thin horizontal line runs out of the peg's shaft to the right and becomes a tuner needle track, with a 2px tick at centre in #9AD1AC. Read together, "peg → tone".
  - Wordmark: lowercase `tonepeg`, with "tone" in Geist Medium #EDEBE6 and "peg" in Geist Regular #EDEBE6 at 70%. The split is subtle, not two colours.
- **Favicon / app icon**
  - App icon: #121212 square, the peg circle in #E6DECB with a solid #9AD1AC centre dot.
  - Favicon: just the ivory ring plus green dot (works at 16 px).
  - Amber #E39A4F variant for an "out of tune" state in a PWA badge, optional.
- **Nav header:** `tonepeg │ Tune · Chords · Practise`. Possible awkwardness: "tonepeg" next to "Tune" is fine, since "tone" and "tune" are distinct words, but check that it doesn't read as a double. TR: `tonepeg │ Akort · Akorlar · Pratik`.

#### 3. riffhane
- **Tagline**
  - EN: "A home for your first riffs." Alt: "Come in, tune up, play."
  - TR: "İlk rifflerinin evi." Alt: "Gel, akortla, çal."
  - Inference: "riff" is commonly used as a loanword by Turkish guitarists. This is my own knowledge, not sourced.
- **Tone of voice:** warm and hospitable, the "house" metaphor. Slightly more personality than the other two but still calm; no exclamation marks. Good fit for the Turkish creator's story ("hane" as in kahvehane, a place where people gather).
  - In tune: EN "In tune. Welcome in." / TR "Akortta. Hoş geldin."
  - Empty state: EN "The house is quiet. Tune up and play your first chord." / TR "Ev sessiz. Akortla, ilk akorunu çal."
- **Logo / wordmark**
  - Mark: a 6-in-line headstock outline whose top edge is cut at an angle, making a **house-gable silhouette**. Stroke 1.5px in nut ivory #E6DECB on #121212; six small peg dots on the left side; a single #9AD1AC dot where a house window would be.
  - Wordmark: lowercase `riffhane` in Geist Medium #EDEBE6. Optional subtle split: "riff" full opacity, "hane" 70%, to help EN users parse it (and avoid "riff-hane" rhyming with "lane").
- **Favicon / app icon:** the gable-headstock outline in ivory on #1C1C1E with the green window dot. At 16 px, drop the pegs and keep only the gable outline plus dot.
- **Nav header:** `riffhane │ Tune · Chords · Practise` / TR `riffhane │ Akort · Akorlar · Pratik`. At eight letters it is the longest of the three; still fine at 15px.
- **Risks:**
  - EN pronunciation ambiguity: add an About-page line, "riff·hane (REEF-hah-neh), Turkish for 'house of riffs'". Note that "riff" is said like "rif" in TR.
  - "riff" suggests lead/rock riffs while the MVP is chords.

### Gaps
- Turkish taglines and microcopy should be proofread by the (Turkish) creator for naturalness.
- Logos are described, not drawn. They need to be checked at 16 px on a real tab bar.
- Spelling choice: the nav uses British "Practise" (verb). Keep it consistent across EN copy, or switch to "Practice" if targeting US users.
- **Final reminder:** this is a screening, not trademark clearance. Run a professional search (USPTO TESS/tmsearch, EUIPO eSearch, WIPO Global Brand DB, TÜRKPATENT) in Nice classes 9, 41 and 42 before any commercial use, domain purchase or app-store submission.
