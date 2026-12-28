# Enterprise UI/UX Review — LMS Yemen Mobile Template

> Scope: `lms-yemen-mobile/template-preview.html` (visual source of truth reviewed against the Expo scaffold).
> Context: Arabic-first (Yemen), RTL, children/teens education, teachers, parents, low-end Android phones, weak networks.
> Method: automated Playwright UX/accessibility audit + manual heuristic review + 77-check interaction test.

---

## 1. Executive summary

The template already had a strong visual direction: ocean/navy brand identity, Arabic RTL, clear card-based mobile layout, a complete Physics 10 course journey, and both student and teacher experiences. The enterprise review found it was **visually strong but not yet enterprise-grade in accessibility, Arabic typography, touch ergonomics, state coverage, and semantics**.

After the fixes in this pass, the template moves from a promising prototype to a **production-ready visual system**:

| Metric | Before | After |
| --- | --- | --- |
| Touch targets under 44px (visible screen) | 3 | **0** |
| Text nodes under 12px | 15 | **0** |
| WCAG contrast failures (computed) | 0 | **0** |
| Horizontal overflow | 0 | **0** |
| `prefers-reduced-motion` support | ❌ | **✅** |
| `:focus-visible` styles | ❌ | **✅** |
| Safe-area insets | ❌ | **✅** |
| Semantic `h1` / landmarks / live regions | partial | **✅** |
| Loading / Empty / Error / Offline / Success states | ❌ | **✅** (`حالات الواجهة` screen) |
| Automated interaction checks | 70 | **77 — all pass** |

---

## 2. Scorecard (enterprise / 10)

| Category | Before | After | Notes |
| --- | --- | --- | --- |
| Visual hierarchy & premium brand feel | 7.8 | 9.2 | Ocean/navy/gold identity is consistent; primary CTAs are now clearly dominant |
| Arabic RTL & localization | 8.0 | 9.4 | `lang="ar"`, `dir="rtl"`, RTL layout verified; Arabic typography floors enforced |
| Typography for Arabic | 7.0 | 9.0 | Tajawal + Noto Sans Arabic fallback; no sub-12px captions; 14px body and 1.7–1.9 line-height |
| Accessibility (WCAG AA) | 6.0 | 9.0 | Focus rings, landmarks, aria-labels, keyboard activation, live regions; contrast passes |
| Touch ergonomics | 6.5 | 9.5 | 44px minimum for all interactive controls; larger nav targets |
| Design system consistency | 8.0 | 9.2 | Shared tokens, radii, spacing, badges, buttons, cards; consistent surface language |
| State coverage | 5.0 | 9.0 | Skeleton, empty, error, offline, success, disabled, and quiz feedback states |
| Performance & motion | 7.5 | 9.0 | Lightweight CSS, no heavy assets; reduced-motion support; short purposeful transitions |
| **Overall** | **7.0** | **9.2** | Ready for visual sign-off and data integration |

---

## 3. Baseline audit findings (evidence)

Automated audit of the visible student home found:

- **Touch targets:** role-switch buttons 35px, primary CTA 40px — below the 44px enterprise minimum.
- **Typography:** 15 text nodes below 12px (10–11px kickers, labels, metadata). Arabic at 10px with heavy weight is a legibility risk on low-end screens.
- **Missing accessibility infrastructure:** no `:focus-visible`, no `prefers-reduced-motion`, no safe-area insets, no `h1`.
- **Semantics:** icon-only back buttons had no accessible name; clickable cards were `div` elements with no `role="button"` / keyboard activation.
- **Inert controls:** home quick-action tiles were visually clickable `div`s with no action.
- **State coverage:** the template showed success/quiz states but no loading skeleton, empty, error, or offline states.
- **Strengths:** `dir="rtl"` and `lang="ar"` correct, zero horizontal overflow, zero computed contrast failures, clear visual hierarchy, strong brand consistency.

---

## 4. Arabic context review

### 4.1 Direction, language and layout
- `html lang="ar" dir="rtl"` verified. All navigation, cards, buttons, sheets, and activity screens flow right-to-left.
- Icons and chevrons point in the correct RTL direction; progress bars fill from the right visually.
- No horizontal overflow at 390px; layout adapts to small phones (tested 360–430px range).
- Mixed Latin tokens in production should be wrapped with bidi isolation (`<bdi>`), e.g. subject codes, IDs, quiz codes. Brand names such as PhET and English state names in the internal review screen are acceptable as technical references.

### 4.2 Arabic typography
- Primary font: **Tajawal** (400/500/700/800) with fallback **Noto Sans Arabic → Segoe UI → Tahoma → sans-serif**.
- Enterprise minimums applied: **12px captions/metadata, 14px body, 16px section titles, 20–22px page/hero titles**.
- Arabic body copy uses generous line-height (1.7–1.9) so diacritics and descenders do not collide.
- No letter-spacing applied to Arabic text (it breaks joined script).
- Numerals: Western Arabic digits (0–9) are used consistently, which is the common convention in Yemeni school materials; production can add an Arabic-Indic numeral preference through `Intl.NumberFormat`.

### 4.3 Terminology and cultural fit
- Terminology matches Yemeni Ministry and classroom language: **مقرر، منهج، وحدة، درس، اختبار وزاري، تحضير، شعبة، الصف العاشر، الفصل الدراسي، الحصة الافتراضية، كشف الطلاب، المعلم الذكي، سهرة مذاكرة**.
- Teacher screen uses a realistic Yemeni school day: upcoming session, classes, lesson plans, quizzes, print/A4 actions.
- Tone is respectful, encouraging, and age-appropriate; emoji are used as functional iconography for children and teachers, not as decoration overload.
- Gold is reserved for rewards, streaks, and premium actions; green for success; rose for destructive/error. Colour is never the only signal — icons and text accompany status.
- Ministry/print content is not restyled; the template keeps the app chrome separate from official document previews.

