import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(process.argv[2] || path.dirname(fileURLToPath(import.meta.url)));
const bundle = JSON.parse(await readFile(path.join(root, 'bundle.json'), 'utf8'));
const port = Number(process.env.PORT || 4324);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use a non-privileged local port.');
const assets = new Map();
async function walk(dir, relative = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Symlinks are not served.');
    const file = path.join(dir, entry.name), name = `${relative}/${entry.name}`;
    if (entry.isDirectory()) await walk(file, name); else if (entry.isFile()) assets.set(name, file);
  }
}
await walk(path.join(root, 'web'));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  const json = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'invalid'}`);
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) return json({ code: 'FORBIDDEN' }, 403);
    if (!['GET', 'HEAD'].includes(req.method || '')) { req.resume(); return json({ code: 'READ_ONLY_REPLAY', message: 'This archive cannot execute, approve, or publish work.' }, 403); }
    if (url.pathname === '/') { res.writeHead(302, { Location: '/demo#mesh' }); return res.end(); }
    if (url.pathname.startsWith('/api/')) {
      if (!['/api/v1/demo', '/api/v1/demo/files'].includes(url.pathname)) return json({ code: 'READ_ONLY_REPLAY' }, 403);
      const id = url.searchParams.get('project') || 'relayboard';
      if (!Object.hasOwn(bundle.projects, id)) return json({ code: 'NOT_FOUND', message: 'This project is not in the recorded replay.' }, 404);
      const { snapshot, files } = bundle.projects[id];
      if (url.pathname.endsWith('/files')) {
        const name = url.searchParams.get('path'), oid = url.searchParams.get('oid');
        if (oid && oid !== snapshot.project.canonicalHead) return json({ code: 'STALE_HEAD' }, 409);
        if (!name || !Object.hasOwn(files, name)) return json({ code: 'NOT_FOUND' }, 404);
        return json({ path: name, oid: snapshot.project.canonicalHead, content: files[name] });
      }
      return json({ ...snapshot, replay: true, readOnly: true, authRequired: false });
    }
    const file = url.pathname === '/demo' ? assets.get('/index.html') : assets.get(url.pathname);
    if (!file) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : await readFile(file));
  } catch { if (!res.headersSent) json({ code: 'REPLAY_ERROR' }, 500); else res.end(); }
});
server.listen(port, '127.0.0.1', () => console.log(`Recorded replay: http://127.0.0.1:${port}/demo\nNo controller, Git write, model call or Cloudflare operation is available.`));
