-- Migration 009: PayMagic Supervisor Panel V2 (Completely decoupled from V1)

CREATE TABLE IF NOT EXISTS v2_works (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_work_clients (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL REFERENCES v2_works(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  caller_ids JSONB DEFAULT '["+91 70381 55166"]'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_campaigns (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL REFERENCES v2_works(id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES v2_work_clients(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL,
  working_days JSONB DEFAULT '[]'::jsonb,
  ring_time_seconds INTEGER,
  ratio VARCHAR(20),
  auto_dispose_wrapup_time INTEGER,
  caller_ids JSONB DEFAULT '[]'::jsonb,
  enable_autochurn BOOLEAN DEFAULT FALSE,
  enable_intensity BOOLEAN DEFAULT FALSE,
  file_name VARCHAR(255) NOT NULL,
  file_columns JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_file_locked BOOLEAN NOT NULL DEFAULT TRUE,
  total_records INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_campaign_records (
  id VARCHAR(64) PRIMARY KEY,
  campaign_id VARCHAR(64) NOT NULL REFERENCES v2_campaigns(id) ON DELETE CASCADE,
  row_index INTEGER NOT NULL,
  row_data JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'PENDING',
  assigned_agent_id VARCHAR(64),
  proceeded_at TIMESTAMP,
  disposition TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_agents (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  mobile VARCHAR(30) NOT NULL,
  profile_completed BOOLEAN DEFAULT FALSE,
  yucollect_id VARCHAR(100),
  agency_employee_id VARCHAR(100),
  channel VARCHAR(50) DEFAULT 'CALL',
  product VARCHAR(100),
  bucket VARCHAR(100),
  dra VARCHAR(20),
  area VARCHAR(150),
  base_pincode VARCHAR(20),
  residence_pincode VARCHAR(20),
  current_address TEXT,
  permanent_address TEXT,
  experience VARCHAR(100),
  aadhar_number VARCHAR(30),
  pan_number VARCHAR(30),
  bank_account VARCHAR(60),
  ifsc_code VARCHAR(30),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_agent_assignments (
  id VARCHAR(64) PRIMARY KEY,
  campaign_id VARCHAR(64) NOT NULL REFERENCES v2_campaigns(id) ON DELETE CASCADE,
  agent_id VARCHAR(64) NOT NULL REFERENCES v2_agents(id) ON DELETE CASCADE,
  selected_columns JSONB NOT NULL DEFAULT '[]'::jsonb,
  record_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_v2_work_clients_work_id ON v2_work_clients(work_id);
CREATE INDEX IF NOT EXISTS idx_v2_campaigns_client_id ON v2_campaigns(client_id);
CREATE INDEX IF NOT EXISTS idx_v2_records_campaign_id ON v2_campaign_records(campaign_id);
CREATE INDEX IF NOT EXISTS idx_v2_records_agent_id ON v2_campaign_records(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_v2_assignments_campaign_agent ON v2_agent_assignments(campaign_id, agent_id);
