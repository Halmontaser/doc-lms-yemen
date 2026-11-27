-- Migration: 20261117000000_pdpl_consent_ledger.sql
-- Saudi Arabia PDPL (Personal Data Protection Law) Consent Ledger

CREATE TABLE IF NOT EXISTS public.user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    consent_type VARCHAR(50) NOT NULL, -- 'essential', 'analytics', 'marketing'
    granted BOOLEAN NOT NULL DEFAULT false,
    policy_version VARCHAR(20) NOT NULL,
    ip_or_device_hash VARCHAR(64) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revocation_timestamp TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user_id ON public.user_consents(user_id);
CREATE INDEX IF NOT EXISTS idx_user_consents_type ON public.user_consents(consent_type);
CREATE INDEX IF NOT EXISTS idx_user_consents_timestamp ON public.user_consents(timestamp DESC);

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own consents" ON public.user_consents;
CREATE POLICY "Users can view their own consents"
    ON public.user_consents
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own consents" ON public.user_consents;
CREATE POLICY "Users can insert their own consents"
    ON public.user_consents
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role has full access to user_consents" ON public.user_consents;
CREATE POLICY "Service role has full access to user_consents"
    ON public.user_consents
    FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');
