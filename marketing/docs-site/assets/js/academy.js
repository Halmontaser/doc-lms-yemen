/* Academy — a fully static, offline-capable interactive tutorial. */
(function () {
  'use strict';

  var dataEl = document.getElementById('academy-data');
  var host = document.getElementById('academy');
  if (!dataEl || !host) return;

  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var KEY = 'lmsdocs-academy-v1';
  var state = { done: {}, answers: {}, name: '' };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.done = saved.done || {};
      state.answers = saved.answers || {};
      state.name = saved.name || '';
    }
  } catch (e) {}

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  var entries = [];
  DATA.modules.forEach(function (m) {
    m.lessons.forEach(function (l) {
      entries.push({ lesson: l, module: m });
    });
  });
  var TOTAL = entries.length;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function doneCount() {
    return entries.filter(function (e) { return state.done[e.lesson.id]; }).length;
  }
  function allDone() { return doneCount() === TOTAL; }

  /* ---------------- shell ---------------- */
  host.innerHTML = [
    '<div class="academy">',
    '  <header class="aca-head">',
    '    <div class="aca-head__text"><h1>' + esc(DATA.title) + '</h1><p>' + esc(DATA.subtitle) + '</p></div>',
    '    <div class="aca-head__progress">',
    '      <div class="aca-head__bar"><div class="aca-head__fill" id="aca-fill"></div></div>',
    '      <div class="aca-head__meta"><span id="aca-count"></span><a href="#" id="aca-resume">متابعة من حيث توقفت ←</a></div>',
    '    </div>',
    '  </header>',
    '  <aside class="aca-side" aria-label="دروس الأكاديمية">',
    '    <div class="aca-side__title">الوحدات والدروس</div>',
    '    <div id="aca-modules"></div>',
    '    <div class="aca-mod"><a class="aca-link" href="#certificate" id="aca-cert-link">◆ شهادة الإتمام</a></div>',
    '  </aside>',
    '  <main class="aca-main" id="aca-main" tabindex="-1"></main>',
    '</div>',
  ].join('\n');

  var main = document.getElementById('aca-main');
  var fill = document.getElementById('aca-fill');
  var countEl = document.getElementById('aca-count');
  var modulesBox = document.getElementById('aca-modules');

  /* ---------------- sidebar ---------------- */
  function renderSidebar(activeId) {
    var html = '';
    DATA.modules.forEach(function (m, mi) {
      var done = m.lessons.filter(function (l) { return state.done[l.id]; }).length;
      var open = m.lessons.some(function (l) { return l.id === activeId; }) || mi === 0;
      html += '<div class="aca-mod">';
      html += '<button class="aca-mod__btn" type="button" data-mod="' + mi + '" aria-expanded="' + open + '">' +
        '<span class="aca-mod__icon" aria-hidden="true">' + esc(m.icon || '•') + '</span>' +
        '<span>' + esc(m.title) + '</span>' +
        '<span class="aca-mod__count">' + done + '/' + m.lessons.length + '</span></button>';
      html += '<ul class="aca-mod__list"' + (open ? '' : ' hidden') + '>';
      m.lessons.forEach(function (l) {
        var isDone = !!state.done[l.id];
        var cls = 'aca-link' + (l.id === activeId ? ' is-active' : '') + (isDone ? ' is-done' : '');
        html += '<li><a class="' + cls + '" href="#' + esc(l.id) + '">' +
          '<span class="aca-link__dot" aria-hidden="true">✓</span>' + esc(l.title) + '</a></li>';
      });
      html += '</ul></div>';
    });
    modulesBox.innerHTML = html;

    modulesBox.querySelectorAll('.aca-mod__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var list = btn.nextElementSibling;
        var open = list.hasAttribute('hidden');
        if (open) list.removeAttribute('hidden'); else list.setAttribute('hidden', '');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });

    var certLink = document.getElementById('aca-cert-link');
    if (certLink) {
      certLink.style.opacity = allDone() ? '1' : '.45';
      certLink.title = allDone() ? '' : 'أكمل كل الدروس أولًا';
    }
  }

  function renderHead() {
    var done = doneCount();
    var pct = Math.round((done / TOTAL) * 100);
    fill.style.width = pct + '%';
    countEl.textContent = 'أكملت ' + done + ' من ' + TOTAL + ' درسًا · ' + pct + '%';
  }

  /* ---------------- lesson ---------------- */
  function imageFor(stem, alt) {
    if (!stem) return '';
    return '<figure class="aca-figure"><img src="/assets/img/' + stem + '-960.webp" srcset="/assets/img/' +
      stem + '-480.webp 480w, /assets/img/' + stem + '-960.webp 960w, /assets/img/' + stem +
      '-1440.webp 1440w" sizes="(max-width: 900px) 92vw, 720px" alt="' + esc(alt) +
      '" loading="lazy" decoding="async"><figcaption>' + esc(alt) + '</figcaption></figure>';
  }

  function quizHtml(entry) {
    var q = entry.lesson.quiz;
    if (!q) return '';
    var answered = state.answers[entry.lesson.id];
    var html = '<section class="aca-quiz" data-quiz="' + esc(entry.lesson.id) + '">' +
      '<div class="aca-quiz__kicker">تحقق سريع</div><h3>' + esc(q.q) + '</h3><div class="aca-quiz__opts">';
    q.options.forEach(function (opt, i) {
      var cls = 'aca-quiz__opt';
      if (answered !== undefined) {
        if (i === q.answer) cls += ' is-correct';
        else if (i === answered) cls += ' is-wrong';
      }
      html += '<button type="button" class="' + cls + '" data-opt="' + i + '"' +
        (answered !== undefined ? ' disabled' : '') + '>' + esc(opt) + '</button>';
    });
    html += '</div>';
    if (answered !== undefined) {
      html += '<p class="aca-quiz__explain">' + esc(q.explain || '') + '</p>';
    }
    return html + '</section>';
  }

  function renderLesson(entry) {
    var l = entry.lesson;
    var idx = entries.indexOf(entry);
    var isDone = !!state.done[l.id];
    var answered = state.answers[l.id];
    var canComplete = !l.quiz || answered !== undefined || isDone;

    var html = '<article class="aca-card">';
    html += '<div class="aca-kicker"><strong>' + esc(entry.module.title) + '</strong><span>·</span><span>درس ' +
      (idx + 1) + ' من ' + TOTAL + '</span><span>·</span><span>' + (l.minutes || 3) + ' دقائق</span>' +
      (isDone ? '<span class="aca-done-badge">✓ مكتمل</span>' : '') + '</div>';
    html += '<h2 class="aca-title">' + esc(l.title) + '</h2>';
    html += '<p class="aca-intro">' + esc(l.intro || '') + '</p>';
    html += imageFor(l.image, l.title);
    if (l.steps && l.steps.length) {
      html += '<ol class="aca-steps">' + l.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    }
    if (l.code) html += '<div class="aca-code"><pre dir="ltr">' + esc(l.code) + '</pre></div>';
    if (l.tip) html += '<div class="aca-tip"><b>نصيحة:</b> ' + esc(l.tip) + '</div>';
    html += quizHtml(entry);
    html += '<nav class="aca-nav">';
    html += '<a class="btn btn--ghost btn--sm" href="#' + (entries[idx - 1] ? entries[idx - 1].lesson.id : '') + '"' +
      (idx === 0 ? ' aria-disabled="true" style="opacity:.4;pointer-events:none"' : '') + '>→ السابق</a>';
    html += '<span class="aca-nav__spacer"></span>';
    if (!isDone) {
      html += '<button type="button" class="btn btn--primary btn--sm" id="aca-complete"' +
        (canComplete ? '' : ' disabled title="أجب على السؤال أولًا"') + '>إكمال الدرس ✓</button>';
    } else if (idx < TOTAL - 1) {
      html += '<a class="btn btn--primary btn--sm" href="#' + entries[idx + 1].lesson.id + '">الدرس التالي ←</a>';
    } else {
      html += '<a class="btn btn--primary btn--sm" href="#certificate">شهادتك ←</a>';
    }
    if (idx < TOTAL - 1 && !isDone) {
      html += '<a class="btn btn--ghost btn--sm" href="#' + entries[idx + 1].lesson.id + '">تخطي</a>';
    }
    html += '</nav></article>';

    main.innerHTML = html;

    main.querySelectorAll('.aca-quiz__opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = Number(btn.getAttribute('data-opt'));
        state.answers[l.id] = val;
        save();
        renderLesson(entry);
      });
    });
    var complete = document.getElementById('aca-complete');
    if (complete) {
      complete.addEventListener('click', function () {
        state.done[l.id] = true;
        save();
        renderHead();
        renderSidebar(l.id);
        var next = entries[idx + 1];
        if (next) location.hash = '#' + next.lesson.id;
        else location.hash = '#certificate';
      });
    }
    renderSidebar(l.id);
    renderHead();
  }

  /* ---------------- certificate ---------------- */
  function renderCertificate() {
    var done = doneCount();
    if (done < TOTAL) {
      main.innerHTML = '<div class="aca-card aca-empty"><h2>لم تُكمل الدروس بعد</h2>' +
        '<p>أكملت ' + done + ' من ' + TOTAL + ' درسًا. أكمل الباقي لتفتح الشهادة.</p>' +
        '<p><a class="btn btn--primary btn--sm" href="#' + entries[0].lesson.id + '">ابدأ الدرس الأول</a></p></div>';
      renderSidebar('');
      renderHead();
      return;
    }
    var today = new Intl.DateTimeFormat('ar-YE', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
    var ref = 'LMS-' + Math.abs(hash(state.name + today)).toString(36).toUpperCase().slice(0, 6);
    var html = '<article class="aca-cert" id="aca-cert">' +
      '<img class="aca-cert__logo" src="/assets/img/logo-480.webp" alt="">' +
      '<h2>' + esc(DATA.certificate.title) + '</h2>' +
      '<p class="aca-cert__sub">' + esc(DATA.title) + ' · المدرسة الرقمية الذكية</p>' +
      '<div class="aca-cert__name" id="aca-cert-name">' + esc(state.name || 'اسم المتعلم') + '</div>' +
      '<p class="aca-cert__body">أتمّ بنجاح <b>' + TOTAL + '</b> درسًا تفاعليًا موزّعة على <b>' + DATA.modules.length +
      '</b> وحدات، شملت: ' + esc(DATA.modules.map(function (m) { return m.title; }).join('، ')) + '.</p>' +
      '<div class="aca-cert__meta"><span>تاريخ الإتمام: ' + esc(today) + '</span><span>المرجع: ' + ref + '</span></div>' +
      '</article>';
    html += '<div class="aca-cert__form"><input id="aca-name" type="text" placeholder="اكتب اسمك على الشهادة" value="' +
      esc(state.name) + '" aria-label="الاسم على الشهادة"><button type="button" class="btn btn--primary btn--sm" id="aca-save-name">حفظ الاسم</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" id="aca-print">طباعة الشهادة</button></div>';
    html += '<p class="aca-cert__sub" style="text-align:center">' + esc(DATA.certificate.note) + '</p>';
    html += '<p style="text-align:center"><button type="button" class="btn btn--ghost btn--sm" id="aca-reset">إعادة الأكاديمية من البداية</button></p>';
    main.innerHTML = html;

    var nameInput = document.getElementById('aca-name');
    document.getElementById('aca-save-name').addEventListener('click', function () {
      state.name = nameInput.value.trim();
      save();
      document.getElementById('aca-cert-name').textContent = state.name || 'اسم المتعلم';
    });
    nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('aca-save-name').click(); });
    document.getElementById('aca-print').addEventListener('click', function () { window.print(); });
    document.getElementById('aca-reset').addEventListener('click', function () {
      if (!confirm('سيُحذف تقدمك في الأكاديمية. متابعة؟')) return;
      state.done = {}; state.answers = {}; state.name = '';
      save();
      location.hash = '#' + entries[0].lesson.id;
    });
    renderSidebar('');
    renderHead();
  }

  function hash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) - h + str.charCodeAt(i)) | 0; }
    return h;
  }

  /* ---------------- router ---------------- */
  function route() {
    var id = (location.hash || '').replace('#', '');
    if (id === 'certificate') return renderCertificate();
    var entry = entries.filter(function (e) { return e.lesson.id === id; })[0];
    if (!entry) {
      var next = entries.filter(function (e) { return !state.done[e.lesson.id]; })[0] || entries[0];
      if (location.hash !== '#' + next.lesson.id) { location.replace('#' + next.lesson.id); return; }
      entry = next;
    }
    renderLesson(entry);
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  document.getElementById('aca-resume').addEventListener('click', function (e) {
    e.preventDefault();
    var next = entries.filter(function (e2) { return !state.done[e2.lesson.id]; })[0] || entries[TOTAL - 1];
    location.hash = '#' + next.lesson.id;
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var id = (location.hash || '').replace('#', '');
    var idx = entries.findIndex(function (en) { return en.lesson.id === id; });
    if (idx === -1) return;
    if (e.key === 'ArrowLeft' && idx < TOTAL - 1) { location.hash = '#' + entries[idx + 1].lesson.id; }
    if (e.key === 'ArrowRight' && idx > 0) { location.hash = '#' + entries[idx - 1].lesson.id; }
  });

  window.addEventListener('hashchange', route);
  route();
})();
