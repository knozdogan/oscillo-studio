# Naming round 2: Turkish-root and coined brandable names

Research date: 2026-12-07. **This is not legal advice, and no trademark database was searched.** Every check below is an automated screen of the surface. Before buying a domain, submitting to an app store or making any commercial use, get a professional clearance search covering USPTO, EUIPO, WIPO Madrid and TÜRKPATENT in Nice classes 9, 41 and 42.

**Rejected in round 1. Not reused here, nor any close variant:** pegline, tonepeg, riffhane, nutline, fretday, pegrow, burgu, akort, inlay, perde. No candidate uses the peg/fret/tone/riff/line jargon pattern.

**Method.** Same as [naming_branding.md](naming_branding.md):
- **Domains.** Registry RDAP lookups. 404 means not registered and 200 means registered.
  - `.com`: `https://rdap.verisign.com/com/v1/domain/<n>.com`
  - `.app`: `https://pubapi.registry.google/rdap/domain/<n>.app`
  - `.io`: `https://rdap.identitydigital.services/rdap/domain/<n>.io`
- **GitHub user or org.** `https://api.github.com/users/<n>`. After the unauthenticated rate limit ran out, `https://github.com/<n>` was used instead: HTTP 200 means taken, 404 means free.
- **GitHub repo names.** `https://api.github.com/search/repositories?q=<n>+in:name`.
- **App Store.** iTunes Search API: `https://itunes.apple.com/search?term=<n>&entity=software`.
- **Google Play.** App IDs scraped from `https://play.google.com/store/search?q=<n>&c=apps`.
- **Web.** Web searches for music and app use.
- **Limits.**
  - The App Store and Play searches are fuzzy, so finding no match is only weak evidence.
  - Social handles were not checked.
  - Domains marked free can be registered by someone else at any time.
