import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowDown, ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronRight, Circle, Code2, Fingerprint, GitBranch, Layers3, MessageCircle, Play, Plus, Radio, ShieldCheck, Waypoints, X } from 'lucide-react';
import type { Snapshot, Task, Weave } from '../../../packages/domain/types';
import { availableCandidates, sharedSurfaces, weaveCoverage, weaveStaleness } from '../../../packages/domain/collaboration';
import type { Action } from './App';
import { Badge, Button, CopyValue, timeAgo } from './ui';

type Props = { data: Snapshot; action: Action; busy: boolean; openTask: (id: string) => void; openContract: () => void; start: () => void; review: (id?: string) => void };
export function Mesh({ data, action, busy, openTask, openContract, start, review }: Props) {
  const candidates = availableCandidates(data), candidateKey = candidates.map(c => c.id).join(','), selectionLimit = data.project.profile?.limits.selectedCandidates || 32;
  const [selected, setSelected] = useState<string[]>(candidates.slice(0, selectionLimit).map(c => c.id));
  const [touched, setTouched] = useState(false), [name, setName] = useState('All selected intentions'), [resolve, setResolve] = useState(false);
  const contract = data.contracts.at(-1)!;
  const surfaces = sharedSurfaces(data).sort((a, b) => b.taskIds.length - a.taskIds.length);
  const [surface, setSurface] = useState(surfaces[0]?.path || 'src/export.ts');
  const [message, setMessage] = useState(''), [kind, setKind] = useState<'question' | 'intent' | 'observation'>('question');
  const [replyTo, setReplyTo] = useState<string | undefined>();
  const [notice, setNotice] = useState('');
  const running = data.attempts.filter(a => a.state === 'running').length;
  const canBuild = !data.readOnly && data.role !== 'reviewer', canDiscuss = !data.readOnly;
  const picked = candidates.filter(c => selected.includes(c.id));
  const pickedKinds = picked.map(c => data.tasks.find(t => t.id === c.taskId)?.kind);
  const resolver = data.project.profile?.fixtureResolution;
  const canResolve = !!resolver && resolver.requires.every(k => pickedKinds.includes(k));
  const coverage = weaveCoverage(data, picked.map(c => c.id), picked[0]?.contractRevision || contract.revision);
  const signals = (data.signals || []).filter(s => s.path === surface);
  const parent = data.signals?.find(s => s.id === replyTo);
  const queued = data.tasks.some(t => t.state === 'queued');
  useEffect(() => { setSelected(previous => (touched ? previous.filter(cid => candidateKey.split(',').includes(cid)) : candidateKey.split(',').filter(Boolean)).slice(0, selectionLimit)); }, [candidateKey, touched, selectionLimit]);
  const select = (candidateId: string, checked: boolean) => { setTouched(true); setSelected(old => checked ? [...old, candidateId].slice(0, selectionLimit) : old.filter(id => id !== candidateId)); };

  return <div className="page mesh-room">
    <div className="page-heading mesh-heading"><div><div className="eyebrow"><Waypoints size={14}/>THE MESH ROOM <span className="mesh-new">A DIFFERENT WAY TO BUILD</span></div><h1>One intent.<br/><span>Many possible futures.</span></h1><p>Agents work in parallel. You decide how their ideas come together.</p></div><div className="mesh-heading-side"><Badge dot tone={running ? 'blue' : 'neutral'}>{running ? `${running} streams in motion` : 'A quiet place for parallel work'}</Badge><Button variant="primary" disabled={!canBuild || !queued || data.policy.paused || running >= data.policy.concurrency} busy={busy} onClick={start}><Play size={14}/>{data.attempts.length ? 'Run queued tasks' : 'Start a run'}</Button><span>{data.replay ? 'Recorded replay · no execution' : data.mode === 'live' ? 'Live adapter configured · inspect actual evidence' : 'Deterministic workers · real Git, no model calls'}</span></div></div>

    <section className="mesh-canvas" aria-label="Intent and agent streams">
      <div className="mesh-canvas-top"><h2><span className="mesh-live-dot"/>ONE CONTRACT, SEPARATE WORKSPACES</h2><button className="text-button" onClick={openContract}>View contract <ArrowUpRight size={13}/></button></div>
      <button className="mesh-intent" onClick={openContract}><span className="mesh-intent-icon"><Fingerprint size={23}/></span><span><small>SHARED INTENT · REVISION {contract.revision}</small><strong>{contract.title}</strong></span><ArrowUpRight size={15}/></button>
      <div className="mesh-stream-scroll" tabIndex={0} aria-label="Agent streams, scroll horizontally on smaller screens"><div className="mesh-stream-map" style={{ '--stream-count': data.tasks.length } as CSSProperties}>
        <svg className="mesh-branches" viewBox="0 0 1000 58" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mesh-thread-gradient" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8fbaa1"/><stop offset="1" stopColor="#c6d7c4"/></linearGradient></defs>{data.tasks.map((task, index) => <path key={task.id} d={`M 500 0 C 500 38 ${(index + .5) * 1000 / data.tasks.length} 12 ${(index + .5) * 1000 / data.tasks.length} 58`} className={task.state === 'running' ? 'flowing' : ''}/>)}</svg>
        <div className="mesh-streams">{data.tasks.map((task, index) => <Stream key={task.id} data={data} task={task} index={index} selected={selected} onSelect={select} open={() => openTask(task.id)}/>)}</div>
        <svg className="mesh-branches lower" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true">{data.tasks.map((task, index) => <path key={task.id} d={`M ${(index + .5) * 1000 / data.tasks.length} 0 C ${(index + .5) * 1000 / data.tasks.length} 38 500 12 500 50`} className={candidates.some(c => c.taskId === task.id && selected.includes(c.id)) ? 'picked' : 'unpicked'}/>)}</svg>
      </div></div>
      <div className="mesh-convergence"><span className="mesh-convergence-icon"><Layers3 size={21}/></span><div><strong>{picked.length ? `${picked.length} fragments. Not yet a finished change.` : 'Independent work becomes a choice.'}</strong><p>Select up to {selectionLimit} fragments above, then save a weave below. Nothing here moves main.</p></div><ShieldCheck size={21}/></div>
      <div className="mesh-canvas-caption"><span><Circle size={9}/> Separate workspaces, not shared file locks</span><span><GitBranch size={12}/> Canonical main <CopyValue value={data.project.canonicalHead}/></span></div>
    </section>

    <div className="mesh-lower-grid">
      <section className="rendezvous" aria-labelledby="rendezvous-title"><div className="mesh-section-heading"><span className="mesh-section-number">01</span><div><h2 id="rendezvous-title">Meet at the edges.</h2><p>A shared file is a conversation, not automatically a conflict.</p></div><MessageCircle size={21}/></div>
        <div className="mesh-surfaces" aria-label="Coordination surfaces">{surfaces.map(s => <button className={`mesh-surface ${surface === s.path ? 'selected' : ''}`} key={s.path} aria-pressed={surface === s.path} onClick={() => { setSurface(s.path); setReplyTo(undefined); }}><Code2 size={15}/><span><strong>{s.path}</strong><small>{s.kind === 'observed-overlap' ? `${s.candidateIds.length} observed fragments overlap` : s.kind === 'planned-overlap' ? `${s.taskIds.length} streams plan to touch this file` : 'One independent stream'}</small></span><span className={`surface-count ${s.taskIds.length > 1 ? 'shared' : ''}`}>{s.taskIds.length}</span></button>)}</div>
        <div className="rendezvous-thread" aria-label={`Signals for ${surface}`}>
          {!signals.length && <div className="mesh-quiet"><Radio size={25}/><strong>No signals on this surface yet.</strong><p>Start a run to see fixture intentions, or leave a question for the next worker. Notes are advisory, never new authority.</p></div>}
          {signals.map(signal => {
            const stale = signal.contractRevision !== contract.revision || signal.baseOid !== data.project.canonicalHead || (signal.attemptId && ['canceled', 'expired', 'failed', 'superseded'].includes(data.attempts.find(a => a.id === signal.attemptId)?.state || 'expired'));
            const readers = data.attempts.filter(a => a.seenSignalIds?.includes(signal.id));
            const task = data.tasks.find(t => t.id === signal.taskId);
            return <article className={`mesh-signal ${signal.kind} ${stale ? 'historical' : ''}`} key={signal.id}><div className="signal-top"><span className={`signal-avatar ${signal.attemptId ? 'agent' : ''}`}>{signal.attemptId ? <Code2 size={12}/> : 'Y'}</span><strong>{task ? `Stream ${data.tasks.indexOf(task) + 1}` : signal.actor}</strong><Badge tone={signal.kind === 'question' ? 'amber' : 'neutral'}>{signal.kind}</Badge><time>{timeAgo(signal.createdAt)}</time></div>{signal.replyTo && <span className="signal-reply-label"><ArrowDown size={11}/>Reply to an earlier signal</span>}<p>{signal.message}</p><div className="signal-bottom"><span>{stale ? 'Earlier context · excluded from new retrieval' : signal.attemptId ? signal.actor : 'Human note · not a contract amendment'}{readers.length ? ` · retrieved by ${readers.length} worker${readers.length === 1 ? '' : 's'}` : ''}</span>{canDiscuss && !stale && <button className="text-button" onClick={() => setReplyTo(signal.id)}>Reply <ChevronRight size={12}/></button>}</div></article>;
          })}
        </div>
        <form className="signal-compose" onSubmit={async e => { e.preventDefault(); if (await action('coordination.post', { path: surface, kind, message, ...(replyTo ? { replyTo } : {}) })) { setMessage(''); setReplyTo(undefined); setNotice('Signal saved. It does not change the contract or validate the code.'); } }}>
          {parent && <div className="signal-replying"><span>Replying to {parent.actor}</span><button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(undefined)}><X size={13}/></button></div>}
          <label htmlFor="mesh-message">Share an assumption or ask a question</label><textarea id="mesh-message" rows={3} maxLength={1200} minLength={3} required value={message} disabled={!canDiscuss} onChange={e => setMessage(e.target.value)} placeholder="Which shared-file assumption should the other worker preserve?"/>
          <div className="signal-compose-footer"><select aria-label="Signal kind" value={kind} disabled={!canDiscuss} onChange={e => setKind(e.target.value as typeof kind)}><option value="question">Question</option><option value="intent">Intent</option><option value="observation">Observation</option></select><Button type="submit" disabled={!canDiscuss || message.trim().length < 3} busy={busy}><Plus size={13}/>Share signal</Button></div>
          <small>Fixture workers broadcast scripted plans. Live workers can read and post bounded signals; notes cannot grant permissions or replace tests.</small>
        </form>
      </section>

      <section className="weave-lab" aria-labelledby="weave-title"><div className="mesh-section-heading"><span className="mesh-section-number">02</span><div><h2 id="weave-title">Rehearse before you commit.</h2><p>A weave is a possible future. Main is still the present.</p></div><Layers3 size={21}/></div>
        <form className="weave-composer" onSubmit={async e => { e.preventDefault(); if (await action('weave.create', { name, candidateIds: picked.map(c => c.id), resolution: resolve && canResolve ? 'profile-fixture' : 'none' })) setNotice('Weave saved with pinned inputs. Rehearse it to collect real merge and validation evidence.'); }}>
          <div className="weave-composer-head"><span className="section-label">COMPOSE A POSSIBLE FUTURE</span><Badge>{picked.length} fragment{picked.length === 1 ? '' : 's'}</Badge></div>
          <label htmlFor="weave-name">Name this weave<input id="weave-name" value={name} disabled={!canBuild} minLength={3} maxLength={80} required onChange={e => setName(e.target.value)}/></label>
          <div className="weave-coverage" aria-label="Selected intent coverage"><span>{coverage.filter(c => c.selected).length} of {coverage.length} contract criteria selected</span>{coverage.map(c => <div key={c.id} className={c.selected ? 'included' : ''}>{c.selected ? <Check size={13}/> : <Circle size={12}/>}<span>{c.text}</span></div>)}<small>Selection describes claimed intent, not passing evidence.</small></div>
          <label className="weave-resolver"><input type="checkbox" checked={resolve && canResolve} disabled={!canBuild || !canResolve} onChange={e => setResolve(e.target.checked)}/><span>Use the {resolver?.label || 'profile fixture resolution'}<small>Explicit, versioned repair for the selected intentions. Never a guessed compromise.</small></span></label>
          <div className="weave-save"><span><Fingerprint size={14}/>Pins commits, base, policy and profile</span><Button variant="primary" type="submit" busy={busy} disabled={!canBuild || !picked.length || (data.weaves?.length || 0) >= 20}>Save weave <ArrowRight size={14}/></Button></div>
        </form>
        <div className="weave-shelf-heading"><h3>Possible futures</h3><span>{data.weaves?.length || 0} saved</span></div>
        {!data.weaves?.length ? <div className="mesh-quiet weave-empty"><Layers3 size={26}/><strong>Keep the alternatives. Lose the branch juggling.</strong><p>Save one combination with the raw fragments and another with the explicit fixture repair. Compare actual trials, not promises.</p></div> : <div className="weave-shelf">{[...data.weaves].reverse().map(weave => <WeaveCard key={weave.id} weave={weave} data={data} action={action} busy={busy} canBuild={canBuild} running={running > 0} review={review}/>)}</div>}
      </section>
    </div>
    {notice && <div className="mesh-notice" role="status"><CheckCircle2 size={16}/><span>{notice}</span><button aria-label="Dismiss mesh notice" onClick={() => setNotice('')}><X size={15}/></button></div>}
    <div className="mesh-principles"><span><Fingerprint size={15}/><strong>Intent, not branch names.</strong></span><span><MessageCircle size={15}/><strong>Coordination, not file locks.</strong></span><span><ShieldCheck size={15}/><strong>Evidence, then judgment.</strong></span></div>
  </div>;
}

