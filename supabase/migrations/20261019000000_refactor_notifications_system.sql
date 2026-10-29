-- Migration: 20261019000000_refactor_notifications_system.sql
-- Unified Cross-cutting Notification System for LMS Yemen

-- 1. Ensure table columns exist and reconcile read vs is_read
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS reference_id TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS data JSONB DEFAULT '{}'::jsonb;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general';

-- 2. Relax title constraint and set default
ALTER TABLE notifications ALTER COLUMN title DROP NOT NULL;
ALTER TABLE notifications ALTER COLUMN title SET DEFAULT 'إشعار جديد';

-- 3. Drop restrictive type check
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;

-- 4. Sync read <-> is_read and data <-> metadata bidirectional trigger
CREATE OR REPLACE FUNCTION sync_notification_read_status()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Fallback for read / is_read
    NEW.read := COALESCE(NEW.read, NEW.is_read, false);
    NEW.is_read := NEW.read;
    -- Fallback for data / metadata
    NEW.data := COALESCE(NEW.data, NEW.metadata, '{}'::jsonb);
    NEW.metadata := NEW.data;
    -- Fallback for title
    IF NEW.title IS NULL OR trim(NEW.title) = '' THEN
      NEW.title := 'إشعار جديد';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.read IS DISTINCT FROM OLD.read THEN
      NEW.is_read := NEW.read;
    ELSIF NEW.is_read IS DISTINCT FROM OLD.is_read THEN
      NEW.read := NEW.is_read;
    END IF;

    IF NEW.data IS DISTINCT FROM OLD.data THEN
      NEW.metadata := NEW.data;
    ELSIF NEW.metadata IS DISTINCT FROM OLD.metadata THEN
      NEW.data := NEW.metadata;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_notification_read_status ON notifications;
CREATE TRIGGER trg_sync_notification_read_status
BEFORE INSERT OR UPDATE ON notifications
FOR EACH ROW EXECUTE FUNCTION sync_notification_read_status();

-- Backfill existing rows so read and is_read are synchronized
UPDATE notifications SET is_read = read WHERE is_read IS DISTINCT FROM read;
UPDATE notifications SET data = COALESCE(data, metadata, '{}'::jsonb) WHERE data IS NULL;
UPDATE notifications SET metadata = data WHERE metadata IS NULL;

-- 5. Atomic Security Definer RPC for Cross-cutting dispatch
CREATE OR REPLACE FUNCTION send_app_notification(
  p_user_id UUID,
  p_title TEXT DEFAULT 'إشعار جديد',
  p_message TEXT DEFAULT '',
  p_type TEXT DEFAULT 'info',
  p_link TEXT DEFAULT NULL,
  p_data JSONB DEFAULT '{}'::jsonb,
  p_actor_id UUID DEFAULT NULL,
  p_reference_id TEXT DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id UUID;
  v_result JSONB;
BEGIN
  INSERT INTO notifications (
    user_id,
    actor_id,
    title,
    message,
    type,
    link,
    data,
    metadata,
    reference_id,
    tenant_id,
    read,
    is_read,
    created_at
  ) VALUES (
    p_user_id,
    COALESCE(p_actor_id, auth.uid()),
    COALESCE(NULLIF(p_title, ''), 'إشعار جديد'),
    COALESCE(p_message, ''),
    COALESCE(p_type, 'info'),
    p_link,
    COALESCE(p_data, '{}'::jsonb),
    COALESCE(p_data, '{}'::jsonb),
    p_reference_id,
    p_tenant_id,
    false,
    false,
    now()
  )
  RETURNING id INTO v_id;

  SELECT to_jsonb(n) INTO v_result FROM notifications n WHERE n.id = v_id;
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION send_app_notification TO authenticated, anon;

-- 6. Helper RPC to mark all notifications as read for current user
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE notifications
  SET read = true, is_read = true
  WHERE user_id = auth.uid() AND (read = false OR is_read = false);
  
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION mark_all_notifications_read TO authenticated;

-- 7. Optimized Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id ON notifications(actor_id);
CREATE INDEX IF NOT EXISTS idx_notifications_ref_id ON notifications(reference_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id) WHERE read = false;

-- 8. RLS Policies
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Auth users can insert notifications" ON notifications;
DROP POLICY IF EXISTS "Users can insert notifications" ON notifications;
CREATE POLICY "Users can insert notifications"
  ON notifications FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;
CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON notifications;
CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
CREATE POLICY "Users can delete own notifications"
  ON notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 9. Realtime Publication & Replica Identity
ALTER TABLE notifications REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END $$;
