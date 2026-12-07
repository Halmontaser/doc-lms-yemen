import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  nativeOfflineStorage,
  type OfflineUnitMetadata,
  type CachedGradeCurriculum,
} from '../services/nativeOfflineStorage';

interface NativeOfflineSheetProps {
  visible: boolean;
  onClose: () => void;
  activeDownload?: {
    unitName: string;
    percent: number;
  } | null;
  onUnitDeleted?: (courseSlug: string, unitCode: string, lessonCode?: string) => void;
  onPagesDeleted?: (courseSlug: string, unitCode: string) => void;
  onClearAll?: () => void;
}

export const NativeOfflineSheet: React.FC<NativeOfflineSheetProps> = ({
  visible,
  onClose,
  activeDownload,
  onUnitDeleted,
  onPagesDeleted,
  onClearAll,
}) => {
  const [units, setUnits] = useState<OfflineUnitMetadata[]>([]);
  const [cachedGrades, setCachedGrades] = useState<CachedGradeCurriculum[]>([]);
  const [storageMB, setStorageMB] = useState('0.0');
  const [isLoading, setIsLoading] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    const list = await nativeOfflineStorage.listDownloadedUnits();
    const usage = await nativeOfflineStorage.getStorageUsage();
    const grades = await nativeOfflineStorage.listAllCachedGrades();
    setUnits(list);
    setStorageMB(usage.totalMB);
    setCachedGrades(grades);
    setIsLoading(false);
  };

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const handleDeleteUnit = (unit: OfflineUnitMetadata) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    const displayName = unit.singleLesson ? (unit.lessonName || unit.unitName) : unit.unitName;
    Alert.alert(
      unit.singleLesson ? 'حذف الدرس المحفوظ' : 'حذف الوحدة المحملة',
      `هل تريد بالتأكيد حذف ملفات "${displayName}" لتوفير المساحة؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            await nativeOfflineStorage.deleteUnit(unit.courseSlug, unit.unitCode, unit.lessonCode);
            onUnitDeleted?.(unit.courseSlug, unit.unitCode, unit.lessonCode);
            loadData();
          },
        },
      ]
    );
  };

  const handleDeletePagesOnly = (unit: OfflineUnitMetadata) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    Alert.alert(
      'حذف صفحات الكتاب فقط',
      `هل تريد حذف صفحات الكتاب المطبوعة لوحدة "${unit.unitName}" والإبقاء على محاكاة القاعة الافتراضية؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف الصفحات',
          style: 'destructive',
          onPress: async () => {
            await nativeOfflineStorage.deletePagesOnly(unit.courseSlug, unit.unitCode);
            onPagesDeleted?.(unit.courseSlug, unit.unitCode);
            loadData();
          },
        },
      ]
    );
  };

  const handleClearAll = () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {}

    Alert.alert(
      'مسح كافة المحتوى المحمل',
      'سيتم حذف جميع الدروس والملفات المحملة مسبقاً. يمكنك إعادة تحميل أي وحدة لاحقاً.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'مسح الكل',
          style: 'destructive',
          onPress: async () => {
            await nativeOfflineStorage.clearAll();
            onClearAll?.();
            loadData();
          },
        },
      ]
    );
  };

  const quotaPercent = Math.min(100, Math.round((parseFloat(storageMB) / 250) * 100));

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Handle bar */}
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
            <View style={styles.titleContainer}>
              <Text style={styles.sheetTitle}>إدارة المحتوى غير المتصل</Text>
              <Text style={styles.sheetSubtitle}>استذكار الدروس بدون استهلاك باقة الإنترنت</Text>
            </View>
          </View>

          {/* Storage Quota Card */}
          <View style={styles.quotaCard}>
            <View style={styles.quotaRow}>
              <Text style={styles.quotaValue}>{storageMB} ميجابايت مستخدمة</Text>
              <Text style={styles.quotaMax}>الحد الموصى به: 250 MB</Text>
            </View>
            <View style={styles.quotaBarBackground}>
              <View
                style={[
                  styles.quotaBarFill,
                  {
                    width: `${quotaPercent}%`,
                    backgroundColor: quotaPercent > 80 ? '#ef4444' : '#38bdf8',
                  },
                ]}
              />
            </View>
          </View>

          {/* Cached Grade Curriculums Card */}
          {cachedGrades.length > 0 && (
            <View style={styles.gradeCurriculumCard}>
              <View style={styles.gradeCurriculumHeader}>
                <Text style={styles.gradeCurriculumBadge}>جاهز أوفلاين ⚡</Text>
                <Text style={styles.gradeCurriculumTitle}>
                  {cachedGrades.map(g => g.grade === 'all' ? 'كافة المناهج' : `مناهج الصف ${g.grade}`).join(' • ')}
                </Text>
              </View>
              <Text style={styles.gradeCurriculumSubtitle}>
                تمت مزامنة هياكل {cachedGrades.reduce((acc, g) => acc + (g.courses?.length || 0), 0)} مقرر دراسي وأيقوناتها للتصفح الفوري.
              </Text>
            </View>
          )}

          {/* Active Download Indicator */}
          {activeDownload && (
            <View style={styles.downloadingCard}>
              <View style={styles.downloadingHeader}>
                <ActivityIndicator size="small" color="#38bdf8" />
                <Text style={styles.downloadingText}>
                  جاري تحميل: {activeDownload.unitName} ({activeDownload.percent}%)
                </Text>
              </View>
              <View style={styles.downloadProgressBarBg}>
                <View
                  style={[
                    styles.downloadProgressBarFill,
                    { width: `${activeDownload.percent}%` },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Units List */}
          <ScrollView style={styles.unitsList} contentContainerStyle={styles.unitsListContent}>
            {isLoading ? (
              <ActivityIndicator size="large" color="#38bdf8" style={styles.loader} />
            ) : units.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📦</Text>
                <Text style={styles.emptyTitle}>لا توجد دروس محفوظة حالياً</Text>
                <Text style={styles.emptySubtitle}>
                  يمكنك النقر على أيقونة التحميل بجانب أي درس لحفظه أوفلاين لمدة 24 ساعة (درس واحد يومياً لكل مادة).
                </Text>
              </View>
            ) : (
              units.map((unit) => {
                const hoursRemaining =
                  typeof unit.expiresAt === 'number'
                    ? Math.max(1, Math.ceil((unit.expiresAt - Date.now()) / (60 * 60 * 1000)))
                    : null;
                return (
                <View
                  key={`${unit.courseSlug}_${unit.unitCode}_${unit.lessonCode || 'unit'}`}
                  style={styles.unitCard}
                >
                  <View style={styles.unitActionsCol}>
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => handleDeleteUnit(unit)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                    {unit.hasPrintedPages && (
                      <TouchableOpacity
                        style={styles.deletePagesMiniBtn}
                        onPress={() => handleDeletePagesOnly(unit)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.deletePagesMiniText}>حذف الصفحات</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.unitInfo}>
                    <Text style={styles.unitTitle}>
                      {unit.singleLesson ? (unit.lessonName || unit.unitName) : unit.unitName}
                    </Text>
                    <Text style={styles.unitCourse}>
                      {unit.courseTitle}{unit.singleLesson ? ` • ${unit.unitName}` : ''}
                    </Text>
                    <Text style={styles.unitMeta}>
                      {unit.singleLesson ? 'درس محفوظ (24 ساعة)' : `${unit.lessonCount} دروس`} • {(unit.totalSizeBytes / (1024 * 1024)).toFixed(1)} MB
                    </Text>
                    <View style={styles.badgeRow}>
                      {unit.hasClassroomData !== false && (
                        <View style={styles.contentBadgePill}>
                          <Text style={styles.contentBadgeText}>🎓 قاعة افتراضية</Text>
                        </View>
                      )}
                      {unit.hasPrintedPages && (
                        <View style={[styles.contentBadgePill, styles.pagesBadgePill]}>
                          <Text style={[styles.contentBadgeText, styles.pagesBadgeText]}>📖 صفحات الكتاب</Text>
                        </View>
                      )}
                      {hoursRemaining !== null && (
                        <View style={[styles.contentBadgePill, { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.35)' }]}>
                          <Text style={[styles.contentBadgeText, { color: '#6ee7b7' }]}>⏳ متاح {hoursRemaining} ساعة</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
                );
              })
            )}
          </ScrollView>

          {/* Bottom Actions */}
          {units.length > 0 && (
            <View style={styles.footerRow}>
              <TouchableOpacity
                style={styles.clearAllButton}
                onPress={handleClearAll}
                activeOpacity={0.8}
              >
                <Text style={styles.clearAllText}>مسح كافة المحتوى المحمل</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.75)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#0a1628',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
    maxHeight: '85%',
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
  },
  handleBar: {
    width: 44,
    height: 4,
    backgroundColor: '#334155',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: 'bold',
  },
  titleContainer: {
    alignItems: 'flex-end',
  },
  sheetTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  sheetSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  quotaCard: {
    backgroundColor: '#0f172a',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  quotaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  quotaValue: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: 'bold',
  },
  quotaMax: {
    color: '#64748b',
    fontSize: 11,
  },
  quotaBarBackground: {
    height: 6,
    backgroundColor: '#1e293b',
    borderRadius: 3,
    overflow: 'hidden',
  },
  quotaBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  gradeCurriculumCard: {
    backgroundColor: '#0f172a',
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#059669',
  },
  gradeCurriculumHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  gradeCurriculumBadge: {
    backgroundColor: '#064e3b',
    color: '#34d399',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gradeCurriculumTitle: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: 'bold',
  },
  gradeCurriculumSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'right',
  },
  downloadingCard: {
    backgroundColor: '#0c4a6e',
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#0284c7',
  },
  downloadingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  downloadingText: {
    color: '#f0f9ff',
    fontSize: 12,
    fontWeight: '600',
  },
  downloadProgressBarBg: {
    height: 4,
    backgroundColor: '#082f49',
    borderRadius: 2,
    overflow: 'hidden',
  },
  downloadProgressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 2,
  },
  unitsList: {
    marginTop: 10,
    maxHeight: 320,
  },
  unitsListContent: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  loader: {
    marginVertical: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 10,
  },
  emptyTitle: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  unitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  deleteButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  deleteIcon: {
    fontSize: 16,
  },
  unitInfo: {
    flex: 1,
    alignItems: 'flex-end',
    marginRight: 10,
  },
  unitTitle: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  unitCourse: {
    color: '#38bdf8',
    fontSize: 11,
    marginTop: 2,
  },
  unitMeta: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 2,
  },
  unitActionsCol: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  deletePagesMiniBtn: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  deletePagesMiniText: {
    color: '#f87171',
    fontSize: 9,
    fontWeight: 'bold',
  },
  badgeRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  contentBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  contentBadgeText: {
    color: '#34d399',
    fontSize: 9,
    fontWeight: 'bold',
  },
  pagesBadgePill: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  pagesBadgeText: {
    color: '#38bdf8',
  },
  footerRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  clearAllButton: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  clearAllText: {
    color: '#f87171',
    fontSize: 13,
    fontWeight: '600',
  },
});
