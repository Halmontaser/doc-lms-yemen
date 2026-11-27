/**
 * Synchronizes static public HTML legal portals (`public/*.html` and `public/web/*.html`)
 * from the canonical TypeScript policy charter (`src/docs/privacyPolicyContent.ts`).
 *
 * Run: npx tsx scripts/sync-legal-html.ts
 */
import fs from 'fs';
import path from 'path';
import {
  POLICY_SECTIONS,
  SUB_PROCESSORS_LIST,
  LAST_UPDATED_DATE,
  LAST_UPDATED_DATE_EN,
  COPYRIGHT_POLICY_VERSION,
  DPO_CONTACT_EMAIL,
  SUPPORT_CONTACT_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
  LEGAL_CONTACT_EMAIL,
  DELETION_PORTAL_URL,
  OPERATOR_DISCLAIMER_AR,
  OPERATOR_DISCLAIMER_EN,
  type PolicySection,
} from '../src/docs/privacyPolicyContent';

const ESCAPE_HTML = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const BASE_CSS = `
  :root {
    --bg: #020617;
    --card-bg: #0f172a;
    --card-border: #1e293b;
    --text-main: #f8fafc;
    --text-muted: #94a3b8;
    --accent: #10b981;
    --accent-alt: #38bdf8;
    --danger: #ef4444;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Arabic", sans-serif;
    background-color: var(--bg);
    color: var(--text-main);
    line-height: 1.8;
    padding: 24px 16px;
  }
  .container { max-width: 920px; margin: 0 auto; }
  header {
    text-align: center;
    margin-bottom: 32px;
    padding: 28px 20px;
    background: var(--card-bg);
    border: 1px solid var(--card-border);
    border-radius: 20px;
  }
  .badge {
    display: inline-block;
    padding: 6px 14px;
    background: rgba(16, 185, 129, 0.14);
    color: var(--accent);
    border: 1px solid rgba(16, 185, 129, 0.35);
    border-radius: 9999px;
    font-size: 13px;
    font-weight: 700;
    margin-bottom: 14px;
  }
  h1 { font-size: 25px; font-weight: 800; margin-bottom: 10px; color: #fff; }
  .meta { font-size: 13px; color: var(--text-muted); }
  .nav-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 18px; }
  .nav-links a {
    color: var(--accent-alt); text-decoration: none; font-size: 13px; padding: 6px 14px;
    background: rgba(255,255,255,0.03); border: 1px solid var(--card-border); border-radius: 8px;
  }
  .disclaimer {
    background: rgba(56, 189, 248, 0.08);
    border: 1px solid rgba(56, 189, 248, 0.25);
    border-radius: 14px;
    padding: 16px 20px;
    margin-bottom: 24px;
    font-size: 14px;
    color: #e2e8f0;
  }
  .section-card {
    background: var(--card-bg);
    border: 1px solid var(--card-border);
    border-radius: 16px;
    padding: 24px;
    margin-bottom: 20px;
  }
  h2 { font-size: 19px; font-weight: 800; color: var(--accent); margin-bottom: 12px; }
  h3 { font-size: 16px; font-weight: 700; color: #fff; margin: 14px 0 8px; }
  p { color: #cbd5e1; font-size: 14px; margin-bottom: 10px; }
  ul { list-style: disc inside; margin: 12px 0; }
  li { margin-bottom: 8px; font-size: 14px; color: #cbd5e1; }
  .sub-table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
  .sub-table th, .sub-table td { border: 1px solid var(--card-border); padding: 10px; text-align: start; }
  .sub-table th { background: rgba(255,255,255,0.04); color: #fff; }
  .cta-btn {
    display: inline-block; margin-top: 10px; background: var(--danger); color: #fff;
    text-decoration: none; padding: 10px 22px; border-radius: 10px; font-weight: 700; font-size: 14px;
  }
  .contact-box {
    background: rgba(16, 185, 129, 0.08);
    border: 1px solid rgba(16, 185, 129, 0.3);
    border-radius: 12px;
    padding: 16px;
    margin-top: 16px;
    font-size: 14px;
  }
  footer { text-align: center; padding: 26px 12px; color: var(--text-muted); font-size: 13px; }
`;

