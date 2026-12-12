/* Hands-on labs: feature manager, points economy, xAPI tracking, lesson demo. */
(function () {
  'use strict';

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }

  /* ============================================================ FEATURES */
  var FEATURES = [
    { id: 'student-tracking', ar: 'تتبع نشاط الطالب', nav: 'تقدّمي الدراسي', core: true, cost: 0, api: '/api/tracking', def: 'enabled' },
    { id: 'social-hub', ar: 'ملتقى الطلاب', nav: 'عالم الأصدقاء', cost: 0, api: '/api/social', def: 'enabled' },
    { id: 'chat', ar: 'المحادثات والتواصل', nav: 'المحادثات', cost: 0, api: '/api/chat', def: 'enabled' },
    { id: 'study-party', ar: 'غرف المذاكرة', nav: 'جلسة المذاكرة والتحدي', cost: 0, api: '/api/meet', def: 'enabled' },
    { id: 'deeptutor', ar: 'المعلم الذكي', nav: 'المعلم الذكي DeepTutor', cost: 40, api: '/api/deeptutor', def: 'locked' },
    { id: 'classroom', ar: 'الفصول الافتراضية', nav: 'الفصول الافتراضية', cost: 100, api: '/api/classroom', def: 'locked' },
    { id: 'almotahib', ar: 'بنك المتأهب', nav: 'بنك المتأهب', cost: 50, api: '/api/almotahib', def: 'locked' },
    { id: 'book-solutions', ar: 'حلول الكتب', nav: 'حلول الكتب', cost: 30, api: '/api/book-solutions', def: 'locked' },
    { id: 'flashcards', ar: 'البطاقات التعليمية', nav: 'البطاقات التعليمية', cost: 0, api: '/api/flashcards', def: 'enabled' },
    { id: 'contacts', ar: 'دليل جهات الاتصال', nav: 'دليل التواصل', cost: 0, api: '/api/contacts', def: 'enabled' }
  ];
  var STATES = [
    { id: 'enabled', ar: 'مفعّلة' },
    { id: 'locked', ar: 'مقفلة' },
    { id: 'hidden', ar: 'مخفية' }
  ];

  function initFeatures(root) {
    var key = 'lmsdocs-lab-features';
    var state = store(key);
    if (!state) {
      state = {};
      FEATURES.forEach(function (f) { state[f.id] = f.def; });
    }

    var body = h('div', 'lab__body');
    var cols = h('div', 'lab__cols');
    var controls = h('div', 'lab__pane');
    var preview = h('div', 'lab__pane');
    controls.appendChild(h('h3', null, 'حالات الميزات — كما في لوحة المدير'));
    preview.appendChild(h('h3', null, 'ماذا يرى الطالب؟'));

    var rows = {};
    FEATURES.forEach(function (f) {
      var row = h('div', 'feature-row');
      var name = h('div', 'feature-row__name');
      name.appendChild(document.createTextNode(f.ar));
      name.appendChild(h('span', 'feature-row__meta', f.id + (f.cost ? ' · ' + f.cost + ' نقطة' : ' · مجاني')));
      if (f.core) name.appendChild(h('span', 'chip chip--core', 'أساسية'));

      var seg = h('div', 'seg');
      var buttons = {};
      STATES.forEach(function (s) {
        var b = h('button', null, s.ar);
        b.type = 'button';
        b.setAttribute('aria-pressed', 'false');
        if (f.core && s.id === 'hidden') {
          b.disabled = true;
          b.title = 'الميزات الأساسية لا يمكن إخفاؤها (chk_core_not_hidden)';
        }
        b.addEventListener('click', function () {
          state[f.id] = s.id;
          store(key, state);
          render();
        });
        seg.appendChild(b);
        buttons[s.id] = b;
      });
      rows[f.id] = { buttons: buttons };
      row.appendChild(name);
      row.appendChild(seg);
      controls.appendChild(row);
    });

    var phone = h('div', 'phone-preview');
    var screen = h('div', 'phone-preview__screen');
    screen.appendChild(h('div', 'phone-preview__brand', 'المدرسة الرقمية الذكية'));
    var navList = h('ul', 'phone-preview__nav');
    screen.appendChild(navList);
    var empty = h('div', 'phone-preview__empty', 'لا توجد أقسام ظاهرة — الميزات كلها مخفية.');
    screen.appendChild(empty);
    phone.appendChild(screen);
    preview.appendChild(phone);

    var apiBox = h('div', null);
    apiBox.style.marginTop = '16px';
    apiBox.appendChild(h('h3', null, 'استجابة الخادم (featureGate.require)'));
    var apiList = h('div', null);
    apiBox.appendChild(apiList);
    preview.appendChild(apiBox);

    var kpis = h('div', 'kpi-grid');
    body.appendChild(cols);
    body.appendChild(kpis);
    cols.appendChild(controls);
    cols.appendChild(preview);
    root.appendChild(body);

    function codeFor(st) {
      if (st === 'enabled') return { cls: 'code-200', text: '200 OK' };
      if (st === 'locked') return { cls: 'code-4xx', text: '402 Payment Required' };
      return { cls: 'code-4xx', text: '403 Forbidden' };
    }

    function render() {
      var counts = { enabled: 0, locked: 0, hidden: 0 };
      FEATURES.forEach(function (f) {
        var st = state[f.id];
        counts[st]++;
        var r = rows[f.id];
        STATES.forEach(function (s) {
          var on = st === s.id;
          r.buttons[s.id].classList.toggle('is-on', on);
          r.buttons[s.id].setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });

      clear(navList);
      var visible = FEATURES.filter(function (f) { return state[f.id] !== 'hidden'; });
      visible.forEach(function (f) {
        var li = h('li', state[f.id] === 'locked' ? 'is-locked' : null);
        li.appendChild(document.createTextNode(f.nav));
        if (state[f.id] === 'locked') li.appendChild(h('small', null, '🔒 ' + (f.cost || 0) + ' نقطة'));
        navList.appendChild(li);
      });
      empty.style.display = visible.length ? 'none' : 'block';

      clear(apiList);
      FEATURES.slice(0, 6).forEach(function (f) {
        var line = h('div', 'api-line');
        var code = codeFor(state[f.id]);
        line.appendChild(h('span', null, 'GET ' + f.api));
        line.appendChild(h('span', code.cls, code.text));
        apiList.appendChild(line);
      });

      clear(kpis);
      var items = [
        { v: counts.enabled, l: 'مفعّلة' },
        { v: counts.locked, l: 'مقفلة' },
        { v: counts.hidden, l: 'مخفية' },
        { v: visible.length, l: 'أقسام في القائمة' }
      ];
      items.forEach(function (it) {
        var k = h('div', 'kpi');
        k.appendChild(h('b', null, String(it.v)));
        k.appendChild(h('span', null, it.l));
        kpis.appendChild(k);
      });
    }

    var reset = h('button', 'btn btn--ghost btn--sm', 'استعادة الافتراضي');
    reset.type = 'button';
    reset.addEventListener('click', function () {
      state = {};
      FEATURES.forEach(function (f) { state[f.id] = f.def; });
      store(key, state);
      render();
    });
    controls.appendChild(reset);
    render();
  }

  /* ============================================================ POINTS */
  function initPoints(root) {
    var body = h('div', 'lab__body');
    var cols = h('div', 'lab__cols');
    var left = h('div', 'lab__pane');
    var right = h('div', 'lab__pane');
    left.appendChild(h('h3', null, 'نشاط الطالب خلال الشهر'));

    var inputs = [
      { id: 'lessons', label: 'دروس مكتملة', max: 24, val: 8, pts: 18, unit: 'درس' },
      { id: 'quizzes', label: 'اختبارات (≥ 80%)', max: 12, val: 3, pts: 40, unit: 'اختبار' },
      { id: 'sims', label: 'جلسات محاكي', max: 10, val: 2, pts: 20, unit: 'جلسة' },
      { id: 'resources', label: 'موارد مشتركة', max: 10, val: 1, pts: 20, unit: 'مورد' },
      { id: 'invites', label: 'دعوات أصدقاء', max: 6, val: 0, pts: 100, unit: 'دعوة' }
    ];
    var values = {};

    inputs.forEach(function (inp) {
      var row = h('div', 'slider-row');
      var lab = document.createElement('label');
      var nameSpan = document.createElement('span');
      nameSpan.textContent = inp.label;
      var out = h('b', null, inp.val + ' ' + inp.unit);
      lab.appendChild(nameSpan);
      lab.appendChild(out);
      var range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = String(inp.max);
      range.value = String(inp.val);
      range.setAttribute('aria-label', inp.label);
      values[inp.id] = inp.val;
      range.addEventListener('input', function () {
        values[inp.id] = Number(range.value);
        out.textContent = range.value + ' ' + inp.unit;
        render();
      });
      row.appendChild(lab);
      row.appendChild(range);
      left.appendChild(row);
    });

    var grace = document.createElement('label');
    grace.className = 'slider-row';
    grace.style.display = 'flex';
    grace.style.alignItems = 'center';
    grace.style.gap = '10px';
    var graceBox = document.createElement('input');
    graceBox.type = 'checkbox';
    graceBox.checked = true;
    graceBox.style.width = '18px';
    graceBox.style.height = '18px';
    graceBox.style.accentColor = 'var(--brand)';
    grace.appendChild(graceBox);
    grace.appendChild(document.createTextNode('فترة السماح مفعّلة (أول 4 أشهر)'));
    left.appendChild(grace);
    var graceNote = h('p', 'lab__note');
    left.appendChild(graceNote);

    right.appendChild(h('h3', null, 'حصيلة النقاط'));
    var kpis = h('div', 'kpi-grid');
    right.appendChild(kpis);
    var bars = h('div', 'bars');
    bars.style.marginTop = '18px';
    right.appendChild(bars);
    var unlockTitle = h('h3', null, 'ما يمكن فتحه بهذا الرصيد');
    unlockTitle.style.marginTop = '18px';
    right.appendChild(unlockTitle);
    var unlockList = h('div', 'bars');
    right.appendChild(unlockList);

    cols.appendChild(left);
    cols.appendChild(right);
    body.appendChild(cols);
    root.appendChild(body);

    var UNLOCKS = [
      { name: 'المتأهب (اختبار وزاري)', cost: 50 },
      { name: 'فصل افتراضي', cost: 100 },
      { name: 'وحدة DeepTutor', cost: 40 },
      { name: 'حلول كتاب', cost: 30 }
    ];

    function render() {
      var total = 0;
      var per = [];
      inputs.forEach(function (inp) {
        var v = values[inp.id] * inp.pts;
        total += v;
        per.push({ label: inp.label, value: v });
      });

      clear(kpis);
      var cards = [
        { v: String(total), l: 'إجمالي النقاط' },
        { v: values.lessons, l: 'دروس' },
        { v: values.quizzes, l: 'اختبارات' }
      ];
      cards.forEach(function (c) {
        var k = h('div', 'kpi');
        k.appendChild(h('b', null, String(c.v)));
        k.appendChild(h('span', null, c.l));
        kpis.appendChild(k);
      });

      var max = Math.max.apply(null, per.map(function (p) { return p.value; }).concat([1]));
      clear(bars);
      per.forEach(function (p) {
        var row = h('div', 'bar');
        row.appendChild(h('span', null, p.label));
        var track = h('div', 'bar__track');
        var fill = h('div', 'bar__fill');
        fill.style.width = Math.round((p.value / max) * 100) + '%';
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(h('span', null, String(p.value)));
        bars.appendChild(row);
      });

      var isGrace = graceBox.checked;
      graceNote.textContent = isGrace
        ? 'خلال فترة السماح: كل المحتوى متاح ولا تُخصم نقاط. الرصيد يُراكم كإنجاز.'
        : 'بعد فترة السماح: تُخصم تكلفة كل عنصر عند فتحه أول مرة.';

      clear(unlockList);
      UNLOCKS.forEach(function (u) {
        var can = total >= u.cost;
        var row = h('div', 'bar');
        row.appendChild(h('span', null, u.name));
        var track = h('div', 'bar__track');
        var fill = h('div', 'bar__fill' + (isGrace || can ? '' : ' bar__fill--alt'));
        fill.style.width = isGrace ? '100%' : Math.min(100, Math.round((total / u.cost) * 100)) + '%';
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(h('span', null, isGrace ? 'متاح' : (can ? '×' + Math.floor(total / u.cost) : u.cost + ' نقطة')));
        unlockList.appendChild(row);
      });
    }

    graceBox.addEventListener('change', render);
    render();
  }

  /* ============================================================ TRACKING */
  function initTracking(root) {
    var body = h('div', 'lab__body');
    var kpis = h('div', 'kpi-grid');
    var actions = h('div', 'lab__actions');
    var modeRow = h('div', 'lab__actions');
    var logBox = h('div', 'log');
    var logEmpty = h('div', 'log__empty', 'لم تُسجَّل أي جلسة بعد — اضغط «بدء الجلسة».');

    body.appendChild(kpis);
    body.appendChild(actions);
    body.appendChild(modeRow);
    body.appendChild(logBox);
    logBox.appendChild(logEmpty);
    root.appendChild(body);

    var st = { active: false, id: null, startedAt: 0, seconds: 0, mode: 'online', source: 'online_r2', queue: [], timer: null };

    function shortId() {
      var s = '';
      for (var i = 0; i < 8; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
      return s;
    }
    function duration() {
      var m = Math.floor(st.seconds / 60);
      var s = st.seconds % 60;
      return 'PT' + m + 'M' + s + 'S';
    }
    function addLog(title, json, kind) {
      if (logEmpty.parentNode) logEmpty.parentNode.removeChild(logEmpty);
      var row = h('div', 'log__row' + (kind ? ' ' + kind : ''));
      var top = h('div');
      var strong = h('strong', null, title);
      top.appendChild(strong);
      top.appendChild(h('time', null, clock(new Date())));
      row.appendChild(top);
      if (json) {
        var pre = h('pre', null, JSON.stringify(json, null, 2));
        row.appendChild(pre);
      }
      logBox.insertBefore(row, logBox.firstChild);
      while (logBox.children.length > 24) logBox.removeChild(logBox.lastChild);
    }

    var btnStart = h('button', 'btn btn--primary btn--sm', 'بدء الجلسة');
    var btnBeat = h('button', 'btn btn--ghost btn--sm', 'نبضة (heartbeat)');
    var btnEnd = h('button', 'btn btn--ghost btn--sm', 'إنهاء الجلسة');
    var btnClear = h('button', 'btn btn--ghost btn--sm', 'مسح');
    [btnStart, btnBeat, btnEnd, btnClear].forEach(function (b) { b.type = 'button'; });
    actions.appendChild(btnStart);
    actions.appendChild(btnBeat);
    actions.appendChild(btnEnd);
    actions.appendChild(btnClear);

    var btnOffline = h('button', 'btn btn--ghost btn--sm', 'قطع الاتصال');
    var btnOnline = h('button', 'btn btn--ghost btn--sm', 'إعادة الاتصال ومزامنة الطابور');
    btnOffline.type = 'button';
    btnOnline.type = 'button';
    var srcSeg = h('div', 'seg');
    var sources = [
      { id: 'online_r2', ar: 'من الشبكة' },
      { id: 'courseviewer2_localdb', ar: 'من المشغّل المحلي' }
    ];
    sources.forEach(function (s) {
      var b = h('button', null, s.ar);
      b.type = 'button';
      b.addEventListener('click', function () { st.source = s.id; syncSource(); });
      srcSeg.appendChild(b);
      b.setAttribute('data-src', s.id);
    });
    modeRow.appendChild(btnOffline);
    modeRow.appendChild(btnOnline);
    modeRow.appendChild(srcSeg);

    function syncSource() {
      var bs = srcSeg.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('is-on', bs[i].getAttribute('data-src') === st.source);
    }

    function render() {
      clear(kpis);
      var cards = [
        { v: st.active ? 'نشطة' : 'متوقفة', l: 'حالة الجلسة' },
        { v: Math.floor(st.seconds / 60) + ':' + pad(st.seconds % 60), l: 'المدة' },
        { v: st.mode === 'online' ? 'متصل' : 'دون اتصال', l: 'وضع الاتصال' },
        { v: st.queue.length, l: 'في الطابور' }
      ];
      cards.forEach(function (c) {
        var k = h('div', 'kpi');
        k.appendChild(h('b', null, String(c.v)));
        k.appendChild(h('span', null, c.l));
        kpis.appendChild(k);
      });
      btnStart.disabled = st.active;
      btnBeat.disabled = !st.active;
      btnEnd.disabled = !st.active;
      btnOffline.disabled = st.mode === 'offline';
      btnOnline.disabled = st.mode === 'online';
    }

    function send(title, json) {
      if (!st.active) return;
      if (st.mode === 'offline') {
        st.queue.push({ title: title, json: json });
        addLog('⏳ ' + title + ' — حُفظ في الطابور', json, 'is-off');
      } else {
        addLog('✓ ' + title, json, 'is-ok');
      }
      render();
    }

    btnStart.addEventListener('click', function () {
      st.active = true;
      st.id = shortId() + '-' + shortId();
      st.startedAt = Date.now();
      st.seconds = 0;
      send('session.started', {
        client_session_id: st.id,
        lesson_id: 'lesson-123',
        connectivity_mode: st.mode,
        asset_source: st.source
      });
      if (st.timer) clearInterval(st.timer);
      st.timer = setInterval(function () {
        if (!st.active) return;
        st.seconds++;
        render();
      }, 1000);
      render();
    });

    btnBeat.addEventListener('click', function () {
      st.seconds += 20;
      send('attended (heartbeat)', { client_statement_id: shortId(), duration: duration(), verb: 'attended' });
    });

    btnEnd.addEventListener('click', function () {
      st.active = false;
      if (st.timer) clearInterval(st.timer);
      send('completed (statement)', {
        client_statement_id: shortId(),
        object_id: 'lesson-123',
        result: { duration: duration(), success: true }
      });
      render();
    });

    btnOffline.addEventListener('click', function () {
      st.mode = 'offline';
      addLog('⚠ تم قطع الاتصال — البيانات ستُحفظ محليًا', { connectivity_mode: 'offline' }, 'is-off');
      render();
    });

    btnOnline.addEventListener('click', function () {
      st.mode = 'online';
      if (st.queue.length) {
        var queued = st.queue.slice();
        st.queue = [];
        queued.forEach(function (item, i) {
          addLog('↺ مزامنة من الطابور (' + (i + 1) + '/' + queued.length + ') — ' + item.title, item.json, 'is-ok');
        });
      } else {
        addLog('↺ عاد الاتصال — لا يوجد ما يُزامن', { connectivity_mode: 'online' }, 'is-ok');
      }
      render();
    });

    btnClear.addEventListener('click', function () {
      st = { active: false, id: null, startedAt: 0, seconds: 0, mode: 'online', source: st.source, queue: [], timer: null };
      clear(logBox);
      logBox.appendChild(h('div', 'log__empty', 'لم تُسجَّل أي جلسة بعد — اضغط «بدء الجلسة».'));
      logEmpty = logBox.firstChild;
      if (st.timer) clearInterval(st.timer);
      render();
    });

    syncSource();
    render();
  }

  /* ============================================================ LESSON */
  var LESSON = {
    title: 'الخلية: وحدة بناء الكائن الحي',
    steps: [
      {
        kind: 'learn', phase: '١ · تعلّم', heading: 'ما الخلية؟',
        body: 'الخلية هي أصغر وحدة قادرة على أداء وظائف الحياة. تحتوي كل خلية على غشاء يحيط بها، وسيتوبلازم، ومادة وراثية. الخلايا النباتية تتميّز بجدار خلوي وبلاستيدات خضراء تقوم بعملية البناء الضوئي.',
        note: 'مفتاح الحفظ: غشاء + سيتوبلازم + مادة وراثية = خلية.'
      },
      {
        kind: 'quiz', phase: '٢ · تدرّب', heading: 'أي تركيب يوجد في الخلية النباتية ولا يوجد في الحيوانية؟',
        options: ['الجدار الخلوي', 'الغشاء البلازمي', 'النواة'], answer: 0,
        explain: 'الجدار الخلوي والبلاستيدات الخضراء من أهم ما يميّز الخلية النباتية.'
      },
      {
        kind: 'quiz', phase: '٢ · تدرّب', heading: 'ما وظيفة النواة في الخلية؟',
        options: ['إنتاج الطاقة', 'حفظ المادة الوراثية وتنظيم الأنشطة', 'نقل الماء'], answer: 1,
        explain: 'النواة تحمل المادة الوراثية (DNA) وتنظّم أنشطة الخلية.'
      },
      {
        kind: 'quiz', phase: '٣ · طبّق', heading: 'طالب شاهد خلية تحت المجهر: جدار خلوي وبلاستيدات خضراء. ما نوعها؟',
        options: ['خلية حيوانية', 'خلية نباتية', 'خلية بكتيرية'], answer: 1,
        explain: 'وجود الجدار الخلوي والبلاستيدات يعني خلية نباتية.'
      }
    ]
  };

  function initLesson(root) {
    var body = h('div', 'lab__body');
    var wrap = h('div', 'lesson-demo');
    var progress = h('div', 'lesson-progress');
    for (var i = 0; i < LESSON.steps.length + 1; i++) progress.appendChild(h('span'));
    var stage = h('div');
    wrap.appendChild(progress);
    wrap.appendChild(stage);
    body.appendChild(wrap);
    root.appendChild(body);

    var idx = 0;
    var correct = 0;
    var answered = 0;

    function paintProgress() {
      var segs = progress.children;
      for (var i = 0; i < segs.length; i++) segs[i].classList.toggle('is-on', i <= idx);
    }

    function render() {
      paintProgress();
      clear(stage);
      if (idx >= LESSON.steps.length) return renderResult();
      var s = LESSON.steps[idx];
      stage.appendChild(h('div', 'lesson-phase', s.phase + '  ·  ' + LESSON.title));
      stage.appendChild(h('h3', 'lesson-h', s.heading));

      if (s.kind === 'learn') {
        stage.appendChild(h('p', 'lesson-p', s.body));
        stage.appendChild(h('div', 'lesson-card', s.note));
        var next = h('button', 'btn btn--primary btn--sm', 'فهمت — تابع');
        next.type = 'button';
        next.addEventListener('click', function () { idx++; render(); });
        stage.appendChild(next);
        return;
      }

      var opts = h('div', 'opt-list');
      var done = false;
      s.options.forEach(function (opt, oi) {
        var b = h('button', null, opt);
        b.type = 'button';
        b.addEventListener('click', function () {
          if (done) return;
          done = true;
          answered++;
          var all = opts.querySelectorAll('button');
          for (var k = 0; k < all.length; k++) all[k].disabled = true;
          all[s.answer].classList.add('is-correct');
          if (oi === s.answer) {
            correct++;
          } else {
            b.classList.add('is-wrong');
          }
          var ex = h('p', 'quiz__explain', s.explain);
          stage.appendChild(ex);
          var nx = h('button', 'btn btn--primary btn--sm', idx === LESSON.steps.length - 1 ? 'عرض النتيجة' : 'السؤال التالي');
          nx.type = 'button';
          nx.style.marginTop = '12px';
          nx.addEventListener('click', function () { idx++; render(); });
          stage.appendChild(nx);
        });
        opts.appendChild(b);
      });
      stage.appendChild(opts);
    }

    function renderResult() {
      var points = 10 + correct * 5;
      stage.appendChild(h('div', 'lesson-phase', 'اكتمل الدرس'));
      stage.appendChild(h('h3', 'lesson-h', 'أحسنت!'));
      var res = h('div', 'lesson-result');
      var b = h('b', null, correct + ' من ' + (LESSON.steps.length - 1));
      res.appendChild(b);
      res.appendChild(h('p', 'lesson-p', 'إجابات صحيحة · +' + points + ' نقطة'));
      res.appendChild(h('p', 'lab__note', 'سُجّلت الجلسة عبر xAPI: completed · ' + (answered * 2 + 4) + ' دقائق · online'));
      var again = h('button', 'btn btn--ghost btn--sm', 'أعد التجربة');
      again.type = 'button';
      again.addEventListener('click', function () { idx = 0; correct = 0; answered = 0; render(); });
      res.appendChild(again);
      stage.appendChild(res);
      paintProgress();
    }

    render();
  }

  /* ============================================================ BOOT */
  var host = document.querySelector('[data-lab]');
  if (!host) return;
  host.classList.add('lab');
  var srHeading = document.createElement('h2');
  srHeading.className = 'visually-hidden';
  srHeading.textContent = 'التجربة التفاعلية';
  host.appendChild(srHeading);
  var kind = host.getAttribute('data-lab');
  if (kind === 'features') initFeatures(host);
  else if (kind === 'points') initPoints(host);
  else if (kind === 'tracking') initTracking(host);
  else if (kind === 'lesson') initLesson(host);
})();
