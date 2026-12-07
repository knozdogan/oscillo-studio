import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import type { WorkerToMain } from '../../audio/protocol';
import { playRefTone } from '../../audio/refTone';
import { Announcer, instruction, TunerProgress, tunerStatus } from '../../controllers/tuner';
import { TUNINGS } from '../../data/tunings';
import { midiToFreq } from '../../dsp/notes';
import { noteOf } from '../logic';
import type { TunerReading } from '../../dsp/tuner';
import { t, upper } from '../../i18n';
import { fmtFixed } from '../../i18n/format';
import { navigate } from '../../state/router';
import { loadTuned, saveTuned, setSettings, settings } from '../../state/store';
import { isMobile, politeMsg, reduceMotion } from '../../state/ui';
import { useKeys } from '../keys';
import { startMic } from '../mic';
import { Headstock } from '../components/Headstock';
import { ArrowRight, FlipIcon, RefreshIcon } from '../components/icons';
import { CentsRuler, PitchTrail } from '../components/Ruler';

const TRAIL_POINTS = 41;

export function TunerScreen() {
  const mobile = isMobile.value;
  const st = settings.value;
  const tuning = TUNINGS[st.tuning] ?? TUNINGS[0];
  const flats = tuning.id === 'halfDown';
  const open = tuning.open;
  const flip = st.flipArrow;
  const [reading, setReading] = useState<TunerReading | null>(null);
  const [locked, setLocked] = useState(-1);
  const [trail, setTrail] = useState<(number | null)[]>(() => Array(TRAIL_POINTS).fill(null));
  const [tone, setTone] = useState<{ stop: () => void } | null>(null);
  /** The latest reference tone started here; an older tone's end must not touch the state. */
  const toneRef = useRef<{ stop: () => void } | null>(null);
  const alive = useRef(true);
  const progress = useMemo(() => new TunerProgress(loadTuned()), []);
  const [, bump] = useState(0);
  const last = useRef<TunerReading | null>(null);
  const announcer = useMemo(() => new Announcer(1200), []);
  const annKey = useRef('');
  const running = engine.status.value === 'on';

  const labels = open.map((m, i) => { const n = noteOf(m, flats).name; return i === 5 ? n.toLowerCase().replace('♭', '♭') : n; });
  const sel = locked >= 0 ? locked : reading?.string ?? -1;
  const status = running ? tunerStatus(reading) : 'none';
  const cents = reading && status !== 'none' ? reading.cents : 0;
  const statusColor = status === 'inTune' ? 'var(--ok)' : status === 'none' ? 'var(--text-2)' : 'var(--warn)';
  const statusHex = status === 'inTune' ? '#9AD1AC' : '#E39A4F';
  const note = sel >= 0 ? noteOf(open[sel], flats) : null;
  const num = sel >= 0 ? 6 - sel : 0;

  const listen = async () => {
    engine.setMode('tuner');
    await startMic();
  };

  // Mount: configure the worker, start listening if the browser already allows the mic.
  useEffect(() => {
    const off = engine.on((m: WorkerToMain) => {
      if (m.type !== 'pitch') return;
      last.current = m.reading;
      setReading(m.reading);
      if (progress.update(m.reading, m.t * 1000)) { saveTuned(progress.done); bump((x) => x + 1); }
    });
    engine.setMode('tuner');
    let cancelled = false;
    void (async () => {
      // A start still in flight (another screen's): join it, so this screen owns the session and listens.
      if (engine.status.value === 'starting') { await listen(); return; }
      if (engine.active) return;
      const p = await engine.permission();
      if (cancelled) return;
      // 'unknown' (no Permissions API for the mic): just try. A real refusal opens the mic help via startMic.
      if (p === 'granted' || p === 'unknown') await listen(); else navigate('mic');
    })();
    const resumeOnGesture = () => { if (engine.ctx?.state === 'suspended' && engine.status.value === 'on') void engine.ctx.resume(); };
    window.addEventListener('pointerdown', resumeOnGesture);
    window.addEventListener('keydown', resumeOnGesture);
    return () => {
      cancelled = true; alive.current = false; off();
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
      engine.setMode('idle');
      engine.stop();
    };
  }, []);

  useEffect(() => { engine.send({ type: 'tuner', open, a4: st.a4, locked }); }, [locked, st.a4, st.tuning]);

  // Pitch trail at 10 Hz (41 points = 4 s); frozen under reduced motion.
  useEffect(() => {
    if (mobile || reduceMotion.value) return;
    const id = setInterval(() => {
      const r = last.current;
      const v = engine.status.value === 'on' && r && r.string >= 0 && (r.live || r.holding) ? r.cents : null;
      setTrail((tr) => [...tr.slice(1), v]);
    }, 100);
    return () => clearInterval(id);
  }, [mobile, reduceMotion.value]);

  // Screen-reader announcement on a change of string or bucket, throttled (spec §14).
  useEffect(() => {
    if (status === 'none' || sel < 0 || !note) return;
    const key = `${sel}:${status}`;
    const c = Math.abs(Math.round(cents));
    const text = status === 'inTune' ? t('annIn', { n: num, note: note.name }) : t(status === 'sharp' ? 'annSharp' : 'annFlat', { n: num, note: note.name, c });
    if (key !== annKey.current) { const out = announcer.next(text, performance.now()); if (out) { annKey.current = key; politeMsg.value = out; } }
  });

  useEffect(() => () => tone?.stop(), [tone]);

  const toggleListen = () => { if (engine.status.value === 'on') engine.stop(); else void listen(); };
  const pick = (i: number) => setLocked((l) => (l === i ? -1 : i));
  const doFlip = () => setSettings({ flipArrow: !flip });
  const refTone = () => {
    if (tone) { tone.stop(); setTone(null); return; }
    const s = sel >= 0 ? sel : 0;
    const ctx = engine.ensureContext();
    engine.setMode('idle'); // the mic would hear the speaker
    const h = playRefTone(ctx, midiToFreq(open[s], st.a4));
    toneRef.current = h;
    setTone(h);
    // After unmount the next screen owns the engine mode; a replaced tone's end is not ours either.
    void h.done.then(() => {
      if (!alive.current || toneRef.current !== h) return;
      toneRef.current = null;
      setTone(null);
      engine.setMode('tuner');
    });
  };

  useKeys((e) => {
    if (e.key === ' ' || e.code === 'Space') { toggleListen(); return true; }
    if (/^[1-6]$/.test(e.key)) { pick(6 - Number(e.key)); return true; }
    if (e.key === 'f' || e.key === 'F') { doFlip(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const d = e.key === 'ArrowRight' ? -1 : 1; const base = sel >= 0 ? sel : 0; setLocked((base + d + 6) % 6); return true; }
    return false;
  });

  const instr = instruction(status, cents, flip);
  const verb = instr.verb === 'loosen' || instr.verb === 'tighten' ? `${t(instr.verb)} ${num} (${labels[sel]})` : t(instr.verb);
  const line = instr.line.map((k) => t(k)).join('');
  const centsLabel = status === 'none' ? '—' : (Math.round(cents) > 0 ? '+' : '') + Math.round(cents) + '¢';
  const pill = status === 'none' ? { icon: '♪', word: t('playString'), bg: 'var(--surface-3)' } : status === 'inTune' ? { icon: '✓', word: t('inTune'), bg: 'var(--ok-bg)' } : status === 'sharp' ? { icon: '↓', word: t('sharp'), bg: 'var(--warn-bg)' } : { icon: '↑', word: t('flat'), bg: 'var(--warn-bg)' };
  const target = sel >= 0 ? midiToFreq(open[sel], st.a4) : 0;
  const ref = sel >= 0 ? open[sel] : 40;
  const prevNote = noteOf(ref - 1, flats).name, nextNote = noteOf(ref + 1, flats).name;
  const doneCount = progress.done.size;
  const allDone = doneCount === 6;

  const chips = open.map((_, i) => {
    const on = i === sel, done = progress.done.has(i);
    return { i, label: labels[i], on, done, locked: locked === i };
  });

  const flipPill = (
    <button type="button" class="btn-secondary" onClick={doFlip} aria-pressed={flip ? 'true' : 'false'}
      style={{ borderRadius: '99px', background: 'var(--surface-1)', fontSize: '12px', fontWeight: 500, padding: '0 14px', minHeight: '44px', display: 'flex', alignItems: 'center', gap: '6px' }}>
      <FlipIcon />{t('flip')}
    </button>
  );
  const refPill = (label: string) => (
    <button type="button" class="btn-secondary" onClick={refTone} aria-pressed={tone ? 'true' : 'false'} disabled={sel < 0 && !running ? false : undefined}
      style={{ borderRadius: '99px', background: 'transparent', fontSize: '12px', fontWeight: 500, padding: '0 14px', minHeight: '44px', display: 'flex', alignItems: 'center', gap: '6px' }}>
      <span aria-hidden="true">♪</span>{tone ? t('stopRef') : label}
    </button>
  );
  const statusPill = (size: number) => (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: size === 15 ? '8px 14px' : '7px 12px', borderRadius: '99px', background: pill.bg, color: statusColor, fontSize: size + 'px', fontWeight: 600 }}>
      <span aria-hidden="true">{pill.icon}</span> {pill.word}
    </div>
  );
  const instrBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: mobile ? '10px' : '12px', padding: mobile ? '12px 14px' : '14px 16px', borderRadius: '14px', background: 'var(--surface-3)', fontSize: mobile ? '14px' : '15px', lineHeight: mobile ? 1.4 : 1.45 }}>
      <RefreshIcon size={mobile ? 20 : 22} color={statusColor} />
      <div><span style={{ fontWeight: 600, color: statusColor }}>{verb}.</span> <span style={{ color: 'var(--text-2)' }}>{line}</span></div>
    </div>
  );
  const chip = (c: (typeof chips)[number]) => (
    <button key={c.i} type="button" aria-pressed={c.locked ? 'true' : 'false'} onClick={() => pick(c.i)}
      style={{ flex: mobile ? undefined : 1, minHeight: mobile ? '56px' : '64px', borderRadius: mobile ? '12px' : '14px', border: `2px solid ${c.on ? 'var(--text)' : c.done ? 'var(--ok-border)' : 'transparent'}`, background: c.on ? 'var(--surface-sel)' : 'var(--surface-2)', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: mobile ? '1px' : '2px', padding: 0 }}>
      <span style={{ fontSize: mobile ? '18px' : '20px', fontWeight: 600 }}>{c.label}</span>
      <span style={{ fontSize: mobile ? '11px' : '12px', color: c.done ? 'var(--ok)' : 'var(--text-3)' }}>
        {mobile ? (c.done ? <>✓<span class="sr-only"> {t('tuned')}</span></> : c.on && running ? '…' : String(6 - c.i)) : c.done ? '✓ ' + t('tuned') : c.on && running ? t('listen') + '…' : t('string') + ' ' + (6 - c.i)}
      </span>
    </button>
  );
  const hz = reading && status !== 'none' ? fmtFixed(reading.hz, 2) : '—';
  const caption = `${t('string')} ${note ? num : '–'} · ${note ? note.name + note.octave : '–'}`;
  const bigNote = note ? upper(note.name) : '–';

  if (mobile) {
    return (
      <div style={{ flex: 1, padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <section style={{ display: 'flex', borderRadius: '22px', background: 'var(--surface-1)', overflow: 'hidden', height: '420px' }}>
          <Headstock id="hsm" labels={labels} selected={sel} status={status} cents={cents} flip={flip} done={progress.done} width={210} height={420} viewBox="30 30 300 600" />
          <div style={{ flex: 1, minWidth: 0, padding: '20px 16px 16px 4px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)' }}>{caption}</div>
            <div aria-hidden="true" style={{ fontSize: '104px', lineHeight: 0.9, fontWeight: 600, letterSpacing: '-0.06em' }}>{bigNote}</div>
            <div class="mono" style={{ fontSize: '30px', fontWeight: 500, color: statusColor }}>{centsLabel}</div>
            <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)' }}>{hz} Hz<br />→ {sel >= 0 ? fmtFixed(target, 2) : '—'} Hz</div>
            <div style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>{statusPill(14)}</div>
            <div style={{ alignSelf: 'flex-start' }}>{refPill(t('reference'))}</div>
            <div style={{ alignSelf: 'flex-start' }}>{flipPill}</div>
          </div>
        </section>
        <CentsRuler cents={cents} color={statusHex} prev={prevNote} next={nextNote} mobile show={status !== 'none'} />
        {instrBar}
        <div role="group" aria-label={t('stringChips')} style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '6px' }}>{chips.map(chip)}</div>
        {allDone && (
          <a href="#/chords" class="btn-primary" style={{ minHeight: '52px', borderRadius: '14px', color: 'var(--bg)', fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>{t('continueChords')} <ArrowRight /></a>
        )}
      </div>
    );
  }

  return (
    <div class="cols">
      <section class="panel headstock-col" style={{ width: '440px', flexShrink: 0, position: 'relative', overflow: 'hidden', minHeight: '480px' }}>
        <div style={{ position: 'absolute', top: '20px', left: '24px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('headstock')}</div>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>6-in-line</div>
        </div>
        <div style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 1 }}>{flipPill}</div>
        <Headstock id="hsd" labels={labels} selected={sel} status={status} cents={cents} flip={flip} done={progress.done} width={440} height={708} viewBox="0 0 440 708" />
      </section>
      <section class="panel" style={{ flex: 1, minWidth: 0, padding: '28px 36px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h1 class="mono" style={{ fontSize: '14px', color: 'var(--text-3)', fontWeight: 400 }}>{caption}</h1>
            <div aria-hidden="true" style={{ fontSize: '150px', lineHeight: 0.9, fontWeight: 600, letterSpacing: '-0.06em', marginTop: '8px' }}>{bigNote}</div>
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '4px', alignItems: 'flex-end' }}>
            <div class="mono" style={{ fontSize: '40px', fontWeight: 500, letterSpacing: '-0.02em', color: statusColor }}>{centsLabel}</div>
            <div class="mono" style={{ fontSize: '14px', color: 'var(--text-3)' }}>{hz} Hz → {sel >= 0 ? fmtFixed(target, 2) : '—'} Hz</div>
            <div style={{ marginTop: '8px' }}>{statusPill(15)}</div>
            {refPill(t('playRef'))}
          </div>
        </div>
        <CentsRuler cents={cents} color={statusHex} prev={prevNote} next={nextNote} mobile={false} show={status !== 'none'} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{t('trail')}</div>
          <PitchTrail points={trail} />
        </div>
        <div style={{ marginTop: 'auto' }}>{instrBar}</div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
          <div role="group" aria-label={t('stringChips')} style={{ flex: 6, display: 'flex', gap: '8px' }}>{chips.map(chip)}</div>
          <a href="#/chords" class={allDone ? 'btn-primary' : 'btn-secondary'}
            style={{ flex: 1.6, borderRadius: '14px', border: allDone ? 0 : '1px solid var(--fret-wire)', color: allDone ? 'var(--bg)' : 'var(--text)', fontSize: '15px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', textAlign: 'center', padding: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>{t('continueChords')} <ArrowRight /></span>
            <span class="mono" style={{ fontSize: '11px', fontWeight: 500, opacity: 0.7 }}>{doneCount}/6 {t('tuned')}</span>
          </a>
        </div>
        <div class="mono" style={{ fontSize: '12px', color: 'var(--text-3)', textAlign: 'center', marginTop: '-4px' }}>{t('tunerKeys')}</div>
      </section>
    </div>
  );
}
