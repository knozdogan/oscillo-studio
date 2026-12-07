import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import { Metronome } from '../../audio/metronome';
import type { WorkerToMain } from '../../audio/protocol';
import { CAL_BPM, CAL_CLICKS, CAL_MAX_MS, CalibrationRun } from '../../controllers/calibration';
import { lang, t, type Key } from '../../i18n';
import { routeArg } from '../../state/router';
import { startMic } from '../mic';
import { data, setData, setLang, setSettings, settings } from '../../state/store';
import { defaults, exportJson, importJson, type Settings } from '../../store/storage';
import { isMobile, politeMsg, shortcutsOpen } from '../../state/ui';
import { levelPct, StartGuard } from '../logic';
import { Segmented } from '../components/Shared';

const SECTIONS = ['tuning', 'input', 'timing', 'display', 'data'] as const;
type Section = (typeof SECTIONS)[number];
const SEC_KEY: Record<Section, Key> = { tuning: 'secTuning', input: 'secInput', timing: 'secTiming', display: 'secDisplay', data: 'secData' };
const TUNING_NOTES = ['E A D G B E', 'D A D G B E', 'E♭ A♭ D♭ G♭ B♭ E♭'];

function Row({ label, help, children, stack = false }: { label: string; help?: string; children: ComponentChildren; stack?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: stack ? 'stretch' : 'center', flexDirection: stack ? 'column' : 'row', justifyContent: 'space-between', gap: stack ? '12px' : '16px', padding: '14px 0', borderTop: '1px solid var(--surface-sel)', flexWrap: stack ? undefined : 'wrap' }}>
      {stack ? children : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: '1 1 220px' }}>
            <span style={{ fontSize: '15px', fontWeight: 500 }}>{label}</span>
            {help && <span style={{ fontSize: '13px', lineHeight: 1.45, color: 'var(--text-3)' }}>{help}</span>}
          </div>
          {children}
        </>
      )}
    </div>
  );
}

function Label({ label, help }: { label: string; help?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
      <span style={{ fontSize: '15px', fontWeight: 500 }}>{label}</span>
      {help && <span style={{ fontSize: '13px', lineHeight: 1.45, color: 'var(--text-3)' }}>{help}</span>}
    </div>
  );
}

function Stepper({ value, onDown, onUp, width = 76 }: { value: string; onDown: () => void; onUp: () => void; width?: number }) {
  const b = (label: string, aria: string, fn: () => void) => (
    <button type="button" class="btn-step" aria-label={aria} onClick={fn} style={{ width: '44px', height: '44px', borderRadius: '10px', fontSize: '18px' }}>{label}</button>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
      {b('−', t('lower'), onDown)}
      <span class="mono" aria-live="polite" style={{ minWidth: width + 'px', textAlign: 'center', fontSize: '15px' }}>{value}</span>
      {b('+', t('higher'), onUp)}
    </div>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on ? 'true' : 'false'} aria-label={label} class="switch" onClick={() => onChange(!on)}
      style={{ background: on ? 'var(--ok)' : 'var(--surface-3)', justifyContent: on ? 'flex-end' : 'flex-start', minHeight: '32px' }}>
      <span style={{ background: on ? 'var(--bg)' : 'var(--text-3)' }} />
    </button>
  );
}

const btn = (warn = false) => ({ minHeight: '44px', padding: '0 14px', borderRadius: '10px', border: `1px solid ${warn ? 'var(--warn)' : 'var(--fret-wire)'}`, background: 'transparent', color: warn ? 'var(--warn)' : 'var(--text)', fontSize: '14px', fontWeight: 600, flexShrink: 0 });

type Cal = { state: 'idle' } | { state: 'running'; n: number } | { state: 'done'; ms: number } | { state: 'fail' };

