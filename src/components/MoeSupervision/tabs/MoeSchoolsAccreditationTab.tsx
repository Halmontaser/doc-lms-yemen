import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Filter, 
  Loader2,
  Phone,
  Mail,
  Users,
  FileText
} from 'lucide-react';
import { NationalSchoolItem } from '../../../services/superAdminService';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { Button } from '../../ui';

export interface MoeSchoolsAccreditationTabProps {
  onOpenPrintReport?: () => void;
}

export const MoeSchoolsAccreditationTab: React.FC<MoeSchoolsAccreditationTabProps> = ({
  onOpenPrintReport
}) => {
  const [schools, setSchools] = useState<NationalSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [governorateFilter, setGovernorateFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    loadSchools();
  }, [governorateFilter, statusFilter]);

  const loadSchools = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getSchoolsOversight(governorateFilter, statusFilter);
      setSchools(data);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (schoolId: string, newStatus: 'certified' | 'suspended') => {
    setActionLoadingId(schoolId);
    try {
      await moeSupervisionService.certifySchool(schoolId, newStatus);
      await loadSchools();
    } finally {
      setActionLoadingId(null);
    }
  };

  const filtered = schools.filter(s => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return s.name.toLowerCase().includes(q) ||
           s.governorate.toLowerCase().includes(q) ||
           (s.city && s.city.toLowerCase().includes(q)) ||
           s.manager_name.toLowerCase().includes(q) ||
           (s.license_number && s.license_number.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>حوكمة وتراخيص واعتماد المدارس على المستوى الوطني 🇾🇪</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تدقيق التراخيص الوزارية، أعداد الكادر التدريسي، واعتماد ترخيص المدارس الحكومية والأهلية
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['all', 'certified', 'pending'].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                statusFilter === st
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-white dark:bg-slate-850 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              {st === 'all' ? 'كافة المدارس' : st === 'certified' ? 'المعتمدة' : 'قيد التدقيق'}
            </button>
          ))}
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
            className="w-full text-xs pr-9 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-purple-500"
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
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
          <span className="text-xs font-bold">جارٍ استدعاء سجل المدارس والتراخيص...</span>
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
              className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs hover:border-purple-500/40 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {school.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{school.governorate} {school.city ? `• ${school.city}` : ''}</span>
                    </div>
                  </div>

                  {school.accreditation_status === 'certified' ? (
                    <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      مرخصة ومعتمدة
                    </span>
                  ) : (
                    <span className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full text-[9px] font-bold shrink-0">
                      قيد التدقيق
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div>المدير: <strong className="text-slate-800 dark:text-slate-200">{school.manager_name}</strong></div>
                  {school.license_number && (
                    <div className="font-mono text-[10px] text-purple-700 dark:text-purple-300">
                      الترخيص الوزاري: {school.license_number}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <span>{school.total_students} طالباً</span>
                    <span>{school.total_teachers} معلماً</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                {school.accreditation_status !== 'certified' ? (
                  <Button
                    onClick={() => handleVerify(school.id, 'certified')}
                    disabled={actionLoadingId === school.id}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold py-1.5"
                  >
                    اعتماد ترخيص المدرسة 🇾🇪
                  </Button>
                ) : (
                  <button
                    onClick={() => handleVerify(school.id, 'suspended')}
                    disabled={actionLoadingId === school.id}
                    className="flex-1 py-1.5 text-slate-500 hover:text-rose-600 border border-slate-200 dark:border-slate-700 hover:border-rose-400 rounded-xl text-[11px] font-bold transition-colors"
                  >
                    تعليق الاعتماد مؤقتاً
                  </button>
                )}

                {onOpenPrintReport && (
                  <button
                    onClick={onOpenPrintReport}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-850 hover:bg-emerald-500/10 hover:border-emerald-500/30 text-slate-600 dark:text-slate-300 transition-colors shrink-0"
                    title="طباعة استمارة التفتيش والرقابة الوزارية A4"
                  >
                    <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