function renderSectionsHtml(sections: PolicySection[], includeProcessors: boolean): string {
  const blocks = sections.map((sec) => {
    const arList = sec.content.map((c) => `<li>${ESCAPE_HTML(c)}</li>`).join('\n      ');
    const enList = sec.contentEn.map((c) => `<li>${ESCAPE_HTML(c)}</li>`).join('\n      ');
    return `
    <div class="section-card">
      <h2>${ESCAPE_HTML(sec.title)}</h2>
      <ul>
        ${arList}
      </ul>
    </div>
    <div class="section-card" dir="ltr">
      <h2>${ESCAPE_HTML(sec.titleEn)}</h2>
      <ul>
        ${enList}
      </ul>
    </div>`;
  });

  if (includeProcessors) {
    const rows = SUB_PROCESSORS_LIST.map(
      (sp) => `
        <tr>
          <td><strong>${ESCAPE_HTML(sp.name)}</strong><br><small>${ESCAPE_HTML(sp.jurisdictionEn)}</small></td>
          <td>${ESCAPE_HTML(sp.role)}<br><small dir="ltr">${ESCAPE_HTML(sp.roleEn)}</small></td>
          <td>${ESCAPE_HTML(sp.dataTransferredEn)}</td>
          <td>${ESCAPE_HTML(sp.securityStandardEn)}</td>
        </tr>`
    ).join('');

    blocks.push(`
    <div class="section-card" dir="ltr">
      <h2>Third-Party Infrastructure & Sub-Processors Directory</h2>
      <table class="sub-table">
        <thead>
          <tr><th>Provider</th><th>Role</th><th>Data Scope</th><th>Safeguards</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`);
  }

  return blocks.join('\n');
}

