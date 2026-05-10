import React, { useState } from 'react';
import { 
  Sparkles, Loader2, CheckCircle, AlertCircle, 
  HelpCircle, Monitor, Zap, PieChart, Video, Headphones, BookOpen, X, Youtube
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { geminiService } from '../services/geminiService';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface AILessonGeneratorProps {
  targetId: string;
  targetType: 'lesson' | 'unit';
  onSuccess: () => void;
  onClose: () => void;
}

type ContentType = 'quiz' | 'slides' | 'game' | 'infographic' | 'video' | 'podcast' | 'story' | 'youtube';

const CONTENT_TYPES: { id: ContentType; label: string; icon: any; color: string; bg: string }[] = [
  { id: 'quiz', label: 'اختبار', icon: HelpCircle, color: 'text-amber-600', bg: 'bg-amber-100' },
  { id: 'slides', label: 'شرائح عرض', icon: Monitor, color: 'text-blue-600', bg: 'bg-blue-100' },
  { id: 'game', label: 'لعبة تفاعلية', icon: Zap, color: 'text-emerald-600', bg: 'bg-emerald-100' },
  { id: 'infographic', label: 'انفوجرافيك', icon: PieChart, color: 'text-purple-600', bg: 'bg-purple-100' },
  { id: 'video', label: 'فيديو تعليمي', icon: Video, color: 'text-rose-600', bg: 'bg-rose-100' },
  { id: 'podcast', label: 'بودكاست', icon: Headphones, color: 'text-indigo-600', bg: 'bg-indigo-100' },
  { id: 'story', label: 'قصة', icon: BookOpen, color: 'text-orange-600', bg: 'bg-orange-100' },
  { id: 'youtube', label: 'بحث يوتيوب', icon: Youtube, color: 'text-red-600', bg: 'bg-red-100' },
];

export const AILessonGenerator: React.FC<AILessonGeneratorProps> = ({ targetId, targetType, onSuccess, onClose }) => {
  const { activeTenant } = useAuth();
  const [topic, setTopic] = useState('');
  const [context, setContext] = useState('');
  const [selectedType, setSelectedType] = useState<ContentType | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [youtubeResults, setYoutubeResults] = useState<any[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);

  const handleGenerate = async () => {
    if (!topic || !selectedType || !activeTenant) return;

    if (selectedType === 'youtube') {
      setIsGenerating(true);
      setError(null);
      setStatus('جاري البحث في يوتيوب...');
      
      setTimeout(() => {
        setYoutubeResults([
          {
            id: 'mock1',
            title: `${topic} - شرح تفصيلي شامل`,
            channel: 'قناة تعليمية مميزة',
            thumbnail: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=300&q=80',
            duration: '12:30',
            url: 'https://youtube.com/watch?v=mock1'
          },
          {
            id: 'mock2',
            title: `مقدمة مبسطة في ${topic}`,
            channel: 'أكاديمية المعرفة',
            thumbnail: 'https://images.unsplash.com/photo-1626379953822-baec19c3accd?auto=format&fit=crop&w=300&q=80',
            duration: '08:45',
            url: 'https://youtube.com/watch?v=mock2'
          },
          {
            id: 'mock3',
            title: `${topic} في 5 دقائق`,
            channel: 'المختصر المفيد',
            thumbnail: 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=300&q=80',
            duration: '05:15',
            url: 'https://youtube.com/watch?v=mock3'
          }
        ]);
        setIsGenerating(false);
      }, 1500);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setStatus('يتم الآن توليد المحتوى باستخدام الذكاء الاصطناعي...');

    try {
      // 1. Generate content via Gemini
      const generatedData = await geminiService.generateLessonContent(selectedType, topic, context);
      
      setStatus('جاري حفظ المحتوى...');

      // 2. Map chosen type to our DB activity_types
      let dbType = 'html';
      if (selectedType === 'quiz') dbType = 'quiz';
      if (selectedType === 'game') dbType = 'internal_simulator';
      if (selectedType === 'video') dbType = 'video';
      
      // Fetch activity types for mapping
      const { data: types } = await supabase.from('activity_types').select('*');
      const typeMap = (types || []).reduce((acc: any, t) => ({ ...acc, [t.name]: t.id }), {});

      const typeId = typeMap[dbType];
      if (!typeId) {
        throw new Error(`نوع النشاط غير موجود في قاعدة البيانات: ${dbType}`);
      }

      // Format data based on type
      let activityData: any = {};
      if (selectedType === 'quiz') {
        activityData = { questions: generatedData.questions };
      } else if (selectedType === 'game') {
        activityData = { js_code: generatedData.js_code };
      } else if (selectedType === 'video') {
        activityData = { video_url: generatedData.video_url, html: generatedData.html };
      } else {
        activityData = { html: generatedData.html };
      }

      // 3. Save to DB
      const { error: insertError } = await supabase.from('activities').insert({
        parent_id: targetId,
        parent_type: targetType === 'unit' ? 'module' : 'lesson',
        type_id: typeId,
        title: generatedData.title || `${topic} (${CONTENT_TYPES.find(t => t.id === selectedType)?.label})`,
        data: activityData,
        order_index: 999 // Put at end, can be reordered later
      });

      if (insertError) throw insertError;

      setStatus('تم الإنشاء بنجاح!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);

    } catch (err: any) {
      console.error('Generation failed:', err);
      setError(err.message);
      setIsGenerating(false);
    }
  };

  const handleSaveVideo = async () => {
    if (!selectedVideo || !activeTenant) return;
    setIsGenerating(true);
    setStatus('جاري حفظ الفيديو...');
    
    try {
      const { data: types } = await supabase.from('activity_types').select('*');
      const typeId = (types || []).find(t => t.name === 'video')?.id;
      
      if (!typeId) throw new Error('نوع النشاط غير موجود');

      const { error: insertError } = await supabase.from('activities').insert({
        parent_id: targetId,
        parent_type: targetType === 'unit' ? 'module' : 'lesson',
        type_id: typeId,
        title: selectedVideo.title,
        data: { video_url: selectedVideo.url },
        order_index: 999
      });

      if (insertError) throw insertError;
      
      setStatus('تم إضافة الفيديو بنجاح!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err.message);
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" dir="rtl">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={!isGenerating ? onClose : undefined} />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-3xl bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">الذكاء الاصطناعي</h2>
              <p className="text-xs font-bold text-slate-500">توليد محتوى تفاعلي جديد</p>
            </div>
          </div>
          {!isGenerating && (
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-all">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar">
          {!isGenerating ? (
            youtubeResults.length > 0 ? (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-4 text-slate-700">
                  <Youtube className="w-6 h-6 text-red-600" />
                  <h3 className="text-lg font-bold">اختر الفيديو المناسب:</h3>
                </div>
                <div className="grid gap-4">
                  {youtubeResults.map(video => (
                    <div 
                      key={video.id}
                      onClick={() => setSelectedVideo(video)}
                      className={cn(
                        "flex gap-4 p-3 rounded-2xl border-2 transition-all cursor-pointer bg-white flex-row-reverse",
                        selectedVideo?.id === video.id ? "border-red-500 shadow-md ring-4 ring-red-50" : "border-slate-100 hover:border-red-200"
                      )}
                    >
                      <div className="w-32 h-20 bg-slate-200 rounded-xl overflow-hidden shrink-0 relative border border-slate-100">
                        <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" />
                        <div className="absolute bottom-1 right-1 bg-black/80 text-white text-[10px] font-bold px-1.5 rounded">
                          {video.duration}
                        </div>
                      </div>
                      <div className="flex-1 text-right flex flex-col justify-center">
                        <h4 className="font-bold text-slate-900 line-clamp-2 leading-tight">{video.title}</h4>
                        <p className="text-xs text-slate-500 mt-1.5 font-medium">{video.channel}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 justify-end pt-4">
                  <button onClick={() => { setYoutubeResults([]); setSelectedVideo(null); }} className="px-6 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold transition-all">رجوع للبحث</button>
                  <button 
                    onClick={handleSaveVideo}
                    disabled={!selectedVideo}
                    className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 flex items-center gap-2 transition-all shadow-lg shadow-red-200 flex-row-reverse"
                  >
                    <Youtube className="w-4 h-4" /> 
                    <span>إضافة الفيديو المحدد</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Type Selection */}
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700">اختر نوع المحتوى</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
                  {CONTENT_TYPES.map(type => (
                    <button
                      key={type.id}
                      onClick={() => setSelectedType(type.id)}
                      className={cn(
                        "group relative p-4 sm:p-5 rounded-3xl border-2 transition-all flex flex-col items-center justify-center gap-3 text-center overflow-hidden",
                        selectedType === type.id 
                          ? "border-[var(--brand-ocean)] bg-sky-50/50 shadow-lg shadow-sky-100/50" 
                          : "border-slate-100 hover:border-sky-200 hover:bg-slate-50/80"
                      )}
                    >
                      {selectedType === type.id && (
                        <motion.div 
                          layoutId="active-bg"
                          className="absolute inset-0 bg-gradient-to-br from-sky-500/5 to-transparent pointer-events-none"
                        />
                      )}
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-active:scale-95", 
                        type.bg, type.color,
                        selectedType === type.id ? "shadow-inner" : "shadow-sm"
                      )}>
                        <type.icon className="w-6 h-6" />
                      </div>
                      <span className={cn(
                        "text-sm font-black transition-colors",
                        selectedType === type.id ? "text-[var(--brand-ocean-deeper)]" : "text-slate-600"
                      )}>
                        {type.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Fields */}
              <AnimatePresence>
                {selectedType && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-4"
                  >
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">موضوع الدرس</label>
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="مثال: دورة حياة النبات، الثورة الصناعية، مقدمة في البرمجة..."
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">تعليمات إضافية (اختياري)</label>
                      <textarea
                        value={context}
                        onChange={(e) => setContext(e.target.value)}
                        placeholder="أضف أي تفاصيل أو سياق إضافي ترغب أن يركز عليه الذكاء الاصطناعي..."
                        rows={3}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all font-medium resize-none"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )) : (
            <div className="py-12 flex flex-col items-center justify-center space-y-6">
              <div className="relative">
                <div className="absolute inset-0 border-4 border-indigo-100 rounded-full" />
                <Loader2 className="w-16 h-16 animate-spin text-indigo-600" />
                <Sparkles className="w-6 h-6 text-amber-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>
              
              <div className="text-center space-y-2">
                <h3 className="text-xl font-bold text-slate-900">الذكاء الاصطناعي يعمل...</h3>
                <p className="text-slate-500 font-medium">{status}</p>
              </div>
              
              {error && (
                <div className="bg-red-50 p-4 rounded-xl border border-red-100 flex items-start gap-3 mt-4 w-full">
                  <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-red-700">فشل التوليد</p>
                    <p className="text-sm text-red-600">{error}</p>
                    <button 
                      onClick={() => setIsGenerating(false)}
                      className="mt-2 text-xs font-bold text-red-700 hover:underline"
                    >
                      حاول مرة أخرى
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {!isGenerating && (
          <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 sticky bottom-0">
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-bold text-slate-600 hover:bg-slate-200 transition-all"
            >
              إلغاء
            </button>
            <button
              onClick={handleGenerate}
              disabled={!topic || !selectedType}
              className={cn(
                "px-8 py-3 text-white rounded-xl font-bold shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2",
                selectedType === 'youtube' ? "bg-red-600 hover:bg-red-700 shadow-red-100" : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-100"
              )}
            >
              {selectedType === 'youtube' ? <Youtube className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {selectedType === 'youtube' ? 'بحث في يوتيوب' : 'توليد المحتوى'}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
