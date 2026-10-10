import { chromium, expect } from '@playwright/test';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { localApp } from './lib/local-app';
import { sourceIdentity, sha256 } from './lib/source';
import { routekit } from '../packages/projects/catalog';
import type { Snapshot } from '../packages/domain/types';
const flag = process.argv.indexOf('--seconds'), seconds = flag < 0 ? 360 : Number(process.argv[flag + 1]);
if (!Number.isFinite(seconds) || seconds < 30 || seconds > 540) throw new Error('Use --seconds 30..540. Recordings shorter than 300 seconds are explicitly previews.');
await mkdir('release/video-work', { recursive: true });
const app = await localApp(4322, `.test-data/recording-${Date.now()}`);
const browser = await chromium.launch().catch(async error => { await app.stop(); throw error; });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: 'release/video-work', size: { width: 1440, height: 1000 } }, reducedMotion: 'reduce' });
const page = await context.newPage(), video = page.video()!;
const startedAt = new Date().toISOString(), started = Date.now();
const scenes: { title: string; narration: string; startSeconds: number; endSeconds: number }[] = [];
const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
const screenshot = async (name: string) => {
  const position = await page.evaluate(() => { document.getElementById('capture-note')?.remove(); const position = { top: scrollY, padding: document.body.style.paddingBottom }; document.body.style.paddingBottom = ''; window.scrollTo({ top: 0, behavior: 'instant' }); return position; });
  await page.screenshot({ path: `release/${name}.png`, fullPage: true, animations: 'disabled' });
  await page.evaluate(({ top, padding }) => { document.body.style.paddingBottom = padding; window.scrollTo({ top, behavior: 'instant' }); }, position);
};
async function scene(title: string, narration: string, show: () => Promise<void>) {
  const begin = Date.now();
  await show();
  await page.evaluate(({ title, narration }) => {
    document.getElementById('capture-note')?.remove();
    const note = document.createElement('aside'); note.id = 'capture-note'; note.setAttribute('aria-label', 'Recording narration');
    note.style.cssText = 'position:fixed;z-index:200;bottom:0;left:0;right:0;background:#142e27;color:#edf4e8;padding:14px 30px 18px;box-shadow:0 -4px 24px #142e2715;pointer-events:none;font-family:Arial,sans-serif;line-height:1.5;';
    const disclaimer = document.createElement('div'); disclaimer.textContent = 'LOCAL DETERMINISTIC WALKTHROUGH  |  Real Git, no model calls or deployed Cloudflare execution'; disclaimer.style.cssText = 'font-size:10px;letter-spacing:1px;color:#bdd0b8;margin-bottom:4px;';
    const heading = document.createElement('strong'); heading.textContent = title; heading.style.cssText = 'display:block;font-size:19px;font-weight:600;';
    const text = document.createElement('p'); text.textContent = narration; text.style.cssText = 'font-size:14px;color:#edf4e8!important;margin:5px 0 0;max-width:1280px;';
    note.append(disclaimer, heading, text); (document.querySelector('dialog[open]') || document.body).append(note);
    if (getComputedStyle(text).color !== 'rgb(237, 244, 232)') throw new Error('Recording caption contrast was overridden by application styles.');
    document.documentElement.style.scrollPaddingBottom = '160px'; document.body.style.paddingBottom = '160px';
  }, { title, narration });
  await page.waitForTimeout(Math.max(500, seconds * 1000 / 20 - (Date.now() - begin)));
  scenes.push({ title, narration, startSeconds: (begin - started) / 1000, endSeconds: (Date.now() - started) / 1000 });
  console.log(`Recorded ${scenes.length}/20: ${title}`);
}
let completed = false, recordingError: unknown;
try {
  await page.goto(app.origin); await expect(page.locator('.mesh-stream')).toHaveCount(3);
  await scene('Independent work. Shared intent.', 'ChangeMesh makes parallel coding work reviewable. A versioned contract anchors independent attempts, immutable fragments, alternative integrations, and a decision about exactly what reaches main.', async () => {});
  await scene('The contract is the authority', 'Tasks share accepted outcomes and bounded source paths. A discussion note cannot change these instructions. Every attempt retains the contract revision, base commit and execution policy it received.', async () => { await page.getByRole('button', { name: 'View contract' }).click(); });
  await scene('A run begins with explicit scope', 'This recording uses reviewed fixture patches in separate real Git repositories. It demonstrates the workflow, not autonomous intelligence. Production isolation and cloud execution are separate checks.', async () => { await page.keyboard.press('Escape'); await page.getByRole('link', { name: 'Work', exact: true }).click(); await page.getByRole('button', { name: 'Start a run' }).click(); });
  await scene('Parallel attempts produce independent fragments', 'The coordinator dispatches the three approved tasks. Each attempt has its own repository, bounded turns, a renewable lease, and an immutable context. No shared checkout is being edited concurrently.', async () => { await page.getByRole('button', { name: 'Confirm & run' }).click(); await expect(page.locator('.task-card.review')).toHaveCount(3); });
  await scene('Checkpoint and provenance travel with the work', 'Open an attempt to inspect its exact context and retained checkpoint. Interruption revokes its authority. A replacement can resume that checkpoint without silently inheriting changed instructions.', async () => { await page.locator('.task-card').filter({ hasText: 'Make every CSV field safe' }).click(); });
  await scene('Meet at a shared surface', 'Two fragments touch the same export function. Scoped signals let people and live-agent tools discuss assumptions, but never grant permissions or replace checks. Fixture workers only broadcast scripted plans.', async () => { await page.keyboard.press('Escape'); await page.getByRole('link', { name: 'Mesh', exact: true }).click(); await page.getByLabel('Share an assumption or ask a question').fill('Keep headers opt-in and escape every raw cell exactly once.'); await page.getByRole('button', { name: 'Share signal' }).click(); });
  await scene('Keep an alternative, not a mystery branch', 'A weave pins selected candidate commits, their base, contract, policy and validation profile. Saving a possible integration does not move main or rewrite any original fragment.', async () => { await page.getByLabel('Name this weave').fill('Original fragments'); await page.getByRole('button', { name: 'Save weave', exact: true }).click(); });
  const raw = page.getByRole('article', { name: 'Original fragments', exact: true });
  await scene('The first rehearsal exposes a real conflict', 'This is an actual Git conflict, not a drawn warning. Both independently useful changes edit the same function. The failed alternative remains inspectable rather than being replaced by a happy-path screenshot.', async () => { await raw.getByRole('button', { name: 'Rehearse', exact: true }).click(); await expect(raw.getByText('Textual conflict', { exact: true })).toBeVisible(); });
  await scene('A labeled fixture resolution is an explicit choice', 'The second weave uses the reviewed CSV fixture resolver. It is deterministic and versioned, not a general semantic-merge agent. Both intentions and the original conflicting trial remain visible.', async () => { await page.getByLabel('Name this weave').fill('Both intentions preserved'); await page.getByLabel('Use the CSV fixture resolution').check(); await page.getByRole('button', { name: 'Save weave', exact: true }).click(); });
  const resolved = page.getByRole('article', { name: 'Both intentions preserved', exact: true });
  await scene('Compare observed futures before moving main', 'Rehearsal validates the exact integrated tree against the controller-owned oracle. Expected results stay outside candidate execution. Passing one alternative does not erase the failed alternative.', async () => { await resolved.getByRole('button', { name: 'Rehearse', exact: true }).click(); await expect(resolved.getByText(/12\/12 protected checks passed/)).toBeVisible(); await screenshot('mesh-weave-comparison'); await page.locator('.weave-shelf').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' })); });
  await scene('Review the actual diff', 'The reviewer opens the chosen trial, not simply the newest result. Its immutable code changes and selected candidates are visible. Main remains unchanged until separate approval and publication.', async () => { await resolved.getByRole('button', { name: 'Review trial' }).click(); await page.getByRole('tab', { name: 'Diff', exact: true }).click(); await page.getByRole('button', { name: 'src/export.ts', exact: true }).click(); });
  await scene('Observe behavior instead of trusting a claim', 'Twelve protected checks cover the bounded RelayBoard contract, including header and escaping composition. These observations do not prove universal correctness or make the local VM an operating-system sandbox.', async () => { await page.getByRole('tab', { name: /Evidence/ }).click(); });
  await scene('Approval binds an exact review tuple', 'Approval covers the commit, expected main head, selected fragments, contract, policy and evidence. Changed inputs require a new review. This automated recording clicks the UI; it does not measure human review time.', async () => { await page.getByRole('button', { name: /^Approve [a-f0-9]{7}$/ }).click(); await expect(page.getByRole('button', { name: /^Publish [a-f0-9]{7} to main$/ })).toBeVisible(); await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); });
  await scene('Publish once, then reconcile', 'Publication is a separate guarded Git update. The coordinator records a durable reservation and verifies canonical main before issuing a receipt. A retry must not duplicate the recorded integration.', async () => { await page.getByRole('button', { name: /^Publish [a-f0-9]{7} to main$/ }).click(); await expect(page.getByText('Verified on main. Explained by a receipt.')).toBeVisible(); await page.getByText('Verified on main. Explained by a receipt.').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); });
  await scene('A receipt explains what reached main', 'The receipt retains the approved commit, prior head, evidence and contributing candidates. Standard Git remains the source history. Reverting creates a new reviewed commit rather than deleting the earlier record.', async () => { await page.getByRole('button', { name: 'View integration receipt' }).click(); await page.locator('.receipt-card').click(); });
  await scene('The model is no longer tied to CSV', 'Projects have separate retained histories. RouteKit supplies a second reviewed profile: encoded path segments, stable query strings and helpful route summaries. Switching projects does not reset RelayBoard.', async () => { await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Switch project' }).click(); await page.getByLabel('Reviewed profile').selectOption('routekit'); await page.getByLabel('Project ID', { exact: true }).fill('routekit-demo'); });
  await scene('Run the same lifecycle on RouteKit', 'The coordinator, tool scopes and pure-TypeScript observation harness are profile-driven. Limits allow 128 tasks and up to 16 concurrent attempts; the separate regression suite exercises eight independent Git attempts.', async () => { await page.getByRole('button', { name: 'Create project', exact: true }).click(); await expect(page).toHaveURL(/project=routekit-demo/); await page.getByRole('link', { name: 'Work', exact: true }).click(); await page.getByRole('button', { name: 'Start a run' }).click(); await page.getByRole('button', { name: 'Confirm & run' }).click(); await expect(page.locator('.task-card.review')).toHaveCount(3); });
  await scene('Explicit replacement files, not a forced fixture', 'Observed conflicts can also be resolved by supplying complete replacement files. This demo pastes a reviewed resolution. The record captures its actor and digest, then independently validates the new integration.', async () => { await page.getByRole('link', { name: /^Review/ }).click(); await page.getByRole('button', { name: 'Build integration', exact: true }).click(); await page.getByRole('button', { name: 'Resolve explicitly' }).click(); await page.getByLabel('Replacement for src/url.ts').fill(routekit.fixtureResolution!.files['src/url.ts']); });
  await scene('The second project also reaches a reviewed receipt', 'The RouteKit checks independently observe the selected behaviors and their composition. Approval and publication are still separate operations. Extensibility does not relax the evidence or exact-head requirements.', async () => { await page.getByRole('button', { name: 'Build and validate' }).click(); await expect(page.getByText('Ready for review', { exact: true })).toBeVisible(); await page.getByRole('tab', { name: /Evidence/ }).click(); await page.getByRole('button', { name: /^Approve [a-f0-9]{7}$/ }).click(); await page.getByRole('button', { name: /^Publish [a-f0-9]{7} to main$/ }).click(); await expect(page.getByText('Verified on main. Explained by a receipt.')).toBeVisible(); await screenshot('routekit-reviewed'); await page.getByText('Verified on main. Explained by a receipt.').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); });
  await scene('A reproducible local prototype, with explicit release gates', 'The replay is read-only. Workers, Artifacts, Containers, Access, D1, R2 and real-provider tooling exist in source, but deployed execution, live collaboration, legal approval and submission require their own evidence.', async () => { await page.goto(`${app.origin}/demo?project=routekit-demo#history`); await expect(page.locator('.receipt-card')).toHaveCount(1); });
  if (errors.length) throw new Error(`Browser runtime errors occurred: ${errors.join('; ')}`);
  const projects: Record<string, { snapshot: Snapshot; files: Record<string, string> }> = {};
  for (const projectId of ['relayboard', 'routekit-demo']) {
    const prefix = `${app.origin}/api/v1/projects/${projectId}`;
    const snapshot = await (await fetch(prefix)).json() as Snapshot;
    if (snapshot.receipts.length !== 1 || snapshot.mode !== 'deterministic') throw new Error('Recording did not produce exactly one deterministic receipt per project.');
    const files = Object.fromEntries(await Promise.all(snapshot.project.profile!.files.map(async name => { const r = await fetch(`${prefix}/files?path=${encodeURIComponent(name)}&oid=${snapshot.project.canonicalHead}`); if (!r.ok) throw new Error('Pinned export failed.'); return [name, (await r.json() as { content: string }).content]; })));
    projects[projectId] = { snapshot: { ...snapshot, replay: true, readOnly: true, authRequired: false }, files };
  }
  await rm('release/replay', { recursive: true, force: true }); await mkdir('release/replay', { recursive: true });
  await cp('dist/web', 'release/replay/web', { recursive: true }); await cp('scripts/replay-server.mjs', 'release/replay/server.mjs');
  await writeFile('release/replay/bundle.json', JSON.stringify({ schemaVersion: 1, source: await sourceIdentity(), projects }, null, 2));
  await writeFile('release/replay/README.txt', 'ChangeMesh recorded replay\nRun: node server.mjs (Node 24+)\nOpen: http://127.0.0.1:4324/demo\nRouteKit: http://127.0.0.1:4324/demo?project=routekit-demo#history\nRead-only: no Git, models, Cloudflare access, npm install or network font service is required.\nThis is recorded local deterministic data, not deployed execution evidence.\n');
  completed = true;
} catch (error) { recordingError = error; await page.screenshot({ path: 'release/demo-capture-failure.png' }).catch(() => {}); }
finally { try { await context.close(); } finally { await app.stop(); } }
try { if (completed) {
  const destination = path.resolve(seconds < 300 ? 'release/demo-preview.webm' : 'release/demo-local.webm');
  await video.saveAs(destination); await video.delete();
  const probe = await browser.newPage(); await probe.goto(pathToFileURL(destination).href);
  await probe.waitForFunction(() => { const video = document.querySelector('video'); return video && Number.isFinite(video.duration) && video.duration > 0; });
  const durationSeconds = await probe.evaluate(() => document.querySelector('video')!.duration); await probe.close();
  const report = { schemaVersion: 1, kind: 'recorded-local-demo', passed: true, startedAt, finishedAt: new Date().toISOString(), source: await sourceIdentity(), file: path.relative(process.cwd(), destination).replaceAll('\\', '/'), sha256: sha256(await readFile(destination)), durationSeconds, competitionLength: durationSeconds >= 300 && durationSeconds <= 600, audio: false, captions: true, scenes, browserErrors: errors, limitation: 'Captioned automated browser recording of real local deterministic workflows. No cloud or live-model evidence; not yet approved for public distribution or final submission.' };
  await writeFile(seconds < 300 ? 'release/demo-preview.json' : 'release/demo-recording.json', JSON.stringify(report, null, 2));
  console.log(`Saved ${report.file}: ${Math.round(durationSeconds)} seconds. Read-only replay: release/replay/.`);
} } finally { await browser.close(); }
if (recordingError) throw recordingError;
