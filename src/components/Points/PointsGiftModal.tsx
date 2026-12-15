import React, { useState, useEffect } from 'react';
import { Gift, Send, Copy, Check, Users, Sparkles, Gem, AlertCircle, CheckCircle2, X } from 'lucide-react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import confetti from 'canvas-confetti';
import { copyTextToClipboard } from '../../lib/clipboard';
import { toApiUrl } from '../../lib/apiConfig';

interface PointsGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentGems: number;
  onGiftSuccess: () => void;
  giftPoints: (recipientId: string, amount: number, note?: string) => Promise<{ success: boolean; error?: string }>;
  exportVoucher: (amount: number) => Promise<{ success: boolean; code?: string; error?: string }>;
}

export const PointsGiftModal: React.FC<PointsGiftModalProps> = ({
  isOpen,
  onClose,
  currentGems,
  onGiftSuccess,
  giftPoints,
  exportVoucher
}) => {
  const [activeTab, setActiveTab] = useState<'direct' | 'voucher'>('direct');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [amount, setAmount] = useState<number>(50);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!isOpen || !mounted) return null;

  // Search users by query
  const handleSearchUsers = async (q: string) => {
    setRecipientQuery(q);
    if (!q || q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(toApiUrl(`/api/search/users?q=${encodeURIComponent(q.trim())}`));
      if (res.ok) {
        const json = await res.json();
        setSearchResults(json.users || []);
      }
    } catch (e) {
      // ignore
    } finally {
      setSearching(false);
    }
  };

  const handleSendDirectGift = async () => {
    if (!selectedUser) {
      setError('يرجى اختيار الصديق المراد إهداؤه');
      return;
    }
    if (amount <= 0 || amount > currentGems) {
      setError('رصيد نقاطك غير كافٍ');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await giftPoints(selectedUser.id, amount, note);
      if (res.success) {
        confetti({ particleCount: 50, spread: 60 });
        onGiftSuccess();
        setTimeout(onClose, 1000);
      } else {
        setError(res.error || 'فشل إهداء النقاط');
      }
    } catch (e: any) {
      setError(e.message || 'حدث خطأ أثناء الإهداء');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateVoucher = async () => {
    if (amount <= 0 || amount > currentGems) {
      setError('رصيد نقاطك غير كافٍ');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await exportVoucher(amount);
      if (res.success && res.code) {
        setSuccessCode(res.code);
        confetti({ particleCount: 40, spread: 60 });
        onGiftSuccess();
      } else {
        setError(res.error || 'فشل توليد كود النقاط');
      }
    } catch (e: any) {
      setError(e.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyVoucher = () => {
    if (!successCode) return;
    copyTextToClipboard(successCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppVoucher = () => {
    if (!successCode) return;
    const text = encodeURIComponent(
      `ألف مبروك يا بطل! 🌟\nأهديتك كود شحن ${amount} نقطة إنجاز في منصة LMS Yemen التعليمية.\n\nكود الشحن: ${successCode}\nاشحنه فوراً لفتح الدروس والاختبارات عبر الرابط:\nhttps://lms-yemen.com/subscriptions`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return ReactDOM.createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" dir="rtl">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-7 shadow-2xl overflow-y-auto max-h-[95vh] text-right"
        >
          <button
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/30 shrink-0">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">إهداء وتصدير كروت النقاط 🎁</h3>
              <p className="text-xs text-slate-400">
                رصيدك المتوفر: <strong className="text-amber-400">{currentGems} نقطة</strong>
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2 p-1 bg-slate-950/80 rounded-2xl border border-white/5 mb-5">
            <button
              onClick={() => { setActiveTab('direct'); setSuccessCode(null); setError(null); }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'direct'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              إهداء مباشر لزميل
            </button>
            <button
              onClick={() => { setActiveTab('voucher'); setSuccessCode(null); setError(null); }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'voucher'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              توليد كود نقاط للبيع أو المشاركة
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === 'direct' ? (
            <div className="space-y-4">
              {/* Recipient Search */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">ابحث عن الزميل بالاسم أو المعرّف:</label>
                {selectedUser ? (
                  <div className="bg-slate-950 p-3 rounded-xl border border-purple-500/40 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-xs">
                        {selectedUser.full_name?.[0] || 'U'}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">{selectedUser.full_name}</p>
                        <p className="text-[10px] text-slate-400">@{selectedUser.username || 'user'}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedUser(null)}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      تغيير
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={recipientQuery}
                      onChange={(e) => handleSearchUsers(e.target.value)}
                      placeholder="اكتب اسم الطالب أو اسم المستخدم..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                    />
                    {searchResults.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-slate-950 border border-white/10 rounded-xl overflow-hidden shadow-2xl z-20 max-h-40 overflow-y-auto">
                        {searchResults.map((u) => (
                          <button
                            key={u.id}
                            onClick={() => { setSelectedUser(u); setSearchResults([]); }}
                            className="w-full p-2.5 hover:bg-white/5 text-right flex items-center justify-between border-b border-white/5 text-xs transition-colors"
                          >
                            <span className="font-bold text-white">{u.full_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">@{u.username}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Amount Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">عدد النقاط المراد إهداؤها:</label>
                <div className="flex items-center gap-2">
                  {[25, 50, 100, 200].map((amt) => (
                    <button
                      key={amt}
                      onClick={() => setAmount(amt)}
                      className={`flex-1 py-2 rounded-xl text-xs font-black border transition-all ${
                        amount === amt
                          ? 'bg-purple-600/30 border-purple-500 text-purple-300'
                          : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">رسالة تشجيعية (اختياري):</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="بالتوفيق يا بطل في مادة الفيزياء!"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>

              <button
                onClick={handleSendDirectGift}
                disabled={loading || !selectedUser}
                className="w-full py-3.5 rounded-2xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                {loading ? <span className="animate-pulse">جارٍ إرسال الهدية...</span> : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال {amount} نقطة كهدية 🎁</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {successCode ? (
                <div className="bg-slate-950 p-5 rounded-2xl border border-emerald-500/30 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-black text-white">تم توليد كود النقاط بنجاح!</h4>
                  <div className="p-3 bg-slate-900 rounded-xl border border-white/10 font-mono text-base font-black text-amber-400 tracking-wider">
                    {successCode}
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      onClick={handleCopyVoucher}
                      className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'تم النسخ!' : 'نسخ الكود'}</span>
                    </button>
                    <button
                      onClick={handleWhatsAppVoucher}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      <WhatsAppIcon className="w-4 h-4 shrink-0" />
                      <span>إرسال عبر واتساب</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-300">
                    يمكنك تصدير نقاطك الفائضة إلى كود شحن رقمي قابل للمشاركة عبر واتساب أو تداوله وبيعه لزملائك لشحنه فوراً في حساباتهم!
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">عدد النقاط المراد تصديرها للكود:</label>
                    <div className="flex items-center gap-2">
                      {[50, 100, 200, 500].map((amt) => (
                        <button
                          key={amt}
                          onClick={() => setAmount(amt)}
                          className={`flex-1 py-2 rounded-xl text-xs font-black border transition-all ${
                            amount === amt
                              ? 'bg-purple-600/30 border-purple-500 text-purple-300'
                              : 'bg-slate-950 border-white/5 text-slate-400 hover:text-white'
                          }`}
                        >
                          {amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleGenerateVoucher}
                    disabled={loading || amount > currentGems}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs transition-all flex items-center justify-center gap-2"
                  >
                    {loading ? <span className="animate-pulse">جارٍ توليد الكود...</span> : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>توليد كرت شحن {amount} نقطة الآن</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
