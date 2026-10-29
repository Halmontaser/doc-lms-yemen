-- ==============================================================================
-- LMS Yemen: Strict Chat Privacy & Participant-Only Row Level Security
-- Migration: 20261021000002_strict_chat_privacy_rls.sql
-- Description: Enforces strict data isolation on chat_conversations,
--              chat_participants, and chat_messages so only legitimate
--              participants can read or send messages in a conversation.
-- ==============================================================================

-- Enable RLS on all 3 tables
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- 1. Drop all prior policies if existing
DROP POLICY IF EXISTS "chat_conversations_select_participant_only" ON public.chat_conversations;
DROP POLICY IF EXISTS "chat_conversations_insert_authenticated" ON public.chat_conversations;
DROP POLICY IF EXISTS "chat_conversations_update_participant_only" ON public.chat_conversations;
DROP POLICY IF EXISTS "Participants can view their conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Participants can update conversations" ON public.chat_conversations;

DROP POLICY IF EXISTS "chat_participants_select_member_only" ON public.chat_participants;
DROP POLICY IF EXISTS "chat_participants_insert_authenticated" ON public.chat_participants;
DROP POLICY IF EXISTS "chat_participants_update_own_only" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can view participants of their conversations" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can join conversations" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can update their participation" ON public.chat_participants;

DROP POLICY IF EXISTS "chat_messages_select_participant_only" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_messages_insert_sender_participant_only" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_messages_update_sender_only" ON public.chat_messages;
DROP POLICY IF EXISTS "Participants can view messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Participants can insert messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Senders can update own messages" ON public.chat_messages;

-- 2. POLICIES FOR chat_conversations
-- A user can only view conversations where they are a participant or creator
CREATE POLICY "chat_conversations_select_participant_only" ON public.chat_conversations
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      created_by = auth.uid() OR
      EXISTS (
        SELECT 1 FROM public.chat_participants cp
        WHERE cp.conversation_id = id AND cp.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "chat_conversations_insert_authenticated" ON public.chat_conversations
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
  );

CREATE POLICY "chat_conversations_update_participant_only" ON public.chat_conversations
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND (
      created_by = auth.uid() OR
      EXISTS (
        SELECT 1 FROM public.chat_participants cp
        WHERE cp.conversation_id = id AND cp.user_id = auth.uid()
      )
    )
  );

-- 3. POLICIES FOR chat_participants
-- Users can only view participants of conversations they belong to
CREATE POLICY "chat_participants_select_member_only" ON public.chat_participants
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM public.chat_participants cp2
        WHERE cp2.conversation_id = conversation_id AND cp2.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "chat_participants_insert_authenticated" ON public.chat_participants
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
  );

CREATE POLICY "chat_participants_update_own_only" ON public.chat_participants
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 4. POLICIES FOR chat_messages
-- CRITICAL PRIVACY RULE: A user can ONLY view messages if they are an active participant of that conversation
CREATE POLICY "chat_messages_select_participant_only" ON public.chat_messages
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND
    EXISTS (
      SELECT 1 FROM public.chat_participants cp
      WHERE cp.conversation_id = chat_messages.conversation_id AND cp.user_id = auth.uid()
    )
  );

-- CRITICAL PRIVACY RULE: A user can ONLY send messages to conversations where they are an active participant
CREATE POLICY "chat_messages_insert_sender_participant_only" ON public.chat_messages
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND
    sender_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.chat_participants cp
      WHERE cp.conversation_id = chat_messages.conversation_id AND cp.user_id = auth.uid()
    )
  );

-- Senders can update status/edits on their own messages only
CREATE POLICY "chat_messages_update_sender_only" ON public.chat_messages
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND sender_id = auth.uid()
  );
