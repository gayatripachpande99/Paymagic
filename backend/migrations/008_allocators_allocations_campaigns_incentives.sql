-- 008_allocators_allocations_campaigns_incentives.sql
-- Persistent PostgreSQL tables for Allocators, Allocations, Campaigns, and Incentive Programs in paymagic DB

CREATE TABLE IF NOT EXISTS allocators (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) DEFAULT 'org_paymagic',
  name VARCHAR(255) NOT NULL,
  code VARCHAR(64) NOT NULL,
  client_type VARCHAR(64) DEFAULT 'NBFC',
  contact_person VARCHAR(255),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(64),
  company VARCHAR(255) DEFAULT 'PayMagic PVT LTD',
  caller_ids JSONB DEFAULT '[]'::jsonb,
  active_cases_count INTEGER DEFAULT 0,
  total_portfolio_amount NUMERIC(15, 2) DEFAULT 0,
  total_recovered_amount NUMERIC(15, 2) DEFAULT 0,
  recovery_rate_pct NUMERIC(6, 2) DEFAULT 0,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS allocations (
  id VARCHAR(64) PRIMARY KEY,
  allocator_id VARCHAR(64) REFERENCES allocators(id) ON DELETE SET NULL,
  allocator_name VARCHAR(255),
  name VARCHAR(255) NOT NULL,
  portfolio_code VARCHAR(64),
  product_type VARCHAR(120),
  bucket VARCHAR(120),
  total_accounts INTEGER DEFAULT 0,
  dnd INTEGER DEFAULT 0,
  total_principal NUMERIC(15, 2) DEFAULT 0,
  total_outstanding NUMERIC(15, 2) DEFAULT 0,
  sum_of_outstanding VARCHAR(64),
  total_recovered NUMERIC(15, 2) DEFAULT 0,
  status VARCHAR(64) DEFAULT 'ACTIVE',
  alloc_status VARCHAR(64) DEFAULT '100% Allocated',
  status_type VARCHAR(32) DEFAULT '100',
  collection_pct VARCHAR(32) DEFAULT '0.00%',
  payment_file_status VARCHAR(64) DEFAULT 'Uploaded',
  allocation_expiring_on VARCHAR(64),
  file_name VARCHAR(255),
  uploaded_by VARCHAR(255),
  uploader VARCHAR(255) DEFAULT 'PayMagic PVT LTD',
  created_on VARCHAR(64),
  start_date VARCHAR(64),
  end_date VARCHAR(64),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campaigns (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) DEFAULT 'org_paymagic',
  allocator_id VARCHAR(64),
  allocator_name VARCHAR(255),
  allocation_id VARCHAR(64),
  allocation_name VARCHAR(255),
  name VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  channel VARCHAR(64) DEFAULT 'CALL',
  lob VARCHAR(120),
  bucket VARCHAR(120),
  assigned_agents_count INTEGER DEFAULT 4,
  total_accounts_count INTEGER DEFAULT 0,
  left_out_borrowers INTEGER DEFAULT 0,
  contactability VARCHAR(32) DEFAULT '75%',
  completed_autochurns INTEGER DEFAULT 0,
  working_days JSONB DEFAULT '[]'::jsonb,
  ring_time_seconds INTEGER,
  ratio INTEGER,
  auto_dispose_wrapup_time INTEGER,
  caller_ids JSONB DEFAULT '[]'::jsonb,
  enable_autochurn BOOLEAN DEFAULT FALSE,
  enable_intensity BOOLEAN DEFAULT FALSE,
  status VARCHAR(50) DEFAULT 'Running',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incentive_programs (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  allocator VARCHAR(255),
  product VARCHAR(120),
  bucket VARCHAR(120),
  threshold VARCHAR(64),
  criterias TEXT,
  payout_type VARCHAR(64) DEFAULT 'Percentage',
  payout_value VARCHAR(64) DEFAULT '2.5%',
  status VARCHAR(50) DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_allocators_code ON allocators(code);
CREATE INDEX IF NOT EXISTS idx_allocations_allocator_id ON allocations(allocator_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_allocator_id ON campaigns(allocator_id);
