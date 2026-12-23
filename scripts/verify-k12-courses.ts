import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { resolveK12Course, type ResolvedK12Course, type SubjectDomain } from '../src/lib/k12CourseResolver';

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

function encodeCsvCell(value: string): string {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const DOMAIN_AR_LABELS: Record<SubjectDomain, string> = {
  islamic_quran: 'القرآن الكريم والدراسات الإسلامية',
  arabic_language: 'اللغة العربية والأدب والنحو',
  english_esl: 'اللغة الإنجليزية (Crescent)',
  stem_quantitative: 'الرياضيات والمنطق والفيزياء والكيمياء',
  stem_descriptive: 'العلوم والأحياء والجغرافيا',
  humanities_social: 'التاريخ والاجتماعيات والفلسفة وعلم النفس والاقتصاد',
  computer_science: 'الحاسوب وتقنية المعلومات',
};

const HARD_ANOMALY_PREFIXES = [
  'MISSING_GRADE',
  'GRADE_MISMATCH_VS_SLUG',
  'PLACEHOLDER_TITLE',
  'UNKNOWN_SUBJECT_PREFIX',
  'PART_MISMATCH',
  'GENERIC_LOG_SUBJECT',
];

function isHardAnomaly(code: string): boolean {
  return HARD_ANOMALY_PREFIXES.some((p) => code.startsWith(p));
}

async function fetchSupabaseCoverage(): Promise<
  Record<
    string,
    {
      inCourses: boolean;
      lessonsCount: number;
      chunksCount: number;
      lessonTextsCount: number;
      questionsCount: number;
    }
  > | null
> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  const admin = createClient(url, key, { auth: { persistSession: false } });
  const map: Record<
    string,
    { inCourses: boolean; lessonsCount: number; chunksCount: number; lessonTextsCount: number; questionsCount: number }
  > = {};

  const ensure = (slug: string) => {
    const clean = slug.toLowerCase();
    if (!map[clean]) {
      map[clean] = { inCourses: false, lessonsCount: 0, chunksCount: 0, lessonTextsCount: 0, questionsCount: 0 };
    }
    return map[clean];
  };

  async function fetchPaged<T = any>(makeQuery: () => any): Promise<T[]> {
    const out: T[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const q = makeQuery();
      const paged = typeof q.range === 'function' ? q.range(from, from + pageSize - 1) : q;
      const { data, error } = await paged;
      if (error || !Array.isArray(data) || data.length === 0) break;
      out.push(...data);
      if (data.length < pageSize) break;
    }
    return out;
  }

  try {
    const courses = await fetchPaged(() => admin.from('courses').select('id, slug, subject_code, lessons_count'));
    for (const c of courses) {
      const slug = String(c.subject_code || c.slug || '').toLowerCase();
      if (!slug) continue;
      const entry = ensure(slug);
      entry.inCourses = true;
      if (typeof c.lessons_count === 'number') entry.lessonsCount = Math.max(entry.lessonsCount, c.lessons_count);
    }

    const chunkRows = await fetchPaged(() => admin.from('ai_curriculum_chunks').select('course_slug'));
    for (const r of chunkRows) {
      if (r.course_slug) ensure(String(r.course_slug)).chunksCount++;
    }

    const qRows = await fetchPaged(() => admin.from('question_bank').select('subject_code'));
    for (const r of qRows) {
      if (r.subject_code) ensure(String(r.subject_code)).questionsCount++;
    }

    const ltRows = await fetchPaged(() => admin.from('lesson_texts').select('course_id'));
    for (const r of ltRows) {
      if (r.course_id) ensure(String(r.course_id)).lessonTextsCount++;
    }
  } catch (err: any) {
    console.warn('[verify:k12] Supabase query warning:', err?.message || err);
    return null;
  }

  return map;
}

