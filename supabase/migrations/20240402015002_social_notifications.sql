-- Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('like', 'comment', 'friend_request', 'friend_accept', 'mention', 'system')),
  reference_id UUID, -- ID of the post or comment
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can read their own notifications
CREATE POLICY "Users can read own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update (mark as read) their own notifications
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own notifications
CREATE POLICY "Users can delete own notifications" ON public.notifications
  FOR DELETE USING (auth.uid() = user_id);

-- System or triggers will handle INSERT, but we can allow authenticated users to insert if needed for mentions
CREATE POLICY "Auth users can insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- Database Triggers for automatic notifications

-- 1. Notify on Like
CREATE OR REPLACE FUNCTION handle_new_like()
RETURNS TRIGGER AS $$
DECLARE
  post_owner UUID;
BEGIN
  -- Get the owner of the post
  SELECT user_id INTO post_owner FROM public.posts WHERE id = NEW.post_id;
  
  -- Don't notify if the user likes their own post
  IF post_owner != NEW.user_id THEN
    INSERT INTO public.notifications (user_id, actor_id, type, reference_id, message)
    VALUES (post_owner, NEW.user_id, 'like', NEW.post_id, 'أعجب بمنشورك');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_like_created
  AFTER INSERT ON public.likes
  FOR EACH ROW EXECUTE PROCEDURE handle_new_like();

-- 2. Notify on Comment
CREATE OR REPLACE FUNCTION handle_new_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_owner UUID;
BEGIN
  SELECT user_id INTO post_owner FROM public.posts WHERE id = NEW.post_id;
  
  IF post_owner != NEW.user_id THEN
    INSERT INTO public.notifications (user_id, actor_id, type, reference_id, message)
    VALUES (post_owner, NEW.user_id, 'comment', NEW.post_id, 'علق على منشورك');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_comment_created
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE PROCEDURE handle_new_comment();
