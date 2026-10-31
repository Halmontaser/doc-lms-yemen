-- ==============================================================================
-- LMS Yemen: Drop Obsolete Legacy Chat RLS Policies
-- Migration: 20261031000001_cleanup_legacy_chat_rls.sql
-- Description: Drops 9 conflicting legacy policies that trigger 42P17 recursion.
-- ==============================================================================

-- 1. Drop obsolete chat_participants legacy policies
DROP POLICY IF EXISTS "Users can view participants of their conversations" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can join conversations" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can update their participation" ON public.chat_participants;

-- 2. Drop obsolete chat_conversations legacy policies
DROP POLICY IF EXISTS "Participants can update conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Participants can view their conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON public.chat_conversations;

-- 3. Drop obsolete chat_messages legacy policies
DROP POLICY IF EXISTS "Participants can insert messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Participants can view messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Senders can update own messages" ON public.chat_messages;
