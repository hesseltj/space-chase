// Copies the Fluent 3D emoji images that the source code uses into public/img/obj.
// Usage: node tools/copy-obj.mjs <path to @lobehub/fluent-emoji-3d/assets>
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.error('Give the folder of Fluent 3D .webp files.'); process.exit(1); }
const out = 'public/img/obj';
fs.mkdirSync(out, { recursive: true });

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|json)$/.test(f) && !f.endsWith('.test.ts')) files.push(p);
  }
})('src');

const re = /\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic}️?|[\u{1F3FB}-\u{1F3FF}])*|[0-9#*]️?⃣/gu;
const key = (e) => [...e].map((c) => c.codePointAt(0)).filter((c) => c !== 0xfe0f).map((c) => c.toString(16)).join('-');
const found = new Map();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(re)) found.set(key(m[0]), m[0]);

const available = new Map(fs.readdirSync(src).map((f) => [f.replace('.webp', '').split('-').filter((x) => x !== 'fe0f').join('-'), f]));
let copied = 0;
const missing = [];
for (const [k, e] of found) {
  const f = available.get(k);
  if (!f) { missing.push(e); continue; }
  fs.copyFileSync(path.join(src, f), path.join(out, `${k}.webp`));
  copied++;
}
console.log(`copied ${copied} images`);
if (missing.length) console.log('no image for:', missing.join(' '));
