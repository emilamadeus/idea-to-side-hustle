// Builds the phones' copy of the talk into the order site (ved/public/deck/, served at
// ved.atladeus.com/deck/; html-deck's finale opens it on every phone). Built in mode "phone", where
// .env.phone empties the relay key, and checked afterwards: if the key from .env.local shows up in
// any built file, the folder is deleted and this fails. Run by npm run ved:deploy.
import { build } from 'vite';
import { readFileSync, readdirSync, statSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'ved/public/deck';
rmSync(OUT, { recursive: true, force: true });
await build({ mode: 'phone', logLevel: 'warn', build: { outDir: OUT, emptyOutDir: true } });
mkdirSync(`${OUT}/docs`, { recursive: true });
copyFileSync('docs/spec.html', `${OUT}/docs/spec.html`); // the spec slide shows it in a frame

let key = '';
try { key = (readFileSync('.env.local', 'utf8').match(/^VITE_VED_KEY=(.*)$/m)?.[1] || '').trim().replace(/^["']|["']$/g, ''); } catch {}
const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const all = files(OUT);
if (key && all.some((f) => /\.(js|html|css|json|map)$/.test(f) && readFileSync(f, 'utf8').includes(key))) {
  rmSync(OUT, { recursive: true, force: true });
  console.error('ved:deck: the relay key ended up in the build; deleted it. Nothing was deployed.');
  process.exit(1);
}
const mb = all.reduce((n, f) => n + statSync(f).size, 0) / 1e6;
console.log(`built the phones' copy → ${OUT} (${all.length} files, ${mb.toFixed(1)} MB, no relay key)`);
