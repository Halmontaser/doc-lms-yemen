import type { ResolvedFeaturesMap } from './types';

export type LessonListDensity = 'minimal_one_line' | 'detailed';
export type MobileActivityLayout = 'grid_2col' | 'compact_list';
export type AnimationsMode = 'full' | 'reduced' | 'off';
export type DeepTutorMobilePlacement = 'floating' | 'header' | 'hidden';
export type AnnouncementVariant = 'info' | 'warning' | 'success';
export type UiTargetRole = 'student' | 'teacher' | 'parent';

export interface AnnouncementBannerConfig {
  enabled: boolean;
  textAr: string;
  variant: AnnouncementVariant;
}

export interface UiSettingsCore {
  lessonListDensity: LessonListDensity;
  activityLayoutMobile: MobileActivityLayout;
  animationsMode: AnimationsMode;
  deeptutorMobilePlacement: DeepTutorMobilePlacement;
  showCourseGridModalityIcons: boolean;
  showGuestBannerOnMobile: boolean;
  offlineDailyLessonLimit: number;
  announcementBanner: AnnouncementBannerConfig;
}

export type UiSettingKey = keyof UiSettingsCore;

export interface UiSettingsSchema extends UiSettingsCore {
  roleOverrides?: Partial<Record<UiTargetRole, Partial<UiSettingsCore>>>;
}

/**
 * Restricted per-user UI preferences (explicitly excludes privilege/plan keys & global announcements).
 */
export interface UserUiMetadataPayload {
  lessonListDensity?: LessonListDensity;
  activityLayoutMobile?: MobileActivityLayout;
  animationsMode?: AnimationsMode;
  deeptutorMobilePlacement?: DeepTutorMobilePlacement;
  ui_settings_version?: number;
}

export interface FeatureConfigSyncSnapshot {
  version: string;
  updatedAt: string;
  features: ResolvedFeaturesMap;
  uiSettings: UiSettingsCore;
  globalUiSettings: UiSettingsSchema;
  userMetadata: UserUiMetadataPayload;
  source: 'api' | 'realtime' | 'cache' | 'default';
}

export interface AdminUiSettingsDraftState {
  published: UiSettingsSchema;
  draft: Partial<UiSettingsSchema>;
  hasDraft: boolean;
  publishedUpdatedAt: string | null;
  draftUpdatedAt: string | null;
}

export const DEFAULT_UI_SETTINGS: UiSettingsSchema = {
  lessonListDensity: 'minimal_one_line',
  activityLayoutMobile: 'grid_2col',
  animationsMode: 'reduced',
  deeptutorMobilePlacement: 'floating',
  showCourseGridModalityIcons: false,
  showGuestBannerOnMobile: false,
  offlineDailyLessonLimit: 1,
  announcementBanner: {
    enabled: false,
    textAr: '',
    variant: 'info',
  },
  roleOverrides: {},
};

const VALID_DENSITIES = new Set<LessonListDensity>(['minimal_one_line', 'detailed']);
const VALID_MOBILE_LAYOUTS = new Set<MobileActivityLayout>(['grid_2col', 'compact_list']);
const VALID_ANIMATIONS = new Set<AnimationsMode>(['full', 'reduced', 'off']);
const VALID_DEEPTUTOR_PLACEMENTS = new Set<DeepTutorMobilePlacement>(['floating', 'header', 'hidden']);
const VALID_BANNER_VARIANTS = new Set<AnnouncementVariant>(['info', 'warning', 'success']);
const VALID_ROLES = new Set<UiTargetRole>(['student', 'teacher', 'parent']);

export const FORBIDDEN_USER_META_KEYS = new Set([
  'role',
  'is_super_admin',
  'is_pioneer',
  'plan_id',
  'planId',
  'permissions',
  'entitlements',
  'unlockedFeatures',
]);

export function sanitizeUiCorePatch(raw: any): Partial<UiSettingsCore> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<UiSettingsCore> = {};

  if (VALID_DENSITIES.has(raw.lessonListDensity)) {
    out.lessonListDensity = raw.lessonListDensity;
  }
  if (VALID_MOBILE_LAYOUTS.has(raw.activityLayoutMobile)) {
    out.activityLayoutMobile = raw.activityLayoutMobile;
  }
  if (VALID_ANIMATIONS.has(raw.animationsMode)) {
    out.animationsMode = raw.animationsMode;
  }
  if (VALID_DEEPTUTOR_PLACEMENTS.has(raw.deeptutorMobilePlacement)) {
    out.deeptutorMobilePlacement = raw.deeptutorMobilePlacement;
  }
  if (typeof raw.showCourseGridModalityIcons === 'boolean') {
    out.showCourseGridModalityIcons = raw.showCourseGridModalityIcons;
  }
  if (typeof raw.showGuestBannerOnMobile === 'boolean') {
    out.showGuestBannerOnMobile = raw.showGuestBannerOnMobile;
  }
  if (raw.offlineDailyLessonLimit !== undefined && raw.offlineDailyLessonLimit !== null) {
    const parsed = Math.floor(Number(raw.offlineDailyLessonLimit));
    if (Number.isFinite(parsed)) {
      out.offlineDailyLessonLimit = Math.min(20, Math.max(0, parsed));
    }
  }
  if (raw.announcementBanner && typeof raw.announcementBanner === 'object') {
    const variant = VALID_BANNER_VARIANTS.has(raw.announcementBanner.variant)
      ? raw.announcementBanner.variant
      : 'info';
    out.announcementBanner = {
      enabled: Boolean(raw.announcementBanner.enabled),
      textAr: String(raw.announcementBanner.textAr || '').trim().slice(0, 280),
      variant,
    };
  }
  return out;
}

