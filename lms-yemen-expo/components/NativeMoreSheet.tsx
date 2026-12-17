import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Linking,
  Platform,
  Switch,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  isRememberPasswordEnabled,
  setRememberPasswordEnabled,
} from '../services/nativeCredentialVault';

export const ANDROID_PACKAGE_ID = 'com.lmsyemen.expo';
const STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}&showAllReviews=true`;
const MARKET_URL = `market://details?id=${ANDROID_PACKAGE_ID}&showAllReviews=true`;
const SUPPORT_EMAIL = 'support@lms-yemen.com';
const WEBSITE_URL = 'https://lms-yemen.com';
const DOCS_URL = 'https://docs.lms-yemen.com';
const OFFICIAL_MOE_ELEARNING_URL = 'https://e-learning-moe.edu.ye/';
const OFFICIAL_MOE_PORTAL_URL = 'https://moe-ye.net';
const OFFICIAL_MOE_INFO_URL = 'https://moe-ye.org';
const STUDENT_OVERVIEW_VIDEO_URL = 'https://www.youtube.com/shorts/-J3NUxvFmq0';
const TEACHER_OVERVIEW_VIDEO_URL = 'https://www.youtube.com/shorts/Goe7SBu4Lvc';
const NON_AFFILIATION_DISCLAIMER_AR =
  'إخلاء مسؤولية: تطبيق «المدرسة الرقمية الذكية» منصة تعليمية تقنية مستقلة ومطورة بشكل خاص، لا يمثل وزارة التربية والتعليم أو أي جهة حكومية في الجمهورية اليمنية.';
const NON_AFFILIATION_DISCLAIMER_EN =
  'Smart Digital School is an independent educational app and does NOT represent the Ministry of Education or any government entity.';
const DEFAULT_WHATSAPP_URL =
  'https://wa.me/967785662525?text=' +
  encodeURIComponent('مرحباً، لدي استفسار بخصوص منصة المدرسة الرقمية الذكية');

export type SheetUserRole = 'student' | 'teacher' | 'parent' | 'admin' | 'guest';

interface SocialLinkConfigEntry {
  enabled: boolean;
  url: string;
  label?: string;
}

type SocialLinksMap = Record<string, SocialLinkConfigEntry>;

const DEFAULT_SOCIAL_LINKS: SocialLinksMap = {
  facebook: {
    enabled: true,
    label: 'فيسبوك',
    url: 'https://www.facebook.com/people/%D8%A7%D9%84%D9%85%D8%AF%D8%B1%D8%B3%D8%A9-%D8%A7%D9%84%D8%B1%D9%82%D9%85%D9%8A%D8%A9-%D8%A7%D9%84%D8%B0%D9%83%D9%8A%D8%A9-%D8%A7%D9%84%D9%8A%D9%85%D9%86-Smart-Digital-School/61595491291340/',
  },
  telegram: { enabled: true, label: 'تيليجرام', url: 'https://t.me/lms_yemen' },
  youtube: { enabled: true, label: 'يوتيوب', url: 'https://youtube.com/@lms-yemen' },
  whatsapp: { enabled: true, label: 'واتساب', url: DEFAULT_WHATSAPP_URL },
  x: { enabled: false, label: 'إكس', url: '' },
  instagram: { enabled: false, label: 'إنستغرام', url: '' },
  tiktok: { enabled: false, label: 'تيك توك', url: '' },
};

const SOCIAL_META: Record<string, { icon: string; fallbackLabel: string }> = {
  whatsapp: { icon: '💬', fallbackLabel: 'واتساب' },
  telegram: { icon: '✈️', fallbackLabel: 'تيليجرام' },
  facebook: { icon: '📘', fallbackLabel: 'فيسبوك' },
  youtube: { icon: '▶️', fallbackLabel: 'يوتيوب' },
  x: { icon: '𝕏', fallbackLabel: 'إكس' },
  instagram: { icon: '📷', fallbackLabel: 'إنستغرام' },
  tiktok: { icon: '🎵', fallbackLabel: 'تيك توك' },
  website: { icon: '🌐', fallbackLabel: 'الموقع' },
  docs: { icon: '📚', fallbackLabel: 'الدليل' },
};

