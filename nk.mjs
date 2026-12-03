import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' });
const errs = [];
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 0.6 });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:5180/?view=preview&combo#/md-files/2'); await p.waitForTimeout(3500);
await p.evaluate(() => deck.next());
const t0 = Date.now();
const ts = [1300, 2200, 3100, 4100, 4900, 6000, 7900, 8900, 9150, 9400, 10600];
for (const t of ts) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t0))); await p.screenshot({ path: '/private/tmp/claude-501/-Users-emilbarstad-Library-Application-Support-Claude-Work-scratch-workspaces-17270d8c-570a-40dd-baa4-3b9e7538805a-3fea4a86-6137-4eb8-a5f9-3a5030a6fb5a-scratch-2026-11-25-fceec4/cd88eddc-399e-4c5e-a291-0dbcc8c912bb/scratchpad/sq-' + t + '.png', clip: { x: 200, y: 40, width: 1400, height: 780 } }); }
console.log(errs);
await b.close();