export function sanitizeUiSettingsSchema(raw: any): UiSettingsSchema {
  const core = sanitizeUiCorePatch(raw);
  const roleOverrides: Partial<Record<UiTargetRole, Partial<UiSettingsCore>>> = {};
  if (raw?.roleOverrides && typeof raw.roleOverrides === 'object') {
    for (const [roleKey, rolePatch] of Object.entries(raw.roleOverrides)) {
      if (VALID_ROLES.has(roleKey as UiTargetRole)) {
        const sanitized = sanitizeUiCorePatch(rolePatch);
        if (Object.keys(sanitized).length > 0) {
          roleOverrides[roleKey as UiTargetRole] = sanitized;
        }
      }
    }
  }
  return {
    ...DEFAULT_UI_SETTINGS,
    ...core,
    announcementBanner: {
      ...DEFAULT_UI_SETTINGS.announcementBanner,
      ...(core.announcementBanner || {}),
    },
    roleOverrides,
  };
}

export function sanitizeUserUiMetadataPatch(raw: any): UserUiMetadataPayload {
  if (!raw || typeof raw !== 'object') return {};
  const core = sanitizeUiCorePatch(raw);
  const out: UserUiMetadataPayload = {};
  if (core.lessonListDensity) out.lessonListDensity = core.lessonListDensity;
  if (core.activityLayoutMobile) out.activityLayoutMobile = core.activityLayoutMobile;
  if (core.animationsMode) out.animationsMode = core.animationsMode;
  if (core.deeptutorMobilePlacement) out.deeptutorMobilePlacement = core.deeptutorMobilePlacement;
  if (typeof raw.ui_settings_version === 'number' && Number.isFinite(raw.ui_settings_version)) {
    out.ui_settings_version = Math.max(0, Math.floor(raw.ui_settings_version));
  }
  return out;
}

export function hasForbiddenUserMetadataKeys(raw: any): boolean {
  if (!raw || typeof raw !== 'object') return false;
  return Object.keys(raw).some((k) => FORBIDDEN_USER_META_KEYS.has(k));
}

export function extractCoreSettings(schema: UiSettingsSchema): UiSettingsCore {
  const {
    lessonListDensity,
    activityLayoutMobile,
    animationsMode,
    deeptutorMobilePlacement,
    showCourseGridModalityIcons,
    showGuestBannerOnMobile,
    offlineDailyLessonLimit,
    announcementBanner,
  } = schema;
  return {
    lessonListDensity,
    activityLayoutMobile,
    animationsMode,
    deeptutorMobilePlacement,
    showCourseGridModalityIcons,
    showGuestBannerOnMobile,
    offlineDailyLessonLimit,
    announcementBanner,
  };
}

export function resolveEffectiveUiSettings(
  globalSettings: UiSettingsSchema = DEFAULT_UI_SETTINGS,
  userRole?: string | null,
  userMeta?: UserUiMetadataPayload | null,
  localOverrides?: Partial<UiSettingsCore> | null
): UiSettingsCore {
  const base = extractCoreSettings(globalSettings);
  const normRole = String(userRole || 'student').toLowerCase() as UiTargetRole;
  const rolePatch = VALID_ROLES.has(normRole) ? globalSettings.roleOverrides?.[normRole] || {} : {};
  const safeUserMeta = sanitizeUserUiMetadataPatch(userMeta);
  const safeLocal = sanitizeUiCorePatch(localOverrides);

  return {
    ...base,
    ...rolePatch,
    ...safeUserMeta,
    ...safeLocal,
    announcementBanner: {
      ...base.announcementBanner,
      ...(rolePatch.announcementBanner || {}),
      ...(safeLocal.announcementBanner || {}),
    },
  };
}

/**
 * Deterministic lightweight hash (works in both Node & Browser without Node crypto dependency).
 */
export function computeDeterministicConfigVersion(parts: Array<string | number | null | undefined>): string {
  const raw = parts.map((p) => String(p ?? '')).join('|');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `cfg-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
}
