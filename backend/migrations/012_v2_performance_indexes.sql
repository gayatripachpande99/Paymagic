-- Migration 012: Composite & functional PostgreSQL indexes for Supervisor Panel and Telecaller queries

CREATE INDEX IF NOT EXISTS idx_v2_works_sup_created
  ON v2_works(supervisor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v2_clients_work_created
  ON v2_work_clients(work_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v2_campaigns_client_created
  ON v2_campaigns(client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v2_campaigns_work_id
  ON v2_campaigns(work_id);

CREATE INDEX IF NOT EXISTS idx_v2_records_campaign_row
  ON v2_campaign_records(campaign_id, row_index ASC);

CREATE INDEX IF NOT EXISTS idx_v2_records_campaign_status
  ON v2_campaign_records(campaign_id, status);

CREATE INDEX IF NOT EXISTS idx_v2_agents_email_lower
  ON v2_agents(LOWER(email));

CREATE INDEX IF NOT EXISTS idx_v2_agents_sup_created
  ON v2_agents(supervisor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v2_assignments_agent_id
  ON v2_agent_assignments(agent_id, assigned_at DESC);
