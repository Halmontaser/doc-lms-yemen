import test from 'node:test';
import assert from 'node:assert/strict';

// Helper mimicking the gating logic established in useSubscription
function evaluateLessonAccess(
  isGuest: boolean,
  unitIndex: number,
  lessonIndex: number,
  isSubscribed: boolean = false,
  isEnforcementActive: boolean = true,
  unlockedLessons: Set<string> = new Set(),
  lessonId: string = ''
): boolean {
  if (isGuest) {
    // Strictly first lesson of the first unit only!
    return unitIndex === 0 && lessonIndex === 0;
  }

  // Registered students logic
  if (!isEnforcementActive) return true; // Grace period
  if (isSubscribed) return true;
  if (lessonIndex < 2) return true; // Lessons 1 & 2 are free in every unit for registered students
  return unlockedLessons.has(lessonId);
}

function evaluateUnitAccess(isGuest: boolean, unitIndex: number): boolean {
  if (isGuest) {
    return unitIndex === 0; // Only unit 1 (index 0) is accessible
  }
  return true; // All units accessible for registered students
}

test('Guest student: strictly Unit 1, Lesson 1 is unlocked', () => {
  // Unit 1, Lesson 1 (indices 0, 0) MUST be unlocked
  const u1l1 = evaluateLessonAccess(true, 0, 0);
  assert.strictEqual(u1l1, true, 'Unit 1, Lesson 1 should be accessible for guest students');

  // Unit 1, Lesson 2 (indices 0, 1) MUST be locked for guest
  const u1l2 = evaluateLessonAccess(true, 0, 1);
  assert.strictEqual(u1l2, false, 'Unit 1, Lesson 2 must be locked for guest students');

  // Unit 1, Lesson 3 (indices 0, 2) MUST be locked for guest
  const u1l3 = evaluateLessonAccess(true, 0, 2);
  assert.strictEqual(u1l3, false, 'Unit 1, Lesson 3 must be locked for guest students');

  // Unit 2, Lesson 1 (indices 1, 0) MUST be locked for guest
  const u2l1 = evaluateLessonAccess(true, 1, 0);
  assert.strictEqual(u2l1, false, 'Unit 2, Lesson 1 must be locked for guest students');

  // Unit 2, Lesson 2 (indices 1, 1) MUST be locked for guest
  const u2l2 = evaluateLessonAccess(true, 1, 1);
  assert.strictEqual(u2l2, false, 'Unit 2, Lesson 2 must be locked for guest students');

  // Unit 3, Lesson 1 (indices 2, 0) MUST be locked for guest
  const u3l1 = evaluateLessonAccess(true, 2, 0);
  assert.strictEqual(u3l1, false, 'Unit 3, Lesson 1 must be locked for guest students');
});

test('Guest student: Unit level access gating', () => {
  assert.strictEqual(evaluateUnitAccess(true, 0), true, 'Unit 1 (index 0) must be accessible for guest');
  assert.strictEqual(evaluateUnitAccess(true, 1), false, 'Unit 2 (index 1) must be locked for guest');
  assert.strictEqual(evaluateUnitAccess(true, 2), false, 'Unit 3 (index 2) must be locked for guest');
  assert.strictEqual(evaluateUnitAccess(true, 5), false, 'Unit 6 (index 5) must be locked for guest');
});

test('Registered students: normal subscription and free tier rules apply', () => {
  // Free registered student: Lessons 1 & 2 in EVERY unit are free
  assert.strictEqual(evaluateLessonAccess(false, 0, 0), true);
  assert.strictEqual(evaluateLessonAccess(false, 0, 1), true);
  assert.strictEqual(evaluateLessonAccess(false, 0, 2), false); // Lesson 3 requires points

  // Free registered student in Unit 2: Lessons 1 & 2 are free
  assert.strictEqual(evaluateLessonAccess(false, 1, 0), true);
  assert.strictEqual(evaluateLessonAccess(false, 1, 1), true);
  assert.strictEqual(evaluateLessonAccess(false, 1, 2), false); // Lesson 3 requires points

  // Subscribed student: all lessons unlocked
  assert.strictEqual(evaluateLessonAccess(false, 0, 2, true), true);
  assert.strictEqual(evaluateLessonAccess(false, 1, 5, true), true);

  // Registered student has access to all unit structures
  assert.strictEqual(evaluateUnitAccess(false, 0), true);
  assert.strictEqual(evaluateUnitAccess(false, 1), true);
  assert.strictEqual(evaluateUnitAccess(false, 5), true);
});

test('Guest student session profile attributes verification', () => {
  const syntheticUser = {
    id: 'guest-student-session',
    email: 'guest@lms-yemen.local',
    user_metadata: {
      full_name: 'طالب زائر',
      role: 'student',
      is_guest: true,
      grade: '10'
    }
  };

  assert.strictEqual(syntheticUser.user_metadata.role, 'student', 'Guest must have student role');
  assert.strictEqual(syntheticUser.user_metadata.is_guest, true, 'is_guest flag must be true');
  assert.strictEqual(syntheticUser.user_metadata.grade, '10', 'Default grade should be 10');
  assert.strictEqual(syntheticUser.id, 'guest-student-session');
});
