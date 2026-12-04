import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Check,
  Loader2,
  MessageSquare,
  Rocket,
  ShieldAlert,
  Smartphone,
  Users,
  RefreshCw,
} from 'lucide-react';
import { superAdminService } from '../../services/superAdminService';
import { copyTextToClipboard } from '../../lib/clipboard';

export const PlayReleaseControlTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [releaseStage, setReleaseStage] = useState<'closed_testing' | 'production'>('closed_testing');
  const [latestVersion, setLatestVersion] = useState('1.0.5');
  const [minVersion, setMinVersion] = useState('1.0.3');
  const [versionCode, setVersionCode] = useState(11);
  const [rolloutFraction, setRolloutFraction] = useState(1.0);
  const [forceUpdate, setForceUpdate] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ov, cfgRes] = await Promise.all([
        superAdminService.getPlayTestingOverview(),
        fetch('/api/v1/config/app_update_control').then(r => r.json()).catch(() => null),
      ]);
      if (ov) setOverview(ov);
      if (cfgRes?.data) {
        if (cfgRes.data.release_stage === 'production' || cfgRes.data.release_stage === 'closed_testing') {
          setReleaseStage(cfgRes.data.release_stage);
        }
        if (cfgRes.data.latest_version) setLatestVersion(cfgRes.data.latest_version);
        if (cfgRes.data.min_version) setMinVersion(cfgRes.data.min_version);
        if (typeof cfgRes.data.version_code === 'number') setVersionCode(cfgRes.data.version_code);
        if (typeof cfgRes.data.rollout_fraction === 'number') setRolloutFraction(cfgRes.data.rollout_fraction);
        if (typeof cfgRes.data.force_update === 'boolean') setForceUpdate(cfgRes.data.force_update);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setStatusMessage(null);
    const res = await superAdminService.updateAppUpdateControl({
      release_stage: releaseStage,
      latest_version: latestVersion.trim(),
      min_version: minVersion.trim(),
      version_code: Number(versionCode),
      rollout_fraction: Number(rolloutFraction),
      force_update: forceUpdate,
    });
    if (res.success) {
      setStatusMessage('تم تحديث إعدادات الإطلاق ومرحلة /download فورياً بدون إعادة بناء ✓');
      await loadData();
    } else {
      setStatusMessage(res.error || 'تعذر حفظ الإعدادات');
    }
    setSavingConfig(false);
  };

  const handleResolveFeedback = async (id: string) => {
    setResolvingId(id);
    const ok = await superAdminService.resolvePlayFeedback(id, latestVersion, 'fixed_in_release');
    if (ok) {
      await loadData();
    }
    setResolvingId(null);
  };

  const copyText = (key: string, text: string) => {
    copyTextToClipboard(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-2">
        <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
        <span className="text-xs font-bold">جارٍ تحميل بيانات المختبرين وجاهزية Google Play...</span>
      </div>
    );
  }

  const summary = overview?.summary || {
    activeTestersCount: 0,
    totalTestersCount: 0,
    daysElapsed: 0,
    daysRemaining: 14,
    bufferHealthy: false,
    meetsMinimumGate: false,
  };
  const testers = overview?.testers || [];
  const feedback = overview?.feedback || [];
  const questionnaire = overview?.questionnaire || { q1: '', q2: '', q3: '' };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Rocket className="w-5 h-5 text-amber-400" />
            <span>مركز الترقية لإنتاج Google Play (Closed Testing → Production)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            مراقبة شرط الـ 12–20 مختبراً لمدة 14 يوماً متواصلة، معالجة ملاحظات المختبرين، والتحكم المباشر في وضع صفحة التحميل.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-2xl text-xs font-bold flex items-center gap-1.5 border border-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 text-sky-400" />
          <span>تحديث البيانات</span>
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>المختبرون النشطون</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {summary.activeTestersCount} <span className="text-xs text-slate-400 font-bold">/ 20 هدف الأمان</span>
          </div>
          <div className={`text-[11px] font-bold ${summary.bufferHealthy ? 'text-emerald-400' : 'text-amber-400'}`}>
            {summary.bufferHealthy ? 'الهامش آمن فوق الحد الأدنى (12)' : 'يُنصح برفع العدد إلى 20+ لتفادي تصفير العداد'}
          </div>
        </div>

        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>عدّاد الـ 14 يوماً</span>
            <Smartphone className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {summary.daysElapsed} <span className="text-xs text-slate-400 font-bold">/ 14 يوماً</span>
          </div>
          <div className="text-[11px] text-slate-400 font-bold">
            {summary.daysRemaining === 0 ? 'مكتمل الزمن المطلوب ✓' : `متبقي ${summary.daysRemaining} يوماً`}
          </div>
        </div>

        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>ملاحظات المختبرين</span>
            <MessageSquare className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-white">{feedback.length}</div>
          <div className="text-[11px] text-purple-300 font-bold">
            معالجة في إصدار: {feedback.filter((f: any) => f.status === 'fixed_in_release').length}
          </div>
        </div>

        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>حالة التقديم لـ Production</span>
            {summary.meetsMinimumGate ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div className={`text-lg font-black ${summary.meetsMinimumGate ? 'text-emerald-400' : 'text-amber-300'}`}>
            {summary.meetsMinimumGate ? 'جاهز للتقديم ✓' : 'قيد الاستكمال'}
          </div>
          <div className="text-[11px] text-slate-400">الإصدار الحالي: v{latestVersion} (#{versionCode})</div>
        </div>
      </div>

      {/* Dynamic Release Control Config */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">التحكم الفوري في وضع التحميل والإصدار (`app_update_control`)</h3>
          {statusMessage && (
            <span className="text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl">
              {statusMessage}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">مرحلة الإطلاق في `/download`</label>
            <select
              value={releaseStage}
              onChange={e => setReleaseStage(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
            >
              <option value="closed_testing">الاختبار المغلق (Closed Testing)</option>
              <option value="production">الإنتاج العام (Google Play Production)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">أحدث إصدار (Latest)</label>
            <input
              type="text"
              value={latestVersion}
              onChange={e => setLatestVersion(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">الحد الأدنى (Min Version)</label>
            <input
              type="text"
              value={minVersion}
              onChange={e => setMinVersion(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Version Code</label>
            <input
              type="number"
              value={versionCode}
              onChange={e => setVersionCode(Number(e.target.value))}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">نسبة الطرح (Rollout)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="1"
              value={rolloutFraction}
              onChange={e => setRolloutFraction(Number(e.target.value))}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={forceUpdate}
              onChange={e => setForceUpdate(e.target.checked)}
              className="rounded border-slate-600"
            />
            <span>فرض التحديث الإلزامي داخل تطبيق الأندرويد</span>
          </label>

          <button
            type="button"
            disabled={savingConfig}
            onClick={handleSaveConfig}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
          >
            {savingConfig ? 'جاري الحفظ...' : 'حفظ ونشر الإعدادات'}
          </button>
        </div>
      </div>

      {/* Play Console Q1/Q2/Q3 Ready Answers */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-black text-white">إجابات استبيان Google Play Console الجاهزة (Apply for production)</h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {([
            ['q1', 'Q1: How did you recruit testers?', questionnaire.q1],
            ['q2', 'Q2: What feedback did you receive?', questionnaire.q2],
            ['q3', 'Q3: What changes did you make?', questionnaire.q3],
          ] as Array<[string, string, string]>).map(([k, title, val]) => (
            <div key={k} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-black text-sky-400 mb-2" dir="ltr">{title}</div>
                <p className="text-[11px] text-slate-300 whitespace-pre-line leading-relaxed" dir="ltr">{val}</p>
              </div>
              <button
                type="button"
                onClick={() => copyText(k, val)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedKey === k ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                <span>{copiedKey === k ? 'تم النسخ!' : 'نسخ الإجابة'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Feedback & Testers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
          <h4 className="text-sm font-black text-white">آخر ملاحظات المختبرين ({feedback.length})</h4>
          {feedback.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد ملاحظات مسجلة بعد.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {feedback.map((f: any) => (
                <div key={f.id} className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-sky-400">{f.category}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        f.status === 'fixed_in_release'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {f.status === 'fixed_in_release' ? `عولجت في v${f.resolved_in_version}` : 'قيد المراجعة'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{f.message}</p>
                  {f.status !== 'fixed_in_release' && (
                    <button
                      type="button"
                      disabled={resolvingId === f.id}
                      onClick={() => handleResolveFeedback(f.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {resolvingId === f.id ? 'جاري التحديث...' : `وسم كمحلولة في v${latestVersion}`}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
          <h4 className="text-sm font-black text-white">سجل المختبرين المسجلين ({testers.length})</h4>
          {testers.length === 0 ? (
            <p className="text-xs text-slate-500">لم يسجل مختبرون عبر بوابة الويب بعد.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {testers.map((t: any) => (
                <div
                  key={t.id}
                  className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{t.display_name || t.masked_email}</div>
                    <div className="text-[11px] text-slate-400">
                      {t.governorate || 'اليمن'} • {t.device_model || 'Android'} ({t.android_version || 'OS'})
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                    {t.masked_email}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
