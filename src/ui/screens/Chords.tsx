import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import type { WorkerToMain } from '../../audio/protocol';
import { chordMessage, playedStrings, rowLook, scoreWord, type RowLook } from '../../controllers/chords';
import { SbsRun } from '../../controllers/sbs';
import { CHORDS, chordById } from '../../data/chords';
import { STRING_NAMES, TUNINGS } from '../../data/tunings';
import type { ChordReport } from '../../dsp/chordCheck';
import { shadowInfo } from '../../dsp/shadow';
import { lang, t, type Key } from '../../i18n';
import { fmtPct } from '../../i18n/format';
import { navigate, routeArg } from '../../state/router';
import { data, setData, setSettings, settings } from '../../state/store';
import { isMobile, politeMsg } from '../../state/ui';
import { useKeys } from '../keys';
import { chordNotes } from '../logic';
import { startMic } from '../mic';
import { FingerLegend, HandSvg } from '../components/Hand';
import { ChevronLeft, ChevronRight, MicIcon, StopIcon } from '../components/icons';
import { BigNeck, LiveNeck, neckDescription } from '../components/Neck';
import { LiveHeader, MessageBox, Segmented } from '../components/Shared';

const OPEN_IDS = CHORDS.filter((c) => c.group === 'open').map((c) => c.id);
const POWER_IDS = CHORDS.filter((c) => c.group === 'power').map((c) => c.id);
const ALL_IDS = CHORDS.map((c) => c.id);

const strName = (s: number) => STRING_NAMES[s];

