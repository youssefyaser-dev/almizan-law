/* Shared behaviour: header, drawer, reveal, helpers */
(function () {
  'use strict';

  /* ---- helpers shared by booking and status pages ---- */
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function fmtTime(minutesFromMidnight) {
    var h = Math.floor(minutesFromMidnight / 60);
    var m = minutesFromMidnight % 60;
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(m) + ' ' + suffix;
  }

  function fmtDateLong(iso) {
    var d = new Date(iso + 'T00:00:00');
    return WEEKDAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  function fmtDateShort(iso) {
    var d = new Date(iso + 'T00:00:00');
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }

  function toISO(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizePhone(raw) {
    var digits = String(raw || '').replace(/[\s\-()]/g, '');
    if (/^\+?20(1[0125]\d{8})$/.test(digits)) return digits.replace(/^\+?20/, '0');
    if (/^1[0125]\d{8}$/.test(digits)) return '0' + digits;
    if (/^01[0125]\d{8}$/.test(digits)) return digits;
    return null;
  }

  function whatsappLink(text) {
    var base = 'https://wa.me/' + (window.MZN && window.MZN.whatsapp ? window.MZN.whatsapp : '');
    return text ? base + '?text=' + encodeURIComponent(text) : base;
  }

  window.MZN_UTIL = {
    WEEKDAYS: WEEKDAYS,
    MONTHS: MONTHS,
    pad: pad,
    fmtTime: fmtTime,
    fmtDateLong: fmtDateLong,
    fmtDateShort: fmtDateShort,
    toISO: toISO,
    hash: hash,
    read: read,
    write: write,
    normalizePhone: normalizePhone,
    whatsappLink: whatsappLink
  };

  /* ---- header shadow ---- */
  var header = document.querySelector('.header');
  function onScroll() {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 6);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- mobile drawer ---- */
  var burger = document.querySelector('.burger');
  var drawer = document.querySelector('.drawer');
  var closeBtn = document.querySelector('.drawer__close');

  function openDrawer() {
    if (!drawer) return;
    drawer.classList.add('is-open');
    if (burger) burger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    var first = drawer.querySelector('a, button');
    if (first) first.focus();
  }
  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    if (burger) burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  if (burger) burger.addEventListener('click', function () {
    if (drawer && drawer.classList.contains('is-open')) closeDrawer(); else openDrawer();
  });
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeDrawer();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawer();
  });

  /* ---- reveal on scroll ---- */
  var revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      revealEls.forEach(function (el, i) {
        if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', (i % 4) * 70 + 'ms');
        io.observe(el);
      });
    } else {
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    }
  }

  /* ---- current year ---- */
  var yearEls = document.querySelectorAll('[data-year]');
  yearEls.forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
