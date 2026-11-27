-- UGC Safety & Store Moderation Tables (Apple Guideline 1.2 & Google Play UGC Policy)
CREATE TABLE IF NOT EXISTS public.ugc_reports (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reported_user_id uuid,
  target_type text NOT NULL CHECK (target_type IN ('post', 'comment', 'note', 'chat', 'user', 'study_room')),
  target_id text NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'removed', 'dismissed')),
  created_at timestamptz DEFAULT now() NOT NULL,
  reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.blocked_users (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id text NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(blocker_id, blocked_id)
);

ALTER TABLE public.ugc_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can create UGC reports" ON public.ugc_reports;
CREATE POLICY "Users can create UGC reports" ON public.ugc_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view own UGC reports" ON public.ugc_reports;
CREATE POLICY "Users can view own UGC reports" ON public.ugc_reports
  FOR SELECT TO authenticated USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users manage own blocks" ON public.blocked_users;
CREATE POLICY "Users manage own blocks" ON public.blocked_users
  FOR ALL TO authenticated USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id);
