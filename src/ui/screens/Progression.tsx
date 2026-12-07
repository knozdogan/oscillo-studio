import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import { clampBpm, heardTime, Metronome, type Beat } from '../../audio/metronome';
import type { WorkerToMain } from '../../audio/protocol';
import { rowLook } from '../../controllers/chords';
import { ProgressionDrill, type BarResult } from '../../controllers/progression';
import { chordById, PROGRESSIONS } from '../../data/chords';
import { TUNINGS } from '../../data/tunings';
import type { ChordReport } from '../../dsp/chordCheck';
import { lang, t, type Key } from '../../i18n';
import { data, setData, setSettings, settings } from '../../state/store';
import { recordSession } from '../../store/storage';
import { isMobile, politeMsg } from '../../state/ui';
import { useKeys } from '../keys';
import { startMic } from '../mic';
import { beatAt, countInNumber, DrillsAside, DrillTabs } from '../components/Drills';
import { StartGuard } from '../logic';
import { PauseIcon, PlayIcon } from '../components/icons';
import { LiveNeck, MiniNeck, NextDots } from '../components/Neck';
import { CountIn, LiveHeader, MetronomeBox } from '../components/Shared';

const RESULT_KEY: Record<BarResult, Key> = { clean: 'barClean', late: 'barLate', early: 'barEarly', missed: 'barMissed', wrong: 'barWrong' };
export const progKey = (i: number) => `prog-${i}`;

type Phase = 'idle' | 'running' | 'paused';

