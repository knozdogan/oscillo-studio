import { useEffect, useRef, useState } from 'preact/hooks';
import { engine } from '../../audio/engine';
import { detectBrowser, type MicProblem } from '../../audio/micErrors';
import { t, type Key } from '../../i18n';
import { navigate, route } from '../../state/router';
import { settings } from '../../state/store';
import { alertMsg, isMobile } from '../../state/ui';
import { ExternalIcon, MicIcon } from '../components/icons';

/** Mic access flow (boards MicAccess / MobileMicAccess): explain → asking → input check → denied / no mic. */
type Step = 'intro' | 'asking' | 'ready' | 'denied' | 'noMic' | 'insecure';
const BROWSERS = ['Chrome', 'Safari (Mac)', 'Firefox', 'iPhone · iPad', 'Android'];
const BKEYS = ['bChrome', 'bSafari', 'bFirefox', 'bIos', 'bAndroid'];
const fromProblem = (p: MicProblem): Step => (p === 'denied' ? 'denied' : p === 'insecure' ? 'insecure' : 'noMic');

/** Peak level → 0–100 meter (−60 dBFS … 0 dBFS); the top 12 % is the clip zone. */
export const levelPct = (peak: number) => Math.max(0, Math.min(100, Math.round(((20 * Math.log10(peak + 1e-9) + 60) / 60) * 100)));

