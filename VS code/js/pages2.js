/* A to Z pages, part 2: resources, community, about, contact, FAQ, policies, cart, checkout, orders,
   account, selling and hosting, sign in and sign up. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, money, moneyShort, Q } = U;
  const Pages = (AZ.pages = AZ.pages || {});
  const A = (AZ.actions = AZ.actions || {});
  const UIS = AZ.uiState;
  const S = () => AZ.db.state;
  const sectionHead = (title, link) => '<header class="sechead"><h2>' + esc(title) + '</h2>' + (link || '') + '</header>';
  const par = (t) => String(t || '').split(/\n{2,}/).map((x) => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>').join('');
  const alive = (tok) => tok === AZ.routeToken;
  const gate = (msg, back) => '<div class="page"><div class="gate panel gb"><span class="ring">' + ico('lock', 30) + '</span><h1>' + esc(msg) + '</h1><p>It only takes a minute, and it is free.</p><div class="gate__btns"><a class="btn btn--teal" href="#signin" data-act="signinBack" data-back="' + esc(back) + '">Sign in</a><a class="btn btn--orange" href="#signup" data-act="signinBack" data-back="' + esc(back) + '">Create an account</a></div></div></div>';

  /* =========================================================== NOT FOUND */
  Pages.notfound = {
    nav: '',
    title: () => 'Page not found',
    render(msg) {
      return '<div class="page"><div class="gate panel gb"><span class="ring ring--orange">' + ico('search', 30) + '</span><h1>Page not found</h1><p>' + esc(typeof msg === 'string' ? msg : 'We could not find the page you were looking for.') + '</p><div class="gate__btns"><a class="btn btn--teal" href="#home">Back to home</a><a class="btn btn--orange" href="#marketplace">Browse Marketplace</a></div></div></div>';
    }
  };

  /* =========================================================== RESOURCES */
  Pages.resources = {
    nav: 'resources',
    title: () => 'Resources',
    render() {
      const arts = S().articles.filter((a) => a.status === 'active').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
      const cats = Array.from(new Set(arts.map((a) => a.category))).sort();
      const sel = UIS.resCat && cats.indexOf(UIS.resCat) >= 0 ? UIS.resCat : null;
      const list = sel ? arts.filter((a) => a.category === sel) : arts;
      return '<div class="page"><h1 class="page-title">Resource Library</h1><p class="lead">Guides and practices for your mind, body and spirit.</p>' +
        (cats.length > 1 ? '<div class="filters" role="group" aria-label="Filter by topic"><button class="tab' + (!sel ? ' is-on' : '') + '" data-act="resCat" data-cat="">All</button>' + cats.map((c) => '<button class="tab' + (sel === c ? ' is-on' : '') + '" data-act="resCat" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' : '') +
        (list.length ? '<div class="arts arts--page">' + list.map(U.articleCard).join('') + '</div>' : U.empty('No guides have been published yet. Please check back soon.', Q.isAdmin() ? '<a class="btn btn--teal btn--sm" href="#admin-articles">Write the first guide</a>' : '', 'book-open')) + '</div>';
    }
  };
  A.resCat = (el) => { UIS.resCat = el.dataset.cat || null; AZ.route(true); };
  Pages.article = {
    nav: 'resources',
    title: (id) => { const a = Q.article(id); return a ? a.title : 'Guide'; },
    render(id) {
      const a = Q.article(id);
      if (!a) return Pages.notfound.render('That guide could not be found.');
      const more = S().articles.filter((x) => x.status === 'active' && x.id !== a.id).sort((x, y) => (y.category === a.category) - (x.category === a.category)).slice(0, 3);
      return '<div class="page"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>' + ico('chevron-right', 14) + '<a href="#resources">Resources</a>' + ico('chevron-right', 14) + '<span>' + esc(a.category) + '</span></nav>' +
        (a.status !== 'active' ? '<p class="notice notice--warn">' + ico('eye', 18) + ' Preview: this guide is a draft and only you can see it.</p>' : '') +
        '<article class="panel gb article">' + (a.cover ? '<div class="article__cover">' + U.img(a.cover, '') + '</div>' : '') + '<div class="article__body"><p>' + U.tag(a.category, 'teal') + '</p><h1>' + esc(a.title) + '</h1><p class="article__meta">' + esc(a.author) + ' • ' + esc(U.dateCart(a.date)) + '</p><div class="prose">' + U.md(a.body) + '</div></div></article>' +
        (more.length ? '<section class="hsec">' + sectionHead('Keep reading') + '<div class="arts">' + more.map(U.articleCard).join('') + '</div></section>' : '') + '</div>';
    }
  };

  /* =========================================================== COMMUNITY */
  const postHtml = (p) => {
    const me = S().me;
    const gr = S().groups.find((x) => x.id === p.groupId);
    return '<li class="post panel" data-id="' + esc(p.id) + '">' + U.avatar('', p.name) + '<div class="post__main"><div class="post__top"><strong>' + esc(p.name) + '</strong>' + (gr ? U.tag(gr.name, 'teal') : '') + '<span class="muted">' + esc(U.ago(p.createdAt)) + '</span>' +
      (me && (me.id === p.memberId || me.role === 'admin') ? '<button class="chip-btn chip-btn--orange" data-act="postDelete" data-id="' + esc(p.id) + '" aria-label="Delete this post">Delete</button>' : '') + '</div><p>' + esc(p.text).replace(/\n/g, '<br>') + '</p></div></li>';
  };
  Pages.community = {
    nav: 'community',
    title: () => 'Community',
    render() {
      const st = S(), me = st.me;
      const sel = UIS.groupSel && st.groups.some((x) => x.id === UIS.groupSel) ? UIS.groupSel : null;
      const posts = st.posts.filter((p) => !sel || p.groupId === sel);
      const mine = new Set(me ? (me.groups || []) : []);
      return '<div class="page"><h1 class="page-title">Community</h1><div class="layout layout--comm"><aside class="side" aria-label="Groups"><section class="panel"><h2 class="panel__head">Groups</h2><ul class="grouplist">' +
        '<li><button class="side-link' + (!sel ? ' is-on' : '') + '" data-act="groupSel" data-id="">All conversations</button></li>' +
        st.groups.map((x) => '<li class="group' + (sel === x.id ? ' is-on' : '') + '"><button class="group__name" data-act="groupSel" data-id="' + esc(x.id) + '"><strong>' + esc(x.name) + '</strong><small>' + U.plural(x.members, 'member') + '</small></button>' +
          '<button class="chip-btn' + (mine.has(x.id) ? ' chip-btn--orange' : '') + '" data-act="' + (mine.has(x.id) ? 'groupLeave' : 'groupJoin') + '" data-id="' + esc(x.id) + '">' + (mine.has(x.id) ? 'Leave' : 'Join') + '</button></li>').join('') + '</ul></section>' +
        '<section class="panel stats-mini"><div><strong>' + st.memberCount + '</strong><span>' + (st.memberCount === 1 ? 'member' : 'members') + '</span></div><div><strong>' + st.groups.length + '</strong><span>groups</span></div><div><strong>' + st.posts.length + '</strong><span>posts</span></div></section></aside>' +
        '<section aria-label="Conversations">' + (me ? '<form class="composer panel gb" id="ui-post" novalidate><label class="sr-only" for="ui-post-text">Share something</label><textarea class="input input--area" id="ui-post-text" name="text" rows="3" maxlength="500" placeholder="Share a thought, a win or a question…"></textarea>' +
          '<div class="composer__row"><select class="input input--select input--sm" name="groupId" aria-label="Group"><option value="">Everyone</option>' + st.groups.map((x) => '<option value="' + esc(x.id) + '"' + (sel === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select><button class="btn btn--teal btn--sm" type="submit">Post</button></div></form>'
          : '<div class="composer panel gb composer--guest"><p>Join the conversation. Sign in or create a free account to post.</p><div class="gate__btns"><a class="btn btn--teal btn--sm" href="#signin" data-act="signinBack" data-back="#community">Sign in</a><a class="btn btn--orange btn--sm" href="#signup" data-act="signinBack" data-back="#community">Create an account</a></div></div>') +
        '<ul class="feed" id="ui-feed">' + (posts.length ? posts.map(postHtml).join('') : '<li class="empty panel"><span class="ring">' + ico('message-circle', 30) + '</span><p>' + (st.memberCount === 0 && !st.posts.length ? 'No posts yet. The community is brand new, so you could start the very first conversation.' : 'No posts here yet. Be the first to say hello.') + '</p></li>') + '</ul></section></div></div>';
    },
    mount(root) {
      const f = $('#ui-post', root);
      if (!f) return;
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const d = U.readForm(f);
        if (String(d.text).trim().length < 2) { U.toast('Write a message first.', 'error'); return; }
        try { await U.busy($('button[type=submit]', f), 'Posting…', () => AZ.db.call('postCreate', d)); U.toast('Posted'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); }
      });
    }
  };
  A.groupSel = (el) => { UIS.groupSel = el.dataset.id || null; AZ.route(true); };
  const needMember = (back, msg) => { if (S().me) return true; A.needSignIn(back, msg); return false; };
  A.groupJoin = async (el) => { if (!needMember('#community', 'Please sign in to join a group.')) return; try { await AZ.db.call('groupJoin', { id: el.dataset.id }); U.toast('You joined the group'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); } };
  A.groupLeave = async (el) => { try { await AZ.db.call('groupLeave', { id: el.dataset.id }); U.toast('You left the group'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); } };
  A.postDelete = async (el) => {
    if (!(await U.confirmBox({ title: 'Delete this post?', text: 'This cannot be undone.' }))) return;
    try { await AZ.db.call('postDelete', { id: el.dataset.id }); U.toast('Post deleted'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); }
  };

  /* =========================================================== ABOUT, CONTACT, FAQ, POLICIES */
  Pages.about = {
    nav: 'about',
    title: () => 'About',
    render() {
      const a = S().content.about;
      return '<div class="page page--narrow"><h1 class="page-title">' + esc(a.heading) + '</h1>' + (a.intro ? '<p class="lead">' + esc(a.intro) + '</p>' : '') +
        '<article class="panel gb doc"><div class="prose">' + U.md(a.body) + '</div></article>' +
        (a.values.length ? '<section class="hsec">' + sectionHead('What we stand for') + '<div class="values">' + a.values.map((v, i) => '<div class="value panel' + (i % 2 ? ' panel--orange' : '') + '"><h3>' + esc(v.title) + '</h3><p>' + esc(v.text) + '</p></div>').join('') + '</div></section>' : '') +
        '<div class="join panel gb"><div><h2>Come and say hello</h2><p>Questions, ideas or just want to know more? We would love to hear from you.</p></div><div class="join__btns"><a class="btn btn--teal" href="#contact">Contact us</a><a class="btn btn--orange" href="#marketplace">Browse Marketplace</a></div></div></div>';
    }
  };
  Pages.contact = {
    nav: 'contact',
    title: () => 'Contact',
    render() {
      const st = S(), s = st.settings, me = st.me;
      const rows = [];
      if (s.email) rows.push('<li>' + ico('mail', 22) + '<span><small>Email</small><a class="link" href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></span></li>');
      if (s.phone) rows.push('<li>' + ico('phone', 22) + '<span><small>Phone</small><a class="link" href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">' + esc(s.phone) + '</a></span></li>');
      if (s.address) rows.push('<li>' + ico('map-pin', 22) + '<span><small>Address</small>' + esc(s.address) + '</span></li>');
      if (s.hours) rows.push('<li>' + ico('clock', 22) + '<span><small>Opening hours</small>' + esc(s.hours) + '</span></li>');
      const soc = ['instagram', 'facebook', 'youtube'].filter((k) => s.social[k]).map((k) => '<a class="social-link" href="' + esc(s.social[k]) + '" target="_blank" rel="noopener noreferrer" aria-label="' + k[0].toUpperCase() + k.slice(1) + '">' + U.brandIco(k, 24) + '</a>').join('');
      return '<div class="page"><h1 class="page-title">Contact Us</h1><p class="lead">Send us a message and we will reply as soon as we can.</p><div class="contact">' +
        '<form class="panel gb contact__form" id="ui-contact" novalidate><div class="grid2">' + U.field({ name: 'name', label: 'Your name', required: true, value: me ? me.name : '' }) + U.field({ name: 'email', label: 'Email address', type: 'email', required: true, value: me ? me.email : '' }) + '</div>' +
        U.field({ name: 'subject', label: 'Subject', value: UIS.contactSubject || '', placeholder: 'e.g. A question about an order' }) + U.field({ name: 'text', label: 'Message', type: 'textarea', rows: 6, required: true }) +
        '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div><button class="btn btn--teal" type="submit">Send message</button></form>' +
        '<aside class="panel contact__info"><h2 class="panel__head">Get in touch</h2>' + (rows.length ? '<ul class="contact__list">' + rows.join('') + '</ul>' : '<p class="contact__none">The quickest way to reach us is this form. We read every message.</p>') + (soc ? '<div class="contact__social">' + soc + '</div>' : '') + '</aside></div></div>';
    },
    mount(root) {
      UIS.contactSubject = '';
      const f = $('#ui-contact', root);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        U.clearErrs(f);
        const d = U.readForm(f);
        const ok = [U.setErr(f, 'name', d.name.trim().length >= 2 ? '' : 'Enter your name.'), U.setErr(f, 'email', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim()) ? '' : 'Enter a valid email address.'), U.setErr(f, 'text', d.text.trim().length >= 5 ? '' : 'Write a short message.')].every(Boolean);
        if (!ok) return;
        try {
          await U.busy($('button[type=submit]', f), 'Sending…', () => AZ.db.call('contact', { name: d.name, email: d.email, subject: d.subject, text: d.text, website: d.website }));
          f.innerHTML = '<div class="thanks"><span class="ring">' + ico('check', 30) + '</span><h2>Thank you</h2><p>Your message is on its way. We will reply by email as soon as we can.</p><a class="btn btn--teal btn--sm" href="#home">Back to home</a></div>';
        } catch (err) { U.toast(U.errMsg(err), 'error'); }
      });
    }
  };
  Pages.faq = {
    nav: 'faq',
    title: () => 'FAQ',
    render() {
      const list = S().content.faq;
      return '<div class="page page--narrow"><h1 class="page-title">Frequently Asked Questions</h1>' +
        (list.length ? '<div class="faq">' + list.map((x, i) => '<details class="faq__item panel"' + (i === 0 ? ' open' : '') + '><summary>' + esc(x.q) + ico('chevron-down', 18) + '</summary><div class="faq__a">' + par(x.a) + '</div></details>').join('') + '</div>' : U.empty('No questions have been added yet.', '', 'circle-help')) +
        '<div class="join panel gb"><div><h2>Still need help?</h2><p>Send us a message and we will get back to you.</p></div><a class="btn btn--teal" href="#contact">Contact us</a></div></div>';
    }
  };
  ['privacy', 'terms', 'shipping'].forEach((k) => {
    Pages[k] = {
      nav: '',
      title: () => S().content.pages[k].title,
      render() { const p = S().content.pages[k]; return '<div class="page page--narrow"><h1 class="page-title">' + esc(p.title) + '</h1><article class="panel gb doc"><div class="prose">' + U.md(p.body) + '</div></article></div>'; }
    };
  });

  /* =========================================================== CART */
  const emptyCart = () => '<div class="panel gb cart-empty"><span class="ring">' + ico('shopping-cart', 30) + '</span><p>Your cart is empty.</p><a class="btn btn--teal btn--sm" href="#marketplace">Browse Marketplace</a></div>';
  const lineHref = (l) => '#' + l.kind + '-' + l.ref;
  const cartLine = (l) => {
    const max = Math.max(1, Math.min(l.max || 1, 20));
    const qty = Math.min(Math.max(l.qty, 1), max);
    return '<article class="cart-item panel gb' + (l.unavailable ? ' is-bad' : '') + '" data-key="' + esc(l.key) + '"><a href="' + esc(lineHref(l)) + '" aria-label="' + esc(l.title) + '">' + U.img(l.img, l.title) + '</a>' +
      '<div class="cart-item__info"><h3><a href="' + esc(lineHref(l)) + '">' + esc(l.title) + '</a></h3><p>' + esc(l.sub) + '</p>' + (l.date ? '<p>' + esc(U.dateCart(l.date)) + '</p>' : '') +
      '<p class="cart-item__unit">' + (l.unit === 0 && !l.unavailable ? 'Free' : money(l.unit)) + '</p>' + (l.issue ? '<p class="cart-item__issue">' + ico('triangle-alert', 16) + ' ' + esc(l.issue) + '</p>' : '') + '</div>' +
      '<div class="cart-item__side"><div class="cart-item__top">' + (l.unavailable ? '' : '<label class="qty"><span class="sr-only">Quantity for ' + esc(l.title) + '</span><select data-qty data-kind="' + esc(l.kind) + '" data-ref="' + esc(l.ref) + '"' + (max === 1 ? ' disabled' : '') + '>' +
        Array.from({ length: max }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === qty ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') + '</select>' + ico('chevron-down', 16) + '</label>') +
      '<span class="cart-item__total">' + (l.unavailable ? '' : (l.unit * qty === 0 ? 'Free' : money(l.unit * qty))) + '</span></div>' +
      '<button class="act act--remove" data-act="removeLine" data-kind="' + esc(l.kind) + '" data-ref="' + esc(l.ref) + '" aria-label="Remove ' + esc(l.title) + '">Remove</button></div></article>';
  };
  function shipNudge(q) {
    if (q.freeShipping || !q.hasProducts) return '';
    const st = S();
    const targets = [];
    if (st.settings.freeShippingOver > 0) targets.push(st.settings.freeShippingOver);
    Q.liveOffers().forEach((o) => { if (o.type === 'shipping' && !o.code) targets.push(o.minSpend); });
    const t = Math.min.apply(null, targets.filter((x) => x > 0).concat([Infinity]));
    if (!isFinite(t) || t <= q.subtotal) return '';
    return '<p class="nudge">' + ico('truck', 18) + ' Add ' + money(t - q.subtotal) + ' more for free shipping</p>';
  }
  function summaryHtml(q, ctaHref) {
    const st = S();
    const bad = q.lines.some((l) => l.unavailable || l.issue);
    return '<section class="panel gb summary" aria-label="Order summary"><h2 class="summary__title">Order Summary</h2><dl class="sum">' +
      '<div><dt>Subtotal (' + U.plural(q.count, 'item') + ')</dt><dd>' + money(q.subtotal) + '</dd></div>' +
      (q.discount ? '<div class="sum__off"><dt>Discount' + (q.applied[0] ? ' (' + esc(q.applied[0].code || q.applied[0].name) + ')' : '') + '</dt><dd>−' + money(q.discount) + '</dd></div>' : '') +
      '<div><dt>' + (q.hasProducts ? 'Shipping' : 'Shipping') + '</dt><dd>' + (!q.hasProducts ? 'Not needed' : q.shipping === 0 ? 'Free' : money(q.shipping)) + '</dd></div>' +
      '<div><dt>Tax (' + st.settings.taxRate + '%)</dt><dd>' + money(q.tax) + '</dd></div>' +
      '<div class="sum__total"><dt>Total</dt><dd>' + money(q.total) + '</dd></div></dl>' + shipNudge(q) +
      (ctaHref ? (bad ? '<p class="cart-item__issue">' + ico('triangle-alert', 16) + ' Please fix the highlighted items first.</p>' : '') + '<a class="checkout' + (bad || !q.count ? ' is-disabled' : '') + '" href="' + (bad || !q.count ? '#cart' : ctaHref) + '"' + (bad || !q.count ? ' aria-disabled="true"' : '') + '>Proceed to Checkout</a>' : '') + '</section>';
  }
  const couponHtml = (msg) => '<section class="panel gb coupon"><label for="ui-coupon">Have a discount code?</label><div class="coupon__row"><input id="ui-coupon" class="input" type="text" autocomplete="off" spellcheck="false" value="' + esc(AZ.cart.code) + '"><button class="coupon__apply" data-act="coupon">Apply</button></div>' +
    '<p class="coupon__msg' + (msg && msg.err ? ' is-err' : '') + '" id="ui-coupon-msg" role="status"' + (msg ? '' : ' hidden') + '>' + (msg ? esc(msg.text) : '') + '</p><p class="coupon__more"><a class="link" href="#offers">See current offers</a></p></section>';
  let couponMsg = null;
  async function paintCart(tok, focusKey) {
    const host = $('#ui-cart');
    if (!host) return;
    if (!AZ.cart.items.length) { host.innerHTML = emptyCart(); return; }
    let q;
    try { q = await AZ.cart.quote(); } catch (err) { if (alive(tok)) host.innerHTML = '<p class="notice notice--warn">' + esc(U.errMsg(err)) + '</p>'; return; }
    if (!alive(tok)) return;
    if (AZ.cart.code && !q.codeApplied) { couponMsg = { err: true, text: q.codeMessage || 'That code is not valid.' }; AZ.cart.setCode(''); }
    else if (q.codeApplied) couponMsg = { text: 'Code ' + AZ.cart.code + ' applied. ' + (q.discount ? 'You save ' + money(q.discount) + '.' : '') };
    AZ.lastQuote = q;
    host.innerHTML = '<div class="cart"><div class="cart-list">' + q.lines.map(cartLine).join('') + '</div><aside class="cart-aside"><div id="ui-summary">' + summaryHtml(q, '#checkout') + '</div>' + couponHtml(couponMsg) + '</aside></div>';
    if (focusKey) { const f = host.querySelector('[data-qty][data-kind="' + focusKey.kind + '"][data-ref="' + focusKey.ref + '"]'); if (f) f.focus(); }
  }
  Pages.cart = {
    nav: 'marketplace',
    title: () => 'Your Cart',
    render() { return '<div class="page"><h1 class="page-title">Your Cart</h1><div id="ui-cart">' + (AZ.cart.items.length ? '<p class="cart-loading" role="status">Loading your cart…</p>' : emptyCart()) + '</div></div>'; },
    mount(root) {
      const tok = AZ.routeToken;
      couponMsg = null;
      root.addEventListener('change', (e) => {
        const sel = e.target.closest('select[data-qty]');
        if (!sel) return;
        AZ.cart.setQty(sel.dataset.kind, sel.dataset.ref, Number(sel.value));
        paintCart(tok, { kind: sel.dataset.kind, ref: sel.dataset.ref });
      });
      root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ui-coupon') { e.preventDefault(); A.coupon(); } });
      paintCart(tok);
    }
  };
  A.removeLine = (el) => { AZ.cart.remove(el.dataset.kind, el.dataset.ref); U.toast('Item removed from your cart'); paintCart(AZ.routeToken); };
  A.coupon = () => {
    const input = $('#ui-coupon');
    if (!input) return;
    const code = input.value.trim();
    if (!code) { couponMsg = { err: true, text: 'Enter a discount code first.' }; AZ.cart.setCode(''); } else { AZ.cart.setCode(code); couponMsg = null; }
    if (!code) { const m = $('#ui-coupon-msg'); m.hidden = false; m.className = 'coupon__msg is-err'; m.textContent = couponMsg.text; return; }
    paintCart(AZ.routeToken);
  };

  /* =========================================================== CHECKOUT AND ORDER */
  const payRow = (key, p, on) => '<label class="payopt"><input type="radio" name="payment" value="' + key + '"' + (on ? ' checked' : '') + '><span class="payopt__box"><strong>' + esc(p.label) + '</strong>' + (p.note ? '<small>' + esc(p.note) + '</small>' : '') + '</span></label>';
  Pages.checkout = {
    nav: 'marketplace',
    title: () => 'Checkout',
    render() { return '<div class="page"><h1 class="page-title">Checkout</h1><div id="ui-checkout">' + (AZ.cart.items.length ? '<p class="cart-loading" role="status">Loading…</p>' : emptyCart()) + '</div></div>'; },
    async mount(root) {
      const tok = AZ.routeToken;
      if (!AZ.cart.items.length) return;
      const host = $('#ui-checkout', root);
      let q;
      try { q = await AZ.cart.quote(); } catch (err) { host.innerHTML = '<p class="notice notice--warn">' + esc(U.errMsg(err)) + '</p>'; return; }
      if (!alive(tok)) return;
      const st = S(), me = st.me, pay = st.settings.payments;
      const methods = ['cod', 'bank'].filter((k) => pay[k].on);
      const needPay = q.total > 0;
      const bad = q.lines.some((l) => l.unavailable || l.issue);
      host.innerHTML = '<div class="cart"><form class="checkout-form" id="ui-checkout-form" novalidate>' +
        (bad ? '<p class="notice notice--warn">' + ico('triangle-alert', 18) + ' Some items in your cart changed. <a class="link" href="#cart">Review your cart</a> before you pay.</p>' : '') +
        '<section class="panel gb formsec"><header class="formsec__head"><span class="formsec__n">1</span><div><h2>Your details</h2></div></header><div class="formsec__body"><div class="grid2">' +
        U.field({ name: 'name', label: 'Full name', required: true, value: me ? me.name : '', attrs: 'autocomplete="name"' }) + U.field({ name: 'email', label: 'Email address', type: 'email', required: true, value: me ? me.email : '', attrs: 'autocomplete="email"', hint: 'We send your confirmation here.' }) + '</div>' +
        U.field({ name: 'phone', label: 'Phone (optional)', type: 'tel', value: me ? me.phone : '', attrs: 'autocomplete="tel"' }) + (me ? '' : '<p class="fld__hint">Have an account? <a class="link" href="#signin" data-act="signinBack" data-back="#checkout">Sign in</a> for faster checkout and member prices.</p>') + '</div></section>' +
        (q.hasProducts ? '<section class="panel gb formsec"><header class="formsec__head"><span class="formsec__n">2</span><div><h2>Delivery address</h2></div></header><div class="formsec__body">' +
          U.field({ name: 'line1', label: 'Address line 1', required: true, value: me ? me.address : '', attrs: 'autocomplete="address-line1"' }) + U.field({ name: 'line2', label: 'Address line 2 (optional)', attrs: 'autocomplete="address-line2"' }) +
          '<div class="grid3">' + U.field({ name: 'city', label: 'Town or city', required: true, attrs: 'autocomplete="address-level2"' }) + U.field({ name: 'region', label: 'County or state', attrs: 'autocomplete="address-level1"' }) + U.field({ name: 'postcode', label: 'Postcode', required: true, attrs: 'autocomplete="postal-code"' }) + '</div>' +
          U.field({ name: 'country', label: 'Country', attrs: 'autocomplete="country-name"' }) + '</div></section>' : '') +
        '<section class="panel gb formsec"><header class="formsec__head"><span class="formsec__n">' + (q.hasProducts ? 3 : 2) + '</span><div><h2>Payment</h2></div></header><div class="formsec__body">' +
        (!needPay ? '<p class="notice">' + ico('badge-check', 18) + ' Nothing to pay. This order is free.</p>' : methods.length ? '<div class="payopts" role="radiogroup" aria-label="Payment method">' + methods.map((k, i) => payRow(k, pay[k], i === 0)).join('') + '</div><p class="fld__hint">' + ico('lock', 14) + ' We never ask for card details on this site.</p>' : '<p class="notice notice--warn">' + ico('triangle-alert', 18) + ' This shop is not taking payments right now. Please <a class="link" href="#contact">contact us</a> to place an order.</p>') +
        U.field({ name: 'note', label: 'Note for us (optional)', type: 'textarea', rows: 2 }) + '</div></section>' +
        '<p class="formerr" role="alert" hidden></p></form><aside class="cart-aside"><div id="ui-summary">' + summaryHtml(q, '') + '<button class="checkout" type="submit" form="ui-checkout-form" id="ui-place"' + (bad || (needPay && !methods.length) ? ' disabled' : '') + '>Place order</button></div>' +
        '<section class="panel gb summary"><h2 class="summary__title">In your order</h2><ul class="mini-lines">' + q.lines.filter((l) => !l.unavailable).map((l) => '<li>' + U.img(l.img, l.title) + '<span>' + esc(l.title) + '<small>' + esc(l.sub) + (l.date ? ' • ' + esc(U.dateCart(l.date)) : '') + ' × ' + l.qty + '</small></span><b>' + (l.unit * l.qty === 0 ? 'Free' : money(l.unit * l.qty)) + '</b></li>').join('') + '</ul></section></aside></div>';
      const form = $('#ui-checkout-form', host);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        U.clearErrs(form);
        const d = U.readForm(form);
        const errBox = $('.formerr', form);
        errBox.hidden = true;
        const checks = [U.setErr(form, 'name', d.name.trim().length >= 2 ? '' : 'Enter your name.'), U.setErr(form, 'email', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim()) ? '' : 'Enter a valid email address.')];
        if (q.hasProducts) checks.push(U.setErr(form, 'line1', d.line1.trim() ? '' : 'Enter your address.'), U.setErr(form, 'city', d.city.trim() ? '' : 'Enter your town or city.'), U.setErr(form, 'postcode', d.postcode.trim() ? '' : 'Enter your postcode.'));
        if (!checks.every(Boolean)) { const first = $('[aria-invalid=true]', form); if (first) first.focus(); return; }
        try {
          const order = await U.busy($('#ui-place', host), 'Placing order…', () => AZ.db.call('placeOrder', { lines: AZ.cart.lines(), code: AZ.cart.code, customer: { name: d.name, email: d.email, phone: d.phone }, address: q.hasProducts ? { line1: d.line1, line2: d.line2, city: d.city, region: d.region, postcode: d.postcode, country: d.country } : {}, payment: d.payment, note: d.note }));
          AZ.cart.clear();
          U.go('#order-' + order.id);
        } catch (err) { errBox.textContent = U.errMsg(err); errBox.hidden = false; errBox.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      });
    }
  };

  Pages.order = {
    nav: 'marketplace',
    title: () => 'Order',
    render() { return '<div class="page page--narrow"><div id="ui-order"><p class="cart-loading" role="status">Loading your order…</p></div></div>'; },
    async mount(root, id) {
      const tok = AZ.routeToken;
      const host = $('#ui-order', root);
      let o;
      try { o = await AZ.db.call('orderGet', { id }); } catch (err) {
        if (!alive(tok)) return;
        host.innerHTML = '<div class="gate panel gb"><span class="ring ring--orange">' + ico('lock', 30) + '</span><h1>' + esc(U.errMsg(err)) + '</h1><div class="gate__btns"><a class="btn btn--teal" href="#signin" data-act="signinBack" data-back="#order-' + esc(id) + '">Sign in</a><a class="btn btn--orange" href="#home">Back to home</a></div></div>';
        return;
      }
      if (!alive(tok)) return;
      const st = S();
      const payNote = o.payment === 'bank' ? st.settings.payments.bank.note : o.payment === 'cod' ? st.settings.payments.cod.note : '';
      const addr = [o.address.line1, o.address.line2, o.address.city, o.address.region, o.address.postcode, o.address.country].filter(Boolean).join(', ');
      host.innerHTML = '<article class="panel gb receipt"><header class="receipt__head"><span class="ring">' + ico('check', 30) + '</span><h1>Thank you, ' + esc(o.customer.name.split(' ')[0]) + '!</h1><p>Your order <strong>' + esc(o.number) + '</strong> is ' + U.statusChip(o.status) + '</p><p class="muted">Placed ' + esc(U.dateTime(o.createdAt)) + '. A confirmation is kept in your account' + (o.memberId ? '' : '. Save this page’s link to see it again') + '.</p></header>' +
        '<ul class="mini-lines mini-lines--big">' + o.lines.map((l) => '<li>' + U.img(l.img, l.title) + '<span>' + esc(l.title) + '<small>' + esc(l.sub) + (l.date ? ' • ' + esc(U.dateCart(l.date)) : '') + ' × ' + l.qty + '</small></span><b>' + (l.unit * l.qty === 0 ? 'Free' : money(l.unit * l.qty)) + '</b></li>').join('') + '</ul>' +
        '<div class="receipt__body"><dl class="sum receipt__sum"><div><dt>Subtotal</dt><dd>' + money(o.subtotal) + '</dd></div>' + (o.discount ? '<div class="sum__off"><dt>Discount' + (o.offers.length ? '<small>' + esc(o.offers.join(', ')) + '</small>' : '') + '</dt><dd>−' + money(o.discount) + '</dd></div>' : '') + '<div><dt>Shipping</dt><dd>' + (o.shipping ? money(o.shipping) : 'Free') + '</dd></div><div><dt>Tax</dt><dd>' + money(o.tax) + '</dd></div><div class="sum__total"><dt>Total</dt><dd>' + money(o.total) + '</dd></div></dl>' +
        '<div class="receipt__cols">' + (addr ? '<div><h2>Delivery to</h2><p>' + esc(o.customer.name) + '<br>' + esc(addr) + '</p></div>' : '') + '<div><h2>Payment</h2><p>' + (o.payment === 'none' ? 'Nothing to pay' : esc(st.settings.payments[o.payment] ? st.settings.payments[o.payment].label : o.payment)) + '</p>' + (payNote && o.status === 'pending' ? '<p class="muted">' + esc(payNote).replace(/\n/g, '<br>') + '</p>' : '') + '</div></div></div>' +
        '<div class="receipt__btns"><a class="btn btn--teal btn--sm" href="#marketplace">Continue shopping</a>' + (st.me ? '<a class="btn btn--orange btn--sm" href="#account" data-act="toOrders">My orders</a>' : '') + '</div></article>';
    }
  };
  A.toOrders = () => { AZ.accountTab = 'orders'; };

  /* =========================================================== ACCOUNT */
  const ACC_TABS = [['orders', 'Orders', 'receipt'], ['bookings', 'Bookings', 'calendar-days'], ['listings', 'My listings', 'store'], ['events', 'My events', 'ticket'], ['profile', 'Profile', 'user'], ['security', 'Security', 'shield-check']];
  function accOrders(st) {
    const list = (st.myOrders || []).slice().sort((a, b) => b.createdAt - a.createdAt);
    if (!list.length) return U.empty('You have not placed an order yet.', '<a class="btn btn--teal btn--sm" href="#marketplace">Browse Marketplace</a>', 'receipt');
    return '<ul class="rows">' + list.map((o) => '<li class="row panel"><div><strong>' + esc(o.number) + '</strong> ' + U.statusChip(o.status) + '<small>' + esc(U.dateTime(o.createdAt)) + ' • ' + U.plural(o.lines.reduce((n, l) => n + l.qty, 0), 'item') + '</small></div><b>' + money(o.total) + '</b><a class="pill pill--teal" href="#order-' + esc(o.id) + '">View</a></li>').join('') + '</ul>';
  }
  function accBookings(st) {
    const list = (st.myRegs || []).map((r) => ({ r, it: r.kind === 'event' ? st.events.find((x) => x.id === r.ref) : st.workshops.find((x) => x.id === r.ref) })).filter((x) => x.it).sort((a, b) => (a.it.date + a.it.start).localeCompare(b.it.date + b.it.start));
    if (!list.length) return U.empty('You have no bookings yet. RSVP to an event or book a workshop and it will show up here.', '<a class="btn btn--teal btn--sm" href="#upcoming">See upcoming events</a>', 'calendar-days');
    return '<ul class="rows">' + list.map((x) => {
      const past = x.it.date < st.today; return '<li class="row panel"><div><strong><a class="link" href="#' + x.r.kind + '-' + esc(x.it.id) + '">' + esc(x.it.title) + '</a></strong> ' + U.tag(x.r.via === 'rsvp' ? 'RSVP' : 'Ticket', 'teal') + (past ? ' ' + U.tag('Past', 'orange') : '') + '<small>' + esc(U.dateShort(x.it.date)) + ' | ' + esc(U.timeRange(x.it.start, x.it.end)) + (x.r.qty > 1 ? ' • ' + x.r.qty + ' places' : '') + '</small></div>' +
        (x.r.via === 'rsvp' && !past ? '<button class="chip-btn chip-btn--orange" data-act="unrsvp" data-kind="' + x.r.kind + '" data-id="' + esc(x.it.id) + '">Cancel RSVP</button>' : '<span></span>') + '<a class="pill pill--teal" href="#' + x.r.kind + '-' + esc(x.it.id) + '">View</a></li>';
    }).join('') + '</ul>';
  }
  const subRow = (kind, it) => '<li class="row panel">' + (kind === 'sell' ? U.img(it.images[0], it.title, 'row__img') : U.img(it.image, it.title, 'row__img')) + '<div><strong>' + esc(it.title) + '</strong> ' + U.statusChip(it.status) + '<small>' + (kind === 'sell' ? money(it.price) + ' • ' + it.qty + ' in stock' : esc(U.dateShort(it.date))) + '</small></div>' +
    '<div class="row__acts"><a class="chip-btn" href="#' + kind + '-' + esc(it.id) + '">Edit</a><button class="chip-btn chip-btn--orange" data-act="subDelete" data-kind="' + kind + '" data-id="' + esc(it.id) + '">Delete</button></div></li>';
  function accListings(st) {
    const list = (st.mySubmissions && st.mySubmissions.products) || [];
    return '<div class="acc__bar"><p>Items you submit are checked by our team before they go live.</p><a class="btn btn--teal btn--sm" href="#sell">' + ico('plus', 16) + ' Sell an item</a></div>' + (list.length ? '<ul class="rows">' + list.map((p) => subRow('sell', p)).join('') + '</ul>' : U.empty('You have not listed anything yet.', '', 'store'));
  }
  function accEvents(st) {
    const list = (st.mySubmissions && st.mySubmissions.events) || [];
    return '<div class="acc__bar"><p>Events you submit are checked by our team before they go live.</p><a class="btn btn--teal btn--sm" href="#host">' + ico('plus', 16) + ' Host an event</a></div>' + (list.length ? '<ul class="rows">' + list.map((e) => subRow('host', e)).join('') + '</ul>' : U.empty('You have not submitted an event yet.', '', 'ticket'));
  }
  const accProfile = (me) => '<form class="panel gb formsec" id="ui-profile" novalidate><div class="formsec__body">' + U.field({ name: 'name', label: 'Full name', required: true, value: me.name }) + '<div class="fld"><label>Email address</label><p class="static">' + esc(me.email) + '</p></div>' + U.field({ name: 'phone', label: 'Phone', type: 'tel', value: me.phone }) + U.field({ name: 'address', label: 'Delivery address (used to pre-fill checkout)', value: me.address }) + '<button class="btn btn--teal btn--sm" type="submit">Save profile</button></div></form>';
  const accSecurity = () => '<form class="panel gb formsec" id="ui-pass" novalidate><div class="formsec__body">' + U.field({ name: 'current', label: 'Current password', type: 'password', required: true, attrs: 'autocomplete="current-password"' }) + U.field({ name: 'next', label: 'New password', type: 'password', required: true, attrs: 'autocomplete="new-password"', hint: 'At least 8 characters.' }) + U.field({ name: 'again', label: 'Repeat new password', type: 'password', required: true, attrs: 'autocomplete="new-password"' }) + '<button class="btn btn--teal btn--sm" type="submit">Change password</button></div></form>' +
    '<div class="acc__bar"><p>Finished here?</p><button class="btn btn--orange btn--sm" data-act="signOut">Sign out</button></div>';
  Pages.account = {
    nav: '',
    title: () => 'My account',
    render() {
      const st = S(), me = st.me;
      if (!me) return gate('Sign in to see your account', '#account');
      const tab = ACC_TABS.some((t) => t[0] === AZ.accountTab) ? AZ.accountTab : 'orders';
      const body = { orders: accOrders, bookings: accBookings, listings: accListings, events: accEvents, profile: () => accProfile(me), security: accSecurity }[tab](st);
      return '<div class="page"><h1 class="page-title">My Account</h1><p class="lead">Hello, ' + esc(me.name.split(' ')[0]) + '. Member since ' + esc(U.dateCart(U.ymd(new Date(me.joinedAt)))) + '.</p>' +
        (me.role === 'admin' ? '<p class="notice">' + ico('layout-dashboard', 18) + ' You are the site admin. <a class="link" href="#admin">Open the dashboard</a></p>' : '') +
        '<div class="layout layout--acc"><nav class="panel acc-nav" aria-label="Account sections">' + ACC_TABS.map((t) => '<button class="admin-nav__item' + (t[0] === tab ? ' is-on' : '') + '" data-act="accTab" data-tab="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + ico(t[2], 18) + ' <span>' + t[1] + '</span></button>').join('') + '</nav><section id="ui-acc" aria-live="polite">' + body + '</section></div></div>';
    },
    mount(root) {
      const prof = $('#ui-profile', root);
      if (prof) prof.addEventListener('submit', async (e) => {
        e.preventDefault();
        const d = U.readForm(prof);
        if (d.name.trim().length < 2) { U.setErr(prof, 'name', 'Enter your full name.'); return; }
        try { await U.busy($('button[type=submit]', prof), 'Saving…', () => AZ.db.call('profileSave', d)); U.toast('Profile saved'); } catch (err) { U.toast(U.errMsg(err), 'error'); }
      });
      const pw = $('#ui-pass', root);
      if (pw) pw.addEventListener('submit', async (e) => {
        e.preventDefault();
        U.clearErrs(pw);
        const d = U.readForm(pw);
        if (d.next.length < 8) { U.setErr(pw, 'next', 'Use at least 8 characters.'); return; }
        if (d.next !== d.again) { U.setErr(pw, 'again', 'The passwords do not match.'); return; }
        try { await U.busy($('button[type=submit]', pw), 'Saving…', () => AZ.db.call('changePassword', { current: d.current, next: d.next })); pw.reset(); U.toast('Password changed'); } catch (err) { U.setErr(pw, 'current', U.errMsg(err)); }
      });
    }
  };
  A.accTab = (el) => { AZ.accountTab = el.dataset.tab; AZ.route(true); };
  A.subDelete = async (el) => {
    if (!(await U.confirmBox({ title: 'Delete this submission?', text: 'This cannot be undone.' }))) return;
    try { await AZ.db.call('remove', { collection: el.dataset.kind === 'sell' ? 'products' : 'events', id: el.dataset.id }); U.toast('Deleted'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); }
  };
  A.signOut = async () => { try { await AZ.db.call('logout', {}); U.toast('You are signed out'); U.go('#home'); } catch (err) { U.toast(U.errMsg(err), 'error'); } };

  /* =========================================================== SELL AND HOST */
  const editorPage = (what, kind) => ({
    nav: kind === 'sell' ? 'marketplace' : 'events',
    title: () => what,
    render(id) {
      const me = S().me;
      if (!me) return gate('Sign in to ' + (kind === 'sell' ? 'sell an item' : 'host an event'), '#' + kind + (id ? '-' + id : ''));
      return '<div class="page"><h1 class="page-title">' + esc(id ? 'Edit ' + (kind === 'sell' ? 'listing' : 'event') : what) + '</h1><p class="lead">' + (me.role === 'admin' ? 'You are the admin, so this goes live straight away.' : 'Our team checks every submission before it goes live.') + '</p><div id="ui-form-root"></div></div>';
    },
    mount(root, id) {
      const me = S().me;
      const host = $('#ui-form-root', root);
      if (!me || !host) return;
      const admin = me.role === 'admin';
      const mode = admin ? 'admin' : 'member';
      const done = () => { if (admin) U.go(kind === 'sell' ? '#admin-listings' : '#admin-events'); else { AZ.accountTab = kind === 'sell' ? 'listings' : 'events'; U.go('#account'); } };
      const o = { mode, onSaved: done, onCancel: () => (history.length > 1 ? history.back() : U.go('#account')) };
      if (kind === 'sell') {
        let p = null;
        if (id) { p = S().products.find((x) => x.id === id) || ((S().mySubmissions || {}).products || []).find((x) => x.id === id); if (!p) { host.innerHTML = Pages.notfound.render('That listing could not be found.'); return; } }
        else if (AZ.listingDraft) { p = AZ.listingDraft; AZ.listingDraft = null; }
        AZ.forms.listing(host, Object.assign(o, { product: p }));
      } else {
        let e = null;
        if (id) { e = S().events.find((x) => x.id === id) || ((S().mySubmissions || {}).events || []).find((x) => x.id === id); if (!e) { host.innerHTML = Pages.notfound.render('That event could not be found.'); return; } }
        AZ.forms.eventForm(host, Object.assign(o, { event: e }));
      }
    }
  });
  Pages.sell = editorPage('Sell an item', 'sell');
  Pages.host = editorPage('Host an event', 'host');

  /* =========================================================== SIGN IN, SIGN UP */
  const authField = (id, type, label, auto) => '<div class="field"><input class="input" id="' + id + '" name="' + id + '" type="' + type + '" placeholder="' + label + '" aria-label="' + label + '" autocomplete="' + auto + '" aria-describedby="' + id + '-err"><p class="field__err" id="' + id + '-err" hidden></p></div>';
  const socials = (lead) => '<div class="auth__social"><p>' + lead + '</p><div class="social">' + ['google', 'facebook', 'apple'].map((b) => '<button type="button" data-act="social" data-brand="' + b + '" aria-label="' + lead.replace(/:$/, '') + ' ' + b[0].toUpperCase() + b.slice(1) + '">' + U.brandIco(b, 24) + '</button>').join('') + '</div></div>';
  const authErr = (form, id, msg) => {
    const input = $('#' + id, form), err = $('#' + id + '-err', form);
    if (msg) { input.setAttribute('aria-invalid', 'true'); err.textContent = msg; err.hidden = false; } else { input.removeAttribute('aria-invalid'); err.hidden = true; }
    return !msg;
  };
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const after = (def) => { const a = UIS.after; UIS.after = null; return a || def; };
  Pages.signin = {
    nav: '', shell: 'auth',
    title: () => 'Sign In',
    render() {
      return '<div class="auth"><h1 class="page-title">Sign In</h1><form class="panel auth__card" id="ui-signin" novalidate>' + authField('si-email', 'email', 'Email Address', 'email') + authField('si-password', 'password', 'Password', 'current-password') +
        '<p class="formerr" role="alert" hidden></p><a class="link link--right" href="#forgot">Forgot Password?</a><button class="btn-grad" type="submit">Sign In</button><p class="auth__alt">Don’t have an account? <a class="link" href="#signup">Sign Up ' + ico('arrow-right', 16) + '</a></p>' + socials('Or continue with:') + '</form></div>';
    },
    mount(root) {
      const form = $('#ui-signin', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = form.elements['si-email'].value.trim(), pw = form.elements['si-password'].value;
        const err = $('.formerr', form); err.hidden = true;
        if (![authErr(form, 'si-email', EMAIL.test(email) ? '' : 'Enter a valid email address.'), authErr(form, 'si-password', pw ? '' : 'Enter your password.')].every(Boolean)) return;
        try {
          const me = await U.busy($('.btn-grad', form), 'Signing in…', () => AZ.db.call('login', { email, password: pw }));
          U.toast('Welcome back, ' + me.name.split(' ')[0]);
          U.go(after(me.role === 'admin' ? '#admin' : '#home'));
        } catch (ex) { err.textContent = U.errMsg(ex); err.hidden = false; }
      });
    }
  };
  Pages.signup = {
    nav: '', shell: 'auth',
    title: () => 'Sign Up',
    render() {
      return '<div class="auth auth--up"><h1 class="page-title">Sign Up</h1><form class="panel panel--orange auth__card" id="ui-signup" novalidate>' + authField('su-name', 'text', 'Full Name', 'name') + authField('su-email', 'email', 'Email Address', 'email') + authField('su-password', 'password', 'Password', 'new-password') + authField('su-confirm', 'password', 'Confirm Password', 'new-password') +
        '<div class="field"><label class="check terms"><input type="checkbox" id="su-terms" name="su-terms" aria-describedby="su-terms-err"><span>I agree to the <a class="link" href="#terms" target="_blank" rel="noopener">Terms of Service</a> &amp; <a class="link" href="#privacy" target="_blank" rel="noopener">Privacy Policy</a></span></label><p class="field__err" id="su-terms-err" hidden></p></div>' +
        '<p class="formerr" role="alert" hidden></p><button class="btn-grad" type="submit">Create Account</button><p class="auth__alt">Already have an account? <a class="link" href="#signin">Sign In ' + ico('arrow-right', 16) + '</a></p>' + socials('Or sign up with:') + '</form></div>';
    },
    mount(root) {
      const form = $('#ui-signup', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = (id) => form.elements[id].value;
        const termsErr = $('#su-terms-err', form), termsOk = form.elements['su-terms'].checked;
        termsErr.textContent = termsOk ? '' : 'Agree to the Terms of Service and Privacy Policy to continue.'; termsErr.hidden = termsOk;
        const err = $('.formerr', form); err.hidden = true;
        const ok = [authErr(form, 'su-name', v('su-name').trim().length >= 2 ? '' : 'Enter your full name.'), authErr(form, 'su-email', EMAIL.test(v('su-email').trim()) ? '' : 'Enter a valid email address.'),
        authErr(form, 'su-password', v('su-password').length >= 8 ? '' : 'Use at least 8 characters.'), authErr(form, 'su-confirm', v('su-confirm') === v('su-password') && v('su-confirm') ? '' : 'The passwords do not match.'), termsOk].every(Boolean);
        if (!ok) return;
        try {
          const me = await U.busy($('.btn-grad', form), 'Creating…', () => AZ.db.call('signup', { name: v('su-name'), email: v('su-email'), password: v('su-password') }));
          U.toast('Welcome to A to Z, ' + me.name.split(' ')[0] + '!');
          U.go(after('#home'));
        } catch (ex) { err.textContent = U.errMsg(ex); err.hidden = false; }
      });
    }
  };
  Pages.forgot = {
    nav: '', shell: 'auth',
    title: () => 'Forgot password',
    render() {
      return '<div class="auth"><h1 class="page-title">Forgot Password?</h1><div class="panel auth__card"><p>For your security, passwords are reset by our team. Send us a message with the email address on your account and we will set a new password for you.</p>' +
        '<a class="btn-grad btn-grad--link" href="#contact" data-act="forgotMsg">Message the team</a><p class="auth__alt auth__alt--plain"><a class="link" href="#signin">' + ico('arrow-left', 16) + ' Back to sign in</a></p></div></div>';
    }
  };
  A.forgotMsg = () => { UIS.contactSubject = 'Password reset'; };
  A.social = (el) => U.toast(el.dataset.brand[0].toUpperCase() + el.dataset.brand.slice(1) + ' sign-in is not switched on for this site yet. Please use your email address.');
})(typeof window !== 'undefined' ? window : globalThis);
