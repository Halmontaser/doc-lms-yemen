/* Interactive layer: guided tours, knowledge checks, tutorial progress. */
(function () {
  'use strict';

  var STORE = 'lmsdocs-progress:';

  /* ============================ GUIDED TOUR ============================ */
  function initTour(root) {
    var steps = [];
    var nodes = root.querySelectorAll('.tour__step');
    for (var i = 0; i < nodes.length; i++) {
      steps.push({
        x: parseFloat(nodes[i].getAttribute('data-x') || '50'),
        y: parseFloat(nodes[i].getAttribute('data-y') || '50'),
        title: nodes[i].getAttribute('data-title') || '',
        text: nodes[i].getAttribute('data-text') || ''
      });
    }
    if (!steps.length) return;

    var src = root.getAttribute('data-image') || '';
    var alt = root.getAttribute('data-caption') || 'جولة تفاعلية';
    root.textContent = '';

    var stage = document.createElement('div');
    stage.className = 'tour__stage';
    var img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    stage.appendChild(img);

    var pins = steps.map(function (s, idx) {
      var pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'tour__pin';
      pin.textContent = String(idx + 1);
      pin.style.left = s.x + '%';
      pin.style.top = s.y + '%';
      pin.setAttribute('aria-label', s.title);
      pin.addEventListener('click', function () { go(idx); });
      stage.appendChild(pin);
      return pin;
    });

    var panel = document.createElement('div');
    panel.className = 'tour__panel';
    panel.innerHTML = [
      '<div class="tour__top"><span class="tour__count"></span></div>',
      '<p class="tour__title"></p>',
      '<p class="tour__text" aria-live="polite"></p>',
      '<div class="tour__bar">',
      '<button type="button" class="btn btn--primary btn--sm" data-tour-next>ابدأ الجولة</button>',
      '<button type="button" class="btn btn--ghost btn--sm" data-tour-prev>السابق</button>',
      '<div class="tour__dots"></div>',
      '</div>'
    ].join('');
    root.appendChild(stage);
    root.appendChild(panel);

    var countEl = panel.querySelector('.tour__count');
    var titleEl = panel.querySelector('.tour__title');
    var textEl = panel.querySelector('.tour__text');
    var nextBtn = panel.querySelector('[data-tour-next]');
    var prevBtn = panel.querySelector('[data-tour-prev]');
    var dotsEl = panel.querySelector('.tour__dots');

    var dots = steps.map(function (s, idx) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'tour__dot';
      d.setAttribute('aria-label', 'الخطوة ' + (idx + 1));
      d.addEventListener('click', function () { go(idx); });
      dotsEl.appendChild(d);
      return d;
    });

    var index = -1;

    function render() {
      pins.forEach(function (p, i) { p.classList.toggle('is-active', i === index); });
      dots.forEach(function (d, i) { d.classList.toggle('is-active', i === index); });
      if (index < 0) {
        countEl.textContent = steps.length + ' نقاط تفاعلية';
        titleEl.textContent = 'جولة على الشاشة';
        textEl.textContent = 'اضغط «ابدأ الجولة» أو أي رقم على الصورة لشرح كل جزء من الشاشة.';
        nextBtn.textContent = 'ابدأ الجولة';
        prevBtn.disabled = true;
        return;
      }
      var s = steps[index];
      countEl.textContent = 'الخطوة ' + (index + 1) + ' من ' + steps.length;
      titleEl.textContent = s.title;
      textEl.textContent = s.text;
      nextBtn.textContent = index === steps.length - 1 ? 'إعادة من البداية' : 'التالي';
      prevBtn.disabled = index === 0;
    }

    function go(i) {
      index = i;
      render();
      root.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    nextBtn.addEventListener('click', function () {
      if (index < 0) return go(0);
      if (index >= steps.length - 1) return go(0);
      go(index + 1);
    });
    prevBtn.addEventListener('click', function () {
      if (index > 0) go(index - 1);
    });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); nextBtn.click(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); prevBtn.click(); }
    });
    render();
  }

  /* ============================ QUIZ / CHECK ============================ */
  function initQuiz(root) {
    var dataEl = root.querySelector('script.quiz-data');
    if (!dataEl) return;
    var data;
    try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var questions = data.questions || [];
    if (!questions.length) return;

    root.textContent = '';
    root.classList.add('quiz');
    var head = document.createElement('div');
    head.className = 'quiz__head';
    head.innerHTML = '<span class="quiz__kicker">تحقق من فهمك</span>';
    root.appendChild(head);
    var title = document.createElement('h3');
    title.className = 'quiz__title';
    title.textContent = data.title || 'اختبار قصير';
    root.appendChild(title);

    var answered = 0;
    var correct = 0;
    var resultBox = null;

    function finish() {
      var pct = Math.round((correct / questions.length) * 100);
      resultBox = document.createElement('div');
      resultBox.className = 'quiz__result';
      resultBox.innerHTML = '<div><div class="quiz__score">' + correct + ' / ' + questions.length +
        ' <small>(' + pct + '%)</small></div><small style="color:var(--muted)">' +
        (pct === 100 ? 'ممتاز — أتقنت هذا الشرح.' : pct >= 60 ? 'جيد — راجع النقاط التي أخطأت فيها.' : 'أعد قراءة الخطوات ثم حاول مرة أخرى.') +
        '</small></div>';
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn btn--ghost btn--sm';
      retry.textContent = 'إعادة المحاولة';
      retry.addEventListener('click', function () { root.textContent = ''; initQuizFromData(root, data); });
      resultBox.appendChild(retry);
      root.appendChild(resultBox);
    }

    questions.forEach(function (q, qi) {
      var box = document.createElement('div');
      box.className = 'quiz__q';
      var h = document.createElement('h4');
      h.textContent = (qi + 1) + '. ' + q.q;
      box.appendChild(h);
      var opts = document.createElement('div');
      opts.className = 'quiz__opts';
      var blocked = false;
      (q.options || []).forEach(function (opt, oi) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'quiz__opt';
        b.textContent = opt;
        b.addEventListener('click', function () {
          if (blocked) return;
          blocked = true;
          var buttons = opts.querySelectorAll('button');
          for (var k = 0; k < buttons.length; k++) buttons[k].disabled = true;
          buttons[q.answer].classList.add('is-correct');
          if (oi === q.answer) correct++;
          else b.classList.add('is-wrong');
          if (q.explain) {
            var ex = document.createElement('p');
            ex.className = 'quiz__explain';
            ex.textContent = q.explain;
            box.appendChild(ex);
          }
          answered++;
          if (answered === questions.length) finish();
        });
        opts.appendChild(b);
      });
      box.appendChild(opts);
      root.appendChild(box);
    });
  }

  function initQuizFromData(root, data) {
    var holder = document.createElement('div');
    var s = document.createElement('script');
    s.type = 'application/json';
    s.className = 'quiz-data';
    s.textContent = JSON.stringify(data);
    holder.appendChild(s);
    root.appendChild(holder);
    initQuiz(root);
  }

  /* ============================ TUTORIAL PROGRESS ============================ */
  function initProgress() {
    var main = document.querySelector('[data-progress]');
    if (!main) return;
    var article = main.querySelector('.prose');
    if (!article) return;
    var heads = [];
    var all = article.querySelectorAll('h2');
    for (var i = 0; i < all.length; i++) {
      var t = (all[i].textContent || '').trim();
      if (!t) continue;
      if (t.indexOf('إن لم تنجح') === 0) continue;
      if (t.indexOf('الخطوة التالية') === 0) continue;
      if (!/^(الخطوة|\d+\.)/.test(t)) continue;
      heads.push({ id: all[i].id, text: t });
    }
    if (!heads.length) return;

    var key = STORE + location.pathname;
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { saved = {}; }

    var card = document.createElement('section');
    card.className = 'progress-card';
    card.setAttribute('aria-label', 'تقدمك في هذا الشرح');
    var title = document.createElement('h3');
    title.textContent = 'تتبّع تقدمك';
    var sub = document.createElement('p');
    sub.textContent = 'علّم كل خطوة تُكملها — يُحفظ تقدمك على هذا الجهاز.';
    var bar = document.createElement('div');
    bar.className = 'progress-card__bar';
    var fill = document.createElement('div');
    fill.className = 'progress-card__fill';
    bar.appendChild(fill);
    var list = document.createElement('ul');
    list.className = 'progress-card__list';

    var boxes = [];
    heads.forEach(function (h) {
      var li = document.createElement('li');
      li.className = 'progress-card__item';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!saved[h.id];
      cb.setAttribute('aria-label', h.text);
      var label = document.createElement('label');
      label.textContent = h.text;
      var id = 'step-' + h.id;
      cb.id = id;
      label.setAttribute('for', id);
      cb.addEventListener('change', function () {
        saved[h.id] = cb.checked;
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {}
        update();
      });
      li.appendChild(cb);
      li.appendChild(label);
      list.appendChild(li);
      boxes.push({ cb: cb, li: li });
    });

    card.appendChild(title);
    card.appendChild(sub);
    card.appendChild(bar);
    card.appendChild(list);

    var pager = main.querySelector('.pager');
    if (pager && pager.parentNode) pager.parentNode.insertBefore(card, pager);
    else main.appendChild(card);

    var pill = document.createElement('span');
    pill.className = 'progress-pill';
    var meta = main.querySelector('.page-meta');
    if (meta) meta.appendChild(pill);

    function update() {
      var done = 0;
      for (var i = 0; i < boxes.length; i++) {
        var on = boxes[i].cb.checked;
        boxes[i].li.classList.toggle('is-done', on);
        if (on) done++;
      }
      var pct = Math.round((done / boxes.length) * 100);
      fill.style.width = pct + '%';
      pill.textContent = pct === 100 ? '✓ أكملت هذا الشرح' : 'أنجزت ' + pct + '%';
      card.setAttribute('data-done', done);
    }
    update();
  }

  /* ============================ BOOT ============================ */
  var tours = document.querySelectorAll('[data-tour]');
  for (var i = 0; i < tours.length; i++) initTour(tours[i]);

  var quizzes = document.querySelectorAll('[data-quiz]');
  for (var j = 0; j < quizzes.length; j++) initQuiz(quizzes[j]);

  initProgress();
})();
