// Collects the licence texts of everything shipped to the browser into public/third-party-licenses.txt.
// MIT and OFL-1.1 both require the notice to travel with the copies we serve.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SHIPPED = ['preact', '@preact/signals', '@preact/signals-core', 'pitchy', 'fft.js', 'workbox-window', 'workbox-core', 'workbox-precaching', 'workbox-routing', 'workbox-strategies', '@fontsource-variable/geist', '@fontsource-variable/geist-mono'];
const parts = ['Third-party software shipped with oscillo (see README.md in the source repository).', ''];
for (const name of SHIPPED) {
  const dir = `node_modules/${name}`;
  if (!existsSync(dir)) continue;
  const pkg = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license'].map((f) => `${dir}/${f}`).find(existsSync);
  let text = file ? readFileSync(file, 'utf8').trim() : '';
  if (!text && name === 'fft.js') {
    // fft.js has no LICENSE file; its MIT notice is at the end of the README.
    const readme = readFileSync(`${dir}/README.md`, 'utf8');
    text = readme.slice(readme.indexOf('This software is licensed under the MIT License')).trim();
  }
  parts.push('='.repeat(72), `${name} ${pkg.version} (${pkg.license})`, '='.repeat(72), text, '');
}
writeFileSync('public/third-party-licenses.txt', parts.join('\n'));
console.log('wrote public/third-party-licenses.txt');
