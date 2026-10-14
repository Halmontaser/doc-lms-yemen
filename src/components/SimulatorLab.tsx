import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SimulationViewer } from './ActivityRenderers';
import {
  FlaskConical, Search, Loader2, GraduationCap, Play,
  ChevronRight, Layers, Cpu, BookOpen, Sigma, Globe
} from 'lucide-react';
import { cn } from '../lib/utils';

interface Simulation {
  id: string;
  sim_key: string;
  source: string;
  title: string;
  description: string;
  subject: string;
  grade_low: number;
  grade_high: number;
  url: string;
  bucket_path: string;
  doc_url: string;
  learning_goals: string;
}

const GRADES = ['ابتدائي', 'متوسط', 'ثانوي', 'جامعي'];

const SUBJECTS: { id: string; label: string; icon: any; color: string; bg: string; border: string }[] = [
  { id: 'physics', label: 'فيزياء', icon: Cpu, color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' },
  { id: 'chemistry', label: 'كيمياء', icon: FlaskConical, color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' },
  { id: 'biology', label: 'أحياء', icon: BookOpen, color: 'text-green-400', bg: 'bg-green-500/15', border: 'border-green-500/30' },
  { id: 'math', label: 'رياضيات', icon: Sigma, color: 'text-indigo-400', bg: 'bg-indigo-500/15', border: 'border-indigo-500/30' },
  { id: 'earth-space', label: 'الأرض والفضاء', icon: Globe, color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30' },
];

function subjectStyle(subject: string) {
  const first = (subject || '').split(',')[0].trim();
  return SUBJECTS.find((s) => s.id === first) || SUBJECTS[0];
}

function gradeLabel(sim: Simulation): string {
  const lo = sim.grade_low, hi = sim.grade_high;
  if (lo === undefined || hi === undefined) return '';
  return lo === hi ? (GRADES[lo] || '') : `${GRADES[lo] || lo} – ${GRADES[hi] || hi}`;
}

export const SimulatorLab: React.FC = () => {
  const [sims, setSims] = useState<Simulation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [activeSim, setActiveSim] = useState<Simulation | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('simulations')
          .select('*')
          .eq('is_published', true)
          .order('title');
        if (error) throw error;
        if (mounted) setSims((data as Simulation[]) || []);
      } catch (err) {
        console.error('Error fetching simulations:', err);
        if (mounted) setSims([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sims.filter((s) => {
      const matchesSearch = !q || (s.title || '').toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q);
      const matchesCategory = category === 'all' || (s.subject || '').split(',').map((x) => x.trim()).includes(category);
      return matchesSearch && matchesCategory;
    });
  }, [sims, search, category]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4" dir="rtl">
        <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />
        <p className="text-slate-500 font-bold animate-pulse">جاري تحميل المعامل الافتراضية...</p>
      </div>
    );
  }

  if (activeSim) {
    return (
      <div className="space-y-4" dir="rtl">
        <button
          onClick={() => setActiveSim(null)}
          className="flex items-center gap-2 text-slate-300 hover:text-cyan-300 font-bold transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
          العودة للمعمل
        </button>
        <SimulationViewer simulations={[activeSim]} />
      </div>
    );
  }

  return (
    <div className="space-y-8 text-slate-100" dir="rtl">
      {/* Hero */}
      <section className="bg-gradient-to-br from-cyan-900 via-slate-900 to-slate-950 rounded-3xl p-8 md:p-12 relative overflow-hidden border border-white/10 shadow-2xl">
        <div className="absolute right-0 top-0 w-96 h-96 bg-cyan-500/15 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <FlaskConical className="w-7 h-7 text-cyan-400" />
              <span className="text-xs font-black uppercase tracking-widest text-cyan-300">Lab & Simulations Platform</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black leading-tight">معمل المحاكيات الرقمي</h1>
            <p className="text-slate-300 text-lg max-w-2xl leading-relaxed">اكتشف المفاهيم المعقدة من خلال تجارب تفاعلية. تعلم، جرّب، وأبدع في بيئة افتراضية آمنة.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 min-w-[160px] text-center">
              <div className="text-4xl font-black text-cyan-300 mb-1">{sims.length}</div>
              <div className="text-xs font-bold text-white/60">محاكاة متاحة</div>
            </div>
            <a
              href="/lesson-simulations-manager.html"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-center px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5"
            >
              <span>لوحة ربط ومراجعة المحاكيات</span> ↗
            </a>
          </div>
        </div>
      </section>

      {/* Search + filters */}
      <div className="flex flex-col md:flex-row gap-4 sticky top-16 z-20 bg-slate-950/80 backdrop-blur-lg py-3 -mx-4 px-4">
        <div className="relative flex-1">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="ابحث عن تجربة أو محاكاة..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pr-12 pl-4 py-3 rounded-2xl bg-slate-900 border border-white/10 text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500/40 outline-none transition-all font-bold"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setCategory('all')}
            className={cn(
              'flex items-center gap-2 px-4 py-3 rounded-2xl font-black whitespace-nowrap transition-all text-sm',
              category === 'all' ? 'bg-cyan-600 text-white shadow-lg' : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border border-white/10'
            )}
          >
            <Layers className="w-4 h-4" /> الكل
          </button>
          {SUBJECTS.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-3 rounded-2xl font-black whitespace-nowrap transition-all text-sm',
                category === cat.id ? 'bg-cyan-600 text-white shadow-lg' : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border border-white/10'
              )}
            >
              <cat.icon className="w-4 h-4" /> {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((sim) => {
            const st = subjectStyle(sim.subject);
            const gl = gradeLabel(sim);
            return (
              <button
                key={sim.id}
                onClick={() => setActiveSim(sim)}
                className="group text-right bg-slate-900/80 border border-white/10 rounded-2xl p-5 hover:border-cyan-500/40 hover:shadow-2xl hover:-translate-y-1 transition-all flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className={`p-2.5 rounded-xl ${st.bg} ${st.color}`}>
                    <st.icon className="w-5 h-5" />
                  </div>
                  <span className={`text-[10px] font-bold ${st.color} ${st.bg} ${st.border} border px-2 py-0.5 rounded-md`}>{st.label}</span>
                </div>
                <h3 className="text-base font-black text-white leading-tight group-hover:text-cyan-300 transition-colors">{sim.title}</h3>
                {gl && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 w-fit">
                    <GraduationCap size={11} /> {gl}
                  </span>
                )}
                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{sim.description || 'استكشف المبادئ الأساسية للموضوع من خلال هذه المحاكاة التفاعلية.'}</p>
                <span className="mt-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 group-hover:bg-cyan-600 text-slate-200 group-hover:text-white rounded-xl font-black text-xs transition-colors">
                  <Play className="w-4 h-4" /> بدء التجربة
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="py-24 text-center space-y-4">
          <FlaskConical className="w-16 h-16 text-slate-700 mx-auto" />
          <h3 className="text-xl font-black text-slate-300">لا توجد محاكيات مطابقة</h3>
          <p className="text-slate-500 font-medium">حاول البحث بكلمات أخرى أو تغيير القسم.</p>
        </div>
      )}
    </div>
  );
};
