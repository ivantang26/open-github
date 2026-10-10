import { spawn } from 'node:child_process';
import { chromium, expect } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { sha256 } from './lib/source';
const bytes = await readFile('release/replay/bundle.json'), bundle = JSON.parse(bytes.toString('utf8'));
const child = spawn(process.execPath, ['scripts/replay-server.mjs', 'release/replay'], { env: { ...process.env, PORT: '4325' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let started = false; child.stdout.on('data', () => { started = true; }); child.stderr.on('data', () => {});
const browser = await chromium.launch(), page = await browser.newPage();
let failure: string | undefined;
const external: string[] = [], errors: string[] = [];
page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:4325/')) external.push(r.url()); }); page.on('pageerror', e => errors.push(e.message));
try {
  for (let i = 0; !started && i < 100; i++) { if (child.exitCode !== null) throw new Error('Replay server could not start on its dedicated port.'); await new Promise(r => setTimeout(r, 100)); }
  if (!started) throw new Error('Replay startup timed out.');
  for (const projectId of Object.keys(bundle.projects)) {
    await page.goto(`http://127.0.0.1:4325/demo?project=${projectId}#history`);
    await expect(page.locator('.receipt-card')).toHaveCount(1);
    await expect(page.getByText('Recorded replay · not executing. Execution and publication are disabled.')).toBeVisible();
    const receiptId = await page.evaluate(async project => (await (await fetch(`/api/v1/demo?project=${project}`)).json()).receipts[0].id, projectId);
    if (receiptId !== bundle.projects[projectId].snapshot.receipts[0].id) throw new Error('Replay does not match its retained snapshot.');
    await page.getByRole('button', { name: 'Repository', exact: true }).click();
    await expect(page.locator('.source-code')).not.toContainText('Loading'); await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Work', exact: true }).click(); await expect(page.getByRole('button', { name: 'New task', exact: true })).toBeDisabled();
  }
  const denied = await fetch('http://127.0.0.1:4325/api/v1/projects/relayboard/commands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  if (denied.status !== 403 || external.length || errors.length) throw new Error('Replay did not preserve read-only, offline-asset or error-free behavior.');
} catch (e) { failure = (e as Error).message; }
finally { await browser.close(); if (child.exitCode === null) { const done = new Promise<void>(resolve => child.once('exit', () => resolve())); child.kill('SIGTERM'); await done; } }
await writeFile('release/replay-check.json', JSON.stringify({ schemaVersion: 1, kind: 'standalone-replay-check', passed: !failure, recordedAt: new Date().toISOString(), bundleDigest: sha256(bytes), projects: Object.keys(bundle.projects), externalRequests: external.length, browserErrors: errors, failure, limitation: 'Read-only replay playback only. This does not execute the recorded workflow again.' }, null, 2));
if (failure) { console.error(failure); process.exitCode = 1; } else console.log('PASS standalone replay for both projects, no external requests, no mutation endpoint.');
