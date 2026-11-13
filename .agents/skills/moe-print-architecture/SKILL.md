---
name: moe-print-architecture
description: Official Ministry of Education Yemen A4 print architecture standard, portal isolation, dual-logo symmetrical header, and fixed-position approval footer for LMS Yemen.
---

# MoE Official Print Architecture Skill

Use this skill whenever building, modifying, or debugging printable educational documents, teacher preparation notebooks, certificates, or inspection forms in LMS Yemen.

## Core Rules

1. **Auto-Portal to `document.body`**:
   Printable components must never rely on being rendered inside `#root`. Always wrap the print container in `createPortal(..., document.body)`.

2. **Full-Height Flex Frame (`min-h-[272mm]` & `mt-auto`)**:
   - The container must fill the standard A4 printable height (`272mm`).
   - The middle content must have `flex-1`.
   - The footer must have `mt-auto shrink-0`.
   - This ensures the ministerial approval seal and signatures are **always docked at the bottom of the page**, regardless of whether content is short or long.

3. **Official Symmetrical Logos**:
   - Top Right: `/yemen-emblem.svg` (Yemen Coat of Arms Eagle)
   - Top Left: `/moe-yemen-logo.png` (Ministry of Education Seal)
   - Both styled with `h-9` and `object-contain`.

4. **Approval Stamp & Inspection Grid**:
   - Column 1: Teacher Preparation (`إعداد المعلم المعتمد`).
   - Column 2: Educational Supervisor Review (`التوجيه والرقابة التربوية`).
   - Column 3: Official Approval Seal (`★ مــُعــتــَمــَد رسميــاً ★`).
   - Verification strip at the bottom.

5. **Print CSS Isolation**:
   - `#moe-printable-lesson-plan` displayed only during `@media print`.
   - `#root` hidden during print (`display: none !important`).
   - `-webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;` to ensure logos and borders print cleanly in both color and black-and-white.

6. **Copyright & Platform Watermark Architecture**:
   - **Textbook Extracted Pages**: 100% MoE Yemen copyright banner (`© جميع حقوق المناهج والكتب المدرسية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية`).
   - **Generated Formats (Plans, Quizzes, Rosters, Inspection Forms)**:
     - Center subtle watermark: `/logo.png` with `opacity-[0.035]`.
     - Footer side-note with small platform logo (`h-3.5 w-3.5`) crediting automated generation via `LMS Yemen (منصة مدرستي الذكية)` with accreditation code `MOE-YE-2026-CR`.

## Reference Component
- Component Implementation: `src/components/TeacherDashboard/PrintableLessonPlan.tsx`
- Stylesheet: `src/index.css` (`@media print` section)
- Rule: `.agents/rules/moe_printable_documents_standard.md`
