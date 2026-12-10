/* A to Z app shell: hash router, header, search, footer, announcement bar, global events and start-up. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, Q } = U;
  const Pages = (AZ.pages = AZ.pages || {});
  const A = (AZ.actions = AZ.actions || {});
  const UIS = (AZ.uiState = AZ.uiState || {});
  const S = () => AZ.db.state;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  AZ.routeToken = 0;

  const NAV = [
    ['home', '#home', 'Wellbeing Hub', 'is-hub'], ['events', '#events', 'Events'], ['marketplace', '#marketplace', 'Marketplace'], ['workshops', '#workshops', 'Workshops'],
    ['offers', '#offers', 'Offers'], ['resources', '#resources', 'Resources'], ['community', '#community', 'Community']
  ];
  let annClosed = '';
  try { annClosed = sessionStorage.getItem('az-ann') || ''; } catch (e) { /* storage may be blocked */ }

  /* ---------- header ---------- */
  const brand = () => esc(S().settings.siteName);
  const logo = (sub) => '<a class="logo" href="#home" aria-label="' + brand() + ' home">' + brand() + (sub ? ' <span class="logo__sub">' + esc(sub) + '</span>' : '') + '</a>';
  const navToggle = () => '<button class="iconbtn nav-toggle" id="ui-nav-toggle" aria-label="Menu" aria-expanded="false" aria-controls="ui-nav">' + ico('menu', 22) + '</button>';
  const navLinks = (active) => '<nav class="nav" id="ui-nav" aria-label="Main">' + NAV.map((n) => '<a href="' + n[1] + '" class="' + (n[3] || '') + '"' + (n[0] === active ? ' aria-current="page"' : '') + '>' + n[2] + '</a>').join('') + '</nav>';
  const searchBox = () => '<div class="search" role="search">' + ico('search', 18) + '<input id="ui-search" type="search" placeholder="Search" aria-label="Search products, events, workshops and guides" autocomplete="off" spellcheck="false"><div class="search__results" id="ui-search-results" hidden></div></div>';
  function userMenu() {
    const me = S().me;
    const items = !me
      ? '<a href="#signin">' + ico('log-in', 18) + ' Sign In</a><a href="#signup">' + ico('user-plus', 18) + ' Sign Up</a>'
      : '<p class="menu__who">' + esc(me.name) + '<small>' + esc(me.email) + '</small></p>' +
      (me.role === 'admin' ? '<a href="#admin">' + ico('layout-dashboard', 18) + ' Admin Dashboard</a>' : '') +
      '<a href="#account">' + ico('user', 18) + ' My account</a><a href="#account" data-act="toOrders">' + ico('receipt', 18) + ' My orders</a><a href="#sell">' + ico('store', 18) + ' Sell an item</a><a href="#host">' + ico('ticket', 18) + ' Host an event</a><button class="menu__btn" data-act="signOut">' + ico('log-out', 18) + ' Sign out</button>';
    return '<div class="usermenu"><button class="iconbtn" id="ui-user" aria-label="Account menu" aria-haspopup="true" aria-expanded="false">' + ico('user', 22) + '</button><div class="menu" id="ui-user-menu" hidden>' + items + '</div></div>';
  }
  const cartLink = () => { const n = AZ.cart.count(); return '<a class="iconbtn" id="ui-cart-link" href="#cart" aria-label="Cart, ' + n + (n === 1 ? ' item' : ' items') + '">' + ico('shopping-cart', 22) + '<span class="badge" id="ui-cart-count"' + (n ? '' : ' hidden') + '>' + n + '</span></a>'; };
  function pendingTotal() {
    const st = S();
    if (!Q.isAdmin()) return 0;
    return st.products.filter((p) => p.status === 'pending').length + st.events.filter((e) => e.status === 'pending').length + st.orders.filter((o) => o.status === 'pending').length + st.messages.filter((m) => !m.read).length;
  }
  function headerHtml(shell, active) {
    if (shell === 'auth') return '<header class="topbar topbar--auth">' + logo() + navToggle() + navLinks(active) + '</header>';
    if (shell === 'admin') {
      const n = pendingTotal();
      return '<header class="topbar topbar--admin">' + logo('Admin') + '<div class="tools"><a class="btn btn--ghost btn--sm tools__view" href="#home">' + ico('external-link', 16) + ' View site</a><a class="iconbtn" href="#admin-overview" aria-label="' + (n ? n + ' things waiting for you' : 'Nothing waiting for you') + '">' + ico('bell', 22) + '<span class="badge"' + (n ? '' : ' hidden') + '>' + n + '</span></a>' + userMenu() + '</div></header>';
    }
    return '<header class="topbar">' + logo() + navLinks(active) + '<div class="tools">' + navToggle() + searchBox() + userMenu() + cartLink() + '</div></header>';
  }
  const updateBadge = () => {
    const n = AZ.cart.count();
    const b = $('#ui-cart-count'), l = $('#ui-cart-link');
    if (b) { b.textContent = n; b.hidden = !n; }
    if (l) l.setAttribute('aria-label', 'Cart, ' + n + (n === 1 ? ' item' : ' items'));
  };

  /* ---------- search ---------- */
  function searchIndex() {
    const st = S();
    const out = [];
    st.products.filter((p) => p.status === 'active').forEach((p) => out.push({ type: 'Product', label: p.title, hay: [p.title, p.brand, p.category, p.variant].join(' '), href: '#product-' + p.id }));
    st.events.filter((e) => e.status === 'active').forEach((e) => out.push({ type: 'Event', label: e.title, hay: [e.title, e.location].join(' '), href: '#event-' + e.id }));
    st.workshops.filter((w) => w.status === 'active').forEach((w) => out.push({ type: 'Workshop', label: w.title, hay: [w.title, w.host, w.category].join(' '), href: '#workshop-' + w.id }));
    st.articles.filter((a) => a.status === 'active').forEach((a) => out.push({ type: 'Guide', label: a.title, hay: [a.title, a.category, a.summary].join(' '), href: '#article-' + a.id }));
    return out;
  }
  function showSearch(q) {
    const box = $('#ui-search-results');
    if (!box) return;
    const term = q.trim().toLowerCase();
    if (!term) { box.hidden = true; return; }
    const hits = searchIndex().filter((i) => i.hay.toLowerCase().indexOf(term) >= 0).slice(0, 8);
    box.innerHTML = hits.length ? hits.map((h) => '<a class="search__item" href="' + esc(h.href) + '"><span>' + esc(h.label) + '</span><span class="search__type">' + h.type + '</span></a>').join('') : '<p class="search__none">No matches for “' + esc(q.trim()) + '”.</p>';
    box.hidden = false;
  }
  const hideSearch = () => { const box = $('#ui-search-results'); if (box) box.hidden = true; };
  const closeUserMenu = () => { const m = $('#ui-user-menu'); if (m && !m.hidden) { m.hidden = true; $('#ui-user').setAttribute('aria-expanded', 'false'); } };
  function bindHeader() {
    const bar = $('.topbar'), toggle = $('#ui-nav-toggle');
    if (toggle) toggle.addEventListener('click', () => { const open = bar.classList.toggle('is-open'); toggle.setAttribute('aria-expanded', String(open)); });
    const userBtn = $('#ui-user');
    if (userBtn) userBtn.addEventListener('click', () => { const m = $('#ui-user-menu'), open = m.hidden; m.hidden = !open; userBtn.setAttribute('aria-expanded', String(open)); });
    const input = $('#ui-search');
    if (input) {
      input.addEventListener('input', () => showSearch(input.value));
      input.addEventListener('focus', () => { if (input.value) showSearch(input.value); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { hideSearch(); input.blur(); }
        if (e.key === 'Enter') { const first = $('.search__item'); if (first) first.click(); }
      });
    }
  }

  /* ---------- announcement bar and footer ---------- */
  /* shown on every page when the window blocks storage: nothing here can be kept, and people should know before they type */
  function saveWarnHtml() {
    if (AZ.db.persistent) return '';
    return '<div class="announce announce--save" role="alert">' + ico('triangle-alert', 18) + '<span><strong>This window cannot save anything.</strong> What you change here is lost when you close or reload it. To keep your changes, open the website file in your browser (Chrome, Edge, Firefox or Safari), or run the site with its server.</span></div>';
  }
  function announceHtml(shell) {
    const st = S(), a = st.settings.announcement;
    if (shell === 'admin' || !a.on || !a.text || annClosed === a.text) return '';
    const inner = esc(a.text) + (a.link ? ' <span class="announce__arrow">' + ico('arrow-right', 14) + '</span>' : '');
    return '<div class="announce" role="status">' + (a.link ? '<a class="announce__link" href="' + esc(a.link) + '">' + inner + '</a>' : '<span>' + inner + '</span>') + '<button class="announce__x" data-act="closeAnnounce" aria-label="Dismiss this message">' + ico('x', 16) + '</button></div>';
  }
  A.closeAnnounce = () => { annClosed = S().settings.announcement.text; try { sessionStorage.setItem('az-ann', annClosed); } catch (e) { /* ignore */ } chrome(true); };
  function footerHtml(shell) {
    const st = S(), s = st.settings, year = new Date(st.now).getFullYear();
    const base = '<div class="foot__base"><p>© ' + year + ' ' + esc(s.siteName) + '. All rights reserved.</p><a class="foot__admin" href="#admin">Admin</a></div>';
    if (shell === 'admin') return '<div class="foot foot--min">' + base + '</div>';
    const soc = ['instagram', 'facebook', 'youtube'].filter((k) => s.social[k]).map((k) => '<a class="social-link" href="' + esc(s.social[k]) + '" target="_blank" rel="noopener noreferrer" aria-label="' + k[0].toUpperCase() + k.slice(1) + '">' + U.brandIco(k, 22) + '</a>').join('');
    const col = (title, links) => '<nav class="foot__col" aria-label="' + title + '"><h2>' + title + '</h2>' + links.map((l) => '<a href="' + l[0] + '">' + l[1] + '</a>').join('') + '</nav>';
    return '<div class="foot"><div class="foot__grid"><div class="foot__brand">' + logo() + (s.tagline ? '<p class="foot__tag">' + esc(s.tagline) + '</p>' : '') + '<p class="foot__blurb">Connect, share and grow with a community that looks after mind, body and spirit.</p>' +
      (s.email ? '<p class="foot__line">' + ico('mail', 16) + ' <a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></p>' : '') + (s.phone ? '<p class="foot__line">' + ico('phone', 16) + ' ' + esc(s.phone) + '</p>' : '') + (soc ? '<div class="foot__social">' + soc + '</div>' : '') + '</div>' +
      col('Explore', [['#home', 'Wellbeing Hub'], ['#events', 'Events'], ['#marketplace', 'Marketplace'], ['#workshops', 'Workshops'], ['#offers', 'Offers']]) +
      col('Company', [['#about', 'About us'], ['#resources', 'Resources'], ['#community', 'Community'], ['#faq', 'FAQ'], ['#contact', 'Contact']]) +
      col('Legal', [['#privacy', 'Privacy Policy'], ['#terms', 'Terms of Service'], ['#shipping', 'Shipping & Returns']]) + '</div>' + base + '</div>';
  }

  let chromeSig = '';
  let lastShell = 'main', lastActive = '';
  function chrome(force, shell, active) {
    if (shell == null) { shell = lastShell; active = lastActive; }
    lastShell = shell; lastActive = active;
    const st = S(), me = st.me, s = st.settings;
    const sig = JSON.stringify([shell, active, me && [me.id, me.role, me.name, me.email], s.siteName, s.tagline, s.email, s.phone, s.social, s.announcement, annClosed, pendingTotal(), AZ.cart.count(), AZ.db.persistent]);
    if (sig === chromeSig && !force) return;
    const open = $('.topbar') && $('.topbar').classList.contains('is-open');
    chromeSig = sig;
    $('#header').innerHTML = headerHtml(shell, active);
    $('#announce').innerHTML = saveWarnHtml() + announceHtml(shell);
    $('#footer').innerHTML = footerHtml(shell);
    if (open) { const bar = $('.topbar'); if (bar) bar.classList.add('is-open'); }
    bindHeader();
  }

  /* ---------- the admin's "Edit this page" shortcut ---------- */
  function editChip(key, arg, shell) {
    let el = $('#editchip');
    if (!el) { el = document.createElement('div'); el.id = 'editchip'; el.className = 'editchip'; $('#screen').appendChild(el); }
    const link = Q.isAdmin() && shell !== 'admin' && AZ.editLink ? AZ.editLink(key, arg) : null;
    if (!link) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<a class="btn btn--teal btn--sm" href="' + esc(link.href) + '"' + (link.group ? ' data-act="adTabLink" data-group="' + link.group + '" data-tab="' + link.tab + '"' : '') + '>' + ico('pencil', 16) + ' Edit this page</a>';
  }

  /* ---------- theme from settings ---------- */
  const ICONS_BY_THEME = {
    cosmos: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230b0822'/%3E%3Cpath d='M32 6l6 20 20 6-20 6-6 20-6-20-20-6 20-6z' fill='%23f3c35a'/%3E%3C/svg%3E",
    storm: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23031515'/%3E%3Cpath d='M37 7 17 36h13l-4 21 21-31H34z' fill='%23f0a43a'/%3E%3C/svg%3E"
  };
  /* the look of the whole site: palette and backdrop follow settings.theme.style (button hover is plain CSS) */
  function applyTheme() {
    const t = S().settings.theme || {};
    const style = t.style === 'storm' ? 'storm' : 'cosmos';
    document.documentElement.dataset.theme = style;
    try { localStorage.setItem('az-theme', style); } catch (e) { /* storage is blocked: the page simply starts in the default look next time */ }
    document.body.classList.toggle('no-art', !t.lightning);
    const icon = document.querySelector('link[rel="icon"]');
    if (icon && icon.getAttribute('href') !== ICONS_BY_THEME[style]) icon.setAttribute('href', ICONS_BY_THEME[style]);
    if (AZ.stars) AZ.stars.setEnabled(style === 'cosmos' && !!t.lightning);
  }

  /* ---------- router ---------- */
  function parseHash() {
    let h = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
    try { h = decodeURIComponent(h); } catch (e) { /* keep as is */ }
    if (!h) return { key: 'home', arg: '' };
    const i = h.indexOf('-');
    return { key: (i < 0 ? h : h.slice(0, i)).toLowerCase(), arg: i < 0 ? '' : h.slice(i + 1) };
  }
  const errorPage = (msg) => '<div class="page"><div class="gate panel gb"><span class="ring ring--orange">' + ico('triangle-alert', 30) + '</span><h1>Something went wrong</h1><p>' + esc(msg || 'Please try again.') + '</p><div class="gate__btns"><a class="btn btn--teal" href="#home">Back to home</a><button class="btn btn--orange" data-act="reload">Reload the page</button></div></div></div>';
  A.reload = () => location.reload();
  A.closeModal = () => U.closeModal();

  function route(refresh) {
    const tok = ++AZ.routeToken;
    const { key, arg } = parseHash();
    const page = has(Pages, key) && Pages[key] && typeof Pages[key].render === 'function' ? Pages[key] : Pages.notfound;
    const shell = page.shell || (key === 'admin' ? 'admin' : 'main');
    const sc = $('#scroll'), app = $('#app');
    const keep = refresh === true && sc ? sc.scrollTop : 0;
    if (!refresh) U.closeModal(true);
    chrome(false, shell, page.nav || '');
    document.body.classList.toggle('is-admin', shell === 'admin');
    let ok = true;
    try { app.innerHTML = page.render(arg); } catch (err) { ok = false; console.error(err); app.innerHTML = errorPage(); }
    const st = S();
    let title = '';
    try { title = page.title ? page.title(arg) : ''; } catch (e) { title = ''; }
    document.title = key === 'home' || !title ? st.settings.siteName + (st.settings.tagline ? ' - ' + st.settings.tagline : '') : title + ' | ' + st.settings.siteName;
    if (refresh === true) { if (sc) sc.scrollTop = keep; } else { U.scrollTop(); try { app.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (ok && page.mount) { try { page.mount(app, arg); } catch (err) { console.error(err); } }
    editChip(key, arg, shell);
    if (tok !== AZ.routeToken) return;
    if (!refresh) { const bar = $('.topbar'); if (bar) bar.classList.remove('is-open'); closeUserMenu(); hideSearch(); }
  }
  AZ.route = route;
  AZ.applyTheme = applyTheme;

  /* ---------- global events ---------- */
  function trapFocus(e) {
    const box = $('.modal__box');
    if (!box || e.key !== 'Tab') return;
    const f = $$('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', box).filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  }
  /* Some apps show a page inside a locked-down frame (a sandbox without "allow-forms"). There the browser refuses to submit
     a form before it even fires the "submit" event, so a press on Sign in, Add to basket or Save does nothing at all.
     Every form on this site is handled by script, so the press is turned into the submit event here, the same way in every
     browser, and the browser is never asked to submit anything itself. */
  function bindForms() {
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || (e.button || 0) !== 0) return;
      const b = e.target.closest && e.target.closest('button, input[type=submit], input[type=image]');
      if (!b || b.disabled) return;
      if ((b.getAttribute('type') || 'submit').toLowerCase() !== 'submit') return;
      const form = b.form;
      if (!form) return;
      e.preventDefault();
      let ev;
      try { ev = new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: b }); }
      catch (err) { ev = new Event('submit', { bubbles: true, cancelable: true }); try { Object.defineProperty(ev, 'submitter', { value: b }); } catch (x) { /* older browsers: the handlers fall back to the last button pressed */ } }
      form.dispatchEvent(ev);
    }, true);
    /* pressing Enter in a field: browsers click the form's submit button for you, which the handler above then picks up.
       A form with no submit button at all gets the same treatment here. */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
      const t = e.target;
      if (!t || t.tagName !== 'INPUT' || !t.form || /^(button|submit|reset|checkbox|radio|file|image)$/i.test(t.type)) return;
      if (t.form.querySelector('button:not([type]), button[type=submit], input[type=submit]')) return;
      e.preventDefault();
      t.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }, true);
  }
  function bindGlobal() {
    bindForms();
    document.addEventListener('click', (e) => {
      const modal = $('.modal');
      if (modal && e.target === modal) { U.closeModal(); return; }
      const el = e.target.closest('[data-act]');
      if (el && !el.disabled) {
        const fn = has(A, el.dataset.act) ? A[el.dataset.act] : null;
        if (fn) {
          try { const r = fn(el, e); if (r && typeof r.catch === 'function') r.catch((err) => { console.error(err); U.toast(U.errMsg(err), 'error'); }); } catch (err) { console.error(err); U.toast(U.errMsg(err), 'error'); }
        }
      }
      if (!e.target.closest('.usermenu')) closeUserMenu();
      if (!e.target.closest('.search')) hideSearch();
      if (e.target.closest('.menu a, .menu button, .search__item')) { closeUserMenu(); hideSearch(); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if ($('.modal')) { U.closeModal(); return; } closeUserMenu(); hideSearch(); }
      trapFocus(e);
    });
    g.addEventListener('hashchange', () => route());
    AZ.cart.on(() => { updateBadge(); });
    AZ.db.on((action) => {
      applyTheme();
      chrome(false);
      if (/^(login|logout|signup)$/.test(action)) updateBadge();
      if (action === 'external') catchUp();
    });
    watchForChanges();
  }

  /* ---------- keeping the page up to date ----------
     When the owner saves a change in another window, or on the server from another computer, whatever is on screen is
     refreshed, unless someone is typing or has half filled in a form (nothing they typed is ever thrown away). */
  function formsAreDirty() {
    return $$('#app form').some((f) => Array.from(f.elements).some((el) => {
      if (!el.name || /^(hidden|button|submit|reset|file)$/.test(el.type)) return false;
      if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
      if (el.tagName === 'SELECT') return Array.from(el.options).some((o) => o.selected !== o.defaultSelected);
      return el.value !== el.defaultValue;
    }));
  }
  function catchUp() {
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if ($('.modal') || formsAreDirty()) return;
    route(true);
  }
  function watchForChanges() {
    const look = () => { if (!document.hidden) AZ.db.refresh().catch(() => { /* offline for now: the next look will do */ }); };
    document.addEventListener('visibilitychange', look);
    g.addEventListener('focus', look);
    g.addEventListener('online', look);
    if (AZ.db.mode === 'remote') setInterval(look, 45000); // customers see what the owner saved within a minute, without reloading
  }

  /* ---------- start ---------- */
  async function boot() {
    const app = $('#app');
    try {
      await AZ.db.init();
    } catch (err) {
      console.error(err);
      app.innerHTML = '<div class="page"><div class="gate panel gb"><span class="ring ring--orange">' + ico('triangle-alert', 30) + '</span><h1>We could not load the site</h1><p>' + esc(U.errMsg(err)) + '</p><div class="gate__btns"><button class="btn btn--teal" data-act="reload">Try again</button></div></div></div>';
      document.addEventListener('click', (e) => { if (e.target.closest('[data-act="reload"]')) location.reload(); });
      return;
    }
    applyTheme();
    if (AZ.stars) AZ.stars.init();
    bindGlobal();
    route();
    document.documentElement.classList.add('is-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
