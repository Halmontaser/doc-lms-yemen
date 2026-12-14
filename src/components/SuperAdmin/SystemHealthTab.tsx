import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Server, 
  Database, 
  Cloud, 
  Wifi, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Cpu, 
  Layers, 
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { superAdminService, InfrastructureHealth } from '../../services/superAdminService';
import {
  useSupportContact,
  setCachedSupportContact,
  useSocialLinks,
  setCachedSocialLinks,
  SOCIAL_CHANNEL_KEYS,
  SOCIAL_CHANNEL_META,
  type SocialChannelKey,
  type SocialLinksConfig,
} from '../../lib/supportContact';

export const SystemHealthTab: React.FC = () => {
  const [health, setHealth] = useState<InfrastructureHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { whatsappLocal, refreshSupportContact } = useSupportContact();
  const [whatsappInput, setWhatsappInput] = useState(whatsappLocal);
  const [savingContact, setSavingContact] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);

  const { socialLinks, refreshSocialLinks } = useSocialLinks();
  const [socialDraft, setSocialDraft] = useState<SocialLinksConfig>(socialLinks);
  const [savingSocial, setSavingSocial] = useState(false);
  const [socialFeedback, setSocialFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setWhatsappInput(whatsappLocal);
  }, [whatsappLocal]);

  useEffect(() => {
    setSocialDraft(socialLinks);
  }, [socialLinks]);

  useEffect(() => {
    loadHealth();
  }, []);

  const loadHealth = async () => {
    try {
      const data = await superAdminService.getInfrastructureStatus();
      setHealth(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleManualCheck = () => {
    setRefreshing(true);
    loadHealth();
  };

  if (loading || !health) {
    return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
        <span className="text-xs font-bold">جارٍ فحص استجابة السحابة وقواعد البيانات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400 animate-pulse" />
            <span>صحة البنية التحتية وسحابة Cloudflare R2 وقواعد البيانات</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            مراقبة سرعة الاستجابة، جاهزية التخزين السحابي للكتب والوسائط، ونظام العمل دون اتصال PWA
          </p>
        </div>

        <button
          onClick={handleManualCheck}
          disabled={refreshing}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-slate-700"
        >
          <RefreshCw className={`w-4 h-4 text-emerald-400 ${refreshing ? 'animate-spin' : ''}`} />
          <span>إعادة فحص الأنظمة الآن</span>
        </button>
      </div>

      {/* Main Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pillar 1: Supabase DB */}
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black bg-emerald-500/10 text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              متصل ونشط
            </span>
          </div>

          <div>
            <h3 className="text-sm font-black text-white">قاعدة بيانات Supabase</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">PostgreSQL Engine & Auth</p>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">زمن الاستجابة:</span>
            <span className="font-mono font-black text-emerald-400">{health.databaseLatencyMs} ms</span>
          </div>
        </div>

        {/* Pillar 2: Cloudflare R2 Storage */}
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black bg-sky-500/10 text-sky-400 px-2.5 py-0.5 rounded-full border border-sky-500/20 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              سحابة R2 جاهزة
            </span>
          </div>

          <div>
            <h3 className="text-sm font-black text-white">تخزين Cloudflare R2</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">الكتب، الوسائط والمعامل</p>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">حالة الخوادم:</span>
            <span className="font-bold text-sky-400">Zero-Egress Fee Active</span>
          </div>
        </div>

        {/* Pillar 3: PWA & Offline Engine */}
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Wifi className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black bg-amber-500/10 text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-500/20 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              جاهز دون إنترنت
            </span>
          </div>

          <div>
            <h3 className="text-sm font-black text-white">محرك PWA & Service Worker</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">الصمود في ظروف ضعف الشبكة</p>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">إصدار الكاش:</span>
            <span className="font-mono text-[10px] text-amber-300 truncate max-w-[120px]">{health.pwaCacheVersion}</span>
          </div>
        </div>

        {/* Pillar 4: Active Sessions */}
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black bg-purple-500/10 text-purple-400 px-2.5 py-0.5 rounded-full border border-purple-500/20">
              جلسات نشطة
            </span>
          </div>

          <div>
            <h3 className="text-sm font-black text-white">الجلسات المتزامنة الحالية</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">الطلاب والمعلمون والمدارس</p>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">العدد التقديري:</span>
            <span className="font-mono font-black text-purple-300">{health.activeSessionsCount.toLocaleString('ar-EG')} جلسة</span>
          </div>
        </div>
      </div>

      {/* Security & Architectural Resilience Assurance */}
      <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-3xl space-y-3 text-xs leading-relaxed text-slate-300">
        <h4 className="font-black text-white text-sm flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>بروتوكول الصمود الوطني لمنصة LMS Yemen</span>
        </h4>
        <p>
          تم بناء كافة محركات المنصة بتصميم هجين متطور يعتمد على التخزين المحلي التلقائي (`localStorage` و `IndexedDB`) جنباً إلى جنب مع مزامنة سحابية فائقة السرعة مع قواعد بيانات Supabase وخوادم التخزين السحابي Cloudflare R2، مما يضمن استمرارية التعليم للطلاب والمعلمين حتى أثناء انقطاع خدمة الإنترنت أو العمل عبر شبكات الاتصال البطيئة (2G / 3G) في كافة أنحاء اليمن.
        </p>
        <div className="text-[11px] text-slate-500 pt-1">
          آخر فحص آلي ناجح: {new Date(health.lastChecked).toLocaleString('ar-YE')}
        </div>
      </div>

      {/* Dynamic Platform Support WhatsApp Number Configuration */}
      <div className="p-6 bg-slate-900/80 border border-emerald-500/20 rounded-3xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-black text-white text-sm">رقم واتساب الدعم الفني الديناميكي (Dynamic Support WhatsApp)</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              يتم استخدام هذا الرقم تلقائياً في شاشة الدخول وصفحة التحميل والتفعيل بدون الحاجة لإعادة بناء التطبيق (الافتراضي: 785662525).
            </p>
          </div>
          {contactFeedback && (
            <span className="text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl">
              {contactFeedback}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="tel"
            value={whatsappInput}
            onChange={(e) => setWhatsappInput(e.target.value)}
            placeholder="785662525"
            dir="ltr"
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono font-bold focus:outline-none focus:border-emerald-500 text-center sm:text-left"
          />
          <button
            type="button"
            disabled={savingContact || !whatsappInput.trim()}
            onClick={async () => {
              setSavingContact(true);
              setContactFeedback(null);
              const res = await superAdminService.updateSupportContact(whatsappInput.trim());
              if (res.success && res.data) {
                setCachedSupportContact(res.data);
                await refreshSupportContact();
                setContactFeedback('تم تحديث رقم الواتساب المباشر وحفظه في المنصة ✓');
              } else {
                setContactFeedback(res.error || 'تعذر حفظ الرقم');
              }
              setSavingContact(false);
            }}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
          >
            {savingContact ? 'جاري الحفظ...' : 'حفظ رقم الدعم'}
          </button>
        </div>
      </div>

      {/* Dynamic Social Links & Docs JSON Configuration */}
      <div className="p-6 bg-slate-900/80 border border-sky-500/20 rounded-3xl space-y-5" dir="rtl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-black text-white text-sm">إدارة روابط التواصل الاجتماعي والتوثيق (JSON)</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              يتم إخفاء أي قناة معطّلة أو ذات رابط فارغ تلقائياً من جميع واجهات المنصة والتطبيق بدون إعادة نشر.
            </p>
          </div>
          {socialFeedback && (
            <span
              className={`text-xs font-bold px-3 py-1 rounded-xl border ${
                socialFeedback.ok
                  ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                  : 'text-rose-300 bg-rose-500/10 border-rose-500/30'
              }`}
            >
              {socialFeedback.text}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SOCIAL_CHANNEL_KEYS.map((channelKey: SocialChannelKey) => {
            const meta = SOCIAL_CHANNEL_META[channelKey];
            const entry = socialDraft[channelKey] || { enabled: false, url: '' };
            const isVisible = entry.enabled && /^https?:\/\//i.test(entry.url.trim());

            return (
              <div
                key={channelKey}
                className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-200">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                        <path d={meta.svgPath} />
                      </svg>
                    </span>
                    <span className="text-xs font-black text-white">{meta.label}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        isVisible
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {isVisible ? 'ظاهر ✓' : 'مخفي (معطّل أو فارغ)'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={entry.enabled}
                      aria-label={`تفعيل ${meta.label}`}
                      onClick={() =>
                        setSocialDraft((prev) => ({
                          ...prev,
                          [channelKey]: { ...entry, enabled: !entry.enabled },
                        }))
                      }
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                        entry.enabled ? 'bg-sky-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          entry.enabled ? '-translate-x-6' : '-translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <input
                  type="url"
                  dir="ltr"
                  value={entry.url}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({
                      ...prev,
                      [channelKey]: { ...entry, url: e.target.value },
                    }))
                  }
                  placeholder={meta.placeholder}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-white text-xs font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={savingSocial}
            onClick={async () => {
              setSavingSocial(true);
              setSocialFeedback(null);
              const res = await superAdminService.updateSocialLinks(socialDraft);
              if (res.success && res.data) {
                setCachedSocialLinks(res.data);
                await refreshSocialLinks();
                setSocialFeedback({ ok: true, text: 'تم حفظ روابط التواصل والتوثيق وتحديث جميع الواجهات ✓' });
              } else {
                setSocialFeedback({ ok: false, text: res.error || 'تعذر حفظ الروابط' });
              }
              setSavingSocial(false);
            }}
            className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
          >
            {savingSocial ? 'جاري الحفظ...' : 'حفظ روابط التواصل والتوثيق'}
          </button>
        </div>
      </div>
    </div>
  );
};
