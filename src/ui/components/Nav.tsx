import { engine } from '../../audio/engine';
import { lang, t } from '../../i18n';
import { route } from '../../state/router';
import { setLang } from '../../state/store';
import { ChordsIcon, GearIcon, PracticeIcon, TuneIcon } from './icons';

/** Mic status: 8px dot plus label, bound to the real engine state (spec §1.2). */
export function MicStatus({ small = false }: { small?: boolean }) {
  const st = engine.status.value;
  const on = st === 'on', paused = st === 'paused';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: small ? '6px' : '8px', fontSize: small ? '12px' : '13px', color: on ? 'var(--text-2)' : 'var(--text-3)' }}>
      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '99px', background: on ? 'var(--ok)' : 'var(--idle)' }} />
      {on ? t('listening') : paused ? t('paused') : t('micIdle')}
    </div>
  );
}

export function LangSwitch({ small = false }: { small?: boolean }) {
  const btn = (code: 'en' | 'tr', label: string) => (
    <button type="button" class="chip-opt" aria-pressed={lang.value === code ? 'true' : 'false'} lang={code} onClick={() => setLang(code)}
      style={{ minWidth: '44px', minHeight: '36px', border: 0, padding: small ? '5px 8px' : '6px 10px', borderRadius: '7px', fontSize: small ? '12px' : '13px', fontWeight: 600, background: lang.value === code ? 'var(--surface-sel)' : 'transparent', color: 'var(--text)' }}>
      {label}
    </button>
  );
  return (
    <div role="group" aria-label={t('language')} style={{ display: 'flex', padding: '3px', borderRadius: '10px', background: 'var(--surface-1)' }}>
      {btn('en', 'EN')}{btn('tr', 'TR')}
    </div>
  );
}

function SettingsLink() {
  return (
    <a href="#/settings" aria-label={t('navSettings')} aria-current={route.value === 'settings' ? 'page' : undefined} class="btn-ghost"
      style={{ width: '44px', height: '44px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)' }}>
      <GearIcon />
    </a>
  );
}

const isPractice = () => route.value === 'practice' || route.value === 'progression';

export function TopNav() {
  const item = (href: string, label: string, on: boolean) => (
    <a href={href} aria-current={on ? 'page' : undefined}
      style={{ padding: '8px 16px', borderRadius: '9px', fontSize: '14px', background: on ? 'var(--surface-sel)' : 'transparent', color: on ? 'var(--text)' : undefined, fontWeight: on ? 600 : 400 }}>
      {label}
    </a>
  );
  return (
    <header style={{ height: '64px', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '36px' }}>
        <a href="#/tune" style={{ fontWeight: 700, fontSize: '19px', letterSpacing: '-0.03em', color: 'var(--text)' }}>{t('appName')}</a>
        <nav aria-label={t('mainNav')} style={{ display: 'flex', gap: '2px', padding: '4px', borderRadius: '12px', background: 'var(--surface-1)' }}>
          {item('#/tune', t('navTune'), route.value === 'tune')}
          {item('#/chords', t('navChords'), route.value === 'chords')}
          {item('#/practice', t('navPractice'), isPractice())}
        </nav>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <MicStatus />
        <LangSwitch />
        <SettingsLink />
      </div>
    </header>
  );
}

export function MobileHeader() {
  return (
    <header style={{ height: '56px', padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
      <a href="#/tune" style={{ fontWeight: 700, fontSize: '18px', letterSpacing: '-0.03em', color: 'var(--text)' }}>{t('appName')}</a>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <MicStatus small />
        <LangSwitch small />
        <SettingsLink />
      </div>
    </header>
  );
}

export function TabBar() {
  const tab = (href: string, label: string, icon: preact.ComponentChildren, on: boolean) => (
    <a href={href} aria-current={on ? 'page' : undefined}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', fontSize: '12px', color: on ? 'var(--text)' : 'var(--text-3)', fontWeight: on ? 600 : 400, minHeight: '44px' }}>
      {icon}{label}
    </a>
  );
  return (
    <nav class="tabbar" aria-label={t('mainNav')} style={{ height: '76px', padding: '8px 16px 18px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', borderTop: '1px solid var(--surface-3)' }}>
      {tab('#/tune', t('navTune'), <TuneIcon />, route.value === 'tune')}
      {tab('#/chords', t('navChords'), <ChordsIcon />, route.value === 'chords')}
      {tab('#/practice', t('navPractice'), <PracticeIcon />, isPractice())}
    </nav>
  );
}
