import { useEffect, useRef } from 'preact/hooks';
import { engine } from '../audio/engine';
import { lang, t } from '../i18n';
import { route } from '../state/router';
import { setLang, settings } from '../state/store';
import { isMobile, shortcutsOpen } from '../state/ui';
import { dispatchKey } from './keys';
import { MobileHeader, TabBar, TopNav } from './components/Nav';
import { DeviceBanner, HiddenBanner, LiveRegions, ShortcutsDialog, UpdateToast } from './components/System';
import { ChordsScreen } from './screens/Chords';
import { MicScreen } from './screens/Mic';
import { PracticeScreen } from './screens/Practice';
import { ProgressionScreen } from './screens/Progression';
import { SettingsScreen } from './screens/Settings';
import { TunerScreen } from './screens/Tuner';

function globalKey(e: KeyboardEvent): boolean {
  if (e.key === '?') { shortcutsOpen.value = !shortcutsOpen.value; return true; }
  if (e.key === 'l' || e.key === 'L') { setLang(lang.value === 'en' ? 'tr' : 'en'); return true; }
  return false;
}

/** Runs before the screen handlers: while paused for a hidden tab, Space resumes (as the banner says). */
export function resumeKey(e: KeyboardEvent): boolean {
  if ((e.key === ' ' || e.code === 'Space') && engine.hiddenPaused.value) { void engine.resume(); return true; }
  return false;
}

export function App() {
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  const r = route.value;
  useEffect(() => {
    const h = (e: KeyboardEvent) => dispatchKey(e, globalKey, settings.value.shortcuts, resumeKey);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [r]);
  // Page title per screen (WCAG 2.4.2), in the current language.
  const titleKey = r === 'mic' ? 'step1' : r === 'chords' ? 'navChords' : r === 'practice' ? 'd1' : r === 'progression' ? 'd2' : r === 'settings' ? 'navSettings' : 'navTune';
  const title = `${t(titleKey)} · oscillo`;
  useEffect(() => { document.title = title; }, [title]);
  const mobile = isMobile.value;
  const screen = r === 'mic' ? <MicScreen /> : r === 'chords' ? <ChordsScreen /> : r === 'practice' ? <PracticeScreen /> : r === 'progression' ? <ProgressionScreen /> : r === 'settings' ? <SettingsScreen /> : <TunerScreen />;
  return (
    <div class={'app' + (mobile ? '' : ' fit')}>
      <a class="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>{t('skip')}</a>
      {mobile ? <MobileHeader /> : <TopNav />}
      <HiddenBanner />
      <DeviceBanner />
      <main id="main" ref={mainRef} tabIndex={-1} style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {screen}
      </main>
      {mobile && <TabBar />}
      <UpdateToast />
      <ShortcutsDialog />
      <LiveRegions />
    </div>
  );
}
