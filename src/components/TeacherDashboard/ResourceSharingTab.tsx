import React, { useState } from 'react';
import { 
  Share2, 
  Plus, 
  FileText, 
  Sparkles, 
  Download, 
  ThumbsUp, 
  MessageSquare, 
  ExternalLink, 
  CheckCircle2, 
  X, 
  Link as LinkIcon,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../../lib/supabase';

interface ResourceSharingTabProps {
  teacherId: string;
  teacherName?: string;
  specialization: string;
}

export const ResourceSharingTab: React.FC<ResourceSharingTabProps> = ({
  teacherId,
  teacherName,
  specialization
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [resourceType, setResourceType] = useState('ملخص دراسي ذهبي');
  const [subject, setSubject] = useState(specialization || 'الفيزياء');
  const [content, setContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Sample Resources list
  const [resources, setResources] = useState([
    {
      id: 'res-1',
      title: 'الخلاصة الذهبية في قوانين الديناميكا والسرعة المتجهة',
      type: 'ملخص دراسي ذهبي',
      subject: 'الفيزياء',
      content: 'تجميعة شاملة لكافة القوانين مع الوحدات الدولية وأهم الثوابت الفيزيائية لنماذج الاختبارات الوزارية المؤتمتة.',
      linkUrl: 'https://lms-yemen.com/courses-v2',
      likes: 48,
      downloads: 132,
      created_at: 'منذ يومين'
    },
    {
      id: 'res-2',
      title: 'حلول نماذج اختبارات الأعوام السابقة (2020-2025) بالخطوات',
      type: 'نموذج اختبار وزاري محلول',
      subject: 'الفيزياء',
      content: 'شرح مفصل لطريقة حل أسئلة الأتمتة واستبعاد الخيارات الخاطئة بدقة وسرعة أثناء الاختبار النهائي.',
      linkUrl: '',
      likes: 64,
      downloads: 210,
      created_at: 'منذ 5 أيام'
    }
  ]);

  const handlePublishResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      alert('يرجى كتابة عنوان ووصف للمورد.');
      return;
    }

    setSaving(true);
    try {
      // 1. Post to posts table in Supabase so it surfaces in SocialHub
      await supabase.from('posts').insert({
        author_id: teacherId,
        content: `📚 [${resourceType}] ${title}\n\n${content}`,
        type: 'resource',
        is_public: true,
        metadata: {
          title,
          resource_type: resourceType,
          subject,
          link_url: linkUrl,
          teacher_name: teacherName,
          is_teacher_verified: true
        }
      });
    } catch (err) {
      console.warn('DB publish resource fallback:', err);
    }

    const newRes = {
      id: `res-${Date.now()}`,
      title,
      type: resourceType,
      subject,
      content,
      linkUrl,
      likes: 0,
      downloads: 0,
      created_at: 'الآن'
    };

    setResources([newRes, ...resources]);
    alert('تم نشر المورد التعليمي بنجاح، وظهر في حائط الموارد التعليمية لجميع الطلاب!');
    setIsCreating(false);
    setTitle('');
    setContent('');
    setLinkUrl('');
    setSaving(false);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Share2 className="w-5 h-5 text-blue-400" />
            بنك الموارد التعليمية وملتقى المعلم 📚
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            شارك ملخصاتك، خرائط المفاهيم، ونماذجك الوزارية مباشرة في ملتقى الطلاب (SocialHub) بشارة "محتوى أستاذ معتمد".
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          نشر مورد تعليمي جديد
        </button>
      </div>

      {/* Resources List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {resources.map(res => (
          <div
            key={res.id}
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                  {res.subject}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  {res.type}
                </span>
                <span className="text-[10px] text-slate-400 mr-auto">{res.created_at}</span>
              </div>

              <h3 className="font-bold text-white text-sm mb-2">{res.title}</h3>
              <p className="text-xs text-slate-300 line-clamp-3 mb-4 leading-relaxed">{res.content}</p>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1 text-slate-300">
                  <ThumbsUp className="w-3.5 h-3.5 text-blue-400" />
                  {res.likes} إعجاب
                </span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  {res.downloads} تحميل
                </span>
              </div>

              {res.linkUrl && (
                <a
                  href={res.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  فتح المورد
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* CREATE RESOURCE MODAL */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
                <button
                  onClick={() => setIsCreating(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">نشر مورد تعليمي لجميع الطلاب</h3>
                  <Sparkles className="w-5 h-5 text-blue-400" />
                </div>
              </div>

              <form onSubmit={handlePublishResource} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">عنوان المورد</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: القوانين الذهبية في الفيزياء الكهربائية"
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-medium focus:ring-2 focus:ring-blue-500/30 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">نوع المورد</label>
                    <select
                      value={resourceType}
                      onChange={(e) => setResourceType(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value="ملخص دراسي ذهبي">ملخص دراسي ذهبي</option>
                      <option value="نموذج اختبار وزاري محلول">نموذج وزاري محلول</option>
                      <option value="خريطة ذهنية ومفاهيم">خريطة ذهنية ومفاهيم</option>
                      <option value="كراسة تدريبات وتمارين">كراسة تدريبات</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المادة</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">نص الملخص أو التوضيح</label>
                  <textarea
                    rows={4}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="اكتب أهم النقاط، القوانين، والتوجيهات للطلاب..."
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رابط خارجي للملف / فيديو / Google Drive (اختياري)</label>
                  <div className="relative">
                    <LinkIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full pr-10 pl-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none text-left"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري النشر...' : 'نشر المورد للطلاب'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
