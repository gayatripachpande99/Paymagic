-- Migration 010: Add agent_code, role, password_hash, and must_change_password to v2_agents

ALTER TABLE v2_agents ADD COLUMN IF NOT EXISTS agent_code VARCHAR(64);
ALTER TABLE v2_agents ADD COLUMN IF NOT EXISTS role VARCHAR(30) DEFAULT 'CALLER';
ALTER TABLE v2_agents ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE v2_agents ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_agents_agent_code ON v2_agents(agent_code);