- **Turkish phonetics rule.** I avoided the letters c, j, w, x and the digraphs ch, sh and th, because Turks and English speakers read them differently (Turkish *c* is /dʒ/). I also screened for the Turkish vulgar root *sik-* ([Wiktionary](https://en.wiktionary.org/wiki/sikmek)) and the derogatory *karı*, and for English rhymes or slang.

Screening funnel:
- About 110 names were generated from the roots *tel, ses, çal, nağme, ezgi, tını/tınla, akor, mızrap, tezene, kopuz, usul, tıngır, saz* plus pure coinages.
- Almost every name with 4–5 letters already has its `.com` registered (for example kopuz, usul, akkor, tinla, kordo, sazo, zumi, telvo, ahenk, tinio, sesli, mizo, kivra). Most coined names with 6–7 letters were free.
- 15 candidates made the final list.

## Q1: Candidates, with meaning, pronunciation and conflict checks

### Takeaway
There are 13 candidates with `.com`, `.app` and `.io` all unregistered, and no App Store, Play or web product under the same name. The cleanest Turkish-root options are **Tezenka, Ezgora, Usulka and Kopuzi**. The cleanest pure coinages are **Vimbalo and Tunzaro**. Two real Turkish words are worth keeping despite taken `.com` domains: **Tınla/Tinla** (`.app` and `.io` free) and **Kopuz** (but see the conflict with the Kopuz music player).

### Cited Findings

The domain and GitHub columns are raw results from the endpoints in Method, checked 2026-12-07. Re-run the checks before buying anything.

| # | Name | Origin / meaning | EN say | TR say | .com | .app | .io | GitHub user | Stores / web |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Tezenka** | *tezene* = plectrum for saz and bağlama (TDK: "a flat, soft piece of bone or horn for striking the strings of some string instruments", a synonym of *mızrap*), with the friendly suffix *-ka* | teh-ZEN-kah | te-ZEN-ka | free | free | free | free (404), 0 repos | iOS: nothing similar. Play: no Tezenka. Web: no exact hits. |
| 2 | **Ezgora** | *ezgi* = melody (a synonym of *melodi* and *nağme*) + *agora*, a gathering place: "melody square" | ez-GOR-ah | ez-GO-ra | free | free | free | free | iOS: only unrelated fuzzy matches. Play drifts to "ezgo"/"easygo". Web: no exact hits. |
| 3 | **Tınla / Tinla** | *tınlamak* = to resonate or ring out. *Tınla* is the imperative: "ring out!" | TIN-lah | TIN-la ("tınla") | **registered** | free | free | **taken** (200), 161 repos (mostly "tinlake") | iOS: **"Tinla" [Games]** exists. Web search found no notable Tinla app. |
| 4 | **Tingiro** | *tıngır* = onomatopoeia for light ringing or strumming ("tıngır tıngır") + *-o* | ting-GEE-roh (risk: EN may say "tin-JEER-oh") | tın-GI-ro | free | free | free | free | iOS: no match. Play: nothing similar. Web: no exact hits. |
| 5 | **Vimbalo** | Pure coinage. Its sound suggests "vim" (energy) and "cymbal/balo" | vim-BAH-loh | vim-BA-lo | free | free | free | free | iOS: unrelated radio apps. Play: none. Web: no hits. |
| 6 | **Usulka** | *usul* = the rhythmic cycle in Turkish music (fits the metronome) + a nod to *usulca* ("gently") | oo-SOOL-kah | u-SUL-ka | free | free | free | free | iOS and Play: nothing similar. Note that the bare word "Usul" is taken: iOS has "Usul" and "Turkish Music Rhythms", and all three of usul.com/.app/.io are registered. |
| 7 | **Kopuzi** | From *kopuz*, the ancient Turkic plucked lute and ancestor of the bağlama | koh-POO-zee | ko-PU-zi | free | free | free | free, 0 repos | Play shows one ID `com.alisrc.kopuzname` (not inspected). Inherits the Kopuz music-player proximity (see #8). |
| 8 | **Kopuz** | The real word, as in #7 | KOH-pooz | KO-puz | **registered** | free | free | **taken** | **Conflict:** "Kopuz" is an open-source desktop music player (Rust/Dioxus) on Flathub (`moe.kopuz.kopuz`) and AUR, whose repo Kopuz-org/kopuz has about 2,000 stars. |
| 9 | **Tunzaro** | Pure coinage with a hint of "tune" | toon-ZAH-roh | tun-ZA-ro | free | free | free | free | iOS and Play: none. Web: no hits. |
| 10 | **Zongalo** | Pure coinage, playful and bouncy | zong-GAH-loh | zon-GA-lo | free | free | free | **taken** | iOS and Play: none. |
| 11 | **Akorvi** | *akor* = chord + *-vi*, an invented ending | ah-KOR-vee | a-KOR-vi | free | free | free | **taken** | iOS and Play: none. |
| 12 | **Akorlu** | Real Turkish: "with chords" | ah-KOR-loo | a-KOR-lu | free | free | free | free | Play: no match (fuzzy hits only, e.g. "akorcepte"). Very literal in Turkish. |
| 13 | **Ezgilo** | *ezgi* + *-lo* | EZ-gee-loh (risk: "EZ-jih-lo") | EZ-gi-lo | free | free | free | free | iOS: unrelated. |
| 14 | **Mizrabo** | *mızrap* = plectrum + *-o* | miz-RAH-boh | mız-RA-bo | free | free | free | free | iOS and Play: none. |
| 15 | **Tunvalo** | Pure coinage, "tune" + *valo* | toon-VAH-loh | tun-VA-lo | free | free | free | free | Play shows fuzzy matches only (tunote, tunable). |

Evidence links:
- **Word meanings**
  - Tezene and mızrap: [Habertürk, quoting TDK](https://www.haberturk.com/ne-demek/tezene-ne-anlama-gelir); [Ekşi Sözlük](https://eksisozluk.com/tezene--51510); Persian etymology from *tâziyâne* via [Wiktionary mirror](https://kaweah.freedombox.rocks/kiwix/wiktionary_en_all_maxi_2023-04/tezene)
  - Ezgi = melodi: [Habertürk "nağme"](https://www.haberturk.com/ne-demek/nagme-ne-anlama-gelir); [Wikipedia "Ezgi"](https://en.wikipedia.org/wiki/Ezgi)
  - Kopuz: [TDV İslâm Ansiklopedisi](https://islamansiklopedisi.org.tr/kopuz); [Kültür ve Turizm Bakanlığı](https://ktb.gov.tr/EN-98669/kopuz.html)
  - Usul: [Wikipedia "Usul (music)"](https://www.Wikipedia.com/wiki/Usul_(music)); [CompMusic](https://compmusic.upf.edu/examples-usul-mmt)
  - Tıngır: [LanGeek dictionary](https://dictionary.langeek.co/en-TR/word/100651) (indirect)
- **Conflicts**
  - Kopuz music player: [README](https://raw.githubusercontent.com/Kopuz-org/kopuz/master/README.md); [Flathub](https://flathub.org/pl/apps/moe.kopuz.kopuz); [AUR](https://aur.archlinux.org/packages/kopuz-bin)
  - iOS "Tinla" game: [iTunes search](https://itunes.apple.com/search?term=tinla&entity=software)
- **Raw check URLs, two examples** (swap the name for the others)
  - Tezenka: [.com RDAP](https://rdap.verisign.com/com/v1/domain/tezenka.com), [.app RDAP](https://pubapi.registry.google/rdap/domain/tezenka.app), [.io RDAP](https://rdap.identitydigital.services/rdap/domain/tezenka.io), [GitHub](https://github.com/tezenka), [iTunes](https://itunes.apple.com/search?term=tezenka&entity=software), [Play](https://play.google.com/store/search?q=tezenka&c=apps)
  - Ezgora: [.com RDAP](https://rdap.verisign.com/com/v1/domain/ezgora.com), [.app RDAP](https://pubapi.registry.google/rdap/domain/ezgora.app), [.io RDAP](https://rdap.identitydigital.services/rdap/domain/ezgora.io)
- **Exact-match web searches** for Ezgora, Tezenka, Tingiro, Tunzaro, Usulka, Vimbalo, Kopuzi and Akorlu returned no product or brand (WebSearch, 2026-12-07).

**Dropped during screening:**
- **Tezene:** iOS app "Tezene"; .com and .app registered.
- **Usul:** apps and all three domains taken.
- **Kordo:** iOS "Kordo"; all three domains taken.
- **Telvo:** iOS "Telvo Talk" and "Telvo: Quit Addiction"; all three domains taken.
- **Ahenk:** used by the Pardus/Lider Ahenk agent ([GitHub](https://github.com/Pardus-LiderAhenk/ahenk)), plus several iOS "Ahenk" apps including AHENK Piano.
- **Tinio, Sesli, Mizo, Zumi, Kivra:** all three domains taken; Kivra is a Swedish app.
- **Strimzy:** too close to Strimzi, the CNCF Kafka operator ([strimzi.io](https://strimzi.io/docs/0.16.2/full.html)).
- **Tonkari:** contains *karı*, which is crude Turkish slang for "woman/wife".
- **Ezgina:** rhymes with an English anatomical word.
- **Nagmira:** "nag" is negative in English.
- **Telcik:** English speakers read it as "tel-sik", which hits the vulgar Turkish root *sik-*.
- **Ezgo:** E-Z-GO, the golf-cart brand; .com taken.
- **Tello:** the DJI/Ryze drone.

### Inferences
- English-speaking users often soften *g* before *i* or *e* (as in "ginger"). This makes **Tingiro** and **Ezgilo** ambiguous in English. Ezgora avoids the problem.
- Suffixes like *-ka*, *-o*, *-lo* and *-ra* give a Kahoot- or Duolingo-like playfulness while keeping a real Turkish root. A Turkish user hears the root, and an English user hears a neutral, pleasant coinage.
- None of the 15 contains c, ç, ş, ğ, ı or j in its Latin spelling, except the Tınla/Tinla choice, so URLs and typing are easy. For Tinla, use "Tinla" in URLs and "tınla" only in Turkish copy.

### Gaps
- **No trademark database was queried** (USPTO, EUIPO, WIPO or TÜRKPATENT). The automated access limits are documented in round 1.
- **The connotation and slang review is my own analysis.** No native-speaker panel was used.
- **Recommended check:** say each name aloud to 3 Turkish and 3 English speakers and ask "what does it make you think of?"
- **Not checked:**
  - Instagram, TikTok and X handles
  - premium or aftermarket domain pricing
  - what the Play ID `com.alisrc.kopuzname` is

## Q2: Ranking

### Takeaway
**Recommended order:**
1. Tezenka
2. Ezgora
3. Tınla/Tinla
4. Vimbalo
5. Usulka

Tezenka has the best mix of Turkish meaning (the pick, an object guitarists hold), a clean record, and easy English pronunciation (the "zen" helps). For a short 5-letter real word, Tinla is the only good one, at the cost of a `.app`-only domain and a minor iOS game with the same name.

### Cited Findings
- The evidence is the same as the Q1 table.

### Inferences
Scores run from 1 to 5, where 5 is best. They are analyst judgement, not measurement.

| Rank | Name | Brandability | Conflict risk (5 = low) | EN ease | TR ease and meaning | Total |
|---|---|---|---|---|---|---|
| 1 | Tezenka | 5 | 5 | 4 | 5 | 19 |
| 2 | Ezgora | 4 | 5 | 4 | 5 | 18 |
| 3 | Tınla/Tinla | 5 | 3 (.com and GitHub taken, iOS game) | 5 | 5 | 18 |
| 4 | Vimbalo | 4 | 5 | 5 | 3 (no meaning) | 17 |
| 5 | Usulka | 4 | 5 | 3 | 5 | 17 |
| 6 | Tingiro | 5 | 5 | 2 (g softening) | 5 | 17 |
| 7 | Kopuzi | 3 | 4 | 4 | 4 | 15 |
| 8 | Tunzaro | 3 | 5 | 4 | 3 | 15 |
| 9 | Zongalo | 4 | 4 | 4 | 3 | 15 |
| 10 | Mizrabo | 3 | 5 | 3 | 4 | 15 |
| 11 | Akorvi | 3 | 4 | 4 | 4 | 15 |
| 12 | Ezgilo | 3 | 5 | 2 | 4 | 14 |
| 13 | Tunvalo | 3 | 5 | 4 | 2 | 14 |
| 14 | Akorlu | 2 (generic in TR) | 5 | 4 | 3 | 14 |
| 15 | Kopuz | 5 | 2 (music-player conflict) | 4 | 5 | 16, ranked last because of the same-category software conflict |

### Gaps
- No user testing.

## Q3: Brand notes for the top 5

### Takeaway
All five names fit the approved dark matte system: background #121212, text #EDEBE6, single accent green #9AD1AC, no glow or neon, Geist type, lowercase wordmarks. Each one comes with a mark idea that reuses the in-app headstock tuner, which has its pegs on the left.

### Cited Findings
- No external sources. This section is design proposal work based on the palette given in the brief.

### Inferences

1. **tezenka**
   - **Tagline.** EN: "Pick it up. Play it right." TR: "Mızrabı al, doğru çal."
   - **Wordmark.** Lowercase `tezenka`, Geist Medium, #EDEBE6 on #121212.
   - **Mark.** A rounded-triangle pick outline (1.5px stroke, #EDEBE6) with a single #9AD1AC dot at its tip, as in "in tune".
   - **Favicon.** The pick alone.
   - **About line.** "From *tezene*, the Turkish word for a pick."
2. **ezgora**
   - **Tagline.** EN: "Where your first melodies meet." TR: "İlk ezgilerinin buluştuğu yer."
   - **Wordmark.** `ezgora`, with the "o" drawn as a soundhole-style ring in #9AD1AC.
   - **Favicon.** That green ring on #121212.
3. **tınla / tinla**
   - **Tagline.** EN: "Let it ring." TR: "Tınlasın."
   - **Wordmark.** `tinla` in EN and `tınla` in the TR locale. The dotless ı is a nice localisation detail.
   - **Mark.** The dot of the "i" replaced by a small #9AD1AC tuner-needle tick. The mark itself expresses "ring out".
4. **vimbalo**
   - **Tagline.** EN: "Plug in. Play daily." TR: "Tak, her gün çal."
   - **Wordmark.** `vimbalo`, Geist Semibold, tight tracking, with the "v" set slightly heavier.
   - **Mark.** Six short ivory (#EDEBE6) vertical ticks, which are the strings, with the third in #9AD1AC.
   - **Voice.** The most playful and Kahoot-like of the five.
5. **usulka**
   - **Tagline.** EN: "Keep time. Gently." TR: "Usulca, ritimde."
   - **Wordmark.** `usulka`.
   - **Mark.** Three metronome-beat dots in a row (#EDEBE6, #EDEBE6, #9AD1AC), a nod to the practice and metronome module.
   - **Caveat.** It suits the practice part best and the tuner less well.

### Gaps
- The Turkish taglines need a naturalness check by the (Turkish) creator.
- The marks are described, not drawn. Test them at 16px.
- **Final reminder:** this is a screen, not trademark clearance, and not legal advice.
