-- Migration: Add unique constraint on tenant_subscriptions.tenant_id
-- Timestamp: 2026-10-31 00:00:03

-- 1. Deduplicate any existing duplicate tenant_subscriptions rows, keeping the latest updated
DELETE FROM tenant_subscriptions a
USING tenant_subscriptions b
WHERE a.tenant_id = b.tenant_id
  AND a.tenant_id IS NOT NULL
  AND a.created_at < b.created_at;

-- 2. Add unique constraint safely if not already present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tenant_subscriptions_tenant_id_unique'
  ) THEN
    ALTER TABLE tenant_subscriptions 
    ADD CONSTRAINT tenant_subscriptions_tenant_id_unique UNIQUE (tenant_id);
  END IF;
END $$;
