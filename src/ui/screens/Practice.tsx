import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import { clampBpm, heardTime, Metronome, type Beat } from '../../audio/metronome';
import type { WorkerToMain } from '../../audio/protocol';
import { ChangesDrill } from '../../controllers/changes';
import { rowLook } from '../../controllers/chords';
import { chordById, PAIRS } from '../../data/chords';
import { TUNINGS } from '../../data/tunings';
import type { ChordReport } from '../../dsp/chordCheck';
import { lang, t } from '../../i18n';
import { data, setData, setSettings, settings } from '../../state/store';
import { currentStreak, recordSession } from '../../store/storage';
import { isMobile, politeMsg } from '../../state/ui';
import { useKeys } from '../keys';
import { startMic } from '../mic';
import { beatAt, clock, countInNumber, DrillsAside, DrillTabs } from '../components/Drills';
import { StartGuard } from '../logic';
import { CheckIcon, PauseIcon, PlayIcon } from '../components/icons';
import { LiveNeck, MiniNeck, NextDots } from '../components/Neck';
import { CountIn, LiveHeader, MetronomeBox } from '../components/Shared';

export const pairKey = (p: [string, string]) => `${p[0]}-${p[1]}`;
const pairLabel = (p: [string, string]) => `${p[0]} ↔ ${p[1]}`;
type Summary = { count: number; prev: number | undefined; newBest: boolean };