export function ChordsScreen() {
  const mobile = isMobile.value;
  const st = settings.value;
  const open = (TUNINGS[st.tuning] ?? TUNINGS[0]).open;
  const id = routeArg.value && ALL_IDS.includes(routeArg.value) ? routeArg.value : 'C';
  const chord = chordById(id);
  const useAlt = st.gAlt && !!chord.alt;
  const fi = useAlt ? chord.alt! : chord.fi;
  const info = useMemo(() => shadowInfo(chord, open), [id, st.tuning]);
  const played = useMemo(() => playedStrings(chord), [id]);

  // Reports arrive ~23×/s; they go into refs and the screen redraws at 10 Hz (spec §17 UI rates).
  const liveR = useRef<ChordReport | null>(null);
  const bestR = useRef<ChordReport | null>(null);
  const onsetR = useRef<number | null>(null);
  const [sbs, setSbs] = useState<SbsRun | null>(null);
  const [, tick] = useState(0);
  const sbsRef = useRef<SbsRun | null>(null);
  sbsRef.current = sbs;
  // The worker listener lives per chord; it reads the current tuning and A4 through this ref.
  const cfgR = useRef({ id, open, a4: st.a4 });
  cfgR.current = { id, open, a4: st.a4 };
  const listening = engine.status.value === 'on';

  const configure = () => engine.send({ type: 'chord', targets: [id], open, a4: st.a4 });

  // Reset the per-chord state when the chord or tuning changes.
  useEffect(() => {
    liveR.current = null; bestR.current = null; onsetR.current = null; setSbs(null);
    configure();
    if (engine.running) engine.setMode('chord');
  }, [id, st.tuning, st.a4]);

  useEffect(() => {
    const off = engine.on((m: WorkerToMain) => {
      if (m.type === 'chord') {
        const r = m.reports[id];
        if (r) liveR.current = r;
        if (m.onsetT !== null && m.onsetT !== onsetR.current) { onsetR.current = m.onsetT; bestR.current = null; }
        if (m.best?.[id]) bestR.current = m.best[id];
        if (m.final && m.best?.[id]) {
          const score = Math.round(m.best[id].score * 100);
          const prev = data.value.chordBest[id] ?? 0;
          if (score > prev && !m.best[id].wrongChord) setData((d) => ({ ...d, chordBest: { ...d.chordBest, [id]: score } }));
        }
      } else if (m.type === 'sbs') {
        const run = sbsRef.current;
        if (!run) return;
        const next = run.onResult(m.string, m.result, m.t);
        armSbs(next);
      }
    });
    const iv = setInterval(() => {
      const run = sbsRef.current;
      if (run && run.tick(engine.now())) armSbs(run.current);
      tick((x) => x + 1);
    }, 100);
    return () => { off(); clearInterval(iv); };
  }, [id]);

  // Leaving the screen releases the mic.
  useEffect(() => () => { engine.setMode('idle'); engine.stop(); }, []);

  function armSbs(next: number) {
    const c = cfgR.current;
    if (next >= 0) { engine.send({ type: 'sbs', chord: c.id, string: next, open: c.open, a4: c.a4 }); engine.setMode('sbs'); }
    else engine.setMode('chord');
    tick((x) => x + 1);
  }

  const startListening = async () => {
    configure();
    engine.setMode('chord');
    await startMic();
  };
  const toggleListen = () => {
    if (engine.status.value === 'on' || engine.status.value === 'paused') { engine.stop(); setSbs(null); }
    else void startListening();
  };
  const toggleSbs = async () => {
    if (sbs) { setSbs(null); engine.setMode(engine.running ? 'chord' : 'idle'); return; }
    if (!engine.running) { configure(); if (!(await startMic())) return; }
    const run = new SbsRun(played, engine.now());
    setSbs(run);
    sbsRef.current = run;
    armSbs(run.current);
  };
  const go = (d: number) => {
    const i = ALL_IDS.indexOf(id);
    navigate('chords', ALL_IDS[(i + d + ALL_IDS.length) % ALL_IDS.length]);
  };

  useKeys((e) => {
    if (e.key === ' ' || e.code === 'Space') { toggleListen(); return true; }
    if (e.key === 'ArrowLeft') { go(-1); return true; }
    if (e.key === 'ArrowRight') { go(1); return true; }
    if (e.key === 's' || e.key === 'S') { void toggleSbs(); return true; }
    if (e.key === 'Escape' && sbs) { void toggleSbs(); return true; }
    return false;
  });

  // ---- derived view state ----
  const live = liveR.current, best = bestR.current, onsetT = onsetR.current;
  const now = engine.now();
  const sinceOnset = onsetT === null ? null : now - onsetT;
  const report = best ?? live;
  let looks: RowLook[];
  let levels: number[];
  let scoreText = '—', word: Key = 'notYet', wordTone: 'muted' | 'ok' | 'warn' = 'muted', scope = '';
  let msg: { title: string; body?: string; tone: 'neutral' | 'warn' | 'ok' };
  const nameOf = (s: number) => ({ n: 6 - s, name: strName(s) });

  if (sbs) {
    looks = chord.fr.map((f, s) => {
      if (f < 0) return 'skip';
      const r = sbs.results.get(s);
      return r === 'ringing' ? 'ring' : r === 'weak' || r === 'wrongFret' ? 'weak' : 'wait';
    });
    levels = chord.fr.map((_, s) => (s === sbs.current ? Math.min(1, (engine.level.value.peak || 0) * 2) : sbs.results.get(s) === 'ringing' ? 0.9 : sbs.results.get(s) ? 0.15 : 0));
    const sum = sbs.summary();
    if (sbs.results.size) {
      scoreText = fmtPct(sum.ok / sum.n);
      scope = t('scopeSbs', { ok: sum.ok, n: sum.n });
      word = sum.ok === sum.n && sbs.done ? 'clean' : 'almost';
      wordTone = word === 'clean' ? 'ok' : 'warn';
    }
    if (!sbs.done) msg = { title: t('sbsStep', { i: sbs.step, n: sbs.order.length }), body: t('sbsPrompt', nameOf(sbs.current)), tone: 'neutral' };
    else if (sum.firstBad) msg = sum.firstBad.result === 'wrongFret'
      ? { title: t('wrongFret', nameOf(sum.firstBad.string)), body: t('mutedBody'), tone: 'warn' }
      : { title: t('mutedTitle', nameOf(sum.firstBad.string)), body: t('mutedBody'), tone: 'warn' };
    else msg = { title: t('sbsDoneOk'), body: t('sbsDoneBody'), tone: 'ok' };
  } else {
    const fresh = listening && sinceOnset !== null && sinceOnset <= 3 ? report : null;
    looks = chord.fr.map((f, s) => rowLook(fresh?.strings.find((x) => x.string === s)?.state, f >= 0));
    levels = chord.fr.map((_, s) => (listening ? live?.strings.find((x) => x.string === s)?.level ?? 0 : 0));
    const sw = scoreWord(fresh);
    word = sw.word; wordTone = sw.tone;
    if (fresh?.heard) { scoreText = fmtPct(fresh.score); scope = t('scope', { ok: fresh.ok, n: fresh.checkable }); }
    const m = chordMessage({ listening, sinceOnsetS: sinceOnset, report: fresh, checkable: info.checkable });
    const tone = m.tone;
    switch (m.kind) {
      case 'wait': msg = { title: t('waitTitle'), body: t('waitBody'), tone }; break;
      case 'again': msg = { title: t('againTitle'), body: t('againBody'), tone }; break;
      case 'silent': msg = { title: t('silentTitle', nameOf(m.string!)), body: t('silentBody'), tone }; break;
      case 'wrong': msg = { title: t('wrongTitle'), body: t('wrongBody'), tone }; break;
      case 'muted': msg = { title: t('mutedTitle', nameOf(m.string!)), body: t('mutedBody'), tone }; break;
      default: msg = { title: t('cleanTitle'), body: t('cleanBody'), tone };
    }
  }

  // Announce message changes for screen readers (throttled by content change only).
  const lastMsg = useRef('');
  useEffect(() => {
    const text = msg.title;
    if (listening && text !== lastMsg.current) { lastMsg.current = text; politeMsg.value = text; }
  });

  const shadowList = info.shadowed.map((x) => 6 - x.string).sort((a, b) => a - b).join(', ');
  const shadowLine = !sbs && info.shadowed.length ? t(info.shadowed.length === 1 ? 'shadowOne' : 'shadowMany', { list: shadowList }) : '';
  const full = chord.name[lang.value];
  const notes = chordNotes(chord, open);
  const wordColor = wordTone === 'ok' ? 'var(--ok)' : wordTone === 'warn' ? 'var(--warn)' : 'var(--text-3)';
  const cta = listening ? t('stopListening') : t('startListening');

  const picker = (ids: string[], pill: boolean) => ids.map((c) => {
    const on = c === id;
    return (
      <button key={c} type="button" aria-pressed={on ? 'true' : 'false'} class="chip-opt" onClick={() => navigate('chords', c)}
        style={pill
          ? { flexShrink: 0, minWidth: '48px', height: '44px', padding: '0 12px', borderRadius: '99px', border: 0, background: on ? 'var(--text)' : 'var(--surface-1)', color: on ? 'var(--bg)' : 'var(--text)', fontWeight: 600, fontSize: '15px' }
          : { height: '44px', borderRadius: '10px', border: 0, background: on ? 'var(--text)' : 'var(--surface-3)', color: on ? 'var(--bg)' : 'var(--text)', fontWeight: 600, fontSize: '16px' }}>{c}</button>
    );
  });
  const fingering = chord.alt && (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('fingering')}</span>
      <Segmented label={t('fingering')} mono small value={useAlt ? 1 : 0} onChange={(v) => setSettings({ gAlt: v === 1 })}
        options={[{ value: 0, label: chord.fi.filter((x) => x).join('·') }, { value: 1, label: chord.alt.filter((x) => x).join('·') }]} />
      <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('altHint')}</span>
    </div>
  );
  const roundBtn = (d: number) => (
    <button type="button" class="round-btn" aria-label={t(d < 0 ? 'prevChord' : 'nextChord')} onClick={() => go(d)}
      style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: '99px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {d < 0 ? <ChevronLeft /> : <ChevronRight />}
    </button>
  );
  const fnumBtn = (
    <button type="button" aria-pressed={st.fingerNumbers ? 'true' : 'false'} class="btn-secondary" onClick={() => setSettings({ fingerNumbers: !st.fingerNumbers })}
      style={{ flexShrink: 0, minHeight: '44px', padding: '0 12px', borderRadius: '99px', fontSize: '12px', fontWeight: 500 }}>
      {st.fingerNumbers ? t('fnumOn') : t('fnumOff')}
    </button>
  );
  const desc = <p class="sr-only">{neckDescription(chord, fi, full)}</p>;
  const liveSize = mobile ? 'chordsMobile' : 'chords';
  const sbsCur = sbs && !sbs.done ? sbs.current : -1;

  if (mobile) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '12px' }}>
        <div style={{ padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
            <h1 style={{ fontSize: '44px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{chord.id}</h1>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '14px', fontWeight: 500 }}>{full}</span>
              <span class="mono" style={{ fontSize: '12px', color: 'var(--text-3)' }}>{notes}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>{roundBtn(-1)}{roundBtn(1)}</div>
        </div>
        {fingering && <div style={{ padding: '0 16px' }}>{fingering}</div>}
        <div class="scroll-x" style={{ display: 'flex', gap: '6px', padding: '0 16px' }} role="group" aria-label={t('navChords')}>{picker([...OPEN_IDS, ...POWER_IDS], true)}</div>
        <section style={{ margin: '0 16px', padding: '12px', borderRadius: '20px', background: 'var(--surface-1)', display: 'flex', flexDirection: 'column' }}>
          {desc}
          <BigNeck chord={chord} fi={fi} nums={st.fingerNumbers} mobile />
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
            <HandSvg w={44} h={66} id="skinM" />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px 12px', fontSize: '13px', fontWeight: 500 }}>
              <FingerLegend dot={12} gap="6px" />
              <span style={{ gridColumn: 'span 2', fontSize: '12px', fontWeight: 400, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>○ {t('openStr')} · × {t('mute')} · {fnumBtn}</span>
            </div>
          </div>
        </section>
        <section aria-label={t('live')} style={{ margin: '0 16px', padding: '12px', borderRadius: '20px', background: 'var(--surface-1)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <LiveHeader label={t('live')} on={listening} onLabel={t('liveOn')} offLabel={t('liveOff')} small />
          <LiveNeck chord={chord} looks={looks} levels={levels} current={sbsCur} size={liveSize} />
          <div role="status" aria-live="polite" style={{ fontSize: '13px', fontWeight: 600, color: msg.tone === 'warn' ? 'var(--warn)' : msg.tone === 'ok' ? 'var(--ok)' : 'var(--text)' }}>{msg.title}</div>
          {scope && <div class="mono" style={{ fontSize: '11px', color: 'var(--text-3)', marginTop: '-6px' }}>{scope}{info.shadowed.length ? <> · <span style={{ color: 'var(--text)' }}>≈</span> {t('lgShadow')}</> : null}</div>}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', minWidth: '88px' }}><span style={{ fontSize: '28px', fontWeight: 600, letterSpacing: '-0.03em' }}>{scoreText}</span><span style={{ fontSize: '12px', color: wordColor }}>{t(word)}</span></div>
            <button type="button" aria-label={`1·6 ${sbs ? t('sbsBack') : t('sbsBtn')}`} aria-pressed={sbs ? 'true' : 'false'} onClick={() => void toggleSbs()} class="mono btn-ghost"
              style={{ flexShrink: 0, width: '44px', height: '44px', borderRadius: '12px', border: `1px solid ${sbs ? 'var(--text)' : 'var(--fret-wire)'}`, fontSize: '11px', fontWeight: 700, lineHeight: 1.1 }}>1·6</button>
            <button type="button" class="btn-primary" onClick={toggleListen} style={{ flex: 1, minHeight: '44px', borderRadius: '12px', fontSize: '14px' }}>{cta}</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div class="cols">
      <aside class="panel aside-l" aria-label={t('navChords')} style={{ width: '196px', flexShrink: 0, padding: '22px 18px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 600 }}>{t('openChords')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))', gap: '6px' }}>{picker(OPEN_IDS, false)}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 600 }}>{t('powerChords')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))', gap: '6px' }}>{picker(POWER_IDS, false)}</div>
        </div>
        <div style={{ marginTop: 'auto', fontSize: '13px', lineHeight: 1.5, color: 'var(--text-3)' }}>{t('barre')}</div>
      </aside>

      <section class="panel" style={{ flex: 1, minWidth: 0, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {roundBtn(-1)}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '14px' }}>
            <h1 style={{ fontSize: '56px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{chord.id}</h1>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div style={{ fontSize: '16px', fontWeight: 500 }}>{full}</div>
              <div class="mono" style={{ fontSize: '13px', color: 'var(--text-3)' }}>{notes}</div>
              {fingering}
            </div>
          </div>
          {roundBtn(1)}
        </div>
        {desc}
        <BigNeck chord={chord} fi={fi} nums={st.fingerNumbers} mobile={false} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', padding: '12px 16px', borderRadius: '16px', background: 'var(--surface-2)' }}>
          <HandSvg w={92} h={138} id="skin" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', fontSize: '14px', fontWeight: 500 }}><FingerLegend /></div>
            <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--text-2)' }}>{t('handNote')} <b style={{ color: 'var(--text)' }}>○</b> {t('openStr')} · <b style={{ color: 'var(--text)' }}>×</b> {t('mute')}</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}><span style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('orient')}</span>{fnumBtn}</div>
          </div>
        </div>
      </section>

      <aside class="panel aside-r" aria-label={t('live')} style={{ width: '316px', flexShrink: 0, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('match')}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
            <div style={{ fontSize: '52px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{scoreText}</div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: wordColor }}>{t(word)}</div>
          </div>
          {scope && <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)' }}>{scope}</div>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <LiveHeader label={t('live')} on={listening} onLabel={t('liveOn')} offLabel={t('liveOff')} />
          <LiveNeck chord={chord} looks={looks} levels={levels} current={sbsCur} size={liveSize} />
        </div>
        <div aria-hidden="true" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: '-8px', fontSize: '11px', color: 'var(--text-3)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '10px', height: '10px', borderRadius: '99px', background: 'var(--ok)' }} />{t('lgRing')}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '10px', height: '10px', borderRadius: '99px', border: '2px solid var(--warn)' }} />{t('lgWeak')}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '10px', height: '10px', borderRadius: '99px', border: '2px dashed var(--idle)' }} />{t('lgWait')}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '12px', height: '12px', borderRadius: '99px', border: '2px dotted var(--text-3)', fontSize: '8px', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>≈</span>{t('lgShadow')}</span>
        </div>
        <MessageBox title={msg.title} body={msg.body} tone={msg.tone} />
        {shadowLine && <div style={{ fontSize: '12px', lineHeight: 1.45, color: 'var(--text-3)', marginTop: '-8px' }}>{shadowLine}</div>}
        <button type="button" class="btn-ghost" aria-pressed={sbs ? 'true' : 'false'} onClick={() => void toggleSbs()}
          style={{ minHeight: '44px', borderRadius: '12px', border: `1px solid ${sbs ? 'var(--text)' : 'var(--fret-wire)'}`, fontSize: '14px', fontWeight: 600 }}>{sbs ? t('sbsBack') : t('sbsBtn')}</button>
        <button type="button" class="btn-primary" onClick={toggleListen}
          style={{ marginTop: 'auto', minHeight: '52px', borderRadius: '14px', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
          {listening ? <StopIcon /> : <MicIcon />}{cta}
        </button>
        <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)', textAlign: 'center' }}>{t('chordKeys')}</div>
      </aside>
    </div>
  );
}
