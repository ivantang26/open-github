import { useEffect, useState } from 'react';
import { ArrowRight, Box, Plus } from 'lucide-react';
import { Button, Modal } from './ui';

type Catalog = { projects: { id: string; name: string; template: string | null }[]; templates: { id: string; name: string; description: string }[]; canCreate: boolean; notice?: string };
export const selectedProject = new URLSearchParams(location.search).get('project') || 'relayboard';
export const projectAPI = `/api/v1/projects/${encodeURIComponent(selectedProject)}`;
function openProject(id: string) { const url = new URL(location.href); url.searchParams.set('project', id); url.hash = 'mesh'; location.assign(url); }
export function ProjectsDialog({ token, readOnly, onClose }: { token: string; readOnly: boolean; onClose: () => void }) {
  const [catalog, setCatalog] = useState<Catalog>();
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [projectId, setProjectId] = useState(''), [template, setTemplate] = useState('relayboard');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/v1/projects', { signal: controller.signal, headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async r => { const data = await r.json(); if (!r.ok) throw new Error(data.message); setCatalog(data); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [token]);
  return <Modal title="Your projects" subtitle="Separate histories, contracts, and execution budgets. Switching never resets an existing project." onClose={onClose}>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!catalog && !error && <p role="status">Loading accessible projects…</p>}
    <div className="project-list">{catalog?.projects.map(p => <button key={p.id} onClick={() => openProject(p.id)} aria-current={p.id === selectedProject ? 'page' : undefined}><Box size={18}/><span><strong>{p.name}</strong><small>{p.id}{p.id === selectedProject ? ' · current project' : ''}</small></span><ArrowRight size={16}/></button>)}</div>
    {catalog?.canCreate && !readOnly && <form className="project-create" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError('');
      try {
        const r = await fetch('/api/v1/projects', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ projectId, template }) });
        const result = await r.json(); if (!r.ok) throw new Error(result.message); openProject(result.project.id);
      } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }}><h3>Start a separate project</h3><label>Reviewed profile<select aria-label="Reviewed profile" aria-describedby="project-profile-help" value={template} onChange={e => setTemplate(e.target.value)}>{catalog.templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select><span id="project-profile-help" className="field-help">{catalog.templates.find(t => t.id === template)?.description}</span></label>
      <label>Project ID<input aria-label="Project ID" aria-describedby="project-id-help" required minLength={3} maxLength={48} pattern="[a-z][a-z0-9-]{2,47}" value={projectId} onChange={e => setProjectId(e.target.value)} placeholder="routekit-review"/><span id="project-id-help" className="field-help">Lowercase letters, digits and hyphens. This identity is permanent.</span></label>
      <p className="muted small-text">Profiles supply source, task scopes, fixture patches and protected checks. Local runs are deterministic. Adding a profile requires a source review, not unrestricted repository import.</p>
      {catalog.notice && <p className="muted small-text">{catalog.notice}</p>}
      <div className="modal-footer"><Button type="button" onClick={onClose}>Close</Button><Button type="submit" variant="primary" busy={busy} disabled={!projectId}><Plus size={14}/>Create project</Button></div>
    </form>}
  </Modal>;
}
