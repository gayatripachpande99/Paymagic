-- 007_agent_onboarding_tables.sql
-- Separate normalized tables for Agent Creation (Profile, KYC Details, Skills, Agent Contract) in paymagic DB

CREATE TABLE IF NOT EXISTS agents (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  allocator_name VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(50),
  employee_id VARCHAR(64),
  yucollect_id VARCHAR(64),
  agency VARCHAR(255) DEFAULT 'PayMagic PVT LTD',
  supervisor VARCHAR(255),
  product VARCHAR(255),
  bucket VARCHAR(120),
  role VARCHAR(100),
  channel VARCHAR(32) DEFAULT 'CALL',
  acr VARCHAR(100),
  city VARCHAR(120),
  area VARCHAR(120),
  base_pincode VARCHAR(20),
  current_address TEXT,
  permanent_address TEXT,
  residence_pincode VARCHAR(20),
  campaign VARCHAR(255),
  status VARCHAR(50) DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agent_kyc_details (
  id VARCHAR(64) PRIMARY KEY,
  agent_id VARCHAR(64) NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  aadhaar_card VARCHAR(255),
  pan_card VARCHAR(255),
  dra_certificate VARCHAR(255),
  pcc_pvc_certificate VARCHAR(255),
  higher_education_marksheet VARCHAR(255),
  passport_photo VARCHAR(255),
  cancel_cheque VARCHAR(255),
  experience_letter VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agent_skills (
  id VARCHAR(64) PRIMARY KEY,
  agent_id VARCHAR(64) NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  language VARCHAR(255),
  collection_experience VARCHAR(100),
  dra_status VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agent_contracts (
  id VARCHAR(64) PRIMARY KEY,
  agent_id VARCHAR(64) NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  active_status VARCHAR(50),
  working_days VARCHAR(100),
  start_date VARCHAR(50),
  end_date VARCHAR(50),
  shift_start_time VARCHAR(50),
  shift_end_time VARCHAR(50),
  cash_threshold VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_agents_employee_id ON agents(employee_id);
CREATE INDEX IF NOT EXISTS idx_agent_kyc_agent_id ON agent_kyc_details(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_skills_agent_id ON agent_skills(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_contracts_agent_id ON agent_contracts(agent_id);
