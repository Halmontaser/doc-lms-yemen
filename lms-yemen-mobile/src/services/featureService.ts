import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './apiClient';

const CACHE_KEY = 'lms_mobile_features_v1';

export interface FeatureInfo {
  id: string;
  nameAr: string;
  descriptionAr: string;
  icon: string;
  enabled: boolean;
  locked: boolean;
  unlockCost: number;
  requiresSubscription: boolean;
  isCore: boolean;
}

export const FEATURES: FeatureInfo[] = [
  { id: 'student-tracking', nameAr: 'تتبع نشاط الطالب', descriptionAr: 'تتبع الجلسات والأنشطة عبر xAPI ومزامنتها مع لوحة الطالب وولي الأمر.', icon: '📈', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: true },
  { id: 'social-hub', nameAr: 'ملتقى الطلاب', descriptionAr: 'مجتمع طلابي تفاعلي لتبادل المذكرات والملخصات والأسئلة.', icon: '👥', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'chat', nameAr: 'المحادثات والتواصل', descriptionAr: 'محادثات مباشرة بين الطلاب والمعلمين وأولياء الأمور.', icon: '💬', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'study-party', nameAr: 'غرف المذاكرة الجماعية', descriptionAr: 'غرف تركيز واستذكار جماعية بمؤقت بومودورو وصوت منخفض البيانات.', icon: '⏱️', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'deeptutor', nameAr: 'المعلم الذكي DeepTutor', descriptionAr: 'مساعد ذكي تفاعلي مرتبط بمنهج اليمن مع مسارات إتقان.', icon: '🧠', enabled: false, locked: true, unlockCost: 0, requiresSubscription: true, isCore: false },
  { id: 'classroom', nameAr: 'الفصول الافتراضية الذكية', descriptionAr: 'تشغيل مشاهد الفصل الافتراضي OpenMAIC داخل الدرس.', icon: '🏫', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: true },
  { id: 'simulators', nameAr: 'المعامل والمحاكاة', descriptionAr: 'محاكاة تفاعلية PhET ومعامل افتراضية للعلوم والرياضيات.', icon: '🔬', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
];

let liveFeatureOverrides: Record<string, { enabled?: boolean; locked?: boolean; hidden?: boolean }> = {};

export function getFeature(id: string): FeatureInfo | undefined {
  const base = FEATURES.find((f) => f.id === id);
  if (!base) return undefined;
  const ov = liveFeatureOverrides[id];
  if (!ov) return base;
  return {
    ...base,
    enabled: base.isCore ? true : ov.enabled ?? base.enabled,
    locked: base.isCore ? false : ov.locked ?? base.locked,
  };
}

export function getSyncedFeatures(): FeatureInfo[] {
  return FEATURES.map((f) => getFeature(f.id) || f);
}

export async function syncFeaturesFromServer(): Promise<{ synced: boolean; count: number }> {
  // Hydrate cache first
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) liveFeatureOverrides = JSON.parse(raw);
  } catch {}

  const res = await apiRequest<any>('/api/features/resolved', { method: 'GET' });
  if (!res.ok || !res.data?.features) {
    return { synced: false, count: Object.keys(liveFeatureOverrides).length };
  }

  const next: Record<string, { enabled?: boolean; locked?: boolean; hidden?: boolean }> = {};
  const map = res.data.features;
  for (const key of Object.keys(map)) {
    const entry = map[key];
    next[key] = {
      enabled: entry?.isEnabled !== false && entry?.state !== 'hidden',
      locked: Boolean(entry?.isLocked || entry?.state === 'locked'),
      hidden: Boolean(entry?.isHidden || entry?.state === 'hidden'),
    };
  }
  liveFeatureOverrides = next;
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => {});
  return { synced: true, count: Object.keys(next).length };
}

export function canAccessFeature(id: string, opts: { points: number; subscribed: boolean }): boolean {
  const feature = getFeature(id);
  if (!feature) return false;
  if (feature.isCore || (feature.enabled && !feature.locked)) return true;
  if (feature.requiresSubscription && opts.subscribed) return true;
  if (feature.unlockCost > 0 && opts.points >= feature.unlockCost) return true;
  return false;
}
