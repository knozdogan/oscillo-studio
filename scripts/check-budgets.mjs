// Performance budgets from spec §17, checked against dist/ after `vite build`.
import { readdirSync, readFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';

const kb = (n) => (n / 1024).toFixed(1) + ' kB';
const br = (f) => brotliCompressSync(readFileSync(f)).length;
const assets = readdirSync('dist/assets');
const html = readFileSync('dist/index.html', 'utf8');
const initial = [...html.matchAll(/(?:src|href)="[^"]*assets\/([^"]+\.js)"/g)].map((m) => m[1]);
const find = (re) => assets.find((f) => re.test(f));
const worklet = find(/^capture\.worklet-.*\.js$/), worker = find(/^analysis\.worker-.*\.js$/);
const sw = readFileSync('dist/sw.js', 'utf8');

const checks = [
  ['Initial JS (brotli)', initial.reduce((s, f) => s + br('dist/assets/' + f), 0), 60 * 1024],
  ['Worklet chunk (brotli)', worklet ? br('dist/assets/' + worklet) : Infinity, 15 * 1024],
  ['Analysis worker chunk (brotli)', worker ? br('dist/assets/' + worker) : Infinity, 40 * 1024]
];
let fail = false;
for (const [name, size, max] of checks) {
  const ok = size <= max;
  fail ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${kb(size)} (budget ${kb(max)})`);
}
for (const f of [worklet, worker]) {
  const ok = !!f && sw.includes(f);
  fail ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} precached for offline use: ${f}`);
}
const fonts = assets.filter((f) => f.endsWith('.woff2'));
const fontsOk = fonts.length === 4 && fonts.every((f) => /latin(-ext)?-wght/.test(f));
fail ||= !fontsOk;
console.log(`${fontsOk ? 'ok  ' : 'FAIL'} fonts: ${fonts.length} self-hosted variable woff2 (Latin + Latin Extended)`);
process.exit(fail ? 1 : 0);
