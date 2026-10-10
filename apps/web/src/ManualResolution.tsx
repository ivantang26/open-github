import { useState } from 'react';
import type { Integration } from '../../../packages/domain/types';
import { Button, Modal } from './ui';
export function ManualResolution({ integration, busy, onClose, onSave }: { integration: Integration; busy: boolean; onClose: () => void; onSave: (files: Record<string, string>) => Promise<void> }) {
  const [files, setFiles] = useState<Record<string, string>>(() => Object.fromEntries(integration.conflicts.map(path => [path, integration.conflictFiles?.[path] || ''])));
  const invalid = Object.values(files).some(text => !text.trim() || /^(<{7}|={7}|>{7})( |$)/m.test(text));
  return <Modal wide title="Resolve the observed conflict" subtitle="Edit complete replacement files. Original fragments and the conflicting trial remain intact." onClose={onClose}>
    <form className="manual-resolution" onSubmit={async e => { e.preventDefault(); await onSave(files); }}>
      <p className="muted small-text">Remove the Git conflict markers and preserve the accepted intentions. This creates a new integration, runs the controller-owned checks, and still requires separate approval and publication. No general semantic merge is implied.</p>
      {Object.entries(files).map(([path, text]) => <label key={path}>Replacement for {path}<textarea spellCheck={false} rows={14} required maxLength={100000} value={text} onChange={e => setFiles({ ...files, [path]: e.target.value })}/></label>)}
      {invalid && <p className="field-help">Complete every file and remove all Git conflict markers before validating.</p>}
      <div className="modal-footer"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={invalid} busy={busy}>Build and validate</Button></div>
    </form>
  </Modal>;
}
