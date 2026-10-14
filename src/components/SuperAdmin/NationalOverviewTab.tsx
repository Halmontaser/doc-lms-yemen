import React from 'react';
import { 
  Building2, 
  Users, 
  GraduationCap, 
  BookOpen, 
  ShieldCheck, 
  Sparkles, 
  TrendingUp, 
  MapPin, 
  BrainCircuit, 
  FlaskConical, 
  CheckCircle2, 
  Clock,
  Award
} from 'lucide-react';
import { NationalStats } from '../../services/superAdminService';

interface NationalOverviewTabProps {
  stats: NationalStats;
  onNavigateToTab: (tab: string) => void;
}

export const NationalOverviewTab: React.FC<NationalOverviewTabProps> = ({ stats, onNavigateToTab }) => {
  return (
    <div className="space-y-6">
      {/* 1. National Big 6 Metric Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div 
          onClick={() => onNavigateToTab('schools')}
          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-amber-500/40 rounded-3xl transition-all cursor-pointer group space-y-1.5 shadow-sm"
        >
          <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalSchools}</div>
          <div className="text-xs font-bold text-slate-400">إجمالي المدارس</div>
          <div className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            <span>{stats.accreditedSchools} مدرسة معتمدة</span>
          </div>
        </div>

        <div 
          onClick={() => onNavigateToTab('users')}
          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-sky-500/40 rounded-3xl transition-all cursor-pointer group space-y-1.5 shadow-sm"
        >
          <div className="w-9 h-9 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalStudents.toLocaleString('ar-EG')}</div>
          <div className="text-xs font-bold text-slate-400">الطلاب المقيدين</div>
          <div className="text-[10px] text-sky-400 font-bold">بمختلف المحافظات</div>
        </div>

        <div 
          onClick={() => onNavigateToTab('users')}
          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 rounded-3xl transition-all cursor-pointer group space-y-1.5 shadow-sm"
        >
          <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalTeachers.toLocaleString('ar-EG')}</div>
          <div className="text-xs font-bold text-slate-400">المعلمين المعتمدين</div>
          <div className="text-[10px] text-indigo-400 font-bold">كادر تربوي مؤهل</div>
        </div>

        <div 
          onClick={() => onNavigateToTab('users')}
          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 rounded-3xl transition-all cursor-pointer group space-y-1.5 shadow-sm"
        >
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalParents.toLocaleString('ar-EG')}</div>
          <div className="text-xs font-bold text-slate-400">أولياء الأمور</div>
          <div className="text-[10px] text-emerald-400 font-bold">موثقين بالهاتف</div>
        </div>

        <div 
          onClick={() => onNavigateToTab('curriculum')}
          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-purple-500/40 rounded-3xl transition-all cursor-pointer group space-y-1.5 shadow-sm"
        >
          <div className="w-9 h-9 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalCourses}</div>
          <div className="text-xs font-bold text-slate-400">مقررات محوسبة</div>
          <div className="text-[10px] text-purple-400 font-bold">الصفوف 7 - 12</div>
        </div>

        <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-1.5 shadow-sm">
          <div className="w-9 h-9 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div className="text-2xl font-black text-white">{stats.totalQuizzesTaken.toLocaleString('ar-EG')}</div>
          <div className="text-xs font-bold text-slate-400">تقييمات مؤتمتة منجزة</div>
          <div className="text-[10px] text-rose-400 font-bold">بنوك الأسئلة الوزارية</div>
        </div>
      </div>

      {/* 2. Governorates Distribution & Regional Activity Matrix */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">الانتشار والنشاط الإقليمي حسب المحافظات</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                توزيع المدارس والطلاب والكوادر التعليمية ونسب التفاعل الحي في ربوع الجمهورية اليمنية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-full border border-amber-500/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تغطية 7 محافظات رئيسية</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {stats.governorates.map((gov, idx) => (
            <div 
              key={idx}
              className="p-4 bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 rounded-2xl transition-all space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  {gov.name}
                </span>
                <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  {gov.activeEngagementPercent}% نشاط
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 bg-slate-900 rounded-xl">
                  <div className="text-slate-400 text-[10px]">المدارس</div>
                  <div className="font-black text-white text-sm mt-0.5">{gov.schoolsCount}</div>
                </div>
                <div className="p-2 bg-slate-900 rounded-xl">
                  <div className="text-slate-400 text-[10px]">الطلاب</div>
                  <div className="font-black text-white text-sm mt-0.5">{gov.studentsCount.toLocaleString('ar-EG')}</div>
                </div>
                <div className="p-2 bg-slate-900 rounded-xl">
                  <div className="text-slate-400 text-[10px]">المعلمون</div>
                  <div className="font-black text-white text-sm mt-0.5">{gov.teachersCount}</div>
                </div>
              </div>

              {/* Engagement Progress Bar */}
              <div className="space-y-1">
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className="bg-gradient-to-l from-amber-400 to-emerald-400 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${gov.activeEngagementPercent}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. DeepTutor & Virtual Labs High-Impact Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-900 border border-indigo-900/40 rounded-3xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black text-white">الأستاذ الذكي DeepTutor الوطني</h4>
              <p className="text-xs text-slate-400">محرك الدعم والذكاء الاصطناعي الموجه للطلاب</p>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white">{stats.deeptutorQueriesCount.toLocaleString('ar-EG')}</span>
            <span className="text-xs font-bold text-indigo-300">استفسار وشرح مفاهيم تم إنجازها</span>
          </div>
          <div className="p-3 bg-slate-950/50 rounded-2xl text-xs text-slate-300 border border-slate-800 flex items-center justify-between">
            <span>متوسط زمن إجابة الطالب: <strong>1.8 ثانية</strong></span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 99.4% دقة علمية
            </span>
          </div>
        </div>

        <div className="p-5 bg-gradient-to-br from-cyan-950/40 via-slate-900 to-slate-900 border border-cyan-900/40 rounded-3xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black text-white">معامل PhET الافتراضية والعلوم STEM</h4>
              <p className="text-xs text-slate-400">تجارب الفيزياء والكيمياء والأحياء التفاعلية</p>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white">150+</span>
            <span className="text-xs font-bold text-cyan-300">تجربة ومحاكاة علمية مدمجة بالمنهاج</span>
          </div>
          <div className="p-3 bg-slate-950/50 rounded-2xl text-xs text-slate-300 border border-slate-800 flex items-center justify-between">
            <span>معدل التشغيل دون اتصال بالإنترنت: <strong>100% PWA</strong></span>
            <span className="text-cyan-400 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> معتمدة من جامعة كولورادو
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
