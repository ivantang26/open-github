import { mkdir, open, readFile, unlink, writeFile } from 'node:fs/promises';
import type { SpendingApproval } from './cloud-client';
import { sha256 } from './source';
// A conservative local guard against accidental repeated trials, not a provider invoice or billing hard stop.
export async function reserveTrial(approval: SpendingApproval, mode: string, projectId: string) {
  if (mode === 'live' && (!approval.totalTokenLimit || !approval.maxUsdPerMillionTokens || !approval.model)) throw new Error('Live approval needs totalTokenLimit, model and a reviewed worst-case maxUsdPerMillionTokens.');
  await mkdir('.operator', { recursive: true });
  const digest = sha256(JSON.stringify(approval)), file = `.operator/spending-${digest}.json`, lock = `${file}.lock`;
  const handle = await open(lock, 'wx').catch(() => { throw new Error('Spending ledger is locked. Inspect the prior process before manually removing its lock.'); });
  try {
    let trials: { projectId: string; mode: string; reservedTokens: number; estimatedCeilingUsd: number; at: string }[] = [];
    try { trials = JSON.parse(await readFile(file, 'utf8')); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    const tokens = mode === 'live' ? approval.tokenLimit : 0, usd = tokens * (approval.maxUsdPerMillionTokens || 0) / 1000000;
    if (trials.length >= approval.maxTrials || trials.some(t => t.projectId === projectId)) throw new Error('Trial count exhausted or this project is already reserved under this approval. Do not reset the ledger to hide an uncertain run.');
    if (trials.reduce((n, t) => n + t.reservedTokens, 0) + tokens > (approval.totalTokenLimit || 0) || trials.reduce((n, t) => n + t.estimatedCeilingUsd, 0) + usd > approval.maxModelUsd) throw new Error('Conservative trial reservations exceed approved token/currency limits.');
    trials.push({ projectId, mode, reservedTokens: tokens, estimatedCeilingUsd: usd, at: new Date().toISOString() });
    await writeFile(file, JSON.stringify(trials, null, 2));
    return { ledgerDigest: digest, reservedTokens: tokens, estimatedCeilingUsd: usd };
  } finally { await handle.close(); await unlink(lock); }
}
