import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  CheckCircle2, 
  RotateCw, 
  ShieldCheck, 
  Cpu, 
  Server, 
  Globe, 
  Database,
  Loader2 
} from 'lucide-react';
import { NineComponentsHealthItem } from '../../../types/moeSupervision';
import { moeSupervisionService } from '../../../services/moeSupervisionService';

export const MoeNineComponentsTab: React.FC = () => {
  const [components, setComponents] = useState<NineComponentsHealthItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadComponents();
  }, []);

  const loadComponents = async () => {
    setLoading(true);
    try {
      const data = await moeSupervisionService.getNineComponents();
      setComponents(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadComponents();
  };

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold px-2 py-0.5 rounded-full border border-purple-500/20">
              التدقيق المعماري والبرمجي المتخصص — تكنولوجيا المعلومات 🇾🇪
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-purple-600" />
            <span>سلامة المكونات التسعة المعتمدة للمنظومة (Core 9 Architecture)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            فحص الجاهزية التشغيلية للمكونات التسعة الواردة في المذكرة الوزارية الرسمية (صفحة 2)
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-purple-600 hover:text-white text-slate-700 dark:text-slate-300 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
        >
          <RotateCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>إعادة فحص سلامة المنظومة</span>
        </button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
          <span className="text-xs font-bold">جارٍ فحص سلامة المكونات التسعة ومطابقتها للمعايير...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {components.map((comp, idx) => (
            <div
              key={comp.id}
              className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs hover:border-purple-500/40 transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-xs font-black shrink-0 border border-purple-500/20">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-xs font-black text-slate-900 dark:text-white">
                      {comp.name}
                    </h3>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      {comp.name_en}
                    </span>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20 shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  مستقر {comp.uptime_percent}%
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {comp.description}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  مجاز بقرار المراجعة الفنية
                </span>
                <span>الحالة: تشغيل نشط</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