export async function runK12Verification(opts: {
  fixCsv?: boolean;
  querySupabase?: boolean;
  writeReport?: boolean;
  csvPath?: string;
} = {}) {
  const root = process.cwd();
  const csvPath = opts.csvPath || path.resolve(root, 'public/courses_data.csv');
  const rawContent = fs.readFileSync(csvPath, 'utf-8');
  const hasBom = rawContent.startsWith('\uFEFF');
  const eol = rawContent.includes('\r\n') ? '\r\n' : '\n';
  const stripped = hasBom ? rawContent.slice(1) : rawContent;
  const lines = stripped.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);

  const idxFilename = header.indexOf('Filename');
  const idxTitle = header.indexOf('Title');
  const idxSubject = header.indexOf('Subject');
  const idxSubjectCode = header.indexOf('Subject Code');
  const idxGrade = header.indexOf('Grade');
  const idxPart = header.indexOf('Term/Part');
  const idxHasContent = header.indexOf('Has Content');
  const idxHasQuestions = header.indexOf('Has Questions');

  const resolvedRows: Array<{
    lineIndex: number;
    cols: string[];
    resolved: ResolvedK12Course;
    hasContent: boolean;
    hasQuestions: boolean;
    hardAnomalies: string[];
  }> = [];

  let fixedRowCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const filename = (cols[idxFilename] || '').trim();
    const title = (cols[idxTitle] || '').trim();
    const subject = (cols[idxSubject] || '').trim();
    const subjectCode = (cols[idxSubjectCode] || '').trim();
    const explicitGrade = (cols[idxGrade] || '').trim();
    const explicitPart = (cols[idxPart] || '').trim();
    const hasContent = /^yes|true|1$/i.test((cols[idxHasContent] || '').trim());
    const hasQuestions = /^yes|true|1$/i.test((cols[idxHasQuestions] || '').trim());

    const resolved = resolveK12Course({
      courseSlug: subjectCode,
      subjectCode,
      filename,
      title,
      subject,
      explicitGrade,
      explicitPart,
    });

    const hardAnomalies = resolved.anomalies.filter(isHardAnomaly);

    if (opts.fixCsv && hardAnomalies.length > 0) {
      let rowModified = false;
      if (hardAnomalies.some((a) => a.startsWith('MISSING_GRADE') || a.startsWith('GRADE_MISMATCH_VS_SLUG'))) {
        cols[idxGrade] = String(resolved.grade);
        rowModified = true;
      }
      if (hardAnomalies.some((a) => a.startsWith('PART_MISMATCH')) && resolved.part !== null) {
        cols[idxPart] = String(resolved.part);
        rowModified = true;
      }
      if (hardAnomalies.some((a) => a.startsWith('PLACEHOLDER_TITLE') || a.startsWith('GENERIC_LOG_SUBJECT'))) {
        cols[idxSubject] = resolved.canonicalArabicSubject;
        cols[idxTitle] = resolved.canonicalArabicTitle;
        rowModified = true;
      }
      if (rowModified) fixedRowCount++;
    }

    resolvedRows.push({
      lineIndex: i + 1,
      cols,
      resolved,
      hasContent,
      hasQuestions,
      hardAnomalies,
    });
  }

  if (opts.fixCsv && fixedRowCount > 0) {
    const outLines = [header.map(encodeCsvCell).join(','), ...resolvedRows.map((r) => r.cols.map(encodeCsvCell).join(','))];
    const finalText = (hasBom ? '\uFEFF' : '') + outLines.join(eol) + eol;
    fs.writeFileSync(csvPath, finalText, 'utf-8');
  }

  const reVerifiedRows = opts.fixCsv
    ? resolvedRows.map((r) => {
        const resolved = resolveK12Course({
          courseSlug: r.cols[idxSubjectCode],
          subjectCode: r.cols[idxSubjectCode],
          filename: r.cols[idxFilename],
          title: r.cols[idxTitle],
          subject: r.cols[idxSubject],
          explicitGrade: r.cols[idxGrade],
          explicitPart: r.cols[idxPart],
        });
        return { ...r, resolved, hardAnomalies: resolved.anomalies.filter(isHardAnomaly) };
      })
    : resolvedRows;

  const supabaseCoverage = opts.querySupabase ? await fetchSupabaseCoverage() : null;

  if (opts.writeReport !== false) {
    const auditDir = path.resolve(root, 'docs/audits');
    fs.mkdirSync(auditDir, { recursive: true });

    const byGrade = new Map<number, typeof reVerifiedRows>();
    for (const r of reVerifiedRows) {
      const list = byGrade.get(r.resolved.grade) || [];
      list.push(r);
      byGrade.set(r.resolved.grade, list);
    }

    const byDomain = new Map<SubjectDomain, number>();
    for (const r of reVerifiedRows) {
      byDomain.set(r.resolved.subjectDomain, (byDomain.get(r.resolved.subjectDomain) || 0) + 1);
    }

    const totalHard = reVerifiedRows.filter((r) => r.hardAnomalies.length > 0);
    const md: string[] = [
      '# تقرير الجاهزية والتحقق الشامل لمنهج K–12 (الصفوف 1–12)',
      '',
      `- **إجمالي المقررات المفحوصة:** ${reVerifiedRows.length}`,
      `- **تاريخ الفحص:** ${new Date().toISOString()}`,
      `- **الشذوذات الصلبة المتبقية:** ${totalHard.length}${opts.fixCsv ? ` (تم إصلاح ${fixedRowCount} صفاً في CSV)` : ''}`,
      `- **فحص قاعدة بيانات Supabase المباشرة:** ${supabaseCoverage ? 'مُفعّل ومتصل' : 'غير متصل (فحص CSV والمحلل فقط)'}`,
      '',
      '## 1. التوزيع حسب الصف (1 إلى 12)',
      '',
      '| الصف | المرحلة النمائية | عدد المقررات | يمتلك نص درس (CSV) | يمتلك أسئلة (CSV) | ملاحظات شذوذ |',
      '| :---: | :--- | :---: | :---: | :---: | :---: |',
    ];

    for (let g = 1; g <= 12; g++) {
      const list = byGrade.get(g) || [];
      const contentYes = list.filter((x) => x.hasContent).length;
      const qYes = list.filter((x) => x.hasQuestions).length;
      const anomCount = list.filter((x) => x.hardAnomalies.length > 0).length;
      const stage = list[0]?.resolved.stageLabelAr || '—';
      md.push(`| ${g} | ${stage} | ${list.length} | ${contentYes}/${list.length} | ${qYes}/${list.length} | ${anomCount} |`);
    }

    md.push('', '## 2. التوزيع حسب النطاق المعرفي للتكيّف التربوي', '');
    md.push('| النطاق المعرفي (`subjectDomain`) | الوصف التربوي | عدد المقررات |', '| :--- | :--- | :---: |');
    for (const [dom, count] of byDomain.entries()) {
      md.push(`| \`${dom}\` | ${DOMAIN_AR_LABELS[dom]} | ${count} |`);
    }

    if (totalHard.length > 0) {
      md.push('', '## 3. الشذوذات المرصودة التي تحتاج معالجة', '');
      md.push('| السطر | الكود | العنوان الحالي | المشكلة المكتشفة |', '| :---: | :--- | :--- | :--- |');
      for (const r of totalHard) {
        md.push(
          `| ${r.lineIndex} | \`${r.resolved.courseSlug}\` | ${r.cols[idxTitle] || '—'} | ${r.hardAnomalies.join(', ')} |`
        );
      }
    }

    if (supabaseCoverage) {
      md.push('', '## 4. تغطية الفهرسة والبيانات في Supabase لكل مقرر', '');
      md.push('| الكود | الصف | في جدول `courses` | نصوص `lesson_texts` | متجهات `ai_curriculum_chunks` | بنك الأسئلة |');
      md.push('| :--- | :---: | :---: | :---: | :---: | :---: |');
      for (const r of reVerifiedRows) {
        const cov = supabaseCoverage[r.resolved.courseSlug];
        md.push(
          `| \`${r.resolved.courseSlug}\` | ${r.resolved.grade} | ${cov?.inCourses ? '✅' : '❌'} | ${cov?.lessonTextsCount ?? 0} | ${cov?.chunksCount ?? 0} | ${cov?.questionsCount ?? 0} |`
        );
      }
    }

    fs.writeFileSync(path.resolve(auditDir, 'k12-course-readiness.md'), md.join('\n') + '\n', 'utf-8');
  }

  return {
    totalCourses: reVerifiedRows.length,
    fixedRowCount,
    hardAnomalyCount: reVerifiedRows.filter((r) => r.hardAnomalies.length > 0).length,
    hardAnomalies: reVerifiedRows
      .filter((r) => r.hardAnomalies.length > 0)
      .map((r) => ({ slug: r.resolved.courseSlug, line: r.lineIndex, anomalies: r.hardAnomalies })),
    resolvedRows: reVerifiedRows.map((r) => r.resolved),
  };
}

const isDirectCli = process.argv[1] && path.basename(process.argv[1]).includes('verify-k12-courses');
if (isDirectCli) {
  const args = new Set(process.argv.slice(2));
  const fixCsv = args.has('--fix-csv');
  const querySupabase = args.has('--supabase');
  const strict = args.has('--strict');

  runK12Verification({ fixCsv, querySupabase, writeReport: true })
    .then((summary) => {
      console.log(
        JSON.stringify(
          {
            totalCourses: summary.totalCourses,
            fixedRowCount: summary.fixedRowCount,
            hardAnomalyCount: summary.hardAnomalyCount,
            hardAnomalies: summary.hardAnomalies,
          },
          null,
          2
        )
      );
      if (strict && summary.hardAnomalyCount > 0) {
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error('[verify:k12] failed:', err);
      process.exit(1);
    });
}
