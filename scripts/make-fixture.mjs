// Writes a synthetic plucked A2 (110 Hz) as 16-bit mono WAV for the fake-mic E2E test.
// Usage: node scripts/make-fixture.mjs [out.wav]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'e2e/fixtures/a2.wav');
const sr = 48000, seconds = 12, f0 = 110, pluckEvery = 2;
const n = sr * seconds;
const pcm = new Int16Array(n);
for (let i = 0; i < n; i++) {
  const t = i / sr, tp = t % pluckEvery;
  const env = Math.min(1, tp / 0.004) * Math.exp(-tp * 0.9);
  let v = 0;
  for (let h = 1; h <= 8; h++) v += Math.sin(2 * Math.PI * f0 * h * t) / h;
  pcm[i] = Math.round(Math.max(-1, Math.min(1, 0.35 * env * v)) * 32767);
}
const data = Buffer.from(pcm.buffer);
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8);
hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(1, 22);
hdr.writeUInt32LE(sr, 24); hdr.writeUInt32LE(sr * 2, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([hdr, data]));
console.log('wrote', out);
