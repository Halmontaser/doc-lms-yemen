import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, slugify, escapeHtml } from './lib/markdown.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTENT = path.join(HERE, 'content');
const DIST = path.join(HERE, 'dist');
const IMG_SRC = path.join(HERE, '..', 'images');
const ASSETS_SRC = path.join(HERE, 'assets');

const SITE = {
  name: 'المدرسة الرقمية الذكية',
  brand: 'LMS Yemen',
  tagline: 'التوثيق والدليل التفاعلي',
  url: 'https://lms-yemen-docs.pages.dev',
  app: 'https://lms-yemen.com',
  updated: 'ديسمبر 2026',
  year: '2026',
};

const SECTIONS = [
  { id: 'start', title: 'البدء' },
  { id: 'platform', title: 'المنصة' },
  { id: 'integrations', title: 'التكاملات' },
  { id: 'ops', title: 'التشغيل والنشر' },
  { id: 'lab', title: 'المختبر التفاعلي' },
  { id: 'academy', title: 'الأكاديمية التفاعلية' },
  { id: 'media', title: 'الكتيّب والعروض' },
  { id: 'tutorials', title: 'الشروحات خطوة بخطوة' },
];

const IMG_DIR = path.join(HERE, 'assets', 'img');
const IMG_MANIFEST = fs.existsSync(path.join(IMG_DIR, 'manifest.json'))
  ? JSON.parse(fs.readFileSync(path.join(IMG_DIR, 'manifest.json'), 'utf8'))
  : {};
const BUILD_ID = String(Date.now());
const ACADEMY = JSON.parse(fs.readFileSync(path.join(HERE, 'assets', 'data', 'academy.json'), 'utf8'));
const DECKS = JSON.parse(fs.readFileSync(path.join(HERE, 'assets', 'data', 'decks.json'), 'utf8'));

const SW_JS = [
  "const CACHE = 'lmsdocs-__BUILD__';",
  "const CORE = ['/', '/offline/', '/manifest.webmanifest', '/search-index.json', '/assets/css/site.css', '/assets/css/interactive.css', '/assets/js/site.js', '/assets/js/interactive.js', '/assets/js/lab.js', '/assets/img/icon-192.png'].concat(__PAGES__);",
  "self.addEventListener('install', (e) => {",
  "  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(CORE.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));",
  "});",
  "self.addEventListener('activate', (e) => {",
  "  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));",
  "});",
  "self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });",
  "self.addEventListener('fetch', (e) => {",
  "  const req = e.request;",
  "  if (req.method !== 'GET') return;",
  "  const url = new URL(req.url);",
  "  if (url.origin !== self.location.origin) return;",
  "  if (req.mode === 'navigate') {",
  "    e.respondWith((async () => {",
  "      try {",
  "        const res = await Promise.race([fetch(req), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))]);",
  "        if (res && res.ok) { caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => {}); }",
  "        return res;",
  "      } catch (err) {",
  "        const hit = await caches.match(req);",
  "        if (hit) return hit;",
  "        const shell = await caches.match('/offline/');",
  "        return shell || new Response('offline', { status: 503 });",
  "      }",
  "    })());",
  "    return;",
  "  }",
  "  if (url.pathname.startsWith('/assets/')) {",
  "    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));",
  "  }",
  "});",
].join('\n');
const OG_IMAGE = '/assets/img/og-cover.jpg';

function rewriteImages(html) {
  return html
    .replace(/<img\b([^>]*)>/g, function (tag, attrs) {
      const m = attrs.match(/src="\/assets\/img\/([^"]+?)\.png"/);
      if (!m || !IMG_MANIFEST[m[1]]) return tag;
      const info = IMG_MANIFEST[m[1]];
      const largest = info.variants[info.variants.length - 1];
      const srcset = info.variants.map(function (v) {
        return '/assets/img/' + v.file + ' ' + v.w + 'w';
      }).join(', ');
      let rest = attrs;
      const sizesAttr = rest.match(/data-sizes="([^"]*)"/);
      const sizes = sizesAttr ? sizesAttr[1] : '(max-width: 780px) 92vw, 800px';
      rest = rest.replace(/\s*data-sizes="[^"]*"/, '');
      rest = rest.replace(/src="[^"]*"/, 'src="/assets/img/' + largest.file + '"');
      rest = rest.replace(/\s+width="[^"]*"/, '').replace(/\s+height="[^"]*"/, '');
      if (!/\sloading=/.test(rest)) rest += ' loading="lazy"';
      if (!/\sdecoding=/.test(rest)) rest += ' decoding="async"';
      return '<img' + rest + ' srcset="' + srcset + '" sizes="' + sizes + '" width="' +
        largest.w + '" height="' + largest.h + '">';
    })
    .replace(/data-image="\/assets\/img\/([^"]+?)\.png"/g, function (tag, stem) {
      const info = IMG_MANIFEST[stem];
      if (!info) return tag;
      return 'data-image="/assets/img/' + info.variants[info.variants.length - 1].file + '"';
    });
}

