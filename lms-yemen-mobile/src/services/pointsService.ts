export interface PointsRule {
  id: string;
  labelAr: string;
  points: number;
  kind: 'earn' | 'spend';
}

export const POINTS_RULES: PointsRule[] = [
  { id: 'lesson_completed', labelAr: 'إكمال درس', points: 15, kind: 'earn' },
  { id: 'lesson_mastered', labelAr: 'إتقان درس (100%)', points: 25, kind: 'earn' },
  { id: 'quiz_passed', labelAr: 'نجاح في اختبار (80%+)', points: 40, kind: 'earn' },
  { id: 'simulator_session', labelAr: 'جلسة محاكاة', points: 20, kind: 'earn' },
  { id: 'shared_resource', labelAr: 'مشاركة مورد تعليمي', points: 20, kind: 'earn' },
  { id: 'friend_invite', labelAr: 'دعوة صديق', points: 100, kind: 'earn' },
  { id: 'gated_lesson', labelAr: 'فتح درس مقفل', points: 20, kind: 'spend' },
  { id: 'almotahib_exam', labelAr: 'اختبار المتأهب الوزاري', points: 50, kind: 'spend' },
  { id: 'virtual_classroom', labelAr: 'الفصل الافتراضي', points: 100, kind: 'spend' },
  { id: 'book_solution', labelAr: 'كشف حلول الكتاب', points: 30, kind: 'spend' },
];

export const GRACE_PERIOD_START = new Date('2026-08-01T00:00:00Z');
export const GRACE_PERIOD_DAYS = 120;

export function isGracePeriodActive(now: Date = new Date()): boolean {
  const end = new Date(GRACE_PERIOD_START.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  return now.getTime() < end.getTime();
}

export function applyPoints(balance: number, ruleId: string): { ok: boolean; balance: number; message: string } {
  const rule = POINTS_RULES.find((r) => r.id === ruleId);
  if (!rule) return { ok: false, balance, message: 'قاعدة غير معروفة' };
  if (rule.kind === 'earn') return { ok: true, balance: balance + rule.points, message: `+${rule.points} نقطة · ${rule.labelAr}` };
  if (isGracePeriodActive()) return { ok: true, balance, message: 'الفترة الترويجية مفعّلة — لا خصم الآن.' };
  if (balance < rule.points) return { ok: false, balance, message: 'نقاطك غير كافية.' };
  return { ok: true, balance: balance - rule.points, message: `-${rule.points} نقطة · ${rule.labelAr}` };
}
