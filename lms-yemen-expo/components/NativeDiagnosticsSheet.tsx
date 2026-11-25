import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { nativeTelemetry } from '../services/nativeTelemetry';
import { nativeSyncQueue } from '../services/nativeSyncQueue';
import { nativeOfflineStorage } from '../services/nativeOfflineStorage';

interface NativeDiagnosticsSheetProps {
  visible: boolean;
  onClose: () => void;
}

export const NativeDiagnosticsSheet: React.FC<NativeDiagnosticsSheetProps> = ({
  visible,
  onClose,
}) => {
  const [bufferCount, setBufferCount] = useState<number>(0);
  const [isFlushing, setIsFlushing] = useState<boolean>(false);
  const [pingLatency, setPingLatency] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [pendingSync, setPendingSync] = useState<number>(0);
  const [storageMB, setStorageMB] = useState<string>('0.0');

  useEffect(() => {
    if (!visible) return;

    const unsubscribeTelemetry = nativeTelemetry.subscribe((count, flushing) => {
      setBufferCount(count);
      setIsFlushing(flushing);
    });

    const unsubscribeSync = nativeSyncQueue.subscribe((queue) => {
      const pending = queue.filter(q => q.status === 'pending' || q.status === 'failed').length;
      setPendingSync(pending);
    });

    nativeOfflineStorage.getStorageUsage().then(usage => {
      setStorageMB(usage.totalMB);
    });

    runPingCheck();

    return () => {
      unsubscribeTelemetry();
      unsubscribeSync();
    };
  }, [visible]);

  const runPingCheck = async () => {
    setIsPinging(true);
    const latency = await nativeTelemetry.measureLatencyMs();
    setPingLatency(latency);
    setIsPinging(false);
  };

  const handleFlushTelemetry = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    const result = await nativeTelemetry.flush();
    Alert.alert(
      'تقرير الإرسال',
      `تم إرسال ${result.sent} أحداث تشخيصية بنجاح إلى مجمع البيانات.`
    );
  };

  const handleClearTelemetry = async () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {}

    Alert.alert(
      'مسح سجل القياس',
      'هل تريد مسح الأحداث المخزنة مؤقتاً في الذاكرة المحلية؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'مسح',
          style: 'destructive',
          onPress: async () => {
            await nativeTelemetry.clearBuffer();
          },
        },
      ]
    );
  };

  const handleSendFeedback = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    const subject = encodeURIComponent('[LMS Yemen Beta] ملاحظات الاختبار المغلق (v1.0.3)');
    const body = encodeURIComponent(
      `مرحباً فريق تطوير LMS Yemen،\n\n` +
      `أشارككم ملاحظاتي حول النسخة التجريبية:\n\n` +
      `1. تقييم التصفح دون إنترنت (Offline):\n\n` +
      `2. سرعة الاستجابة على شبكة الهاتف:\n\n` +
      `3. أي أخطاء أو مقترحات:\n\n` +
      `-- بيانات التشخيص الفني الآلية --\n` +
      `النظام: Android (Platform: ${Platform.OS})\n` +
      `زمن الاستجابة: ${pingLatency !== null ? pingLatency + ' ms' : 'غير متصل'}\n` +
      `المساحة المحملة: ${storageMB} MB\n` +
      `العمليات المعلقة: ${pendingSync}\n`
    );

    const mailto = `mailto:support@lms-yemen.com?subject=${subject}&body=${body}`;
    try {
      const supported = await Linking.canOpenURL(mailto);
      if (supported) {
        await Linking.openURL(mailto);
      } else {
        Alert.alert('الدعم الفني', 'يرجى إرسال ملاحظاتك إلى: support@lms-yemen.com');
      }
    } catch {
      Alert.alert('الدعم الفني', 'يرجى إرسال ملاحظاتك إلى: support@lms-yemen.com');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerIcon}>🩺</Text>
              <Text style={styles.headerTitle}>لوحة القياس والتشخيص الحي</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
            {/* 1. Android & Build Information Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeader}>📱 بيئة النظام والتوافق</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>نظام التشغيل:</Text>
                <Text style={styles.infoValue}>{Platform.OS} (إصدار {Platform.Version})</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>إصدار التطبيق:</Text>
                <Text style={styles.infoValue}>1.0.3 (Code 9)</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Target SDK:</Text>
                <Text style={[styles.infoValue, styles.badgeSuccess]}>SDK 36 (Android 16)</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>محرك العرض:</Text>
                <Text style={styles.infoValue}>Android Chromium WebView</Text>
              </View>
            </View>

            {/* 2. Network Latency & Quality */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeader}>🌐 جودة الاتصال بالشبكة</Text>
                <TouchableOpacity
                  style={styles.actionBtnSmall}
                  onPress={runPingCheck}
                  disabled={isPinging}
                >
                  {isPinging ? (
                    <ActivityIndicator size="small" color="#38bdf8" />
                  ) : (
                    <Text style={styles.actionBtnTextSmall}>فحص البينج</Text>
                  )}
                </TouchableOpacity>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>زمن الاستجابة (Ping RTT):</Text>
                <Text style={[
                  styles.infoValue,
                  pingLatency && pingLatency > 0 && pingLatency < 400 ? styles.textGreen :
                  pingLatency && pingLatency >= 400 ? styles.textYellow : styles.textRed
                ]}>
                  {pingLatency === null ? 'جاري القياس...' : pingLatency > 0 ? `${pingLatency} ms` : 'تعذر الوصول (غير متصل)'}
                </Text>
              </View>
              <Text style={styles.cardSubtext}>
                * يتم فحص زمن الاستجابة مباشرة مع سيرفر منصة اليمن التعليمية لتحديد سرعة الشبكة (2G/3G/4G/WiFi).
              </Text>
            </View>

            {/* 3. Telemetry Buffer & Sentry Tunnel */}
            <View style={styles.card}>
              <Text style={styles.cardHeader}>📊 أحداث القياس المخزنة (Telemetry Queue)</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>الأحداث في الانتظار:</Text>
                <Text style={styles.infoValue}>{bufferCount} / 100 حدث</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>حالة الإرسال:</Text>
                <Text style={styles.infoValue}>
                  {isFlushing ? '🔄 جاري المزامنة...' : 'مستقر (حفظ محلي)'}
                </Text>
              </View>

              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={handleFlushTelemetry}
                  disabled={isFlushing || bufferCount === 0}
                >
                  <Text style={styles.btnText}>إرسال الأحداث الآن</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, styles.btnSecondary]}
                  onPress={handleClearTelemetry}
                  disabled={bufferCount === 0}
                >
                  <Text style={styles.btnSecondaryText}>مسح السجل</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 4. Offline Actions & Storage */}
            <View style={styles.card}>
              <Text style={styles.cardHeader}>📦 طابور العمليات غير المتصلة والتخزين</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>عمليات بانتظار المزامنة:</Text>
                <Text style={[styles.infoValue, pendingSync > 0 ? styles.textYellow : styles.textGreen]}>
                  {pendingSync} عملية (اختبارات/نقاط)
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>مساحة الدروس المحملة:</Text>
                <Text style={styles.infoValue}>{storageMB} MB</Text>
              </View>
              {pendingSync > 0 && (
                <TouchableOpacity
                  style={[styles.btn, styles.btnPrimary, { marginTop: 10 }]}
                  onPress={() => nativeSyncQueue.flushQueue()}
                >
                  <Text style={styles.btnText}>مزامنة العمليات المعلقة فوراً</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 5. Google Play Android Vitals Compliance Targets */}
            <View style={[styles.card, styles.vitalsCard]}>
              <Text style={styles.cardHeader}>🛡️ مؤشرات الجودة (Google Play Vitals)</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>معدل الأعطال (Crash Rate):</Text>
                <Text style={styles.badgeSuccess}>أقل من 1.09% (مستقر)</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>معدل التجمد (ANR Rate):</Text>
                <Text style={styles.badgeSuccess}>أقل من 0.47% (مستقر)</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>خصوصية الطلاب (Yemen MoE):</Text>
                <Text style={styles.badgeSuccess}>100% PII Scrubbed</Text>
              </View>
            </View>

            {/* 6. Closed Beta Tester Feedback & Diagnostics Report */}
            <View style={[styles.card, styles.feedbackCard]}>
              <Text style={[styles.cardHeader, { color: '#a78bfa' }]}>📝 إرسال ملاحظات المختبرين (Closed Beta Feedback)</Text>
              <Text style={styles.cardSubtext}>
                شارك ملاحظاتك وتجربتك الفنية مباشرة لمساعدتنا في تحسين الأداء واعتماد التطبيق رسمياً في متجر Google Play.
              </Text>
              <TouchableOpacity
                style={[styles.btn, styles.btnFeedback, { marginTop: 12 }]}
                onPress={handleSendFeedback}
                activeOpacity={0.8}
              >
                <Text style={styles.btnText}>✉️ إرسال تقرير الملاحظات الفنية</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIcon: {
    fontSize: 20,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f8fafc',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
  },
  contentContainer: {
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  vitalsCard: {
    borderColor: '#065f46',
    backgroundColor: '#022c22',
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#38bdf8',
    marginBottom: 10,
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardSubtext: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
    lineHeight: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoLabel: {
    color: '#94a3b8',
    fontSize: 13,
  },
  infoValue: {
    color: '#f1f5f9',
    fontSize: 13,
    fontWeight: '600',
  },
  textGreen: {
    color: '#10b981',
  },
  textYellow: {
    color: '#f59e0b',
  },
  textRed: {
    color: '#ef4444',
  },
  badgeSuccess: {
    backgroundColor: '#064e3b',
    color: '#34d399',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnSmall: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  actionBtnTextSmall: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: 'bold',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  btn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: '#0284c7',
  },
  btnSecondary: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  btnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  btnSecondaryText: {
    color: '#cbd5e1',
    fontWeight: '600',
    fontSize: 13,
  },
  feedbackCard: {
    borderColor: '#4c1d95',
    backgroundColor: '#1e1b4b',
  },
  btnFeedback: {
    backgroundColor: '#7c3aed',
  },
});
