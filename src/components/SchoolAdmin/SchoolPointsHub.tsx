import React, { useState, useEffect } from 'react';
import {
  Gem,
  Award,
  Sparkles,
  Trophy,
  Flame,
  Send,
  Users,
  CheckCircle2,
  AlertCircle,
  Filter,
  Search,
  Loader2,
  Gift,
  GraduationCap,
  Download,
  Clock,
  History
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { schoolAdminService, SchoolStudent } from '../../services/schoolAdminService';
import { playNotificationChime } from '../../hooks/useAppNotifications';
import confetti from 'canvas-confetti';
import { cn } from '../../lib/utils';

interface SchoolPointsHubProps {
  tenantId: string;
}

export const SchoolPointsHub: React.FC<SchoolPointsHubProps> = ({ tenantId }) => {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [students, setStudents] = useState<SchoolStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState('all');

  // Reward Form State
  const [targetType, setTargetType] = useState<'individual' | 'batch'>('individual');
  const [targetStudentId, setTargetStudentId] = useState('');
  const [targetGradeBatch, setTargetGradeBatch] = useState('10');
  const [pointsAmount, setPointsAmount] = useState<number>(50);
  const [rewardReason, setRewardReason] = useState('مكافأة تميز في الحضور والأنشطة المدرسية 🌟');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [recentGrants, setRecentGrants] = useState<Array<{ id: string; targetName: string; grade: string; amount: number; reason: string; timestamp: string }>>(() => {
    try {
      const saved = localStorage.getItem(`lms_point_grants_${tenantId}`);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [
      { id: 'g_1', targetName: 'أحمد عصام الماوري', grade: '10', amount: 50, reason: 'تفوق واجتهاد في معمل الفيزياء', timestamp: 'منذ ساعتين' },
      { id: 'g_2', targetName: 'سارة خالد المنصوري', grade: '10', amount: 100, reason: 'الحصول على الدرجة الكاملة في الرياضيات', timestamp: 'منذ 5 ساعات' },
      { id: 'g_3', targetName: 'دفعة الصف التاسع (شعبة أ)', grade: '9', amount: 25, reason: 'انضباط ونشاط صفي جماعي ممتاز', timestamp: 'أمس' }
    ];
  });

  const exportHonorRollCSV = () => {
    const sanitizeCSV = (val: any) => {
      let str = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(str)) {
        str = "'" + str;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = ['الترتيب', 'اسم الطالب', 'الصف', 'رصيد الجواهر', 'نقاط الخبرة XP', 'أيام المذاكرة المتتالية'];
    const rows = leaderboard.map((s, idx) => [
      idx + 1,
      sanitizeCSV(s.full_name || 'طالب'),
      sanitizeCSV(s.grade),
      s.gems,
      s.total_xp,
      s.streak
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `لوحة_شرف_النقاط_${tenantId}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    loadData();
  }, [tenantId, selectedGrade]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [board, studList, auditList] = await Promise.all([
        schoolAdminService.getSchoolPointsLeaderboard(tenantId, selectedGrade),
        schoolAdminService.getStudents(tenantId),
        schoolAdminService.getSchoolPointsAudit(tenantId)
      ]);
      setLeaderboard(board);
      setStudents(studList);
      if (studList.length > 0 && !targetStudentId) {
        setTargetStudentId(studList[0].id);
      }
      if (Array.isArray(auditList) && auditList.length > 0) {
        const studentMap = new Map(studList.map(s => [s.id, s]));
        const formatted = auditList.map(a => {
          const matched = studentMap.get(a.recipient_id);
          return {
            id: a.id,
            targetName: matched?.full_name || 'طالب متميز',
            grade: matched?.grade || '10',
            amount: a.amount,
            reason: a.note || 'مكافأة تشجيعية',
            timestamp: new Date(a.created_at).toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
          };
        });
        setRecentGrants(formatted);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGrantReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await schoolAdminService.grantStudentPoints(tenantId, {
        studentId: targetType === 'individual' ? targetStudentId : undefined,
        gradeBatch: targetType === 'batch' ? targetGradeBatch : undefined,
        points: pointsAmount,
        reason: rewardReason
      });

      if (res.success) {
        playNotificationChime();
        confetti({ particleCount: 60, spread: 70 });
        setFeedback({
          type: 'success',
          text: `🎉 تم منح ${pointsAmount} نقطة بنجاح إلى ${res.awardedCount || 1} طالب، مع إرسال إشعار فوري بحساباتهم!`
        });

        // Add to audit trail log
        const newLogItem = {
          id: `grant_${Date.now()}`,
          targetName: targetType === 'individual'
            ? (students.find(s => s.id === targetStudentId)?.full_name || 'طالب متميز')
            : `دفعة الصف ${targetGradeBatch}`,
          grade: targetType === 'individual'
            ? (students.find(s => s.id === targetStudentId)?.grade || targetGradeBatch)
            : targetGradeBatch,
          amount: pointsAmount,
          reason: rewardReason,
          timestamp: 'الآن'
        };
        const updated = [newLogItem, ...recentGrants.slice(0, 9)];
        setRecentGrants(updated);
        try {
          localStorage.setItem(`lms_point_grants_${tenantId}`, JSON.stringify(updated));
        } catch (_) {}

        loadData();
      } else {
        setFeedback({ type: 'error', text: res.error || 'حدث خطأ أثناء منح النقاط.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'فشل إتمام العملية.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 p-6 rounded-3xl border border-purple-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-black mb-2">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>مركز تحفيز الطلاب • School Gamification Hub</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">إدارة النقاط ومكافآت التميز المدرسي</h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            تكريم الطلاب المتميزين بالجواهر الإضافية (Gems 💎) لفتح المعامل وحلول الكتب، ومتابعة لوحة شرف المدرسة.
          </p>
        </div>

        <div className="bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-bold px-4 py-2.5 rounded-2xl flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>مكافآت تشجيعية فورية مع إشعار صوتي</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Main Column: School Points Leaderboard (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 p-6 rounded-3xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-black text-white">لوحة شرف ومثابرة طلاب المدرسة</h3>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={exportHonorRollCSV}
                disabled={leaderboard.length === 0}
                className="p-1.5 px-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white flex items-center gap-1.5 text-xs transition-colors cursor-pointer disabled:opacity-50"
                title="تصدير كملف CSV"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>تصدير CSV</span>
              </button>
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-purple-500"
              >
                <option value="all">كافة الصفوف</option>
                <option value="9">التاسع الأساسي</option>
                <option value="10">الأول الثانوي</option>
                <option value="11">الثاني الثانوي</option>
                <option value="12">الثالث الثانوي</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
              <span className="text-xs">جارٍ تحميل لوحة الشرف...</span>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto p-1">
              {leaderboard.map((student, idx) => (
                <div
                  key={student.id}
                  className={cn(
                    "p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3",
                    idx === 0
                      ? "bg-amber-500/10 border-amber-500/40"
                      : idx === 1
                      ? "bg-slate-800/80 border-slate-700"
                      : idx === 2
                      ? "bg-orange-500/10 border-orange-500/30"
                      : "bg-slate-950/60 border-slate-800/80"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs",
                      idx === 0 ? "bg-amber-500 text-slate-950" : (idx === 1 ? "bg-slate-300 text-slate-950" : (idx === 2 ? "bg-amber-700 text-white" : "bg-slate-800 text-slate-400"))
                    )}>
                      {idx + 1}
                    </div>

                    <div>
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <span>{student.full_name}</span>
                        {idx === 0 && <span className="text-[10px] text-amber-400">👑 الأول</span>}
                      </div>
                      <div className="text-[10px] text-slate-400">الصف {student.grade} الثانوي/الأساسي</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono">
                    <div className="flex items-center gap-1 text-amber-400 font-bold" title="أيام المذاكرة المتتالية">
                      <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                      <span>{student.streak || 1}d</span>
                    </div>

                    <div className="flex items-center gap-1 text-cyan-300 font-black" title="رصيد الجواهر">
                      <Gem className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{student.gems} 💎</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Reward Student/Class Form (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 p-6 rounded-3xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Gift className="w-5 h-5 text-purple-400" />
            <h3 className="text-sm font-black text-white">منح مكافأة تشجيعية للطلاب</h3>
          </div>

          {feedback && (
            <div className={cn(
              "p-3 rounded-2xl text-xs font-bold flex items-center gap-2",
              feedback.type === 'success' ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
            )}>
              {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleGrantReward} className="space-y-3.5 text-xs">
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">المستهدف بالمكافأة:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('individual')}
                  className={cn(
                    "py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    targetType === 'individual' ? "bg-purple-600 text-white border-purple-500" : "bg-slate-950 text-slate-400 border-slate-800"
                  )}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>طالب محدد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('batch')}
                  className={cn(
                    "py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    targetType === 'batch' ? "bg-purple-600 text-white border-purple-500" : "bg-slate-950 text-slate-400 border-slate-800"
                  )}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>صف / شعبة كاملة</span>
                </button>
              </div>
            </div>

            {targetType === 'individual' ? (
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">اختر الطالب:</label>
                <select
                  value={targetStudentId}
                  onChange={(e) => setTargetStudentId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} (الصف {s.grade})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">اختر الصف الدراسي:</label>
                <select
                  value={targetGradeBatch}
                  onChange={(e) => setTargetGradeBatch(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="9">الصف التاسع الأساسي</option>
                  <option value="10">الصف الأول الثانوي</option>
                  <option value="11">الصف الثاني الثانوي</option>
                  <option value="12">الصف الثالث الثانوي</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">مقدار الجواهر (💎):</label>
              <div className="grid grid-cols-4 gap-2">
                {[25, 50, 100, 200].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setPointsAmount(amt)}
                    className={cn(
                      "py-1.5 rounded-xl text-xs font-mono font-black border transition-all cursor-pointer",
                      pointsAmount === amt ? "bg-amber-500 text-slate-950 border-amber-400" : "bg-slate-950 text-slate-300 border-slate-800"
                    )}
                  >
                    +{amt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">سبب وملاحظة التكريم:</label>
              <input
                type="text"
                value={rewardReason}
                onChange={(e) => setRewardReason(e.target.value)}
                placeholder="أدخل رسالة تشجيعية..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-purple-600/25 mt-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'جارٍ منح المكافأة...' : 'منح النقاط وإرسال الإشعار اللحظي 🚀'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Section: Recent Rewards Grants Audit Trail */}
      <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-3xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-purple-400" />
            <h3 className="text-base font-black text-white">سجل المكافآت الممنوحة حديثاً بالمدرسة</h3>
          </div>
          <span className="text-xs text-slate-400">توثيق آخر {recentGrants.length} عمليات منح معتمدة</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/70 text-slate-400 font-bold border-b border-slate-800">
              <tr>
                <th className="p-3">المستفيد</th>
                <th className="p-3">الصف</th>
                <th className="p-3">المقدار</th>
                <th className="p-3">سبب ومناسبة التكريم</th>
                <th className="p-3">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {recentGrants.map(grant => (
                <tr key={grant.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="p-3 font-black text-white">{grant.targetName}</td>
                  <td className="p-3 text-slate-300">الصف {grant.grade}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 font-mono font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                      +{grant.amount} 💎
                    </span>
                  </td>
                  <td className="p-3 text-slate-300">{grant.reason}</td>
                  <td className="p-3 text-slate-400 text-[11px] font-mono">{grant.timestamp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
