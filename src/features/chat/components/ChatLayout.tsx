import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare, Users, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { ChatActiveTab, ContactItem, Conversation } from '../types';
import { useChat } from '../hooks/useChat';
import { useContacts } from '../hooks/useContacts';
import { ConversationList } from './ConversationList';
import { ContactsList } from './ContactsList';
import { ChatWindow } from './ChatWindow';
import { isChatSoundMuted, setChatSoundMuted } from '../services/chatService';
import { cn } from '../../../lib/utils';

export const ChatLayout: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<ChatActiveTab>(
    searchParams.get('tab') === 'contacts' ? 'contacts' : 'chats'
  );
  const [soundMuted, setSoundMuted] = useState(isChatSoundMuted());

  const {
    contacts,
    categoryCounts,
    loading: loadingContacts,
    searchQuery: contactsSearchQuery,
    setSearchQuery: setContactsSearchQuery,
    selectedCategory,
    setSelectedCategory,
    handleAddContact
  } = useContacts();

  const {
    conversations,
    totalUnreadCount,
    activeConversation,
    setActiveConversation,
    messages,
    loadingMessages,
    sendingMessage,
    handleSendMessage,
    openConversationWithContact,
    getWhatsAppLink,
    replyingTo,
    setReplyingTo,
    typingUsers,
    sendTyping,
    handleToggleReaction,
    handleTogglePin,
    handleToggleMute,
    searchQuery: inChatSearchQuery,
    setSearchQuery: setInChatSearchQuery
  } = useChat();

  // If a contact ID was passed via query parameter (e.g., ?user=xxx)
  useEffect(() => {
    const targetUserId = searchParams.get('user');
    if (targetUserId && contacts.length > 0) {
      const target = contacts.find(c => c.id === targetUserId);
      if (target) {
        openConversationWithContact(target);
        setActiveTab('chats');
        // Clear param after opening
        searchParams.delete('user');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, contacts, openConversationWithContact, setSearchParams]);

  // Mobile drawer state: show conversation list vs active chat
  const [showMobileChat, setShowMobileChat] = useState(false);

  const handleSelectConversation = (conv: Conversation) => {
    setActiveConversation(conv);
    setShowMobileChat(true);
  };

  const handleStartChatWithContact = (contact: ContactItem) => {
    openConversationWithContact(contact);
    setActiveTab('chats');
    setShowMobileChat(true);
  };

  const handleWhatsAppRedirect = (contact: ContactItem) => {
    const link = getWhatsAppLink(contact.whatsapp_number);
    if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    }
  };

  const handleToggleSound = () => {
    const next = !soundMuted;
    setChatSoundMuted(next);
    setSoundMuted(next);
  };

  return (
    <div className="w-full h-[calc(100dvh-80px)] md:h-[calc(100dvh-90px)] max-w-7xl mx-auto p-2 sm:p-4 flex flex-col" dir="rtl">
      {/* Top Bar Tabs & Actions Switcher */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-2 mb-3 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Active Conversations Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('chats');
              setShowMobileChat(false);
            }}
            className={cn(
              "px-4 py-2 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer",
              activeTab === 'chats'
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            )}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">المحادثات النشطة</span>
            <span className="sm:hidden">المحادثات</span>
            {totalUnreadCount > 0 ? (
              <span className="text-[10px] bg-amber-400 text-slate-900 font-black px-1.5 py-0.2 rounded-full animate-pulse">
                {totalUnreadCount}
              </span>
            ) : conversations.length > 0 ? (
              <span className="text-[10px] bg-white/20 text-white px-1.5 py-0.5 rounded-full font-mono">
                {conversations.length}
              </span>
            ) : null}
          </button>

          {/* Contacts Directory Tab */}
          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={cn(
              "px-4 py-2 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer",
              activeTab === 'contacts'
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            )}
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">دليل جهات الاتصال</span>
            <span className="sm:hidden">جهات الاتصال</span>
          </button>
        </div>

        {/* Right Slot: Sound Mute Toggle & Header Info */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleSound}
            className="p-2 text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
            title={soundMuted ? "تشغيل التنبيهات الصوتية" : "كتم التنبيهات الصوتية"}
            aria-label={soundMuted ? "تشغيل التنبيهات الصوتية" : "كتم التنبيهات الصوتية"}
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            )}
          </button>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400 pl-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>تواصل فوري آمن</span>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-row">
        {activeTab === 'contacts' ? (
          <ContactsList
            contacts={contacts}
            categoryCounts={categoryCounts}
            loading={loadingContacts}
            searchQuery={contactsSearchQuery}
            onSearchChange={setContactsSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onStartChat={handleStartChatWithContact}
            onWhatsAppClick={handleWhatsAppRedirect}
            onAddContact={handleAddContact}
          />
        ) : (
          <>
            {/* Conversations Sidebar (Hidden on mobile if chat is open) */}
            <div
              className={cn(
                "w-full md:w-80 lg:w-96 flex-shrink-0 h-full",
                showMobileChat ? "hidden md:block" : "block"
              )}
            >
              <ConversationList
                conversations={conversations}
                activeConversationId={activeConversation?.id}
                onSelectConversation={handleSelectConversation}
                onOpenContactsTab={() => setActiveTab('contacts')}
                onTogglePin={handleTogglePin}
                onToggleMute={handleToggleMute}
              />
            </div>

            {/* Chat Window (Hidden on mobile if list is visible) */}
            <div
              className={cn(
                "flex-1 h-full min-w-0 border-r border-slate-200 dark:border-slate-800",
                !showMobileChat ? "hidden md:flex" : "flex"
              )}
            >
              <ChatWindow
                conversation={activeConversation}
                messages={messages}
                loadingMessages={loadingMessages}
                sendingMessage={sendingMessage}
                onSendMessage={handleSendMessage}
                onBackToList={() => setShowMobileChat(false)}
                getWhatsAppLink={getWhatsAppLink}
                replyingTo={replyingTo}
                onSetReplyingTo={setReplyingTo}
                typingUsers={typingUsers}
                onTyping={sendTyping}
                onToggleReaction={handleToggleReaction}
                searchQuery={inChatSearchQuery}
                onSearchChange={setInChatSearchQuery}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};