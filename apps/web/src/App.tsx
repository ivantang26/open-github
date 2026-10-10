import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ProjectsDialog, projectAPI, selectedProject } from './Projects';
import { Activity, ArrowDownToLine, ArrowRight, ArrowUpRight, Bell, BookOpen, Box, Braces, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Command, ExternalLink, FileCode2, FileText, GitBranch, GitMerge, History, Layers3, LayoutDashboard, Loader2, LockKeyhole, Menu, Play, Plus, Search, Settings2, ShieldCheck, Sparkles, Terminal, Waypoints, X } from 'lucide-react';
import type { Snapshot, Task, TaskKind } from '../../../packages/domain/types';
import { Badge, Button, CopyValue, duration, MeshLogo, Modal, timeAgo } from './ui';
import { Work } from './Work';
import { Mesh } from './Mesh';
import { Review } from './Review';
import { HistoryView, SettingsView } from './Views';

export type Action = (command: string, input: unknown) => Promise<boolean>;
export type Page = 'mesh' | 'work' | 'review' | 'history' | 'settings';
const getPage = (): Page => { const name = location.hash.slice(1); return ['mesh', 'work', 'review', 'history', 'settings'].includes(name) ? name as Page : 'mesh'; };
const isDemo = location.pathname.startsWith('/demo');
export function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const snapshotRef = useRef<Snapshot | null>(null);
  const [page, setPage] = useState<Page>(getPage);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [disconnected, setDisconnected] = useState(false);
  const [error, setError] = useState('');
  const [canProvision, setCanProvision] = useState(false);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState<'contract' | 'task' | 'preflight' | 'search' | 'repo' | 'help' | 'projects' | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [reviewIntegrationId, setReviewIntegrationId] = useState<string | undefined>();
  const [mobileNav, setMobileNav] = useState(false);
  const [token, setToken] = useState(sessionStorage.getItem('changemesh-token') || '');
  const navigate = (p: Page) => { location.hash = p; setPage(p); setMobileNav(false); };
  const openReview = (id?: string) => { setReviewIntegrationId(id); navigate('review'); };
  useEffect(() => { const fn = () => setPage(getPage()); window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn); }, []);
  const accept = useCallback((data: Snapshot) => {
    if (snapshotRef.current?.project.id === data.project.id && snapshotRef.current.version > data.version) return;
    snapshotRef.current = data; setSnapshot(data);
  }, []);
  const refresh = useCallback(async () => {
    if (busyRef.current) return;
    try {
      const response = await fetch(isDemo ? `/api/v1/demo?project=${encodeURIComponent(selectedProject)}` : projectAPI, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const data = await response.json();
      if (!response.ok) { setCanProvision(data.code === 'PROVISIONING_REQUIRED'); throw new Error(data.message || 'Could not connect to the controller.'); }
      setCanProvision(false);
      if (!busyRef.current) accept(data);
      setDisconnected(false); setError('');
    } catch (e) { setDisconnected(true); setError((e as Error).message); }
  }, [accept, token]);
  useEffect(() => { void refresh(); const timer = setInterval(() => void refresh(), 1500); return () => clearInterval(timer); }, [refresh]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 6500); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setMobileNav(false); if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setModal('search'); } };
    window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn);
  }, []);
  const action: Action = async (command, input) => {
    if (busyRef.current || !snapshotRef.current || snapshotRef.current.readOnly) return false;
    busyRef.current = true; setBusy(true);
    try {
      const response = await fetch(`${projectAPI}/commands`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ command, input, expectedVersion: snapshotRef.current.version }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'The command could not be completed.');
      accept(data.snapshot); return true;
    } catch (e) { setToast((e as Error).message); return false; }
    finally { busyRef.current = false; setBusy(false); void refresh(); }
  };
  const setOperatorToken = (value: string) => { sessionStorage.setItem('changemesh-token', value); setToken(value); };
  const exportRun = async () => {
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify({ ...snapshot, exportedAt: new Date().toISOString(), notice: snapshot.replay ? 'Recorded replay; this does not execute agents.' : snapshot.mode === 'live' ? 'Configured live adapter. Consult attempt and evidence records; token counts can include conservative estimates.' : 'Deterministic fixture. Not live-model concurrency evidence.' }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'changemesh-run.json'; link.click(); URL.revokeObjectURL(url); setToast('Run manifest exported, including contract, evidence, and receipts.');
  };
  const waiting = snapshot?.tasks.filter(t => t.state === 'review').length || 0;
  const navItems: { id: Page; label: string; icon: typeof Activity; count?: number }[] = [{ id: 'mesh', label: 'Mesh', icon: Waypoints }, { id: 'work', label: 'Work', icon: LayoutDashboard }, { id: 'review', label: 'Review', icon: GitMerge, count: waiting }, { id: 'history', label: 'History', icon: History }, { id: 'settings', label: 'Settings', icon: Settings2 }];
  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
    {mobileNav && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <aside aria-label="Workspace sidebar" className={`sidebar ${mobileNav ? 'open' : ''}`}>
      <a className="brand" href="#mesh" onClick={() => navigate('mesh')}><MeshLogo /><span>ChangeMesh<span className="brand-period">.</span></span></a>
      <div className="workspace-picker"><div className="workspace-avatar">S</div><div><strong>Studio workspace</strong><span>{snapshot?.environment === 'cloud' ? 'Cloud coordination' : 'Local development'}</span></div><ChevronDown size={14}/></div>
      <div className="sidebar-section-label">PROJECT</div>
      <button className="project-picker" aria-label="Switch project" disabled={isDemo} onClick={() => setModal('projects')}><span className="project-glyph"><Box size={18}/></span><span><strong>{snapshot?.project.name || selectedProject}</strong><small>{snapshot?.project.id || 'Choose a reviewed profile'}</small></span><ChevronDown size={14}/></button>
      <nav aria-label="Project navigation">{navItems.map(item => <a key={item.id} href={`#${item.id}`} onClick={() => { if (item.id === 'review') setReviewIntegrationId(undefined); navigate(item.id); }} className={`nav-link ${page === item.id ? 'active' : ''}`} aria-current={page === item.id ? 'page' : undefined}><item.icon size={18}/><span>{item.label}</span>{!!item.count && <span className="nav-count">{item.count}</span>}{page === item.id && !item.count && <span className="nav-active-dot"/>}</a>)}</nav>
      <div className="sidebar-divider"/>
      <button className="sidebar-link" onClick={() => setModal('repo')}><Braces size={17}/>Repository<ArrowUpRight size={14}/></button>
      <button className="sidebar-link" onClick={() => setModal('help')}><BookOpen size={17}/>Quick start<ArrowUpRight size={14}/></button>
      <div className="sidebar-bottom"><div className="trust-note"><div className="trust-icon"><ShieldCheck size={21}/></div><strong>Parallel work.<br/>Human direction.</strong><p>Every change starts with intent and ends with your approval.</p><button onClick={() => setModal('help')}>How ChangeMesh works <ArrowRight size={13}/></button></div>
      <div className="local-status"><span className={`status-dot ${disconnected ? 'offline' : ''}`}/>{disconnected ? 'Controller disconnected' : snapshot?.environment === 'cloud' ? 'Cloud coordinator connected' : 'Local controller connected'}<span>prototype</span></div>
      <button className="profile" onClick={() => navigate('settings')}><span className="avatar">LO</span><span><strong>{snapshot?.readOnly ? 'Demo visitor' : snapshot?.environment === 'cloud' ? `Signed-in ${snapshot.role || 'member'}` : 'Local operator'}</strong><small>{snapshot?.readOnly ? 'Read-only access' : snapshot?.role ? `Project ${snapshot.role}` : 'Workspace owner'}</small></span><Settings2 size={15}/></button></div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-only" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><Box size={16}/><span>{snapshot?.project.name || selectedProject}</span><ChevronRight size={13}/><strong>{page[0].toUpperCase() + page.slice(1)}</strong></div><div className="topbar-actions"><button className="search-trigger" onClick={() => setModal('search')}><Search size={15}/><span>Find anything...</span><kbd>⌘ K</kbd></button><span className="topbar-divider"/><button className="icon-button" onClick={() => navigate('history')} aria-label="View activity"><Bell size={18}/>{!!waiting && <span className="notification-dot"/>}</button><span className="avatar tiny">LO</span></div></header>
      {snapshot?.readOnly && <div className="demo-banner"><LockKeyhole size={14}/> {snapshot.replay ? 'Recorded replay · not executing.' : 'Read-only demonstration · deterministic fixture data.'} Execution and publication are disabled.</div>}
      {disconnected && snapshot && <div className="connection-banner"><Activity size={14}/> Connection interrupted. Showing the last known state. {error}<button onClick={() => void refresh()}>Reconnect</button></div>}
      <main id="main-content" tabIndex={-1}>
        {!snapshot ? <div className="loading-screen"><MeshLogo/>{error ? <><h2>Let’s connect your workspace</h2><p>{error}</p><label>Operator token<input type="password" value={token} onChange={e => setOperatorToken(e.target.value)} placeholder="Only needed if configured on the server"/></label>{canProvision && <Button variant="primary" onClick={() => setModal('projects')}>Choose a project profile</Button>}<Button onClick={() => void refresh()}>Reconnect <ArrowRight size={16}/></Button></> : <><Loader2 size={24} className="spin"/><h2>Preparing your workspace</h2><p>Loading the contract, repository, and coordination history.</p></>}</div> : <>
          {page === 'mesh' && <Mesh data={snapshot} action={action} busy={busy} openTask={setTaskId} openContract={() => setModal('contract')} start={() => setModal('preflight')} review={openReview}/>}
          {page === 'work' && <Work data={snapshot} busy={busy} action={action} openTask={setTaskId} openContract={() => setModal('contract')} newTask={() => setModal('task')} start={() => setModal('preflight')} review={() => openReview()}/>}
          {page === 'review' && <Review focusIntegrationId={reviewIntegrationId} data={snapshot} action={action} busy={busy} openTask={setTaskId} history={() => navigate('history')}/>}
          {page === 'history' && <HistoryView data={snapshot} action={action} busy={busy} exportRun={exportRun} review={() => navigate('review')}/> }
          {page === 'settings' && <SettingsView data={snapshot} action={action} busy={busy} token={token} setToken={setOperatorToken} exportRun={exportRun}/>}
        </>}
      </main>
      <footer className="app-footer"><span><span className="status-dot"/> {snapshot?.replay ? 'Recorded replay — not executing' : snapshot?.mode === 'live' ? 'Live agents · isolated cloud mode' : snapshot?.environment === 'cloud' ? 'Deterministic · cloud sandboxes' : 'Deterministic local mode'}</span><span>Intent → independent work → evidence → approval <ShieldCheck size={13}/></span></footer>
    </div>
    {toast && createPortal(<div className="toast" role="status"><Activity size={18}/><span>{toast}</span><button type="button" onClick={() => setToast('')} aria-label="Dismiss notification"><X size={16}/></button></div>, document.querySelector('dialog[open]') || document.body)}
    {modal === 'projects' && <ProjectsDialog token={token} readOnly={!!snapshot?.readOnly} onClose={() => setModal(null)}/>}
    {snapshot && modal === 'contract' && <ContractDialog data={snapshot} action={action} busy={busy} onClose={() => setModal(null)}/>}
    {snapshot && modal === 'task' && <TaskDialog data={snapshot} action={action} busy={busy} onClose={() => setModal(null)}/>}
    {snapshot && modal === 'preflight' && <Modal title="Ready to run in parallel?" subtitle="Review the immutable inputs before allocating execution slots." onClose={() => setModal(null)}>
      <div className="callout"><Sparkles size={18}/><div><strong>{snapshot.mode === 'live' ? 'Live model run — paid execution' : 'Deterministic fixture run'}</strong><p>{snapshot.mode === 'live' ? 'Model calls run in the trusted coordinator. Each attempt uses an isolated, deny-by-default cloud sandbox and its own Artifacts repository. Tokens are reserved before dispatch.' : snapshot.environment === 'cloud' ? 'Known patches run in real cloud sandboxes and Artifacts forks. No model calls are made; cloud resource charges still apply.' : 'These workers apply checked-in patches to real, separate Git repositories. No model calls, cloud resources, or API keys are used.'}</p></div></div>
      <div className="preflight-grid"><div><span>Starting commit</span><CopyValue value={snapshot.project.canonicalHead}/></div><div><span>Latest contract</span><strong>Revision {snapshot.contracts.at(-1)?.revision}</strong></div><div><span>Concurrent attempts</span><strong>Up to {snapshot.policy.concurrency}</strong></div><div><span>Execution limit</span><strong>{snapshot.policy.maxRuntimeSeconds / 60} min / attempt</strong></div></div>
      <h4 className="section-label">QUEUED TASKS</h4><div className="preflight-tasks">{snapshot.tasks.filter(t => t.state === 'queued').map(t => <div key={t.id}><CheckCircle2 size={16}/><span>{t.title}<small>Contract r{t.contractRevision} · {t.budgetTurns} turn budget{t.dependencies.length ? ' · waits for integrated dependencies' : ''}</small></span></div>)}</div>
      <p className="muted small-text">Budget: {snapshot.budget?.tokensSpent || 0} tokens accounted / {snapshot.budget?.tokenLimit || 0} allowed; {snapshot.budget?.reservedTokens || 0} reserved. Protected validation profile: {snapshot.project.profile?.name || snapshot.project.name}. Nothing is published without exact-commit human approval.</p>
      <div className="modal-footer"><Button onClick={() => setModal(null)}>Not yet</Button><Button variant="primary" busy={busy} disabled={snapshot.readOnly || snapshot.policy.paused} onClick={async () => { if (await action('run.start', { baseOid: snapshot.project.canonicalHead, contractRevision: snapshot.contracts.at(-1)!.revision, policyRevision: snapshot.policy.revision })) setModal(null); }}><Play size={15}/>Confirm & run</Button></div>
    </Modal>}
    {snapshot && modal === 'search' && <SearchDialog data={snapshot} onClose={() => setModal(null)} openTask={id => { setModal(null); setTaskId(id); }} navigate={p => { setModal(null); navigate(p); }}/>}
    {snapshot && modal === 'repo' && <RepositoryDialog data={snapshot} token={token} onClose={() => setModal(null)}/>}
    {modal === 'help' && <Modal title="A shared intent. A better change." subtitle="Your first ChangeMesh workflow, in four small steps." onClose={() => setModal(null)}><div className="guide-steps">{[{ icon: FileText, title: '1. Define the outcome', text: 'The contract records acceptance criteria and allowed scope. Each attempt retains the revision it received.' }, { icon: Layers3, title: '2. Let work happen in parallel', text: 'Start the reviewed project tasks. Each worker has its own Git repository. Open a task to inspect its checkpoint or interrupt it.' }, { icon: GitMerge, title: '3. Bring the intentions together', text: 'Select the candidates in Review and build an integration. The supplied overlapping patches deliberately conflict. Use the labeled fixture resolution or explicitly edit the conflict.' }, { icon: ShieldCheck, title: '4. Review evidence, then publish', text: 'Inspect the actual diff and protected checks. Approve the exact commit, publish it to local main, then find its receipt in History.' }].map(s => <div key={s.title}><s.icon size={21}/><div><h3>{s.title}</h3><p>{s.text}</p></div></div>)}</div><div className="callout warning"><CircleHelp size={18}/><p>This is a local prototype, not a production sandbox. Cloudflare execution, live agents, and competition eligibility remain separate release gates.</p></div><div className="modal-footer"><Button variant="primary" onClick={() => { setModal(null); navigate('work'); }}>Open workspace <ArrowRight size={16}/></Button></div></Modal>}
    {snapshot && taskId && <AttemptDialog data={snapshot} task={snapshot.tasks.find(t => t.id === taskId)!} action={action} busy={busy} onClose={() => setTaskId(null)} review={() => { setTaskId(null); navigate('review'); }}/>}
  </div>;
}

function ContractDialog({ data, action, busy, onClose }: { data: Snapshot; action: Action; busy: boolean; onClose: () => void }) {
  const latest = data.contracts.at(-1)!;
  const [revision, setRevision] = useState(latest.revision);
  const current = data.contracts.find(c => c.revision === revision)!;
  const [title, setTitle] = useState(latest.title), [outcome, setOutcome] = useState(latest.outcome);
  const [criteria, setCriteria] = useState(latest.criteria);
  const [supersede, setSupersede] = useState<string[]>([]);
  const [allowed, setAllowed] = useState(latest.allowedPaths.join('\n')), [forbidden, setForbidden] = useState(latest.forbiddenPaths.join('\n'));
  const editing = revision === latest.revision && !data.readOnly;
  return <Modal wide title="Change contract" subtitle="Intent is versioned. Running work never silently inherits new instructions." onClose={onClose}><form onSubmit={async e => { e.preventDefault(); if (await action('contract.save', { title, outcome, criteria, allowedPaths: allowed.split('\n').map(p => p.trim()).filter(Boolean), forbiddenPaths: forbidden.split('\n').map(p => p.trim()).filter(Boolean) })) { if (!supersede.length || await action('contract.supersede', { revision: latest.revision + 1, attemptIds: supersede, reason: 'Owner explicitly applied the revised contract to selected attempts.' })) onClose(); } }}>
    <div className="revision-selector"><Badge tone="green">CM-001</Badge><label>View revision<select value={revision} onChange={e => setRevision(Number(e.target.value))}>{data.contracts.map(c => <option key={c.revision} value={c.revision}>Revision {c.revision}{c.revision === latest.revision ? ' · latest' : ' · historical'}</option>)}</select></label><CopyValue value={current.digest}/></div>
    <label>Title<input required minLength={3} maxLength={120} value={editing ? title : current.title} disabled={!editing} onChange={e => setTitle(e.target.value)}/></label>
    <label>Desired outcome<textarea required minLength={10} rows={3} value={editing ? outcome : current.outcome} disabled={!editing} onChange={e => setOutcome(e.target.value)}/></label>
    <label>Acceptance criteria<span className="field-help">The local fixture harness verifies these specific behaviors; it is not a general acceptance oracle.</span></label>
    <div className="criteria-editor">{(editing ? criteria : current.criteria).map((c, index) => <label key={c.id}><span>{String(index + 1).padStart(2, '0')}</span><input required minLength={3} disabled={!editing} value={c.text} onChange={e => setCriteria(criteria.map(x => x.id === c.id ? { ...x, text: e.target.value } : x))}/></label>)}</div>
    <div className="form-grid"><label>Allowed paths<textarea rows={3} disabled={!editing} value={editing ? allowed : current.allowedPaths.join('\n')} onChange={e => setAllowed(e.target.value)}/></label><label>Forbidden paths<textarea rows={3} disabled={!editing} value={editing ? forbidden : current.forbiddenPaths.join('\n')} onChange={e => setForbidden(e.target.value)}/></label></div>
    <div className="callout"><LockKeyhole size={17}/><p>Saving creates revision {latest.revision + 1} for future tasks. Existing tasks and attempts keep their original revision and remain inspectable.</p></div>
    {editing && data.role !== 'builder' && data.attempts.some(a => ['running', 'submitted'].includes(a.state) && data.tasks.find(t => t.id === a.taskId)?.state !== 'integrated') && <div className="checkbox-list"><strong>Optionally supersede selected work</strong><p className="muted small-text">This fences the old attempt and invalidates its path to approval. Queue a replacement to apply the new instructions.</p>{data.attempts.filter(a => ['running', 'submitted'].includes(a.state) && data.tasks.find(t => t.id === a.taskId)?.state !== 'integrated').map(a => <label key={a.id}><input type="checkbox" checked={supersede.includes(a.id)} onChange={e => setSupersede(e.target.checked ? [...supersede, a.id] : supersede.filter(id => id !== a.id))}/>{data.tasks.find(t => t.id === a.taskId)?.title} · generation {a.generation}</label>)}</div>}
    <div className="modal-footer"><Button type="button" onClick={onClose}>Close</Button>{editing && <Button type="submit" variant="primary" busy={busy}>Save new revision <ArrowRight size={15}/></Button>}</div>
  </form></Modal>;
}
function TaskDialog({ data, action, busy, onClose }: { data: Snapshot; action: Action; busy: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<TaskKind>(data.project.profile?.tasks[0]?.kind || data.tasks[0]?.kind || ''), [title, setTitle] = useState(''), [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState<string[]>([]), [dependencies, setDependencies] = useState<string[]>([]), [budgetTurns, setBudget] = useState(10);
  const contract = data.contracts.at(-1)!;
  return <Modal title="Give an intention its own task" subtitle={`Contract revision ${contract.revision} · ${data.tasks.length} of ${data.project.profile?.limits.tasks || 128} task slots used`} onClose={onClose}><form onSubmit={async e => { e.preventDefault(); if (await action('task.create', { kind, title, description, criteria, dependencies, budgetTurns })) onClose(); }}>
    <label>Task title<input autoFocus required minLength={3} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="What should this task accomplish?"/></label>
    <label>Completion condition<textarea required minLength={10} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe an independently understandable outcome..."/></label>
    <label>Reviewed task scope<select value={kind} onChange={e => setKind(e.target.value)}>{data.project.profile?.tasks.map(t => <option key={t.kind} value={t.kind}>{t.title}</option>)}</select><span className="field-help">{data.project.profile?.tasks.find(t => t.kind === kind)?.paths.join(', ')}. Deterministic workers apply reviewed patches; live workers follow the pinned instructions within this scope.</span></label>
    <label>Acceptance criteria <span className="field-help">Select at least one criterion.</span></label><div className="checkbox-list">{contract.criteria.map(c => <label key={c.id}><input type="checkbox" checked={criteria.includes(c.id)} onChange={e => setCriteria(e.target.checked ? [...criteria, c.id] : criteria.filter(id => id !== c.id))}/>{c.text}</label>)}</div>
    <label>Dependencies <span className="field-help">A dependency must be integrated before this task can run.</span></label><div className="checkbox-list">{data.tasks.map(t => <label key={t.id}><input type="checkbox" checked={dependencies.includes(t.id)} onChange={e => setDependencies(e.target.checked ? [...dependencies, t.id] : dependencies.filter(id => id !== t.id))}/>{t.title}</label>)}</div>
    <label>Turn budget<input type="number" min={3} max={40} required value={budgetTurns} onChange={e => setBudget(Number(e.target.value))}/></label>
    <div className="modal-footer"><Button type="button" onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" busy={busy} disabled={!criteria.length || data.tasks.length >= (data.project.profile?.limits.tasks || 128) || data.readOnly}><Plus size={15}/>Create task</Button></div>
  </form></Modal>;
}
function AttemptDialog({ data, task, action, busy, onClose, review }: { data: Snapshot; task: Task; action: Action; busy: boolean; onClose: () => void; review: () => void }) {
  const [selected, setSelected] = useState(task.attemptIds.at(-1));
  const attempt = data.attempts.find(a => a.id === (selected || task.attemptIds.at(-1)));
  const contract = data.contracts.find(c => c.revision === (attempt?.contractRevision || task.contractRevision))!;
  const [dependencies, setDependencies] = useState(task.dependencies);
  return <Modal wide title={task.title} subtitle={task.description} onClose={onClose}>
    <div className="detail-tags"><Badge tone={task.state === 'running' ? 'blue' : task.state === 'integrated' ? 'green' : 'neutral'} dot>{task.state}</Badge><Badge>Contract r{task.contractRevision}</Badge><Badge tone="purple">{attempt?.adapter === 'openai-json-v1' ? `Live · ${attempt.provider?.model}` : 'Deterministic fixture'}</Badge></div>
    <h4 className="section-label">ACCEPTANCE CRITERIA</h4><div className="acceptance-list">{task.criteria.map(id => <div key={id}><CheckCircle2 size={16}/>{contract.criteria.find(c => c.id === id)?.text || id}</div>)}</div>
    {!task.attemptIds.length && <div className="checkpoint"><h4>Integrated-result dependencies</h4><div className="checkbox-list">{data.tasks.filter(t => t.id !== task.id).map(t => <label key={t.id}><input type="checkbox" checked={dependencies.includes(t.id)} disabled={data.readOnly} onChange={e => setDependencies(e.target.checked ? [...dependencies, t.id] : dependencies.filter(id => id !== t.id))}/>{t.title}</label>)}</div><Button disabled={data.readOnly} busy={busy} onClick={() => action('task.dependencies', { taskId: task.id, dependencies })}>Save dependencies</Button></div>}
    {attempt ? <><div className="revision-selector"><h4>Attempt context</h4><select aria-label="Attempt generation" value={attempt.id} onChange={e => setSelected(e.target.value)}>{task.attemptIds.map(id => { const a = data.attempts.find(a => a.id === id)!; return <option key={id} value={id}>Generation {a.generation} · {a.state}</option>; })}</select></div>
      <div className="detail-grid"><div><span>Base commit</span><CopyValue value={attempt.baseOid}/></div><div><span>Elapsed</span><strong>{duration(attempt.startedAt, attempt.completedAt)}</strong></div><div><span>Isolated fork</span><code>{attempt.forkId}</code></div><div><span>Budget used</span><strong>{attempt.turns} / {task.budgetTurns} turns</strong></div><div><span>Context digest</span><CopyValue value={attempt.contextDigest}/></div><div><span>Adapter / pinned policy</span><code>{attempt.adapter} · policy r{attempt.contextBundle?.policy.revision ?? 'unknown'}</code></div></div>
      <div className="callout"><Terminal size={18}/><div><strong>{attempt.stage}</strong>{attempt.errorCode && <p><code>{attempt.errorCode}</code></p>}<p>{attempt.error || (attempt.state === 'running' ? 'Current generation holds a renewable 90-second application lease.' : 'This attempt no longer holds an active execution lease.')}</p>{attempt.state !== 'running' && <p><Badge tone={attempt.terminationConfirmed ? 'green' : 'amber'}>{attempt.terminationConfirmed ? 'Execution termination confirmed' : 'Authority revoked · termination not confirmed'}</Badge></p>}{attempt.adapter === 'openai-json-v1' && <p>{(attempt.inputTokens || 0) + (attempt.outputTokens || 0)} accounted tokens · {attempt.estimatedRequests || 0} requests conservatively estimated</p>}</div></div>
      {attempt.resumedFrom && <p className="muted small-text">Resumed from <code>{attempt.resumedFrom}</code>. Prior reports are not treated as test evidence.</p>}
      {!!data.providerCalls?.some(c => c.attemptId === attempt.id) && <><h4 className="section-label">PROVIDER REQUESTS</h4><div className="provider-calls">{data.providerCalls.filter(c => c.attemptId === attempt.id).map(c => <div key={c.id}><span><code>{c.provider} / {c.model}</code><small>{new Date(c.startedAt).toISOString()}</small></span><Badge>{c.outcome}</Badge><span>{c.finishedAt ? `${Date.parse(c.finishedAt) - Date.parse(c.startedAt)} ms` : 'In flight'}</span></div>)}</div><p className="muted small-text">Observed provider-call intervals. Pending/failed requests are not successful inference evidence.</p></>}
      <h4 className="section-label">LATEST CHECKPOINT</h4>{attempt.checkpoint ? <div className="checkpoint"><div className="row-between"><Badge tone="green"><Check size={12}/>Persisted handoff</Badge><CopyValue value={attempt.checkpoint.currentOid}/></div><ul>{attempt.checkpoint.actions.map(a => <li key={a}>{a}</li>)}</ul><h4>What remains</h4><p>{attempt.checkpoint.unresolved.join(' ')}</p><h4>Next actions</h4><p>{attempt.checkpoint.nextActions.join(' ')}</p><small>Evidence references: {attempt.checkpoint.observedChecks.join(', ') || 'none'}. Prior reports are not automatically inherited as proof.</small></div> : <p className="muted">A checkpoint will appear after the first local commit.</p>}
      <h4 className="section-label">OBSERVED ACTIVITY</h4><div className="mini-events">{data.events.filter(e => e.entityId === attempt.id).map(e => <div key={e.id}><span className={`status-dot ${e.tone}`}/><span>{e.message}</span><time>{timeAgo(e.occurredAt)}</time></div>)}</div>
    </> : <div className="callout"><Layers3 size={18}/><p>This task is queued. Start a run to create an isolated repository and a pinned context bundle.</p></div>}
    <div className="modal-footer"><Button onClick={onClose}>Close</Button>{attempt?.state === 'running' && <Button variant="danger" disabled={data.readOnly} busy={busy} onClick={() => action('attempt.cancel', { attemptId: attempt.id })}>Interrupt attempt</Button>}{['failed', 'canceled'].includes(task.state) && <Button variant="primary" disabled={data.readOnly} busy={busy} onClick={async () => { if (await action('task.retry', { taskId: task.id })) onClose(); }}>Queue replacement <ArrowRight size={15}/></Button>}{task.state === 'review' && <Button variant="primary" onClick={review}>Open review <ArrowRight size={15}/></Button>}</div>
  </Modal>;
}
function SearchDialog({ data, onClose, openTask, navigate }: { data: Snapshot; onClose: () => void; openTask: (id: string) => void; navigate: (p: Page) => void }) {
  const [query, setQuery] = useState('');
  const tasks = data.tasks.filter(t => `${t.title} ${t.description} ${t.paths.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  return <Modal title="Find your next step" onClose={onClose}><div className="search-input"><Search size={18}/><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search tasks, files, or destinations..."/></div><div className="search-results">{tasks.map(t => <button key={t.id} onClick={() => openTask(t.id)}><FileText size={17}/><span>{t.title}<small>{t.paths.join(', ')} · {t.state}</small></span><ArrowUpRight size={14}/></button>)}{(['mesh', 'work', 'review', 'history', 'settings'] as Page[]).filter(p => p.includes(query.toLowerCase())).map(p => <button key={p} onClick={() => navigate(p)}><Command size={17}/><span>Go to {p}</span><ArrowRight size={14}/></button>)}{!tasks.length && <p className="muted">No matching tasks. Search by an outcome or a file name.</p>}</div></Modal>;
}
function RepositoryDialog({ data, token, onClose }: { data: Snapshot; token: string; onClose: () => void }) {
  const [file, setFile] = useState(data.project.profile?.files.find(f => f.startsWith('src/')) || 'src/export.ts'), [content, setContent] = useState('Loading pinned file…');
  useEffect(() => {
    let cancelled = false; setContent('Loading pinned file…');
    fetch(`${data.replay || isDemo ? '/api/v1/demo/files' : `${projectAPI}/files`}?project=${encodeURIComponent(data.project.id)}&path=${encodeURIComponent(file)}&oid=${data.project.canonicalHead}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).then(r => r.json()).then(d => { if (!cancelled) setContent(d.content || d.message || 'Not available in this public snapshot.'); }).catch(() => { if (!cancelled) setContent('Repository is unavailable.'); });
    return () => { cancelled = true; };
  }, [file, token, data.replay, data.project.canonicalHead]);
  return <Modal wide title={`${data.project.name} repository`} subtitle="Read-only source at the exact canonical head. No branch guessing." onClose={onClose}><div className="row-between"><Badge><GitBranch size={12}/>main</Badge><CopyValue value={data.project.canonicalHead}/></div><div className="repo-browser"><div className="repo-files">{(data.project.profile?.files || ['src/export.ts', 'src/empty-state.ts', 'README.md', 'tickets.json']).map(p => <button className={p === file ? 'selected' : ''} key={p} onClick={() => setFile(p)}><FileCode2 size={14}/>{p}</button>)}</div><pre className="source-code"><code>{content}</code></pre></div><p className="muted small-text">{data.environment === 'cloud' || data.replay ? 'Pinned Artifacts source or deliberately published replay.' : data.project.id === 'relayboard' ? 'Local Git: .data/repositories/canonical.git (or the configured data directory)' : `Local Git: .data/projects/${data.project.id}/repositories/canonical.git (or the configured data directory)`}</p></Modal>;
}