function wrapPage(params: {
  title: string;
  description: string;
  badge: string;
  heading: string;
  bodyHtml: string;
  extraCtaHtml?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${ESCAPE_HTML(params.title)}</title>
  <meta name="description" content="${ESCAPE_HTML(params.description)}">
  <style>${BASE_CSS}</style>
</head>
<body>
  <div class="container">
    <header>
      <div class="badge">${ESCAPE_HTML(params.badge)}</div>
      <h1>${ESCAPE_HTML(params.heading)}</h1>
      <p class="meta">LMS Yemen — Version ${ESCAPE_HTML(COPYRIGHT_POLICY_VERSION)} | Updated: ${ESCAPE_HTML(LAST_UPDATED_DATE)} (${ESCAPE_HTML(LAST_UPDATED_DATE_EN)})</p>
      <div class="nav-links">
        <a href="privacy-policy.html">الخصوصية (Privacy Policy)</a>
        <a href="terms-of-service.html">شروط الاستخدام (Terms &amp; EULA)</a>
        <a href="property.html">الملكية الفكرية (IP &amp; YouTube)</a>
        <a href="account-deletion.html">حذف الحساب (Account Deletion)</a>
      </div>
    </header>

    <div class="disclaimer">
      <p><strong>إقرار استقلالية المنصة:</strong> ${ESCAPE_HTML(OPERATOR_DISCLAIMER_AR)}</p>
      <p dir="ltr" style="margin-top:8px;margin-bottom:0;"><strong>Non-Government Platform Notice:</strong> ${ESCAPE_HTML(OPERATOR_DISCLAIMER_EN)}</p>
    </div>

    ${params.extraCtaHtml || ''}
    ${params.bodyHtml}

    <div class="section-card">
      <div class="contact-box">
        <strong>قنوات التواصل الرسمية (Official Contacts — Response within 24 hours):</strong><br>
        الدعم الفني (Support Email): <a href="mailto:${SUPPORT_CONTACT_EMAIL}" style="color:#10b981;">${SUPPORT_CONTACT_EMAIL}</a><br>
        واتساب الدعم الفني (Support WhatsApp): <span dir="ltr" style="color:#10b981;font-weight:700;">${SUPPORT_WHATSAPP_DISPLAY}</span><br>
        حماية البيانات وحذف الحساب (DPO): <a href="mailto:${DPO_CONTACT_EMAIL}" style="color:#10b981;">${DPO_CONTACT_EMAIL}</a><br>
        الشؤون القانونية وحقوق النشر (Legal / DMCA): <a href="mailto:${LEGAL_CONTACT_EMAIL}" style="color:#10b981;">${LEGAL_CONTACT_EMAIL}</a>
      </div>
    </div>

    <footer>
      <p>© 2026 LMS Yemen (Smart Digital School) — Independent Non-Governmental Educational Platform</p>
    </footer>
  </div>
</body>
</html>
`;
}

function getSection(id: string): PolicySection {
  return POLICY_SECTIONS.find((s) => s.id === id) || POLICY_SECTIONS[0];
}

export function syncAllLegalHtmlFiles() {
  const privacySections = [
    getSection('privacy_charter'),
    getSection('minors_coppa'),
    getSection('ai_transparency'),
    getSection('account_deletion'),
    getSection('terms_of_service'),
    getSection('moe_curriculum'),
  ];
  const termsSections = [getSection('terms_of_service'), getSection('minors_coppa')];
  const ipSections = [getSection('moe_curriculum')];
  const deletionSections = [getSection('account_deletion')];

  const privacyHtml = wrapPage({
    title: 'Privacy Policy & Store Data Safety | LMS Yemen',
    description: 'Bilingual Privacy Policy complying with Apple App Store Privacy & Google Play Data Safety 2026.',
    badge: 'Apple App Store & Google Play Compliant 🛡️',
    heading: 'ميثاق الخصوصية وأمان البيانات | Privacy Policy',
    bodyHtml: renderSectionsHtml(privacySections, true),
  });

  const termsHtml = wrapPage({
    title: 'Terms of Service (EULA) & Academic Conduct | LMS Yemen',
    description: 'Bilingual End-User License Agreement (EULA), Zero Tolerance UGC Moderation Policy (24h SLA), and Terms of Service.',
    badge: 'Terms of Service & EULA (Apple 1.2 UGC Safe) 📜',
    heading: 'شروط الاستخدام وميثاق السلوك | Terms of Service (EULA)',
    bodyHtml: renderSectionsHtml(termsSections, false),
  });

  const propertyHtml = wrapPage({
    title: 'Non-Government Attribution, Intellectual Property & YouTube ToS | LMS Yemen',
    description: 'Independent non-governmental disclaimer, public curriculum framing, PhET CC-BY, and YouTube Terms attribution.',
    badge: 'Non-Government Notice, IP & YouTube ToS 🇾🇪',
    heading: 'الملكية الفكرية وإقرار عدم التبعية الحكومية',
    bodyHtml: renderSectionsHtml(ipSections, false),
  });

  const deletionCta = `
    <div class="section-card" style="border-color: rgba(239,68,68,0.45); text-align:center;">
      <h2 style="color:#ef4444;">بوابة تقديم طلب حذف الحساب والبيانات | Public Deletion Portal</h2>
      <p>يمكن حذف الحساب فوراً من التطبيق (الإعدادات &gt; الخصوصية والصلاحيات &gt; حذف الحساب)، أو بإرسال بريد إلى مسؤول حماية البيانات دون تسجيل دخول (تتم المعالجة خلال 24 ساعة):</p>
      <p dir="ltr">Delete instantly inside the app (Settings &gt; Privacy &gt; Delete Account) or submit an unauthenticated request below (processed within 24 hours):</p>
      <a class="cta-btn" href="mailto:${DPO_CONTACT_EMAIL}?subject=Account%20Deletion%20Request%20-%20LMS%20Yemen">Request Account Deletion via ${DPO_CONTACT_EMAIL}</a>
      <p style="margin-top:10px;font-size:12px;">Canonical URL: <code>${DELETION_PORTAL_URL}</code></p>
    </div>`;

  const deletionHtml = wrapPage({
    title: 'Account & Data Deletion Portal | LMS Yemen',
    description: 'Mandatory public unauthenticated account & personal data erasure portal for Apple App Store and Google Play.',
    badge: 'Account & Data Erasure Portal (<= 24 Hours) 🗑️',
    heading: 'طلب حذف الحساب والبيانات الشخصية | Account Deletion',
    bodyHtml: renderSectionsHtml(deletionSections, false),
    extraCtaHtml: deletionCta,
  });

  const outputs: Record<string, string> = {
    'privacy-policy.html': privacyHtml,
    'terms-of-service.html': termsHtml,
    'terms.html': termsHtml,
    'property.html': propertyHtml,
    'intellectual-property.html': propertyHtml,
    'account-deletion.html': deletionHtml,
    'delete-account.html': deletionHtml,
    'data-deletion.html': deletionHtml,
  };

  for (const dir of [path.resolve('public'), path.resolve('public/web')]) {
    fs.mkdirSync(dir, { recursive: true });
    for (const [filename, html] of Object.entries(outputs)) {
      fs.writeFileSync(path.join(dir, filename), html, 'utf8');
    }
  }

  console.log('✅ Synced all bilingual legal HTML portals across public/ and public/web/ (16 files updated).');
}

syncAllLegalHtmlFiles();
