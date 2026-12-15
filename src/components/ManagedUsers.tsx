import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { ParentChildAnalytics } from './ParentChildAnalytics';
import { RewardChildModal } from './Parent/RewardChildModal';
import { SetChildGoalsModal } from './Parent/SetChildGoalsModal';
import { LinkChildModal } from './Parent/LinkChildModal';
import {
  Users, User, ChevronRight, Mail, Phone, Calendar, Shield, Search,
  Award, Gem, Target, Send, Plus, CreditCard, Sparkles, CheckCircle2,
  Clock, Zap, BookOpen, AlertCircle, Loader2, Gift
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { formatGrade } from '../lib/subjectIcons';
import { toApiUrl } from '../lib/apiConfig';

export const ManagedUsers: React.FC = () => {
  const { user, activeTenant } = useAuth();
  const [children, setChildren] = useState<any[]>([]);
  const [selectedChildIndex, setSelectedChildIndex] = useState(0);
  const [parentGems, setParentGems] = useState(0);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  const fetchChildrenAnalytics = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(toApiUrl('/api/parent/children-detailed-analytics'), {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });
      const json = await res.json();
      if (json.success && json.children) {
        setChildren(json.children);
      }

      // Fetch parent's gems
      if (user) {
        const { data: pStats } = await supabase.from('user_stats').select('gems').eq('user_id', user.id).maybeSingle();
        setParentGems(pStats?.gems || 0);
      }
    } catch (e) {
      console.error('Failed to fetch children detailed analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChildrenAnalytics();
  }, [user]);

  const activeChild = children[selectedChildIndex] || children[0] || null;

  const handleSendWhatsAppReport = () => {
    if (!activeChild) return;

    const text = encodeURIComponent(
      `📊 *تقرير التفوق والمتابعة الدراسية - منصة LMS Yemen* 🇾🇪\nأهلنا الكرام، إليكم ملخص إنجاز ابنكم البطل: *${activeChild.fullName}*\nالصف الدراسي: *الصف ${activeChild.grade}*\n-----------------------------------------\n🏆 معدل التمكن الأكاديمي العام: *${activeChild.avgScore}%*\n✅ عدد الدروس والأنشطة المنجزة: *${activeChild.totalCompleted} درساً ومعملاً*\n🔥 أيام الالتزام والمذاكرة المتواصلة: *${activeChild.streak} أيام*\n💎 رصيد نقاط الإنجاز: *${activeChild.gemsBalance} نقطة*\n-----------------------------------------\n🎯 الهدف اليومي: ${activeChild.todayLessonsCompleted} من ${activeChild.dailyGoalLessons} دروس مكتملة اليوم\nرابط المتابعة المباشر: https://lms-yemen.com\nمنصة LMS Yemen - معملك وأستاذك الخصوصي في بيتك 🌟`
    );

    const cleanPhone = (activeChild.whatsappPhone || '').replace(/[^\d]/g, '');
    const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://api.whatsapp.com/send?text=${text}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="p-16 text-center" dir="rtl">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-400 font-bold">جارٍ تحميل بيانات وأنشطة الأبناء...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 text-right font-sans" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-black mb-1">
            <Users className="w-3.5 h-3.5" />
            <span>بوابة المتابعة والإشراف الأبوي 👨‍👧‍👦</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">لوحة تحكم ومتابعة الأبناء</h1>
        </div>

        <button
          onClick={() => setIsLinkModalOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition-all shadow-md shadow-indigo-600/25 flex items-center justify-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>ربط ابن جديد بحسابك</span>
        </button>
      </div>

      {children.length === 0 ? (
        /* Empty State */
        <div className="bg-slate-900 rounded-3xl border border-white/10 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center mx-auto">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-black text-white">لم تقم بربط أي من أبنائك بعد</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            قم بربط حساب ابنك لمتابعة درجاته ونسب إنجازه في المناهج، ومكافأته بنقاط المذاكرة وتلقي تقارير الواتساب التلقائية.
          </p>
          <button
            onClick={() => setIsLinkModalOpen(true)}
            className="mt-2 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs"
          >
            ربط حساب الابن الآن 🔗
          </button>
        </div>
      ) : (
        <>
          {/* Multi-Child Switcher Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/5 no-scrollbar">
            {children.map((child, idx) => {
              const isSelected = selectedChildIndex === idx;
              return (
                <button
                  key={child.id}
                  onClick={() => setSelectedChildIndex(idx)}
                  className={cn(
                    "px-4 py-2.5 rounded-2xl border transition-all flex items-center gap-3 shrink-0 text-right cursor-pointer",
                    isSelected
                      ? "bg-slate-900 border-indigo-500 text-white shadow-md shadow-indigo-500/10 ring-1 ring-indigo-500/50"
                      : "bg-slate-950/60 border-white/5 text-slate-400 hover:text-white hover:bg-slate-900"
                  )}
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                    {child.fullName?.[0] || 'T'}
                  </div>
                  <div>
                    <h4 className="text-xs font-black leading-tight">{child.fullName}</h4>
                    <span className="text-[10px] text-slate-400">
                      {formatGrade(parseInt(child.grade, 10))} • {child.relationship}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50 mr-1" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Child Overview Card */}
          {activeChild && (
            <div className="space-y-6">
              {/* Action Bar & Privileges */}
              <div className="bg-slate-900 rounded-3xl border border-white/10 p-5 sm:p-6 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-xl shrink-0">
                    {activeChild.fullName?.[0] || 'T'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-black text-white">{activeChild.fullName}</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {activeChild.activePlan}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatGrade(parseInt(activeChild.grade, 10))} • رصيد الابن: <strong className="text-amber-400">{activeChild.gemsBalance} نقطة</strong>
                    </p>
                  </div>
                </div>

                {/* Parent Superpower Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                  <button
                    onClick={() => setIsRewardModalOpen(true)}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-black text-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Gift className="w-4 h-4" />
                    <span>مكافأة الابن بالنقاط 🎁</span>
                  </button>

                  <button
                    onClick={handleSendWhatsAppReport}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all shadow-md shadow-emerald-600/25 flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال تقرير للواتساب 📲</span>
                  </button>

                  <button
                    onClick={() => setIsGoalsModalOpen(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Target className="w-4 h-4 text-cyan-400" />
                    <span>تحديد الأهداف</span>
                  </button>
                </div>
              </div>

              {/* Analytics & Subject Mastery */}
              <ParentChildAnalytics
                studentId={activeChild.id}
                avgScore={activeChild.avgScore}
                streak={activeChild.streak}
                totalCompleted={activeChild.totalCompleted}
                todayLessonsCompleted={activeChild.todayLessonsCompleted}
                dailyGoalLessons={activeChild.dailyGoalLessons}
                subjectMastery={activeChild.subjectMastery}
              />
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {activeChild && (
        <>
          <RewardChildModal
            isOpen={isRewardModalOpen}
            onClose={() => setIsRewardModalOpen(false)}
            studentId={activeChild.id}
            studentName={activeChild.fullName}
            parentGems={parentGems}
            onSuccess={fetchChildrenAnalytics}
          />

          <SetChildGoalsModal
            isOpen={isGoalsModalOpen}
            onClose={() => setIsGoalsModalOpen(false)}
            studentId={activeChild.id}
            studentName={activeChild.fullName}
            currentGoalLessons={activeChild.dailyGoalLessons}
            currentGoalMinutes={activeChild.dailyGoalMinutes}
            currentWhatsappPhone={activeChild.whatsappPhone}
            onSuccess={fetchChildrenAnalytics}
          />
        </>
      )}

      <LinkChildModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        tenantId={activeTenant?.id}
        onSuccess={fetchChildrenAnalytics}
      />
    </div>
  );
};
