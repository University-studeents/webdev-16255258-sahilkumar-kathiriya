/* A to Z interface helpers: small building blocks every page uses (icons, dates, money, forms, modal, toast, cards). */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const ICONS = g.ICONS || {};
  const BRAND = g.BRAND || {};

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const S = () => AZ.db.state;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const ico = (name, size, cls) =>
    '<svg class="ico ' + (cls || '') + '" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  const brandIco = (name, size) => '<svg width="' + (size || 24) + '" height="' + (size || 24) + '" viewBox="' + BRAND[name].viewBox + '" aria-hidden="true">' + BRAND[name].body + '</svg>';

  /* ---------- money, dates, text ---------- */
  const money = (n) => { const s = S() ? S().settings.currency : '£'; n = Number(n) || 0; return (n < 0 ? '−' : '') + s + Math.abs(n).toFixed(2); };
  const moneyShort = (n) => { const s = S() ? S().settings.currency : '£'; n = Number(n) || 0; return s + (Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : n.toFixed(2)); };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] || 'th'));
  const parseYmd = (s) => { const p = String(s || '').split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dateLong = (s) => { const d = parseYmd(s); return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + ord(d.getDate()) + ', ' + d.getFullYear(); };
  const dateShort = (s) => { const d = parseYmd(s); return DAYS[d.getDay()].slice(0, 3) + ', ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + ord(d.getDate()); };
  const dateCart = (s) => { const d = parseYmd(s); return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + ', ' + d.getFullYear(); };
  const dateTime = (ms) => { const d = new Date(ms); return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + ', ' + d.getFullYear() + ' ' + time12(pad(d.getHours()) + ':' + pad(d.getMinutes())); };
  const time12 = (t) => { const p = String(t || '').split(':').map(Number); if (isNaN(p[0])) return ''; const h = p[0] % 12 || 12; return h + ':' + pad(p[1] || 0) + ' ' + (p[0] < 12 ? 'AM' : 'PM'); };
  const timeRange = (a, b) => (b ? time12(a) + ' - ' + time12(b) : time12(a));
  const duration = (a, b) => {
    if (!a || !b) return '';
    const m = (Number(b.slice(0, 2)) * 60 + Number(b.slice(3))) - (Number(a.slice(0, 2)) * 60 + Number(a.slice(3)));
    if (m <= 0) return '';
    const h = Math.floor(m / 60), r = m % 60;
    return (h ? h + (h === 1 ? ' hour' : ' hours') : '') + (h && r ? ' ' : '') + (r ? r + ' min' : '');
  };
  const dayDiff = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const ago = (ms) => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago'); const d = Math.round(h / 24); return d < 30 ? d + (d === 1 ? ' day ago' : ' days ago') : dateTime(ms).split(' ').slice(0, 3).join(' '); };
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

  function md(src) {
    const inline = (t) => esc(t)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\[([^\]]+)\]\((#[\w-]+)\)/g, '<a class="link" href="$2">$1</a>');
    let html = '', inList = false, para = [];
    const flush = () => { if (para.length) { html += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; } };
    const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
    String(src || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw) => {
      const line = raw.trim();
      let m;
      if (!line) { flush(); closeList(); return; }
      if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) { flush(); closeList(); html += '<h' + (m[1].length + 2) + '>' + inline(m[2]) + '</h' + (m[1].length + 2) + '>'; return; }
      if ((m = /^[-*]\s+(.*)$/.exec(line))) { flush(); if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(m[1]) + '</li>'; return; }
      closeList();
      para.push(line);
    });
    flush(); closeList();
    return html;
  }

  /* ---------- small pieces ---------- */
  const img = (src, alt, cls, extra) => src
    ? '<img class="' + (cls || '') + '" src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy"' + (extra || '') + '>'
    : '<span class="noimg ' + (cls || '') + '" role="img" aria-label="' + esc(alt || 'No picture') + '">' + ico('image', 28) + '</span>';
  const avatar = (src, name, cls) => src
    ? '<img class="avatar ' + (cls || '') + '" src="' + esc(src) + '" alt="">'
    : '<span class="avatar avatar--init ' + (cls || '') + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
  const stars = (avg, n) => {
    const r = Math.round(avg * 2) / 2;
    let s = '';
    for (let i = 1; i <= 5; i++) s += '<span class="star' + (r >= i ? ' is-on' : r >= i - 0.5 ? ' is-half' : '') + '">★</span>';
    return '<span class="stars" role="img" aria-label="' + (n ? avg.toFixed(1) + ' out of 5 from ' + plural(n, 'review') : 'No reviews yet') + '">' + s + '</span>';
  };
  const tag = (text, tone) => '<span class="tag tag--' + (tone || 'teal') + '">' + esc(text) + '</span>';
  const statusChip = (st) => '<span class="status status--' + esc(st) + '">' + esc(st[0].toUpperCase() + st.slice(1)) + '</span>';
  const empty = (msg, action, icon) => '<div class="empty panel">' + (icon ? '<span class="ring">' + ico(icon, 30) + '</span>' : '') + '<p>' + msg + '</p>' + (action || '') + '</div>';
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const copyText = async (text) => {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  };

  /* ---------- data helpers the pages share ---------- */
  const Q = {
    me: () => (S() ? S().me : null),
    isAdmin: () => !!(S() && S().me && S().me.role === 'admin'),
    today: () => S().today,
    rating(pid) {
      const r = S().reviews.filter((x) => x.productId === pid);
      return { n: r.length, avg: r.length ? r.reduce((a, x) => a + x.stars, 0) / r.length : 0 };
    },
    taken: (kind, id) => S().taken[kind + ':' + id] || 0,
    left(kind, it) { return it.capacity > 0 ? Math.max(0, it.capacity - Q.taken(kind, it.id)) : Infinity; },
    product: (id) => S().products.find((p) => p.id === id),
    event: (id) => S().events.find((e) => e.id === id),
    workshop: (id) => S().workshops.find((w) => w.id === id),
    article: (id) => S().articles.find((a) => a.id === id),
    isLive: (x) => x.status === 'active',
    upcomingEvents: () => S().events.filter((e) => e.status === 'active' && e.date >= S().today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    upcomingWorkshops: () => S().workshops.filter((w) => w.status === 'active' && w.date >= S().today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    liveOffers: () => S().offers.filter((o) => o.active && (!o.startsAt || o.startsAt <= S().today) && (!o.endsAt || o.endsAt >= S().today) && (!o.limit || o.used < o.limit)),
    offerLabel(o) { return o.type === 'percent' ? o.value + '% off' : o.type === 'amount' ? moneyShort(o.value) + ' off' : 'Free shipping'; },
    shipLabel(p) { return p.shipping.free ? 'Free shipping' : money(p.shipping.cost) + ' shipping'; },
    eventTone(id) { const c = S().settings.eventCategories.find((x) => x.id === id); return c ? c.tone : 'teal'; },
    eventCat(id) { const c = S().settings.eventCategories.find((x) => x.id === id); return c ? c.label : ''; }
  };

  /* ---------- toast and modal ---------- */
  function toast(message, tone) {
    const host = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast' + (tone === 'error' ? ' toast--error' : '');
    t.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    t.textContent = message;
    host.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 320); }, tone === 'error' ? 4800 : 2800);
  }

  let lastFocus = null;
  let modalClose = null;
  function openModal(o) {
    closeModal(true);
    lastFocus = document.activeElement;
    modalClose = o.onClose || null;
    $('#modal-root').innerHTML =
      '<div class="modal"><div class="modal__box panel' + (o.wide ? ' modal__box--wide' : '') + (o.xl ? ' modal__box--xl' : '') + '" role="dialog" aria-modal="true" aria-labelledby="ui-modal-title">' +
      '<button class="modal__x" data-act="closeModal" aria-label="Close">' + ico('x', 20) + '</button>' +
      '<h2 class="modal__title" id="ui-modal-title">' + esc(o.title) + '</h2><div class="modal__body">' + o.body + '</div></div></div>';
    document.body.classList.add('has-modal');
    const box = $('.modal__box');
    (box.querySelector('[data-autofocus]') || box.querySelector('.modal__x')).focus();
    return box;
  }
  function closeModal(silent) {
    const root = $('#modal-root');
    if (!root.firstChild) return;
    root.innerHTML = '';
    document.body.classList.remove('has-modal');
    const cb = modalClose; modalClose = null;
    if (!silent && lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus();
    if (cb) cb();
  }
  /* a nicer confirm(): resolves true or false */
  function confirmBox(o) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; resolve(v); };
      const box = openModal({
        title: o.title || 'Are you sure?',
        onClose: () => finish(false),
        body: '<p>' + (o.text || '') + '</p><div class="modal__actions"><button class="btn btn--sm btn--ghost" data-act="closeModal">' + esc(o.cancel || 'Cancel') + '</button><button class="btn btn--sm ' + (o.danger === false ? 'btn--teal' : 'btn--orange') + '" id="ui-confirm-ok" data-autofocus>' + esc(o.ok || 'Delete') + '</button></div>'
      });
      $('#ui-confirm-ok', box).addEventListener('click', () => { finish(true); closeModal(); });
    });
  }

  /* ---------- forms ---------- */
  let fid = 0;
  /* field({name, label, type, value, hint, options, rows, required, placeholder, attrs, cls}) */
  function field(o) {
    const id = 'f-' + (o.name || 'x').replace(/[^\w]/g, '-') + '-' + ++fid;
    const common = ' id="' + id + '" name="' + esc(o.name) + '"' + (o.required ? ' required' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + ' aria-describedby="' + id + '-err ' + id + '-hint"' + (o.attrs ? ' ' + o.attrs : '');
    let control;
    const v = o.value == null ? '' : o.value;
    if (o.type === 'textarea') control = '<textarea class="input input--area"' + common + ' rows="' + (o.rows || 4) + '">' + esc(v) + '</textarea>';
    else if (o.type === 'select') {
      control = '<select class="input input--select"' + common + '>' + (o.options || []).map((x) => { const val = typeof x === 'string' ? x : x.value; const lab = typeof x === 'string' ? x : x.label; return '<option value="' + esc(val) + '"' + (String(val) === String(v) ? ' selected' : '') + '>' + esc(lab) + '</option>'; }).join('') + '</select>';
    } else if (o.type === 'checkbox') {
      return '<div class="fld ' + (o.cls || '') + '"><label class="switch" for="' + id + '"><input type="checkbox"' + common + (v ? ' checked' : '') + '><span class="switch__ui" aria-hidden="true"></span><span class="switch__text">' + esc(o.label) + '</span></label>' + (o.hint ? '<p class="fld__hint" id="' + id + '-hint">' + o.hint + '</p>' : '') + '</div>';
    } else control = '<input class="input" type="' + (o.type || 'text') + '"' + common + ' value="' + esc(v) + '">';
    return '<div class="fld ' + (o.cls || '') + '"><label for="' + id + '">' + esc(o.label) + (o.required ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>' + control +
      (o.hint ? '<p class="fld__hint" id="' + id + '-hint">' + o.hint + '</p>' : '') + '<p class="field__err" id="' + id + '-err" role="alert" hidden></p></div>';
  }
  /* turn <form> into an object; names like "shipping.cost" become nested; checkboxes become booleans */
  function readForm(form) {
    const out = {};
    const put = (name, val) => { const parts = name.split('.'); let o = out; for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]] = o[parts[i]] || {}; o[parts[parts.length - 1]] = val; };
    Array.from(form.elements).forEach((el) => {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') put(el.name, el.checked);
      else if (el.type === 'radio') { if (el.checked) put(el.name, el.value); }
      else if (el.type === 'file' || el.type === 'submit' || el.type === 'button') return;
      else put(el.name, el.value);
    });
    return out;
  }
  function setErr(form, name, msg) {
    let el = form.elements[name];
    if (el && !el.tagName) el = el[0] || null; /* a radio group or repeated names: use the first control */
    if (!el) return !msg;
    const err = document.getElementById(el.id + '-err');
    if (msg) { el.setAttribute('aria-invalid', 'true'); if (err) { err.textContent = msg; err.hidden = false; } }
    else { el.removeAttribute('aria-invalid'); if (err) err.hidden = true; }
    return !msg;
  }
  function clearErrs(form) {
    Array.from(form.elements).forEach((el) => {
      if (!el.name) return;
      el.removeAttribute('aria-invalid');
      const err = el.id ? document.getElementById(el.id + '-err') : null;
      if (err) err.hidden = true;
    });
  }
  /* disable a submit button while an async job runs */
  async function busy(btn, label, job) {
    const old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; if (label) btn.textContent = label; }
    try { return await job(); } finally { if (btn && document.contains(btn)) { btn.disabled = false; btn.innerHTML = old; } }
  }
  const errMsg = (e) => (e && e.message ? e.message : 'Something went wrong. Please try again.');

  /* ---------- navigation ---------- */
  const go = (hash) => { if (location.hash === hash) g.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
  const scrollTop = () => { const s = $('#scroll'); if (s) s.scrollTo({ top: 0, behavior: 'auto' }); };

  /* ---------- cards ---------- */
  const priceHtml = (p) => '<span class="price">' + money(p.price) + '</span>' + (p.comparePrice > p.price ? ' <s class="price-was">' + money(p.comparePrice) + '</s>' : '');
  function productCard(p) {
    const r = Q.rating(p.id);
    const out = p.qty < 1;
    const flag = out ? tag('Sold out', 'orange') : p.status !== 'active' ? tag(p.status === 'pending' ? 'Pending review' : 'Draft', 'orange') : p.comparePrice > p.price ? tag('Sale', 'orange') : p.qty <= (p.lowStock || 0) ? tag('Only ' + p.qty + ' left', 'orange') : '';
    return '<article class="product panel" data-id="' + esc(p.id) + '">' +
      '<a class="product__media" href="#product-' + esc(p.id) + '" aria-label="' + esc(p.title) + '">' + img(p.images[0], p.title) + (flag ? '<span class="product__flag">' + flag + '</span>' : '') + '</a>' +
      '<h3><a href="#product-' + esc(p.id) + '">' + esc(p.title) + '</a></h3>' +
      (p.variant ? '<p class="product__variant">' + esc(p.variant) + '</p>' : '') +
      (r.n ? '<p class="product__rating">' + stars(r.avg, r.n) + ' <span>(' + r.n + ')</span></p>' : '') +
      '<p class="product__price">' + priceHtml(p) + '</p>' +
      '<p class="product__ship">' + esc(Q.shipLabel(p)) + '</p>' +
      '<button class="chip-btn" data-act="addProduct" data-id="' + esc(p.id) + '"' + (out || p.status !== 'active' ? ' disabled' : '') + ' aria-label="Add ' + esc(p.title) + ' to cart">' + (out ? 'Sold out' : 'Add to Cart') + '</button></article>';
  }
  function eventCard(e) {
    const left = Q.left('event', e);
    const price = e.ticketPrice > 0 ? (e.memberFree ? 'Free for members • ' + moneyShort(e.ticketPrice) + ' otherwise' : moneyShort(e.ticketPrice)) : 'Free';
    return '<article class="evcard panel gb" data-id="' + esc(e.id) + '">' +
      '<a class="evcard__media" href="#event-' + esc(e.id) + '" aria-label="' + esc(e.title) + '">' + img(e.image, e.title) + '</a>' +
      '<div class="evcard__body"><p class="evcard__cat">' + tag(Q.eventCat(e.category) || 'Event', Q.eventTone(e.category)) + (left === 0 ? ' ' + tag('Full', 'orange') : '') + '</p>' +
      '<h3><a href="#event-' + esc(e.id) + '">' + esc(e.title) + '</a></h3>' +
      '<p class="meta meta--sm">' + ico('calendar', 18) + '<span>' + esc(dateShort(e.date)) + ' | ' + esc(timeRange(e.start, e.end)) + '</span></p>' +
      (e.location ? '<p class="meta meta--sm">' + ico('map-pin', 18) + '<span>' + esc(e.location) + '</span></p>' : '') +
      '<p class="evcard__price">' + esc(price) + '</p></div>' +
      '<div class="evcard__act"><a class="pill pill--teal" href="#event-' + esc(e.id) + '">Details</a></div></article>';
  }
  function workshopCard(w) {
    const left = Q.left('workshop', w);
    return '<article class="ws panel gb" data-id="' + esc(w.id) + '">' +
      img(w.image, w.title, 'ws__img') +
      '<div class="ws__body"><h2 class="ws__title"><a href="#workshop-' + esc(w.id) + '">' + esc(w.title) + '</a></h2>' +
      '<div class="ws__row"><span class="with-ico">' + avatar(w.hostImg, w.host) + esc(w.host) + '</span><span class="with-ico">' + ico('clock', 22) + esc(duration(w.start, w.end)) + '</span></div>' +
      '<div class="ws__row"><span class="with-ico">' + ico('calendar', 22) + esc(dateShort(w.date)) + ' | ' + esc(timeRange(w.start, w.end)) + '</span><span class="price-pill">' + (w.price > 0 ? esc(moneyShort(w.price)) : 'Free') + '</span></div>' +
      (left === 0 ? '<p>' + tag('Fully booked', 'orange') + '</p>' : left < 4 ? '<p>' + tag('Only ' + left + ' places left', 'orange') + '</p>' : '') + '</div>' +
      '<div class="ws__act"><a class="pill pill--teal" href="#workshop-' + esc(w.id) + '" aria-label="Details for ' + esc(w.title) + '">Details</a></div></article>';
  }
  function offerCard(o) {
    const until = o.endsAt ? 'Valid until ' + dateCart(o.endsAt) : 'No end date';
    return '<article class="offer panel' + (o.type === 'shipping' ? '' : ' panel--orange') + '" data-id="' + esc(o.id) + '">' +
      '<p class="offer__big">' + esc(Q.offerLabel(o)) + '</p><h3>' + esc(o.name) + '</h3>' +
      (o.description ? '<p class="offer__text">' + esc(o.description) + '</p>' : '') +
      '<p class="offer__small">' + (o.minSpend > 0 ? 'Spend ' + esc(moneyShort(o.minSpend)) + '+ • ' : '') + esc(until) + '</p>' +
      (o.code ? '<div class="offer__code"><code>' + esc(o.code) + '</code><button class="chip-btn" data-act="copyCode" data-code="' + esc(o.code) + '">Copy code</button></div>' : '<p class="offer__auto">' + ico('badge-check', 18) + ' Applied automatically at checkout</p>') +
      '<a class="btn btn--teal btn--sm" href="#marketplace"' + (o.code ? ' data-act="useCode" data-code="' + esc(o.code) + '"' : '') + '>Shop now</a></article>';
  }
  function articleCard(a) {
    return '<article class="artcard panel gb" data-id="' + esc(a.id) + '"><a class="artcard__media" href="#article-' + esc(a.id) + '" aria-label="' + esc(a.title) + '">' + img(a.cover, a.title) + '</a>' +
      '<div class="artcard__body"><p>' + tag(a.category, 'teal') + '</p><h3><a href="#article-' + esc(a.id) + '">' + esc(a.title) + '</a></h3>' +
      '<p class="artcard__sum">' + esc(a.summary) + '</p><p class="artcard__meta">' + esc(a.author) + ' • ' + esc(dateCart(a.date)) + '</p></div></article>';
  }

  AZ.ui = {
    $, $$, esc, S, clone, ico, brandIco, money, moneyShort, MONTHS, DAYS, ord, parseYmd, ymd, pad, dateLong, dateShort, dateCart, dateTime, time12, timeRange, duration, dayDiff, plural, ago, initials, md,
    img, avatar, stars, tag, statusChip, empty, debounce, copyText, Q, toast, openModal, closeModal, confirmBox,
    field, readForm, setErr, clearErrs, busy, errMsg, go, scrollTop,
    priceHtml, productCard, eventCard, workshopCard, offerCard, articleCard
  };
})(typeof window !== 'undefined' ? window : globalThis);