export function PracticeScreen() {
  const mobile = isMobile.value;
  const st = settings.value;
  const open = (TUNINGS[st.tuning] ?? TUNINGS[0]).open;
  const [pairIdx, setPairIdx] = useState(0);
  const pair = PAIRS[pairIdx];
  const key = pairKey(pair);
  const drill = useMemo(() => new ChangesDrill(pair), [pairIdx]);
  const [, rerender] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const reportR = useRef<Record<string, ChordReport>>({});
  const metro = useRef<Metronome | null>(null);
  const beats = useRef<Beat[]>([]);
  const drillRef = useRef(drill);
  drillRef.current = drill;
  const starting = useRef(new StartGuard());
  const alive = useRef(true);

  const stopAudio = () => { metro.current?.stop(); metro.current = null; };

  // Worker events → drill.
  useEffect(() => {
    const off = engine.on((m: WorkerToMain) => {
      const d = drillRef.current;
      if (m.type === 'onset') d.onOnset(m.t);
      else if (m.type === 'chord') {
        reportR.current = m.reports;
        if (d.onReports(m.t, m.reports)) politeMsg.value = String(d.count);
      }
    });
    const iv = setInterval(() => {
      const d = drillRef.current;
      if (d.tick(engine.now()) === 'done') finish(d);
      rerender((x) => x + 1);
    }, 100);
    return () => { off(); clearInterval(iv); };
  }, []);

  // Leaving the screen ends the drill and releases the mic.
  useEffect(() => () => { alive.current = false; stopAudio(); engine.setMode('idle'); engine.stop(); }, []);

  // A new pair resets everything.
  useEffect(() => { stopAudio(); if (engine.active) { engine.setMode('idle'); engine.stop(); } setSummary(null); reportR.current = {}; engine.send({ type: 'chord', targets: pair, open, a4: st.a4 }); }, [pairIdx, st.tuning, st.a4]);

  function finish(d: ChangesDrill) {
    stopAudio();
    const prev = data.value.bests[pairKey(d.pair)];
    const r = recordSession(data.value, { drill: 'changes', key: pairKey(d.pair), count: d.count });
    setData(() => r.data);
    setSummary({ count: d.count, prev, newBest: r.newBest });
    politeMsg.value = `${t('timeUp')}. ${d.count} ${t('cleanChanges')}`;
    engine.setMode('idle');
    engine.stop();
  }

  const begin = () => starting.current.run(async () => {
    const ctx = engine.ensureContext();
    engine.send({ type: 'chord', targets: pair, open, a4: st.a4 });
    engine.setMode('chord');
    if (!(await startMic()) || !alive.current) return;
    stopAudio(); // never leave a running metronome behind
    setSummary(null);
    beats.current = [];
    const m = new Metronome(ctx, { bpm: st.bpm, click: st.clickSound, mobile });
    m.onBeat((b) => { beats.current.push(b); if (beats.current.length > 16) beats.current.shift(); });
    metro.current = m;
    m.start(1);
    // From the grid, not from beats.current: on desktop the first click is not booked yet (lookahead).
    drill.start(m.grid.countInEnd);
    rerender((x) => x + 1);
  });

  const toggle = () => {
    if (drill.phase === 'running' || drill.phase === 'countIn') { drill.pause(engine.now()); stopAudio(); rerender((x) => x + 1); }
    else void begin();
  };
  const setBpm = (b: number) => { const v = clampBpm(b); setSettings({ bpm: v }); metro.current?.setBpm(v); };
  const pick = (k: number) => { if (k !== pairIdx) { drill.pause(engine.now()); setPairIdx(k); } };

  useKeys((e) => {
    if (e.key === ' ' || e.code === 'Space') { toggle(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { pick((pairIdx + (e.key === 'ArrowRight' ? 1 : -1) + PAIRS.length) % PAIRS.length); return true; }
    if (e.key === 'ArrowUp') { setBpm(st.bpm + (e.shiftKey ? 1 : 5)); return true; }
    if (e.key === 'ArrowDown') { setBpm(st.bpm - (e.shiftKey ? 1 : 5)); return true; }
    return false;
  });

  const now = engine.now();
  const phase = drill.phase;
  const running = phase === 'running' || phase === 'countIn';
  const ctx = engine.ctx;
  const heard = ctx ? heardTime(ctx) : 0;
  const cin = phase === 'countIn' ? countInNumber(beatAt(beats.current, heard)) : 0;
  const best = data.value.bests[key];
  const first = best === undefined;
  const remaining = drill.remaining(now);
  const behind = first ? '' : drill.ahead(best, now) ? t('ahead') : t('behind', { n: Math.max(1, best - drill.count) });
  const progress = Math.round(100 * (1 - remaining / drill.duration));
  const nowC = chordById(drill.now), nextC = chordById(drill.next);
  const live = reportR.current[drill.now];
  const listening = engine.status.value === 'on' && running;
  const looks = nowC.fr.map((f, s) => {
    const l = rowLook(listening ? live?.strings.find((x) => x.string === s)?.state : undefined, f >= 0);
    return l === 'ring' || l === 'likely' ? 'ring' : l === 'skip' || l === 'extra' ? 'skip' : 'wait';
  });
  const levels = nowC.fr.map((_, s) => (listening ? live?.strings.find((x) => x.string === s)?.level ?? 0 : 0));
  const done = phase === 'done' && summary;
  const cta = running ? t('pause') : phase === 'done' ? t('again') : phase === 'paused' ? t('resume') : t('start60');
  const sessions = data.value.sessions.filter((x) => x.key === key && x.drill === 'changes').slice(-7);
  const mx = Math.max(1, ...sessions.map((x) => x.count));
  const streak = currentStreak(data.value);
  const streakText = streak === 0 ? t('streakStart') : streak === 1 ? t('oneDay') : t('days', { n: streak });
  const sumTitle = summary && (summary.newBest || summary.prev === undefined) ? t('newBest') : t('timeUp');
  const sumBody = !summary ? '' : summary.prev === undefined ? t('firstBest') : summary.newBest ? t('newBestBody', { n: summary.count - summary.prev }) : t('noBest', { n: summary.prev });
  const nextPair = () => { setPairIdx((pairIdx + 1) % PAIRS.length); };

  const summaryCard = done && (
    <div role="status" style={{ margin: mobile ? '0 16px' : 0, borderRadius: '18px', padding: mobile ? '16px' : '24px', background: 'var(--surface-2)', border: '2px solid var(--text)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.06em', color: sumTitle === t('newBest') ? 'var(--ok)' : 'var(--text)' }}>{sumTitle}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}><span style={{ fontSize: mobile ? '54px' : '88px', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.9 }}>{summary.count}</span><span style={{ fontSize: '15px', color: 'var(--text-2)' }}>{t('cleanChanges')} · {pairLabel(pair)}</span></div>
      <div style={{ fontSize: '14px', lineHeight: 1.5, color: 'var(--text-2)' }}>{sumBody}</div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="button" class="btn-primary" onClick={() => void begin()} style={{ flex: 1, minHeight: '48px', borderRadius: '12px', fontSize: '15px' }}>{t('again')}</button>
        <button type="button" class="btn-secondary" onClick={nextPair} style={{ flex: 1, minHeight: '48px', borderRadius: '12px', fontSize: '15px' }}>{t('nextPair')}</button>
      </div>
    </div>
  );
  const countIn = phase === 'countIn' && <div style={{ margin: mobile ? '0 16px' : 0 }}><CountIn n={cin} mobile={mobile} /></div>;
  const pairButtons = PAIRS.map((p, k) => {
    const on = k === pairIdx, b = data.value.bests[pairKey(p)];
    return (
      <button key={k} type="button" aria-pressed={on ? 'true' : 'false'} class="chip-opt" onClick={() => pick(k)}
        style={mobile
          ? { flexShrink: 0, height: '44px', padding: '0 12px', borderRadius: '99px', border: '1px solid var(--surface-sel)', background: on ? 'var(--surface-sel)' : 'transparent', color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px' }
          : { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '44px', border: 0, borderRadius: '10px', padding: '0 12px', background: on ? 'var(--surface-sel)' : 'transparent', color: 'var(--text)' }}>
        <span style={{ fontSize: mobile ? '14px' : '15px', fontWeight: 600 }}>{pairLabel(p)}</span>
        <span class="mono" style={{ fontSize: mobile ? '11px' : '12px', color: 'var(--text-3)' }}>{b ?? '—'}</span>
      </button>
    );
  });
  const liveHead = <LiveHeader label={`${t('liveShort')} · ${nowC.id}`} on={listening} onLabel={t('liveOn')} offLabel={t('paused')} small={mobile} />;
  const ctaBtn = (h: number) => (
    <button type="button" class="btn-primary" onClick={toggle} style={{ flex: mobile ? 1 : undefined, minHeight: h + 'px', borderRadius: mobile ? '12px' : '14px', fontSize: mobile ? '15px' : '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
      {!mobile && (running ? <PauseIcon /> : <PlayIcon />)}{cta}
    </button>
  );

  if (mobile) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '12px' }}>
        <DrillTabs active="changes" />
        <div class="scroll-x" role="group" aria-label={t('pairs')} style={{ display: 'flex', gap: '6px', padding: '0 16px' }}>{pairButtons}</div>
        <section style={{ margin: '0 16px', padding: '14px 16px', borderRadius: '20px', background: 'var(--surface-1)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h1 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 400 }}>{t('d1')}</h1>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}><span style={{ fontSize: '54px', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.95 }}>{drill.count}</span><span style={{ fontSize: '13px', color: 'var(--text-2)' }}>{t('cleanChanges')}</span></div>
            </div>
            <div style={{ textAlign: 'right', paddingBottom: '4px' }}>
              <div class="mono" role="timer" style={{ fontSize: '26px', fontWeight: 500 }}>{clock(remaining)}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('best')} {best ?? '—'}{behind ? ' · ' + behind : ''}</div>
            </div>
          </div>
          <div aria-hidden="true" style={{ height: '6px', borderRadius: '99px', background: 'var(--surface-sel)', overflow: 'hidden' }}><div style={{ width: progress + '%', height: '100%', borderRadius: '99px', background: 'var(--text)' }} /></div>
        </section>
        {countIn}
        {summaryCard}
        {!done && (
          <>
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
          </>
        )}
        <div style={{ margin: '0 16px', display: 'flex', gap: '8px' }}>
          <MetronomeBox bpm={st.bpm} onChange={setBpm} mobile />
          {ctaBtn(52)}
        </div>
      </div>
    );
  }

  const card = (id: string, isNow: boolean) => {
    const c = chordById(id);
    return (
      <div style={{ borderRadius: '18px', padding: '16px', background: isNow ? 'var(--surface-2)' : 'transparent', border: `2px solid ${isNow ? 'var(--text)' : 'var(--surface-sel)'}`, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', color: isNow ? 'var(--ok)' : 'var(--text-3)' }}>{isNow ? t('now') : t('next')}</span>
          <span style={{ fontSize: '44px', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1 }}>{c.id}</span>
          <span style={{ fontSize: '14px', color: 'var(--text-3)' }}>{c.name[lang.value]}</span>
        </div>
        <MiniNeck chord={c} mobile={false} dim={!isNow} />
      </div>
    );
  };

  return (
    <div class="cols">
      <DrillsAside active="changes">
        <div role="group" aria-label={t('pairs')} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h2 style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: 600, padding: '0 4px' }}>{t('pairs')}</h2>
          {pairButtons}
        </div>
      </DrillsAside>

      <section class="panel" style={{ flex: 1, minWidth: 0, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <h1 style={{ fontSize: '13px', color: 'var(--text-3)', fontWeight: 400 }}>{t('d1')} · {pairLabel(pair)}</h1>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <span style={{ fontSize: '88px', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.9 }}>{drill.count}</span>
              <span style={{ fontSize: '16px', color: 'var(--text-2)' }}>{t('cleanChanges')}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '6px' }}>
            <div class="mono" role="timer" style={{ fontSize: '34px', fontWeight: 500 }}>{clock(remaining)}</div>
            <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('best')} {best ?? '—'}{behind ? ' · ' + behind : ''}</div>
          </div>
        </div>
        <div aria-hidden="true" style={{ height: '8px', borderRadius: '99px', background: 'var(--surface-sel)', overflow: 'hidden' }}><div style={{ width: progress + '%', height: '100%', borderRadius: '99px', background: 'var(--text)' }} /></div>
        {countIn}
        {summaryCard}
        {!done && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px' }}>{card(drill.now, true)}{card(drill.next, false)}</div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-2)' }}><CheckIcon /><span>{t('changesTip')}</span></div>
          </>
        )}
      </section>

      <aside class="panel aside-r" style={{ width: '300px', flexShrink: 0, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {liveHead}
          <LiveNeck chord={nowC} looks={looks} levels={levels} size="practice" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '13px', color: 'var(--text-3)', fontWeight: 400 }}>{t('history')}</h2>
          {sessions.length ? (
            <div role="img" aria-label={`${t('history')}: ${sessions.map((x) => x.count).join(', ')}`} style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '64px' }}>
              {sessions.map((x, k) => <div key={k} style={{ flex: 1, height: Math.round(8 + (56 * x.count) / mx) + 'px', borderRadius: '4px', background: k === sessions.length - 1 ? 'var(--text)' : 'var(--line)' }} />)}
            </div>
          ) : (
            <div style={{ height: '64px', borderRadius: '8px', border: '1px dashed var(--idle)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>{t('emptyTitle')}</span>
              <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('emptyBody')}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-3)' }}><span>{t('weekAgo')}</span><span>{t('today')}</span></div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{ flex: 1, padding: '10px 12px', borderRadius: '12px', background: 'var(--surface-3)' }}><div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('streak')}</div><div style={{ fontSize: '20px', fontWeight: 600 }}>{streakText}</div></div>
            <div style={{ flex: 1, padding: '10px 12px', borderRadius: '12px', background: 'var(--surface-3)' }}><div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('best')}</div><div style={{ fontSize: '20px', fontWeight: 600 }}>{best ?? '—'}</div></div>
          </div>
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <MetronomeBox bpm={st.bpm} onChange={setBpm} mobile={false} />
          {ctaBtn(56)}
          <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)', textAlign: 'center' }}>{t('practiceKeys')}</div>
        </div>
      </aside>
    </div>
  );
}
