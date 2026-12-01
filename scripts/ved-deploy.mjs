// Deploys the relay and waits until the room on ved.atladeus.com really runs the new code.
// Once, a deploy left the room on the old code although Cloudflare listed the new version as
// live; a second deploy fixed it. So: deploy, ask the room for its version (/api/version) for up
// to a minute, and if it is still old, deploy once more and ask again.
import { execSync } from 'node:child_process';

const URL_ = 'https://ved.atladeus.com/api/version';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function deploy() {
  const out = execSync('npm --prefix ved run deploy', { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
  process.stdout.write(out);
  const id = out.match(/Current Version ID:\s*([0-9a-f-]+)/i)?.[1];
  if (!id) throw new Error('could not read the version id from wrangler');
  return id;
}
async function live(id, seconds) {
  for (let t = 0; t < seconds; t += 3) {
    try { const r = await fetch(`${URL_}?t=${Date.now()}`); const j = await r.json(); if (j.id === id) return true; } catch {}
    await wait(3000);
  }
  return false;
}

let id = deploy();
if (await live(id, 60)) { console.log(`The room runs ${id}.`); process.exit(0); }
console.log('The room still runs older code. Deploying once more.');
id = deploy();
if (await live(id, 90)) { console.log(`The room runs ${id}.`); process.exit(0); }
console.error(`WARNING: the room on ved.atladeus.com does not run ${id} yet. Run npm run ved:deploy again before the talk.`);
process.exit(1);
