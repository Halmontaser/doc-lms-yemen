import React, { useState, useEffect } from 'react';
import { 
  Radio, 
  Send, 
  Bell, 
  AlertTriangle, 
  CheckCircle2, 
  Users, 
  Building2, 
  GraduationCap, 
  Clock, 
  Trash2,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Loader2,
  Volume2
} from 'lucide-react';
import { superAdminService, NationalBroadcast } from '../../services/superAdminService';
import { playNotificationChime } from '../../hooks/useAppNotifications';
import confetti from 'canvas-confetti';

export const NationalBroadcastsTab: React.FC = () => {
  const [broadcasts, setBroadcasts] = useState<NationalBroadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState<'all' | 'schools' | 'teachers' | 'parents' | 'students'>('all');
  const [priority, setPriority] = useState<'normal' | 'urgent' | 'critical'>('normal');

  useEffect(() => {
    loadBroadcasts();
  }, []);

  const loadBroadcasts = async () => {
    setLoading(true);
    try {
      const list = await superAdminService.getNationalBroadcasts();
      setBroadcasts(list);
    } finally {
      setLoading(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !message) return;

    setSending(true);
    try {
      const result = await superAdminService.sendNationalBroadcast({
        title,
        message,
        target_audience: targetAudience,
        priority,
        created_by: 'المشرف العام الوطني / وزارة التربية والتعليم',
        is_active: true
      });

      playNotificationChime();
      confetti({ particleCount: 50, spread: 60 });
      setStatusFeedback(`✅ تم تعميم الإشعار بنجاح! تم إيصاله إلى مستخدمي الفئة المستهدفة (${targetAudience}).`);
      setTitle('');
      setMessage('');
      loadBroadcasts();
      setTimeout(() => setStatusFeedback(null), 5000);
    } finally {
      setSending(false);
    }
  };

  const handleToggle = async (id: string, currentState: boolean) => {
    await superAdminService.toggleBroadcastStatus(id, !currentState);
    loadBroadcasts();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-rose-400 animate-pulse" />
            <span>محرك الإذاعة والتعاميم الوطنية الفورية</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            بث التوجيهات الرسمية وإشعارات الاختبارات والقرارات لكافة أركان المنصة أو فئات محددة
          </p>
        </div>

        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5">
          <Bell className="w-4 h-4" />
          <span>بث حي مباشر (Push & Feeds)</span>
        </div>
      </div>

      {statusFeedback && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Broadcast Form (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 p-5 md:p-6 rounded-3xl space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <Send className="w-4 h-4 text-rose-400" />
            <span>إنشاء وبث تعميم رسمي جديد</span>
          </h3>

          <form onSubmit={handleSendBroadcast} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">عنوان التعميم أو التوجيه الوزاري *</label>
              <input
                type="text"
                required
                placeholder="مثال: جدول اختبارات الفصل الدراسي الثاني للشهادة الثانوية"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">نص التعميم والبيان الرسمي *</label>
              <textarea
                required
                rows={4}
                placeholder="اكتب التوجيهات والإرشادات التفصيلية هنا..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-bold mb-1">الجمهور المستهدف</label>
                <select
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="all">كافة مستخدمي المنصة</option>
                  <option value="schools">مدراء المدارس فقط</option>
                  <option value="teachers">المعلمون المعتمدون</option>
                  <option value="parents">أولياء الأمور</option>
                  <option value="students">الطلاب</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">مستوى الأهمية</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="normal">عادي (Normal)</option>
                  <option value="urgent">هام وعاجل (Urgent)</option>
                  <option value="critical">قرار وزاري استثنائي (Critical)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full mt-2 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 cursor-pointer"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>بث التعميم فورياً لكافة المستخدمين</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Broadcasts History (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 p-5 md:p-6 rounded-3xl space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>سجل التعاميم والبيانات المنشورة ({broadcasts.length})</span>
          </h3>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {broadcasts.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs font-bold">
                لا توجد تعاميم منشورة حالياً.
              </div>
            ) : (
              broadcasts.map((b) => (
                <div 
                  key={b.id}
                  className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                    b.is_active 
                      ? 'bg-slate-950/70 border-slate-800' 
                      : 'bg-slate-950/30 border-slate-800/40 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          b.priority === 'critical'
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                            : b.priority === 'urgent'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                        }`}>
                          {b.priority === 'critical' ? 'قرار استثنائي' : b.priority === 'urgent' ? 'هام وعاجل' : 'تعميم عام'}
                        </span>

                        <span className="text-[10px] text-slate-400 bg-slate-800/60 px-2 py-0.5 rounded-full">
                          {b.target_audience === 'all' ? 'لكافة المنصة' : b.target_audience === 'schools' ? 'مدراء المدارس' : b.target_audience === 'teachers' ? 'المعلمون' : b.target_audience === 'parents' ? 'أولياء الأمور' : 'الطلاب'}
                        </span>
                      </div>

                      <h4 className="text-sm font-black text-white">{b.title}</h4>
                    </div>

                    <button
                      onClick={() => handleToggle(b.id, b.is_active)}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer shrink-0"
                      title={b.is_active ? 'إيقاف عرض التعميم' : 'تفعيل عرض التعميم'}
                    >
                      {b.is_active ? (
                        <ToggleRight className="w-6 h-6 text-emerald-400" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-slate-600" />
                      )}
                    </button>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {b.message}
                  </p>

                  <div className="text-[10px] text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2">
                    <span>الجهة: {b.created_by || 'المشرف العام'}</span>
                    <span>{new Date(b.created_at).toLocaleDateString('ar-YE')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
