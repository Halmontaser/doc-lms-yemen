import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureNotifications(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('lms-main', {
        name: 'LMS Yemen Main',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#38BDF8',
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function registerPushToken(userId?: string): Promise<string | null> {
  if (!Device.isDevice) return null;
  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (existing.status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      finalStatus = req.status;
    }
    if (finalStatus !== 'granted') return null;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: process.env.EXPO_PUBLIC_PROJECT_ID || '00000000-0000-0000-0000-000000000000' })).data;
    if (isSupabaseConfigured && userId) {
      await supabase!.from('push_tokens').upsert({ user_id: userId, token, platform: Platform.OS }, { onConflict: 'token' });
    }
    return token;
  } catch {
    return null;
  }
}

export async function scheduleLocalNotification(title: string, body: string, secondsFromNow: number = 5): Promise<string | null> {
  try {
    const granted = await Notifications.requestPermissionsAsync();
    if (granted.status !== 'granted') return null;
    const id = await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, priority: Notifications.AndroidNotificationPriority.HIGH },
      trigger: { seconds: Math.max(1, secondsFromNow), type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL },
    });
    return id;
  } catch {
    return null;
  }
}

export function scheduleQuizReminder() {
  return scheduleLocalNotification('تذكير: اختبار الوحدة', 'غداً اختبار الوحدة الثالثة فيزياء 10 — استعد جيداً.', 10);
}

export function scheduleLessonReminder() {
  return scheduleLocalNotification('متابعة التعلم', 'أكمل درس السرعة في الفيزياء اليوم وحافظ على إنجازك.', 15);
}
