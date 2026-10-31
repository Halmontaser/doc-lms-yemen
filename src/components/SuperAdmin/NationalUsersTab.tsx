import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  Shield, 
  GraduationCap, 
  Phone, 
  Mail, 
  CheckCircle2, 
  Edit3, 
  Building2, 
  Sparkles,
  MessageCircle,
  Loader2,
  CreditCard,
  Gem,
  Bell,
  Send,
  X,
  AlertCircle,
  Check,
  Calendar,
  Gift,
  Award,
  Zap,
  TrendingUp,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { superAdminService, NationalUserItem } from '../../services/superAdminService';
import { playNotificationChime } from '../../hooks/useAppNotifications';
import confetti from 'canvas-confetti';

export const NationalUsersTab: React.FC = () => {
  const [users, setUsers] = useState<NationalUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<any>('student');

  // Modals state
  const [selectedUserForSub, setSelectedUserForSub] = useState<NationalUserItem | null>(null);
  const [subPlanId, setSubPlanId] = useState('term_pass');
  const [subDuration, setSubDuration] = useState(120);
  const [savingSub, setSavingSub] = useState(false);

  const [selectedUserForPoints, setSelectedUserForPoints] = useState<NationalUserItem | null>(null);
  const [pointsAmount, setPointsAmount] = useState(100);
  const [pointsReason, setPointsReason] = useState('مكافأة تميز وتفوق وزاري');
  const [savingPoints, setSavingPoints] = useState(false);

  const [isBatchPointsModalOpen, setIsBatchPointsModalOpen] = useState(false);
  const [batchTarget, setBatchTarget] = useState<'students' | 'teachers' | 'all'>('students');
  const [batchAmount, setBatchAmount] = useState(150);
  const [batchNote, setBatchNote] = useState('مكافأة وطنية لعموم الطلاب المتميزين');
  const [savingBatch, setSavingBatch] = useState(false);

  const [selectedUserForNotif, setSelectedUserForNotif] = useState<NationalUserItem | null>(null);
  const [notifTitle, setNotifTitle] = useState('توجيه إداري من المشرف العام');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<'system' | 'warning' | 'error' | 'success'>('system');
  const [notifLink, setNotifLink] = useState('/subscriptions');
  const [savingNotif, setSavingNotif] = useState(false);

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(prev => prev?.text === text ? null : prev);
    }, 4000);
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await superAdminService.getNationalUsers(search, roleFilter);
      setUsers(res.users);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers();
  };

  const handleSaveRole = async (userId: string) => {
    try {
      await superAdminService.updateUserRole(userId, selectedRole);
      setEditingUserId(null);
      showToast('تم تحديث دور المستخدم بنجاح');
      loadUsers();
    } catch (err) {
      showToast('فشل تحديث الدور', 'error');
    }
  };

  const handleSaveSubscription = async (action: 'grant' | 'cancel' = 'grant') => {
    if (!selectedUserForSub) return;
    setSavingSub(true);
    try {
      const res = await superAdminService.updateUserSubscription(
        selectedUserForSub.id,
        subPlanId,
        subDuration,
        action
      );
      if (res.success) {
        playNotificationChime();
        confetti({ particleCount: 50, spread: 60 });
        showToast(
          action === 'cancel'
            ? `تم إنهاء اشتراك المستخدم ${selectedUserForSub.full_name}`
            : `🎉 تم بنجاح تفعيل باقة (${subPlanId}) للمستخدم ${selectedUserForSub.full_name}`
        );
        setSelectedUserForSub(null);
        loadUsers();
      }
    } catch (e: any) {
      showToast(e.message || 'فشل تحديث الاشتراك', 'error');
    } finally {
      setSavingSub(false);
    }
  };

  const handleSavePoints = async (direction: 'add' | 'deduct' = 'add') => {
    if (!selectedUserForPoints) return;
    setSavingPoints(true);
    try {
      const effectiveAmount = direction === 'deduct' ? -Math.abs(pointsAmount) : Math.abs(pointsAmount);
      const res = await superAdminService.adjustUserPoints(
        selectedUserForPoints.id,
        effectiveAmount,
        pointsReason
      );
      if (res.success) {
        playNotificationChime();
        if (effectiveAmount > 0) confetti({ particleCount: 40, spread: 50 });
        showToast(
          effectiveAmount >= 0
            ? `💎 تم منح +${effectiveAmount} نقطة للمستخدم ${selectedUserForPoints.full_name}`
            : `تم خصم ${Math.abs(effectiveAmount)} نقطة من حساب ${selectedUserForPoints.full_name}`
        );
        setSelectedUserForPoints(null);
        loadUsers();
      }
    } catch (e: any) {
      showToast(e.message || 'فشل تعديل النقاط', 'error');
    } finally {
      setSavingPoints(false);
    }
  };

  const handleBatchGrantPoints = async () => {
    setSavingBatch(true);
    try {
      const res = await superAdminService.batchGrantPoints({
        target: batchTarget,
        amount: batchAmount,
        note: batchNote
      });
      if (res.success) {
        playNotificationChime();
        confetti({ particleCount: 70, spread: 80 });
        showToast(`🎉 تم منح +${batchAmount} نقطة لـ ${res.count || 'جميع'} مستخدم مستهدف بنجاح!`);
        setIsBatchPointsModalOpen(false);
        loadUsers();
      }
    } catch (e: any) {
      showToast(e.message || 'فشل منح النقاط الجماعية', 'error');
    } finally {
      setSavingBatch(false);
    }
  };

  const handleSendDirectNotif = async () => {
    if (!selectedUserForNotif || !notifTitle || !notifMessage) return;
    setSavingNotif(true);
    try {
      const res = await superAdminService.sendDirectNotification({
        userId: selectedUserForNotif.id,
        title: notifTitle,
        message: notifMessage,
        type: notifType,
        link: notifLink
      });
      if (res.success) {
        playNotificationChime();
        showToast(`🔔 تم إرسال الإشعار المباشر إلى ${selectedUserForNotif.full_name} بنجاح!`);
        setSelectedUserForNotif(null);
        setNotifMessage('');
      }
    } catch (e: any) {
      showToast(e.message || 'فشل إرسال الإشعار', 'error');
    } finally {
      setSavingNotif(false);
    }
  };

  const getPlanBadge = (plan?: string) => {
    switch (plan) {
      case 'annual_pro':
        return { label: 'VIP سنوي ذهبي', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'term_pass':
        return { label: 'فصلي (ترم كامل)', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
      case 'school_license':
        return { label: 'ترخيص مدرسي 🏫', cls: 'bg-purple-500/20 text-purple-300 border-purple-500/40' };
      default:
        return { label: 'خطة مجانية 🎁', cls: 'bg-slate-800 text-slate-400 border-slate-700' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-black border ${
              toastMessage.type === 'success'
                ? 'bg-slate-900/95 text-emerald-400 border-emerald-500/40 shadow-emerald-500/20'
                : 'bg-slate-900/95 text-rose-400 border-rose-500/40 shadow-rose-500/20'
            }`}
          >
            {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <span>الدليل الوطني الشامل للمستخدمين وإدارة الاشتراكات والنقاط</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            التحكم الشامل بصلاحيات الحسابات، تفعيل الاشتراكات الفردية، شحن رصيد النقاط (💎)، وإرسال الإشعارات المباشرة
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsBatchPointsModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            <span>منح نقاط جماعية 🎁</span>
          </button>

          <div className="bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>إجمالي السجلات: {total} مستخدم</span>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ابحث بالاسم، هاتف ولي الأمر (77XXXXXXX)، كود الطالب، أو البريد..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="all">كل الأدوار والصلاحيات</option>
            <option value="student">طلاب (Students)</option>
            <option value="parent">أولياء أمور (Parents)</option>
            <option value="teacher">معلمون (Teachers)</option>
            <option value="school_admin">مدراء مدارس (School Admins)</option>
            <option value="super_admin">مشرفون عموم (Super Admins)</option>
          </select>

          <button
            type="submit"
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-bold transition-all cursor-pointer"
          >
            بحث
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
            <span className="text-xs font-bold">جارٍ تحميل دليل المستخدمين الوطني...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-950/70 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th className="p-4">المستخدم والبيانات</th>
                  <th className="p-4">الدور والصلاحية</th>
                  <th className="p-4">المدرسة والارتباط</th>
                  <th className="p-4">الاشتراك المعتمد</th>
                  <th className="p-4">محفظة النقاط (💎)</th>
                  <th className="p-4 text-center">أدوات التحكم والعمليات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 font-bold">
                      لا يوجد مستخدمون مطابقون لمعايير البحث.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isEditing = editingUserId === u.id;
                    const planBadge = getPlanBadge(u.subscription_plan);

                    return (
                      <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                        {/* Name & ID */}
                        <td className="p-4 space-y-1">
                          <div className="font-black text-white text-sm flex items-center gap-1.5">
                            <span>{u.full_name}</span>
                            {u.role === 'super_admin' && (
                              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-black border border-amber-500/30">
                                رعاية وطنية 👑
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                            <span>ID: {u.id}</span>
                            {u.phone && (
                              <span className="text-emerald-400 flex items-center gap-0.5">
                                <Phone className="w-2.5 h-2.5" />
                                <span>{u.phone}</span>
                              </span>
                            )}
                          </div>
                          {u.email && (
                            <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                              {u.email}
                            </div>
                          )}
                        </td>

                        {/* Role Badge */}
                        <td className="p-4">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <select
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                className="bg-slate-950 border border-slate-700 text-white rounded-lg px-2 py-1 text-xs"
                              >
                                <option value="student">طالب</option>
                                <option value="parent">ولي أمر</option>
                                <option value="teacher">معلم</option>
                                <option value="school_admin">مدير مدرسة</option>
                                <option value="super_admin">مشرف عام</option>
                              </select>
                              <button
                                onClick={() => handleSaveRole(u.id)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold"
                              >
                                حفظ
                              </button>
                              <button
                                onClick={() => setEditingUserId(null)}
                                className="px-2 py-1 bg-slate-800 text-slate-400 rounded text-[10px]"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {u.role === 'student' && (
                                <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  🎓 طالب {u.grade ? `(الصف ${u.grade})` : ''}
                                </span>
                              )}
                              {u.role === 'parent' && (
                                <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  👨‍👩‍👦 ولي أمر {u.children_count ? `(${u.children_count} أبناء)` : ''}
                                </span>
                              )}
                              {u.role === 'teacher' && (
                                <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  👨‍🏫 كادر تعليمي معتمد
                                </span>
                              )}
                              {u.role === 'school_admin' && (
                                <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  🏛️ مدير فرع مدرسي
                                </span>
                              )}
                              {u.role === 'super_admin' && (
                                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-black px-2.5 py-0.5 rounded-full">
                                  👑 مشرف عام وطني
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* School */}
                        <td className="p-4">
                          {u.school_name ? (
                            <div className="space-y-0.5">
                              <div className="text-slate-200 font-bold flex items-center gap-1">
                                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                                <span>{u.school_name}</span>
                              </div>
                              {u.school_slug && (
                                <a 
                                  href={`/school/${u.school_slug}`} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="text-[10px] text-sky-400 hover:underline font-mono"
                                >
                                  صفحة المدرسة ↗
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">تسجيل مستقل</span>
                          )}
                        </td>

                        {/* Subscription Status */}
                        <td className="p-4 space-y-1">
                          <span className={`inline-block px-2 py-0.5 text-[10px] font-black rounded-lg border ${planBadge.cls}`}>
                            {planBadge.label}
                          </span>
                          {u.subscription_expires_at && (
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                              <Calendar className="w-2.5 h-2.5 text-slate-500" />
                              <span>حتى: {u.subscription_expires_at.slice(0, 10)}</span>
                            </div>
                          )}
                        </td>

                        {/* Points & XP */}
                        <td className="p-4 space-y-0.5">
                          <div className="flex items-center gap-1 font-black text-amber-400 text-xs">
                            <Gem className="w-3.5 h-3.5 text-cyan-400" />
                            <span>{(u.gems || 0).toLocaleString()} نقطة</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            XP: {(u.total_xp || 0).toLocaleString()}
                          </div>
                        </td>

                        {/* Control Actions */}
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {/* Manage Subscription */}
                            <button
                              onClick={() => {
                                setSelectedUserForSub(u);
                                setSubPlanId(u.subscription_plan && u.subscription_plan !== 'free' ? u.subscription_plan : 'term_pass');
                              }}
                              className="p-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg transition-all cursor-pointer border border-indigo-500/20"
                              title="التحكم بالاشتراك والترقية"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                            </button>

                            {/* Adjust Points */}
                            <button
                              onClick={() => {
                                setSelectedUserForPoints(u);
                                setPointsAmount(100);
                              }}
                              className="p-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-all cursor-pointer border border-cyan-500/20"
                              title="إدارة وتعديل رصيد النقاط (💎)"
                            >
                              <Gem className="w-3.5 h-3.5" />
                            </button>

                            {/* Direct Notification */}
                            <button
                              onClick={() => {
                                setSelectedUserForNotif(u);
                                setNotifTitle('إشعار رسمي من الإدارة العامة للمنصة');
                                setNotifMessage('');
                              }}
                              className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-all cursor-pointer border border-rose-500/20"
                              title="إرسال إشعار وتوجيه مباشر"
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>

                            {/* WhatsApp */}
                            {u.phone && (
                              <a
                                href={`https://wa.me/967${u.phone.replace(/[^\d]/g, '').slice(-9)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-all"
                                title="محادثة واتساب"
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            )}

                            {/* Edit Role */}
                            <button
                              onClick={() => {
                                setEditingUserId(u.id);
                                setSelectedRole(u.role);
                              }}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-all cursor-pointer border border-slate-700"
                              title="تعديل صلاحية المستخدم"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── MODAL 1: User Subscription Control ── */}
      <AnimatePresence>
        {selectedUserForSub && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 text-right shadow-2xl"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-base font-black text-white">إدارة اشتراك المستخدم</h3>
                </div>
                <button onClick={() => setSelectedUserForSub(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                <div className="text-xs font-black text-white">{selectedUserForSub.full_name}</div>
                <div className="text-[11px] text-slate-400 font-mono">ID: {selectedUserForSub.id}</div>
                <div className="text-[11px] text-slate-400">
                  الحالة الحالية:{' '}
                  <span className="text-amber-400 font-bold">
                    {getPlanBadge(selectedUserForSub.subscription_plan).label}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">تحديد الباقة المطلوبة:</label>
                  <select
                    value={subPlanId}
                    onChange={(e) => setSubPlanId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="term_pass">باقة الفصل الدراسي (ترم كامل - 120 يوماً)</option>
                    <option value="annual_pro">باقة التفوق السنوية الذهبية (عام كامل VIP)</option>
                    <option value="school_license">ترخيص المدرسة المعتمدة المؤسسي</option>
                    <option value="free">الخطة الأساسية المجانية</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">فترة الصلاحية (بالأيام):</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[30, 120, 365].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSubDuration(d)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                          subDuration === d
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {d === 30 ? 'شهر (30 يوم)' : d === 120 ? 'ترم (120 يوم)' : 'سنة (365 يوم)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => handleSaveSubscription('grant')}
                  disabled={savingSub}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-indigo-600/30 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingSub ? 'جارٍ الاعتماد...' : 'اعتماد وتفعيل الاشتراك'}</span>
                </button>

                <button
                  onClick={() => handleSaveSubscription('cancel')}
                  disabled={savingSub}
                  className="py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold rounded-xl text-xs border border-rose-500/30 transition-all cursor-pointer"
                  title="إنهاء الاشتراك وتحويله إلى الخطة المجانية"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 2: User Points Adjustment ── */}
      <AnimatePresence>
        {selectedUserForPoints && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 text-right shadow-2xl"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Gem className="w-5 h-5 text-cyan-400" />
                  <h3 className="text-base font-black text-white">إدارة وتعديل رصيد النقاط (💎)</h3>
                </div>
                <button onClick={() => setSelectedUserForPoints(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-xs font-black text-white">{selectedUserForPoints.full_name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">ID: {selectedUserForPoints.id}</div>
                </div>
                <div className="text-left font-black text-cyan-400 text-sm">
                  💎 {(selectedUserForPoints.gems || 0).toLocaleString()}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-300 block">اختر قيمة سريعة أو اكتب كمية مخصصة:</label>
                <div className="grid grid-cols-4 gap-2">
                  {[50, 100, 250, 500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setPointsAmount(amt)}
                      className={`py-1.5 rounded-xl text-xs font-black border transition-all ${
                        pointsAmount === amt
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      +{amt}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">الكمية المحددة:</label>
                  <input
                    type="number"
                    value={pointsAmount}
                    onChange={(e) => setPointsAmount(Math.abs(parseInt(e.target.value, 10) || 0))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">سبب التعديل أو الملاحظة:</label>
                  <input
                    type="text"
                    value={pointsReason}
                    onChange={(e) => setPointsReason(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                    placeholder="مثال: مكافأة تفوق دراسي أو إجابة نموذجية"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => handleSavePoints('add')}
                  disabled={savingPoints || pointsAmount <= 0}
                  className="flex-1 py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-cyan-600/30 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>{savingPoints ? 'جارٍ الشحن...' : `شحن (+${pointsAmount}) نقطة`}</span>
                </button>

                <button
                  onClick={() => handleSavePoints('deduct')}
                  disabled={savingPoints || pointsAmount <= 0}
                  className="py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold rounded-xl text-xs border border-rose-500/30 transition-all cursor-pointer"
                  title="خصم نقاط"
                >
                  خصم (-{pointsAmount})
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 3: Batch Points Grant ── */}
      <AnimatePresence>
        {isBatchPointsModalOpen && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 text-right shadow-2xl"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Gift className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-black text-white">منح نقاط وطنية جماعية 🎁</h3>
                </div>
                <button onClick={() => setIsBatchPointsModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                توزيع فوري لرصيد النقاط (💎) لجميع الطلاب أو المعلمين بمناسبة وطنية، بداية فصل، أو إعلان وزاري.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">الفئة المستهدفة:</label>
                  <select
                    value={batchTarget}
                    onChange={(e) => setBatchTarget(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="students">جميع طلاب المنصة (Students)</option>
                    <option value="teachers">كافة المعلمين المعتمدين (Teachers)</option>
                    <option value="all">كافة مستخدمي المنصة بلا استثناء (All)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">النقاط لكل مستخدم:</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[50, 100, 150, 250].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBatchAmount(amt)}
                        className={`py-1.5 rounded-xl text-xs font-black border transition-all ${
                          batchAmount === amt
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        +{amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">نص التهنئة / الإشعار المرفق:</label>
                  <input
                    type="text"
                    value={batchNote}
                    onChange={(e) => setBatchNote(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    placeholder="مثال: تهنئة وزارة التربية والتعليم بمناسبة تفوق الطلاب في اختبارات الشهر"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleBatchGrantPoints}
                  disabled={savingBatch}
                  className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-amber-500/30 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>{savingBatch ? 'جارٍ إرسال النقاط...' : `إرسال +${batchAmount} نقطة للجميع الآن 🚀`}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 4: Direct Targeted Notification ── */}
      <AnimatePresence>
        {selectedUserForNotif && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 text-right shadow-2xl"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-black text-white">إرسال إشعار رسمي مباشر</h3>
                </div>
                <button onClick={() => setSelectedUserForNotif(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800 space-y-0.5">
                <div className="text-xs font-black text-white">المستلم: {selectedUserForNotif.full_name}</div>
                <div className="text-[10px] text-slate-400 font-mono">ID: {selectedUserForNotif.id}</div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">عنوان الإشعار:</label>
                  <input
                    type="text"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
                    placeholder="مثال: تنبيه بخصوص إكمال بيانات الحساب"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">نص الرسالة:</label>
                  <textarea
                    rows={3}
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500 leading-relaxed"
                    placeholder="اكتب التوجيه أو التنبيه هنا..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">نوع التنبيه:</label>
                    <select
                      value={notifType}
                      onChange={(e) => setNotifType(e.target.value as any)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
                    >
                      <option value="system">إشعار نظام عام (System)</option>
                      <option value="success">إشعار تهنئة ونجاح (Success)</option>
                      <option value="warning">تنبيه هام ومستعجل (Warning)</option>
                      <option value="error">إنذار رسمي حرج (Critical)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">الرابط المرفق:</label>
                    <input
                      type="text"
                      value={notifLink}
                      onChange={(e) => setNotifLink(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500 font-mono"
                      placeholder="/subscriptions"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleSendDirectNotif}
                  disabled={savingNotif || !notifTitle || !notifMessage}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-rose-600/30 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{savingNotif ? 'جارٍ الإرسال...' : 'إرسال الإشعار الفوري 🔔'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};