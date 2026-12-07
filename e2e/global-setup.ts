import { execFileSync } from 'node:child_process';

export default function globalSetup() {
  execFileSync(process.execPath, ['scripts/make-fixture.mjs', 'e2e/fixtures/a2.wav'], { stdio: 'inherit' });
}
