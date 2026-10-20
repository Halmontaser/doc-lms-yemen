-- ==============================================================================
-- LMS Yemen: Fix Chat Participants RLS Infinite Recursion & Strict Isolation
-- Migration: 20261021000003_fix_chat_participants_rls_recursion.sql
-- Description: Creates a SECURITY DEFINER helper function to check conversation
--              membership without triggering PostgreSQL recursive RLS evaluation.
-- ==============================================================================

-- 1. Create SECURITY DEFINER helper function to bypass RLS recursion
CREATE OR REPLACE FUNCTION public.is_chat_participant(conv_id uuid, check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.chat_participants
    WHERE conversation_id = conv_id AND user_id = check_user_id
  );
$$;

-- Grant execution to authenticated & anon roles
GRANT EXECUTE ON FUNCTION public.is_chat_participant(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_chat_participant(uuid, uuid) TO anon;

-- 2. Drop prior recursive policies
DROP POLICY IF EXISTS "chat_participants_select_member_only" ON public.chat_participants;
DROP POLICY IF EXISTS "chat_conversations_select_participant_only" ON public.chat_conversations;
DROP POLICY IF EXISTS "chat_conversations_update_participant_only" ON public.chat_conversations;
DROP POLICY IF EXISTS "chat_messages_select_participant_only" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_messages_insert_sender_participant_only" ON public.chat_messages;

-- 3. Non-recursive policy for chat_participants SELECT
CREATE POLICY "chat_participants_select_member_only" ON public.chat_participants
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR
      public.is_chat_participant(conversation_id, auth.uid())
    )
  );

-- 4. Non-recursive policy for chat_conversations SELECT & UPDATE
CREATE POLICY "chat_conversations_select_participant_only" ON public.chat_conversations
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      created_by = auth.uid() OR
      public.is_chat_participant(id, auth.uid())
    )
  );

CREATE POLICY "chat_conversations_update_participant_only" ON public.chat_conversations
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND (
      created_by = auth.uid() OR
      public.is_chat_participant(id, auth.uid())
    )
  );

-- 5. Non-recursive policy for chat_messages SELECT & INSERT
CREATE POLICY "chat_messages_select_participant_only" ON public.chat_messages
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND
    public.is_chat_participant(chat_messages.conversation_id, auth.uid())
  );

CREATE POLICY "chat_messages_insert_sender_participant_only" ON public.chat_messages
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND
    sender_id = auth.uid() AND
    public.is_chat_participant(chat_messages.conversation_id, auth.uid())
  );
