import { useState } from 'react';
import { Activity, ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronRight, Circle, Clock3, Code2, FileCode2, FileText, Filter, GitBranch, GitMerge, Layers3, LayoutGrid, List, LockKeyhole, MoreHorizontal, Pause, Play, Plus, Search, ShieldCheck, Sparkles, Waypoints } from 'lucide-react';
import type { Snapshot, Task, TaskState } from '../../../packages/domain/types';
import type { Action } from './App';
import { Badge, Button, CopyValue, duration, timeAgo } from './ui';

type Props = { data: Snapshot; busy: boolean; action: Action; openTask: (id: string) => void; openContract: () => void; newTask: () => void; start: () => void; review: () => void };
export function Work({ data, busy, action, openTask, openContract, newTask, start, review }: Props) {
  const [view, setView] = useState<'board' | 'list'>('board');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const contract = data.contracts.at(-1)!, canBuild = !data.readOnly && data.role !== 'reviewer', canAdmin = !data.readOnly && (!data.role || data.role === 'owner');
  const running = data.attempts.filter(a => a.state === 'running').length;
  const waiting = data.tasks.filter(t => t.state === 'review').length;
  const done = data.tasks.filter(t => t.state === 'integrated').length;
  const queued = data.tasks.filter(t => t.state === 'queued').length;
  const tasks = data.tasks.filter(t => `${t.title} ${t.description}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || (filter === 'overlap' ? t.paths.some(p => data.tasks.some(other => other.id !== t.id && other.paths.includes(p))) : ['failed', 'canceled'].includes(t.state))));
  const columns: { id: string; label: string; states: TaskState[]; icon: typeof Circle; tone: string }[] = [
    { id: 'queued', label: 'Queued', states: ['queued', 'canceled', 'failed'], icon: Circle, tone: 'neutral' },
    { id: 'running', label: 'In progress', states: ['running'], icon: Activity, tone: 'blue' },
    { id: 'review', label: 'Needs review', states: ['review'], icon: GitMerge, tone: 'amber' },
    { id: 'integrated', label: 'Integrated', states: ['integrated'], icon: CheckCircle2, tone: 'green' },
  ];
  return <div className="page work-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="tiny-square"/> THE CHANGE WORKSPACE</div><h1>Independent work. Shared intent.</h1><p>Give your agents room to explore. Bring the right changes together.</p></div><div className="heading-actions"><Button disabled={!canBuild || data.tasks.length >= (data.project.profile?.limits.tasks || 128)} onClick={newTask}><Plus size={16}/>New task</Button><Button variant="primary" disabled={!canBuild || !queued || data.policy.paused || running >= data.policy.concurrency} busy={busy} onClick={start}><Play size={15}/>{data.attempts.length ? 'Run queued tasks' : 'Start a run'}<span className="button-key">↵</span></Button></div></div>
    <section className="contract-card" aria-label="Active change contract">
      <div className="contract-main"><div className="contract-topline"><div className="section-label"><FileText size={14}/>CHANGE CONTRACT <span className="contract-id">CM-001</span></div><Badge tone="green" dot>{done === data.tasks.length ? 'Integrated' : running ? 'In motion' : 'Ready to build'}</Badge></div>
        <div className="contract-title-row"><h2>{contract.title}</h2><button className="text-button" onClick={openContract}>View contract <ArrowUpRight size={15}/></button></div>
        <p className="contract-outcome">{contract.outcome}</p>
        <div className="contract-criteria">{contract.criteria.map((c, index) => <div key={c.id}><span className="criterion-number">{String(index + 1).padStart(2, '0')}</span><span>{c.text}</span></div>)}</div>
      </div>
      <div className="contract-bottom"><div><Badge>Revision {contract.revision}</Badge><span className="meta-separator">·</span><span><FileCode2 size={13}/>{contract.allowedPaths.length} allowed paths</span><span className="meta-separator">·</span><span><LockKeyhole size={13}/>Scope protected</span></div><span className="contract-author"><span className="avatar micro">LO</span>Defined by you</span></div>
    </section>
    <div className="stats-strip">
      {[{ icon: Layers3, label: 'Planned tasks', value: data.tasks.length, detail: 'One shared contract', color: 'neutral' }, { icon: Activity, label: 'Active attempts', value: running, detail: `${data.policy.concurrency} concurrent slots`, color: 'blue' }, { icon: GitMerge, label: 'Awaiting review', value: waiting, detail: 'Your judgment matters', color: 'amber' }, { icon: CheckCircle2, label: 'Integrated', value: done, detail: 'Verified on main', color: 'green' }].map(s => <div className="stat" key={s.label}><div className={`stat-icon ${s.color}`}><s.icon size={18}/></div><div><span>{s.label}</span><div className="stat-number">{s.value}<small>{s.detail}</small></div></div></div>)}
    </div>
    <section className="work-section" aria-label="Task board">
      <div className="work-toolbar"><div className="section-title"><h2>Work in motion</h2><span>{data.tasks.length}</span></div><div className="toolbar-actions"><div className="view-toggle" aria-label="Task display"><button className={view === 'board' ? 'selected' : ''} onClick={() => setView('board')} aria-label="Board view" aria-pressed={view === 'board'}><LayoutGrid size={15}/></button><button className={view === 'list' ? 'selected' : ''} onClick={() => setView('list')} aria-label="List view" aria-pressed={view === 'list'}><List size={16}/></button></div><span className="toolbar-divider"/><div className="filter-select"><Filter size={13}/><select aria-label="Filter tasks" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All tasks</option><option value="overlap">Shared scope</option><option value="interrupted">Interrupted</option></select></div><button className="icon-button" onClick={() => action('policy.save', { concurrency: data.policy.concurrency, publicationEnabled: data.policy.publicationEnabled, paused: !data.policy.paused })} disabled={!canAdmin || busy} title={data.policy.paused ? 'Resume dispatch' : 'Pause new dispatch'} aria-label={data.policy.paused ? 'Resume dispatch' : 'Pause new dispatch'}>{data.policy.paused ? <Play size={16}/> : <Pause size={16}/>}</button></div></div>
      {data.policy.paused && <div className="inline-notice"><Pause size={14}/> New dispatch is paused. Current attempts may finish; approval remains required.</div>}
      {view === 'board' ? <div className="board">{columns.map(col => <div className={`board-column ${col.id}`} key={col.id}><div className="column-heading"><col.icon size={14}/><h3>{col.label}</h3><span>{tasks.filter(t => col.states.includes(t.state)).length}</span>{col.id === 'queued' && <button disabled={!canBuild || data.tasks.length >= (data.project.profile?.limits.tasks || 128)} onClick={newTask} aria-label="Add a queued task"><Plus size={14}/></button>}</div><div className="column-content">{tasks.filter(t => col.states.includes(t.state)).map((task) => <TaskCard key={task.id} task={task} data={data} onClick={() => openTask(task.id)}/>)}{!tasks.some(t => col.states.includes(t.state)) && <div className="column-empty"><col.icon size={23}/><strong>{col.id === 'queued' ? 'A little breathing room' : col.id === 'running' ? 'Ready when you are' : col.id === 'review' ? 'Good work deserves a look' : 'The destination, not a shortcut'}</strong><p>{col.id === 'queued' ? 'New tasks start here.' : col.id === 'running' ? 'Dispatched attempts appear here.' : col.id === 'review' ? 'Submitted candidates await your review.' : 'Approved, validated changes land here.'}</p></div>}</div></div>)}</div> : <div className="task-list"><div className="list-search"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter tasks..." aria-label="Search tasks"/></div>{tasks.map(task => <button key={task.id} onClick={() => openTask(task.id)}><span className={`task-kind-icon kind-${task.kind}`}><Code2 size={17}/></span><div><strong>{task.title}</strong><small>{task.paths.join(', ')} · Contract r{task.contractRevision}</small></div><Badge dot tone={task.state === 'running' ? 'blue' : task.state === 'integrated' ? 'green' : 'neutral'}>{task.state}</Badge><ChevronRight size={16}/></button>)}{!tasks.length && <p className="muted">No tasks match this filter.</p>}</div>}
    </section>
    <div className="work-bottom-grid"><section className="activity-panel"><div className="panel-heading"><h3><Activity size={16}/>Workspace activity</h3><Badge dot>Observed events</Badge></div><div className="activity-list">{data.events.slice(-5).reverse().map(e => <div className="activity-item" key={e.id}><div className={`event-marker ${e.tone}`}>{e.tone === 'success' ? <Check size={12}/> : e.tone === 'warning' ? <GitMerge size={12}/> : <Circle size={9}/>}</div><p>{e.message}</p><time>{timeAgo(e.occurredAt)}</time></div>)}</div></section>
      <section className="integration-note"><div className="integration-note-icon"><Waypoints size={26}/></div><div className="eyebrow">A PATH TO MAIN, NOT A RACE</div><h3>Explore independently.<br/>Integrate deliberately.</h3><p>{waiting ? `${waiting} candidates are waiting. Compare their intent, inspect overlap, and build a tested integration.` : 'Each attempt has its own repository. Only a reviewed, validated commit can become the next canonical head.'}</p><button className="text-button" onClick={review}>Open the review workspace <ArrowRight size={15}/></button><div className="canonical-ref"><GitBranch size={13}/><span>main</span><CopyValue value={data.project.canonicalHead}/><ShieldCheck size={14}/></div></section>
    </div>
  </div>;
}
function TaskCard({ task, data, onClick }: { task: Task; data: Snapshot; onClick: () => void }) {
  const attempt = data.attempts.find(a => a.id === task.attemptIds.at(-1));
  const candidate = data.candidates.find(c => c.attemptId === attempt?.id);
  const overlap = candidate && data.candidates.some(c => c.id !== candidate.id && c.paths.some(p => candidate.paths.includes(p)));
  const index = data.tasks.findIndex(t => t.id === task.id) + 1;
  const blocked = task.dependencies.some(d => !data.tasks.some(t => t.id === d && t.state === 'integrated'));
  return <button className={`task-card ${task.state}`} onClick={onClick}>
    <div className="task-card-top"><span className={`task-kind-icon kind-${task.kind}`}>{task.kind === 'empty-state' ? <LayoutGrid size={14}/> : <Code2 size={14}/>}</span><span className="task-code">CM-{String(index + 1).padStart(3, '0')}</span><MoreHorizontal size={16}/></div>
    <h4>{task.title}</h4><p className="task-description">{task.description}</p>
    <div className="task-path"><FileCode2 size={12}/><code>{task.paths[0]}</code></div>
    <div className="task-badges"><Badge tone={task.kind === 'empty-state' ? 'purple' : 'neutral'}>{task.kind.replaceAll('-', ' ')}</Badge>{blocked && <Badge tone="amber">Dependency</Badge>}{overlap && task.state !== 'integrated' && <Badge tone="amber"><GitMerge size={11}/>Overlap</Badge>}{['canceled', 'failed'].includes(task.state) && <Badge tone="amber">{task.state}</Badge>}</div>
    {attempt && <div className="task-stage"><span className={`status-dot ${task.state === 'running' ? 'blue' : task.state === 'integrated' ? 'green' : ''}`}/>{attempt.state === 'running' ? attempt.stage : task.state === 'integrated' ? 'Published with a receipt' : attempt.state === 'submitted' ? 'Candidate admitted' : 'Ready for a handoff'}</div>}
    <div className="task-card-footer"><div><span className={`worker-avatar worker-${index % 3}`}>{attempt ? 'D' : index.toString().padStart(2, '0')}</span><span>{attempt ? `Worker ${index.toString().padStart(2, '0')}` : 'Unassigned'}{attempt && <small>{attempt.adapter === 'openai-json-v1' ? 'live adapter' : 'deterministic'}</small>}</span></div><span className="task-time">{attempt ? <><Clock3 size={11}/>{duration(attempt.startedAt, attempt.completedAt)}</> : <>{task.criteria.length} criterion{task.criteria.length > 1 ? 'a' : ''}</>}</span></div>
  </button>;
}
