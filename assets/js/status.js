/* Case / booking status lookup */
(function () {
  'use strict';

  var U = window.MZN_UTIL;
  var DATA = window.MZN || {};
  var CASES = DATA.caseStatuses || {};
  var STORE_KEY = 'mzn.bookings';

  var form = document.getElementById('lookupForm');
  if (!form) return;

  var input = document.getElementById('lookupRef');
  var result = document.getElementById('lookupResult');
  var errorBox = document.getElementById('lookupError');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function bookings() {
    var list = U.read(STORE_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function typeName(id) {
    var types = DATA.types || [];
    for (var i = 0; i < types.length; i++) if (types[i].id === id) return types[i].name;
    return 'استشارة';
  }

  function showError(msg) {
    if (result) { result.classList.remove('is-visible'); result.innerHTML = ''; }
    if (errorBox) {
      errorBox.textContent = msg;
      errorBox.classList.add('is-visible');
    }
  }

  function show(html) {
    if (errorBox) errorBox.classList.remove('is-visible');
    if (result) {
      result.innerHTML = html;
      result.classList.add('is-visible');
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderBooking(b) {
    var steps = [
      { d: b.createdAt ? new Date(b.createdAt).toLocaleDateString('ar-EG') : '—', t: 'تسجيل الحجز إلكترونيًا', done: true },
      { d: 'خلال يوم عمل', t: 'تأكيد المكتب للموعد هاتفيًا', done: false },
      { d: U.fmtDateLong(b.date), t: 'موعد الاستشارة — ' + U.fmtTime(b.slot), done: false }
    ];
    var track = steps.map(function (s, i) {
      var cls = s.done ? 'is-done' : (i === 1 ? 'is-next' : '');
      return '<div class="track__item ' + cls + '"><span class="track__dot"></span><time>' + esc(s.d) + '</time><h4>' + esc(s.t) + '</h4></div>';
    }).join('');

    show('' +
      '<div class="result__head">' +
        '<div><span class="tag">حجز استشارة</span><h3 style="margin-top:8px">' + esc(b.ref) + '</h3></div>' +
        '<span class="tag tag--ink">بانتظار التأكيد</span>' +
      '</div>' +
      '<div class="result__meta">' +
        '<div>النوع: <strong>' + esc(typeName(b.type)) + '</strong></div>' +
        '<div>اليوم: <strong>' + esc(U.fmtDateLong(b.date)) + '</strong></div>' +
        '<div>الموعد: <strong>' + esc(U.fmtTime(b.slot)) + '</strong></div>' +
        '<div>الاسم: <strong>' + esc(b.name) + '</strong></div>' +
      '</div>' +
      '<div class="track">' + track + '</div>' +
      '<div class="result__next"><strong>ملاحظة:</strong> تأكيد الموعد يتم هاتفيًا على الرقم ' + esc(b.phone) + '. للتعديل أو الإلغاء اتصل بالمكتب قبل ٢٤ ساعة من الموعد.</div>');
  }

  function renderCase(ref) {
    var c = CASES[ref];
    var track = c.steps.map(function (s, i) {
      var next = !s.done && i === c.steps.map(function (x) { return x.done; }).indexOf(false);
      var cls = s.done ? 'is-done' : (next ? 'is-next' : '');
      return '<div class="track__item ' + cls + '"><span class="track__dot"></span><time>' + esc(s.d) + '</time><h4>' + esc(s.t) + '</h4></div>';
    }).join('');

    var doneCount = c.steps.filter(function (s) { return s.done; }).length;
    var pct = Math.round((doneCount / c.steps.length) * 100);

    show('' +
      '<div class="result__head">' +
        '<div><span class="tag">' + esc(c.kind) + '</span><h3 style="margin-top:8px">' + esc(ref) + '</h3></div>' +
        '<span class="tag tag--ink">' + pct + '٪ مكتمل</span>' +
      '</div>' +
      '<div class="result__meta">' +
        '<div>العميل: <strong>' + esc(c.client) + '</strong></div>' +
        '<div>المحامي المسؤول: <strong>' + esc(c.lawyer) + '</strong></div>' +
      '</div>' +
      '<div class="track">' + track + '</div>' +
      '<div class="result__next">' + esc(c.next) + '</div>');
  }

  function lookup(raw) {
    var ref = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!ref) {
      showError('أدخل رقم الملف أو رقم الحجز أولًا.');
      return;
    }
    var mine = bookings();
    for (var i = 0; i < mine.length; i++) {
      if (String(mine[i].ref).toUpperCase() === ref) { renderBooking(mine[i]); return; }
    }
    if (CASES[ref]) { renderCase(ref); return; }
    showError('لم نجد ملفًا أو حجزًا بهذا الرقم. تحقق من الرقم كما ورد في رسالة التأكيد، أو تواصل مع المكتب على 0100 123 4567.');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    lookup(input.value);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-demo-ref]'), function (btn) {
    btn.addEventListener('click', function () {
      input.value = btn.getAttribute('data-demo-ref');
      lookup(input.value);
    });
  });

  var params = new URLSearchParams(window.location.search);
  var initial = params.get('ref');
  if (initial) {
    input.value = initial;
    lookup(initial);
  }
})();
