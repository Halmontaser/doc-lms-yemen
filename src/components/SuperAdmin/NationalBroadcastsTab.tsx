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
  Volume2,
  Check,
  Zap,
  Bookmark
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

  const TEMPLATES = [
    {
      name: 'اختبارات وزارية',
      title: 'بدء فترة الاختبارات التجريبية والتقييم المؤتمت',
      message: 'تنوه وزارة التربية والتعليم لكافة الطلاب والمعلمين ببدء الامتحانات التجريبية، مع فتح بنوك الأسئلة الوزارية وحلول الكتب النموذجية.',
      audience: 'all' as const,
      priority: 'urgent' as const
    },
    {
      name: 'اشتراكات وكروت',
      title: 'إطلاق كروت وباقات الاشتراكات المعتمدة في المدارس',
      message: 'تم تفعيل كروت الاشتراك المعتمدة عبر إدارات المدارس والمقاصف لكافة المراحل، مع دعم الوصول الشامل للمعامل الافتراضية وDeepTutor.',
      audience: 'students' as const,
      priority: 'normal' as const
    },
    {
      name: 'مكافأة نقاط',
      title: 'منح نقاط تفوق وطنية لعموم الطلاب المتميزين',
      message: 'تقديراً لاجتهاد الطلاب في إكمال الدروس وحل التحديات، تم إيداع رصيد إضافي من نقاط الإنجاز (💎) في محافظ كافة الطلاب النشطين.',
      audience: 'students' as const,
      priority: 'normal' as const
    }
  ];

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

  const handleApplyTemplate = (tpl: typeof TEMPLATES[0]) => {
    setTitle(tpl.title);
    setMessage(tpl.message);
    setTargetAudience(tpl.audience);
    setPriority(tpl.priority);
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

  const handleDelete = async (id: string) => {
    await superAdminService.deleteBroadcast(id);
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
            بث التوجيهات الرسمية وإشعارات الاختبارات والقرارات لكافة أركان المنصة أو فئات محددة في الجمهورية
          </p>
        </div>

        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5">
          <Bell className="w-4 h-4" />
          <span>بث حي مباشر (Push & Notifications Sync)</span>
        </div>
      </div>

      {statusFeedback && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {/* Main Grid: Broadcast Form (5 cols) + History (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 p-5 md:p-6 rounded-3xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-rose-400" />
              <span>إنشاء وبث تعميم وطني جديد</span>
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">سلطة الإشراف العام</span>
          </div>

          {/* Quick Templates */}
          <div>
            <span className="text-[11px] font-bold text-slate-400 block mb-1.5">نماذج تعاميم جاهزة:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {TEMPLATES.map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Bookmark className="w-2.5 h-2.5 text-rose-400" />
                  <span>{tpl.name}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSendBroadcast} className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 font-bold block mb-1">عنوان التعميم / الإشعار:</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: قرار وزاري بشأن موعد الاختبارات التجريبية..."
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
                required
              />
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">نص الرسالة والتفاصيل:</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                placeholder="اكتب التوجيهات الرسمية أو التعليمات بدقة ووضوح..."
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 leading-relaxed"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 font-bold block mb-1">الفئة المستهدفة:</label>
                <select
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-rose-500 text-xs"
                >
                  <option value="all">كافة المنصة (الكل)</option>
                  <option value="schools">مدراء المدارس فقط</option>
                  <option value="teachers">المعلمون فقط</option>
                  <option value="parents">أولياء الأمور فقط</option>
                  <option value="students">الطلاب فقط</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">درجة الأهمية:</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-rose-500 text-xs"
                >
                  <option value="normal">عادي (Normal)</option>
                  <option value="urgent">هام ومستعجل (Urgent)</option>
                  <option value="critical">استثنائي وحرج (Critical)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={sending || !title || !message}
              className="w-full mt-2 py-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 cursor-pointer"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>بث التعميم فورياً لكافة المستخدمين 📢</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Broadcasts History (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 p-5 md:p-6 rounded-3xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400" />
              <span>سجل التعاميم والبيانات المنشورة ({broadcasts.length})</span>
            </h3>
            <span className="text-[11px] text-emerald-400 font-bold">بث مباشر متزامن</span>
          </div>

          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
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

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggle(b.id, b.is_active)}
                        className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                        title={b.is_active ? 'إيقاف عرض التعميم' : 'تفعيل عرض التعميم'}
                      >
                        {b.is_active ? (
                          <ToggleRight className="w-6 h-6 text-emerald-400" />
                        ) : (
                          <ToggleLeft className="w-6 h-6 text-slate-600" />
                        )}
                      </button>

                      <button
                        onClick={() => handleDelete(b.id)}
                        className="p-1 hover:bg-slate-800 text-slate-500 hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                        title="حذف التعميم"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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