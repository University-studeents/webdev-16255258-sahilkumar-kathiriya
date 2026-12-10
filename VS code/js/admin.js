/* A to Z admin dashboard, part 1: shell, sign-in gate, overview, listings, events, workshops, offers, orders, members, messages.
   Part 2 (admin2.js) adds the website editors and settings. Both register sections with AZ.admin.register(). */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, money, moneyShort, Q } = U;
  const Pages = (AZ.pages = AZ.pages || {});
  const A = (AZ.actions = AZ.actions || {});
  const S = () => AZ.db.state;
  const call = (a, p) => AZ.db.call(a, p);
  const refresh = () => AZ.route(true);
  const fail = (e) => U.toast(U.errMsg(e), 'error');
  const clone = U.clone;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const chip = (cls, label) => '<span class="status status--' + cls + '">' + esc(label) + '</span>';
  const UIS = (AZ.uiState = AZ.uiState || {});
  AZ.adminTab = AZ.adminTab || {};
  UIS.ad = UIS.ad || { listings: { q: '', f: 'all' }, events: { q: '', f: 'all' }, workshops: { q: '', f: 'all' }, orders: { q: '', f: 'all' }, members: { q: '' }, offers: { f: 'all' }, articles: { f: 'all' } };

  const Admin = (AZ.admin = { sections: {} });
  Admin.register = (def) => { Admin.sections[def.id] = def; };
  const GROUPS = [
    ['Overview', ['overview']],
    ['Shop', ['listings', 'orders', 'offers']],
    ['Events', ['events', 'workshops']],
    ['People', ['members', 'messages']],
    ['Website', ['home', 'about', 'faq', 'policies', 'articles', 'groups']],
    ['Settings', ['settings']]
  ];

  /* ---------- shared pieces (admin2.js uses these too) ---------- */
  const head = (title, sub, actions) => '<header class="adhead"><div><h1 class="adhead__title">' + esc(title) + '</h1>' + (sub ? '<p class="adhead__sub">' + sub + '</p>' : '') + '</div>' + (actions ? '<div class="adhead__acts">' + actions + '</div>' : '') + '</header>';
  const tabs = (group, items, cur) => '<div class="tabs" role="tablist" aria-label="Sections">' + items.map((t) => '<button class="tab' + (t[0] === cur ? ' is-on' : '') + '" role="tab" aria-selected="' + (t[0] === cur) + '" data-act="adTab" data-group="' + group + '" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>';
  const curTab = (group, items) => { const t = AZ.adminTab[group]; return items.some((x) => x[0] === t) ? t : items[0][0]; };
  A.adTab = (el) => { AZ.adminTab[el.dataset.group] = el.dataset.tab; refresh(); };
  A.adTabLink = (el) => { AZ.adminTab[el.dataset.group] = el.dataset.tab; };

  const rowTpl = (fields, tools) => '<div class="rep__row"><div class="rep__fields">' + fields + '</div><div class="rep__tools">' +
    '<button type="button" class="iconbtn" data-repup aria-label="Move up">' + ico('chevron-up', 16) + '</button><button type="button" class="iconbtn" data-repdown aria-label="Move down">' + ico('chevron-down', 16) + '</button><button type="button" class="iconbtn" data-repdel aria-label="Remove">' + ico('x', 16) + '</button></div></div>';
  const rep = (name, rows, tpl, addLabel) => '<div class="rep" data-rep="' + name + '" data-tpl="' + esc(tpl) + '"><div class="rep__rows">' + rows.join('') + '</div><button type="button" class="chip-btn" data-repadd>' + ico('plus', 14) + ' ' + esc(addLabel) + '</button></div>';
  function bindRep(root) {
    if (root.__repBound) return;
    root.__repBound = true;
    root.addEventListener('click', (e) => {
      const add = e.target.closest('[data-repadd]');
      if (add) {
        const r = add.closest('[data-rep]');
        r.querySelector('.rep__rows').insertAdjacentHTML('beforeend', r.dataset.tpl);
        const f = r.querySelector('.rep__row:last-child input, .rep__row:last-child textarea');
        if (f) f.focus();
        return;
      }
      const del = e.target.closest('[data-repdel]');
      if (del) { del.closest('.rep__row').remove(); return; }
      const up = e.target.closest('[data-repup]');
      if (up) { const row = up.closest('.rep__row'); if (row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling); return; }
      const dn = e.target.closest('[data-repdown]');
      if (dn) { const row = dn.closest('.rep__row'); if (row.nextElementSibling) row.parentNode.insertBefore(row.nextElementSibling, row); }
    });
  }
  /* the form as {name: value} without nesting, checkboxes as booleans */
  const flat = (form) => {
    const out = {};
    Array.from(form.elements).forEach((el) => {
      if (!el.name || el.disabled || el.type === 'file' || el.type === 'submit' || el.type === 'button') return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  };
  const back = (href, label) => '<a class="btn btn--ghost btn--sm" href="' + href + '">' + ico('arrow-left', 16) + ' ' + esc(label) + '</a>';
  const linkList = () => '<datalist id="ui-links">' + [['#home', 'Home'], ['#events', 'Events'], ['#upcoming', 'Upcoming events'], ['#calendar', 'Community calendar'], ['#marketplace', 'Marketplace'], ['#workshops', 'Workshops'], ['#offers', 'Offers'], ['#resources', 'Resources'], ['#community', 'Community'], ['#about', 'About'], ['#contact', 'Contact'], ['#faq', 'FAQ'], ['#signup', 'Sign up']].map((x) => '<option value="' + x[0] + '">' + x[1] + '</option>').join('') + '</datalist>';
  const linkField = (name, label, value) => U.field({ name, label, value, placeholder: '#marketplace or https://…', attrs: 'list="ui-links" autocomplete="off"', hint: 'Pick a page from the list or paste a full web address.' });
  Admin.helpers = { head, tabs, curTab, rep, rowTpl, bindRep, flat, back, linkList, linkField };

  /* ---------- counts and badges ---------- */
  const counts = () => {
    const st = S();
    return {
      listings: st.products.filter((p) => p.status === 'pending').length,
      events: st.events.filter((e) => e.status === 'pending').length,
      orders: st.orders.filter((o) => o.status === 'pending').length,
      messages: st.messages.filter((m) => !m.read).length
    };
  };
  const navHtml = (cur) => {
    const c = counts();
    return GROUPS.map((gr) => {
      const items = gr[1].filter((id) => Admin.sections[id]);
      if (!items.length) return '';
      return '<div class="admin-nav__group"><p class="admin-nav__label">' + esc(gr[0]) + '</p>' + items.map((id) => {
        const s = Admin.sections[id];
        const n = c[id] || 0;
        return '<a class="admin-nav__item' + (id === cur ? ' is-on' : '') + '" href="#admin-' + id + '"' + (id === cur ? ' aria-current="page"' : '') + '>' + ico(s.icon, 18) + '<span>' + esc(s.label) + '</span>' + (n ? '<b class="admin-nav__badge" data-badge="' + id + '">' + n + '<span class="sr-only"> waiting</span></b>' : '') + '</a>';
      }).join('') + '</div>';
    }).join('');
  };
  const updateBadges = () => {
    const c = counts();
    $$('[data-badge]').forEach((b) => { const n = c[b.dataset.badge] || 0; if (n) b.firstChild.textContent = n; else b.remove(); });
  };

  /* ---------- sign-in gate ---------- */
  function gateHtml() {
    const st = S();
    const member = !!st.me && st.me.role !== 'admin';
    if (st.me && !member) return '';
    // someone signed in as an ordinary member (for example an account left over from an older version) still gets the form,
    // so signing in with the admin ID is always one step away
    return '<div class="page page--narrow"><h1 class="page-title">Admin sign in</h1><form class="panel gb gateform" id="ui-admin-login" novalidate>' +
      (member ? '<p class="notice notice--warn">' + ico('info', 18) + ' <span>You are signed in as ' + esc(st.me.name) + ', which is a member account, not the admin. Sign in with the admin ID below to open the dashboard.</span></p>' : '') +
      '<p class="lead">Sign in with the admin ID to manage your site.</p>' +
      U.field({ name: 'username', label: 'Admin ID', required: true, attrs: 'autocomplete="username" autocapitalize="none" spellcheck="false"' }) + U.field({ name: 'password', label: 'Password', type: 'password', required: true, attrs: 'autocomplete="current-password"' }) +
      '<p class="formerr" role="alert" hidden></p><button class="btn btn--teal" type="submit">Sign in</button><p class="gateform__note">Not the owner? <a class="link" href="#' + (member ? 'home' : 'signin') + '">' + (member ? 'Back to the site' : 'Member sign in') + '</a></p></form></div>';
  }
  function mountGate(root) {
    const login = $('#ui-admin-login', root);
    if (login) login.addEventListener('submit', async (e) => {
      e.preventDefault();
      U.clearErrs(login);
      const d = U.readForm(login), box = $('.formerr', login);
      box.hidden = true;
      if (![U.setErr(login, 'username', d.username.trim() ? '' : 'Enter the admin ID.'), U.setErr(login, 'password', d.password ? '' : 'Enter your password.')].every(Boolean)) return;
      try {
        const me = await U.busy($('button[type=submit]', login), 'Signing in…', () => call('login', { username: d.username.trim(), password: d.password }));
        if (me.role !== 'admin') U.toast('That account is a member account, not the admin.', 'error');
        else U.toast('Welcome back, ' + me.name.split(' ')[0]);
        refresh();
      } catch (err) { box.textContent = U.errMsg(err); box.hidden = false; }
    });
  }

  /* ---------- the page ---------- */
  const parse = (arg) => {
    const s = String(arg || '');
    const i = s.indexOf('-');
    const id = ((i < 0 ? s : s.slice(0, i)) || 'overview').toLowerCase();
    return { id, rest: i < 0 ? '' : s.slice(i + 1) };
  };
  const isAdmin = () => { const me = S().me; return !!me && me.role === 'admin'; };
  Pages.admin = {
    nav: '',
    title(arg) { const sec = Admin.sections[parse(arg).id]; return 'Admin' + (sec ? ' - ' + sec.label : ''); },
    render(arg) {
      if (!isAdmin()) return gateHtml();
      const r = parse(arg), sec = Admin.sections[r.id];
      if (!sec) return Pages.notfound.render('That admin page does not exist.');
      const body = sec.render(r.rest, r);
      return '<div class="page page--wide admin"><aside class="admin-nav panel gb" aria-label="Admin sections"><div class="admin-nav__who">' + U.avatar('', S().me.name) + '<div><strong>' + esc(S().me.name) + '</strong><small>Site admin</small></div></div><nav class="admin-nav__scroll">' + navHtml(r.id) + '</nav>' +
        '<div class="admin-nav__foot"><a class="btn btn--ghost btn--sm" href="#home">' + ico('external-link', 16) + ' View site</a><button class="btn btn--ghost btn--sm" data-act="signOut">' + ico('log-out', 16) + ' Sign out</button></div></aside>' +
        '<section class="admin-main" id="ui-admin-main">' + body + '</section></div>';
    },
    mount(root, arg) {
      if (!isAdmin()) { mountGate(root); return; }
      keepIt();
      const r = parse(arg), sec = Admin.sections[r.id];
      if (sec && sec.mount) sec.mount($('#ui-admin-main', root), r.rest, r);
    }
  };

  /* ---------- where the changes are kept: the dashboard and Settings, Data both show this ---------- */
  const SAVE_KIND = {
    server: { cls: 'active', label: 'Saved on the server', icon: 'shield-check' },
    browser: { cls: 'pending', label: 'This browser only', icon: 'triangle-alert' },
    memory: { cls: 'refunded', label: 'Not being saved', icon: 'triangle-alert' }
  };
  function saveCard() {
    const s = AZ.db.status(), k = SAVE_KIND[s.mode] || SAVE_KIND.memory;
    const when = s.lastSaved && s.mode !== 'memory' ? '<p class="adsave__when">Last saved ' + esc(U.ago(s.lastSaved)) + '.</p>' : '';
    const guide = '<a class="btn btn--teal btn--sm" href="#admin-settings" data-act="adTabLink" data-group="settings" data-tab="live">' + ico('globe', 16) + ' Put it online</a>';
    const backup = '<button class="btn btn--ghost btn--sm" type="button" data-act="adDownload">' + ico('download', 16) + ' Download a backup</button>';
    let text, acts;
    if (s.mode === 'server') {
      text = 'Every change you save is written to the server\'s disk straight away. It is still there after a restart and in five days\' time, and every visitor sees it.';
      acts = backup;
    } else if (s.mode === 'browser') {
      text = 'Your changes are saved in <strong>this browser on this computer</strong>, so they are still here when you come back, even in five days. Visitors on other devices have their own separate copy and <strong>cannot see your changes yet</strong>. To show them to everyone, run the site with the included server.' +
        (s.persisted === false ? ' This browser has not promised to keep the data when it is short of space, so download a backup now and then.' : '');
      acts = guide + backup;
    } else {
      text = 'This window is not allowed to store anything, so what you change will be <strong>lost when you close or reload it</strong>. Open the site in a normal browser window (double-click <code>index.html</code>, or use the address from the included server) and sign in there.';
      acts = backup + guide;
    }
    return '<section class="adcard adsave panel gb adsave--' + s.mode + '" id="ui-savecard"><header class="adcard__head"><h2>Saving &amp; sharing</h2>' + chip(k.cls, k.label) + '</header><div class="adsave__body"><span class="adsave__ico" aria-hidden="true">' + ico(k.icon, 22) + '</span><div><p>' + text + '</p>' + when + '</div></div><div class="rowacts adsave__acts">' + acts + '</div></section>';
  }
  Admin.saveCard = saveCard;
  /* ask the browser, once, to keep this site's data even when it is short of space, then refresh the card with the answer */
  let keepAsked = false;
  function keepIt() {
    if (keepAsked) return;
    keepAsked = true;
    AZ.db.keepData().then(() => { const card = $('#ui-savecard'); if (card) card.outerHTML = saveCard(); }).catch(() => { });
  }

  /* =========================================================== OVERVIEW */
  const stat = (icon, label, num, sub, href) => '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="stat panel gb"><span class="stat__ico">' + ico(icon, 24) + '</span><div><p class="stat__label">' + esc(label) + '</p><p class="stat__num">' + num + '</p><p class="stat__sub">' + sub + '</p></div></' + (href ? 'a' : 'div') + '>';
  const memberName = (id) => { const m = (S().members || []).find((x) => x.id === id); return m ? m.name : 'A member'; };
  Admin.register({
    id: 'overview', label: 'Dashboard', icon: 'layout-dashboard',
    render() {
      const st = S(), c = counts();
      const live = (o) => ['paid', 'fulfilled', 'completed'].indexOf(o.status) >= 0;
      const revenue = st.orders.filter(live).reduce((n, o) => n + o.total, 0);
      const owed = st.orders.filter((o) => o.status === 'pending').reduce((n, o) => n + o.total, 0);
      const activeProducts = st.products.filter((p) => p.status === 'active').length;
      const soon = Q.upcomingEvents().length + Q.upcomingWorkshops().length;
      const hasSample = [st.products, st.events, st.workshops, st.offers, st.articles, st.groups].some((l) => l.some((x) => x.sample));
      const pending = st.products.filter((p) => p.status === 'pending').map((p) => ({ col: 'products', it: p, kind: 'Listing', by: p.sellerName, href: '#admin-listings-edit-' + p.id }))
        .concat(st.events.filter((e) => e.status === 'pending').map((e) => ({ col: 'events', it: e, kind: 'Event', by: memberName(e.hostId), href: '#admin-events-edit-' + e.id })));
      const steps = [
        ['Add your contact details', !!(st.settings.email || st.settings.phone || st.settings.address), '#admin-settings', 'Open settings'],
        ['List your first product', st.products.some((p) => !p.sample && p.status === 'active'), '#admin-listings-new', 'New listing'],
        ['Schedule your first event or workshop', st.events.concat(st.workshops).some((x) => !x.sample && x.status === 'active'), '#admin-events-new', 'New event'],
        ['Create your first offer', st.offers.some((o) => !o.sample), '#admin-offers-new', 'New offer'],
        ['Remove the sample content', !hasSample, '#admin-settings', 'Open data tools', 'data']
      ];
      const done = steps.filter((s) => s[1]).length;
      const msgs = st.messages.filter((m) => !m.read).slice(-3).reverse();
      const pendOrders = st.orders.filter((o) => o.status === 'pending').slice(-4).reverse();
      return head('Dashboard', 'Welcome back, ' + esc(st.me.name.split(' ')[0]) + '. Here is how your site is doing.', '<a class="btn btn--teal btn--sm" href="#admin-listings-new">' + ico('plus', 16) + ' New listing</a><a class="btn btn--orange btn--sm" href="#admin-events-new">' + ico('plus', 16) + ' New event</a>') +
        '<div class="stats">' +
        stat('users', 'Total Members', st.memberCount, st.memberCount ? 'Signed up to your site' : 'No sign-ups yet', '#admin-members') +
        stat('receipt', 'Orders', st.orders.length, c.orders ? c.orders + ' waiting for payment' : 'None waiting', '#admin-orders') +
        stat('banknote', 'Revenue', money(revenue), owed ? money(owed) + ' still to be paid' : 'Paid orders only', '#admin-orders') +
        stat('store', 'Live listings', activeProducts, c.listings ? c.listings + ' to review' : st.products.length + ' in total', '#admin-listings') +
        stat('calendar-days', 'Coming up', soon, 'events and workshops', '#admin-events') +
        stat('inbox', 'Unread messages', c.messages, c.messages ? 'Waiting for a reply' : 'All caught up', '#admin-messages') + '</div>' +
        saveCard() +
        (done < steps.length ? '<section class="adcard panel gb"><header class="adcard__head"><h2>Getting started</h2><span class="adcard__meta">' + done + ' of ' + steps.length + ' done</span></header><ul class="checklist">' +
          steps.map((s) => '<li class="' + (s[1] ? 'is-ok' : '') + '"><span class="checklist__mark">' + (s[1] ? ico('check', 16) : '') + '</span><span>' + esc(s[0]) + '</span>' + (s[1] ? '' : '<a class="chip-btn" href="' + s[2] + '"' + (s[4] ? ' data-act="adTabLink" data-group="settings" data-tab="' + s[4] + '"' : '') + '>' + esc(s[3]) + '</a>') + '</li>').join('') + '</ul></section>' : '') +
        (hasSample ? '<p class="notice">' + ico('info', 18) + ' Your site is showing sample products, events, workshops, offers and guides so it does not look empty. Replace them with your own, or remove them all under Settings, Data.</p>' : '') +
        '<div class="adgrid"><section class="adcard panel gb"><header class="adcard__head"><h2>Waiting for your review</h2><span class="adcard__meta">' + pending.length + '</span></header>' +
        (pending.length ? '<ul class="adlist">' + pending.map((p) => '<li class="adlist__row"><div><strong><a class="link" href="' + p.href + '">' + esc(p.it.title) + '</a></strong><small>' + p.kind + ' from ' + esc(p.by) + '</small></div><div class="rowacts"><button class="btn btn--teal btn--sm" data-act="adApprove" data-col="' + p.col + '" data-id="' + esc(p.it.id) + '">Approve</button><button class="chip-btn chip-btn--orange" data-act="adDecline" data-col="' + p.col + '" data-id="' + esc(p.it.id) + '">Decline</button></div></li>').join('') + '</ul>' : '<p class="adcard__empty">Nothing to review. When a member submits a listing or an event, it will show up here for you to approve.</p>') + '</section>' +
        '<section class="adcard panel gb"><header class="adcard__head"><h2>Recent orders</h2><a class="link" href="#admin-orders">All orders</a></header>' +
        (st.orders.length ? '<ul class="adlist">' + st.orders.slice(-4).reverse().map((o) => '<li class="adlist__row"><div><strong><button class="linkbtn" data-act="adOrder" data-id="' + esc(o.id) + '">' + esc(o.number) + '</button></strong> ' + U.statusChip(o.status) + '<small>' + esc(o.customer.name) + ' • ' + esc(U.ago(o.createdAt)) + '</small></div><b>' + money(o.total) + '</b></li>').join('') + '</ul>' : '<p class="adcard__empty">No orders yet. When a customer checks out, you will see the order here.</p>') + '</section>' +
        '<section class="adcard panel gb"><header class="adcard__head"><h2>Messages</h2><a class="link" href="#admin-messages">Inbox</a></header>' +
        (msgs.length ? '<ul class="adlist">' + msgs.map((m) => '<li class="adlist__row"><div><strong>' + esc(m.subject) + '</strong><small>' + esc(m.name) + ' • ' + esc(U.ago(m.createdAt)) + '</small></div><a class="chip-btn" href="#admin-messages">Read</a></li>').join('') + '</ul>' : '<p class="adcard__empty">No unread messages.</p>') + '</section>' +
        '<section class="adcard panel gb"><header class="adcard__head"><h2>Change your website</h2></header><div class="quick">' +
        [['home', 'Home page', 'house'], ['about', 'About page', 'info'], ['faq', 'FAQ', 'circle-help'], ['articles', 'Guides', 'book-open'], ['offers', 'Offers', 'percent'], ['settings', 'Settings', 'settings']].map((x) => '<a class="quick__item" href="#admin-' + x[0] + '">' + ico(x[2], 22) + '<span>' + x[1] + '</span></a>').join('') + '</div></section></div>';
    }
  });
  A.adApprove = async (el) => { try { await call('setStatus', { collection: el.dataset.col, id: el.dataset.id, status: 'active' }); U.toast('Approved. It is live now.'); refresh(); } catch (e) { fail(e); } };
  A.adDecline = async (el) => { try { await call('setStatus', { collection: el.dataset.col, id: el.dataset.id, status: 'draft' }); U.toast('Moved to drafts. The member can still see it.'); refresh(); } catch (e) { fail(e); } };
  A.adDelete = async (el) => {
    const label = el.dataset.label || 'this item';
    if (!(await U.confirmBox({ title: 'Delete ' + label + '?', text: 'This cannot be undone.' }))) return;
    try { await call('remove', { collection: el.dataset.col, id: el.dataset.id }); U.toast('Deleted'); refresh(); } catch (e) { fail(e); }
  };

  /* ---------- shared list pieces ---------- */
  const filterChips = (group, items, cur) => '<div class="filters" role="group" aria-label="Filter">' + items.map((f) => '<button class="tab' + (f[0] === cur ? ' is-on' : '') + '" data-act="adFilter" data-group="' + group + '" data-f="' + f[0] + '">' + esc(f[1]) + (f[2] != null ? ' <span class="tab__n">' + f[2] + '</span>' : '') + '</button>').join('') + '</div>';
  A.adFilter = (el) => { UIS.ad[el.dataset.group].f = el.dataset.f; refresh(); };
  const searchBox = (group, label) => '<div class="searchbox">' + ico('search', 18) + '<input class="input" type="search" id="ui-ad-q" placeholder="' + esc(label) + '" aria-label="' + esc(label) + '" value="' + esc(UIS.ad[group].q || '') + '" autocomplete="off"></div>';
  function bindSearch(root, group) {
    const input = $('#ui-ad-q', root);
    if (!input) return;
    const apply = () => {
      const q = input.value.trim().toLowerCase();
      UIS.ad[group].q = input.value;
      let shown = 0;
      $$('[data-q]', root).forEach((r) => { const ok = !q || r.dataset.q.indexOf(q) >= 0; r.hidden = !ok; if (ok) shown++; });
      const none = $('#ui-ad-none', root);
      if (none) none.hidden = shown > 0;
    };
    input.addEventListener('input', apply);
    apply();
  }
  const statusSelect = (value, attrs) => '<select class="input input--select input--sm" ' + (attrs || '') + ' aria-label="Status">' + [['active', 'Live'], ['draft', 'Draft'], ['pending', 'Pending review']].map((o) => '<option value="' + o[0] + '"' + (o[0] === value ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
  const none = (msg) => '<p class="atable__none" id="ui-ad-none" hidden>' + msg + '</p>';

  /* =========================================================== LISTINGS */
  Admin.register({
    id: 'listings', label: 'Listings', icon: 'store',
    render(rest) {
      const st = S();
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        const id = rest.slice(5);
        if (rest !== 'new' && !st.products.some((p) => p.id === id)) return head('Listing not found', '', back('#admin-listings', 'All listings')) + '<p class="notice notice--warn">That listing could not be found. It may have been deleted.</p>';
        return head(rest === 'new' ? 'New listing' : 'Edit listing', 'Fill in the sections below. The preview on the right shows what shoppers will see.', back('#admin-listings', 'All listings')) + '<div id="ui-admin-form"></div>';
      }
      const f = UIS.ad.listings.f;
      const all = st.products;
      const n = { active: 0, draft: 0, pending: 0, sold: 0 };
      all.forEach((p) => { n[p.status] = (n[p.status] || 0) + 1; if (p.qty < 1) n.sold++; });
      const list = all.filter((p) => f === 'all' || (f === 'sold' ? p.qty < 1 : p.status === f)).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return head('Listings', 'Everything you sell. Change a price or quantity right in the table.', '<a class="btn btn--teal" href="#admin-listings-new">' + ico('plus', 18) + ' New listing</a>') +
        '<div class="toolbar toolbar--admin">' + filterChips('listings', [['all', 'All', all.length], ['active', 'Live', n.active], ['draft', 'Drafts', n.draft], ['pending', 'To review', n.pending], ['sold', 'Sold out', n.sold]], f) + searchBox('listings', 'Search listings') + '</div>' +
        (all.length ? '<div class="tablewrap panel gb"><table class="atable"><thead><tr><th class="atable__img"><span class="sr-only">Photo</span></th><th>Item</th><th>Price</th><th>Quantity</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          list.map((p) => '<tr data-id="' + esc(p.id) + '" data-q="' + esc((p.title + ' ' + p.category + ' ' + p.brand + ' ' + p.sku).toLowerCase()) + '"><td class="atable__img">' + U.img(p.images[0], p.title) + '</td>' +
            '<td data-label="Item"><strong><a class="link" href="#product-' + esc(p.id) + '">' + esc(p.title) + '</a></strong><small>' + esc([p.variant, p.category, p.condition].filter(Boolean).join(' • ')) + (p.sellerId ? ' • by ' + esc(p.sellerName) : '') + (p.sold ? ' • ' + p.sold + ' sold' : '') + '</small></td>' +
            '<td data-label="Price"><div class="money money--sm"><span class="money__sym">' + esc(st.settings.currency) + '</span><input class="input input--sm" type="number" min="0.01" step="0.01" value="' + esc(p.price) + '" data-inline="price" aria-label="Price for ' + esc(p.title) + '"></div></td>' +
            '<td data-label="Quantity"><input class="input input--sm input--qty" type="number" min="0" step="1" value="' + esc(p.qty) + '" data-inline="qty" aria-label="Quantity for ' + esc(p.title) + '">' + (p.qty < 1 ? ' ' + U.tag('Sold out', 'orange') : p.qty <= p.lowStock ? ' ' + U.tag('Low', 'orange') : '') + '</td>' +
            '<td data-label="Status">' + (p.status === 'pending' ? '<div class="rowacts"><button class="btn btn--teal btn--sm" data-act="adApprove" data-col="products" data-id="' + esc(p.id) + '">Approve</button><button class="chip-btn chip-btn--orange" data-act="adDecline" data-col="products" data-id="' + esc(p.id) + '">Decline</button></div>' : statusSelect(p.status, 'data-inline="status"')) + '</td>' +
            '<td class="atable__acts"><div class="rowacts"><a class="chip-btn" href="#admin-listings-edit-' + esc(p.id) + '">Edit</a><button class="chip-btn" data-act="adDupListing" data-id="' + esc(p.id) + '">Duplicate</button><button class="chip-btn chip-btn--orange" data-act="adDelete" data-col="products" data-id="' + esc(p.id) + '" data-label="' + esc(p.title) + '">Delete</button></div></td></tr>').join('') +
          '</tbody></table>' + none('No listings match your search.') + (list.length ? '' : '<p class="atable__none">Nothing here yet.</p>') + '</div>'
          : U.empty('You have not listed anything yet. Add your first product and it will appear in the Marketplace.', '<a class="btn btn--teal btn--sm" href="#admin-listings-new">' + ico('plus', 16) + ' Create your first listing</a>', 'store'));
    },
    mount(root, rest) {
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        const host = $('#ui-admin-form', root);
        if (!host) return;
        let p = null;
        if (rest !== 'new') p = S().products.find((x) => x.id === rest.slice(5));
        else if (AZ.listingDraft) { p = AZ.listingDraft; AZ.listingDraft = null; }
        AZ.forms.listing(host, { product: p, mode: 'admin', onSaved: () => U.go('#admin-listings'), onCancel: () => U.go('#admin-listings') });
        return;
      }
      bindSearch(root, 'listings');
      root.addEventListener('change', async (e) => {
        const inp = e.target.closest('[data-inline]');
        if (!inp) return;
        const id = inp.closest('tr').dataset.id;
        const p = Q.product(id);
        try {
          if (inp.dataset.inline === 'status') { await call('setStatus', { collection: 'products', id, status: inp.value }); U.toast('Status updated'); refresh(); return; }
          const doc = clone(p);
          doc[inp.dataset.inline] = inp.value;
          await call('save', { collection: 'products', doc });
          U.toast(inp.dataset.inline === 'price' ? 'Price saved' : 'Quantity saved');
          if (inp.dataset.inline === 'qty') refresh();
        } catch (err) { fail(err); refresh(); }
      });
    }
  });
  A.adDupListing = (el) => {
    const p = Q.product(el.dataset.id);
    if (!p) return;
    const d = clone(p);
    d.id = undefined; d.title = (p.title + ' (copy)').slice(0, 80); d.status = 'draft'; d.sold = 0; d.sku = '';
    AZ.listingDraft = d;
    U.go('#admin-listings-new');
    U.toast('Copied. Change what you need, then list it.');
  };

  /* =========================================================== EVENTS AND WORKSHOPS */
  const attendees = (kind, id) => (S().registrations || []).filter((r) => !r.cancelled && r.kind === kind && r.ref === id);
  const evPrice = (e) => (e.ticketPrice > 0 ? (e.memberFree ? 'Free for members, ' + moneyShort(e.ticketPrice) + ' otherwise' : moneyShort(e.ticketPrice)) : 'Free');
  function dateRows(kind) {
    const st = S();
    const col = kind === 'event' ? 'events' : 'workshops';
    const f = UIS.ad[col].f;
    const all = st[col];
    const n = { upcoming: 0, past: 0, draft: 0, pending: 0 };
    all.forEach((x) => { if (x.status === 'draft') n.draft++; else if (x.status === 'pending') n.pending++; else if (x.date >= st.today) n.upcoming++; else n.past++; });
    const pass = (x) => f === 'all' || (f === 'upcoming' && x.status === 'active' && x.date >= st.today) || (f === 'past' && x.status === 'active' && x.date < st.today) || f === x.status;
    const list = all.filter(pass).slice().sort((a, b) => (f === 'past' ? (b.date + b.start).localeCompare(a.date + a.start) : (a.date + a.start).localeCompare(b.date + b.start)));
    const chips = filterChips(col, [['all', 'All', all.length], ['upcoming', 'Upcoming', n.upcoming], ['past', 'Past', n.past], ['draft', 'Drafts', n.draft], ['pending', 'To review', n.pending]], f);
    if (!all.length) return U.empty('No ' + col + ' yet. ' + (kind === 'event' ? 'Create your first event and it will show up in Events and on the calendar.' : 'Add your first workshop and it will show up under Workshops.'), '<a class="btn btn--teal btn--sm" href="#admin-' + col + '-new">' + ico('plus', 16) + ' Create your first ' + kind + '</a>', 'calendar-days');
    return '<div class="toolbar toolbar--admin">' + chips + searchBox(col, 'Search ' + col) + '</div><div class="tablewrap panel gb"><table class="atable"><thead><tr><th class="atable__img"><span class="sr-only">Photo</span></th><th>' + (kind === 'event' ? 'Event' : 'Workshop') + '</th><th>Date</th><th>Price</th><th>Booked</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      list.map((x) => {
        const b = attendees(kind, x.id).reduce((s, r) => s + r.qty, 0);
        const price = kind === 'event' ? evPrice(x) : (x.price > 0 ? moneyShort(x.price) : 'Free');
        return '<tr data-id="' + esc(x.id) + '" data-q="' + esc((x.title + ' ' + (x.location || x.host || '')).toLowerCase()) + '"><td class="atable__img">' + U.img(x.image, x.title) + '</td>' +
          '<td data-label="Title"><strong><a class="link" href="#' + kind + '-' + esc(x.id) + '">' + esc(x.title) + '</a></strong><small>' + esc(kind === 'event' ? (x.location || 'No location yet') + (x.hostId ? ' • by ' + memberName(x.hostId) : '') : 'with ' + x.host) + '</small></td>' +
          '<td data-label="Date">' + esc(U.dateShort(x.date)) + '<small>' + esc(U.timeRange(x.start, x.end)) + '</small>' + (x.date < st.today ? '<small>' + U.tag('Past', 'orange') + '</small>' : '') + '</td>' +
          '<td data-label="Price">' + esc(price) + '</td>' +
          '<td data-label="Booked"><button class="linkbtn" data-act="adAttendees" data-kind="' + kind + '" data-id="' + esc(x.id) + '">' + b + (x.capacity ? ' of ' + x.capacity : '') + '</button></td>' +
          '<td data-label="Status">' + (x.status === 'pending' ? '<div class="rowacts"><button class="btn btn--teal btn--sm" data-act="adApprove" data-col="' + col + '" data-id="' + esc(x.id) + '">Approve</button><button class="chip-btn chip-btn--orange" data-act="adDecline" data-col="' + col + '" data-id="' + esc(x.id) + '">Decline</button></div>' : statusSelect(x.status, 'data-inline="status"')) + '</td>' +
          '<td class="atable__acts"><div class="rowacts"><a class="chip-btn" href="#admin-' + col + '-edit-' + esc(x.id) + '">Edit</a><button class="chip-btn" data-act="adDupDate" data-kind="' + kind + '" data-id="' + esc(x.id) + '">Duplicate</button><button class="chip-btn chip-btn--orange" data-act="adDelete" data-col="' + col + '" data-id="' + esc(x.id) + '" data-label="' + esc(x.title) + '">Delete</button></div></td></tr>';
      }).join('') + '</tbody></table>' + none('Nothing matches your search.') + (list.length ? '' : '<p class="atable__none">Nothing here yet.</p>') + '</div>';
  }
  function dateSection(kind) {
    const col = kind === 'event' ? 'events' : 'workshops';
    const Label = kind === 'event' ? 'Event' : 'Workshop';
    return {
      id: col, label: kind === 'event' ? 'Events' : 'Workshops', icon: kind === 'event' ? 'ticket' : 'users',
      render(rest) {
        const st = S();
        if (rest === 'new' || rest.indexOf('edit-') === 0) {
          if (rest !== 'new' && !st[col].some((x) => x.id === rest.slice(5))) return head(Label + ' not found', '', back('#admin-' + col, 'All ' + col)) + '<p class="notice notice--warn">That ' + kind + ' could not be found. It may have been deleted.</p>';
          return head(rest === 'new' ? 'New ' + kind : 'Edit ' + kind, kind === 'event' ? 'Events appear in Events, Upcoming Events and the Community Calendar.' : 'Workshops appear on the Workshops page and the Community Calendar.', back('#admin-' + col, 'All ' + col)) + '<div id="ui-admin-form"></div>';
        }
        return head(kind === 'event' ? 'Events' : 'Workshops', kind === 'event' ? 'Community events, retreats and classes. Members can also host events, which wait here for your approval.' : 'Paid or free sessions led by your instructors.', '<a class="btn btn--teal" href="#admin-' + col + '-new">' + ico('plus', 18) + ' New ' + kind + '</a>') + dateRows(kind);
      },
      mount(root, rest) {
        if (rest === 'new' || rest.indexOf('edit-') === 0) {
          const host = $('#ui-admin-form', root);
          if (!host) return;
          let doc = null;
          if (rest !== 'new') doc = S()[col].find((x) => x.id === rest.slice(5));
          else if (AZ.adminDraft && AZ.adminDraft.col === col) doc = AZ.adminDraft.doc;
          AZ.adminDraft = null;
          const o = { mode: 'admin', onSaved: () => U.go('#admin-' + col), onCancel: () => U.go('#admin-' + col) };
          o[kind] = doc;
          (kind === 'event' ? AZ.forms.eventForm : AZ.forms.workshopForm)(host, o);
          return;
        }
        bindSearch(root, col);
        root.addEventListener('change', async (e) => {
          const sel = e.target.closest('[data-inline="status"]');
          if (!sel) return;
          try { await call('setStatus', { collection: col, id: sel.closest('tr').dataset.id, status: sel.value }); U.toast('Status updated'); refresh(); } catch (err) { fail(err); refresh(); }
        });
      }
    };
  }
  Admin.register(dateSection('event'));
  Admin.register(dateSection('workshop'));
  A.adDupDate = (el) => {
    const col = el.dataset.kind === 'event' ? 'events' : 'workshops';
    const x = S()[col].find((y) => y.id === el.dataset.id);
    if (!x) return;
    const d = clone(x);
    d.id = undefined; d.title = (x.title + ' (copy)').slice(0, 100); d.status = 'draft';
    const when = U.parseYmd(x.date); when.setDate(when.getDate() + 7);
    d.date = U.ymd(when);
    AZ.adminDraft = { col, doc: d };
    U.go('#admin-' + col + '-new');
    U.toast('Copied to next week. Change what you need, then publish it.');
  };
  A.adAttendees = (el) => {
    const kind = el.dataset.kind, id = el.dataset.id;
    const it = kind === 'event' ? Q.event(id) : Q.workshop(id);
    if (!it) return;
    const list = attendees(kind, id);
    const total = list.reduce((n, r) => n + r.qty, 0);
    U.openModal({
      title: it.title, wide: true,
      body: '<p class="muted">' + esc(U.dateLong(it.date)) + ' | ' + esc(U.timeRange(it.start, it.end)) + '</p><p><strong>' + U.plural(total, 'place') + ' booked</strong>' + (it.capacity ? ' of ' + it.capacity : '') + '</p>' +
        (list.length ? '<div class="tablewrap"><table class="atable atable--plain"><thead><tr><th>Name</th><th>Email</th><th>Places</th><th>Booked</th></tr></thead><tbody>' + list.map((r) => '<tr><td data-label="Name">' + esc(r.name) + '</td><td data-label="Email"><a class="link" href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></td><td data-label="Places">' + r.qty + ' ' + (r.via === 'rsvp' ? U.tag('RSVP', 'teal') : U.tag('Ticket', 'orange')) + '</td><td data-label="Booked">' + esc(U.dateTime(r.createdAt)) + '</td></tr>').join('') + '</tbody></table></div>' +
          '<div class="modal__actions"><button class="btn btn--sm btn--teal" data-act="adCopyEmails" data-emails="' + esc(list.map((r) => r.email).join(', ')) + '">' + ico('copy', 16) + ' Copy all emails</button></div>' : '<p>Nobody has booked yet.</p>')
    });
  };
  A.adCopyEmails = async (el) => { U.toast((await U.copyText(el.dataset.emails)) ? 'Emails copied' : 'Could not copy. Select the emails and copy them by hand.'); };

  /* =========================================================== OFFERS */
  const offerState = (o, today) => {
    if (!o.active) return ['Switched off', 'draft'];
    if (o.startsAt && o.startsAt > today) return ['Starts ' + U.dateCart(o.startsAt), 'pending'];
    if (o.endsAt && o.endsAt < today) return ['Ended', 'draft'];
    if (o.limit && o.used >= o.limit) return ['Used up', 'draft'];
    return ['Live now', 'active'];
  };
  Admin.register({
    id: 'offers', label: 'Offers', icon: 'percent',
    render(rest) {
      const st = S();
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        if (rest !== 'new' && !st.offers.some((x) => x.id === rest.slice(5))) return head('Offer not found', '', back('#admin-offers', 'All offers')) + '<p class="notice notice--warn">That offer could not be found.</p>';
        return head(rest === 'new' ? 'New offer' : 'Edit offer', 'Discount codes and automatic deals for the cart.', back('#admin-offers', 'All offers')) + '<div id="ui-admin-form"></div>';
      }
      const f = UIS.ad.offers.f;
      const live = st.offers.filter((o) => offerState(o, st.today)[1] === 'active').length;
      const list = st.offers.filter((o) => f === 'all' || (f === 'live' ? offerState(o, st.today)[1] === 'active' : offerState(o, st.today)[1] !== 'active')).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return head('Offers and discounts', 'Give customers a percentage or fixed amount off, or free shipping. Offers can need a code or apply automatically.', '<a class="btn btn--teal" href="#admin-offers-new">' + ico('plus', 18) + ' New offer</a>') +
        (st.offers.length ? '<div class="toolbar toolbar--admin">' + filterChips('offers', [['all', 'All', st.offers.length], ['live', 'Live now', live], ['off', 'Not live', st.offers.length - live]], f) + '</div><div class="tablewrap panel gb"><table class="atable"><thead><tr><th>Offer</th><th>Code</th><th>Discount</th><th>Dates</th><th>Used</th><th>On</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          list.map((o) => {
            const s = offerState(o, st.today); return '<tr data-id="' + esc(o.id) + '"><td data-label="Offer"><strong>' + esc(o.name) + '</strong><small>' + esc(o.description) + '</small><small>' + chip(s[1], s[0]) + (o.public ? '' : ' ' + U.tag('Hidden', 'orange')) + '</small></td>' +
              '<td data-label="Code">' + (o.code ? '<code>' + esc(o.code) + '</code>' : '<span class="muted">Automatic</span>') + '</td>' +
              '<td data-label="Discount">' + esc(Q.offerLabel(o)) + (o.minSpend > 0 ? '<small>Spend ' + esc(moneyShort(o.minSpend)) + '+</small>' : '') + '</td>' +
              '<td data-label="Dates">' + (o.startsAt ? esc(U.dateCart(o.startsAt)) : 'Now') + ' to ' + (o.endsAt ? esc(U.dateCart(o.endsAt)) : 'no end') + '</td>' +
              '<td data-label="Used">' + o.used + (o.limit ? ' of ' + o.limit : '') + '</td>' +
              '<td data-label="On"><label class="switch switch--solo"><input type="checkbox" data-inline="active"' + (o.active ? ' checked' : '') + ' aria-label="Switch ' + esc(o.name) + ' on or off"><span class="switch__ui" aria-hidden="true"></span></label></td>' +
              '<td class="atable__acts"><div class="rowacts"><a class="chip-btn" href="#admin-offers-edit-' + esc(o.id) + '">Edit</a><button class="chip-btn" data-act="adDupOffer" data-id="' + esc(o.id) + '">Duplicate</button><button class="chip-btn chip-btn--orange" data-act="adDelete" data-col="offers" data-id="' + esc(o.id) + '" data-label="' + esc(o.name) + '">Delete</button></div></td></tr>';
          }).join('') +
          '</tbody></table>' + (list.length ? '' : '<p class="atable__none">Nothing here.</p>') + '</div>'
          : U.empty('No offers yet. Create a discount code or a free-shipping deal to bring customers back.', '<a class="btn btn--teal btn--sm" href="#admin-offers-new">' + ico('plus', 16) + ' Create your first offer</a>', 'percent'));
    },
    mount(root, rest) {
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        const host = $('#ui-admin-form', root);
        if (!host) return;
        let o = null;
        if (rest !== 'new') o = S().offers.find((x) => x.id === rest.slice(5));
        else if (AZ.adminDraft && AZ.adminDraft.col === 'offers') o = AZ.adminDraft.doc;
        AZ.adminDraft = null;
        AZ.forms.offerForm(host, { offer: o, mode: 'admin', onSaved: () => U.go('#admin-offers'), onCancel: () => U.go('#admin-offers') });
        return;
      }
      root.addEventListener('change', async (e) => {
        const sw = e.target.closest('[data-inline="active"]');
        if (!sw) return;
        const o = S().offers.find((x) => x.id === sw.closest('tr').dataset.id);
        try { await call('save', { collection: 'offers', doc: Object.assign(clone(o), { active: sw.checked }) }); U.toast(sw.checked ? 'Offer switched on' : 'Offer switched off'); refresh(); } catch (err) { fail(err); refresh(); }
      });
    }
  });
  A.adDupOffer = (el) => {
    const o = S().offers.find((x) => x.id === el.dataset.id);
    if (!o) return;
    const d = clone(o);
    d.id = undefined; d.name = (o.name + ' (copy)').slice(0, 60); d.code = ''; d.active = false; d.used = 0;
    AZ.adminDraft = { col: 'offers', doc: d };
    U.go('#admin-offers-new');
    U.toast('Copied. Give it a new code, then switch it on.');
  };

  /* =========================================================== ORDERS */
  const payLabel = (o) => (o.payment === 'none' ? 'Nothing to pay' : (S().settings.payments[o.payment] ? S().settings.payments[o.payment].label : o.payment));
  const NEXT = {
    pending: [['paid', 'Mark as paid', 'teal'], ['cancelled', 'Cancel order', 'orange']],
    paid: [['fulfilled', 'Mark as sent or ready', 'teal'], ['refunded', 'Refund', 'orange'], ['cancelled', 'Cancel order', 'orange']],
    fulfilled: [['completed', 'Mark as completed', 'teal'], ['refunded', 'Refund', 'orange']],
    completed: [['refunded', 'Refund', 'orange']],
    cancelled: [], refunded: []
  };
  Admin.register({
    id: 'orders', label: 'Orders', icon: 'receipt',
    render() {
      const st = S();
      const f = UIS.ad.orders.f;
      const n = {};
      st.orders.forEach((o) => { n[o.status] = (n[o.status] || 0) + 1; });
      const groups = { all: () => true, pending: (o) => o.status === 'pending', paid: (o) => o.status === 'paid', fulfilled: (o) => o.status === 'fulfilled' || o.status === 'completed', closed: (o) => o.status === 'cancelled' || o.status === 'refunded' };
      const list = st.orders.filter(groups[f] || groups.all).slice().reverse();
      return head('Orders', 'Products, tickets and workshop places that customers have bought.') +
        (st.orders.length ? '<div class="toolbar toolbar--admin">' + filterChips('orders', [['all', 'All', st.orders.length], ['pending', 'Waiting for payment', n.pending || 0], ['paid', 'Paid', n.paid || 0], ['fulfilled', 'Sent or done', (n.fulfilled || 0) + (n.completed || 0)], ['closed', 'Cancelled', (n.cancelled || 0) + (n.refunded || 0)]], f) + searchBox('orders', 'Search orders') + '</div>' +
          '<div class="tablewrap panel gb"><table class="atable"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>' +
          list.map((o) => '<tr data-id="' + esc(o.id) + '" data-q="' + esc((o.number + ' ' + o.customer.name + ' ' + o.customer.email).toLowerCase()) + '"><td data-label="Order"><strong><button class="linkbtn" data-act="adOrder" data-id="' + esc(o.id) + '">' + esc(o.number) + '</button></strong><small>' + esc(U.dateTime(o.createdAt)) + '</small></td>' +
            '<td data-label="Customer">' + esc(o.customer.name) + '<small>' + esc(o.customer.email) + '</small></td><td data-label="Items">' + o.lines.reduce((s, l) => s + l.qty, 0) + '</td><td data-label="Total"><strong>' + money(o.total) + '</strong></td><td data-label="Payment">' + esc(payLabel(o)) + '</td>' +
            '<td data-label="Status">' + U.statusChip(o.status) + '</td></tr>').join('') + '</tbody></table>' + none('No orders match your search.') + (list.length ? '' : '<p class="atable__none">Nothing here.</p>') + '</div>'
          : U.empty('No orders yet. When a customer checks out, the order appears here and you can follow it from payment to delivery.', '<a class="btn btn--teal btn--sm" href="#marketplace">Open your shop</a>', 'receipt'));
    },
    mount(root) { bindSearch(root, 'orders'); }
  });
  function orderBody(o) {
    const a = o.address || {};
    const addr = [a.line1, a.line2, a.city, a.region, a.postcode, a.country].filter(Boolean);
    const next = NEXT[o.status] || [];
    return '<div class="odetail"><p>' + U.statusChip(o.status) + ' <span class="muted">Placed ' + esc(U.dateTime(o.createdAt)) + (o.memberId ? ' by a member' : ' as a guest') + '</span></p>' +
      '<div class="odetail__cols"><div><h3>Customer</h3><p>' + esc(o.customer.name) + '<br><a class="link" href="mailto:' + esc(o.customer.email) + '">' + esc(o.customer.email) + '</a>' + (o.customer.phone ? '<br>' + esc(o.customer.phone) : '') + '</p></div>' +
      '<div><h3>Delivery</h3><p>' + (addr.length ? esc(addr.join(', ')) : 'No delivery needed') + '</p></div><div><h3>Payment</h3><p>' + esc(payLabel(o)) + '</p></div></div>' +
      (o.note ? '<h3>Note from the customer</h3><p>' + esc(o.note).replace(/\n/g, '<br>') + '</p>' : '') +
      '<ul class="mini-lines mini-lines--big">' + o.lines.map((l) => '<li>' + U.img(l.img, l.title) + '<span>' + esc(l.title) + '<small>' + esc(l.sub) + (l.date ? ' • ' + esc(U.dateCart(l.date)) : '') + ' × ' + l.qty + '</small></span><b>' + (l.unit * l.qty === 0 ? 'Free' : money(l.unit * l.qty)) + '</b></li>').join('') + '</ul>' +
      '<dl class="sum"><div><dt>Subtotal</dt><dd>' + money(o.subtotal) + '</dd></div>' + (o.discount ? '<div class="sum__off"><dt>Discount' + (o.offers.length ? ' (' + esc(o.offers.join(', ')) + ')' : '') + '</dt><dd>−' + money(o.discount) + '</dd></div>' : '') + '<div><dt>Shipping</dt><dd>' + (o.shipping ? money(o.shipping) : 'Free') + '</dd></div><div><dt>Tax</dt><dd>' + money(o.tax) + '</dd></div><div class="sum__total"><dt>Total</dt><dd>' + money(o.total) + '</dd></div></dl>' +
      '<h3>History</h3><ul class="history">' + o.history.map((h) => '<li>' + U.statusChip(h.status) + ' <span class="muted">' + esc(U.dateTime(h.at)) + '</span></li>').join('') + '</ul>' +
      (next.length ? '<div class="modal__actions">' + next.map((n) => '<button class="btn btn--sm btn--' + n[2] + '" data-act="adOrderStatus" data-id="' + esc(o.id) + '" data-status="' + n[0] + '">' + n[1] + '</button>').join('') + '</div>' : '<p class="muted">This order is closed.</p>') + '</div>';
  }
  A.adOrder = async (el) => {
    const o = S().orders.find((x) => x.id === el.dataset.id);
    if (o) U.openModal({ title: 'Order ' + o.number, wide: true, body: orderBody(o) });
  };
  A.adOrderStatus = async (el) => {
    const o = S().orders.find((x) => x.id === el.dataset.id);
    const status = el.dataset.status;
    if (!o) return;
    if (status === 'cancelled' || status === 'refunded') {
      const ok = await U.confirmBox({ title: (status === 'refunded' ? 'Refund ' : 'Cancel ') + o.number + '?', text: 'Stock goes back on the shelf and event places are freed. This cannot be undone. ' + (status === 'refunded' ? 'Remember to send the money back to the customer yourself.' : ''), ok: status === 'refunded' ? 'Refund order' : 'Cancel order' });
      if (!ok) return;
    }
    try { await call('orderStatus', { id: o.id, status }); U.closeModal(); U.toast('Order ' + o.number + ' is now ' + status); refresh(); } catch (e) { fail(e); }
  };

  /* =========================================================== MEMBERS */
  Admin.register({
    id: 'members', label: 'Members', icon: 'users',
    render() {
      const st = S();
      const list = st.members.filter((m) => m.role === 'member').slice().reverse();
      const link = location.href.split('#')[0] + '#signup';
      return head('Members', 'People who have created an account on your site. Your admin account is not counted.', '<button class="btn btn--teal btn--sm" data-act="adCopyLink" data-link="' + esc(link) + '">' + ico('link', 16) + ' Copy sign-up link</button>') +
        '<div class="stats stats--two">' + stat('users', 'Total Members', st.memberCount, st.memberCount ? 'Signed up to your site' : 'Share the sign-up link to get your first member') +
        stat('circle-check', 'Active accounts', list.filter((m) => m.status === 'active').length, list.filter((m) => m.status !== 'active').length + ' suspended') + '</div>' +
        (list.length ? '<div class="toolbar toolbar--admin">' + searchBox('members', 'Search members') + '</div><div class="tablewrap panel gb"><table class="atable"><thead><tr><th>Member</th><th>Joined</th><th>Orders</th><th>Bookings</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          list.map((m) => {
            const orders = st.orders.filter((o) => o.memberId === m.id).length;
            const books = st.registrations.filter((r) => r.memberId === m.id && !r.cancelled).length;
            return '<tr data-id="' + esc(m.id) + '" data-q="' + esc((m.name + ' ' + m.email).toLowerCase()) + '"><td data-label="Member"><strong>' + esc(m.name) + '</strong><small>' + esc(m.email) + '</small></td><td data-label="Joined">' + esc(U.dateCart(U.ymd(new Date(m.joinedAt)))) + '</td><td data-label="Orders">' + orders + '</td><td data-label="Bookings">' + books + '</td>' +
              '<td data-label="Status">' + U.statusChip(m.status === 'active' ? 'active' : 'suspended') + '</td><td class="atable__acts"><div class="rowacts"><button class="chip-btn" data-act="adMemberToggle" data-id="' + esc(m.id) + '">' + (m.status === 'active' ? 'Suspend' : 'Reactivate') + '</button><button class="chip-btn" data-act="adMemberReset" data-id="' + esc(m.id) + '">Set password</button><button class="chip-btn chip-btn--orange" data-act="adMemberRemove" data-id="' + esc(m.id) + '">Remove</button></div></td></tr>';
          }).join('') + '</tbody></table>' + none('No members match your search.') + '</div>'
          : U.empty('You have no members yet. Your business is brand new, so this is where your first sign-up will appear.', '<button class="btn btn--teal btn--sm" data-act="adCopyLink" data-link="' + esc(link) + '">' + ico('link', 16) + ' Copy sign-up link</button>', 'users'));
    },
    mount(root) { bindSearch(root, 'members'); }
  });
  A.adCopyLink = async (el) => { U.toast((await U.copyText(el.dataset.link)) ? 'Sign-up link copied' : 'Could not copy the link.'); };
  A.adMemberToggle = async (el) => {
    const m = S().members.find((x) => x.id === el.dataset.id);
    if (!m) return;
    const next = m.status === 'active' ? 'suspended' : 'active';
    if (next === 'suspended' && !(await U.confirmBox({ title: 'Suspend ' + m.name + '?', text: 'They will not be able to sign in until you reactivate them.', ok: 'Suspend' }))) return;
    try { await call('memberSave', { id: m.id, status: next }); U.toast(next === 'active' ? 'Account reactivated' : 'Account suspended'); refresh(); } catch (e) { fail(e); }
  };
  A.adMemberRemove = async (el) => {
    const m = S().members.find((x) => x.id === el.dataset.id);
    if (!m || !(await U.confirmBox({ title: 'Remove ' + m.name + '?', text: 'Their account, posts and reviews are deleted. Their past orders stay in your order list.', ok: 'Remove member' }))) return;
    try { await call('memberRemove', { id: m.id }); U.toast('Member removed'); refresh(); } catch (e) { fail(e); }
  };
  A.adMemberReset = (el) => {
    const m = S().members.find((x) => x.id === el.dataset.id);
    if (!m) return;
    const box = U.openModal({ title: 'Set a new password', body: '<p>Choose a new password for ' + esc(m.name) + ' and tell them what it is. They can change it after signing in.</p><form id="ui-reset" novalidate>' + U.field({ name: 'password', label: 'New password', type: 'password', required: true, attrs: 'autocomplete="new-password" data-autofocus', hint: 'At least 8 characters.' }) + '<div class="modal__actions"><button type="button" class="btn btn--sm btn--ghost" data-act="closeModal">Cancel</button><button class="btn btn--sm btn--teal" type="submit">Save password</button></div></form>' });
    const f = $('#ui-reset', box);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = U.readForm(f);
      if (!U.setErr(f, 'password', d.password.length >= 8 ? '' : 'Use at least 8 characters.')) return;
      try { await call('memberSave', { id: m.id, password: d.password }); U.closeModal(); U.toast('Password updated'); } catch (err) { fail(err); }
    });
  };

  /* =========================================================== MESSAGES */
  Admin.register({
    id: 'messages', label: 'Messages', icon: 'inbox',
    render() {
      const st = S();
      const list = st.messages.slice().reverse();
      return head('Messages', 'Messages sent from your Contact page.') +
        (list.length ? '<div class="msglist">' + list.map((m) => '<details class="msg panel' + (m.read ? '' : ' is-unread') + '" data-id="' + esc(m.id) + '"><summary><span class="msg__dot" aria-hidden="true"></span><span class="msg__who"><strong>' + esc(m.name) + '</strong><small>' + esc(m.email) + '</small></span><span class="msg__subj">' + esc(m.subject) + '</span><span class="msg__when">' + esc(U.ago(m.createdAt)) + '</span>' + ico('chevron-down', 18) + '</summary><div class="msg__body"><p>' + esc(m.text).replace(/\n/g, '<br>') + '</p><div class="rowacts"><a class="btn btn--teal btn--sm" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Re: ' + m.subject) + '">' + ico('mail', 16) + ' Reply by email</a><button class="chip-btn" data-act="adMsgRead" data-id="' + esc(m.id) + '" data-read="' + (m.read ? '0' : '1') + '">' + (m.read ? 'Mark as unread' : 'Mark as read') + '</button><button class="chip-btn chip-btn--orange" data-act="adMsgDelete" data-id="' + esc(m.id) + '">Delete</button></div></div></details>').join('') + '</div>'
          : U.empty('No messages yet. When someone writes to you through the Contact page, it will arrive here.', '<a class="btn btn--teal btn--sm" href="#contact">See your Contact page</a>', 'inbox'));
    },
    mount(root) {
      root.addEventListener('toggle', async (e) => {
        const d = e.target;
        if (!d.classList || !d.classList.contains('msg') || !d.open || !d.classList.contains('is-unread')) return;
        d.classList.remove('is-unread');
        try { await call('messageSave', { id: d.dataset.id, read: true }); updateBadges(); } catch (err) { d.classList.add('is-unread'); }
      }, true);
    }
  });
  A.adMsgRead = async (el) => { try { await call('messageSave', { id: el.dataset.id, read: el.dataset.read === '1' }); refresh(); } catch (e) { fail(e); } };
  A.adMsgDelete = async (el) => {
    if (!(await U.confirmBox({ title: 'Delete this message?', text: 'This cannot be undone.' }))) return;
    try { await call('messageRemove', { id: el.dataset.id }); U.toast('Message deleted'); refresh(); } catch (e) { fail(e); }
  };
})
(typeof window !== 'undefined' ? window : globalThis);
