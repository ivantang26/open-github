CREATE TABLE IF NOT EXISTS memberships (
  workspace_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','builder','reviewer','viewer')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  PRIMARY KEY (workspace_id, project_id, email)
);
CREATE INDEX IF NOT EXISTS membership_email ON memberships(email, enabled);
-- No default users or wildcard owner grants. Add reviewed Access identities explicitly.