export function MicScreen() {
  const [step, setStep] = useState<Step>(() => (engine.running ? 'ready' : engine.problem.value ? fromProblem(engine.problem.value) : 'intro'));
  const [browser, setBrowser] = useState<number>(() => detectBrowser(navigator.userAgent));
  const heardAt = useRef(-Infinity);
  const mobile = isMobile.value;

  const allow = async () => {
    setStep('asking');
    const ok = await engine.start();
    if (ok) { engine.setMode('idle'); setStep('ready'); alertMsg.value = ''; }
    else { const s = fromProblem(engine.problem.value ?? 'error'); setStep(s); if (s === 'denied') alertMsg.value = t('deniedTitle'); }
  };

  // Advance by itself once the user flips the browser setting (permission change is a hint only).
  useEffect(() => {
    if (step !== 'denied') return;
    let off = () => {};
    void engine.watchPermission((s) => { if (s === 'granted') void allow(); }).then((f) => { off = f; });
    return () => off();
  }, [step]);

  // Leaving the flow anywhere but the tuner releases the mic.
  useEffect(() => () => { if (route.value !== 'tune') engine.stop(); }, []);

  const pct = step === 'ready' ? levelPct(engine.level.value.peak) : 0;
  const now = performance.now();
  if (pct > 30) heardAt.current = now;
  const heard = now - heardAt.current < 1000;

  const bad = step === 'denied' || step === 'noMic' || step === 'insecure';
  const prog = step === 'ready' ? 1 : 0;
  const titles: Record<Step, [Key, Key]> = {
    intro: ['introTitle', 'introBody'], asking: ['askTitle', 'askBody'], ready: ['readyTitle', 'readyBody'],
    denied: ['deniedTitle', 'deniedBody'], noMic: ['noMicTitle', 'noMicBody'], insecure: ['insecureTitle', 'insecureBody']
  };
  const chName = [t('chLeft'), t('chRight'), t('chBoth')][settings.value.channel];
  const primary = step === 'intro' ? t('allow') : step === 'asking' ? t('waiting') : t('tryAgain');

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'center', padding: mobile ? '4px 16px 20px' : '8px 28px 28px' }}>
      <div style={{ width: mobile ? '100%' : '680px', borderRadius: mobile ? 0 : '24px', background: mobile ? 'transparent' : 'var(--surface-1)', padding: mobile ? 0 : '36px 40px', display: 'flex', flexDirection: 'column', gap: mobile ? '14px' : '20px' }}>
        <ol aria-label={t('stepsAria')} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: '8px' }}>
          {(['step1', 'step2', 'step3'] as Key[]).map((k, i) => (
            <li key={k} aria-current={i === prog ? 'step' : undefined} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ height: '4px', borderRadius: '99px', background: i < prog ? 'var(--ok)' : i === prog ? (bad ? 'var(--warn)' : 'var(--text)') : 'var(--line)' }} />
              <span style={{ fontSize: '12px', color: i === prog ? 'var(--text)' : 'var(--text-3)' }}>{t(k)}</span>
            </li>
          ))}
        </ol>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ width: mobile ? '48px' : '60px', height: mobile ? '48px' : '60px', flexShrink: 0, borderRadius: '99px', background: bad ? 'var(--warn-bg)' : step === 'ready' ? 'var(--ok-bg)' : 'var(--surface-3)', color: bad ? 'var(--warn)' : step === 'ready' ? 'var(--ok)' : 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MicIcon size={mobile ? 22 : 28} slash={bad} />
          </span>
          <h1 style={{ fontSize: mobile ? '26px' : '34px', fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.1 }}>{t(titles[step][0])}</h1>
        </div>
        <p style={{ fontSize: mobile ? '15px' : '16px', lineHeight: 1.55, color: 'var(--text-2)' }}>{t(titles[step][1])}</p>

        {step === 'intro' && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {([['✓', 'var(--ok)', 'p1h', 'p1t'], ['↯', 'var(--text)', 'p2h', 'p2t'], ['♪', 'var(--text)', 'p3h', 'p3t']] as [string, string, Key, Key][]).map(([icon, color, h, x]) => (
              <li key={h} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '12px 14px', borderRadius: '14px', background: 'var(--surface-3)', fontSize: '14px', lineHeight: 1.5 }}>
                <span aria-hidden="true" style={{ color, fontWeight: 700 }}>{icon}</span>
                <span><b style={{ fontWeight: 600 }}>{t(h)}</b> <span style={{ color: 'var(--text-2)' }}>{t(x)}</span></span>
              </li>
            ))}
          </ul>
        )}

        {step === 'asking' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px', borderRadius: '14px', border: '1px dashed var(--fret-wire)', fontSize: '14px', color: 'var(--text-2)' }}>
            <ExternalIcon />{t('askHint')}
          </div>
        )}

        {step === 'ready' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px', borderRadius: '16px', background: 'var(--surface-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-3)' }}>{t('input')}</span>
              <a href="#/settings/input" style={{ color: 'var(--text)', textDecoration: 'underline' }}>{t('changeInSettings')}</a>
            </div>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>{(engine.deviceLabel.value || t('defaultDevice')) + ' · ' + chName}</div>
            <div role="meter" aria-label={t('levelAria')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ position: 'relative', height: '14px', borderRadius: '99px', background: 'var(--surface-1)', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct + '%', background: 'var(--ok)', borderRadius: '99px' }} />
              <div style={{ position: 'absolute', left: '88%', top: 0, bottom: 0, right: 0, background: 'var(--warn-bg)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-3)' }}><span>{t('quiet')}</span><span style={{ color: 'var(--warn)' }}>{t('tooLoud')}</span></div>
            <div role="status" style={{ fontSize: '14px', fontWeight: 600, color: heard ? 'var(--ok)' : 'var(--text-3)' }}>{heard ? t('heard') : t('playAString')}</div>
          </div>
        )}

        {step === 'denied' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div role="tablist" aria-label={t('browserAria')} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {BROWSERS.map((name, k) => (
                <button key={name} type="button" role="tab" aria-selected={k === browser ? 'true' : 'false'} onClick={() => setBrowser(k)} class="btn-ghost"
                  style={{ minHeight: '44px', padding: '0 14px', borderRadius: '99px', border: `1px solid ${k === browser ? 'var(--text)' : 'var(--fret-wire)'}`, background: k === browser ? 'var(--surface-sel)' : 'transparent', fontSize: '13px', fontWeight: 600 }}>{name}</button>
              ))}
            </div>
            <div role="tabpanel" aria-label={BROWSERS[browser]}>
              <ol style={{ margin: 0, padding: '14px 16px 14px 34px', borderRadius: '14px', background: 'var(--surface-3)', fontSize: '14px', lineHeight: 1.7 }}>
                {[1, 2, 3].map((n) => <li key={n}>{t((BKEYS[browser] + n) as Key)}</li>)}
              </ol>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t('autoAdvance')}</div>
          </div>
        )}

        {step === 'noMic' && (
          <ul style={{ margin: 0, padding: '14px 16px 14px 34px', borderRadius: '14px', background: 'var(--surface-3)', fontSize: '14px', lineHeight: 1.7 }}>
            <li>{t('nm1')}</li><li>{t('nm2')}</li><li>{t('nm3')}</li>
          </ul>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: mobile ? 'column' : 'row', gap: '10px' }}>
          {step === 'ready' ? (
            <a href="#/tune" class="btn-primary" style={{ flex: 1, minHeight: '52px', borderRadius: '14px', color: 'var(--bg)', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t('startTuning')}</a>
          ) : step !== 'insecure' && (
            <button type="button" class="btn-primary" aria-disabled={step === 'asking' ? 'true' : undefined} onClick={() => { if (step !== 'asking') void allow(); }}
              style={{ flex: 1, width: '100%', minHeight: '52px', borderRadius: '14px', fontSize: '16px', ...(step === 'asking' ? { background: 'var(--surface-sel)', color: 'var(--text-3)' } : {}) }}>{primary}</button>
          )}
          <button type="button" class="btn-secondary" onClick={() => { engine.stop(); navigate('chords'); }}
            style={{ flex: 1, minHeight: '52px', borderRadius: '14px', fontSize: '15px', padding: '0 12px' }}>{t('notNow')}</button>
        </div>
        <p style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--text-3)' }}>{t('privacyShort')}</p>
      </div>
    </div>
  );
}