export function ProgressionScreen() {
  const mobile = isMobile.value;
  const st = settings.value;
  const open = (TUNINGS[st.tuning] ?? TUNINGS[0]).open;
  const [idx, setIdx] = useState(0);
  const prog = PROGRESSIONS[idx];
  const targets = useMemo(() => [...new Set(prog.chords)], [idx]);
  const latency = st.latencyMs ?? 0;
  const drill = useMemo(() => new ProgressionDrill(prog.chords, latency), [idx]);
  const [phase, setPhase] = useState<Phase>('idle');
  const reportR = useRef<Record<string, ChordReport>>({});
  const [, rerender] = useState(0);
  const metro = useRef<Metronome | null>(null);
  const beats = useRef<Beat[]>([]);
  const drillRef = useRef(drill);
  const idxRef = useRef(idx);
  drillRef.current = drill;
  idxRef.current = idx;
  const starting = useRef(new StartGuard());
  const alive = useRef(true);

  useEffect(() => { drill.setLatency(latency); }, [latency]);

  const stopAudio = () => { metro.current?.stop(); metro.current = null; };

  /** Saves the finished part of the session (on leaving, or switching progression). */
  const record = (d: ProgressionDrill, i: number) => {
    d.dropPending();
    const s = d.stats();
    if (!s.judged) return;
    const r = recordSession(data.value, { drill: 'progression', key: progKey(i), count: s.clean, judged: s.judged, medianOffsetMs: s.medianOffsetMs, bpm: settings.value.bpm });
    setData(() => r.data);
  };

  useEffect(() => {
    const off = engine.on((m: WorkerToMain) => {
      const d = drillRef.current;
      if (m.type === 'onset') d.onOnset(m.t);
      else if (m.type === 'chord') { reportR.current = m.reports; d.onReports(m.t, m.reports); }
    });
    const iv = setInterval(() => {
      const judged = drillRef.current.tick(engine.now());
      for (const b of judged) politeMsg.value = `${b.chord}: ${t(RESULT_KEY[b.result!])}`;
      rerender((x) => x + 1);
    }, 100);
    return () => { off(); clearInterval(iv); };
  }, []);

  useEffect(() => () => { alive.current = false; stopAudio(); record(drillRef.current, idxRef.current); engine.setMode('idle'); engine.stop(); }, []);

  useEffect(() => { engine.send({ type: 'chord', targets, open, a4: st.a4 }); }, [idx, st.tuning, st.a4]);

  const begin = () => starting.current.run(async () => {
    const ctx = engine.ensureContext();
    engine.send({ type: 'chord', targets, open, a4: st.a4 });
    engine.setMode('chord');
    if (!(await startMic()) || !alive.current) return;
    stopAudio(); // never leave a running metronome behind
    beats.current = [];
    const m = new Metronome(ctx, { bpm: st.bpm, click: st.clickSound, mobile });
    m.onBeat((b) => {
      beats.current.push(b);
      if (beats.current.length > 16) beats.current.shift();
      drillRef.current.onBeat(b);
    });
    metro.current = m;
    m.start(1);
    setPhase('running');
  });

  const pause = () => { stopAudio(); drill.dropPending(); setPhase('paused'); };
  const toggle = () => { if (phase === 'running') pause(); else void begin(); };
  const setBpm = (b: number) => { const v = clampBpm(b); setSettings({ bpm: v }); metro.current?.setBpm(v); };
  const pick = (k: number) => {
    if (k === idx) return;
    stopAudio();
    record(drill, idx);
    if (engine.active) { engine.setMode('idle'); engine.stop(); }
    setPhase('idle');
    reportR.current = {};
    setIdx(k);
  };

  useKeys((e) => {
    if (e.key === ' ' || e.code === 'Space') { toggle(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { pick((idx + (e.key === 'ArrowRight' ? 1 : -1) + PROGRESSIONS.length) % PROGRESSIONS.length); return true; }
    if (e.key === 'ArrowUp') { setBpm(st.bpm + (e.shiftKey ? 1 : 5)); return true; }
    if (e.key === 'ArrowDown') { setBpm(st.bpm - (e.shiftKey ? 1 : 5)); return true; }
    return false;
  });

  // ---- derived view ----
  const ctx = engine.ctx;
  const heard = ctx ? heardTime(ctx) : 0;
  const hb = phase === 'running' ? beatAt(beats.current, heard) : null;
  const counting = phase === 'running' && (!hb || hb.countIn);
  const cin = countInNumber(hb);
  const n = prog.chords.length;
  const cur = phase === 'running' && hb && !hb.countIn ? drill.barAt(heard) : -1;
  const curPos = cur >= 0 ? cur % n : -1;
  const loopStart = cur >= 0 ? cur - curPos : Math.floor(drill.bars.length / n) * n;
  const loop = cur >= 0 ? Math.floor(cur / n) + 1 : Math.floor(drill.bars.length / n) + 1;
  const nextPos = cur >= 0 ? (curPos + 1) % n : drill.bars.length % n;
  const nowName = prog.chords[cur >= 0 ? curPos : nextPos];
  const nextName = prog.chords[((cur >= 0 ? curPos : nextPos) + 1) % n];
  const beatIdx = hb && !hb.countIn ? hb.beatInBar : -1;
  const stats = drill.stats();
  const timed = drill.bars.some((b) => b.result && b.offsetMs !== null);
  const timingWord = !timed ? '—' : stats.timing === 'onBeat' ? t('onBeat') : stats.timing === 'late' ? t('late') : t('early');
  const timingColor = !timed ? 'var(--text-3)' : stats.timing === 'onBeat' ? 'var(--ok)' : 'var(--warn)';
  const tipLine = t(stats.tip.key, { chord: stats.tip.chord });
  const listening = engine.status.value === 'on' && phase === 'running';
  const nowC = chordById(nowName), nextC = chordById(nextName);
  const live = reportR.current[nowName];
  const looks = nowC.fr.map((f, s) => {
    const l = rowLook(listening ? live?.strings.find((x) => x.string === s)?.state : undefined, f >= 0);
    return l === 'ring' || l === 'likely' ? 'ring' : l === 'skip' || l === 'extra' ? 'skip' : 'wait';
  });
  const levels = nowC.fr.map((_, s) => (listening ? live?.strings.find((x) => x.string === s)?.level ?? 0 : 0));
  const cta = phase === 'running' ? t('pause') : phase === 'paused' ? t('resume') : t('start');
  const progLabel = prog.chords.join('  –  ');

  const bars = prog.chords.map((name, k) => {
    const isCur = k === curPos, past = cur >= 0 && k < curPos;
    const bar = past ? drill.bars[loopStart + k] : undefined;
    const res = bar?.result ?? null;
    const state = isCur ? t('playing') : past ? (res ? t(RESULT_KEY[res]) : '') : k === nextPos ? t('upNext') : '';
    const stateColor = isCur ? 'var(--text)' : past ? (res === 'clean' ? 'var(--ok)' : 'var(--warn)') : 'var(--text-3)';
    return { name, isCur, past, state, stateColor };
  });

  const calPrompt = st.latencyMs === null && (
    <div style={{ display: 'flex', flexDirection: mobile ? 'row' : 'column', alignItems: mobile ? 'center' : 'stretch', gap: '10px', padding: '10px 12px', borderRadius: '12px', background: 'var(--surface-3)', fontSize: '13px', lineHeight: 1.45 }}>
      <span style={{ flex: 1, color: 'var(--text-2)' }}>{t('calNeeded')}</span>
      <a href="#/settings/timing" class="btn-secondary" style={{ flexShrink: 0, justifyContent: 'center', minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid var(--fret-wire)', color: 'var(--text)', fontWeight: 600, display: 'flex', alignItems: 'center' }}>{t('calibrateNow')}</a>
    </div>
  );
  const barTimeline = (
    <ol aria-label={progLabel} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: mobile ? '6px' : '10px' }}>
      {bars.map((b, k) => (
        <li key={k} aria-current={b.isCur ? 'step' : undefined} style={{ borderRadius: mobile ? '12px' : '16px', padding: mobile ? '8px' : '14px', background: b.isCur ? 'var(--surface-2)' : 'transparent', border: `2px solid ${b.isCur ? 'var(--text)' : 'var(--surface-sel)'}`, display: 'flex', flexDirection: 'column', gap: mobile ? '6px' : '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px' }}>
            <span style={{ fontSize: mobile ? '20px' : '30px', fontWeight: 600, letterSpacing: '-0.03em', color: b.isCur || b.past ? 'var(--text)' : 'var(--text-3)' }}>{b.name}</span>
            <span style={{ fontSize: mobile ? '10px' : '12px', fontWeight: 600, color: b.stateColor }}>{b.state}</span>
          </div>
          <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: mobile ? '3px' : '5px' }}>
            {[0, 1, 2, 3].map((q) => {
              const fill = b.past || (b.isCur && q <= beatIdx);
              return <div key={q} style={{ height: mobile ? '6px' : '8px', borderRadius: '99px', background: fill ? (b.isCur && q === beatIdx ? 'var(--text)' : 'var(--fret-wire)') : 'transparent', border: fill ? 'none' : '1px solid var(--fret-wire)' }} />;
            })}
          </div>
        </li>
      ))}
    </ol>
  );
  const countIn = counting && <CountIn n={cin} mobile={mobile} />;
  const progButtons = PROGRESSIONS.map((p, k) => {
    const on = k === idx;
    return mobile ? (
      <button key={k} type="button" aria-pressed={on ? 'true' : 'false'} class="chip-opt" onClick={() => pick(k)}
        style={{ flexShrink: 0, height: '44px', padding: '0 14px', borderRadius: '99px', border: '1px solid var(--surface-sel)', background: on ? 'var(--surface-sel)' : 'transparent', color: 'var(--text)', fontSize: '14px', fontWeight: 600 }}>{p.chords.join(' – ')}</button>
    ) : (
      <button key={k} type="button" aria-pressed={on ? 'true' : 'false'} class="chip-opt" onClick={() => pick(k)}
        style={{ textAlign: 'left', minHeight: '48px', border: 0, borderRadius: '10px', padding: '6px 12px', background: on ? 'var(--surface-sel)' : 'transparent', color: 'var(--text)' }}>
        <div style={{ fontSize: '14px', fontWeight: 600 }}>{p.chords.join(' – ')}</div>
        <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t(p.style)}</div>
      </button>
    );
  });
  const liveHead = <LiveHeader label={`${t('liveShort')} · ${nowName}`} on={listening} onLabel={t('liveOn')} offLabel={t('paused')} small={mobile} />;

  if (mobile) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '12px' }}>
        <DrillTabs active="progression" />
        <div class="scroll-x" role="group" aria-label={t('progs')} style={{ display: 'flex', gap: '6px', padding: '0 16px' }}>{progButtons}</div>
        <section style={{ margin: '0 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h1 class="sr-only">{t('d2')} · {progLabel}</h1>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-3)' }}>
            <span>{t(prog.style)}</span>
            <span>{t('loop')} <b style={{ color: 'var(--text)' }}>{loop}</b> · {t('cleanBars')} <b style={{ color: 'var(--text)' }}>{stats.clean}/{stats.judged}</b></span>
          </div>
          {countIn}
          {barTimeline}
        </section>
        <section style={{ margin: '0 16px', padding: '12px', borderRadius: '20px', background: 'var(--surface-2)', border: '2px solid var(--text)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--ok)' }}>{t('now')}</span>
            <span style={{ fontSize: '36px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{nowC.id}</span>
            <span style={{ fontSize: '13px', color: 'var(--text-3)' }}>{nowC.name[lang.value]}</span>
          </div>
          <MiniNeck chord={nowC} mobile />
        </section>
        <section style={{ margin: '0 16px', padding: '10px 14px', borderRadius: '16px', border: '1px solid var(--surface-sel)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-3)' }}>{t('next')}</span>
            <span style={{ fontSize: '24px', fontWeight: 600, letterSpacing: '-0.03em' }}>{nextC.id}</span>
            <span style={{ fontSize: '13px', color: 'var(--text-3)' }}>{nextC.name[lang.value]}</span>
          </div>
          <NextDots chord={nextC} />
        </section>
        <section style={{ margin: '0 16px', padding: '10px 12px', borderRadius: '16px', background: 'var(--surface-1)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {liveHead}
          <LiveNeck chord={nowC} looks={looks} levels={levels} size="practiceMobile" />
        </section>
        {calPrompt && <div style={{ margin: '0 16px' }}>{calPrompt}</div>}
        <div style={{ margin: '0 16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-2)' }}>
          <span style={{ fontWeight: 600, color: timingColor, flexShrink: 0 }}>{timingWord}</span>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={tipLine}>{tipLine}</span>
        </div>
        <div style={{ margin: '0 16px', display: 'flex', gap: '8px' }}>
          <MetronomeBox bpm={st.bpm} onChange={setBpm} mobile />
          <button type="button" class="btn-primary" onClick={toggle} style={{ flex: 1, minHeight: '52px', borderRadius: '12px', fontSize: '15px' }}>{cta}</button>
        </div>
      </div>
    );
  }

  return (
    <div class="cols">
      <DrillsAside active="progression">
        <div role="group" aria-label={t('progs')} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h2 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 600, padding: '0 4px' }}>{t('progs')}</h2>
          {progButtons}
        </div>
      </DrillsAside>

      <section class="panel" style={{ flex: 1, minWidth: 0, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('d2')} · {t(prog.style)}</div>
            <h1 style={{ fontSize: '30px', fontWeight: 600, letterSpacing: '-0.03em' }}>{progLabel}</h1>
          </div>
          <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: 'var(--text-3)', paddingBottom: '6px' }}>
            <span>{t('beatsPer')} <b style={{ color: 'var(--text)' }}>4</b></span>
            <span>{t('loop')} <b style={{ color: 'var(--text)' }}>{loop}</b></span>
          </div>
        </div>
        {countIn}
        {barTimeline}
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '14px' }}>
          <div style={{ borderRadius: '18px', padding: '14px', background: 'var(--surface-2)', border: '2px solid var(--text)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--ok)' }}>{t('now')}</span>
              <span style={{ fontSize: '36px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{nowC.id}</span>
              <span style={{ fontSize: '14px', color: 'var(--text-3)' }}>{nowC.name[lang.value]}</span>
            </div>
            <MiniNeck chord={nowC} mobile={false} />
          </div>
          <div style={{ borderRadius: '18px', padding: '14px', border: '2px solid var(--surface-sel)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-3)' }}>{t('next')}</span>
              <span style={{ fontSize: '28px', fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1 }}>{nextC.id}</span>
            </div>
            <MiniNeck chord={nextC} mobile={false} dim />
          </div>
        </div>
      </section>

      <aside class="panel aside-r" style={{ width: '300px', flexShrink: 0, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {liveHead}
          <LiveNeck chord={nowC} looks={looks} levels={levels} size="practice" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h2 style={{ fontSize: '13px', color: 'var(--text-3)', fontWeight: 400 }}>{t('session')}</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{ flex: 1, padding: '10px 12px', borderRadius: '12px', background: 'var(--surface-3)' }}><div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('cleanBars')}</div><div style={{ fontSize: '22px', fontWeight: 600 }}>{stats.clean}<span style={{ fontSize: '14px', color: 'var(--text-3)' }}> / {stats.judged}</span></div></div>
            <div style={{ flex: 1, padding: '10px 12px', borderRadius: '12px', background: 'var(--surface-3)' }}><div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('timing')}</div><div style={{ fontSize: '16px', fontWeight: 600, color: timingColor, marginTop: '4px' }}>{timingWord}</div></div>
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--text-2)' }}>{tipLine}</div>
          {calPrompt}
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <MetronomeBox bpm={st.bpm} onChange={setBpm} mobile={false} />
          <button type="button" class="btn-primary" onClick={toggle} style={{ minHeight: '56px', borderRadius: '14px', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            {phase === 'running' ? <PauseIcon /> : <PlayIcon />}{cta}
          </button>
          <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)', textAlign: 'center' }}>{t('practiceKeys')}</div>
        </div>
      </aside>
    </div>
  );
}
