import React from 'react';
import { useNavigate } from 'react-router-dom';
import { getSafeCurrentPath } from '../../lib/utils';
import { 
  Zap, 
  Trophy, 
  CreditCard, 
  Settings as SettingsIcon, 
  Lock, 
  UserPlus, 
  BookOpen, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight,
  MessagesSquare 
} from 'lucide-react';

interface FeatureTeaserConfig {
  title: string;
  badge: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  benefits: string[];
}

const FEATURE_CONFIGS: Record<string, FeatureTeaserConfig> = {
  deeptutor: {
    title: 'المعلم الذكي DeepTutor',
    badge: 'ذكاء اصطناعي تفاعلي متقدم',
    description: 'معلمك الخصوصي المتاح على مدار 24 ساعة للإجابة على جميع استفسارات المنهج اليمني، حل المسائل خطوة بخطوة، وتلخيص الدروس المعقدة.',
    icon: Zap,
    accentColor: 'from-amber-500 to-yellow-500',
    benefits: [
      'شرح مخصص وفق المنهج اليمني المعتمد لجميع الصفوف',
      'حل وتوضيح مسائل الرياضيات والفيزياء والكيمياء',
      'تدريب تفاعلي وتوليد أسئلة اختبارات ذكية',
      'متاح دائماً لمساعدتك في أي وقت'
    ]
  },
  progress: {
    title: 'سجل التقدم الدراسي والإنجاز',
    badge: 'متابعة الأداء الأكاديمي',
    description: 'لوحة تحكم تفاعلية تقيس مستوى تمكنك من الدروس، ساعات المذاكرة، واكتمال وحدات المقرر الدراسي مع إحصائيات دقيقة.',
    icon: Trophy,
    accentColor: 'from-emerald-500 to-teal-500',
    benefits: [
      'حفظ الدرجات ونسب إتقان كل درس ووحدة',
      'لوحة المتصدرين والتنافس مع زملائك على مستوى اليمن',
      'أوسمة تفوق وشهادات إنجاز إلكترونية معتمدة',
      'تقارير تفصيلية لمشاركة تفوقك مع أولياء الأمور'
    ]
  },
  subscriptions: {
    title: 'باقات واشتراكات المنصة',
    badge: 'الترقية والخدمات المتميزة',
    description: 'استكشف خطط الاشتراك الميسرة، النقاط والجواهر، وحزم المدارس للحصول على تجربة تعليمية غير محدودة.',
    icon: CreditCard,
    accentColor: 'from-violet-500 to-purple-500',
    benefits: [
      'فترة ترويجية مجانية لكافة الطلاب',
      'باقات شهرية وفصلية ملائمة لجميع الطلاب',
      'محفظة نقاط لشراء الحلول والامتحانات الوزارية',
      'طرق دفع محلية يمنية سهلة (كريمي، ون كاش، فلوسك)'
    ]
  },
  settings: {
    title: 'إعدادات الحساب والملف الشخصي',
    badge: 'تخصيص التجربة التعليمية',
    description: 'قم بإدارة بياناتك الشخصية، المدرسة، الصف الدراسي، وكلمة المرور بسهولة وأمان.',
    icon: SettingsIcon,
    accentColor: 'from-sky-500 to-blue-500',
    benefits: [
      'تحديث الصف الدراسي والمدرسة التابع لها',
      'إدارة أجهزة تسجيل الدخول والتنبيهات',
      'ربط حساب ولي الأمر لمتابعة النتائج',
      'حفظ المظهر والتفضيلات التعليمية'
    ]
  },
  chat: {
    title: 'المحادثات المباشرة ودليل جهات الاتصال',
    badge: 'تواصل تعليمي مباشر وآمن',
    description: 'تواصل فورياً مع المعلمين المعتمدين، زملائك في الصف، والإدارة الأكاديمية لمناقشة الدروس ونماذج الأتمتة الوزارية.',
    icon: MessagesSquare,
    accentColor: 'from-teal-500 to-emerald-600',
    benefits: [
      'محادثات فورية آمنة مع معلمي المناهج المعتمدين',
      'دليل موحد لجهات الاتصال والزملاء وأولياء الأمور',
      'تكامل مباشر وسريع مع واتساب بضغطة زر واحدة',
      'مشاركة الأنشطة ونماذج الاختبارات داخل المحادثة'
    ]
  }
};

interface GuestLockedFeatureTeaserProps {
  feature: 'deeptutor' | 'progress' | 'subscriptions' | 'settings' | string;
}

export const GuestLockedFeatureTeaser: React.FC<GuestLockedFeatureTeaserProps> = ({ feature }) => {
  const navigate = useNavigate();
  const config = FEATURE_CONFIGS[feature] || FEATURE_CONFIGS.deeptutor;
  const FeatureIcon = config.icon;

  const handleRegister = () => {
    const currentPath = getSafeCurrentPath();
    navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
  };

  return (
    <div className="w-full min-h-[75vh] flex items-center justify-center p-4 sm:p-6" dir="rtl">
      <div className="max-w-2xl w-full bg-slate-900/90 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-2xl shadow-2xl relative overflow-hidden">
        {/* Ambient background glows */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center space-y-5">
          {/* Feature Icon Badge with Lock */}
          <div className="relative">
            <div className={`w-20 h-20 rounded-3xl bg-gradient-to-tr ${config.accentColor} p-0.5 shadow-xl`}>
              <div className="w-full h-full bg-slate-950 rounded-[22px] flex items-center justify-center text-white">
                <FeatureIcon className="w-10 h-10" />
              </div>
            </div>
            <div className="absolute -bottom-1 -left-1 w-7 h-7 rounded-xl bg-amber-500 border-2 border-slate-950 flex items-center justify-center text-slate-950 shadow-md">
              <Lock className="w-4 h-4" />
            </div>
          </div>

          {/* Badge */}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{config.badge}</span>
          </span>

          {/* Title & Description */}
          <div className="space-y-2 max-w-lg">
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {config.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {config.description}
            </p>
          </div>

          {/* Feature Highlights Card */}
          <div className="w-full bg-slate-950/60 border border-white/5 rounded-2xl p-4 sm:p-5 text-right space-y-2.5">
            <h4 className="text-xs font-black text-emerald-400 mb-2">مميزات تفتح لك عند إنشاء حسابك المجاني:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
              {config.benefits.map((benefit, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">{benefit}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action CTAs */}
          <div className="w-full flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={handleRegister}
              className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>إنشاء حساب مجاني لتفعيل الميزة 🚀</span>
            </button>
            <button
              onClick={() => navigate('/courses-v2')}
              className="w-full sm:w-auto py-3.5 px-5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/10 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>استكشاف المناهج الدراسية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