const ROLE_ABOUT_COPY: Record<'student' | 'teacher' | 'parent', { badge: string; summary: string }> = {
  student: {
    badge: 'وضع الطالب',
    summary:
      'المدرسة الرقمية الذكية رفيقك اليومي للمنهج اليمني من الصف الأول حتى الثالث الثانوي، مع دروس تفاعلية، اختبارات ذكية، وتعلم يعمل حتى مع ضعف الإنترنت.',
  },
  teacher: {
    badge: 'وضع المعلم',
    summary:
      'بيئة متكاملة للمعلم لإعداد خطط الدروس والاختبارات الوزارية من بنك الأسئلة، وطباعة النماذج المعتمدة، وإدارة الفصول ومتابعة تقدم الطلاب.',
  },
  parent: {
    badge: 'وضع ولي الأمر',
    summary:
      'لوحة واضحة لولي الأمر لمتابعة التحصيل الدراسي لأبنائه، الحضور، نتائج الاختبارات، والتواصل المباشر مع المعلمين بأمان.',
  },
};

interface NativeMoreSheetProps {
  visible: boolean;
  onClose: () => void;
  onNavigateRoute?: (route: string) => void;
  appVersion?: string;
  userRole?: SheetUserRole;
  themeMode?: 'dark' | 'light';
}

