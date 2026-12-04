import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Phone, 
  Search, 
  Send, 
  Link as LinkIcon, 
  CheckCircle2, 
  ExternalLink, 
  Loader2, 
  GraduationCap,
  MessageSquare,
  Key,
  Download,
  Megaphone,
  Copy,
  Check,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  schoolAdminService, 
  SchoolParent,
  WHATSAPP_ANNOUNCEMENT_TEMPLATES
} from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';
import { WhatsAppIcon } from '../ui';
import { copyTextToClipboard } from '../../lib/clipboard';

interface SchoolParentsTabProps {
  tenantId: string;
}

export const SchoolParentsTab: React.FC<SchoolParentsTabProps> = ({ tenantId }) => {
  const [parents, setParents] = useState<SchoolParent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  // Broadcast Modal State
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('platform_launch');
  const [customBroadcastText, setCustomBroadcastText] = useState(
    WHATSAPP_ANNOUNCEMENT_TEMPLATES[0].template.replace(
      '{platform_url}',
      typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com'
    )
  );
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);
  const [broadcastSearch, setBroadcastSearch] = useState('');

  // Link Form
  const [parentPhoneInput, setParentPhoneInput] = useState('');
  const [studentIdInput, setStudentIdInput] = useState('');
  const [linking, setLinking] = useState(false);

  const handleSelectTemplate = (tmplId: string) => {
    setSelectedTemplateId(tmplId);
    const tmpl = WHATSAPP_ANNOUNCEMENT_TEMPLATES.find(t => t.id === tmplId);
    if (tmpl) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
      setCustomBroadcastText(tmpl.template.replace('{platform_url}', origin));
    }
  };

  const handleCopyBroadcast = async () => {
    try {
      await copyTextToClipboard(customBroadcastText);
      setCopiedBroadcast(true);
      setTimeout(() => setCopiedBroadcast(false), 2500);
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    loadParents();
  }, [tenantId]);

  const loadParents = async () => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getParents(tenantId);
      setParents(data);
    } finally {
      setLoading(false);
    }
  };

  const handleLinkStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentPhoneInput.trim() || !studentIdInput.trim()) return;
    setLinking(true);
    try {
      const { data: { session } } = await import('../../lib/supabase').then(m => m.supabase.auth.getSession());
      await fetch('/api/school-admin/parents/link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify({
          tenantId,
          parentPhone: parentPhoneInput,
          studentId: studentIdInput
        })
      });
      setIsLinkModalOpen(false);
      setParentPhoneInput('');
      setStudentIdInput('');
      loadParents();
    } finally {
      setLinking(false);
    }
  };

  const filteredParents = parents.filter(p => {
    const q = search.toLowerCase();
    const phoneMatch = p.phone?.includes(q) || (p.phone_id && p.phone_id.includes(q));
    const nameMatch = p.full_name?.toLowerCase().includes(q);
    const childMatch = p.children?.some(c => c.full_name?.toLowerCase().includes(q));
    return !search || phoneMatch || nameMatch || childMatch;
  });

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-400" />
            <span>سجل أولياء الأمور وربط الأبناء (Phone as ID) 👨‍👩‍👧‍👦</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            إدارة أولياء الأمور المعتمدين برقم الهاتف كمعرف دخول وحيد، وإرسال تقارير الإنجاز عبر واتساب
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => schoolAdminService.exportParentsToCSV(parents, `parents_${tenantId}.csv`)}
            disabled={parents.length === 0}
            className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-50 text-slate-300 hover:text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
            title="تصدير دليل أولياء الأمور إلى ملف CSV / Excel"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير الدليل (CSV)</span>
          </button>

          <button
            onClick={() => setIsBroadcastModalOpen(true)}
            className="px-3.5 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
            title="إرسال تعميم عبر واتساب لأولياء الأمور"
          >
            <Megaphone className="w-4 h-4 text-emerald-400" />
            <span>بث تعميم واتساب</span>
          </button>

          <button
            onClick={() => setIsLinkModalOpen(true)}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-md shadow-emerald-600/20"
          >
            <LinkIcon className="w-4 h-4" />
            <span>ربط طالب بولي أمر</span>
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ابحث برقم هاتف ولي الأمر (معرف الحساب)، اسم ولي الأمر، أو اسم الطالب..."
          className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-2xl text-xs font-bold text-white focus:outline-none focus:border-emerald-500 pr-10"
        />
        <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
      </div>

      {/* Parents Grid */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
          <span className="text-xs font-bold">جارٍ تحميل سجلات أولياء الأمور...</span>
        </div>
      ) : filteredParents.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
          <Users className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">لا يوجد أولياء أمور مطابقين للبحث</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            يتم تسجيل أولياء الأمور تلقائياً برقم هاتفهم عند قيد أي طالب بالمدرسة
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredParents.map(parent => (
            <motion.div
              key={parent.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/80 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 space-y-4 transition-all shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-400 font-black flex items-center justify-center text-sm shadow-sm">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white">{parent.full_name}</h3>
                      <div className="text-[11px] font-mono font-bold text-emerald-400 dir-ltr text-right mt-0.5">
                        معرف الحساب: {parent.phone}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Linked Children */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400">
                    الأبناء والطلاب المرتبطون ({parent.children?.length || 0}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {parent.children && parent.children.length > 0 ? (
                      parent.children.map(child => (
                        <span
                          key={child.id}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold border border-slate-700/60 flex items-center gap-1.5"
                        >
                          <GraduationCap className="w-3 h-3 text-sky-400" />
                          <span>{child.full_name}</span>
                          <span className="text-slate-500 text-[9px]">(صف {child.grade})</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">لا يوجد أبناء مرتبطين بعد</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2">
                <a
                  href={schoolAdminService.getWhatsAppChatUrl(
                    parent.phone,
                    `مرحباً بكم ولي أمر الطالب من إدارة المدرسة. نود إحاطتكم بأن حسابكم بالمنصة هو رقم هاتفكم (${parent.phone}). رابط الدخول: https://lms-yemen.com/auth`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all text-center"
                >
                  <Key className="w-3.5 h-3.5 text-amber-400" />
                  <span>بيانات الدخول</span>
                </a>

                <a
                  href={schoolAdminService.getWhatsAppChatUrl(
                    parent.phone,
                    `📊 تقرير إنجاز الطالب الدوري - إدارة مدرسة LMS\nأهلنا الكرام، ابنكم البطل يحقق نتائج ممتازة في المنهج التفاعلي بنسبة إنجاز تتجاوز 85% مع المعامل الذكية.\nيمكنكم متابعة التفاصيل عبر بوابتكم: https://lms-yemen.com`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all text-center"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>تقرير الإنجاز</span>
                </a>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal: Link Student to Parent */}
      <AnimatePresence>
        {isLinkModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl text-right"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-emerald-400" />
                  <span>ربط طالب بحساب ولي أمر</span>
                </h3>
                <button onClick={() => setIsLinkModalOpen(false)} className="text-slate-400 hover:text-white text-xs font-bold">إلغاء</button>
              </div>

              <form onSubmit={handleLinkStudent} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    رقم هاتف ولي الأمر (معرف الدخول) *
                  </label>
                  <input
                    type="text"
                    required
                    value={parentPhoneInput}
                    onChange={e => setParentPhoneInput(e.target.value)}
                    placeholder="771234567"
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-emerald-500 dir-ltr text-right"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    معرف الطالب أو اسمه *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentIdInput}
                    onChange={e => setStudentIdInput(e.target.value)}
                    placeholder="اسم الطالب أو رقم قيده..."
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={linking}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-600/25 flex items-center gap-2"
                  >
                    {linking ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>تأكيد ربط العائلة</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: WhatsApp Broadcast Announcement */}
      <AnimatePresence>
        {isBroadcastModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl text-right max-h-[90vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">بث تعميم وإشعارات أولياء الأمور 📢</h3>
                    <p className="text-xs text-slate-400">اختر قالباً جاهزاً أو اكتب رسالتك للإرسال المباشر أو النسخ لقروبات واتساب</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto flex-1 pr-1 pl-1">
                {/* Templates Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-2">القوالب الجاهزة المعتمدة:</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {WHATSAPP_ANNOUNCEMENT_TEMPLATES.map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTemplate(t.id)}
                        className={cn(
                          "p-2.5 rounded-xl border text-right transition-all flex flex-col justify-between gap-1",
                          selectedTemplateId === t.id
                            ? "bg-emerald-500/15 border-emerald-500 text-white"
                            : "bg-slate-800/60 border-slate-800 text-slate-400 hover:text-slate-200"
                        )}
                      >
                        <span className="text-[10px] font-black text-emerald-400">{t.badge}</span>
                        <span className="text-xs font-bold line-clamp-1">{t.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editable Message Box */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-300">نص الرسالة الموجهة لأولياء الأمور:</label>
                    <button
                      type="button"
                      onClick={handleCopyBroadcast}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20"
                    >
                      {copiedBroadcast ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedBroadcast ? 'تم النسخ بنجاح!' : 'نسخ النص للقروبات'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={customBroadcastText}
                    onChange={e => setCustomBroadcastText(e.target.value)}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs leading-relaxed font-sans focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Send Directly per Parent */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-300">
                      إرسال فردي مباشر عبر واتساب ({parents.length} ولي أمر مسجل):
                    </div>
                    <input
                      type="text"
                      value={broadcastSearch}
                      onChange={e => setBroadcastSearch(e.target.value)}
                      placeholder="تصفية حسب الاسم أو الهاتف..."
                      className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg text-[11px] text-white focus:outline-none focus:border-emerald-500 w-44"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {parents
                      .filter(p => {
                        const q = broadcastSearch.toLowerCase();
                        return !broadcastSearch ||
                          p.full_name?.toLowerCase().includes(q) ||
                          p.phone?.includes(q) ||
                          p.phone_id?.includes(q) ||
                          p.children?.some(c => c.full_name?.toLowerCase().includes(q));
                      })
                      .map(p => {
                        const targetPhone = p.whatsapp || p.phone || p.phone_id || '';
                        const chatUrl = schoolAdminService.getWhatsAppChatUrl(targetPhone, customBroadcastText);
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 border border-slate-800 hover:border-slate-700 text-xs"
                          >
                            <div>
                              <div className="font-bold text-white">{p.full_name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                هاتف: {targetPhone} {p.children && p.children.length > 0 ? `• طالب: ${p.children[0].full_name}` : ''}
                              </div>
                            </div>

                            <a
                              href={chatUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold flex items-center gap-1.5 transition-all"
                            >
                              <WhatsAppIcon className="w-3 h-3 shrink-0" />
                              <span>إرسال واتساب</span>
                            </a>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  تلميح: يمكنك نسخ النص أعلاه وإلصاقه في المجموعة الرسمية للمدرسة أو إرساله فردياً.
                </span>
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
