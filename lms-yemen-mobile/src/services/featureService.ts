import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './apiClient';

const CACHE_KEY = 'lms_mobile_features_v2';

export interface FeatureInfo {
  id: string;
  nameAr: string;
  descriptionAr: string;
  icon: string;
  enabled: boolean;
  locked: boolean;
  hidden?: boolean;
  unlockCost: number;
  requiresSubscription: boolean;
  isCore: boolean;
  stateSource?: string;
}

export const FEATURES: FeatureInfo[] = [
  { id: 'student-tracking', nameAr: 'تتبع نشاط الطالب', descriptionAr: 'تتبع الجلسات والأنشطة عبر xAPI ومزامنتها مع لوحة الطالب وولي الأمر.', icon: '📈', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: true },
  { id: 'social-hub', nameAr: 'ملتقى الطلاب', descriptionAr: 'مجتمع طلابي تفاعلي لتبادل المذكرات والملخصات والأسئلة.', icon: '👥', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'chat', nameAr: 'المحادثات والتواصل', descriptionAr: 'محادثات مباشرة بين الطلاب والمعلمين وأولياء الأمور.', icon: '💬', enabled: true, locked: false, unlockCost: 1, requiresSubscription: true, isCore: false },
  { id: 'study-party', nameAr: 'غرف المذاكرة الجماعية', descriptionAr: 'غرف تركيز واستذكار جماعية بمؤقت بومودورو وصوت منخفض البيانات.', icon: '⏱️', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'deeptutor', nameAr: 'المعلم الذكي DeepTutor', descriptionAr: 'مساعد ذكي تفاعلي مرتبط بمنهج اليمن مع مسارات إتقان.', icon: '🧠', enabled: false, locked: true, unlockCost: 40, requiresSubscription: true, isCore: false },
  { id: 'classroom', nameAr: 'الفصول الافتراضية الذكية', descriptionAr: 'تشغيل مشاهد الفصل الافتراضي OpenMAIC داخل الدرس.', icon: '🏫', enabled: false, locked: true, unlockCost: 100, requiresSubscription: true, isCore: false },
  { id: 'almotahib', nameAr: 'بنك المتأهب', descriptionAr: 'بنك الاختبارات الوزارية والأتمتة الذكية لمراجعة الاختبارات النهائية.', icon: '🛡️', enabled: false, locked: true, unlockCost: 50, requiresSubscription: true, isCore: false },
  { id: 'book-solutions', nameAr: 'حلول الكتب النموذجية', descriptionAr: 'كشف الإجابات النموذجية والخطوات التفصيلية لأسئلة الكتاب المدرسي.', icon: '📘', enabled: false, locked: true, unlockCost: 30, requiresSubscription: true, isCore: false },
  { id: 'flashcards', nameAr: 'البطاقات التعليمية', descriptionAr: 'بطاقات المراجعة السريعة وتثبيت المفاهيم الأساسية.', icon: '🃏', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
  { id: 'contacts', nameAr: 'دليل جهات الاتصال والتواصل', descriptionAr: 'دليل جهات الاتصال والتواصل بين الطلاب والمعلمين وأولياء الأمور.', icon: '👥', enabled: true, locked: false, unlockCost: 0, requiresSubscription: false, isCore: false },
];

const FEATURE_EMOJI: Record<string, string> = {
  'student-tracking': '📈',
  'social-hub': '👥',
  chat: '💬',
  'study-party': '⏱️',
  deeptutor: '🧠',
  classroom: '🏫',
  almotahib: '🛡️',
  'book-solutions': '📘',
  flashcards: '🃏',
  contacts: '👥',
};

let liveFeaturesList: FeatureInfo[] = [...FEATURES];
let isGracePeriodLive = true;

export function getFeature(id: string): FeatureInfo | undefined {
  return liveFeaturesList.find((f) => f.id === id) || FEATURES.find((f) => f.id === id);
}

export function getSyncedFeatures(): FeatureInfo[] {
  return liveFeaturesList;
}

export function getLiveGracePeriod(): boolean {
  return isGracePeriodLive;
}

export async function syncFeaturesFromServer(): Promise<{ synced: boolean; count: number }> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.list) && parsed.list.length > 0) {
        liveFeaturesList = parsed.list;
      }
      if (typeof parsed?.grace === 'boolean') isGracePeriodLive = parsed.grace;
    }
  } catch {}

  const res = await apiRequest<any>('/api/features/resolved', { method: 'GET' });
  if (!res.ok || !res.data?.features) {
    return { synced: false, count: liveFeaturesList.length };
  }

  const map = res.data.features;
  const list: FeatureInfo[] = [];
  for (const key of Object.keys(map)) {
    const entry = map[key];
    const state = String(entry?.state || 'enabled');
    list.push({
      id: key,
      nameAr: String(entry?.nameAr || key),
      descriptionAr: String(entry?.descriptionAr || ''),
      icon: FEATURE_EMOJI[key] || '⭐',
      enabled: state === 'enabled' || Boolean(entry?.isCore),
      locked: !entry?.isCore && state === 'locked',
      hidden: !entry?.isCore && state === 'hidden',
      unlockCost: Number(entry?.unlockCost ?? 0),
      requiresSubscription: Boolean(entry?.requiresSubscription),
      isCore: Boolean(entry?.isCore),
      stateSource: String(entry?.stateSource || 'global'),
    });
  }

  if (list.length > 0) {
    liveFeaturesList = list;
    isGracePeriodLive = Boolean(res.data?.context?.isGracePeriodActive ?? true);
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ list, grace: isGracePeriodLive })).catch(() => {});
    return { synced: true, count: list.length };
  }

  return { synced: false, count: liveFeaturesList.length };
}

export function canAccessFeature(id: string, opts: { points: number; subscribed: boolean }): boolean {
  const feature = getFeature(id);
  if (!feature) return false;
  if (feature.isCore || (feature.enabled && !feature.locked)) return true;
  if (feature.requiresSubscription && opts.subscribed) return true;
  if (feature.unlockCost > 0 && opts.points >= feature.unlockCost) return true;
  return false;
}
