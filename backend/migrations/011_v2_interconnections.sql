-- Migration 011: Interconnect Supervisor account with V2 works and agents

ALTER TABLE v2_works ADD COLUMN IF NOT EXISTS supervisor_id VARCHAR(64);
ALTER TABLE v2_agents ADD COLUMN IF NOT EXISTS supervisor_id VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_v2_works_supervisor_id ON v2_works(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_v2_agents_supervisor_id ON v2_agents(supervisor_id);
