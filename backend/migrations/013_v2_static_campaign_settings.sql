-- Migration 013: Store per-supervisor static/default campaign settings in Neon paymagic

CREATE TABLE IF NOT EXISTS v2_supervisor_settings (
  supervisor_id VARCHAR(64) PRIMARY KEY,
  static_campaign_setting JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