function Stream({ data, task, index, selected, onSelect, open }: { data: Snapshot; task: Task; index: number; selected: string[]; onSelect: (id: string, checked: boolean) => void; open: () => void }) {
  const attempt = data.attempts.find(a => a.id === task.attemptIds.at(-1));
  const candidate = availableCandidates(data).find(c => c.taskId === task.id);
  const state = task.state === 'integrated' ? 'Published with a receipt' : task.state === 'review' ? 'Fragment ready' : task.state === 'running' ? 'Working independently' : task.state === 'queued' ? 'Ready for dispatch' : 'Waiting for a handoff';
  return <article className={`mesh-stream mesh-kind-${task.kind} ${candidate && selected.includes(candidate.id) ? 'picked' : ''}`}>
    <div className="stream-top"><span className="stream-number">{String(index + 1).padStart(2, '0')}</span><span>AGENT STREAM</span>{task.state === 'running' ? <Activity size={14} className="stream-pulse"/> : <Waypoints size={14}/>}</div>
    <button className="stream-inspect" aria-label={`Inspect ${task.title}`} onClick={open}><h3>{task.title}</h3><ArrowUpRight size={15}/></button>
    <p className="stream-description">{task.description}</p><div className="stream-path"><Code2 size={12}/><code>{task.paths.join(', ')}</code></div>
    <div className="stream-state"><span className={`status-dot ${task.state === 'running' ? 'blue' : task.state === 'integrated' ? 'green' : ''}`}/>{state}</div>
    <div className="stream-artifact"><Fingerprint size={13}/>{candidate ? <CopyValue value={candidate.headOid}/> : attempt?.checkpoint ? <CopyValue value={attempt.checkpoint.currentOid}/> : <span>No candidate yet</span>}<small>{attempt?.adapter === 'openai-json-v1' ? 'live adapter' : 'fixture'}</small></div>
    <label className="stream-pick"><input type="checkbox" disabled={!candidate || data.readOnly || data.role === 'reviewer' || (!selected.includes(candidate.id) && selected.length >= (data.project.profile?.limits.selectedCandidates || 32))} checked={!!candidate && selected.includes(candidate.id)} onChange={e => candidate && onSelect(candidate.id, e.target.checked)} aria-label={`Include ${task.title} in weave`}/><span>{task.state === 'integrated' ? 'Already part of main' : candidate ? 'Include in this weave' : 'Select after admission'}</span></label>
  </article>;
}
function WeaveCard({ weave, data, action, busy, canBuild, running, review }: { weave: Weave; data: Snapshot; action: Action; busy: boolean; canBuild: boolean; running: boolean; review: (id?: string) => void }) {
  const trial = data.integrations.find(i => i.id === weave.trialIds.at(-1));
  const stale = weaveStaleness(data, weave);
  const coverage = weaveCoverage(data, weave.candidateIds, weave.contractRevision);
  const status = trial?.status === 'published' ? 'Published' : stale ? 'Inputs changed' : trial?.status === 'conflict' ? 'Textual conflict' : trial?.status === 'failed' ? 'Checks failed' : trial?.status === 'ready' ? 'Evidence ready' : trial?.status === 'approved' ? 'Approved, not published' : trial ? trial.status : 'Not rehearsed';
  return <article className="weave-card" aria-label={weave.name}>
    <div className="weave-card-top"><span className="weave-symbol"><Layers3 size={18}/></span><div><h3>{weave.name}</h3><span>{weave.candidateIds.length} fragments · {coverage.filter(c => c.selected).length}/{coverage.length} criteria selected</span></div><Badge tone={trial && ['ready', 'approved', 'published'].includes(trial.status) && (!stale || trial.status === 'published') ? 'green' : trial || stale ? 'amber' : 'neutral'}>{status}</Badge></div>
    <p>{weave.resolution !== 'none' ? 'With explicit profile fixture repair' : 'Original fragments, no conflict repair'} · contract r{weave.contractRevision}</p>
    <div className="weave-card-identity"><span>Recipe <CopyValue value={weave.recipeDigest}/></span><span>Base <CopyValue value={weave.expectedHead}/></span></div>
    {trial?.evidence && <div className="weave-result"><ShieldCheck size={14}/>{trial.evidence.checks.filter(c => c.passed).length}/{trial.evidence.checks.length} protected checks passed <code>{trial.headOid?.slice(0, 7)}</code></div>}
    {stale && trial?.status !== 'published' && <p className="weave-stale">{stale}. Save a new recipe; old evidence does not transfer.</p>}
    <div className="weave-card-footer"><span>{weave.trialIds.length} rehearsal{weave.trialIds.length === 1 ? '' : 's'} · main never changes here</span><div>{trial && <Button onClick={() => review(trial.id)}>Review trial <ArrowUpRight size={12}/></Button>}<Button busy={busy} disabled={!canBuild || running || !!stale || weave.trialIds.length >= 5} onClick={() => action('weave.rehearse', { weaveId: weave.id })}><Play size={12}/>Rehearse</Button></div></div>
  </article>;
}
