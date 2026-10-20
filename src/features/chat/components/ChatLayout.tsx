import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { MessageSquare, Users, Sparkles } from 'lucide-react';
import { ChatActiveTab, ContactItem, Conversation } from '../types';
import { useChat } from '../hooks/useChat';
import { useContacts } from '../hooks/useContacts';
import { ConversationList } from './ConversationList';
import { ContactsList } from './ContactsList';
import { ChatWindow } from './ChatWindow';
import { cn } from '../../../lib/utils';

export const ChatLayout: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ChatActiveTab>(
    searchParams.get('tab') === 'contacts' ? 'contacts' : 'chats'
  );

  const {
    contacts,
    loading: loadingContacts,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory
  } = useContacts();

  const {
    conversations,
    activeConversation,
    setActiveConversation,
    messages,
    loadingMessages,
    sendingMessage,
    handleSendMessage,
    openConversationWithContact,
    getWhatsAppLink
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

  return (
    <div className="w-full h-[calc(100vh-80px)] md:h-[calc(100vh-90px)] max-w-7xl mx-auto p-2 sm:p-4 flex flex-col" dir="rtl">
      {/* Top Bar Tabs Switcher */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-2 mb-3 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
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
            <span>المحادثات النشطة</span>
            {conversations.length > 0 && (
              <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded-full">
                {conversations.length}
              </span>
            )}
          </button>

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
            <span>دليل جهات الاتصال</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-teal-700 dark:text-teal-400 pl-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>تواصل مباشر مع المعلمين والزملاء</span>
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-row">
        {activeTab === 'contacts' ? (
          <ContactsList
            contacts={contacts}
            loading={loadingContacts}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onStartChat={handleStartChatWithContact}
            onWhatsAppClick={handleWhatsAppRedirect}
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
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
