import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  FlaskConical, 
  HelpCircle, 
  Users, 
  CheckCircle2, 
  AlertTriangle, 
  Search,
  Filter,
  Loader2,
  ExternalLink
} from 'lucide-react';
import { PilotSchoolItem } from '../../../types/moeSupervision';
import { moeSupervisionService } from '../../../services/moeSupervisionService';

export const MoePilotSchoolsTab: React.FC = () => {
  const [schools, setSchools] = useState<PilotSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [governorateFilter, setGovernorateFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadSchools();
  }, [governorateFilter]);

  const loadSchools = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getPilotSchools(governorateFilter);
      setSchools(data);
    } finally {
      setLoading(false);
    }
  };

  const filtered = schools.filter(s => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return s.name.toLowerCase().includes(q) || 
           s.governorate.toLowerCase().includes(q) || 
           (s.city && s.city.toLowerCase().includes(q)) ||
           s.manager_name.toLowerCase().includes(q) ||
           s.license_number.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
              قرار وزاري تجريبي مجاز: MOE-ITD-LMS-YE-2026/089
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <span>رصد عينة المدارس التجريبية الـ 100 (100 Sandbox Pilot Schools)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            متابعة إنجاز المناهج، تفعيل المعامل الافتراضية PhET، وبنوك الأسئلة OMR في العينة المعتمدة للترخيص التجريبي
          </p>
        </div>

        <div className="text-left bg-slate-50 dark:bg-slate-800/80 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-[10px] text-slate-400 block font-bold">العينة المصرحة:</span>
          <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">100 مدرسة مرخصة</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="بحث باسم المدرسة، المدير، المدينة، أو رقم الترخيص..."
            className="w-full text-xs pr-9 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label className="text-slate-500 text-[11px] font-bold">المحافظة:</label>
          <select
            value={governorateFilter}
            onChange={e => setGovernorateFilter(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold"
          >
            <option value="all">كافة المحافظات</option>
            <option value="صنعاء">أمانة العاصمة / صنعاء</option>
            <option value="عدن">عدن</option>
            <option value="تعز">تعز</option>
            <option value="إب">إب</option>
            <option value="حضرموت">حضرموت</option>
            <option value="الحديدة">الحديدة</option>
          </select>
        </div>
      </div>

      {/* Schools Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
          <span className="text-xs font-bold">جارٍ استدعاء مؤشرات عينة الـ 100 مدرسة...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <Building2 className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لا توجد مدارس مطابقة للبحث</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(school => (
            <div
              key={school.id}
              className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs hover:border-emerald-500/40 transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.2 rounded-full border border-emerald-500/20">
                    {school.type === 'public' ? 'مدرسة حكومية' : 'مدرسة أهلية حديثة'}
                  </span>
                  <h3 className="text-xs font-black text-slate-900 dark:text-white mt-1">
                    {school.name}
                  </h3>
                </div>

                {school.status === 'active' ? (
                  <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20 shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    نشطة ومنضبطة
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20 shrink-0">
                    <AlertTriangle className="w-3 h-3" />
                    تتطلب متابعة
                  </span>
                )}
              </div>

              {/* Location & Director */}
              <div className="text-[11px] text-slate-500 space-y-1">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{school.governorate} {school.city ? `• ${school.city}` : ''}</span>
                </div>
                <div>المدير: <strong className="text-slate-700 dark:text-slate-300">{school.manager_name}</strong></div>
              </div>

              {/* Pacing Bar */}
              <div className="space-y-1 pt-1">
                <div className="flex justify-between items-center text-[10px]">
                  <span className="font-bold text-slate-600 dark:text-slate-400">إنجاز الخطة المنهجية:</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">{school.curriculum_pacing_percent}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${school.curriculum_pacing_percent}%` }}
                  />
                </div>
              </div>

              {/* Badges / Tech Usage */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-md font-bold flex items-center gap-1 ${school.phet_labs_active ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                    <FlaskConical className="w-3 h-3" />
                    معامل PhET
                  </span>
                  <span className={`px-2 py-0.5 rounded-md font-bold flex items-center gap-1 ${school.omr_quizzes_active ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                    <HelpCircle className="w-3 h-3" />
                    أتمتة OMR
                  </span>
                </div>

                <span className="font-bold text-slate-600 dark:text-slate-400">
                  {school.students_count} طالب
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