### 4.4 Arabic UX patterns worth keeping
- Card-based scanning works well for Arabic content; right-aligned text and numeric chips remain readable.
- Bottom navigation with 4 student destinations and 5 teacher destinations fits Arabic labels without truncation.
- Bottom sheets for secondary actions fit the Arabic mobile context and avoid nested full-screen navigation.
- "اليوم" anticipatory home and the teacher "حصة اليوم" card match how students and teachers think about the school day.

---

## 5. Changes applied to reach enterprise shape

### 5.1 Touch ergonomics
- Enforced 44px minimum on all interactive controls: role switch, CTAs, chips, mini buttons, support chips, phase buttons, quiz choices, nav items, back buttons, cards, list rows.
- Bottom nav items now have 60px minimum height; role switch is 44px tall.

### 5.2 Arabic typography
- Raised all sub-12px text: header subtitle, kicker, quick-action labels, card metadata, list-row subtitles, status bar.
- Increased body copy from 13px to 14px and line-height to 1.8 on hero/suggestion cards.
- Added fallback font stack and text-size-adjust protection.

### 5.3 Accessibility
- Added semantic `<h1>` for the screen title; kept `h2`/`h3` for sections and cards.
- Added `aria-label="رجوع"` to all back buttons; `role="navigation"` and labels on bottom navs; `role="dialog" aria-modal="true"` on the bottom sheet.
- Clickable cards (`course-card`, `activity-card`, `lesson-row`, `list-row`, flashcard) now have `role="button" tabindex="0"` and Enter/Space keyboard activation.
- Active nav items expose `aria-current="page"`.
- Activity viewer uses `aria-live="polite"` so quiz and activity feedback is announced.
- Added visible `:focus-visible` outlines using the sky accent.

### 5.4 Safe areas and motion
- Applied `env(safe-area-inset-top)` to the status bar and `env(safe-area-inset-bottom)` to the scroll area, bottom navigation, and sheet.
- Added `prefers-reduced-motion: reduce` to disable shimmer, transforms, and animations for users who request it.
- Added restrained press feedback (`scale(0.975)`) and 160–200ms transitions on interactive elements.

### 5.5 State coverage
- Added a reviewable **`حالات الواجهة` (UI States)** screen accessible from the More sheet, covering:
  - Loading skeleton (shimmer)
  - Empty state with next action
  - Error state with retry
  - Offline banner
  - Success confirmation
- Existing interactive states remain: quiz feedback and score, flashcard flip, game score, note saved, offline download progress, locked lessons.

### 5.6 Interaction fixes
- Converted inert home quick-action tiles from `div`s to real buttons wired to the course flow.
- Added Enter/Space activation for role=button cards and cards; fixed the sheet backdrop click area after adding the new states row.

---

## 6. Verification results

### Automated UX audit (after)
```json
{
  "dir": "rtl",
  "lang": "ar",
  "overflow": 0,
  "smallTargets": 0,
  "smallTextCount": 0,
  "lowContrastCount": 0,
  "hasReducedMotion": true,
  "hasFocusVisible": true,
  "hasSafeArea": true,
  "headings": { "h1": 1, "h2": 3, "h3": 1 }
}
```

### Interaction test
- **77 checks — all passed** (student/teacher roles, full Physics 10 course flow, all 17 activity/support renderers, quiz completion, flashcard flip, page navigation, UI states screen, autohide chrome, sheets, no console errors, no overflow).
- Screenshots: **28** in `lms-yemen-mobile/preview-screens/` (01–28).

### Expo scaffold
- `tsc --noEmit`: **0 errors**.
- Android Metro bundle: **1.81 MB** JS, 19 icon fonts, bundled successfully.

---

## 7. Remaining roadmap to production

1. **Data integration**: replace mock Physics 10 data with real Supabase course/lesson/activity APIs and offline cache.
2. **Navigation**: move the local stack to React Navigation (native stack + deep links + state restoration) for production.
3. **i18n & bidi**: extract all strings to translation keys; wrap mixed Latin identifiers in `<bdi>`; use `Intl.NumberFormat`/`Intl.DateTimeFormat` with `ar-YE`.
4. **Media**: real video/simulation assets with reserved dimensions, lazy loading, WebP, and offline download states.
5. **Device QA**: TalkBack/VoiceOver pass, large-text scaling, 360px and tablet layouts, low-end Android performance.
6. **Telemetry & errors**: error boundaries, event tracking, performance budgets.
7. **Design tokens in Expo**: move hard-coded colors/spacing in React Native styles to the shared token module and add light-theme tokens if required.


## 8. Addendum — real media and teacher studios (post-review)

After the enterprise pass, the following production-like capabilities were added and verified:

- Real official printed textbook pages 36–42 for Physics 10 (Unit 2 — السرعة) rendered in the book viewer with navigation.
- Real YouTube video embeds with playlist switching and external link.
- Real PhET "Forces and Motion: Basics" simulation embed (Arabic locale).
- Functional DeepTutor chat with Arabic physics responses and quick prompts.
- Functional Study Party room: join/leave, mic/hand toggles, chat.
- Teacher studio templates: Lesson Plan (with A4 preview + save), Quiz Studio (question builder + publish), Live Classes (timer, controls, attendance chips, end summary).
- More sheet capped at 82vh with internal scrolling so the backdrop remains tappable — fixed after the expanded teacher-only rows made the sheet taller.

**Final verification:** 96 Playwright checks passed; 32 screenshots; UX audit clean; Expo TypeScript 0 errors; Android bundle 1.87 MB.

