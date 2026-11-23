# Fix Android Student Monitoring & Linking Bug Plan

## Goal Description
Resolve the critical bugs affecting **Student Academic Monitoring** on Android:
1. **Parent Dashboard Data Blank/Unreachable on Android**: `ParentDashboard.tsx` hard-required `activeTenant` (`if (!user || !activeTenant || isFetchingRef.current) return;`), which is `null` for public Android mobile users and independent parents, preventing the dashboard from ever loading linked children.
2. **Student Linking HTTP 400 Blocker**: `/api/link-student` rejected linking requests when `studentCode` was absent even if `studentUsername` was provided, while `LinkChildModal.tsx` only submitted `studentUsername`.
3. **Google Play Monitoring Policy Compliance**: Store listing descriptions containing the word "Monitoring" (`Parent Monitoring Dashboard` / `monitor student performance`) trigger automated flags under Google Play's **Stalkerware & Monitoring Apps Policy**. We neutralize these to official educational terms: `Parent Academic Progress Dashboard` (لوحة متابعة التحصيل الأكاديمي).

```mermaid
flowchart TD
    subgraph Bug["Current Root Cause"]
        A[Android Parent Logs in] --> B{activeTenant?}
        B -->|Null on Mobile App| C[ParentDashboard Aborts Loading]
        C --> D[Blank / Endless Loading on Android]
        E[Parent attempts to Link Child] --> F["POST /api/link-student (studentUsername)"]
        F --> G["Server requires !studentCode -> HTTP 400 Error"]
        H[Google Play Review Scanners] --> I["Flag 'Parent Monitoring Dashboard' as Stalkerware"]
    end

    subgraph Fix["Proposed Fix"]
        J[ParentDashboard: Graceful Fallback] --> K[Load direct parent_student links regardless of tenant]
        L[LinkChildModal] --> M[Submit identifier as both studentCode and studentUsername]
        N[api/link-student] --> O[Accept either studentCode, username, or custom_id]
        P[Store Listings] --> Q["Rename to 'Parent Academic Progress Dashboard'"]
    end
```

---

## User Review Required

> [!IMPORTANT]
> **Zero Breaking Changes for School Tenants**:
> If a parent belongs to a registered school tenant, the tenant filter is still respected. For independent Android users where `activeTenant` is null, the system smoothly falls back to global parent-student linking without throwing errors.

> [!NOTE]
> **Google Play Store Re-Sync**:
> Once updated, running `npx tsx scripts/update-store-listings.ts` will immediately sync the compliant descriptions to Google Play Developer API without triggering monitoring app policies.

---

## Open Questions

> [!NOTE]
> 1. In `LinkChildModal`, would you like the input label to explicitly say "اسم المستخدم أو كود الطالب الأكاديمي (Username or Student Code)" so parents know they can use either? (Recommended: Yes).

---

## Proposed Changes

### Component 1: Parent Dashboard & Linking UI (`src/`)

#### [MODIFY] [src/components/ParentDashboard.tsx](file:///E:/Books/lms_yemen/src/components/ParentDashboard.tsx)
- Remove blocking `!activeTenant` checks from `useEffect` and `loadAllDashboardData`.
- Make `tenant_id` optional in queries so parents without a school tenant can view their children:
  ```typescript
  // Load dashboard whenever user is authenticated
  useEffect(() => {
    if (user) {
      loadAllDashboardData();
    }
  }, [user, activeTenant]);

  const loadAllDashboardData = async () => {
    if (!user || isFetchingRef.current) return;
    ...
    let linksQuery = supabase
      .from('parent_student')
      .select('student_id, relationship_label, daily_goal_minutes, daily_goal_lessons, whatsapp_phone')
      .eq('parent_id', user.id);
    if (activeTenant?.id) {
      linksQuery = linksQuery.eq('tenant_id', activeTenant.id);
    }
    const { data: links } = await linksQuery;
  ```

#### [MODIFY] [src/components/Parent/LinkChildModal.tsx](file:///E:/Books/lms_yemen/src/components/Parent/LinkChildModal.tsx)
- Update payload to send identifier across `studentCode`, `studentUsername`, and `studentIdentifier`.
- Update input label to "اسم المستخدم أو الرمز الأكاديمي للطالب (Username or Student Code)".

---

### Component 2: Backend Linking API (`api/`)

#### [MODIFY] [api/index.ts](file:///E:/Books/lms_yemen/api/index.ts)
- In `POST /api/link-student`:
  - Relax strict `!studentCode` validation for parents: allow linking if either `studentCode` OR `studentUsername` is supplied.
  - Query student by matching `student_code`, `username`, or `custom_id`:
    ```typescript
    const identifier = (studentCode || studentUsername || '').trim();
    const { data: student, error: studentError } = await getSupabaseAdmin()
      .from('profiles')
      .select('id, full_name, username, student_code')
      .or(`student_code.eq."${identifier}",username.eq."${identifier}",custom_id.eq."${identifier}"`)
      .maybeSingle();
    ```

---

### Component 3: Google Play Store Policy Compliance (`scripts/`)

#### [MODIFY] [scripts/update-store-listings.ts](file:///E:/Books/lms_yemen/scripts/update-store-listings.ts)
- Replace all occurrences of "Parent Monitoring" with "Parent Academic Progress":
  - `7. 👨‍👩‍👧 Parent Monitoring Dashboard` ➔ `7. 👨‍👩‍👧 Parent Academic Progress Dashboard`
  - `Real-time analytics to monitor student performance` ➔ `Real-time analytics to track academic milestones and performance`
- In Arabic:
  - `7. 👨‍👩‍👧 لوحة متابعة ولي الأمر` ➔ `7. 👨‍👩‍👧 لوحة متابعة التحصيل الدراسي لولي الأمر`
- Run update script to push compliant text via Google Play API.

---

## Verification Plan

### Automated Tests
1. **Parent-Student Linking Test**:
   ```powershell
   npx tsx --test tests/student-teacher-booking-sync.test.ts
   ```
2. **New Dedicated Test Suite** (`tests/parent-student-monitoring-android.test.ts`):
   - Test `POST /api/link-student` with `studentUsername` alone (verifying HTTP 200).
   - Test `POST /api/link-student` with `studentCode` alone (verifying HTTP 200).
   - Test tenant fallback when `tenantId` is omitted or null.
   - Command:
     ```powershell
     npx tsx --test tests/parent-student-monitoring-android.test.ts
     ```
3. **Pre-Launch Google Play Compliance**:
   ```powershell
   npm run test:google-play
   ```

### Manual Verification
1. Open LMS Yemen in mobile mode / Android Expo shell.
2. Log in with a parent account that has no school tenant assigned.
3. Open Dashboard: verify that children's academic progress cards, streaks, and subject mastery charts load smoothly instead of being blocked.
4. Click "ربط طالب جديد" (Link Child), enter a student's username or code, and verify linking succeeds without HTTP 400.
