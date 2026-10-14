import { useState } from 'react';
import { Users, MessageSquare, Sparkles, ShieldCheck, Zap } from 'lucide-react';
import type { PartnerAgent, CourseLessonContext } from './deeptutor-types';

interface DeepTutorPartnersProps {
  courseData?: CourseLessonContext;
  onConsultPartner?: (partner: PartnerAgent) => void;
}

export const PARTNER_AGENTS: PartnerAgent[] = [
  {
    id: 'socratic-bot',
    name: 'سقراط - موجه التفكير الناقد',
    avatar: '🏛️',
    role: 'Socratic Guide',
    description: 'لا يعطيك الحلول مباشرة، بل يطرح عليك أسئلة موجهة لتكتشف الحل بنفسك وتنمي التفكير التحليلي.',
    color: 'from-amber-500 to-orange-600',
    skills: ['التفكير السقراطي', 'التحليل المنهجي', 'صياغة الأسئلة']
  },
  {
    id: 'stem-specialist',
    name: 'د. فيزياء - خبير STEM والتجارب',
    avatar: '🔬',
    role: 'STEM Specialist',
    description: 'متخصص في تفسير الظواهر العلمية، معادلات الحركة، والتجارب المعملية مع ربطها بالأمثلة الملموسة.',
    color: 'from-blue-500 to-cyan-600',
    skills: ['التطبيقات العلمية', 'المحاكاة الفيزيائية', 'شرح التفاعلات']
  },
  {
    id: 'math-wizard',
    name: 'خوارزمي - عبقري الرياضيات والمنطق',
    avatar: '📐',
    role: 'Math Specialist',
    description: 'يبسط المعادلات والرموز الرياضية المعقدة، ويشرح خطوات الحل خطوة بخطوة مع الرسوم التوضيحية.',
    color: 'from-indigo-500 to-purple-600',
    skills: ['حل المعادلات', 'الهندسة والجبر', 'التبسيط الرياضي']
  },
  {
    id: 'simplified-tutor',
    name: 'مُبسط - مدرب الاستيعاب السريع',
    avatar: '💡',
    role: 'Concept Simplifier',
    description: 'يحول الدروس الطويلة والمفاهيم الجافة إلى قصص مشوقة وتشبيهات بسيطة يسهل تذكرها.',
    color: 'from-emerald-500 to-teal-600',
    skills: ['التبسيط الفائق', 'القصص التعليمية', 'خرائط الفهم']
  },
  {
    id: 'exam-coach',
    name: 'الماستر - مدرب التفوق والاختبارات',
    avatar: '🏆',
    role: 'Exam Master Coach',
    description: 'يدربك على فنيات الاستعداد للاختبارات، واستراتيجيات الحل السريع والتعامل مع الأسئلة المعقدة.',
    color: 'from-rose-500 to-pink-600',
    skills: ['استراتيجيات الحل', 'توقع الأسئلة', 'إدارة الوقت']
  }
];

export function DeepTutorPartners({ courseData, onConsultPartner }: DeepTutorPartnersProps) {
  const [selectedPartner, setSelectedPartner] = useState<PartnerAgent>(PARTNER_AGENTS[0]);

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              شبكة المعلمين والوكلاء المساعدين (Partners)
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                DeepTutor 1.4
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              اختر الوكيل الذكي المتخصص لاستشارته في درس <span className="text-cyan-300 font-semibold">{courseData?.lesson_name || 'الحالي'}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Grid Content */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
        {/* Partners Sidebar List */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-2 overflow-y-auto space-y-2">
          {PARTNER_AGENTS.map((partner) => {
            const isSelected = selectedPartner.id === partner.id;
            return (
              <div
                key={partner.id}
                onClick={() => setSelectedPartner(partner)}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-slate-800/90 border-cyan-500/60 text-white shadow-lg'
                    : 'bg-slate-950/40 border-slate-800/80 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${partner.color} text-xl flex items-center justify-center shadow-md shrink-0`}>
                    {partner.avatar}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold truncate text-slate-100">{partner.name}</h4>
                    <span className="text-[10px] text-cyan-400 font-medium">{partner.role}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Partner Detailed Profile & Action Card */}
        <div className="md:col-span-2 bg-slate-900/80 rounded-xl border border-slate-800 p-6 flex flex-col justify-between backdrop-blur-md space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-tr ${selectedPartner.color} text-3xl flex items-center justify-center shadow-xl`}>
                {selectedPartner.avatar}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">{selectedPartner.name}</h2>
                <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {selectedPartner.role} • وكيل معلم موجه
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedPartner.description}
              </p>
            </div>

            {/* Skills Pills */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                المهارات والتخصصات الذكية:
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedPartner.skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-cyan-400" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Consultation Button */}
          <button
            onClick={() => {
              if (onConsultPartner) onConsultPartner(selectedPartner);
            }}
            className={`w-full py-3 px-6 rounded-xl bg-gradient-to-r ${selectedPartner.color} hover:opacity-90 text-white font-bold text-xs transition-all shadow-lg flex items-center justify-center gap-2`}
          >
            <MessageSquare className="w-4 h-4" />
            استشارة {selectedPartner.name} الآن في المحادثة
          </button>
        </div>
      </div>
    </div>
  );
}
