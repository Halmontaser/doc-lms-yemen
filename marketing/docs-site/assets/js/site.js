/* LMS Yemen docs — vanilla client: theme, search, drawer, TOC spy, copy code. */
(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'lmsdocs-theme';

  /* ---------- theme ---------- */
  var themeBtns = document.querySelectorAll('[data-theme-toggle]');
  function syncThemeIcon() {
    var dark = root.getAttribute('data-theme') === 'dark';
    themeBtns.forEach(function (b) {
      b.setAttribute('aria-label', dark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
      b.innerHTML = dark ? '☀' : '☾';
    });
  }
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      syncThemeIcon();
    });
  });
  syncThemeIcon();

  /* ---------- mobile drawer ---------- */
  var sidebar = document.querySelector('.sidebar');
  var overlay = document.querySelector('.sidebar-overlay');
  function closeDrawer() {
    if (sidebar) sidebar.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    document.body.style.overflow = '';
  }
  document.querySelectorAll('[data-menu-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!sidebar) return;
      var open = sidebar.classList.toggle('is-open');
      if (overlay) overlay.classList.toggle('is-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  if (overlay) overlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- copy code ---------- */
  document.querySelectorAll('.code-block').forEach(function (block) {
    var btn = document.createElement('button');
    btn.className = 'code-copy';
    btn.type = 'button';
    btn.textContent = 'نسخ';
    btn.addEventListener('click', function () {
      var code = block.querySelector('code');
      if (!code) return;
      var text = code.innerText;
      var done = function () { btn.textContent = 'تم النسخ'; setTimeout(function () { btn.textContent = 'نسخ'; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta); done();
      }
    });
    block.appendChild(btn);
  });

  /* ---------- TOC scroll spy ---------- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc__list a'));
  if (tocLinks.length) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var heads = document.querySelectorAll('.prose h2[id], .prose h3[id]');
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) visible.add(en.target.id); else visible.delete(en.target.id);
      });
      var activeId = null;
      for (var i = 0; i < heads.length; i++) {
        if (visible.has(heads[i].id)) { activeId = heads[i].id; break; }
      }
      if (!activeId) {
        var passed = null;
        for (var j = 0; j < heads.length; j++) {
          if (heads[j].getBoundingClientRect().top < 140) passed = heads[j].id;
        }
        activeId = passed;
      }
      tocLinks.forEach(function (a) { a.classList.remove('is-active'); });
      if (activeId && byId[activeId]) byId[activeId].classList.add('is-active');
    }, { rootMargin: '-90px 0px -65% 0px', threshold: [0, 1] });
    heads.forEach(function (h) { io.observe(h); });
  }

  /* ---------- reading progress ---------- */
  var prose = document.querySelector('.prose');
  if (prose) {
    var bar = document.createElement('div');
    bar.className = 'readbar';
    bar.setAttribute('aria-hidden', 'true');
    var fill = document.createElement('div');
    fill.className = 'readbar__fill';
    bar.appendChild(fill);
    document.body.appendChild(bar);
    var ticking = false;
    var paint = function () {
      var rect = prose.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var done = total > 40 ? Math.min(1, Math.max(0, (-rect.top) / total)) : 0;
      fill.style.width = (done * 100).toFixed(1) + '%';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(paint); }
    }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  /* ---------- back to top ---------- */
  var toTop = document.createElement('button');
  toTop.type = 'button';
  toTop.className = 'to-top';
  toTop.textContent = '↑';
  toTop.setAttribute('aria-label', 'العودة إلى أعلى الصفحة');
  document.body.appendChild(toTop);
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  window.addEventListener('scroll', function () {
    toTop.classList.toggle('is-on', window.scrollY > 700);
  }, { passive: true });

  /* ---------- image lightbox ---------- */
  var lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'عرض الصورة بالحجم الكامل');
  var lbImg = document.createElement('img');
  lbImg.alt = '';
  var lbClose = document.createElement('button');
  lbClose.type = 'button';
  lbClose.className = 'lightbox__close';
  lbClose.textContent = '×';
  lbClose.setAttribute('aria-label', 'إغلاق الصورة');
  lb.appendChild(lbImg);
  lb.appendChild(lbClose);
  document.body.appendChild(lb);
  var lbLast = null;
  function closeLightbox() {
    lb.classList.remove('is-open');
    document.body.style.overflow = '';
    if (lbLast && lbLast.focus) lbLast.focus();
  }
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target === lbClose) closeLightbox(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && lb.classList.contains('is-open')) closeLightbox();
  });
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target || !target.closest) return;
    var img = target.closest('.prose figure img, .tour__stage img, .aca-figure img');
    if (!img) return;
    lbLast = img;
    e.preventDefault();
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt || '';
    lb.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    lbClose.focus();
  });

  /* ---------- mobile table of contents ---------- */
  var tocList = document.querySelector('.toc__list');
  var articleEl = document.querySelector('.prose');
  if (tocList && articleEl && window.matchMedia('(max-width: 1180px)').matches) {
    var details = document.createElement('details');
    details.className = 'mobile-toc';
    var summary = document.createElement('summary');
    summary.textContent = 'في هذه الصفحة';
    details.appendChild(summary);
    details.appendChild(tocList.cloneNode(true));
    articleEl.parentNode.insertBefore(details, articleEl);
  }

  /* ---------- offline support (PWA) + update prompt ---------- */
  if ('serviceWorker' in navigator) {
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });

    var toast = null;
    function offerUpdate(worker) {
      if (toast || !worker) return;
      toast = document.createElement('div');
      toast.className = 'update-toast';
      toast.setAttribute('role', 'status');
      var text = document.createElement('span');
      text.textContent = 'نسخة جديدة من التوثيق متاحة.';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'تحديث الآن';
      btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.textContent = 'جارٍ التحديث…';
        worker.postMessage('SKIP_WAITING');
      });
      var close = document.createElement('button');
      close.type = 'button';
      close.textContent = 'لاحقًا';
      close.setAttribute('aria-label', 'تأجيل التحديث');
      close.addEventListener('click', function () { toast.remove(); toast = null; });
      toast.appendChild(text);
      toast.appendChild(btn);
      toast.appendChild(close);
      document.body.appendChild(toast);
    }

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', function () {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(installing);
          });
        });
      }).catch(function () {});
    });
  }

  /* ---------- search ---------- */
  var modal = document.getElementById('search-modal');
  if (!modal) return;
  var input = document.getElementById('search-input');
  var list = document.getElementById('search-results');
  var empty = document.getElementById('search-empty');
  var indexData = null;
  var loading = false;

  var AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/g;
  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(AR_DIACRITICS, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var lastFocus = null;
  function focusables() {
    return Array.prototype.slice.call(modal.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return !el.disabled && el.offsetParent !== null; });
  }
  function openSearch() {
    lastFocus = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('[data-search-toggle]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    document.body.style.overflow = 'hidden';
    if (!indexData && !loading) {
      loading = true;
      fetch('/search-index.json').then(function (r) { return r.json(); }).then(function (data) {
        indexData = data;
        loading = false;
        if (input.value.trim()) runSearch(input.value);
      }).catch(function () { loading = false; });
    }
    setTimeout(function () { input.focus(); input.select(); }, 30);
  }
  function closeSearch() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('[data-search-toggle]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.querySelectorAll('[data-search-toggle]').forEach(function (b) {
    b.addEventListener('click', openSearch);
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) closeSearch(); });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
      e.preventDefault(); openSearch();
    }
    if (e.key === 'Escape' && modal.classList.contains('is-open')) { e.preventDefault(); closeSearch(); }
    if (e.key === 'Tab' && modal.classList.contains('is-open')) {
      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  var activeIdx = -1;
  function runSearch(q) {
    var query = norm(q);
    list.innerHTML = '';
    activeIdx = -1;
    if (!query || !indexData) {
      empty.textContent = indexData ? 'اكتب كلمة للبحث في التوثيق والشروحات.' : 'جارٍ تحميل الفهرس…';
      empty.hidden = false;
      return;
    }
    var terms = query.split(' ').filter(Boolean);
    var scored = [];
    for (var i = 0; i < indexData.length; i++) {
      var doc = indexData[i];
      var hay = doc._n || (doc._n = norm(doc.title + ' ' + doc.section + ' ' + doc.text));
      var score = 0;
      for (var t = 0; t < terms.length; t++) {
        if (hay.indexOf(terms[t]) === -1) { score = -1; break; }
        score += hay.split(terms[t]).length - 1;
      }
      if (score > 0) {
        if (norm(doc.title).indexOf(query) === 0) score += 40;
        else if (norm(doc.title).indexOf(query) > -1) score += 18;
        scored.push({ doc: doc, score: score });
      }
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    var top = scored.slice(0, 24);
    empty.hidden = top.length > 0;
    if (!top.length) empty.textContent = 'لا نتائج مطابقة. جرّب كلمة أخرى مثل «النقاط» أو «المعلم».';
    top.forEach(function (r) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = r.doc.url;
      var label = document.createElement('strong');
      label.textContent = r.doc.title;
      var small = document.createElement('small');
      small.textContent = (r.doc.section ? r.doc.section + ' · ' : '') + r.doc.text.slice(0, 110) + '…';
      a.appendChild(label); a.appendChild(small);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  input.addEventListener('input', function () { runSearch(input.value); });
  input.addEventListener('keydown', function (e) {
    var items = Array.prototype.slice.call(list.querySelectorAll('a'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      items.forEach(function (a) { a.classList.remove('is-active'); });
      activeIdx = e.key === 'ArrowDown' ? Math.min(activeIdx + 1, items.length - 1) : Math.max(activeIdx - 1, 0);
      items[activeIdx].classList.add('is-active');
      items[activeIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && activeIdx > -1 && items[activeIdx]) {
      e.preventDefault(); window.location.href = items[activeIdx].getAttribute('href');
    }
  });
})();
