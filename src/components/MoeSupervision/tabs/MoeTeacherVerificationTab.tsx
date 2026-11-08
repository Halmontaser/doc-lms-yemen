import React, { useState, useEffect } from 'react';
import { 
  Users, 
  ShieldCheck, 
  CheckCircle2, 
  Award, 
  Sparkles, 
  School, 
  MapPin, 
  Phone, 
  Search, 
  Loader2,
  ExternalLink
} from 'lucide-react';
import { TeacherProfile } from '../../../services/teacherService';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { SpecializationCode } from '../../../types/moeSupervision';
import { Button } from '../../ui';

export interface MoeTeacherVerificationTabProps {
  specialization: SpecializationCode;
}

export const MoeTeacherVerificationTab: React.FC<MoeTeacherVerificationTabProps> = ({
  specialization
}) => {
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    loadTeachers();
  }, [specialization, statusFilter]);

  const loadTeachers = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getTeacherVerificationRequests(specialization, statusFilter);
      setTeachers(data);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (teacherId: string, tier: 'verified' | 'master' | 'pioneer' = 'verified') => {
    setActionLoadingId(teacherId);
    try {
      await moeSupervisionService.approveTeacherVerification(teacherId, tier);
      await loadTeachers();
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (teacherId: string) => {
    let reason: string | null = null;
    try {
      reason = window.prompt('يرجى كتابة سبب عدم اكتمال التوثيق أو طلب استيفاء البيانات:');
    } catch {
      reason = 'يرجى استيفاء وثائق المؤهل والترخيص الوزاري المعتمد.';
    }
    if (!reason || !reason.trim()) return;
    setActionLoadingId(teacherId);
    try {
      await moeSupervisionService.rejectTeacherVerification(teacherId, reason.trim());
      await loadTeachers();
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>تدقيق واعتماد المعلمين وزارياً (تخصص: {specialization.toUpperCase()}) 🇾🇪</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            فحص مؤهلات وتراخيص معلمي المادة ومنح شارة التوثيق الرسمية وكود الاعتماد
          </p>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2">
          {['all', 'pending', 'verified'].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                statusFilter === st
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              {st === 'all' ? 'كافة المعلمين' : st === 'pending' ? 'قيد المراجعة' : 'المعتمدون'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
          <span className="text-xs font-bold">جارٍ استدعاء طلبات التوثيق التخصصية...</span>
        </div>
      ) : teachers.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <Users className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد طلبات توثيق معلمين في هذا القسم</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teachers.map(teacher => {
            const isVerified = teacher.is_verified || teacher.verification_status === 'verified';
            return (
              <div
                key={teacher.id}
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3.5 shadow-xs hover:border-purple-500/40 transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Top info */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {teacher.full_name}
                        </span>
                        {isVerified && (
                          <span title="معلم معتمد رسمياً">
                            <ShieldCheck className="w-4 h-4 text-emerald-600 inline" />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold bg-purple-500/10 px-2 py-0.2 rounded-full border border-purple-500/20 inline-block mt-0.5">
                        تخصص: {teacher.specialization}
                      </span>
                    </div>

                    {isVerified ? (
                      <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[9px] font-black shrink-0">
                        {teacher.badge_tier === 'pioneer' ? 'معلم ريادي' : teacher.badge_tier === 'master' ? 'معلم أول خبير' : 'معلم معتمد 🇾🇪'}
                      </span>
                    ) : (
                      <span className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full text-[9px] font-bold shrink-0">
                        قيد التدقيق
                      </span>
                    )}
                  </div>

                  {/* School & Bio */}
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-bold text-slate-800 dark:text-slate-200">{teacher.school_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{teacher.governorate}</span>
                    </div>
                    {teacher.accreditation_number && (
                      <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                        كود الاعتماد: {teacher.accreditation_number}
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {teacher.bio}
                  </p>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                  {!isVerified ? (
                    <div className="flex items-center gap-1.5 w-full">
                      <Button
                        onClick={() => handleApprove(teacher.id, 'verified')}
                        disabled={actionLoadingId === teacher.id}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold py-1.5 flex items-center justify-center gap-1"
                      >
                        {actionLoadingId === teacher.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span>اعتماد رسمي 🇾🇪</span>
                        )}
                      </Button>
                      <Button
                        onClick={() => handleApprove(teacher.id, 'master')}
                        disabled={actionLoadingId === teacher.id}
                        className="bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold py-1.5 px-2.5"
                        title="ترقية إلى معلم أول خبير"
                      >
                        خبير
                      </Button>
                      <button
                        onClick={() => handleReject(teacher.id)}
                        disabled={actionLoadingId === teacher.id}
                        className="px-2 py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl text-xs font-bold transition-colors"
                      >
                        رفض
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between w-full text-[10px] text-slate-500">
                      <span>تاريخ الاعتماد: {teacher.verified_at ? new Date(teacher.verified_at).toLocaleDateString('ar-YE') : 'معتمد'}</span>
                      <a
                        href={`/t/${teacher.slug || teacher.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-purple-600 hover:underline flex items-center gap-1 font-bold"
                      >
                        <span>عرض البروفايل</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
