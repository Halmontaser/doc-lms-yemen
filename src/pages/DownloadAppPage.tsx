import React, { useEffect, useMemo, useState } from 'react';
import { 
  Smartphone, 
  Apple, 
  Download, 
  ExternalLink, 
  CheckCircle2, 
  Sparkles, 
  ShieldCheck, 
  WifiOff, 
  Zap, 
  Share2,
  Check,
  Monitor,
  Layers,
  ArrowUpRight,
  Send,
  Play,
  MessageCircle,
  MessageSquare,
  BookOpen,
  Rocket,
  Award,
  Compass,
  Clock,
  GraduationCap,
  Users,
  CalendarCheck,
  AlertCircle,
  Globe
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { WhatsAppIcon } from '../components/ui';
import {
  useSupportContact,
  useSocialLinks,
  getVisibleSocialLinks,
  PLAY_STORE_URL,
  TEACHER_OVERVIEW_VIDEO_URL,
  STUDENT_OVERVIEW_VIDEO_URL,
} from '../lib/supportContact';
import { ContactUsCard } from '../components/common/PlatformInfoHub';
import { TesterFeedbackModal } from '../components/PlayTesting/TesterFeedbackModal';
import { copyTextToClipboard } from '../lib/clipboard';
import { isMobileApp } from '../lib/mobileBridge';

interface AppUpdateControlConfig {
  release_stage: 'closed_testing' | 'production' | string;
  latest_version: string;
  testing_opt_in_url?: string;
  store_url?: string;
  google_group_email?: string;
}

interface PlayTestingSummary {
  releaseStage: string;
  activeTestersCount: number;
  minimumRequiredTesters: number;
  targetTestersCount: number;
  daysElapsed: number;
  requiredDays: number;
  daysRemaining: number;
  resolvedFeedbackCount: number;
  optInUrl: string;
  storeUrl: string;
  googleGroupEmail: string;
}

const DEFAULT_PLAY_VERSION = '1.0.15';

export const DownloadAppPage: React.FC = () => {
  const { getWhatsappUrl } = useSupportContact();
  const { socialLinks } = useSocialLinks();
  const visibleSocialLinks = getVisibleSocialLinks(socialLinks);
  const [activePlatform, setActivePlatform] = useState<'both' | 'ios' | 'android'>('both');
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);

  const webViewCheck = useMemo(() => {
    const MIN_WEBVIEW_MAJOR = 105;
    if (typeof navigator === 'undefined') {
      return { isAndroid: false, engineMajor: null as number | null, needsUpdate: false, minMajor: MIN_WEBVIEW_MAJOR };
    }
    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const chromeMatch = ua.match(/Chrome\/(\d+)/i);
    const engineMajor = chromeMatch ? Number.parseInt(chromeMatch[1], 10) : null;
    const needsUpdate = Boolean(isAndroid && engineMajor && Number.isFinite(engineMajor) && engineMajor < MIN_WEBVIEW_MAJOR);
    return { isAndroid, engineMajor, needsUpdate, minMajor: MIN_WEBVIEW_MAJOR };
  }, []);

  const [appControl, setAppControl] = useState<AppUpdateControlConfig>({
    release_stage: 'production',
    latest_version: DEFAULT_PLAY_VERSION,
    testing_opt_in_url: 'https://play.google.com/apps/testing/com.lmsyemen.expo',
    store_url: PLAY_STORE_URL,
    google_group_email: 'lms-yemen-testers@googlegroups.com',
  });
  const [testingSummary, setTestingSummary] = useState<PlayTestingSummary | null>(null);

  // Google Play Closed Testing Opt-In Form State
  const [optInEmail, setOptInEmail] = useState('');
  const [optInName, setOptInName] = useState('');
  const [optInGovernorate, setOptInGovernorate] = useState('');
  const [optInDevice, setOptInDevice] = useState('');
  const [optInSubmitting, setOptInSubmitting] = useState(false);
  const [optInError, setOptInError] = useState<string | null>(null);
  const [optInResult, setOptInResult] = useState<{
    alreadyEnrolled?: boolean;
    optInUrl: string;
    storeUrl: string;
    googleGroupEmail: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      fetch('/api/v1/config/app_update_control').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/v1/play-testing/summary').then((r) => (r.ok ? r.json() : null)),
    ]).then(([configRes, summaryRes]) => {
      if (!mounted) return;
      if (configRes.status === 'fulfilled' && configRes.value?.data) {
        setAppControl((prev) => ({ ...prev, ...configRes.value.data }));
      }
      if (summaryRes.status === 'fulfilled' && summaryRes.value?.data) {
        setTestingSummary(summaryRes.value.data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const releaseStage = testingSummary?.releaseStage || appControl.release_stage || 'production';
  const isProductionStage = releaseStage === 'production';
  const officialPlayOptInUrl =
    testingSummary?.optInUrl ||
    appControl.testing_opt_in_url ||
    'https://play.google.com/apps/testing/com.lmsyemen.expo';
  const officialPlayStoreUrl =
    testingSummary?.storeUrl ||
    appControl.store_url ||
    PLAY_STORE_URL;
  const googleGroupEmail =
    testingSummary?.googleGroupEmail ||
    appControl.google_group_email ||
    'lms-yemen-testers@googlegroups.com';

  const handleOptInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOptInError(null);
    const trimmedEmail = optInEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setOptInError('يرجى إدخال بريد Gmail صالح مرتبط بمتجر Google Play على هاتفك.');
      return;
    }

    setOptInSubmitting(true);
    try {
      const res = await fetch('/api/v1/play-testing/opt-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          displayName: optInName.trim() || undefined,
          governorate: optInGovernorate.trim() || undefined,
          deviceModel: optInDevice.trim() || undefined,
          appVersion: appControl.latest_version || DEFAULT_PLAY_VERSION,
          source: 'download_page',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setOptInError(json.error || 'تعذر تسجيل البريد حالياً، حاول مرة أخرى.');
      } else {
        setOptInResult({
          alreadyEnrolled: Boolean(json.alreadyEnrolled),
          optInUrl: json.optInUrl || officialPlayOptInUrl,
          storeUrl: json.storeUrl || officialPlayStoreUrl,
          googleGroupEmail: json.googleGroupEmail || googleGroupEmail,
        });
        setTestingSummary((prev) =>
          prev && !json.alreadyEnrolled
            ? { ...prev, activeTestersCount: prev.activeTestersCount + 1 }
            : prev
        );
      }
    } catch {
      setOptInError('تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً.');
    } finally {
      setOptInSubmitting(false);
    }
  };

  const whatsAppInviteText = `انضم كـ مختبر رسمي لتطبيق المدرسة الرقمية اليمنية على Google Play (الإصدار التجريبي المغلق v${appControl.latest_version || DEFAULT_PLAY_VERSION}):\n1️⃣ سجّل بريدك هنا: https://lms-yemen.com/download\n2️⃣ اضغط قبول المشاركة (Become a Tester) وثبّت التطبيق من المتجر.`;
  const whatsAppInviteUrl = getWhatsappUrl(whatsAppInviteText);

  // Official Expo Store / Expo Go Links
  const EXPO_USERNAME = 'harby.almontaser';
  const EXPO_SLUG = 'lms-yemen';
  const EXPO_PROJECT_URL = `https://expo.dev/@${EXPO_USERNAME}/${EXPO_SLUG}`;
  const EXPO_SCHEME_DIRECT = `exp://expo.dev/@${EXPO_USERNAME}/${EXPO_SLUG}`;
  
  // Official App Stores to download Expo Go client for Apple iOS
  const APP_STORE_EXPO_GO = 'https://apps.apple.com/app/expo-go/id982107779';

  // Dynamic QR Code for Expo Direct Launch
  const qrExpoProject = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(EXPO_PROJECT_URL)}&bgcolor=0a1628&color=38bdf8&margin=1`;

  const copyShareLink = () => {
    copyTextToClipboard(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-sky-500 selection:text-white pb-20 relative overflow-hidden font-sans" dir="rtl">
      {/* Ambient Lighting Gradients */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-sky-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 left-10 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header / Navigation */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80 px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/courses-v2" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/20 group-hover:scale-105 transition-transform">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-black text-white tracking-tight">المدرسة الرقمية الذكية</h1>
                <p className="text-[11px] text-sky-400 font-medium">التطبيق الرسمي على Google Play لأجهزة أندرويد و Expo لآيفون</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyShareLink}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all flex items-center gap-2"
              title="مشاركة رابط صفحة التحميل"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{copiedLink ? 'تم النسخ!' : 'مشاركة'}</span>
            </button>

            <Link
              to="/courses-v2"
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-lg shadow-sky-600/20 transition-all flex items-center gap-1.5"
            >
              <Monitor className="w-4 h-4" />
              <span>المنصة الرئيسية</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-10 sm:pt-16 pb-10 px-4 sm:px-8 max-w-5xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-black shadow-inner">
            <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            <span>
              {isProductionStage
                ? `متاح الآن رسمياً على متجر Google Play (الإصدار ${appControl.latest_version || DEFAULT_PLAY_VERSION}) ومنصة Expo`
                : `حملة الاختبار المغلق على Google Play (${testingSummary ? `${testingSummary.activeTestersCount}/${testingSummary.targetTestersCount} مختبر` : 'المرحلة الأخيرة قبل الإطلاق'})`}
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white leading-tight tracking-tight">
            {isProductionStage ? (
              <>
                حمّل تطبيق <span className="bg-gradient-to-r from-emerald-400 via-cyan-300 to-sky-400 bg-clip-text text-transparent">المدرسة الرقمية</span> من المتجر الرسمي
              </>
            ) : (
              <>
                تطبيق <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">المدرسة الرقمية</span> على Google Play و Expo
              </>
            )}
          </h2>

          <p className="text-sm sm:text-base md:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {isProductionStage ? (
              <>
                ثبّت النسخة المعتمدة لأجهزة <strong>أندرويد (Google Play)</strong> أو أجهزة <strong>آيفون وآيباد (iOS)</strong> مع دعم العمل بدون إنترنت ومناهج اليمن الرسمية.
              </>
            ) : (
              <>
                شارك في برنامج الاختبار المغلق على <strong>Google Play</strong> لمساعدتنا في اعتماد الإطلاق الرسمي الكامل للمنصة على أجهزة <strong>أندرويد</strong>، أو شغّله عبر <strong>Expo Go</strong> على آيفون.
              </>
            )}
          </p>

          <div className="pt-2 flex justify-center">
            <a
              href={officialPlayStoreUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg shadow-emerald-600/30 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>التحميل الرسمي من Google Play Store</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* Quick Feature Pills */}
          <div className="pt-2 flex flex-wrap justify-center gap-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-3.5 py-1.5 rounded-xl">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              تحميل مباشر من Google Play
            </span>
            <span className="inline-flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-3.5 py-1.5 rounded-xl">
              <WifiOff className="w-3.5 h-3.5 text-cyan-400" />
              أداء خفيف موفر للإنترنت
            </span>
            <span className="inline-flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-3.5 py-1.5 rounded-xl">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              تحديثات سحابية لحظية OTA
            </span>
          </div>
        </motion.div>
      </section>

      {/* Platform Switcher */}
      <div className="max-w-4xl mx-auto px-4 mb-8">
        <div className="bg-slate-900/70 p-1.5 rounded-2xl border border-slate-800/80 flex max-w-md mx-auto">
          <button
            onClick={() => setActivePlatform('both')}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
              activePlatform === 'both' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>الكل (Apple & Android)</span>
          </button>
          <button
            onClick={() => setActivePlatform('ios')}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
              activePlatform === 'ios' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Apple className="w-4 h-4" />
            <span>Apple iOS</span>
          </button>
          <button
            onClick={() => setActivePlatform('android')}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
              activePlatform === 'android' ? 'bg-sky-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Android</span>
          </button>
        </div>
      </div>

      {/* Main Download Cards Grid */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Google Play Production / Closed Testing Funnel Banner */}
        <section className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/50 via-slate-900/90 to-slate-950 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-black text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
                {isProductionStage ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
                <span>
                  {isProductionStage
                    ? 'الإصدار العام متاح على متجر Google Play'
                    : 'برنامج المختبرين الرسميين على Google Play (14 يوماً قبل الإطلاق العام)'}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white">
                {isProductionStage
                  ? 'حمّل التطبيق مباشرة وأرسل ملاحظاتك لتحسين التجربة'
                  : 'سجّل بريدك في 30 ثانية واحصل على رابط التحميل الرسمي من Google Play'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                {isProductionStage
                  ? 'يمكنك تثبيت التطبيق رسمياً من متجر Google Play الآن، ومشاركة تقييمك لتطوير المزايا القادمة.'
                  : 'تشترط Google Play مشاركة 12 إلى 20 مختبراً يفتحون التطبيق خلال 14 يوماً لاعتماد النشر العام للمناهج اليمنية. انضمامك عبر المتجر أسرع وأكثر أماناً ويُحتسب فوراً.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {testingSummary && !isProductionStage && (
                <div className="flex items-center gap-3 bg-slate-950/90 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs">
                  <div>
                    <div className="text-slate-400">المختبرون</div>
                    <div className="font-black text-emerald-400">
                      {testingSummary.activeTestersCount}/{testingSummary.targetTestersCount}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-slate-800" />
                  <div>
                    <div className="text-slate-400 flex items-center gap-1">
                      <CalendarCheck className="w-3 h-3" /> المدة
                    </div>
                    <div className="font-black text-cyan-400">
                      {testingSummary.daysElapsed}/{testingSummary.requiredDays} يوم
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setFeedbackModalOpen(true)}
                className="px-4 py-2.5 rounded-2xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 text-xs font-black flex items-center gap-2 transition-all"
              >
                <MessageSquare className="w-4 h-4" />
                <span>إرسال ملاحظات التجربة</span>
              </button>

              <a
                href={whatsAppInviteUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-black flex items-center gap-2 transition-all"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>دعوة صديق عبر واتساب</span>
              </a>
            </div>
          </div>

          {!isProductionStage && (
            <div className="pt-5">
              {optInResult ? (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>
                      {optInResult.alreadyEnrolled
                        ? 'بريدك مسجل مسبقاً ضمن قائمة المختبرين المعتمدين!'
                        : 'تم تسجيل بريدك بنجاح! أكمل الخطوتين التاليتين على هاتفك:'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <a
                      href={optInResult.optInUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center justify-between transition-all"
                    >
                      <span>1. قبول دعوة الاختبار (Become a Tester)</span>
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    </a>
                    <a
                      href={optInResult.storeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-black flex items-center justify-between transition-all"
                    >
                      <span>2. التثبيت من متجر Google Play</span>
                      <Download className="w-4 h-4 shrink-0 text-emerald-400" />
                    </a>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    مجموعة Google المعتمدة: <span className="font-mono text-emerald-300">{optInResult.googleGroupEmail}</span> — استخدم نفس حساب Gmail المفتوح داخل تطبيق Google Play على هاتفك، ولا تحذف التطبيق لمدة 14 يوماً.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleOptInSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      بريد Gmail الخاص بمتجر Google Play *
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={optInEmail}
                      onChange={(e) => setOptInEmail(e.target.value)}
                      placeholder="student@gmail.com"
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">الاسم (اختياري)</label>
                    <input
                      type="text"
                      value={optInName}
                      onChange={(e) => setOptInName(e.target.value)}
                      placeholder="أحمد / سارة"
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">المحافظة / نوع الهاتف</label>
                    <input
                      type="text"
                      value={optInGovernorate || optInDevice}
                      onChange={(e) => {
                        setOptInGovernorate(e.target.value);
                        setOptInDevice(e.target.value);
                      }}
                      placeholder="صنعاء - Galaxy A14"
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={optInSubmitting}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{optInSubmitting ? 'جاري التسجيل...' : 'انضم كمختبر الآن'}</span>
                  </button>
                  {optInError && (
                    <div className="sm:col-span-2 lg:col-span-5 flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{optInError}</span>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          
          {/* Card 1: Apple iOS (via Expo Store / Expo Go) */}
          {(activePlatform === 'both' || activePlatform === 'ios') && (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="bg-gradient-to-b from-slate-900/90 to-slate-900/40 rounded-3xl border border-slate-800 p-6 sm:p-8 flex flex-col justify-between shadow-2xl relative overflow-hidden group hover:border-slate-700 transition-all"
            >
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl group-hover:bg-sky-500/20 transition-colors" />

              <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 text-white flex items-center justify-center border border-white/20 shadow-inner">
                      <Apple className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black tracking-wider uppercase text-sky-400 bg-sky-950/60 px-2.5 py-0.5 rounded-md border border-sky-800/50">
                        Apple iOS (iPhone & iPad)
                      </span>
                      <h3 className="text-xl font-black text-white mt-1">تطبيق آبل iOS عبر Expo</h3>
                    </div>
                  </div>
                  <span className="text-xs bg-slate-800 text-slate-300 font-bold px-3 py-1 rounded-full border border-slate-700">
                    Expo Store
                  </span>
                </div>

                <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6">
                  يعمل التطبيق على أجهزة آيفون وآيباد مباشرة عبر قارئ ومشغل تطبيقات <strong>Expo الرسمي</strong> على متجر App Store.
                </p>

                {/* 2-Step Process */}
                <div className="space-y-3 mb-6 bg-slate-950/70 p-4 rounded-2xl border border-slate-800/80">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-400 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div className="text-xs text-slate-300 space-y-1">
                      <p className="font-bold text-white">تثبيت مشغل Expo Go من App Store</p>
                      <a 
                        href={APP_STORE_EXPO_GO} 
                        target="_blank" 
                        rel="noreferrer"
                        className="text-sky-400 hover:text-sky-300 font-bold inline-flex items-center gap-1 underline text-xs"
                      >
                        تحميل تطبيق Expo Go مجاناً
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-400 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div className="text-xs text-slate-300 space-y-1">
                      <p className="font-bold text-white">مسح الرمز بكاميرا الآيفون</p>
                      <p className="text-slate-400 text-[11px]">
                        افتح كاميرا الآيفون وامسح الرمز أدناه؛ سيظهر إشعار باللون الأصفر يفتح تطبيق "المدرسة الرقمية" فوراً.
                      </p>
                    </div>
                  </div>
                </div>

                {/* QR Code Block */}
                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 flex flex-col items-center justify-center text-center space-y-2 mb-6">
                  <div className="p-2 bg-slate-900 rounded-xl border border-sky-500/30 shadow-lg shadow-sky-500/5">
                    <img 
                      src={qrExpoProject} 
                      alt="Expo iOS QR Code" 
                      className="w-40 h-40 rounded-lg object-contain"
                      loading="lazy"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">
                    امسح الرمز بكاميرا الهاتف للفتح المباشر في Expo
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <a
                  href={EXPO_PROJECT_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-black text-sm shadow-xl shadow-sky-600/20 flex items-center justify-center gap-2 transition-all transform active:scale-98"
                >
                  <Apple className="w-5 h-5" />
                  <span>فتح صفحة التطبيق على Expo Store</span>
                  <ExternalLink className="w-4 h-4 opacity-70 mr-auto" />
                </a>

                <a
                  href={APP_STORE_EXPO_GO}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <span>تثبيت Expo Go من متجر App Store</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>
              </div>
            </motion.div>
          )}

          {/* Card 2: Android (Official Google Play Production Store) */}
          {(activePlatform === 'both' || activePlatform === 'android') && (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="bg-gradient-to-b from-slate-900/90 to-slate-900/40 rounded-3xl border border-slate-800 p-6 sm:p-8 flex flex-col justify-between shadow-2xl relative overflow-hidden group hover:border-slate-700 transition-all"
            >
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-colors" />

              <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shadow-inner">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black tracking-wider uppercase text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-md border border-emerald-800/50">
                        Android Devices
                      </span>
                      <h3 className="text-xl font-black text-white mt-1">تطبيق أندرويد (المدرسة الرقمية الذكية)</h3>
                    </div>
                  </div>
                  <span className="text-xs bg-emerald-950 text-emerald-300 font-bold px-3 py-1 rounded-full border border-emerald-800/60">
                    Google Play
                  </span>
                </div>

                <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-4">
                  تثبيت وتحديث رسمي وآمن ومباشر عبر متجر <strong>Google Play</strong> الرسمي، مع دعم العمل بدون إنترنت ومزامنة المناهج.
                </p>

                {/* Pre-Install Android System WebView Compatibility Check */}
                <div
                  className={`mb-5 p-3.5 rounded-2xl border text-right space-y-2 ${
                    webViewCheck.needsUpdate
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                      : 'bg-slate-950/80 border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black">
                      {webViewCheck.needsUpdate ? (
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <span>
                        {webViewCheck.needsUpdate
                          ? `تحديث مطلوب قبل التثبيت: Android System WebView (الإصدار الحالي v${webViewCheck.engineMajor})`
                          : webViewCheck.isAndroid && webViewCheck.engineMajor
                            ? `فحص قبل التثبيت: محرك العرض متوافق (v${webViewCheck.engineMajor})`
                            : 'توافق النظام قبل التثبيت (Android System WebView)'}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {webViewCheck.needsUpdate
                      ? `يعتمد التطبيق على مكوّن النظام الرسمي Android System WebView (الإصدار ${webViewCheck.minMajor}+). يرجى تحديثه أولاً من Google Play قبل تثبيت التطبيق لضمان فتح الدروس والمحاكيات بدون أخطاء.`
                      : `لأفضل أداء على أندرويد بدون شاشة بيضاء، تأكد من تحديث مكوّن Android System WebView (v${webViewCheck.minMajor}+) من متجر Google Play قبل التثبيت.`}
                  </p>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.google.android.webview"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black transition-all ${
                      webViewCheck.needsUpdate
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700'
                    }`}
                  >
                    <span>فحص / تحديث Android System WebView على Google Play</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {/* Android Options Box */}
                <div className="space-y-4 mb-6">
                  {/* Primary Official Google Play Production Option */}
                  <div className="bg-emerald-950/35 p-4 rounded-2xl border border-emerald-500/40 relative">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-emerald-300 font-black text-xs sm:text-sm">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>متجر Google Play الرسمي (الإنتاج العام)</span>
                      </div>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold">
                        معتمد v{appControl.latest_version || DEFAULT_PLAY_VERSION}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
                      تثبيت آمن وتحديثات تلقائية مباشرة من متجر Google Play الرسمي بحجم خفيف وأداء فائق بدون إنترنت.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <a
                        href={officialPlayStoreUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20"
                      >
                        <Download className="w-4 h-4" />
                        <span>التنزيل من Google Play الرسمي</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      {!isProductionStage && !isMobileApp() && (
                        <a
                          href={officialPlayOptInUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                        >
                          <span>انضمام المختبرين</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

        </div>

        {/* Expo Ecosystem Highlights */}
        <div className="mt-12 bg-slate-900/60 rounded-3xl border border-slate-800/80 p-6 sm:p-8">
          <h4 className="text-base sm:text-lg font-black text-white mb-4 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-400" />
            <span>ما هي مميزات تشغيل التطبيق عبر Expo Store؟</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-slate-300">
            <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800/60 space-y-2">
              <h5 className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                تحديثات تلقائية لحظية
              </h5>
              <p className="text-slate-400 text-xs leading-relaxed">
                أي تحديث أو درس جديد يصل إلى هاتفك فوراً دون الحاجة لتنزيل وتحديث التطبيق يدوياً.
              </p>
            </div>

            <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800/60 space-y-2">
              <h5 className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                دعم أجهزة Apple بدون قيود
              </h5>
              <p className="text-slate-400 text-xs leading-relaxed">
                يمكن لجميع طلاب وأولياء أمور مستخدمي iPhone و iPad تشغيل التطبيق مجاناً وبأمان من خلال بيئة Expo المعتمدة.
              </p>
            </div>

            <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800/60 space-y-2">
              <h5 className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                خفيف ولا يستهلك المساحة
              </h5>
              <p className="text-slate-400 text-xs leading-relaxed">
                يعمل التطبيق بكفاءة عالية على الهواتف ذات السعة التخزينية المحدودة وبأقل استهلاك لذاكرة الجهاز.
              </p>
            </div>
          </div>
        </div>

        {/* Dynamic Official Community & Contact Hub (renders ONLY enabled + non-empty links) */}
        <div className="mt-12 space-y-6">
          {visibleSocialLinks.length > 0 && (
            <div className="bg-gradient-to-b from-slate-900/90 to-slate-950/90 rounded-3xl border border-slate-800/80 p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-sky-500/10 text-sky-400 text-xs font-bold mb-2">
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مجتمع المدرسة الرقمية</span>
                  </div>
                  <h4 className="text-lg sm:text-xl font-black text-white">قنوات المنصة التفاعلية والتوثيق الرسمي</h4>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    الروابط المفعّلة والمعتمدة من إدارة المنصة للتواصل ومتابعة الدروس والتوثيق
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleSocialLinks.map((channel) => (
                  <a
                    key={channel.key}
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-sky-500/40 transition-all flex items-center justify-between group hover:bg-slate-900/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-slate-900 text-sky-400 flex items-center justify-center border border-slate-700 group-hover:scale-105 transition-transform shrink-0">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
                          <path d={channel.svgPath} />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-bold text-sm text-white group-hover:text-sky-300 transition-colors">
                          {channel.label}
                        </h5>
                        <p className="text-[11px] text-slate-400 truncate" dir="ltr">
                          {channel.url.replace(/^https?:\/\//i, '')}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition-colors shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* App Showcase Profile Card — Video Overviews for Teacher & Student (better than static screenshots) */}
          <div className="bg-slate-900/75 border border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-bold mb-2">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>بطاقة تعريف التطبيق بالفيديو</span>
                </div>
                <h4 className="text-lg sm:text-xl font-black text-white">
                  شاهد جولة سريعة داخل تطبيق «المدرسة الرقمية الذكية»
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  مقاطع تعريفية مرئية توضح تجربة الطالب والمعلم خطوة بخطوة بوضوح أعلى من اللقطات الثابتة
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <a
                href={STUDENT_OVERVIEW_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-sky-500/30 bg-slate-950/80 hover:border-sky-400 overflow-hidden transition-all flex items-center gap-4 p-4"
              >
                <div className="relative w-20 h-32 rounded-xl overflow-hidden bg-slate-900 border border-white/10 shrink-0">
                  <img
                    src="https://i.ytimg.com/vi/-J3NUxvFmq0/hqdefault.jpg"
                    alt="جولة الطالب داخل تطبيق المدرسة الرقمية الذكية"
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-slate-950/35 flex items-center justify-center">
                    <span className="w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-right">
                  <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    واجهة الطالب (1–12)
                  </span>
                  <h5 className="text-sm sm:text-base font-black text-white group-hover:text-sky-300 transition-colors">
                    فيديو تعريفي لتجربة الطالب
                  </h5>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    استعراض المناهج، الدروس التفاعلية، والوضع بدون إنترنت.
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-black text-rose-400">
                    <span>مشاهدة على يوتيوب</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>

              <a
                href={TEACHER_OVERVIEW_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-emerald-500/30 bg-slate-950/80 hover:border-emerald-400 overflow-hidden transition-all flex items-center gap-4 p-4"
              >
                <div className="relative w-20 h-32 rounded-xl overflow-hidden bg-slate-900 border border-white/10 shrink-0">
                  <img
                    src="https://i.ytimg.com/vi/Goe7SBu4Lvc/hqdefault.jpg"
                    alt="جولة المعلم في تطبيق المدرسة الرقمية الذكية"
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-slate-950/35 flex items-center justify-center">
                    <span className="w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-right">
                  <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    بوابة المعلم
                  </span>
                  <h5 className="text-sm sm:text-base font-black text-white group-hover:text-emerald-300 transition-colors">
                    فيديو تعريفي لبوابة المعلم
                  </h5>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    تحضير الدروس، استوديو الاختبارات، وإدارة الفصول والطلاب.
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-black text-rose-400">
                    <span>مشاهدة على يوتيوب</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            </div>
          </div>

          <ContactUsCard socialLinks={socialLinks} className="dark:bg-slate-900/90" />
        </div>

        {/* Ecosystem & Related Learning Applications */}
        <div className="mt-12 bg-gradient-to-b from-slate-900/90 to-slate-950/90 rounded-3xl border border-slate-800/80 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs font-bold mb-2">
                <Rocket className="w-3.5 h-3.5" />
                <span>منظومة التطبيقات الشقيقة والتعليمية</span>
              </div>
              <h4 className="text-lg sm:text-xl font-black text-white">تطبيقات المنظومة الذكية (الحالية والمستقبلية)</h4>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                تطبيقات متخصصة مرافقة تعزز المهارات اللغوية، الهندسية، وبنوك الاختبارات التنافسية
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* EngyUp App */}
            <a
              href="https://engy-up.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-amber-500/50 transition-all flex flex-col justify-between group hover:bg-slate-900/80 shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 p-1 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform shadow-inner">
                    <img 
                      src="/engyup-logo.png" 
                      alt="EngyUp Logo" 
                      className="w-full h-full object-contain rounded-lg"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    متاح الآن
                  </span>
                </div>
                <h5 className="font-black text-base text-white group-hover:text-amber-300 transition-colors flex items-center gap-1.5">
                  <span>Engy Up (إنجي آب)</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity" />
                </h5>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  منصة تعليم اللغة الإنجليزية التفاعلية بنظام تكيّفي ذكي ومحاكاة نطق للصفوف 7-12.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-amber-400 font-bold">
                <span>فتح engy-up.vercel.app</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </div>
            </a>

            {/* Al-Motahib App */}
            <a
              href="https://almontaser.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-teal-500/50 transition-all flex flex-col justify-between group hover:bg-slate-900/80 shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-[#0d9488]/10 border border-[#0d9488]/30 p-1 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform shadow-inner">
                    <img 
                      src="/almotahib-logo.png" 
                      alt="المتأهب Logo" 
                      className="w-full h-full object-contain rounded-lg"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    متاح الآن
                  </span>
                </div>
                <h5 className="font-black text-base text-white group-hover:text-teal-300 transition-colors flex items-center gap-1.5">
                  <span>المتأهب (Al-Motahib)</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity" />
                </h5>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  تدريب شامل واختبارات مؤتمتة لطلاب الصف التاسع والثالث الثانوي الوزاري.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-teal-400 font-bold">
                <span>فتح almontaser.vercel.app</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </div>
            </a>

            {/* Sibawayh in Grammar (سيبويه في النحو) */}
            <div className="p-5 rounded-2xl bg-slate-950/40 border border-slate-800/70 relative overflow-hidden flex flex-col justify-between">
              <div className="absolute -top-6 -right-6 w-20 h-20 bg-indigo-500/10 rounded-full blur-xl" />
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center border border-indigo-500/30 shadow-inner">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    قريباً
                  </span>
                </div>
                <h5 className="font-black text-base text-white">سيبويه في النحو</h5>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  المعلم الذكي لقواعد النحو والإعراب التفاعلي لطلاب المراحل الوزارية.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400 font-bold">
                <span>تطبيق مستقبلي قيد التطوير</span>
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              </div>
            </div>

            {/* Al-Musabiq (المسابق) */}
            <div className="p-5 rounded-2xl bg-slate-950/40 border border-slate-800/70 relative overflow-hidden flex flex-col justify-between">
              <div className="absolute -top-6 -right-6 w-20 h-20 bg-purple-500/10 rounded-full blur-xl" />
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center border border-purple-500/30 shadow-inner">
                    <Award className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    قريباً
                  </span>
                </div>
                <h5 className="font-black text-base text-white">المسابق (Al-Musabiq)</h5>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  تحديات التنافس المعرفي المباشر، الأولمبياد وبطولات المسابقات المدرسية.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400 font-bold">
                <span>تطبيق مستقبلي قيد التطوير</span>
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <TesterFeedbackModal
        isOpen={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
        appVersion={appControl.latest_version || DEFAULT_PLAY_VERSION}
      />
    </div>
  );
};
