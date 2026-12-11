-- Migration 015: Store the user-selected Loan/Account Number column per campaign
-- Used by View File duplicate analysis across the same work and previous works.

ALTER TABLE v2_campaigns ADD COLUMN IF NOT EXISTS loan_column VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_v2_campaigns_loan_column ON v2_campaigns(loan_column);
