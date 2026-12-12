/* Booklet flipbook + slide-deck hub. */
(function () {
  'use strict';

  var PAGES = 8;

  function img(i, size) {
    return '/assets/img/booklet-' + i + '-' + size + '.webp';
  }

  /* ---------------- flipbook ---------------- */
  var flip = document.querySelector('[data-flipbook]');
  if (flip) {
    var index = 1;
    var translate = function (dir) {
      var next = index + dir;
      if (next < 1) next = PAGES;
      if (next > PAGES) next = 1;
      index = next;
      render();
    };

    flip.innerHTML = [
      '<div class="flip">',
      '<div class="flip__stage"><img id="flip-img" alt="" loading="eager" decoding="async"></div>',
      '<div class="flip__thumbs" id="flip-thumbs"></div>',
      '<div class="flip__bar">',
      '<button type="button" class="btn btn--ghost btn--sm" id="flip-prev">→ السابق</button>',
      '<span class="flip__count" id="flip-count" aria-live="polite"></span>',
      '<button type="button" class="btn btn--primary btn--sm" id="flip-next">التالي ←</button>',
      '<span class="flip__spacer"></span>',
      '<a class="btn btn--ghost btn--sm" id="flip-pdf" href="/assets/pdf/LMS-Yemen-Booklet.pdf" download>تنزيل PDF</a>',
      '</div>',
      '</div>',
    ].join('');

    var imgEl = document.getElementById('flip-img');
    var countEl = document.getElementById('flip-count');
    var thumbs = document.getElementById('flip-thumbs');

    for (var i = 1; i <= PAGES; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'flip__thumb';
      b.setAttribute('aria-label', 'الصفحة ' + i);
      var im = document.createElement('img');
      im.src = img(i, '480');
      im.alt = '';
      im.loading = 'lazy';
      b.appendChild(im);
      (function (n) {
        b.addEventListener('click', function () { index = n; render(); });
      })(i);
      thumbs.appendChild(b);
    }

    function render() {
      imgEl.src = img(index, 'full');
      imgEl.alt = 'صفحة ' + index + ' من الكتيّب المصوّر';
      countEl.textContent = 'صفحة ' + index + ' من ' + PAGES;
      Array.prototype.forEach.call(thumbs.children, function (t, k) {
        t.classList.toggle('is-active', k + 1 === index);
      });
    }

    document.getElementById('flip-prev').addEventListener('click', function () { translate(-1); });
    document.getElementById('flip-next').addEventListener('click', function () { translate(1); });
    flip.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); translate(1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); translate(-1); }
    });
    flip.setAttribute('tabindex', '0');

    var startX = null;
    var stage = flip.querySelector('.flip__stage');
    stage.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) translate(dx > 0 ? -1 : 1);
      startX = null;
    });

    render();
  }

  /* ---------------- decks ---------------- */
  function decks() {
    var el = document.getElementById('decks-data');
    if (!el) return [];
    try { return JSON.parse(el.textContent); } catch (e) { return []; }
  }

  var grid = document.querySelector('[data-deck-grid]');
  if (grid) {
    var list = decks();
    var html = list.map(function (d, i) {
      return '<a class="deck-card" href="/decks/view/?d=' + encodeURIComponent(d.id) + '">' +
        '<span class="deck-card__icon" aria-hidden="true">' + (d.icon || '▶') + '</span>' +
        '<span class="deck-card__title">' + d.title + '</span>' +
        '<span class="deck-card__desc">' + d.desc + '</span>' +
        '<span class="deck-card__meta">' + (d.slides ? d.slides + ' شريحة · ' : '') + 'اعرض الآن ←</span></a>';
    }).join('');
    grid.innerHTML = html || '<p>لا توجد عروض.</p>';
  }

  var viewer = document.querySelector('[data-deck-viewer]');
  if (viewer) {
    var list2 = decks();
    var id = new URLSearchParams(location.search).get('d');
    var deck = null;
    for (var k = 0; k < list2.length; k++) if (list2[k].id === id) deck = list2[k];
    if (!deck) {
      viewer.innerHTML = '<div class="deck-viewer"><div class="deck-viewer__bar">' +
        '<span class="deck-viewer__title">لم يُحدَّد عرض</span>' +
        '<a class="btn btn--ghost btn--sm" href="/decks/">كل العروض</a></div>' +
        '<div style="padding:24px;text-align:center;color:var(--muted)">اختر عرضًا من <a href="/decks/">مركز العروض</a>.</div></div>';
      return;
    }
    document.title = deck.title + ' · مركز العروض';
    var h1 = document.querySelector('.page-head h1');
    if (h1) h1.textContent = deck.title;
    viewer.innerHTML = '<div class="deck-viewer">' +
      '<div class="deck-viewer__bar">' +
      '<span class="deck-viewer__title">' + (deck.slides ? deck.slides + ' شريحة' : 'عرض') + '</span>' +
      '<span class="flip__spacer"></span>' +
      '<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="/assets/decks/' + deck.file + '">فتح في تبويب ↗</a>' +
      '<a class="btn btn--ghost btn--sm" href="/decks/">كل العروض</a>' +
      '</div>' +
      '<iframe src="/assets/decks/' + deck.file + '" title="' + deck.title + '" loading="lazy"></iframe>' +
      '</div>';
  }
})();