export function SettingsScreen() {
  const mobile = isMobile.value;
  const st = settings.value;
  const argSec = SECTIONS.includes(routeArg.value as Section) ? (routeArg.value as Section) : 'tuning';
  const sec = argSec;
  const [cal, setCal] = useState<Cal>({ state: 'idle' });
  const [resetArmed, setResetArmed] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const calRef = useRef<{ run: CalibrationRun; metro: Metronome; off: () => void; iv: ReturnType<typeof setInterval> } | null>(null);
  const showInput = mobile || sec === 'input';
  const calStarting = useRef(new StartGuard());
  const alive = useRef(true);

  const set = (p: Partial<Settings>) => setSettings(p);

  // Live input meter: only when the browser already allows the mic (never prompts from Settings).
  useEffect(() => {
    if (!showInput) return;
    // `mine`: this effect's start ticket. Leaving stops the session only if no other screen (the
    // Tuner joining a start still in flight, a calibration run) has started on it since.
    let mine: number | null = null, cancelled = false;
    void engine.permission().then((p) => {
      if (cancelled || p !== 'granted' || engine.active) return;
      engine.setMode('idle');
      void engine.start();
      mine = engine.claim;
    });
    void engine.refreshDevices();
    return () => { cancelled = true; if (mine !== null && !calRef.current) engine.release(mine); };
  }, [showInput]);

  // Stop a running calibration when leaving.
  useEffect(() => () => { alive.current = false; stopCal(); }, []);

  /** Ends the run's metronome, listener and timer; `release` also stops the mic. */
  function stopCal(release = true) {
    const c = calRef.current;
    if (!c) return;
    c.metro.stop(); c.off(); clearInterval(c.iv);
    calRef.current = null;
    if (!release) return;
    engine.setMode('idle');
    engine.stop();
  }

  const startCal = () => calStarting.current.run(async () => {
    if (calRef.current) return;
    const ctx = engine.ensureContext();
    engine.setMode('onset');
    if (!(await startMic()) || !alive.current) return;
    stopCal(false); // never two runs at once
    engine.setMode('onset');
    const run = new CalibrationRun();
    const metro = new Metronome(ctx, { bpm: CAL_BPM, click: true, mobile });
    metro.onBeat((b) => run.onBeat(b));
    const off = engine.on((m: WorkerToMain) => { if (m.type === 'onset') run.onOnset(m.t); });
    const iv = setInterval(() => {
      const now = engine.now();
      if (run.finished(now)) {
        const r = run.result();
        stopCal();
        if (r === null) { setCal({ state: 'fail' }); politeMsg.value = t('calFail'); }
        else { set({ latencyMs: r }); setCal({ state: 'done', ms: r }); politeMsg.value = t('calDone', { ms: r }); }
      } else setCal({ state: 'running', n: run.progress(now) });
    }, 100);
    calRef.current = { run, metro, off, iv };
    metro.start(1, 0.12, 4 + CAL_CLICKS);
    setCal({ state: 'running', n: 0 });
  });

  const doExport = () => {
    const blob = new Blob([exportJson(data.value)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `oscillo-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const d = importJson(await f.text());
      setData(() => d);
      setImportMsg({ ok: true });
      politeMsg.value = t('importOk');
    } catch {
      setImportMsg({ ok: false });
      politeMsg.value = t('importBad');
    }
    if (fileRef.current) fileRef.current.value = '';
  };
  const doReset = () => {
    if (!resetArmed) { setResetArmed(true); return; }
    setData((cur) => ({ ...defaults(), settings: cur.settings }));
    setResetArmed(false);
  };

  const lvl = engine.level.value;
  const pct = engine.running ? levelPct(lvl.peak) : 0;
  const clip = engine.running && lvl.clip;
  const latencyHelp = st.latencyMs === null ? t('latencyNone') : t('latencyMeasured', { ms: (st.latencyMs > 0 ? '+' : '') + st.latencyMs });
  const calLabel = cal.state === 'running' ? t('calibrating') : st.latencyMs !== null ? t('recal') : t('calibrate');
  const calTitle = cal.state === 'running' ? t('calProgress', { n: cal.n }) : cal.state === 'done' ? t('calDone', { ms: cal.ms }) : cal.state === 'fail' ? t('calFail') : '';
  const calDots = cal.state === 'running' ? cal.n : cal.state === 'done' ? CAL_CLICKS : 0;

  const h2 = (k: Key) => <h2 style={{ fontSize: '18px', fontWeight: 600, letterSpacing: '-0.01em' }}>{t(k)}</h2>;
  const block = (s: Section, body: ComponentChildren) => (
    <section key={s} id={`set-${s}`} aria-labelledby={`h-${s}`} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: mobile ? '28px' : 0 }}>
      <div id={`h-${s}`}>{h2(SEC_KEY[s])}</div>
      {body}
    </section>
  );

  const tuning = block('tuning', (
    <>
      <Row label={t('tuningLabel')} help={TUNING_NOTES[st.tuning]}>
        <Segmented label={t('tuningLabel')} value={st.tuning} onChange={(v) => set({ tuning: v as 0 | 1 | 2 })} options={[{ value: 0, label: t('tStandard') }, { value: 1, label: t('tDropD') }, { value: 2, label: t('tHalf') }]} />
      </Row>
      <Row label={t('a4')} help={t('a4Help')}>
        <Stepper value={`${st.a4} Hz`} onDown={() => set({ a4: Math.max(430, st.a4 - 1) })} onUp={() => set({ a4: Math.min(450, st.a4 + 1) })} />
      </Row>
      <Row label={t('headstockLabel')} help={t('headstockHelp')}>
        <Segmented label={t('headstockLabel')} value={0} onChange={() => {}} disabled={[1]} options={[{ value: 0, label: t('six') }, { value: 1, label: t('threeThree') }]} />
      </Row>
      <Row label={t('arrow')} help={t('arrowHelp')}>
        <Segmented label={t('arrow')} value={st.flipArrow ? 1 : 0} onChange={(v) => set({ flipArrow: v === 1 })} options={[{ value: 0, label: t('arrowNormal') }, { value: 1, label: t('arrowFlipped') }]} />
      </Row>
    </>
  ));

  const devices = engine.devices.value;
  const input = block('input', (
    <>
      <Row label={t('device')} help={t('deviceHelp')}>
        <select class="select" aria-label={t('device')} value={st.deviceId ?? ''} onChange={(e) => set({ deviceId: (e.currentTarget as HTMLSelectElement).value || null })}>
          <option value="">{t('defaultDevice')}</option>
          {devices.map((d, i) => <option key={d.id} value={d.id}>{d.label || `${t('input')} ${i + 1}`}</option>)}
        </select>
      </Row>
      <Row label={t('channel')} help={t('channelHelp')}>
        <Segmented label={t('channel')} value={st.channel} onChange={(v) => set({ channel: v as 0 | 1 | 2 })} options={[{ value: 0, label: t('chLeft') }, { value: 1, label: t('chRight') }, { value: 2, label: t('chBoth') }]} />
      </Row>
      <Row label="" stack>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <Label label={t('gain')} help={t('gainHelp')} />
          <Stepper value={`${st.gainDb > 0 ? '+' : ''}${st.gainDb} dB`} onDown={() => set({ gainDb: Math.max(-12, st.gainDb - 3) })} onUp={() => set({ gainDb: Math.min(24, st.gainDb + 3) })} />
        </div>
        <div role="meter" aria-label={t('levelAria')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ position: 'relative', height: '12px', borderRadius: '99px', background: 'var(--surface-3)', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct + '%', background: clip ? 'var(--warn)' : 'var(--ok)', borderRadius: '99px' }} />
          <div style={{ position: 'absolute', left: '88%', top: 0, bottom: 0, right: 0, background: 'var(--warn-bg)' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-3)' }}>
          <span>{t('levelNow')}</span>
          <span style={{ color: clip ? 'var(--warn)' : 'var(--ok)', fontWeight: 600 }}>{engine.running ? (clip ? t('clipBad') : t('clipOk')) : ''}</span>
        </div>
      </Row>
      <Row label={t('sens')} help={t('sensHelp')}>
        <Segmented label={t('sens')} value={st.sensitivity} onChange={(v) => set({ sensitivity: v as 0 | 1 | 2 })} options={[{ value: 0, label: t('low') }, { value: 1, label: t('normal') }, { value: 2, label: t('high') }]} />
      </Row>
    </>
  ));

  const timing = block('timing', (
    <>
      <Row label="" stack>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <Label label={t('latency')} help={latencyHelp} />
          <button type="button" class="btn-secondary" aria-disabled={cal.state === 'running' ? 'true' : undefined} onClick={() => { if (cal.state !== 'running') void startCal(); }} style={btn()}>{calLabel}</button>
        </div>
        {cal.state !== 'idle' && (
          <div role="status" style={{ padding: '14px', borderRadius: '14px', background: 'var(--surface-3)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: cal.state === 'fail' ? 'var(--warn)' : cal.state === 'done' ? 'var(--ok)' : 'var(--text)' }}>{calTitle}</div>
            <div style={{ fontSize: '13px', lineHeight: 1.45, color: 'var(--text-2)' }}>{t('calBody')}</div>
            <div aria-hidden="true" style={{ display: 'flex', gap: '6px' }}>
              {Array.from({ length: CAL_CLICKS }, (_, k) => <span key={k} style={{ flex: 1, height: '8px', borderRadius: '99px', background: k < calDots ? 'var(--ok)' : 'transparent', border: k < calDots ? 'none' : '1px solid var(--fret-wire)' }} />)}
            </div>
          </div>
        )}
      </Row>
      <Row label={t('manual')} help={t('manualHelp')}>
        <Stepper width={84} value={`${(st.latencyMs ?? 0) > 0 ? '+' : ''}${st.latencyMs ?? 0} ms`}
          onDown={() => set({ latencyMs: Math.max(-CAL_MAX_MS, (st.latencyMs ?? 0) - 5) })} onUp={() => set({ latencyMs: Math.min(CAL_MAX_MS, (st.latencyMs ?? 0) + 5) })} />
      </Row>
      <Row label={t('click')} help={t('clickHelp')}>
        <Segmented label={t('click')} value={st.clickSound ? 0 : 1} onChange={(v) => set({ clickSound: v === 0 })} options={[{ value: 0, label: t('clickOn') }, { value: 1, label: t('clickOff') }]} />
      </Row>
      <div style={{ padding: '12px 14px', borderRadius: '12px', background: 'var(--warn-bg)', fontSize: '13px', lineHeight: 1.5 }}><b style={{ color: 'var(--warn)' }}>{t('btTitle')}</b> {t('btBody')}</div>
    </>
  ));

  const display = block('display', (
    <>
      <Row label={t('fnum')} help={t('fnumHelp')}><Switch on={st.fingerNumbers} label={t('fnum')} onChange={(v) => set({ fingerNumbers: v })} /></Row>
      <Row label={t('motion')} help={t('motionHelp')}><Switch on={st.reduceMotion} label={t('motion')} onChange={(v) => set({ reduceMotion: v })} /></Row>
      <Row label={t('language')} help={t('langHelp')}>
        <Segmented label={t('language')} value={lang.value} onChange={(v) => setLang(v as 'en' | 'tr')} options={[{ value: 'en', label: 'English' }, { value: 'tr', label: 'Türkçe' }]} />
      </Row>
      <Row label={t('shortcutsSwitch')} help={t('shortcutsSwitchHelp')}><Switch on={st.shortcuts} label={t('shortcutsSwitch')} onChange={(v) => set({ shortcuts: v })} /></Row>
      <Row label={t('keys')} help={t('keysHelp')}>
        <button type="button" class="btn-secondary" aria-label={t('keys')} onClick={() => { shortcutsOpen.value = true; }} style={{ ...btn(), minWidth: '44px', fontFamily: 'var(--font-mono)' }}>?</button>
      </Row>
    </>
  ));

  const dataSec = block('data', (
    <>
      <Row label={t('exportLabel')} help={t('exportHelp')}>
        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
          <button type="button" class="btn-secondary" onClick={doExport} style={btn()}>{t('exportBtn')}</button>
          <button type="button" class="btn-secondary" onClick={() => fileRef.current?.click()} style={btn()}>{t('importBtn')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" class="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void doImport((e.currentTarget as HTMLInputElement).files?.[0])} />
        </div>
      </Row>
      {importMsg && <div role="status" style={{ fontSize: '13px', color: importMsg.ok ? 'var(--ok)' : 'var(--warn)' }}>{importMsg.ok ? t('importOk') : t('importBad')}</div>}
      <Row label={t('reset')} help={resetArmed ? t('resetConfirm') : t('resetHelp')}>
        <button type="button" class="btn-ghost" onClick={doReset} onBlur={() => setResetArmed(false)} style={{ ...btn(true), background: resetArmed ? 'var(--warn-bg)' : 'transparent' }}>{t('resetBtn')}</button>
      </Row>
      <div style={{ padding: '12px 14px', borderRadius: '12px', background: 'var(--surface-3)', fontSize: '13px', lineHeight: 1.5, color: 'var(--text-2)' }}>{t('storageNote')}</div>
      <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--text-3)' }}>{t('privacy')}</div>
    </>
  ));

  const all: Record<Section, ComponentChildren> = { tuning, input, timing, display, data: dataSec };

  if (mobile) {
    return (
      <div style={{ flex: 1, padding: '0 16px 16px' }}>
        <h1 style={{ margin: '4px 0 16px', fontSize: '26px', fontWeight: 600, letterSpacing: '-0.03em' }}>{t('navSettings')}</h1>
        {SECTIONS.map((s) => all[s])}
      </div>
    );
  }

  return (
    <div class="cols">
      <nav class="panel aside-l" aria-label={t('navSettings')} style={{ width: '220px', flexShrink: 0, padding: '20px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.02em', padding: '0 10px 12px' }}>{t('navSettings')}</h1>
        {SECTIONS.map((s) => (
          <a key={s} href={`#/settings/${s}`} aria-current={s === sec ? 'page' : undefined} class={s === sec ? '' : 'hover-row'}
            style={{ display: 'flex', alignItems: 'center', minHeight: '44px', borderRadius: '10px', padding: '0 12px', background: s === sec ? 'var(--surface-sel)' : 'transparent', color: s === sec ? 'var(--text)' : 'var(--text-2)', fontSize: '15px', fontWeight: 500 }}>{t(SEC_KEY[s])}</a>
        ))}
      </nav>
      <section class="panel" style={{ flex: 1, minWidth: 0, padding: '28px 36px', overflowY: 'auto' }}>
        <div style={{ maxWidth: '720px' }}>{all[sec]}</div>
      </section>
    </div>
  );
}
