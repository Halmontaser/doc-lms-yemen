import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Zap, 
  Search, 
  Layers, 
  Play, 
  ExternalLink, 
  ChevronLeft,
  Loader2,
  Filter,
  Maximize2,
  Minimize2,
  Sparkles
} from 'lucide-react';
import { cn } from '../lib/utils';
import { resolveUrl } from '../lib/r2';
import { motion, AnimatePresence } from 'motion/react';

interface Simulator {
  id: string;
  title: string;
  data: {
    file?: string;
    url?: string;
    icon?: string;
    category?: string;
    description?: string;
  };
  lesson?: {
    title: string;
    module?: {
      title: string;
      course?: {
        title: string;
      }
    }
  }
}

export const SimulatorLab: React.FC = () => {
  const [simulators, setSimulators] = useState<Simulator[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [activeSim, setActiveSim] = useState<Simulator | null>(null);
  const [isStudyMode, setIsStudyMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const simContainerRef = React.useRef<HTMLDivElement>(null);

  const toggleStudyMode = () => {
    setIsStudyMode(!isStudyMode);
  };

  const handleNativeFullscreen = () => {
    if (simContainerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        simContainerRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsBrowserFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    fetchSimulators();
  }, []);

  const fetchSimulators = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          id,
          title,
          data,
          lesson:lessons(
            title,
            module:modules(
              title,
              course:courses(title)
            )
          )
        `)
        .in('activity_type', ['internal_simulator', 'external_simulator']);

      if (error) throw error;
      setSimulators(data as any || []);
    } catch (err) {
      console.error('Error fetching simulators:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredSims = simulators.filter(sim => {
    const matchesSearch = sim.title.toLowerCase().includes(search.toLowerCase()) || 
                          (sim.data.description?.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = category === 'all' || sim.data.category === category;
    return matchesSearch && matchesCategory;
  });

  const categories = [
    { id: 'all', label: 'الكل', icon: Layers },
    { id: 'physics', label: 'الفيزياء', icon: Zap },
    { id: 'chemistry', label: 'الكيمياء', icon: Play },
    { id: 'math', label: 'الرياضيات', icon: Layers },
    { id: 'biology', label: 'الأحياء', icon: Play },
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
        <p className="text-slate-500 font-bold animate-pulse text-lg">جاري تحميل المعامل الافتراضية...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8" dir="rtl">
      {activeSim ? (
        <div className="space-y-6">
          <button 
            onClick={() => setActiveSim(null)}
            className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 font-bold transition-colors group"
          >
            <ChevronLeft className="w-6 h-6 rotate-180 group-hover:-translate-x-1 transition-transform" />
            العودة للمعمل
          </button>

          <div 
            ref={simContainerRef}
            className={cn(
              "bg-white transition-all duration-500 flex flex-col",
              isStudyMode 
                ? "fixed inset-0 z-[9999] rounded-none border-none" 
                : "rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden h-[85vh]"
            )}
          >
            <div className={cn(
              "p-6 flex justify-between items-center shrink-0 transition-colors duration-500",
              isStudyMode ? "bg-slate-900 text-white" : "bg-slate-900 text-white"
            )}>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-400">
                  <Zap className="w-7 h-7" />
                </div>
                <div>
                  <h2 className={cn("text-xl font-black", isStudyMode ? "text-white" : "text-white")}>{activeSim.title}</h2>
                  <p className="text-indigo-300 text-xs font-bold uppercase tracking-wider">
                    {activeSim.lesson?.module?.course?.title} / {activeSim.lesson?.title}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleNativeFullscreen}
                  className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all border border-white/20 text-white"
                  title="Full Screen"
                >
                  <Maximize2 className="w-5 h-5" />
                </button>
                <button
                  onClick={toggleStudyMode}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 rounded-xl transition-all border font-bold text-xs uppercase tracking-wider",
                    isStudyMode 
                      ? "bg-red-500/20 border-red-500/30 text-red-400" 
                      : "bg-indigo-600 text-white border-indigo-500"
                  )}
                >
                  {isStudyMode ? (
                    <>
                      <span>إغلاق وضع الدراسة</span>
                      <Minimize2 className="w-5 h-5" />
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      <span>وضع الدراسة</span>
                    </>
                  )}
                </button>
                <a 
                  href={resolveUrl(activeSim.data.url || `/phet/${activeSim.data.file}`)} 
                  target="_blank" 
                  rel="noreferrer"
                  className="hidden md:flex bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-xl font-bold transition-all items-center gap-2 border border-white/20 shadow-lg shadow-black/20"
                >
                  <ExternalLink className="w-5 h-5" />
                  مصدر خارجي
                </a>
              </div>
            </div>
            <iframe
              src={resolveUrl(activeSim.data.url || `/phet/${activeSim.data.file}`)}
              className="w-full h-full border-0 grow"
              title={activeSim.title}
              allowFullScreen
            />
          </div>
        </div>
      ) : (
        <>
          <section className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 rounded-[2.5rem] p-8 md:p-14 text-white relative overflow-hidden shadow-2xl">
            <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8 text-right">
              <div className="space-y-4">
                <div className="flex items-center gap-3 justify-end">
                  <Zap className="w-8 h-8 text-indigo-400" />
                  <span className="text-xs font-black uppercase tracking-widest text-indigo-300">Lab & Simulations Platform</span>
                </div>
                <h1 className="text-4xl md:text-6xl font-black leading-tight">معمل المحاكيات الرقمي</h1>
                <p className="text-indigo-200 text-lg max-w-2xl leading-relaxed">اكتشف المفاهيم المعقدة من خلال تجارب عملية تفاعلية. تعلم، جرب، وأبدع في بيئة افتراضية آمنة.</p>
              </div>
              
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 min-w-[200px] text-center">
                <div className="text-4xl font-black text-indigo-300 mb-1">{simulators.length}</div>
                <div className="text-xs font-bold uppercase tracking-widest text-white/60">محاكاة متاحة</div>
              </div>
            </div>
          </section>

          <div className="flex flex-col md:flex-row gap-6 sticky top-0 z-20 bg-slate-50/80 backdrop-blur-lg py-4 -mx-4 px-4">
            <div className="relative flex-1">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder="ابحث عن تجربة أو محاكاة..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-12 pl-4 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-bold shadow-sm"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={cn(
                    "flex items-center gap-2 px-6 py-4 rounded-2xl font-black whitespace-nowrap transition-all text-sm",
                    category === cat.id 
                      ? "bg-slate-900 text-white shadow-xl scale-105" 
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                  )}
                >
                  <cat.icon className="w-5 h-5" />
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredSims.length > 0 ? (
                filteredSims.map((sim, idx) => (
                  <motion.div
                    key={sim.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => setActiveSim(sim)}
                    className="group bg-white rounded-[2rem] p-6 border border-slate-200 shadow-sm hover:shadow-2xl transition-all cursor-pointer flex flex-col items-center text-center relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                       <div className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg">
                          <Play className="w-5 h-5 fill-current" />
                       </div>
                    </div>

                    <div className={cn(
                      "w-20 h-20 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-inner text-3xl",
                      sim.data.category === 'physics' ? 'bg-indigo-50 text-indigo-600' :
                      sim.data.category === 'chemistry' ? 'bg-emerald-50 text-emerald-600' :
                      sim.data.category === 'math' ? 'bg-amber-50 text-amber-600' :
                      'bg-slate-50 text-slate-600'
                    )}>
                      {sim.data.icon || (sim.data.category === 'physics' ? '⚡' : '🔬')}
                    </div>
                    
                    <div className="space-y-2 mb-6">
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 group-hover:text-indigo-500 transition-colors">
                        {sim.data.category} Lab
                      </div>
                      <h3 className="text-xl font-black text-slate-900 leading-tight group-hover:text-indigo-600 transition-colors">
                        {sim.title}
                      </h3>
                      {sim.lesson && (
                        <p className="text-[11px] text-slate-500 font-bold bg-slate-100 px-3 py-1 rounded-full">
                          {sim.lesson.title}
                        </p>
                      )}
                    </div>

                    <p className="text-slate-500 text-sm mb-8 font-medium line-clamp-2">
                       {sim.data.description || 'استكشف المبادئ الأساسية للموضوع من خلال هذه المحاكاة التفاعلية الممتعة.'}
                    </p>

                    <button className="mt-auto px-8 py-4 bg-slate-900 group-hover:bg-indigo-600 text-white rounded-2xl font-black transition-all shadow-lg w-full flex items-center justify-center gap-3">
                      <Play className="w-5 h-5" />
                      بدء التجربة
                    </button>
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full py-32 text-center space-y-4">
                  <Filter className="w-20 h-20 text-slate-200 mx-auto" />
                  <h3 className="text-2xl font-black text-slate-900">لا توجد محاكيات مطابقة</h3>
                  <p className="text-slate-500 font-medium">حاول البحث باستخدام كلمات أخرى أو تغيير القسم المختارة.</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  );
};
