// Dependency-free Markdown renderer tuned for Arabic RTL documentation.
// Supports headings (with anchor ids + TOC), paragraphs, bold/italic/inline code,
// links, images (as <figure> when alone), nested lists, GFM tables, fenced code,
// blockquotes, callouts (:::tip ... :::), horizontal rules and raw HTML.

export const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const slugify = (text) =>
  String(text)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';

const CALLOUT_LABEL = {
  tip: 'نصيحة',
  note: 'ملاحظة',
  warn: 'تنبيه',
  danger: 'تحذير',
  info: 'معلومة',
};

function inline(text) {
  const codes = [];
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, (_m, c) => {
    codes.push(c);
    return '\u0000' + (codes.length - 1) + '\u0000';
  });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt, src) =>
    '<img src="' + src + '" alt="' + alt + '" loading="lazy" decoding="async">');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, rawHref) => {
    const href = rawHref.replace(/^(?:&lt;|<)/, '').replace(/(?:&gt;|>)$/, '');
    const ext = /^https?:\/\//i.test(href);
    return '<a href="' + href + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, n) => '<code>' + codes[Number(n)] + '</code>');
  return s;
}

const isBlockStart = (line) =>
  /^(#{1,4}\s|`{3}|:::|\s*>\s?|\||\s*([-*]|\d+\.)\s+|---+\s*$|\s*<)/.test(line);

function renderList(items) {
  let html = '';
  const stack = [];
  for (const item of items) {
    while (stack.length && item.indent < stack[stack.length - 1].indent) {
      html += '</li></' + stack.pop().tag + '>';
    }
    if (!stack.length || item.indent > stack[stack.length - 1].indent) {
      html += '<' + item.tag + '><li>' + inline(item.text);
      stack.push({ indent: item.indent, tag: item.tag });
    } else {
      html += '</li><li>' + inline(item.text);
    }
  }
  while (stack.length) html += '</li></' + stack.pop().tag + '>';
  return html;
}

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function renderMarkdown(source) {
  const lines = String(source).replace(/\r\n/g, '\n').split('\n');
  const toc = [];
  const used = new Set();
  let out = '';
  let i = 0;

  const inner = (src) => renderMarkdown(src).html;

  const heading = (level, text) => {
    let id = slugify(text);
    const base = id;
    let n = 2;
    while (used.has(id)) id = base + '-' + n++;
    used.add(id);
    if (level <= 3) toc.push({ level, id, text: text.replace(/[*`]/g, '') });
    return '<h' + level + ' id="' + id + '">' + inline(text) + '</h' + level + '>';
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { i++; continue; }

    const fence = line.match(/^\s*`{3}\s*([\w+-]*)\s*$/);
    if (fence) {
      const lang = fence[1] || '';
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*`{3}\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      out += '<div class="code-block"><pre dir="ltr"><code' + (lang ? ' class="language-' + lang + '"' : '') + '>' +
        escapeHtml(buf.join('\n')) + '</code></pre></div>';
      continue;
    }

    const call = line.match(/^:::(note|tip|warn|danger|info)\s*(.*)$/);
    if (call) {
      const kind = call[1];
      const title = call[2] || CALLOUT_LABEL[kind];
      const buf = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      out += '<aside class="callout callout--' + kind + '"><p class="callout__title">' + inline(title) +
        '</p><div class="callout__body">' + inner(buf.join('\n')) + '</div></aside>';
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { out += heading(h[1].length, h[2].trim()); i++; continue; }

    if (/^---+$/.test(trimmed)) { out += '<hr>'; i++; continue; }

    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out += '<blockquote>' + inner(buf.join('\n')) + '</blockquote>';
      continue;
    }

    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1].trim())) {
      const head = splitRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(splitRow(lines[i])); i++; }
      out += '<div class="table-wrap"><table><thead><tr>' +
        head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + r.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>';
      continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (!m) {
          if (!lines[i].trim() && i + 1 < lines.length && /^(\s*)([-*]|\d+\.)\s+/.test(lines[i + 1])) { i++; continue; }
          break;
        }
        items.push({ indent: m[1].replace(/\t/g, '  ').length, tag: /\d/.test(m[2]) ? 'ol' : 'ul', text: m[3] });
        i++;
      }
      out += renderList(items);
      continue;
    }

    if (trimmed.startsWith('<')) {
      const buf = [];
      while (i < lines.length && lines[i].trim()) { buf.push(lines[i]); i++; }
      out += buf.join('\n');
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) { para.push(lines[i].trim()); i++; }
    if (!para.length) { i++; continue; }
    const text = para.join('\n');
    const solo = text.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (solo) {
      out += '<figure><img src="' + solo[2] + '" alt="' + solo[1] + '" loading="lazy" decoding="async"><figcaption>' +
        solo[1] + '</figcaption></figure>';
      continue;
    }
    out += '<p>' + inline(para.join(' ')) + '</p>';
  }

  return { html: out, toc };
}
