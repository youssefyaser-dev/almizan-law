/* Booking wizard: consultation type -> date -> slot -> details -> confirmation */
(function () {
  'use strict';

  var U = window.MZN_UTIL;
  var DATA = window.MZN || {};
  var TYPES = DATA.types || [];
  var SCHED = DATA.schedule || { startHour: 10, endHour: 18, breakStart: 13, breakEnd: 14, slotMinutes: 30, closedWeekdays: [5, 6], daysAhead: 14 };
  var STORE_KEY = 'mzn.bookings';
  var DRAFT_KEY = 'mzn.draft';

  var root = document.getElementById('bookingApp');
  if (!root) return;

  var el = {
    typeGrid: document.getElementById('typeGrid'),
    dateStrip: document.getElementById('dateStrip'),
    slotGrid: document.getElementById('slotGrid'),
    slotHint: document.getElementById('slotHint'),
    form: document.getElementById('bookingForm'),
    name: document.getElementById('fName'),
    phone: document.getElementById('fPhone'),
    area: document.getElementById('fArea'),
    notes: document.getElementById('fNotes'),
    consent: document.getElementById('fConsent'),
    summary: document.getElementById('summaryBody'),
    panels: {
      1: document.getElementById('panel-1'),
      2: document.getElementById('panel-2'),
      3: document.getElementById('panel-3'),
      4: document.getElementById('panel-4')
    },
    steps: Array.prototype.slice.call(document.querySelectorAll('.step')),
    back1: document.getElementById('back-1'),
    back2: document.getElementById('back-2'),
    next2: document.getElementById('next-2')
  };

  var state = { step: 1, type: null, date: null, slot: null, ref: null };

  /* ---------- helpers ---------- */
  function money(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function typeById(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return null;
  }

  function isWorkingDay(date) {
    return SCHED.closedWeekdays.indexOf(date.getDay()) === -1;
  }

  function nextWorkingDays(count) {
    var out = [];
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    var guard = 0;
    while (out.length < count && guard < 60) {
      guard++;
      if (isWorkingDay(d)) out.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  function slotList() {
    var out = [];
    var step = SCHED.slotMinutes;
    for (var m = SCHED.startHour * 60; m + step <= SCHED.endHour * 60; m += step) {
      if (m >= SCHED.breakStart * 60 && m < SCHED.breakEnd * 60) continue;
      out.push(m);
    }
    return out;
  }

  function bookings() {
    var list = U.read(STORE_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function isTaken(iso, minutes) {
    // deterministic pseudo-availability so the demo looks like a real calendar
    var h = U.hash(iso + '#' + minutes);
    if (h % 100 < 34) return true;
    var mine = bookings();
    for (var i = 0; i < mine.length; i++) {
      if (mine[i].date === iso && mine[i].slot === minutes) return true;
    }
    return false;
  }

  function freeCount(iso) {
    var slots = slotList();
    var n = 0;
    for (var i = 0; i < slots.length; i++) if (!isTaken(iso, slots[i])) n++;
    return n;
  }

  /* ---------- rendering ---------- */
  function renderTypes() {
    el.typeGrid.innerHTML = TYPES.map(function (t) {
      var sel = state.type === t.id ? ' is-selected' : '';
      return '' +
        '<button type="button" class="type-card' + sel + '" data-type="' + t.id + '" aria-pressed="' + (state.type === t.id) + '">' +
          '<span class="type-card__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg></span>' +
          '<h4>' + t.name + '</h4>' +
          '<div class="type-meta"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' + t.dur + ' دقيقة</div>' +
          '<div class="type-price">' + money(t.price) + ' <span>ج.م</span></div>' +
          '<p>' + t.desc + '</p>' +
        '</button>';
    }).join('');

    Array.prototype.forEach.call(el.typeGrid.querySelectorAll('.type-card'), function (btn) {
      btn.addEventListener('click', function () {
        state.type = btn.getAttribute('data-type');
        renderTypes();
        renderSummary();
        saveDraft();
        go(2);
      });
    });
  }

  function renderDates() {
    var days = nextWorkingDays(SCHED.daysAhead);
    if (!state.date) {
      for (var i = 0; i < days.length; i++) {
        if (freeCount(U.toISO(days[i])) > 0) { state.date = U.toISO(days[i]); break; }
      }
    }
    el.dateStrip.innerHTML = days.map(function (d) {
      var iso = U.toISO(d);
      var free = freeCount(iso);
      var sel = state.date === iso ? ' is-selected' : '';
      var closed = free === 0 ? ' is-closed' : '';
      return '' +
        '<button type="button" class="date-chip' + sel + closed + '" data-date="' + iso + '"' + (free === 0 ? ' disabled' : '') + '>' +
          '<span class="dow">' + U.WEEKDAYS[d.getDay()] + '</span>' +
          '<span class="day">' + d.getDate() + '</span>' +
          '<span class="mon">' + U.MONTHS[d.getMonth()] + '</span>' +
        '</button>';
    }).join('');

    Array.prototype.forEach.call(el.dateStrip.querySelectorAll('.date-chip'), function (btn) {
      btn.addEventListener('click', function () {
        state.date = btn.getAttribute('data-date');
        state.slot = null;
        renderDates();
        renderSlots();
        renderSummary();
        saveDraft();
      });
    });
  }

  function renderSlots() {
    if (!state.date) {
      el.slotGrid.innerHTML = '<p class="slots-empty">اختر يومًا لعرض المواعيد المتاحة.</p>';
      return;
    }
    var slots = slotList();
    var html = slots.map(function (m) {
      var taken = isTaken(state.date, m);
      var sel = state.slot === m ? ' is-selected' : '';
      return '<button type="button" class="slot' + sel + '" data-slot="' + m + '"' + (taken ? ' disabled' : '') + '>' + U.fmtTime(m) + '</button>';
    }).join('');
    el.slotGrid.innerHTML = html;

    var free = freeCount(state.date);
    if (el.slotHint) {
      el.slotHint.textContent = free > 0
        ? 'المواعيد المتاحة يوم ' + U.fmtDateLong(state.date) + ' — ' + free + ' موعدًا متاحًا.'
        : 'لا توجد مواعيد متاحة في هذا اليوم، اختر يومًا آخر.';
    }

    Array.prototype.forEach.call(el.slotGrid.querySelectorAll('.slot'), function (btn) {
      btn.addEventListener('click', function () {
        state.slot = parseInt(btn.getAttribute('data-slot'), 10);
        renderSlots();
        renderSummary();
        saveDraft();
        if (el.next2) el.next2.disabled = false;
      });
    });

    if (el.next2) el.next2.disabled = state.slot === null;
  }

  function renderSummary() {
    if (!el.summary) return;
    var t = typeById(state.type);
    var rows = [];
    if (t) {
      rows.push(['نوع الاستشارة', t.name]);
      rows.push(['المدة', t.dur + ' دقيقة']);
    }
    if (state.date) rows.push(['اليوم', U.fmtDateLong(state.date)]);
    if (state.slot !== null && state.slot !== undefined && state.date) rows.push(['الموعد', U.fmtTime(state.slot)]);

    if (!rows.length) {
      el.summary.innerHTML = '<p class="summary__empty">اختر نوع الاستشارة والموعد لتظهر التفاصيل هنا.</p>';
      return;
    }
    var html = rows.map(function (r) {
      return '<div class="summary__row"><span>' + r[0] + '</span><strong>' + r[1] + '</strong></div>';
    }).join('');
    if (t) {
      html += '<div class="summary__total"><span>قيمة الاستشارة</span><strong>' + money(t.price) + ' ج.م</strong></div>';
    }
    html += '<p class="summary__note">السداد عند تأكيد الموعد، نقدًا في المكتب أو عبر إنستاباي أو فودافون كاش. يمكنك إعادة تحديد الموعد قبل التأكيد.</p>';
    el.summary.innerHTML = html;
  }

  function go(step) {
    state.step = step;
    Object.keys(el.panels).forEach(function (k) {
      var p = el.panels[k];
      if (p) p.hidden = parseInt(k, 10) !== step;
    });
    el.steps.forEach(function (s) {
      var n = parseInt(s.getAttribute('data-step'), 10);
      s.classList.toggle('is-active', n === step);
      s.classList.toggle('is-done', n < step);
    });
    if (step === 2) { renderDates(); renderSlots(); }
    var focusTarget = el.panels[step];
    if (focusTarget) {
      var h = focusTarget.querySelector('h2, h3');
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
      window.scrollTo({ top: root.offsetTop - 110, behavior: 'smooth' });
    }
  }

  function saveDraft() {
    U.write(DRAFT_KEY, { type: state.type, date: state.date, slot: state.slot });
  }

  /* ---------- validation ---------- */
  function setError(field, on) {
    var wrap = field.closest('.field');
    if (wrap) wrap.classList.toggle('has-error', !!on);
  }

  function validate() {
    var ok = true;
    if (!el.name.value.trim() || el.name.value.trim().length < 3) { setError(el.name, true); ok = false; } else setError(el.name, false);
    if (!U.normalizePhone(el.phone.value)) { setError(el.phone, true); ok = false; } else setError(el.phone, false);
    if (!el.consent.checked) { ok = false; }
    return ok;
  }

  /* ---------- confirmation ---------- */
  function makeRef() {
    var year = new Date().getFullYear();
    var mine = bookings();
    var ref;
    var guard = 0;
    do {
      ref = 'MZN-' + year + '-' + String(Math.floor(1000 + Math.random() * 9000));
      guard++;
    } while (guard < 20 && mine.some(function (b) { return b.ref === ref; }));
    return ref;
  }

  function icsContent(booking) {
    var t = typeById(booking.type);
    var d = new Date(booking.date + 'T00:00:00');
    var start = new Date(d.getTime() + booking.slot * 60000);
    var end = new Date(start.getTime() + (t ? t.dur : 30) * 60000);
    function stamp(dt) {
      return dt.getFullYear() + U.pad(dt.getMonth() + 1) + U.pad(dt.getDate()) + 'T' +
        U.pad(dt.getHours()) + U.pad(dt.getMinutes()) + '00';
    }
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Al-Mizan Law Firm//Booking//AR',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + booking.ref + '@almizanlaw.com',
      'DTSTAMP:' + stamp(new Date()),
      'DTSTART:' + stamp(start),
      'DTEND:' + stamp(end),
      'SUMMARY:' + (t ? t.name : 'استشارة') + ' — مكتب الميزان',
      'DESCRIPTION:رقم الحجز ' + booking.ref + ' — الاسم: ' + booking.name,
      'LOCATION:٢٤ شارع التحرير، الدقي، الجيزة',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  function downloadICS(booking) {
    var blob = new Blob([icsContent(booking)], { type: 'text/calendar;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'almizan-' + booking.ref + '.ics';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  function renderConfirmation(booking) {
    var t = typeById(booking.type);
    var panel = el.panels[4];
    if (!panel) return;
    var waText = 'مرحبًا، لدي حجز استشارة برقم ' + booking.ref + ' يوم ' + U.fmtDateLong(booking.date) + ' الساعة ' + U.fmtTime(booking.slot) + '.';
    panel.innerHTML = '' +
      '<div class="confirm">' +
        '<div class="confirm__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg></div>' +
        '<h2>تم تسجيل حجزك</h2>' +
        '<p class="muted">سيتواصل معك المكتب لتأكيد الموعد. احتفظ برقم الحجز لمتابعة الحالة.</p>' +
        '<div class="ref" id="bookingRef">' + booking.ref + '</div>' +
        '<div class="confirm__details">' +
          '<div><span>نوع الاستشارة</span><strong>' + (t ? t.name : '') + '</strong></div>' +
          '<div><span>اليوم</span><strong>' + U.fmtDateLong(booking.date) + '</strong></div>' +
          '<div><span>الموعد</span><strong>' + U.fmtTime(booking.slot) + ' — ' + (t ? t.dur : 30) + ' دقيقة</strong></div>' +
          '<div><span>الاسم</span><strong>' + booking.name + '</strong></div>' +
          '<div><span>الهاتف</span><strong><span dir="ltr">' + booking.phone + '</span></strong></div>' +
          '<div><span>قيمة الاستشارة</span><strong>' + money(t ? t.price : 0) + ' ج.م</strong></div>' +
        '</div>' +
        '<div class="confirm__actions">' +
          '<button type="button" class="btn btn--gold" id="icsBtn">أضف إلى التقويم</button>' +
          '<a class="btn btn--wa" id="waBtn" href="' + U.whatsappLink(waText) + '" target="_blank" rel="noopener">تأكيد عبر واتساب</a>' +
          '<a class="btn btn--ghost" href="status.html?ref=' + encodeURIComponent(booking.ref) + '">متابعة حالة الحجز</a>' +
        '</div>' +
        '<p class="small muted" style="margin-top:18px">للتعديل أو الإلغاء: <span dir="ltr">0100 123 4567</span></p>' +
      '</div>';
    var ics = document.getElementById('icsBtn');
    if (ics) ics.addEventListener('click', function () { downloadICS(booking); });
  }

  /* ---------- events ---------- */
  if (el.back1) el.back1.addEventListener('click', function () { go(1); });
  if (el.back2) el.back2.addEventListener('click', function () { go(2); });
  if (el.next2) el.next2.addEventListener('click', function () {
    if (state.slot === null) return;
    go(3);
  });

  if (el.form) el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;
    var booking = {
      ref: makeRef(),
      type: state.type,
      date: state.date,
      slot: state.slot,
      name: el.name.value.trim(),
      phone: U.normalizePhone(el.phone.value),
      area: el.area ? el.area.value : '',
      notes: el.notes ? el.notes.value.trim() : '',
      createdAt: new Date().toISOString(),
      status: 'pending'
    };
    var list = bookings();
    list.push(booking);
    U.write(STORE_KEY, list);
    state.ref = booking.ref;
    renderConfirmation(booking);
    go(4);
  });

  /* ---------- init ---------- */
  var draft = U.read(DRAFT_KEY, null);
  if (draft && draft.type) {
    state.type = draft.type;
    state.date = draft.date || null;
    state.slot = (draft.slot === undefined ? null : draft.slot);
  }
  var params = new URLSearchParams(window.location.search);
  var areaParam = params.get('area');
  if (areaParam && el.area) {
    for (var i = 0; i < el.area.options.length; i++) {
      if (el.area.options[i].value === areaParam) { el.area.selectedIndex = i; break; }
    }
  }
  renderTypes();
  renderSummary();
  go(1);
})();