function jsonLdFor(o) {
  const site = {
    '@type': 'WebSite',
    '@id': SITE.url + '/#website',
    url: SITE.url,
    name: SITE.name + ' — ' + SITE.tagline,
    inLanguage: 'ar',
    description: 'التوثيق الرسمي والدليل التفاعلي لمنصة المدرسة الرقمية الذكية للمنهج اليمني.',
  };
  const graph = [site];
  if (!o.isHome) {
    const section = SECTIONS.find(function (s) { return s.id === o.page.section; }) || { title: 'التوثيق' };
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SITE.url + '/' },
        { '@type': 'ListItem', position: 2, name: section.title, item: SITE.url + (o.sectionUrl || '/') },
        { '@type': 'ListItem', position: 3, name: o.page.navTitle || o.page.title },
      ],
    });
    graph.push({
      '@type': 'TechArticle',
      headline: o.page.title,
      description: o.page.description || site.description,
      inLanguage: 'ar',
      mainEntityOfPage: SITE.url + o.page.url,
      isPartOf: { '@id': SITE.url + '/#website' },
      publisher: { '@type': 'Organization', name: SITE.name, url: SITE.app },
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

function walk(dir, base) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push.apply(out, walk(full, base));
    else if (entry.name.endsWith('.md')) out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

function parseFrontMatter(source) {
  const src = source.replace(/\r\n/g, '\n');
  if (!src.startsWith('---\n')) return { data: {}, body: src };
  const end = src.indexOf('\n---', 4);
  if (end === -1) return { data: {}, body: src };
  const head = src.slice(4, end).split('\n');
  const data = {};
  for (const line of head) {
    const m = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (m) data[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return { data, body: src.slice(end + 4).replace(/^\n+/, '') };
}

function urlFor(rel) {
  const base = rel.replace(/\.md$/, '');
  if (base === 'index') return '/';
  if (base.endsWith('/index')) return '/' + base.slice(0, -6) + '/';
  return '/' + base + '/';
}

function plainText(md) {
  return md
    .replace(/`{3}[\s\S]*?`{3}/g, ' ')
    .replace(/:::.*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/[#>*_~|]+/g, ' ')
    .replace(/^\s*[-+]\s+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function chunk(text, size) {
  const out = [];
  const words = text.split(' ');
  let buf = '';
  for (const w of words) {
    if ((buf + ' ' + w).length > size && buf) { out.push(buf); buf = w; }
    else buf = buf ? buf + ' ' + w : w;
  }
  if (buf) out.push(buf);
  return out;
}

function head(o) {
  const title = o.isHome
    ? SITE.name + ' · ' + SITE.tagline
    : o.page.title + ' · ' + SITE.name + ' — ' + SITE.tagline;
  const desc = o.page.description || 'التوثيق الرسمي والدليل التفاعلي لمنصة المدرسة الرقمية الذكية — منصة التعلم التفاعلي للمنهج اليمني.';
  const canonical = SITE.url + o.page.url;
  return [
    '<!doctype html>',
    '<html lang="ar" dir="rtl" data-theme="light">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>' + escapeHtml(title) + '</title>',
    '<meta name="description" content="' + escapeHtml(desc) + '">',
    '<link rel="canonical" href="' + canonical + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' + escapeHtml(SITE.name) + '">',
    '<meta property="og:title" content="' + escapeHtml(title) + '">',
    '<meta property="og:description" content="' + escapeHtml(desc) + '">',
    '<meta property="og:url" content="' + canonical + '">',
    '<meta property="og:image" content="' + SITE.url + OG_IMAGE + '">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:locale" content="ar_YE">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:image" content="' + SITE.url + OG_IMAGE + '">',
    '<meta name="theme-color" content="#0b1b33">',
    '<meta name="color-scheme" content="light dark">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<link rel="icon" href="/assets/img/icon-192.png" type="image/png" sizes="192x192">',
    '<link rel="apple-touch-icon" href="/assets/img/icon-192.png">',
    '<link rel="stylesheet" href="/assets/css/site.css">',
    '<link rel="stylesheet" href="/assets/css/interactive.css">',
    '<link rel="stylesheet" href="/assets/css/slides.css">',
    o.page.url === '/academy/' ? '<link rel="stylesheet" href="/assets/css/academy.css">' : '',
    o.page.section === 'media' ? '<link rel="stylesheet" href="/assets/css/media.css">' : '',
    '<script type="application/ld+json">' + jsonLdFor(o) + '</script>',
    '<script>(function(){try{var t=localStorage.getItem("lmsdocs-theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");}}catch(e){}})();</script>',
    '</head>',
  ].join('\n');
}

function topbar() {
  return [
    '<header class="topbar">',
    '<div class="topbar__inner">',
    '<button class="icon-btn menu-btn" type="button" data-menu-toggle aria-label="فتح القائمة" aria-expanded="false" aria-controls="sidebar">☰</button>',
    '<a class="brand" href="/">',
    '<img class="brand__logo" src="/assets/img/logo.png" alt="" width="38" height="38">',
    '<span class="brand__text"><span class="brand__name">' + escapeHtml(SITE.name) + '</span>',
    '<span class="brand__sub">' + escapeHtml(SITE.tagline) + '</span></span>',
    '</a>',
    '<span class="topbar__spacer"></span>',
    '<div class="topbar__actions">',
    '<button class="search-btn" type="button" data-search-toggle aria-label="بحث في التوثيق">',
    '<span aria-hidden="true">⌕</span><span class="search-btn__text">ابحث في التوثيق…</span><kbd>Ctrl K</kbd>',
    '</button>',
    '<button class="icon-btn" type="button" data-theme-toggle aria-label="تبديل الوضع الليلي">☾</button>',
    '<a class="btn btn--ghost" href="' + SITE.app + '" target="_blank" rel="noopener">المنصة ↗</a>',
    '</div>',
    '</div>',
    '</header>',
  ].join('\n');
}

function sidebar(pages, current) {
  const out = ['<aside class="sidebar" id="sidebar" aria-label="قائمة التوثيق">'];
  out.push('<button class="icon-btn sidebar__close" type="button" data-menu-toggle aria-label="إغلاق القائمة">×</button>');
  for (const section of SECTIONS) {
    const items = pages.filter(function (p) { return p.section === section.id && p.layout !== 'home'; });
    if (!items.length) continue;
    out.push('<nav class="sidebar__group" aria-label="' + escapeHtml(section.title) + '">');
    out.push('<p class="sidebar__title">' + escapeHtml(section.title) + '</p>');
    out.push('<ul class="sidebar__list">');
    for (const p of items) {
      const active = p.url === current.url ? ' is-active' : '';
      out.push('<li><a class="sidebar__link' + active + '" href="' + p.url + '"' + (active ? ' aria-current="page"' : '') + '>' + escapeHtml(p.navTitle) + '</a></li>');
    }
    out.push('</ul></nav>');
  }
  out.push('</aside>');
  out.push('<div class="sidebar-overlay" data-sidebar-overlay></div>');
  return out.join('\n');
}

function tocBlock(toc) {
  const items = toc.filter(function (t) { return t.level <= 3; });
  if (items.length < 2) return '<aside class="toc" aria-label="محتويات الصفحة"></aside>';
  const out = ['<aside class="toc" aria-label="محتويات الصفحة">', '<p class="toc__title">في هذه الصفحة</p>', '<ul class="toc__list">'];
  for (const t of items) {
    out.push('<li class="toc__h' + t.level + '"><a href="#' + t.id + '">' + escapeHtml(t.text) + '</a></li>');
  }
  out.push('</ul></aside>');
  return out.join('\n');
}

function breadcrumbs(page, pages) {
  const section = SECTIONS.find(function (s) { return s.id === page.section; });
  const first = pages.find(function (p) { return p.section === page.section && p.layout !== 'home'; });
  const out = ['<nav class="breadcrumbs" aria-label="مسار التنقل">', '<a href="/">الرئيسية</a>'];
  if (section) {
    out.push('<span aria-hidden="true">/</span>');
    if (first && first.url !== page.url) out.push('<a href="' + first.url + '">' + escapeHtml(section.title) + '</a>');
    else out.push('<span>' + escapeHtml(section.title) + '</span>');
  }
  if (page.url !== '/') {
    out.push('<span aria-hidden="true">/</span>');
    out.push('<span>' + escapeHtml(page.navTitle) + '</span>');
  }
  out.push('</nav>');
  return out.join('\n');
}

function pager(prev, next) {
  if (!prev && !next) return '';
  const out = ['<nav class="pager" aria-label="التنقل بين الصفحات">'];
  if (prev) {
    out.push('<a class="pager__prev" href="' + prev.url + '"><span class="pager__label">→ السابق</span><span class="pager__title">' + escapeHtml(prev.navTitle) + '</span></a>');
  } else out.push('<span></span>');
  if (next) {
    out.push('<a class="pager__next" href="' + next.url + '"><span class="pager__label">التالي ←</span><span class="pager__title">' + escapeHtml(next.navTitle) + '</span></a>');
  }
  out.push('</nav>');
  return out.join('\n');
}

function footer() {
  return [
    '<footer class="site-footer">',
    '<span>© ' + SITE.year + ' ' + escapeHtml(SITE.name) + ' — ' + escapeHtml(SITE.brand) + '. جميع الحقوق محفوظة.</span>',
    '<span>آخر تحديث: ' + SITE.updated + ' · <a href="/docs/deployment/">دليل النشر</a> · <a href="' + SITE.app + '" target="_blank" rel="noopener">المنصة</a></span>',
    '</footer>',
  ].join('\n');
}

function searchModal() {
  return [
    '<div class="search-modal" id="search-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-label="بحث في التوثيق">',
    '<div class="search-box">',
    '<div class="search-box__head"><span aria-hidden="true">⌕</span>',
    '<input id="search-input" type="search" placeholder="ابحث عن ميزة، شاشة، أو خطوة…" autocomplete="off" spellcheck="false">',
    '</div>',
    '<ul class="search-results" id="search-results"></ul>',
    '<p class="search-empty" id="search-empty" hidden>اكتب كلمة للبحث في التوثيق والشروحات.</p>',
    '<div class="search-box__foot"><span>↩ للفتح</span><span>↑↓ للتنقل</span><span>Esc للإغلاق</span></div>',
    '</div></div>',
  ].join('\n');
}

function docPage(o) {
  const p = o.page;
  const sectionTitle = (SECTIONS.find(function (s) { return s.id === p.section; }) || {}).title || '';
  const headHtml = [
    '<div class="page-head">',
    '<h1>' + escapeHtml(p.title) + '</h1>',
    p.description ? '<p>' + escapeHtml(p.description) + '</p>' : '',
    '<div class="page-meta"><span class="pill pill--brand">' + escapeHtml(sectionTitle) + '</span>',
    '<span>⏱ قراءة ' + o.minutes + ' دقائق</span>',
    '<span>·</span><span>' + SITE.updated + '</span></div>',
    '</div>',
  ].join('\n');
  if (p.url === '/academy/') {
    return [
      '<div class="shell shell--wide">',
      '<main id="main" class="content content--wide">',
      breadcrumbs(p, o.pages),
      '<article class="aca-article">' + o.html + '</article>',
      pager(o.prev, o.next),
      footer(),
      '</main>',
      '</div>',
      searchModal(),
    ].join('\n');
  }
  return [
    '<div class="shell">',
    sidebar(o.pages, p),
    '<main id="main" class="content"' + (p.section === 'tutorials' ? ' data-progress="1"' : '') + '>',
    breadcrumbs(p, o.pages),
    headHtml,
    '<article class="' + (p.url === '/academy/' ? 'aca-article' : 'prose') + '">' + o.html + '</article>',
    pager(o.prev, o.next),
    footer(),
    '</main>',
    tocBlock(o.toc),
    '</div>',
    searchModal(),
  ].join('\n');
}

function shell(o, extraClass, inner) {
  return [
    head(o),
    '<body class="' + (extraClass || '') + '">',
    '<a class="skip" href="#main">تخطي إلى المحتوى</a>',
    topbar(),
    inner,
    '<script src="/assets/js/interactive.js" defer></script>',
    '<script src="/assets/js/lab.js" defer></script>',
    o.page && o.page.url === '/academy/' ? '<script src="/assets/js/academy.js" defer></script>' : '',
    o.page && o.page.section === 'media' ? '<script src="/assets/js/media.js" defer></script>' : '',
    '<script src="/assets/js/slides.js" defer></script>',
    '<script src="/assets/js/site.js" defer></script>',
    '</body>',
    '</html>',
  ].join('\n');
}

const HOME_CARDS = [
  { href: '/docs/overview/', icon: '◈', title: 'نظرة عامة', desc: 'ما هي المنصة، لمن صُممت، وما الذي يميزها عن أنظمة إدارة التعلم التقليدية.' },
  { href: '/docs/features/', icon: '⚙', title: 'دليل الميزات', desc: 'الميزات العشر المسجّلة في مدير الميزات: التتبع، الملتقى، المعلم الذكي، الفصول، المتأهب، وغيرها.' },
  { href: '/docs/points/', icon: '★', title: 'اقتصاد النقاط', desc: 'كيف يكسب الطالب النقاط ويصرفها، وقواعد فترة السماح لأربعة أشهر دون حجب أي محتوى.' },
  { href: '/docs/tracking/', icon: '↗', title: 'تتبع الطلاب xAPI', desc: 'جلسات الدراسة، مؤشرات الأداء، والعمل المتصل وغير المتصل، ومزامنة ولي الأمر.' },
  { href: '/docs/offline/', icon: '⤓', title: 'العمل دون إنترنت', desc: 'PWA، تخزين الدروس، ومشغّل CourseViewer2 المحلي المصمم لشبكات اليمن الضعيفة.' },
  { href: '/docs/integrations/', icon: '⇄', title: 'التكاملات', desc: 'Engyup، المتأهب، محاكيات PhET، DeepTutor، وOpenMAIC داخل تجربة الدرس الواحدة.' },
  { href: '/docs/deployment/', icon: '☁', title: 'النشر والتشغيل', desc: 'Vercel، Cloudflare Pages وR2، Supabase، والمتغيرات المطلوبة لكل بيئة.' },
  { href: '/docs/api/', icon: '⌘', title: 'واجهات API', desc: 'مجموعات المسارات، المصادقة، وحواجز الميزات في الخادم والواجهة.' },
  { href: '/docs/troubleshooting/', icon: '⚑', title: 'استكشاف الأخطاء', desc: 'أكثر المشكلات شيوعًا وحلولها: الصوت، الصور، تسجيل الدخول، والبناء.' },
  { href: '/booklet/', icon: '▤', title: 'الكتيّب المصوّر', desc: 'ثماني صفحات A4 تُقلَّب تفاعليًا داخل الموقع، مع نسخ PDF جاهزة للطباعة.' },
  { href: '/decks/', icon: '▶', title: 'مركز العروض', desc: 'تسعة عروض تدريبية جاهزة للمعلمين والإدارة وأولياء الأمور.' },
];

const HOME_LABS = [
  { href: '/lab/features/', icon: '⚙', title: 'مدير الميزات', desc: 'فعّل الميزات أو أخفها وشاهد ما يراه الطالب واستجابة الخادم لكل مسار.' },
  { href: '/lab/points/', icon: '★', title: 'حاسبة النقاط', desc: 'اضبط نشاط الشهر واحسب الرصيد وما يمكن فتحه، مع فترة السماح.' },
  { href: '/lab/tracking/', icon: '↗', title: 'محاكي xAPI', desc: 'ابدأ جلسة، اقطع الاتصال، ثم زامن الطابور خطوة بخطوة.' },
  { href: '/lab/lesson/', icon: '▶', title: 'درس تفاعلي', desc: 'درس من ثلاث مراحل مع تصحيح فوري واحتساب نقاط وسجل جلسة.' }
];

const HOME_TRACKS = [
  { title: 'مسار الطالب', desc: 'من إنشاء الحساب إلى إنهاء أول درس والحصول على أول شهادة.', href: '/tutorials/student/', img: '03-my-courses.png' },
  { title: 'مسار المعلم', desc: 'الفصول، دفتر التحضير، استوديو الاختبارات، ومتابعة الطلاب.', href: '/tutorials/teacher/', img: '12-teacher-dashboard.png' },
  { title: 'مسار ولي الأمر', desc: 'ربط الحساب بالابن ومتابعة الوقت والنتائج في الوقت الحقيقي.', href: '/tutorials/parent/', img: '04-progress.png' },
  { title: 'مسار الإدارة والمطور', desc: 'مدير الميزات، الصلاحيات، النشر، وواجهات API.', href: '/tutorials/admin/', img: '10-settings.png' },
];

function homePage(o) {
  const out = [];
  out.push('<div class="shell shell--wide">');
  out.push('<main id="main">');
  out.push('<section class="home-hero">');
  out.push('<span class="home-hero__kicker">الإصدار ' + SITE.year + ' · دليل التشغيل الكامل</span>');
  out.push('<h1>كل ما تحتاجه لتشغيل «المدرسة الرقمية الذكية»<br>في مكان واحد.</h1>');
  out.push('<p>وثائق فنية دقيقة وشروحات خطوة بخطوة مبنيّة على المنصة الحيّة: للطالب، المعلم، ولي الأمر، مدير المدرسة، والمطور. بالعربية، من اليمن، لإدارة صفوف المنهج اليمني من الصف السابع حتى الثاني عشر.</p>');
  out.push('<div class="home-hero__actions">');
  out.push('<a class="btn btn--primary" href="/docs/quickstart/">ابدأ من هنا →</a>');
  out.push('<a class="btn btn--ghost" href="/lab/">المختبر التفاعلي</a>');
  out.push('<a class="btn btn--ghost" href="/tutorials/">الشروحات المصوّرة</a>');
  out.push('<a class="btn btn--ghost" href="' + SITE.app + '" target="_blank" rel="noopener">زيارة المنصة ↗</a>');
  out.push('</div>');
  out.push('<div class="home-stats">');
  out.push('<div class="home-stat"><b>10</b><span>ميزات مُدارة مركزيًا</span></div>');
  out.push('<div class="home-stat"><b>5</b><span>أدوار مستخدمين</span></div>');
  out.push('<div class="home-stat"><b>' + o.pages.length + '</b><span>صفحة توثيق وشروحات</span></div>');
  out.push('<div class="home-stat"><b>24</b><span>لقطة شاشة من المنصة</span></div>');
  out.push('</div>');
  out.push('</section>');

  out.push('<figure class="home-shot"><img src="/assets/img/02-courses-catalog.png" alt="شاشة مقررات المنصة" width="1440" height="900"><figcaption>مكتبة المقررات — الصف العاشر، الفصل الأول، مع تصفية حسب المادة والمرحلة.</figcaption></figure>');

  out.push('<div class="section-head"><h2>اختر مسارك</h2><p>كل مسار يبدأ من الصفر وينتهي بمهمة منجزة.</p></div>');
  out.push('<div class="track-grid">');
  for (const t of HOME_TRACKS) {
    out.push('<article class="track">');
    out.push('<a href="' + t.href + '" aria-label="' + escapeHtml(t.title) + '"><img src="/assets/img/' + t.img + '" alt="' + escapeHtml(t.title) + '" loading="lazy" data-sizes="(max-width: 640px) 88vw, 290px"></a>');
    out.push('<h3><a href="' + t.href + '">' + escapeHtml(t.title) + '</a></h3>');
    out.push('<p>' + escapeHtml(t.desc) + '</p>');
    out.push('</article>');
  }
  out.push('</div>');

  out.push('<div class="section-head"><h2>أقسام التوثيق</h2><p>مرجع تقني مُصنّف حسب الموضوع.</p></div>');
  out.push('<div class="card-grid">');
  for (const c of HOME_CARDS) {
    out.push('<a class="card" href="' + c.href + '">');
    out.push('<span class="card__icon" aria-hidden="true">' + c.icon + '</span>');
    out.push('<span class="card__title">' + escapeHtml(c.title) + '</span>');
    out.push('<span class="card__desc">' + escapeHtml(c.desc) + '</span>');
    out.push('</a>');
  }
  out.push('</div>');

  out.push('<div class="section-head"><h2>المختبر التفاعلي</h2><p>جرّب المنصة بنفسك — بلا تسجيل ولا إعداد.</p></div>');
  out.push('<div class="card-grid">');
  for (const l of HOME_LABS) {
    out.push('<a class="card" href="' + l.href + '">');
    out.push('<span class="card__icon" aria-hidden="true">' + l.icon + '</span>');
    out.push('<span class="card__title">' + escapeHtml(l.title) + '</span>');
    out.push('<span class="card__desc">' + escapeHtml(l.desc) + '</span>');
    out.push('</a>');
  }
  out.push('</div>');

  out.push('<div class="section-head"><h2>الشروحات خطوة بخطوة</h2><p>مبنية على لقطات حقيقية من المنصة.</p></div>');
  out.push('<div class="card-grid">');
  for (const t of o.pages.filter(function (p) { return p.section === 'tutorials' && p.url !== '/tutorials/'; })) {
    out.push('<a class="card" href="' + t.url + '">');
    out.push('<span class="card__title">' + escapeHtml(t.title) + '</span>');
    out.push('<span class="card__desc">' + escapeHtml(t.description) + '</span>');
    out.push('</a>');
  }
  out.push('</div>');

  out.push('<div class="home-cta">');
  out.push('<h2>جاهز للبدء؟</h2>');
  out.push('<p>ابدأ بدليل البدء السريع (خمس دقائق)، ثم افتح شرح الدور الذي يخصّك.</p>');
  out.push('<div class="home-hero__actions"><a class="btn btn--primary" href="/docs/quickstart/">البدء السريع</a><a class="btn btn--ghost" href="/docs/faq/">الأسئلة الشائعة</a></div>');
  out.push('</div>');

  out.push(footer());
  out.push('</main>');
  out.push('</div>');
  out.push(searchModal());
  return out.join('\n');
}

function collectPages() {
  const files = walk(CONTENT, CONTENT).sort();
  const pages = files.map(function (rel) {
    const raw = fs.readFileSync(path.join(CONTENT, rel), 'utf8');
    const fm = parseFrontMatter(raw);
    const url = urlFor(rel);
    return {
      rel,
      url,
      title: fm.data.title || rel,
      navTitle: fm.data.navTitle || fm.data.title || rel,
      description: fm.data.description || '',
      section: fm.data.section || 'start',
      order: Number(fm.data.order || 100),
      layout: fm.data.layout || 'doc',
      body: fm.body,
      out: url === '/' ? path.join(DIST, 'index.html') : path.join(DIST, url.slice(1), 'index.html'),
    };
  });
  const sectionIndex = function (id) {
    const i = SECTIONS.findIndex(function (s) { return s.id === id; });
    return i === -1 ? 99 : i;
  };
  pages.sort(function (a, b) {
    if (a.url === '/') return -1;
    if (b.url === '/') return 1;
    const s = sectionIndex(a.section) - sectionIndex(b.section);
    if (s) return s;
    if (a.order !== b.order) return a.order - b.order;
    return a.title.localeCompare(b.title, 'ar');
  });
  return pages;
}

function buildSearchIndex(pages) {
  const entries = [];
  for (const page of pages) {
    if (page.layout === 'home') continue;
    const md = page.body;
    const parts = md.split(/^## /m);
    const intro = plainText(parts[0]);
    if (intro) entries.push({ url: page.url, title: page.title, section: 'مقدمة', text: intro.slice(0, 500) });
    for (let i = 1; i < parts.length; i++) {
      const lines = parts[i].split('\n');
      const heading = lines[0].trim();
      const text = plainText(lines.slice(1).join('\n'));
      if (!text) continue;
      const pieces = chunk(text, 420);
      pieces.forEach(function (piece, idx) {
        entries.push({
          url: page.url + '#' + slugify(heading) + (idx ? '-p' + (idx + 1) : ''),
          title: page.title,
          section: heading,
          text: piece,
        });
      });
    }
  }
  return entries;
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  fs.mkdirSync(DIST, { recursive: true });
  for (const entry of fs.readdirSync(DIST)) {
    try { fs.rmSync(path.join(DIST, entry), { recursive: true, force: true }); }
    catch (e) { console.warn('could not clean', entry, e.message); }
  }

  const pages = collectPages();
  const ordered = pages.filter(function (p) { return p.layout !== 'home'; });

  let written = 0;
  pages.forEach(function (page) {
    const idx = ordered.indexOf(page);
    const prev = idx > 0 ? ordered[idx - 1] : null;
    const next = idx > -1 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
    const isHome = page.url === '/';

    let inner;
    let toc = [];
    if (isHome) {
      inner = homePage({ page: page, pages: pages });
    } else {
      const rendered = renderMarkdown(page.body);
      toc = rendered.toc;

      const words = plainText(page.body).split(/\s+/).filter(Boolean).length;
      const minutes = Math.max(2, Math.round(words / 180));
      let bodyHtml = rendered.html;
      if (page.url === '/academy/') {
        bodyHtml += '<script type="application/json" id="academy-data">' +
          JSON.stringify(ACADEMY) + '</script>';
      }
      if (page.section === 'media') {
        bodyHtml += '<script type="application/json" id="decks-data">' +
          JSON.stringify(DECKS) + '</script>';
      }
      inner = docPage({ page: page, pages: pages, html: bodyHtml, toc: toc, prev: prev, next: next, minutes: minutes });
    }
    const firstOfSection = ordered.find(function (p) { return p.section === page.section; });
    writeFile(page.out, rewriteImages(shell({
      page: page,
      isHome: isHome,
      sectionUrl: firstOfSection ? firstOfSection.url : '/',
    }, isHome ? 'page-home' : 'page-doc', inner)));
    written++;
  });

  const notFound = {
    url: '/404.html',
    title: 'الصفحة غير موجودة',
    description: 'لم نعثر على الصفحة المطلوبة.',
    section: 'start',
    navTitle: '404',
    layout: 'doc',
  };
  const nfBody = [
    '<div class="page-head"><h1>٤٠٤ — الصفحة غير موجودة</h1><p>الرابط الذي فتحته غير صحيح أو تم نقل الصفحة.</p></div>',
    '<article class="prose"><p>يمكنك البدء من الصفحة الرئيسية، أو استخدام البحث (Ctrl + K) للوصول إلى ما تريد.</p>',
    '<p><a class="btn btn--primary" href="/">العودة للرئيسية</a></p></article>',
    footer(),
  ].join('\n');
  writeFile(path.join(DIST, '404.html'), rewriteImages(shell({ page: notFound, isHome: false }, 'page-doc', [
    '<div class="shell"><main id="main" class="content">', nfBody, '</main>', searchModal(), '</div>',
  ].join('\n'))));

  writeFile(path.join(DIST, 'search-index.json'), JSON.stringify(buildSearchIndex(pages)));

  const urls = pages.map(function (p) {
    return '  <url><loc>' + SITE.url + p.url + '</loc><lastmod>' + new Date().toISOString().slice(0, 10) + '</lastmod><changefreq>weekly</changefreq><priority>' + (p.url === '/' ? '1.0' : '0.8') + '</priority></url>';
  }).join('\n');
  writeFile(path.join(DIST, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n');

  writeFile(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE.url + '/sitemap.xml\n');

  writeFile(path.join(DIST, '_headers'), [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: SAMEORIGIN',
    '  Permissions-Policy: geolocation=(), microphone=(), camera=()',
    '/assets/*',
    '  Cache-Control: public, max-age=604800',
    '/search-index.json',
    '  Cache-Control: public, max-age=3600',
    '/sw.js',
    '  Cache-Control: no-cache',
    '/manifest.webmanifest',
    '  Content-Type: application/manifest+json',
  ].join('\n') + '\n');

  writeFile(path.join(DIST, '_redirects'), '/docs/ /docs/overview/ 302\n');

  writeFile(path.join(DIST, 'manifest.webmanifest'), JSON.stringify({
    name: SITE.name + ' — ' + SITE.tagline,
    short_name: 'توثيق المنصة',
    description: 'التوثيق الرسمي والدليل التفاعلي لمنصة المدرسة الرقمية الذكية.',
    lang: 'ar',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f6f8fb',
    theme_color: '#0b1b33',
    icons: [
      { src: '/assets/img/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  }, null, 2) + '\n');

  writeFile(path.join(DIST, 'sw.js'),
    SW_JS.replace('__BUILD__', BUILD_ID).replace('__PAGES__', JSON.stringify(pages.map(function (p) { return p.url; }))));

  writeFile(path.join(DIST, 'offline', 'index.html'), [
    '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>أوفلاين — التوثيق</title>',
    '<meta name="description" content="هذه الصفحة غير محفوظة على جهازك — يمكنك العودة للصفحات التي زرتها سابقًا.">',
    '<meta name="robots" content="noindex">',
    '<link rel="stylesheet" href="/assets/css/site.css"></head>',
    '<body><main class="shell shell--wide"><div class="content">',
    '<div class="page-head"><h1>لا يوجد اتصال الآن</h1>',
    '<p>هذه الصفحة غير محفوظة على جهازك. الصفحات التي زرتها سابقًا متاحة دون إنترنت.</p></div>',
    '<p><a class="btn btn--primary" href="/">العودة للرئيسية</a></p>',
    '</div></main></body></html>',
  ].join('\n'));

  const viewerPage = {
    url: '/decks/view/', title: 'عارض العرض', navTitle: 'عارض العرض',
    description: 'عارض شرائح مركز العروض — يفتح العرض المحدد داخل الموقع.',
    section: 'media', layout: 'doc', order: 99,
  };
  writeFile(path.join(DIST, 'decks', 'view', 'index.html'), rewriteImages(shell({
    page: viewerPage, isHome: false, sectionUrl: '/decks/',
  }, 'page-doc', docPage({
    page: viewerPage, pages: pages,
    html: '<div data-deck-viewer></div><script type="application/json" id="decks-data">' + JSON.stringify(DECKS) + '</script>',
    toc: [], prev: null, next: null, minutes: 1,
  }))));

  copyDir(ASSETS_SRC, path.join(DIST, 'assets'));

  console.log('pages written:', written);
  console.log('images available:', Object.keys(IMG_MANIFEST).length);
  console.log('search entries:', JSON.parse(fs.readFileSync(path.join(DIST, 'search-index.json'), 'utf8')).length);
}

main();
