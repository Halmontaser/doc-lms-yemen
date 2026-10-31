-- Migration: Add tenant_id to subscription_vouchers and point_transfers for school multi-tenant audit
-- Timestamp: 2026-10-31 00:00:02

ALTER TABLE subscription_vouchers ADD COLUMN IF NOT EXISTS tenant_id TEXT;
ALTER TABLE point_transfers ADD COLUMN IF NOT EXISTS tenant_id TEXT;

CREATE INDEX IF NOT EXISTS idx_point_transfers_tenant ON point_transfers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscription_vouchers_tenant ON subscription_vouchers(tenant_id);
