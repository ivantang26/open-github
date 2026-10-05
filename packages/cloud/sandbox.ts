import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { Files } from '@cloudflare/sandbox';
import { assertPath, DomainError } from '../domain/guards';
import { allowedGitRequest } from '../domain/security';
import type { P0Bindings } from './bindings';

export class GitEgress extends WorkerEntrypoint<P0Bindings, { projectKey: string; grantId: string }> {
  async fetch(request: Request) {
    const grant = await this.env.PROJECTS.getByName(this.ctx.props.projectKey).gitGrant(this.ctx.props.grantId);
    if (!grant || !allowedGitRequest(request, grant)) return new Response('Forbidden', { status: 403 });
    using repository = await this.env.ARTIFACTS.get(grant.repoName);
    const token = await repository.createToken(grant.scope, 60);
    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${token.plaintext}`); headers.delete('cookie');
    try {
      const response = await fetch(new Request(request, { headers, redirect: 'manual' }));
      if (response.status >= 300 && response.status < 400) return new Response('Redirect denied', { status: 502 });
      return response;
    } finally { await repository.revokeToken(token.id); }
  }
}

export class ExecutionSandbox extends DurableObject<P0Bindings> {
  private async running() {
    const container = this.ctx.container;
    if (!container) throw new Error('Container binding missing.');
    if (!container.running) container.start({ image: container.images.runner, enableInternet: false, instance: 'lite' });
    await container.setInactivityTimeout(120000);
    return container;
  }
  async setup(projectKey: string, logicalId: string, role: string) {
    const stored = await this.ctx.storage.get<{ projectKey: string; logicalId: string; role: string }>('identity');
    if (stored && (stored.projectKey !== projectKey || stored.logicalId !== logicalId || stored.role !== role)) throw new Error('Sandbox identity or trust role mismatch.');
    await this.ctx.storage.put('identity', { projectKey, logicalId, role });
    await this.running();
  }
  async grant(projectKey: string, grantId: string, remote: string) {
    const identity = await this.ctx.storage.get<{ projectKey: string }>('identity');
    if (identity?.projectKey !== projectKey) throw new Error('Wrong sandbox project.');
    const container = await this.running();
    const target = new URL(remote);
    if (target.protocol !== 'https:' || !target.hostname.endsWith('.artifacts.cloudflare.net')) throw new Error('Untrusted Git destination.');
    await container.interceptOutboundHttps(target.hostname, this.ctx.exports.GitEgress({ props: { projectKey, grantId } }));
  }
  async exec(argv: string[], cwd = '/workspace', untrusted = false) {
    const container = await this.running();
    const identity = await this.ctx.storage.get<{ role: string }>('identity');
    if (untrusted && identity?.role !== 'validator') throw new Error('Repository execution is only permitted in a fresh validation sandbox.');
    if (!['git', 'mkdir', 'chmod', 'rm', 'node', 'timeout'].includes(argv[0])) throw new Error('Executable is not allowed.');
    const process = await container.exec(['timeout', '--kill-after=2', '30', ...argv], {
      cwd, ...(untrusted ? { user: '1000:1000' } : {}),
      env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: '/tmp', GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_SSL_CAINFO: '/etc/cloudflare/certs/cloudflare-containers-ca.crt' },
    });
    let total = 0;
    const read = async (stream: ReadableStream | null) => {
      if (!stream) return '';
      const reader = stream.getReader(), chunks: Uint8Array[] = [];
      while (true) { const { value, done } = await reader.read(); if (done) break; total += value.byteLength; if (total > 512000) { process.kill(); await reader.cancel(); throw new DomainError('LOG_LIMIT', 'Execution output exceeded its limit.'); } chunks.push(value); }
      const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let offset = 0;
      for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
      return new TextDecoder().decode(bytes);
    };
    const [stdout, stderr, exitCode] = await Promise.all([read(process.stdout), read(process.stderr), process.exitCode]);
    return { stdout, stderr, exitCode };
  }
  private async filePath(name: string) {
    assertPath(name); const container = await this.running(), files = new Files(container);
    let parent = '/workspace';
    for (const part of name.split('/').slice(0, -1)) {
      parent += `/${part}`;
      try { const stat = await files.lstat(parent); if (stat.type !== 'directory') throw new Error('Non-directory in path.'); }
      catch (e) { if ((e as { code?: string }).code !== 'ENOENT') throw e; await files.mkdir(parent, { recursive: true }); }
    }
    try { const stat = await files.lstat(`/workspace/${name}`); if (stat.type !== 'file' || stat.size > 2_000_000n) throw new Error('Unsupported file.'); }
    catch (e) { if ((e as { code?: string }).code !== 'ENOENT') throw e; }
    return { files, path: `/workspace/${name}` };
  }
  async read(name: string) { const { files, path } = await this.filePath(name); return (await files.readFile(path)).text(); }
  async write(name: string, content: string) {
    if (new TextEncoder().encode(content).length > 100000) throw new Error('Editable text limit exceeded.');
    const { files, path } = await this.filePath(name); await files.writeFile(path, content);
  }
  async imageIdentity() { return (await (await this.running()).inspect())?.image; }
  async stop() { if (this.ctx.container?.running) await this.ctx.container.destroy(); }
}
