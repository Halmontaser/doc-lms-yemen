import katex from 'katex';

export interface MathSegment {
  type: 'text' | 'math';
  content: string;
  displayMode?: boolean;
}

const MATH_TOKEN_RE = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\$)(?:[^$\n]|\\\$)+?\$)/g;

/** Guard against currency / prose being treated as inline math when the $...$ regex is relaxed. */
function looksLikeMathContent(inner: string): boolean {
  const t = String(inner || '')
    .replace(/\u0009/g, '\\t')
    .replace(/\u000c/g, '\\f')
    .replace(/\u0008/g, '\\b')
    .replace(/\u000b/g, '\\v')
    .trim();
  if (!t || t.length > 400) return false;
  if (/\\[a-zA-Z]+/.test(t)) return true;
  if (/[=^_+\-*/<>±×÷≤≥≠√∑∫|\\()!،؛]/.test(t)) return true;
  if (/^[\s0-9\u0660-\u0669\u06F0-\u06F9{}،؛.,;:!+]+$/.test(t)) return true;
  if (/[\u0600-\u06FF]{1,2}$/.test(t.replace(/[\u2080-\u2089]/g, ''))) return true;
  if (/[\u0600-\u06FF]/.test(t)) return false;
  return /[0-9a-zA-Z]/.test(t);
}

/** Split mixed Arabic/RTL prose and LaTeX math tokens safely without requiring external CDN scripts. */
export function splitMathSegments(line: string): MathSegment[] {
  const input = String(line || '').replace(/\u001b/g, '');
  if (!input) return [{ type: 'text', content: '' }];

  const segments: MathSegment[] = [];
  let lastIndex = 0;
  MATH_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = MATH_TOKEN_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    const rawToken = match[0];
    const singleDollar = rawToken.startsWith('$') && !rawToken.startsWith('$$');
    if (singleDollar && !looksLikeMathContent(rawToken.slice(1, -1))) continue;
    if (rawToken.startsWith('$$') && rawToken.endsWith('$$')) {
      segments.push({ type: 'math', content: rawToken.slice(2, -2).trim(), displayMode: true });
    } else if (rawToken.startsWith('\\[') && rawToken.endsWith('\\]')) {
      segments.push({ type: 'math', content: rawToken.slice(2, -2).trim(), displayMode: true });
    } else if (rawToken.startsWith('\\(') && rawToken.endsWith('\\)')) {
      segments.push({ type: 'math', content: rawToken.slice(2, -2).trim(), displayMode: false });
    } else {
      segments.push({ type: 'math', content: rawToken.slice(1, -1).trim(), displayMode: false });
    }
    lastIndex = match.index + rawToken.length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', content: input.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', content: input }];
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Unwrap math that was wrongly placed inside \text{...} (e.g. \text{[10 \times 5]}). */
function unwrapMathInsideText(t: string): string {
  let out = '';
  let i = 0;
  while (i < t.length) {
    if (t.startsWith('\\text{', i)) {
      let depth = 1;
      let j = i + 6;
      while (j < t.length && depth > 0) {
        if (t[j] === '{') depth++;
        else if (t[j] === '}') depth--;
        j++;
      }
      if (depth === 0) {
        const inner = t.slice(i + 6, j - 1);
        if (/[\\^_]/.test(inner)) {
          out += inner;
          i = j;
          continue;
        }
      }
    }
    out += t[i++];
  }
  return out;
}

/** Best-effort repair of malformed LaTeX coming from lesson content. */
export function repairTex(input: string): string {
  let t = String(input || '');
  // restore backslash escapes mangled into control characters (\f -> formfeed, \t -> tab ...)
  t = t
    .replace(/\u000c/g, '\\f')
    .replace(/\u0009/g, '\\t')
    .replace(/\u0008/g, '\\b')
    .replace(/\u000b/g, '\\v')
    .replace(/\u000d/g, '')
    .replace(/\u000a/g, ' ');
  t = t.replace(/[\u0000-\u0008\u000e-\u001f\u007f]/g, ' ');
  for (let k = 0; k < 3; k++) t = unwrapMathInsideText(t);
  // balance braces
  let depth = 0;
  let out = '';
  for (const ch of t) {
    if (ch === '{') depth++;
    else if (ch === '}') {
      if (depth === 0) continue;
      depth--;
    }
    out += ch;
  }
  if (depth > 0) out += '}'.repeat(depth);
  // close unmatched \begin{env}
  const begins = Array.from(out.matchAll(/\\begin\{([^}]+)\}/g)).map((m) => m[1]);
  const ends = Array.from(out.matchAll(/\\end\{([^}]+)\}/g)).map((m) => m[1]);
  for (const b of begins) {
    const idx = ends.indexOf(b);
    if (idx >= 0) ends.splice(idx, 1);
    else out += '\\end{' + b + '}';
  }
  return out;
}

/** Render a single LaTeX expression offline using bundled KaTeX (XSS-safe HTML escape on error). */
export function renderKatexHtml(tex: string, displayMode = false): string {
  const base = {
    displayMode,
    strict: 'ignore' as const,
    trust: false,
    maxSize: 50,
    maxExpand: 200,
  };
  for (const candidate of [tex, repairTex(tex)]) {
    try {
      return katex.renderToString(candidate, { ...base, throwOnError: true });
    } catch {
      /* try the repaired variant next; fall through to plain text */
    }
  }
  return '<code>' + escapeHtml(tex) + '</code>';
}
