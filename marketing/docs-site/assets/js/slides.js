/* Presentation mode: turn any doc page into slides (one per <h2>). */
(function () {
  'use strict';

  if (document.querySelector('[data-flipbook],[data-deck-grid],[data-deck-viewer]')) return;
  var prose = document.querySelector('.prose');
  if (!prose) return;

  var sections = [];
  var current = null;
  Array.prototype.forEach.call(prose.children, function (el) {
    if (el.tagName === 'H2') {
      current = { title: el.textContent.trim(), nodes: [] };
      sections.push(current);
      return;
    }
    if (current) current.nodes.push(el);
  });
  sections = sections.filter(function (s) { return s.nodes.length; });
  if (sections.length < 2) return;

  var overlay = document.createElement('div');
  overlay.className = 'slides';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('aria-label', 'وضع العرض');
  overlay.innerHTML = [
    '<div class="slides__bar">',
    '<span class="slides__title" id="slides-title"></span>',
    '<span class="slides__spacer"></span>',
    '<span class="slides__count" id="slides-count"></span>',
    '<button type="button" class="slides__close" id="slides-close" aria-label="إغلاق العرض">×</button>',
    '</div>',
    '<div class="slides__stage" id="slides-stage"></div>',
    '<div class="slides__foot">',
    '<button type="button" id="slides-prev">→ السابق</button>',
    '<button type="button" class="is-primary" id="slides-next">التالي ←</button>',
    '<span class="slides__spacer"></span>',
    '<span class="slides__hint">← → للتنقل · Esc للإغلاق</span>',
    '<div class="slides__dots" id="slides-dots"></div>',
    '</div>',
  ].join('');
  document.body.appendChild(overlay);

  var stage = overlay.querySelector('#slides-stage');
  var dots = overlay.querySelector('#slides-dots');
  var countEl = overlay.querySelector('#slides-count');
  var index = 0;

  sections.forEach(function (s, i) {
    var slide = document.createElement('section');
    slide.className = 'slide';
    var h = document.createElement('h2');
    h.textContent = s.title;
    slide.appendChild(h);
    s.nodes.forEach(function (n) { slide.appendChild(n.cloneNode(true)); });
    stage.appendChild(slide);

    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'slides__dot';
    d.setAttribute('aria-label', 'الشريحة ' + (i + 1));
    d.addEventListener('click', function () { go(i); });
    dots.appendChild(d);
  });

  var slides = stage.querySelectorAll('.slide');
  var dotEls = dots.querySelectorAll('.slides__dot');

  function go(i) {
    if (i < 0) i = 0;
    if (i >= slides.length) i = slides.length - 1;
    index = i;
    Array.prototype.forEach.call(slides, function (s, k) { s.classList.toggle('is-active', k === i); });
    Array.prototype.forEach.call(dotEls, function (d, k) { d.classList.toggle('is-active', k === i); });
    countEl.textContent = (i + 1) + ' من ' + slides.length;
    stage.scrollTop = 0;
  }

  var lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.getElementById('slides-title').textContent = document.title.split('·')[0].trim();
    go(0);
    overlay.querySelector('#slides-close').focus();
    if (overlay.requestFullscreen) overlay.requestFullscreen().catch(function () {});
  }
  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
  }

  overlay.querySelector('#slides-close').addEventListener('click', close);
  overlay.querySelector('#slides-next').addEventListener('click', function () { go(index + 1); });
  overlay.querySelector('#slides-prev').addEventListener('click', function () { go(index - 1); });

  document.addEventListener('keydown', function (e) {
    if (!overlay.classList.contains('is-open')) {
      if ((e.key === 'p' || e.key === 'P') && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''))) {
        e.preventDefault(); open();
      }
      return;
    }
    if (e.key === 'Tab') {
      var f = Array.prototype.slice.call(overlay.querySelectorAll('button')).filter(function (b) { return !b.disabled && b.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index + 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(index - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(slides.length - 1); }
  });

  var meta = document.querySelector('.page-meta');
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'slides-btn';
  btn.innerHTML = '<span aria-hidden="true">▤</span> عرض الشرائح';
  btn.title = 'اعرض هذه الصفحة كشرائح (P)';
  btn.addEventListener('click', open);
  if (meta) meta.appendChild(btn);
})();
