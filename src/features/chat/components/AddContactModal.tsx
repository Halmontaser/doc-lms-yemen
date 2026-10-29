import React, { useState } from 'react';
import { X, UserPlus, Search, Phone, User, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { ContactItem } from '../types';

interface AddContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddContact: (query: string) => Promise<ContactItem>;
  onStartChatWithNewContact?: (contact: ContactItem) => void;
}

export const AddContactModal: React.FC<AddContactModalProps> = ({
  isOpen,
  onClose,
  onAddContact,
  onStartChatWithNewContact
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedContact, setAddedContact] = useState<ContactItem | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setAddedContact(null);

    try {
      const contact = await onAddContact(query.trim());
      setAddedContact(contact);
    } catch (err: any) {
      setError(err?.message || 'تعذر إضافة جهة الاتصال، يرجى التحقق من المدخلات.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartChat = () => {
    if (addedContact && onStartChatWithNewContact) {
      onStartChatWithNewContact(addedContact);
    }
    handleClose();
  };

  const handleClose = () => {
    setQuery('');
    setError(null);
    setAddedContact(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 dark:text-white">
                إضافة جهة اتصال جديدة
              </h3>
              <p className="text-[11px] text-slate-400">
                ابحث برقم الهاتف، اسم المستخدم، أو كود المعلم
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form or Result View */}
        {!addedContact ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                رقم الهاتف أو المعرف الأكاديمي
              </label>
              <div className="relative">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="مثال: +967771234567 أو رمز المعلم..."
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:ring-2 focus:ring-teal-500 outline-none font-medium"
                  autoFocus
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-2.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-2xl text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-2xl text-xs font-bold transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={!query.trim() || loading}
                className="flex-1 py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-teal-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الإضافة...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>إضافة جهة الاتصال</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* Success Result View */
          <div className="space-y-4 animate-in fade-in">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-bold text-base shrink-0">
                {addedContact.avatar_url ? (
                  <img src={addedContact.avatar_url} alt="" className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  addedContact.full_name[0]
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-bold text-xs text-emerald-900 dark:text-emerald-200">
                    تمت الإضافة بنجاح!
                  </span>
                </div>
                <h4 className="font-black text-xs text-slate-900 dark:text-white truncate mt-0.5">
                  {addedContact.full_name}
                </h4>
                {addedContact.specialization && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {addedContact.specialization}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-2xl text-xs font-bold transition-all cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={handleStartChat}
                className="flex-1 py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-teal-600/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>بدء المحادثة فوراً 💬</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};