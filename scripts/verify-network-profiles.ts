export type NetworkProfile = '2g_voice' | '3g_saver' | 'wifi_standard';

export const NETWORK_PROFILES: Record<NetworkProfile, {
  id: NetworkProfile;
  nameAr: string;
  nameEn: string;
  badge: string;
  dataUsage: string;
  savings: string;
  description: string;
}> = {
  '2g_voice': {
    id: '2g_voice',
    nameAr: 'صوت فقط (شبكات 2G الضعيفة)',
    nameEn: '2G Voice Only',
    badge: 'توفير 92%',
    dataUsage: '~8-12 MB / ساعة',
    savings: '92%',
    description: 'إلغاء الفيديو تماماً ليعمل الصوت بوضوح وسلاسة حتى مع أضعف تغطية اتصال في اليمن'
  },
  '3g_saver': {
    id: '3g_saver',
    nameAr: 'فيديو مخفف (باقات 3G/4G)',
    nameEn: '3G Data Saver (180p)',
    badge: 'توفير 80%',
    dataUsage: '~25-35 MB / ساعة',
    savings: '80%',
    description: 'دقة 180p خفيفة مع قصر البث على المتحدث النشط فقط لحفظ رصيد الباقة'
  },
  'wifi_standard': {
    id: 'wifi_standard',
    nameAr: 'جودة قياسية (WiFi / ألياف)',
    nameEn: 'Standard Video (360p)',
    badge: 'جودة قياسية',
    dataUsage: '~120-180 MB / ساعة',
    savings: '0%',
    description: 'بث فيديو متوازن بدقة 360p مع رؤية كافة الزملاء بشكل متزامن'
  }
};
