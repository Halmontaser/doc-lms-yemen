import React, { useState } from 'react';
import { Search, Users, X, UserPlus } from 'lucide-react';
import { ContactItem, ContactFilterCategory } from '../types';
import { CATEGORY_LABELS } from '../constants';
import { ContactCard } from './ContactCard';
import { AddContactModal } from './AddContactModal';
import { cn } from '../../../lib/utils';

interface ContactsListProps {
  contacts: ContactItem[];
  categoryCounts?: Record<ContactFilterCategory, number>;
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: ContactFilterCategory;
  onSelectCategory: (cat: ContactFilterCategory) => void;
  onStartChat: (contact: ContactItem) => void;
  onWhatsAppClick: (contact: ContactItem) => void;
  onAddContact?: (query: string) => Promise<ContactItem>;
}

export const ContactsList: React.FC<ContactsListProps> = ({
  contacts,
  categoryCounts,
  loading,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  onStartChat,
  onWhatsAppClick,
  onAddContact
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const categories: ContactFilterCategory[] = ['all', 'teachers', 'friends', 'tutoring', 'parents', 'admin'];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-950 p-3 sm:p-4 space-y-4 overflow-y-auto">
      {/* Search and Category Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        {/* Search input with fast 1-click clear + Add Contact Button */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ابحث بالاسم، المادة، أو التخصص..."
              className="w-full pr-10 pl-9 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:ring-2 focus:ring-teal-500 outline-none transition-all text-right font-medium"
              dir="rtl"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                title="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Add Contact Modal Trigger */}
          {onAddContact && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="min-h-[42px] px-3.5 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm shadow-teal-600/20 shrink-0 cursor-pointer"
              title="إضافة جهة اتصال جديدة"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">إضافة جهة اتصال</span>
            </button>
          )}
        </div>

        {/* Categories Pills with Live Counters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5",
                selectedCategory === cat
                  ? "bg-teal-600 text-white shadow-sm shadow-teal-600/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              )}
            >
              <span>{CATEGORY_LABELS[cat]}</span>
              {categoryCounts && categoryCounts[cat] !== undefined && (
                <span className={cn(
                  "text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  selectedCategory === cat
                    ? "bg-white/20 text-white font-bold"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                )}>
                  {categoryCounts[cat]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Contacts List Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-40 rounded-3xl bg-slate-200/80 dark:bg-slate-800/80 animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : contacts.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-16 text-center text-slate-400">
          <Users className="w-12 h-12 opacity-30 mb-3" />
          <p className="font-bold text-sm text-slate-700 dark:text-slate-300">لم يتم العثور على جهات اتصال</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
            جرب البحث باسم آخر، أو استخدم زر &quot;إضافة جهة اتصال&quot; لإضافة معلمين أو زملاء جدد.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {contacts.map(c => (
            <ContactCard
              key={c.id}
              contact={c}
              onStartChat={onStartChat}
              onWhatsAppClick={onWhatsAppClick}
            />
          ))}
        </div>
      )}

      {/* Add Contact Modal Dialog */}
      {onAddContact && (
        <AddContactModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddContact={onAddContact}
          onStartChatWithNewContact={onStartChat}
        />
      )}
    </div>
  );
};