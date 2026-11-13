# MoE Official Printable Documents Standard (A4 Print Architecture)

> [!IMPORTANT]
> All printable educational documents in LMS Yemen (Lesson Preparation Sheets, Certificates, Exam Forms, Assessment Records, and Supervisory Reports) MUST follow this official Ministry of Education (MoE) Republic of Yemen A4 Print Standard.

---

## 1. Auto-Portal to `document.body` Requirement
- **Never render printable documents directly inside `#root`**.
- When printing, isolation rules hide the SPA DOM (`body:has(#moe-printable-lesson-plan) #root { display: none !important; }`).
- Any printable component **MUST** wrap its returned JSX in `createPortal(..., document.body)` so that it mounts directly to `document.body` outside `#root`.
```tsx
import { createPortal } from 'react-dom';

export const PrintableDocument: React.FC<Props> = ({ data }) => {
  if (!data || typeof document === 'undefined') return null;

  return createPortal(
    <div id="moe-printable-document" className="... hidden print:block font-serif text-right" dir="rtl">
      ...
    </div>,
    document.body
  );
};
```

---

## 2. Full-Height 3-Tier Flex Frame (Guaranteed 1-Page A4 Fit)
A standard A4 page is `210mm x 297mm`. After margins (`6mm 8mm`), the printable height is `285mm`.
To ensure the document occupies the full page with the footer **fixed at the bottom**, use a 3-tier flex layout:

```tsx
<div className="w-full max-w-[210mm] min-h-[272mm] mx-auto border-2 border-slate-950 p-3 sm:p-4 rounded-none bg-white text-slate-950 shadow-none moe-page-container flex flex-col justify-between">
  {/* TOP TIER: Header & Metadata */}
  <div className="shrink-0 space-y-2">
    ...
  </div>

  {/* MIDDLE TIER: Core Dynamic Content */}
  <div className="flex-1 space-y-2 my-1.5 text-[11px] leading-snug">
    ...
  </div>

  {/* BOTTOM TIER: Fixed-Position Approval & Inspection Footer */}
  <div className="shrink-0 mt-auto pt-2 space-y-1 moe-printable-footer break-inside-avoid">
    ...
  </div>
</div>
```

---

## 3. Symmetrical Official 3-Column Header
Every official document must contain the symmetrical accredited ministerial header:
- **Right (RTL Start)**:
  - Official Republic of Yemen Coat of Arms vector (`/yemen-emblem.svg`) — `h-9 w-auto max-w-[60px] object-contain`.
  - Label: `الجمهورية اليمنية` (`text-[10px] font-black`).
- **Center**:
  - Basmala: `بسم الله الرحمن الرحيم` (`text-[11px] font-bold`).
  - Document Title: `text-base font-black tracking-wide`.
  - Accreditation Subtitle: `وفق معايير التوجيه التربوي والتقويم المعتمدة 🇾🇪` (`text-[10px] font-semibold`).
- **Left (RTL End)**:
  - Official Ministry of Education Yemen Seal (`/moe-yemen-logo.png`) — `h-9 w-9 object-contain`.
  - Label: `وزارة التربية والتعليم` (`text-[10px] font-black`).

---

## 4. Indivisible Sections (`break-inside-avoid`)
- Every administrative table, instructional step box, and signature block **MUST** have:
  - `break-inside-avoid` in Tailwind.
  - `page-break-inside: avoid !important; break-inside: avoid !important;` in CSS.
- This prevents the browser print engine from slicing a box or line of text across page boundaries.

---

## 5. Fixed-Position Approval & Inspection Footer
The footer must remain firmly anchored to the bottom border of the page (`mt-auto` in a flex container), completely independent of whether the body content is short or long:
- **Column 1 — Teacher Preparation**:
  - `إعداد المعلم المعتمد` + Subject Name + Signature blank (`التوقيع: ....................`) + Date.
- **Column 2 — Educational Supervisor Review**:
  - `التوجيه والرقابة التربوية` + Rating checkmarks (`[ ] ممتاز  [ ] جيد جداً  [ ] معتمد`) + Supervisor signature + Date.
- **Column 3 — Official Ministerial Approval Stamp**:
  - `المصادقة والاعتماد الرسمي`.
  - Official double-bordered badge:
    - `الجمهورية اليمنية • وزارة التربية والتعليم`
    - `★ مــُعــتــَمــَد رسميــاً ★` (OFFICIALLY APPROVED)
    - `[✓] مصادق ومستوفٍ للمعايير التوجيهية`
  - Administration signature line (`ختم وتوقيع الإدارة: ...............`) + Date.
- **Accreditation Bottom Strip**:
  - Micro-text line: `🇾🇪 وثيقة تحضير وتدريس رسمية معتمدة وفق المعايير الوزارية للجمهورية اليمنية • منصة مدرستي اليمنية الذكية • رمز الاعتماد: MOE-YE-2026-APPRV`.

---

## 7. Intellectual Property & Platform Watermark Rules
1. **Textbook PDF-Extracted Pages (`PrintedPagesViewer`)**:
   - 100% Intellectual Property of the Ministry of Education Yemen (`وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪`).
   - Must prominently feature the official ministerial banner: `© جميع حقوق المناهج والكتب المدرسية محفوظة لوزارة التربية والتعليم - الجمهورية اليمنية`.
   - Never overlay platform watermarks or claim ownership over original textbook pages.

2. **Platform-Generated Printable Formats (Lesson Plans, Quizzes, Rosters, Cards, Inspection Reports)**:
   - **Center Watermark**: Add platform logo watermark at ultra-subtle opacity:
     ```tsx
     <img 
       src="/logo.png" 
       alt="" 
       className="absolute inset-0 m-auto w-64 h-64 object-contain opacity-[0.035] pointer-events-none select-none print:opacity-[0.035]" 
     />
     ```
   - **Footer Side-Note with Platform Logo**: In the bottom accreditation strip, include:
     ```tsx
     <div className="flex items-center gap-1.5">
       <span>تم التوليد والتنظيم الآلي عبر منصة</span>
       <img src="/logo.png" alt="LMS Yemen" className="h-3.5 w-3.5 object-contain inline" />
       <span className="font-bold text-slate-900">مدرستي الذكية (LMS Yemen)</span>
       <span>• رمز الاعتماد: MOE-YE-2026-CR</span>
     </div>
     ```

---

## 6. CSS Print Stylesheet Rules (`src/index.css`)
```css
@media print {
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    color: #000000 !important;
  }

  body:has(#moe-printable-lesson-plan) #root,
  body.printing-moe-plan #root {
    display: none !important;
  }

  body:has(#moe-printable-lesson-plan),
  body.printing-moe-plan {
    background: #ffffff !important;
    color: #000000 !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  #moe-printable-lesson-plan {
    display: block !important;
    position: relative !important;
    width: 100% !important;
    max-width: 100% !important;
    margin: 0 auto !important;
    padding: 0 !important;
    background: #ffffff !important;
    color: #000000 !important;
    box-shadow: none !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  #moe-printable-lesson-plan * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  .moe-page-container {
    min-height: 272mm !important;
    display: flex !important;
    flex-direction: column !important;
    justify-content: space-between !important;
    page-break-after: avoid !important;
    break-after: avoid !important;
    page-break-inside: avoid !important;
    break-inside: avoid !important;
  }

  .moe-printable-footer {
    margin-top: auto !important;
    page-break-inside: avoid !important;
    break-inside: avoid !important;
  }

  @page {
    size: A4 portrait;
    margin: 6mm 8mm;
  }
}
```
