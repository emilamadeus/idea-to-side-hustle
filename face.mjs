import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 3 });
await p.goto('http://localhost:5180/?view=preview&squeeze#/md-files/2'); await p.waitForTimeout(3500);
await p.evaluate(() => deck.next()); await p.waitForTimeout(5600);
await p.screenshot({ path: '/private/tmp/claude-501/-Users-emilbarstad-Library-Application-Support-Claude-Work-scratch-workspaces-17270d8c-570a-40dd-baa4-3b9e7538805a-3fea4a86-6137-4eb8-a5f9-3a5030a6fb5a-scratch-2026-11-25-fceec4/cd88eddc-399e-4c5e-a291-0dbcc8c912bb/scratchpad/face.png', clip: { x: 1150, y: 500, width: 140, height: 160 } });
await b.close();
