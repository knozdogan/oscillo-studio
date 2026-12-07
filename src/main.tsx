import { effect } from '@preact/signals';
import { render } from 'preact';
import { engine } from './audio/engine';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/app.css';
import { initPwa } from './state/pwa';
import { initRouter } from './state/router';
import { initStore, settings } from './state/store';
import { initUi } from './state/ui';
import { App } from './ui/App';

initStore();
initRouter();
initUi();
// Input settings follow the store (device change restarts the mic; gain and channel apply live).
// Sensitivity goes to the worker only when it changes (other settings, e.g. BPM, must not reset onsets).
let sentSensitivity: number | null = null;
effect(() => {
  const s = settings.value;
  engine.configure({ gainDb: s.gainDb, channel: s.channel, deviceId: s.deviceId });
  if (s.sensitivity !== sentSensitivity) { sentSensitivity = s.sensitivity; engine.send({ type: 'sensitivity', level: s.sensitivity }); }
});
render(<App />, document.getElementById('app')!);
void initPwa();