export const NativeMoreSheet: React.FC<NativeMoreSheetProps> = ({
  visible,
  onClose,
  onNavigateRoute,
  appVersion = '1.0.16',
  userRole = 'student',
  themeMode = 'dark',
}) => {
  const [rememberPassword, setRememberPassword] = useState<boolean>(true);
  const [socialLinks, setSocialLinks] = useState<SocialLinksMap>(DEFAULT_SOCIAL_LINKS);
  const [selectedStars, setSelectedStars] = useState<number>(0);

  const isLight = themeMode === 'light';
  const palette = useMemo(
    () =>
      isLight
        ? {
            sheetBg: '#ffffff',
            cardBg: '#f8fafc',
            rowBg: '#f1f5f9',
            border: 'rgba(15, 23, 42, 0.12)',
            title: '#0f172a',
            text: '#1e293b',
            muted: '#64748b',
            accentText: '#0369a1',
            chipBg: '#e0f2fe',
            chipText: '#0369a1',
          }
        : {
            sheetBg: '#0b1220',
            cardBg: '#0f1b30',
            rowBg: 'rgba(15, 23, 42, 0.85)',
            border: 'rgba(56, 189, 248, 0.22)',
            title: '#f8fafc',
            text: '#e2e8f0',
            muted: '#94a3b8',
            accentText: '#7dd3fc',
            chipBg: 'rgba(2, 132, 199, 0.2)',
            chipText: '#7dd3fc',
          },
    [isLight]
  );

  const tap = useCallback(() => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  }, []);

  useEffect(() => {
    if (!visible) return;
    isRememberPasswordEnabled()
      .then(setRememberPassword)
      .catch(() => {});

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;

    fetch(`${WEBSITE_URL}/api/v1/config/social_links`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const incoming = data?.data || data?.links || data?.social_links || data;
        if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
          setSocialLinks((prev) => ({ ...prev, ...incoming }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      controller?.abort();
    };
  }, [visible]);

  const toggleRememberPassword = useCallback(
    async (next: boolean) => {
      setRememberPassword(next);
      tap();
      try {
        await setRememberPasswordEnabled(next);
      } catch {}
    },
    [tap]
  );

  const openUrl = useCallback(
    async (url: string) => {
      tap();
      try {
        await Linking.openURL(url);
      } catch {
        try {
          await Linking.openURL(WEBSITE_URL);
        } catch {}
      }
    },
    [tap]
  );

  /** Opens Google Play Store listing cleanly. Never gates Play access on star ratings or grants rewards. */
  const openPlayListing = useCallback(async () => {
    tap();
    if (Platform.OS === 'android') {
      try {
        await Linking.openURL(MARKET_URL);
        return;
      } catch {}
    }
    try {
      await Linking.openURL(STORE_URL);
    } catch {}
  }, [tap]);

  const openRoute = useCallback(
    (route: string) => {
      tap();
      if (onNavigateRoute) {
        onNavigateRoute(route);
        onClose();
      } else {
        openUrl(WEBSITE_URL + route);
      }
    },
    [onClose, onNavigateRoute, openUrl, tap]
  );

  const normalizedRole: 'student' | 'teacher' | 'parent' =
    userRole === 'teacher' ? 'teacher' : userRole === 'parent' ? 'parent' : 'student';
  const roleCopy = ROLE_ABOUT_COPY[normalizedRole];

  const activeSocialItems = useMemo(() => {
    return Object.entries(socialLinks)
      .filter(([, cfg]) => Boolean(cfg?.enabled && typeof cfg.url === 'string' && cfg.url.trim().length > 0))
      .map(([key, cfg]) => {
        const meta = SOCIAL_META[key] || { icon: '🔗', fallbackLabel: key };
        return {
          key,
          icon: meta.icon,
          label: cfg.label || meta.fallbackLabel,
          url: cfg.url.trim(),
        };
      });
  }, [socialLinks]);

  const whatsappContactUrl =
    (socialLinks.whatsapp?.enabled && socialLinks.whatsapp?.url?.trim()) || DEFAULT_WHATSAPP_URL;

  const legalRows = [
    { icon: '🔐', label: 'سياسة الخصوصية', route: '/privacy-policy' },
    { icon: '📜', label: 'شروط الاستخدام', route: '/terms' },
    { icon: '🗑️', label: 'حذف الحساب والبيانات', route: '/account-deletion' },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropTap} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: palette.sheetBg, borderColor: palette.border }]}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: palette.title }]}>عن المنصة والتقييم والتواصل</Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeTouchTarget}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="إغلاق"
            >
              <Text style={[styles.closeIcon, { color: palette.muted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* 1. About Us (Role-Aware: student / teacher / parent) + Non-Government Disclaimer & Official Sources */}
            <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.roleBadge, { backgroundColor: palette.chipBg }]}>
                  <Text style={[styles.roleBadgeText, { color: palette.chipText }]}>{roleCopy.badge}</Text>
                </View>
                <Text style={[styles.cardTitle, { color: palette.title }]}>عن المنصة</Text>
              </View>
              <Text style={[styles.cardBody, { color: palette.text }]}>{roleCopy.summary}</Text>

              <View
                style={[
                  styles.row,
                  {
                    backgroundColor: 'rgba(245, 158, 11, 0.10)',
                    borderColor: 'rgba(245, 158, 11, 0.35)',
                    marginTop: 10,
                    paddingVertical: 10,
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 4,
                  },
                ]}
              >
                <Text style={[styles.policyNote, { color: palette.text, textAlign: 'right' }]}>
                  {NON_AFFILIATION_DISCLAIMER_AR}
                </Text>
                <Text style={[styles.policyNote, { color: palette.muted, textAlign: 'left', alignSelf: 'stretch' }]}>
                  {NON_AFFILIATION_DISCLAIMER_EN}
                </Text>
              </View>

              {/* App Walkthrough Overview Videos (separate from material sources) */}
              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border, marginTop: 10 }]}
                onPress={() => openUrl(STUDENT_OVERVIEW_VIDEO_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>جولة الفيديو التعريفي للطالب</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>youtube.com/shorts/-J3NUxvFmq0</Text>
                </View>
                <Text style={styles.rowIcon}>🎬</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border, marginTop: 6 }]}
                onPress={() => openUrl(TEACHER_OVERVIEW_VIDEO_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>جولة الفيديو التعريفي للمعلم</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>youtube.com/shorts/Goe7SBu4Lvc</Text>
                </View>
                <Text style={styles.rowIcon}>🎥</Text>
              </TouchableOpacity>

              {/* Material Sources Attribution ONLY */}
              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border, marginTop: 10 }]}
                onPress={() => openUrl(OFFICIAL_MOE_ELEARNING_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>مصدر المواد: التعليم الإلكتروني (نطاق اليمن فقط)</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>https://e-learning-moe.edu.ye/</Text>
                </View>
                <Text style={styles.rowIcon}>🌐</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border, marginTop: 6 }]}
                onPress={() => openUrl(OFFICIAL_MOE_PORTAL_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>مصدر المناهج: وزارة التربية والتعليم اليمنية</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>https://moe-ye.net</Text>
                </View>
                <Text style={styles.rowIcon}>🏛️</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border, marginTop: 6 }]}
                onPress={() => openUrl(OFFICIAL_MOE_INFO_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>مصدر المعلومات والخدمات التربوية</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>https://moe-ye.org</Text>
                </View>
                <Text style={styles.rowIcon}>📖</Text>
              </TouchableOpacity>
            </View>

            {/* 2. Rate Us (5-Star Dialog Card — Play-policy compliant: no star gating, no rewards) */}
            <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <Text style={[styles.cardTitle, { color: palette.title }]}>قيّم التطبيق ⭐</Text>
              <Text style={[styles.cardBody, { color: palette.muted }]}>
                اختر تقييمك أو شاركنا رأيك على Google Play لمساعدة الطلاب والمعلمين في اليمن.
              </Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= selectedStars;
                  return (
                    <TouchableOpacity
                      key={star}
                      style={[
                        styles.starBtn,
                        {
                          backgroundColor: active ? 'rgba(245, 158, 11, 0.18)' : palette.rowBg,
                          borderColor: active ? '#f59e0b' : palette.border,
                        },
                      ]}
                      onPress={() => {
                        tap();
                        setSelectedStars(star);
                      }}
                      accessibilityLabel={`تقييم ${star} من 5`}
                    >
                      <Text style={[styles.starGlyph, { color: active ? '#f59e0b' : palette.muted }]}>
                        {active ? '★' : '☆'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {selectedStars > 0 && (
                <Text style={[styles.starHint, { color: palette.accentText }]}>
                  اخترت {selectedStars} من 5 نجوم — شكراً لمشاركتنا تجربتك!
                </Text>
              )}
              <TouchableOpacity style={styles.primaryBtn} onPress={openPlayListing} activeOpacity={0.85}>
                <Text style={styles.primaryBtnText}>قيّم التطبيق على Google Play</Text>
              </TouchableOpacity>
              <Text style={[styles.policyNote, { color: palette.muted }]}>
                التقييم اختياري بالكامل، ولا تُمنح نقاط أو مكافآت أو مزايا مقابل التقييم.
              </Text>
            </View>

            {/* 3. Contact Us & Documentation */}
            <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <Text style={[styles.cardTitle, { color: palette.title }]}>تواصل معنا</Text>
              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                onPress={() => openUrl(DOCS_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>دليل الاستخدام والتوثيق</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>docs.lms-yemen.com</Text>
                </View>
                <Text style={styles.rowIcon}>📚</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                onPress={() => openUrl(whatsappContactUrl)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>الدعم المباشر عبر واتساب</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>+967 785 662 525</Text>
                </View>
                <Text style={styles.rowIcon}>💬</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                onPress={() => openUrl(`mailto:${SUPPORT_EMAIL}`)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>البريد الإلكتروني الرسمي</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>{SUPPORT_EMAIL}</Text>
                </View>
                <Text style={styles.rowIcon}>✉️</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                onPress={() => openUrl(WEBSITE_URL)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>الموقع الرسمي</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>lms-yemen.com</Text>
                </View>
                <Text style={styles.rowIcon}>🌐</Text>
              </TouchableOpacity>

              {activeSocialItems.length > 0 && (
                <View style={styles.socialWrap}>
                  {activeSocialItems.map((item) => (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.socialPill, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                      onPress={() => openUrl(item.url)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.socialPillIcon}>{item.icon}</Text>
                      <Text style={[styles.socialPillLabel, { color: palette.text }]}>{item.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* 4. Settings */}
            <Text style={[styles.sectionTitle, { color: palette.accentText }]}>الإعدادات</Text>
            <View style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}>
              <Switch
                value={rememberPassword}
                onValueChange={(next) => toggleRememberPassword(next)}
                trackColor={{ false: '#64748b', true: '#0284c7' }}
                thumbColor="#f8fafc"
              />
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowLabel, { color: palette.text }]}>تذكر كلمة المرور</Text>
                <Text style={[styles.rowHint, { color: palette.muted }]}>
                  الدخول السريع بالضغط على الاسم · تُحفظ كلمة المرور مشفّرة على الجهاز
                </Text>
              </View>
              <Text style={styles.rowIcon}>🔑</Text>
            </View>

            {/* 5. Privacy & Legal */}
            <Text style={[styles.sectionTitle, { color: palette.accentText }]}>الخصوصية والحقوق</Text>
            {legalRows.map((row) => (
              <TouchableOpacity
                key={row.label}
                style={[styles.row, { backgroundColor: palette.rowBg, borderColor: palette.border }]}
                onPress={() => openRoute(row.route)}
                activeOpacity={0.75}
              >
                <Text style={[styles.rowChevron, { color: palette.muted }]}>‹</Text>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowLabel, { color: palette.text }]}>{row.label}</Text>
                </View>
                <Text style={styles.rowIcon}>{row.icon}</Text>
              </TouchableOpacity>
            ))}

            <View style={[styles.footer, { borderColor: palette.border }]}>
              <Text style={[styles.footerTitle, { color: palette.text }]}>المدرسة الرقمية الذكية — LMS Yemen</Text>
              <Text style={[styles.footerText, { color: palette.muted }]}>
                الإصدار {appVersion} · صُنع في اليمن · منصة تعليمية مجانية بلا إعلانات
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.6)', justifyContent: 'flex-end' },
  backdropTap: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '90%',
    borderTopWidth: 1,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
    marginBottom: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 16.5, fontWeight: 'bold', textAlign: 'right', flex: 1 },
  closeTouchTarget: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  closeIcon: { fontSize: 18, fontWeight: 'bold' },
  scrollContent: { paddingBottom: 28 },
  card: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleBadgeText: { fontSize: 11.5, fontWeight: 'bold' },
  cardTitle: { fontSize: 15.5, fontWeight: 'bold', textAlign: 'right', marginBottom: 4 },
  cardBody: { fontSize: 12.5, lineHeight: 20, textAlign: 'right', marginBottom: 10 },
  starsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  starBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlyph: { fontSize: 22 },
  starHint: { fontSize: 12, fontWeight: '600', textAlign: 'center', marginBottom: 10 },
  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
  policyNote: { fontSize: 11, lineHeight: 17, textAlign: 'right', marginTop: 8 },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: 'bold',
    textAlign: 'right',
    marginTop: 4,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  rowIcon: { fontSize: 17, marginLeft: 10 },
  rowTextWrap: { flex: 1, paddingHorizontal: 6 },
  rowLabel: { fontSize: 13.5, fontWeight: '600', textAlign: 'right' },
  rowHint: { fontSize: 11, marginTop: 2, textAlign: 'right' },
  rowChevron: { fontSize: 20, marginRight: 4 },
  socialWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  socialPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  socialPillIcon: { fontSize: 15 },
  socialPillLabel: { fontSize: 12.5, fontWeight: '600' },
  footer: { alignItems: 'center', marginTop: 10, paddingTop: 14, borderTopWidth: 1 },
  footerTitle: { fontSize: 12.5, fontWeight: 'bold', textAlign: 'center' },
  footerText: { fontSize: 11, marginTop: 4, textAlign: 'center' },
});
