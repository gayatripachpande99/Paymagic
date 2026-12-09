-- Migration 014: Store telecaller call logs, feedback types, poll results, and recording status

CREATE TABLE IF NOT EXISTS v2_call_logs (
  id VARCHAR(64) PRIMARY KEY,
  record_id VARCHAR(64) NOT NULL REFERENCES v2_campaign_records(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_v2_call_logs_record_id ON v2_call_logs(record_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_call_logs_agent_id ON v2_call_logs(agent_id, created_at DESC);
