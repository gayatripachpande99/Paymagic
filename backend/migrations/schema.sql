-- PayMagic Direct PostgreSQL Schema Migration (One-time idempotent setup)

-- 1. Unified users table for Supervisor, Admin, and Agent authentication
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  employee_id VARCHAR(64) UNIQUE,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  role VARCHAR(30) NOT NULL,
  department VARCHAR(100),
  designation VARCHAR(150),
  must_change_password BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed core Supervisor and Admin accounts into users table (default password: Admin@123)
INSERT INTO users (id, employee_id, email, password_hash, full_name, phone, role, department, designation, must_change_password, is_active)
VALUES
  ('usr_super_admin', 'PM-SADM-0001', 'superadmin@paymagic.in', '$2b$10$wX7X9gH2k6J4L1mP8qR5uO8zK3vN6bM1cF9dE2aS4tU7wY0xZ3yK6', 'Onkar Holkar', '+91 9900112233', 'SUPER_ADMIN', 'Executive Management', 'Chief Operating Officer', FALSE, TRUE),
  ('usr_admin', 'PM-ADM-0001', 'admin@paymagic.in', '$2b$10$wX7X9gH2k6J4L1mP8qR5uO8zK3vN6bM1cF9dE2aS4tU7wY0xZ3yK6', 'Bhushan Gaikwad', '+91 9900112244', 'ADMIN', 'Operations Leadership', 'Head of Case Allocation', FALSE, TRUE),
  ('usr_supervisor', 'PM-SUP-0001', 'supervisor@paymagic.in', '$2b$10$wX7X9gH2k6J4L1mP8qR5uO8zK3vN6bM1cF9dE2aS4tU7wY0xZ3yK6', 'Onkar Holkar', '+91 9900112233', 'SUPERVISOR', 'Recovery Operations', 'Supervisor & Team Lead', FALSE, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 2. Works & Monthly Batches
CREATE TABLE IF NOT EXISTS works (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  supervisor_id VARCHAR(64),
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Institutional Clients per Work
CREATE TABLE IF NOT EXISTS work_clients (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  caller_ids JSONB DEFAULT '["+91 70381 55166"]'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Campaigns per Client
CREATE TABLE IF NOT EXISTS campaigns (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  client_id VARCHAR(64) NOT NULL REFERENCES work_clients(id) ON DELETE CASCADE,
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
  loan_column VARCHAR(255),
  is_file_locked BOOLEAN NOT NULL DEFAULT TRUE,
  total_records INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS loan_column VARCHAR(255);

-- 5. Immutable Campaign Records
CREATE TABLE IF NOT EXISTS campaign_records (
  id VARCHAR(64) PRIMARY KEY,
  campaign_id VARCHAR(64) NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  row_index INTEGER NOT NULL,
  row_data JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'PENDING',
  assigned_agent_id VARCHAR(64),
  proceeded_at TIMESTAMP,
  disposition TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Agents (Telecallers & Field Agents)
CREATE TABLE IF NOT EXISTS agents (
  id VARCHAR(64) PRIMARY KEY,
  agent_code VARCHAR(64) UNIQUE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  mobile VARCHAR(30) NOT NULL,
  role VARCHAR(30) DEFAULT 'CALLER',
  supervisor_id VARCHAR(64),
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
  password_hash TEXT,
  must_change_password BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Agent Assignments
CREATE TABLE IF NOT EXISTS agent_assignments (
  id VARCHAR(64) PRIMARY KEY,
  campaign_id VARCHAR(64) NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  agent_id VARCHAR(64) NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  selected_columns JSONB NOT NULL DEFAULT '[]'::jsonb,
  record_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Supervisor Static Campaign Settings
CREATE TABLE IF NOT EXISTS supervisor_settings (
  supervisor_id VARCHAR(64) PRIMARY KEY,
  static_campaign_setting JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Telecaller Call Logs & Feedback
CREATE TABLE IF NOT EXISTS call_logs (
  id VARCHAR(64) PRIMARY KEY,
  record_id VARCHAR(64) NOT NULL REFERENCES campaign_records(id) ON DELETE CASCADE,
  campaign_id VARCHAR(64) NOT NULL,
  agent_id VARCHAR(64) NOT NULL,
  customer_phone VARCHAR(50),
  call_duration_seconds INTEGER DEFAULT 0,
  poll_type VARCHAR(20),
  feedback_type VARCHAR(80) NOT NULL,
  remarks TEXT,
  recording_status VARCHAR(40) DEFAULT 'RECORDED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_employee_id_lower ON users(LOWER(employee_id));
CREATE INDEX IF NOT EXISTS idx_works_supervisor_id ON works(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_work_clients_work_id ON work_clients(work_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_work_id ON campaigns(work_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_client_id ON campaigns(client_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_loan_column ON campaigns(loan_column);
CREATE INDEX IF NOT EXISTS idx_campaign_records_campaign_id ON campaign_records(campaign_id, row_index);
CREATE INDEX IF NOT EXISTS idx_campaign_records_assigned_agent ON campaign_records(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_campaign_records_status ON campaign_records(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_agents_supervisor_id ON agents(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_agents_email_lower ON agents(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_agent_assignments_campaign_id ON agent_assignments(campaign_id);
CREATE INDEX IF NOT EXISTS idx_agent_assignments_agent_id ON agent_assignments(agent_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_record_id ON call_logs(record_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_logs_agent_id ON call_logs(agent_id, created_at DESC);
