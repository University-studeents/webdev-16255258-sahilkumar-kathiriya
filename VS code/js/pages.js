/* A to Z pages, part 1: home, marketplace, product, events, workshops, calendar and offers.
   A page is { nav, title(arg), render(arg) -> html, mount(root, arg) }. Clicks with data-act go to AZ.actions. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, money, moneyShort, Q } = U;
  const Pages = (AZ.pages = AZ.pages || {});
  const A = (AZ.actions = AZ.actions || {});
  const IMG = g.IMG || {};
  const S = () => AZ.db.state;

  /* UI state that survives moving between pages */
  const UIS = (AZ.uiState = AZ.uiState || {
    market: { cat: null, min: 0, brands: [], rating: 0, sort: 'new', stock: false },
    wsCat: null, evCat: null, after: null, flash: null,
    cal: { y: null, m: null, sel: null, cats: {}, mine: false }
  });

  const sectionHead = (title, link) => '<header class="sechead"><h2>' + esc(title) + '</h2>' + (link || '') + '</header>';
  const par = (t) => String(t || '').split(/\n{2,}/).map((x) => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>').join('');
  const needSignIn = (back, msg) => { UIS.after = back; U.toast(msg || 'Please sign in first.'); U.go('#signin'); };
  A.needSignIn = needSignIn;

  /* =========================================================== HOME */
  const upcItem = (it) => {
    const e = it.kind === 'event';
    const href = '#' + it.kind + '-' + it.item.id;
    const price = e ? (it.item.ticketPrice > 0 ? (it.item.memberFree ? 'Free for members' : moneyShort(it.item.ticketPrice)) : 'Free') : (it.item.price > 0 ? moneyShort(it.item.price) : 'Free');
    return '<article class="upc panel gb"><a class="upc__media" href="' + href + '" aria-label="' + esc(it.item.title) + '">' + U.img(e ? it.item.image : it.item.image, it.item.title) + '</a>' +
      '<div class="upc__body"><p>' + U.tag(e ? (Q.eventCat(it.item.category) || 'Event') : 'Workshop', e ? Q.eventTone(it.item.category) : 'orange') + '</p><h3><a href="' + href + '">' + esc(it.item.title) + '</a></h3>' +
      '<p class="meta meta--sm">' + ico('calendar', 18) + '<span>' + esc(U.dateShort(it.item.date)) + ' | ' + esc(U.timeRange(it.item.start, it.item.end)) + '</span></p><p class="upc__price">' + esc(price) + '</p></div></article>';
  };
  const comingUp = () => Q.upcomingEvents().map((x) => ({ kind: 'event', item: x })).concat(Q.upcomingWorkshops().map((x) => ({ kind: 'workshop', item: x })))
    .sort((a, b) => (a.item.date + a.item.start).localeCompare(b.item.date + b.item.start));

  Pages.home = {
    nav: 'home',
    title: () => 'Home',
    render() {
      const st = S(), C = st.content.home;
      let feat = st.products.filter((p) => p.featured && p.status === 'active' && p.qty > 0);
      if (!feat.length) feat = st.products.filter((p) => p.status === 'active' && p.qty > 0).slice(0, 8);
      const tiles = feat.map((p) => '<article class="mini__item" data-id="' + esc(p.id) + '"><a href="#product-' + esc(p.id) + '" aria-label="' + esc(p.title) + '">' + U.img(p.images[0], p.title) + '</a>' +
        '<h4><a href="#product-' + esc(p.id) + '">' + esc(p.title) + '</a></h4><div class="mini__row"><span class="mini__price">' + money(p.price) + '</span>' +
        '<button class="mini__add" data-act="addProduct" data-id="' + esc(p.id) + '" aria-label="Add ' + esc(p.title) + ' to cart">' + ico('shopping-cart', 16) + '</button></div></article>').join('');
      const f = C.features;
      const hero = C.heroImage || IMG.heroBand;
      const offers = Q.liveOffers().filter((o) => o.public).slice(0, 3);
      const up = comingUp().slice(0, 3);
      const arts = st.articles.filter((a) => a.status === 'active').slice(0, 3);
      const sec = C.sections;
      const adm = Q.isAdmin();
      const homeSections = [];
      if (sec.offers && offers.length) homeSections.push('<section class="hsec">' + sectionHead('Offers & discounts', '<a class="link" href="#offers">See all offers</a>') + '<div class="offers">' + offers.map(U.offerCard).join('') + '</div></section>');
      if (sec.events) {
        if (up.length) homeSections.push('<section class="hsec">' + sectionHead('Coming up', '<a class="link" href="#calendar">Open the calendar</a>') + '<div class="upcs">' + up.map(upcItem).join('') + '</div></section>');
        else if (adm) homeSections.push('<section class="hsec">' + sectionHead('Coming up') + U.empty('No events or workshops are scheduled yet.', '<a class="btn btn--teal btn--sm" href="#admin-events">Add an event</a>', 'calendar') + '</section>');
      }
      if (sec.resources && arts.length) homeSections.push('<section class="hsec">' + sectionHead('From the resource library', '<a class="link" href="#resources">Browse all guides</a>') + '<div class="arts">' + arts.map(U.articleCard).join('') + '</div></section>');
      if (sec.community) {
        const n = st.memberCount;
        homeSections.push('<section class="hsec"><div class="join panel gb"><div><h2>Join the community</h2><p>' + (n === 0 ? 'We have just opened our doors, so you could be our very first member. Join to RSVP to events, post in the community and keep your orders in one place.' : 'Join ' + U.plural(n, 'member') + ' who RSVP to events, share their wellbeing journey and keep their orders in one place.') + '</p></div>' +
          (st.me ? '<a class="btn btn--teal" href="#community">Visit the community</a>' : '<div class="join__btns"><a class="btn btn--teal" href="#signup">Create an account</a><a class="btn btn--orange" href="#community">See the community</a></div>') + '</div></section>');
      }
      return '<section class="hero"><img class="hero__blur" src="' + esc(hero) + '" alt=""><img class="hero__band" src="' + esc(hero) + '" alt="">' +
        '<div class="hero__inner"><h1>' + esc(C.headline).replace(/\n/g, '<br>') + '</h1><div class="hero__cta"><a class="btn btn--teal" href="' + esc(C.ctaPrimary.link) + '">' + esc(C.ctaPrimary.label) + '</a><a class="btn btn--orange" href="' + esc(C.ctaSecondary.link) + '">' + esc(C.ctaSecondary.label) + '</a></div></div>' +
        '<div class="features"><a class="feature panel" href="' + esc(f[0].link) + '"><span class="ring">' + ico('people3', 32) + '</span><h3>' + esc(f[0].title) + '</h3><p>' + esc(f[0].text) + '</p></a>' +
        '<article class="feature feature--market panel"><h3><a href="' + esc(f[1].link) + '">' + esc(f[1].title) + '</a></h3>' +
        (tiles ? '<div class="mini-wrap"><button class="car-btn car-btn--prev" data-dir="-1" aria-label="Previous products" hidden>' + ico('chevron-left', 18) + '</button><div class="mini" tabindex="0" role="group" aria-label="Featured products">' + tiles + '</div><button class="car-btn car-btn--next" data-dir="1" aria-label="Next products">' + ico('chevron-right', 18) + '</button></div>'
          : '<p class="feature__none">Products will appear here soon.' + (adm ? ' <a class="link" href="#admin-listings">List your first item</a>' : '') + '</p>') + '</article>' +
        '<a class="feature panel panel--orange" href="' + esc(f[2].link) + '"><span class="ring ring--orange">' + ico('lotus', 32) + '</span><h3>' + esc(f[2].title) + '</h3><p>' + esc(f[2].text) + '</p></a></div></section>' +
        (homeSections.length ? '<div class="home-sections">' + homeSections.join('') + '</div>' : '');
    },
    mount(root) {
      const sc = $('.mini', root);
      if (!sc) return;
      const prev = $('.car-btn--prev', root), next = $('.car-btn--next', root);
      const step = () => { const it = $('.mini__item', sc); return (it ? it.getBoundingClientRect().width : 120) + 12; };
      const update = () => { prev.hidden = sc.scrollLeft < 4; next.hidden = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 4; };
      prev.addEventListener('click', () => sc.scrollBy({ left: -step(), behavior: 'smooth' }));
      next.addEventListener('click', () => sc.scrollBy({ left: step(), behavior: 'smooth' }));
      sc.addEventListener('scroll', update, { passive: true });
      sc.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); sc.scrollBy({ left: step(), behavior: 'smooth' }); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); sc.scrollBy({ left: -step(), behavior: 'smooth' }); }
      });
      update();
    }
  };

  /* =========================================================== MARKETPLACE */
  const liveProducts = () => S().products.filter((p) => p.status === 'active');
  function filtered() {
    const M = UIS.market;
    let list = liveProducts().filter((p) => (!M.cat || p.category === M.cat) && p.price >= M.min && (!M.brands.length || M.brands.indexOf(p.brand) >= 0) && (!M.rating || Q.rating(p.id).avg >= M.rating) && (!M.stock || p.qty > 0));
    const by = { new: (a, b) => b.createdAt - a.createdAt, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, az: (a, b) => a.title.localeCompare(b.title) }[M.sort] || (() => 0);
    list = list.slice().sort(by);
    return list;
  }
  const gridHtml = () => {
    const list = filtered();
    if (!list.length) return U.empty(liveProducts().length ? 'No products match these filters.' : 'No products are listed yet. Please check back soon.', liveProducts().length ? '<button class="pill pill--teal" data-act="resetFilters">Reset filters</button>' : (Q.isAdmin() ? '<a class="btn btn--teal btn--sm" href="#sell">List the first item</a>' : ''), 'package');
    return list.map(U.productCard).join('');
  };
  const paintGrid = () => { const gr = $('#ui-grid'); if (gr) gr.innerHTML = gridHtml(); const c = $('#ui-count'); if (c) c.textContent = U.plural(filtered().length, 'item'); };

  Pages.marketplace = {
    nav: 'marketplace',
    title: () => 'Marketplace',
    render() {
      const M = UIS.market, st = S();
      const cats = st.settings.categories;
      const all = liveProducts();
      const top = Math.max(10, Math.ceil(Math.max.apply(null, all.map((p) => p.price).concat([10])) / 10) * 10);
      const brands = Array.from(new Set(all.map((p) => p.brand).filter(Boolean))).sort();
      return '<div class="page"><h1 class="page-title">Marketplace</h1><div class="layout layout--market"><aside class="side" aria-label="Filters">' +
        '<section class="panel"><h2 class="panel__head">Categories</h2><ul class="side-list">' + cats.map((c) => '<li><button class="side-link' + (M.cat === c ? ' is-on' : '') + '" data-act="cat" data-cat="' + esc(c) + '" aria-pressed="' + (M.cat === c) + '">' + esc(c) + '</button></li>').join('') + '</ul></section>' +
        '<section class="panel"><h2 class="panel__head">Price Range</h2><div class="range"><input id="ui-min" type="range" min="0" max="' + top + '" step="' + (top > 200 ? 10 : 5) + '" value="' + Math.min(M.min, top) + '" aria-label="Minimum price"><output id="ui-min-out" for="ui-min">' + esc(st.settings.currency) + Math.min(M.min, top) + '+</output></div></section>' +
        '<section class="panel"><details class="fold"' + (M.brands.length ? ' open' : '') + '><summary class="panel__head">Brand ' + ico('chevron-down', 16) + '</summary><div class="opts">' + (brands.length ? brands.map((b) => '<label class="check"><input type="checkbox" value="' + esc(b) + '"' + (M.brands.indexOf(b) >= 0 ? ' checked' : '') + '><span>' + esc(b) + '</span></label>').join('') : '<p class="opts__none">No brands yet.</p>') + '</div></details>' +
        '<details class="fold"' + (M.rating ? ' open' : '') + '><summary class="panel__head">Rating ' + ico('chevron-down', 16) + '</summary><div class="opts">' + [[0, 'Any rating'], [4, '4 stars & up'], [3, '3 stars & up']].map((r) => '<label class="check"><input type="radio" name="rating" value="' + r[0] + '"' + (M.rating === r[0] ? ' checked' : '') + '><span>' + r[1].replace('&', '&amp;') + '</span></label>').join('') + '</div></details>' +
        '<details class="fold"><summary class="panel__head">Availability ' + ico('chevron-down', 16) + '</summary><div class="opts"><label class="check"><input type="checkbox" id="ui-stock"' + (M.stock ? ' checked' : '') + '><span>In stock only</span></label></div></details></section>' +
        '<a class="panel side-btn side-btn--sans" href="#sell">' + ico('store', 18) + ' Sell on A to Z</a></aside>' +
        '<section aria-label="Products"><div class="toolbar"><p class="toolbar__count" id="ui-count" role="status">' + U.plural(filtered().length, 'item') + '</p>' +
        '<label class="toolbar__sort"><span>Sort by</span><select class="input input--select input--sm" id="ui-sort">' + [['new', 'Newest first'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['az', 'Name A to Z']].map((o) => '<option value="' + o[0] + '"' + (M.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label></div>' +
        '<div class="grid" id="ui-grid">' + gridHtml() + '</div></section></div></div>';
    },
    mount(root) {
      const range = $('#ui-min', root);
      range.addEventListener('input', () => { UIS.market.min = Number(range.value); $('#ui-min-out', root).textContent = S().settings.currency + range.value + '+'; paintGrid(); });
      $$('.fold input[type=checkbox][value]', root).forEach((cb) => cb.addEventListener('change', () => { UIS.market.brands = $$('.fold input[type=checkbox][value]:checked', root).map((i) => i.value); paintGrid(); }));
      $$('.fold input[type=radio]', root).forEach((r) => r.addEventListener('change', () => { UIS.market.rating = Number(r.value); paintGrid(); }));
      $('#ui-stock', root).addEventListener('change', (e) => { UIS.market.stock = e.target.checked; paintGrid(); });
      $('#ui-sort', root).addEventListener('change', (e) => { UIS.market.sort = e.target.value; paintGrid(); });
      if (UIS.flash) {
        const card = $('[data-id="' + UIS.flash + '"]', root);
        UIS.flash = null;
        if (card) { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); card.classList.add('is-flash'); setTimeout(() => card.classList.remove('is-flash'), 2200); }
      }
    }
  };
  A.cat = (el) => {
    const M = UIS.market;
    M.cat = M.cat === el.dataset.cat ? null : el.dataset.cat;
    $$('.side-link[data-act="cat"]').forEach((b) => { const on = b.dataset.cat === M.cat; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    paintGrid();
  };
  A.resetFilters = () => { UIS.market = { cat: null, min: 0, brands: [], rating: 0, sort: 'new', stock: false }; AZ.route(); };
  A.addProduct = (el) => {
    const p = Q.product(el.dataset.id);
    if (!p || p.qty < 1) return;
    AZ.cart.add('product', p.id, 1);
    U.toast(p.title + ' added to your cart');
  };

  /* =========================================================== PRODUCT PAGE */
  const factRow = (k, v) => '<div><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>';
  Pages.product = {
    nav: 'marketplace',
    title: (id) => { const p = Q.product(id); return p ? p.title : 'Product'; },
    render(id) {
      const p = Q.product(id);
      if (!p) return Pages.notfound.render('That item could not be found. It may have been removed.');
      const st = S();
      const r = Q.rating(p.id);
      const max = Math.max(1, Math.min(p.qty, p.maxPerOrder || 99));
      const out = p.qty < 1;
      const live = p.status === 'active';
      const off = p.comparePrice > p.price ? Math.round((1 - p.price / p.comparePrice) * 100) : 0;
      const related = liveProducts().filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4);
      const reviews = st.reviews.filter((x) => x.productId === p.id).slice().sort((a, b) => b.createdAt - a.createdAt);
      const mine = st.me ? reviews.find((x) => x.memberId === st.me.id) : null;
      const specs = [['Condition', p.condition], ['Brand', p.brand], ['Type', p.variant], ['Category', p.category], ['SKU', p.sku]].concat(p.specifics.map((s) => [s.k, s.v])).filter((x) => x[1]);
      const stockText = out ? '<span class="t-orange">Sold out</span>' : p.qty <= (p.lowStock || 0) ? '<span class="t-orange">Only ' + p.qty + ' left</span>' : '<span class="t-teal">In stock</span> <span class="muted">(' + p.qty + ' available)</span>';
      const sellerText = p.sellerId ? 'Sold by ' + esc(p.sellerName) : 'Sold by A to Z';
      return '<div class="page"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>' + ico('chevron-right', 14) + '<a href="#marketplace">Marketplace</a>' + ico('chevron-right', 14) + '<span>' + esc(p.category) + '</span></nav>' +
        (!live ? '<p class="notice notice--warn">' + ico('eye', 18) + ' Preview: this item is ' + (p.status === 'pending' ? 'waiting for review' : 'a draft') + ' and only you can see it.</p>' : '') +
        '<div class="pdp"><section class="pdp__gallery panel gb" aria-label="Photos"><div class="pdp__main">' + U.img(p.images[0], p.title, '', ' id="ui-pdp-main"') + '</div>' +
        (p.images.length > 1 ? '<div class="pdp__thumbs">' + p.images.map((u, i) => '<button class="thumb' + (i === 0 ? ' is-on' : '') + '" data-act="pdpThumb" data-src="' + esc(u) + '" aria-label="Show photo ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>').join('') + '</div>' : '') + '</section>' +
        '<section class="pdp__buy panel gb"><p class="pdp__brand">' + esc([p.brand, p.category].filter(Boolean).join(' \u2022 ')) + '</p><h1>' + esc(p.title) + '</h1>' +
        '<p class="pdp__rating">' + (r.n ? U.stars(r.avg, r.n) + ' <a class="link" href="#product-' + esc(p.id) + '" data-act="toReviews">' + U.plural(r.n, 'review') + '</a>' : '<span class="muted">No reviews yet</span>') + (p.sold ? ' <span class="muted">\u2022 ' + p.sold + ' sold</span>' : '') + '</p>' +
        '<p class="pdp__price">' + U.priceHtml(p) + (off ? ' ' + U.tag('Save ' + off + '%', 'orange') : '') + '</p>' +
        '<dl class="facts2">' + factRow('Condition', esc(p.condition)) + factRow('Availability', stockText) +
        factRow('Shipping', p.shipping.free ? '<span class="t-teal">Free shipping</span>' : esc(money(p.shipping.cost)) + ' shipping') +
        factRow('Dispatch', p.shipping.days ? 'Within ' + U.plural(p.shipping.days, 'business day') : 'Same day') +
        factRow('Returns', p.returns.accept ? esc(p.returns.days) + '-day returns' : 'No returns') + (p.location ? factRow('Item location', esc(p.location)) : '') + '</dl>' +
        (out || !live ? '<button class="btn btn--teal pdp__cta" disabled>' + (out ? 'Sold out' : 'Not available yet') + '</button>' :
          '<div class="pdp__buyrow"><div class="fld"><label for="ui-pdp-qty">Quantity</label><div class="stepper"><button type="button" data-step="-1" aria-label="Decrease quantity">\u2212</button><input class="input" id="ui-pdp-qty" type="number" min="1" max="' + max + '" value="1" inputmode="numeric"><button type="button" data-step="1" aria-label="Increase quantity">+</button></div></div></div>' +
          '<div class="pdp__btns"><button class="btn btn--teal" data-act="pdpAdd" data-id="' + esc(p.id) + '">Add to Cart</button><button class="btn btn--orange" data-act="pdpBuy" data-id="' + esc(p.id) + '">Buy it now</button></div>') +
        '<p class="pdp__seller">' + ico('store', 18) + '<span>' + sellerText + '</span></p></section></div>' +
        '<section class="panel gb pdp__sec"><h2 class="panel__head">Description</h2><div class="prose">' + (p.description ? U.md(p.description) : '<p class="muted">The seller has not added a description yet.</p>') + '</div></section>' +
        '<section class="panel gb pdp__sec"><h2 class="panel__head">Item specifics</h2><dl class="specs">' + specs.map((x) => '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('') + '</dl></section>' +
        '<section class="panel gb pdp__sec" id="ui-reviews"><h2 class="panel__head">Reviews' + (r.n ? ' (' + r.n + ')' : '') + '</h2><div class="prose">' +
        (reviews.length ? '<ul class="reviews">' + reviews.map((x) => '<li><div class="review__top"><strong>' + esc(x.name) + '</strong>' + U.stars(x.stars, 1) + '<span class="muted">' + esc(U.ago(x.createdAt)) + '</span>' + (st.me && (st.me.id === x.memberId || st.me.role === 'admin') ? '<button class="chip-btn chip-btn--orange" data-act="reviewDelete" data-id="' + esc(x.id) + '">Delete</button>' : '') + '</div>' + (x.text ? '<p>' + esc(x.text) + '</p>' : '') + '</li>').join('') + '</ul>' : '<p class="muted">Nobody has reviewed this item yet.</p>') +
        (live ? (st.me ? '<form class="reviewform" id="ui-review" novalidate><h3>' + (mine ? 'Update your review' : 'Write a review') + '</h3>' + AZ.forms.chips('stars', [5, 4, 3, 2, 1].map((n) => ({ value: n, label: n + ' \u2605' })), mine ? mine.stars : 5, 'Rating') + U.field({ name: 'text', label: 'Your review', type: 'textarea', rows: 3, value: mine ? mine.text : '' }) + '<button class="btn btn--teal btn--sm" type="submit">' + (mine ? 'Update review' : 'Post review') + '</button></form>'
          : '<p class="reviews__signin"><a class="link" href="#signin" data-act="signinBack" data-back="#product-' + esc(p.id) + '">Sign in</a> to write a review.</p>') : '') + '</div></section>' +
        (related.length ? '<section class="pdp__rel">' + sectionHead('More in ' + p.category) + '<div class="grid">' + related.map(U.productCard).join('') + '</div></section>' : '') + '</div>';
    },
    mount(root, id) {
      const p = Q.product(id);
      if (!p) return;
      AZ.forms.bindControls(root);
      const form = $('#ui-review', root);
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const d = U.readForm(form);
        try {
          await U.busy($('button[type=submit]', form), 'Saving\u2026', () => AZ.db.call('reviewSave', { productId: p.id, stars: d.stars, text: d.text }));
          U.toast('Thanks, your review is posted');
          AZ.route(true);
        } catch (err) { U.toast(U.errMsg(err), 'error'); }
      });
    }
  };
  A.pdpThumb = (el) => { const m = $('#ui-pdp-main'); if (m) m.src = el.dataset.src; $$('.thumb').forEach((t) => t.classList.toggle('is-on', t === el)); };
  A.toReviews = (el, e) => { e.preventDefault(); const r = $('#ui-reviews'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const pdpQty = () => Math.max(1, Math.round(Number(($('#ui-pdp-qty') || {}).value) || 1));
  A.pdpAdd = (el) => {
    const p = Q.product(el.dataset.id);
    if (!p) return;
    const max = Math.max(1, Math.min(p.qty, p.maxPerOrder || 99));
    const q = Math.min(max, pdpQty());
    AZ.cart.add('product', p.id, q);
    U.toast(U.plural(q, 'item') + ' added: ' + p.title);
  };
  A.pdpBuy = (el) => { A.pdpAdd(el); U.go('#checkout'); };
  A.reviewDelete = async (el) => {
    if (!(await U.confirmBox({ title: 'Delete this review?', text: 'This cannot be undone.' }))) return;
    try { await AZ.db.call('reviewDelete', { id: el.dataset.id }); U.toast('Review deleted'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); }
  };
  A.signinBack = (el) => { UIS.after = el.dataset.back || null; };

  /* =========================================================== EVENTS */
  const eventSide = () => {
    const cats = S().settings.eventCategories;
    return '<aside class="side" aria-label="Event navigation"><section class="panel"><h2 class="panel__head">Event Categories</h2><ul class="side-list">' +
      cats.map((c) => '<li><a class="side-link" href="#calendar" data-act="calCat" data-cat="' + esc(c.id) + '">' + esc(c.label) + '</a></li>').join('') + '<li><a class="side-link" href="#marketplace">Marketplace</a></li></ul></section>' +
      '<a class="panel side-btn" href="#upcoming">Upcoming Events</a><a class="panel side-btn" href="#calendar" data-act="calMine">My Calendar</a><button class="panel side-btn" data-act="organizer">Organizer</button></aside>';
  };
  const hostsHtml = (hosts) => '<div class="people">' + hosts.map((h) => '<div class="person">' +
    (h.imgs && h.imgs.length ? '<div class="avatars">' + h.imgs.map((u) => U.avatar(u, h.name)).join('') + '</div>' : U.avatar(h.img, h.name)) +
    '<p class="person__name">' + esc(h.name) + (h.role ? '<br>(' + esc(h.role) + ')' : '') + '</p></div>').join('') + '</div>';
  const myReg = (kind, id) => (S().myRegs || []).find((r) => r.kind === kind && r.ref === id);

  function eventDetail(e) {
    const past = e.date < S().today;
    const left = Q.left('event', e);
    const full = left === 0;
    const reg = myReg('event', e.id);
    const paid = e.ticketPrice > 0;
    let cta = '';
    if (past) cta = '<p class="notice">' + ico('info', 18) + ' This event has ended. Take a look at our <a class="link" href="#upcoming">upcoming events</a>.</p>';
    else if (full && !reg) cta = '<p class="notice notice--warn">' + ico('info', 18) + ' This event is fully booked.</p>';
    else {
      const rsvp = '<button class="cta cta--teal' + (reg ? ' is-done' : '') + '" id="ui-rsvp" data-act="' + (reg ? 'unrsvp' : 'rsvp') + '" data-kind="event" data-id="' + esc(e.id) + '" aria-pressed="' + !!reg + '"><strong>' + (reg ? 'Cancel RSVP' : 'RSVP Now') + '</strong><span>' + (reg ? 'You\u2019re on the list' : (paid ? '\u201CWellbeing Hub\u201D member' : 'Free event')) + '</span></button>';
      const ticket = '<button class="cta cta--orange" data-act="addTicket" data-id="' + esc(e.id) + '"><strong>' + (e.memberFree ? 'Purchase Non-Member Ticket' : 'Buy a ticket') + '</strong><span>' + money(e.ticketPrice) + '</span></button>';
      cta = '<div class="cta-row' + ((!paid || !e.memberFree) ? ' cta-row--one' : '') + '">' + (!paid ? rsvp : e.memberFree ? rsvp + ticket : ticket) + '</div>';
    }
    return '<article class="panel gb event"><div class="event__hero">' + (e.image ? '<img class="event__img" src="' + esc(e.image) + '" alt="">' : '') + '<div class="event__shade"></div><h2 class="event__title">' + esc(e.title) + '</h2></div>' +
      '<div class="event__body"><p class="meta">' + ico('calendar', 22) + '<span>' + esc(U.dateLong(e.date)) + ' | ' + esc(U.timeRange(e.start, e.end)) + '</span></p>' +
      (e.location ? '<p class="meta">' + ico('map-pin', 22) + '<span>' + esc(e.location) + '</span></p>' : '') +
      (e.capacity > 0 && !past ? '<p class="meta">' + ico('users', 22) + '<span>' + (full ? 'Fully booked' : U.plural(left, 'place') + ' left of ' + e.capacity) + '</span></p>' : '') +
      '<div class="event__text">' + par(e.description) + '</div>' + (e.hosts.length ? hostsHtml(e.hosts) : '') + cta +
      (!past ? '<p class="addcal">' + ico('calendar-plus', 18) + ' Add to calendar: <a class="link" href="' + gcalUrl(e, 'event') + '" target="_blank" rel="noopener noreferrer">Google</a> \u2022 <button class="link-btn" data-act="icsOne" data-kind="event" data-id="' + esc(e.id) + '">Apple / Outlook (.ics)</button></p>' : '') + '</div></article>';
  }
  Pages.events = {
    nav: 'events',
    title: () => 'Event Details',
    render() {
      const up = Q.upcomingEvents();
      const e = up.find((x) => x.featured) || up[0] || S().events.filter((x) => x.status === 'active').sort((a, b) => b.date.localeCompare(a.date))[0];
      return '<div class="page"><h1 class="page-title">Event Details</h1><div class="layout layout--event">' + eventSide() +
        (e ? eventDetail(e) : U.empty('No events are scheduled yet. Please check back soon.', Q.isAdmin() ? '<a class="btn btn--teal btn--sm" href="#admin-events">Add an event</a>' : '<a class="btn btn--teal btn--sm" href="#marketplace">Browse the marketplace</a>', 'calendar')) + '</div></div>';
    }
  };
  Pages.event = {
    nav: 'events',
    title: (id) => { const e = Q.event(id); return e ? e.title : 'Event'; },
    render(id) {
      const e = Q.event(id);
      if (!e) return Pages.notfound.render('That event could not be found.');
      return '<div class="page"><h1 class="page-title">Event Details</h1><div class="layout layout--event">' + eventSide() + (e.status !== 'active' ? '<div>' + '<p class="notice notice--warn">' + ico('eye', 18) + ' Preview: this event is ' + (e.status === 'pending' ? 'waiting for review' : 'a draft') + ' and only you can see it.</p>' + eventDetail(e) + '</div>' : eventDetail(e)) + '</div></div>';
    }
  };
  Pages.upcoming = {
    nav: 'events',
    title: () => 'Upcoming Events',
    render() {
      const cats = S().settings.eventCategories;
      let list = Q.upcomingEvents();
      if (UIS.evCat) list = list.filter((e) => e.category === UIS.evCat);
      return '<div class="page"><h1 class="page-title">Upcoming Events</h1><div class="layout layout--event"><aside class="side" aria-label="Event filters"><section class="panel"><h2 class="panel__head">Event Categories</h2><ul class="side-list">' +
        '<li><button class="side-link' + (!UIS.evCat ? ' is-on' : '') + '" data-act="evCat" data-cat="">All events</button></li>' +
        cats.map((c) => '<li><button class="side-link' + (UIS.evCat === c.id ? ' is-on' : '') + '" data-act="evCat" data-cat="' + esc(c.id) + '">' + esc(c.label) + '</button></li>').join('') + '</ul></section>' +
        '<a class="panel side-btn" href="#calendar">Community Calendar</a><a class="panel side-btn" href="#host">' + ico('plus', 16) + ' Host an event</a></aside>' +
        '<section class="evlist" aria-label="Upcoming events">' + (list.length ? list.map(U.eventCard).join('') : U.empty(UIS.evCat ? 'No upcoming events in this category.' : 'No events are scheduled yet. Please check back soon.', UIS.evCat ? '<button class="pill pill--teal" data-act="evCat" data-cat="">Show all events</button>' : '', 'calendar')) + '</section></div></div>';
    }
  };
  A.evCat = (el) => { UIS.evCat = el.dataset.cat || null; AZ.route(true); };
  A.organizer = () => {
    const me = S().me;
    U.openModal({ title: 'Organizer', body: '<p>Events are hosted by our community team and by members like you.</p><p>' + (me ? 'Have an event in mind? Send it to us and we will review it.' : 'Create a free account to suggest your own event.') + '</p>' +
      '<div class="modal__actions"><button class="btn btn--sm btn--ghost" data-act="closeModal">Close</button><a class="btn btn--sm btn--teal" href="' + (me ? '#host' : '#signup') + '" data-act="closeModal" data-autofocus>' + (me ? 'Host an event' : 'Create an account') + '</a></div>' });
  };
  A.addTicket = (el) => {
    const e = Q.event(el.dataset.id);
    if (!e) return;
    AZ.cart.add('event', e.id, 1);
    U.toast('Ticket for ' + e.title + ' added to your cart');
  };
  A.rsvp = async (el) => {
    if (!S().me) { needSignIn('#' + el.dataset.kind + '-' + el.dataset.id, 'Please sign in to RSVP.'); return; }
    try {
      await U.busy(el, null, () => AZ.db.call('register', { kind: el.dataset.kind, ref: el.dataset.id }));
      U.toast('RSVP confirmed. See you there!');
      AZ.route(true);
    } catch (err) { U.toast(U.errMsg(err), 'error'); }
  };
  A.unrsvp = async (el) => {
    try { await AZ.db.call('unregister', { kind: el.dataset.kind, ref: el.dataset.id }); U.toast('RSVP cancelled'); AZ.route(true); } catch (err) { U.toast(U.errMsg(err), 'error'); }
  };

  /* calendar links */
  const stamp = (d, t) => d.replace(/-/g, '') + 'T' + (t || '09:00').replace(':', '') + '00';
  function gcalUrl(it, kind) {
    const title = it.title, date = it.date, start = it.start, end = it.end || it.start;
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + stamp(date, start) + '/' + stamp(date, end) + '&details=' + encodeURIComponent((it.description || it.blurb || '').slice(0, 400)) + (it.location ? '&location=' + encodeURIComponent(it.location) : '');
  }
  const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function buildICS(list) {
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A to Z Wellbeing Hub//EN', 'CALSCALE:GREGORIAN'];
    list.forEach((it) => lines.push('BEGIN:VEVENT', 'UID:' + it.kind + '-' + it.id + '@atoz', 'DTSTAMP:' + now, 'DTSTART:' + stamp(it.date, it.start), 'DTEND:' + stamp(it.date, it.end || it.start), 'SUMMARY:' + icsEsc(it.title), 'DESCRIPTION:' + icsEsc((it.description || it.blurb || '').slice(0, 500)), it.location ? 'LOCATION:' + icsEsc(it.location) : 'X-A2Z:1', 'END:VEVENT'));
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  function icsModal(list, title) {
    U.openModal({ title: title || 'Sync Calendar', wide: true, body: '<p>Copy this calendar file, save it as <strong>wellbeing-hub.ics</strong>, then import it into Google Calendar, Apple Calendar or Outlook.</p><textarea class="ics" id="ui-ics" rows="9" readonly aria-label="Calendar file contents">' + esc(buildICS(list)) + '</textarea><div class="modal__actions"><button class="btn btn--teal btn--sm" data-act="copyIcs" data-autofocus>Copy calendar file</button></div>' });
  }
  A.copyIcs = async () => { const ta = $('#ui-ics'); if (await U.copyText(ta.value)) U.toast('Calendar file copied'); else { ta.focus(); ta.select(); U.toast('Press Ctrl+C (Cmd+C on a Mac) to copy.'); } };
  A.icsOne = (el) => {
    const it = el.dataset.kind === 'event' ? Q.event(el.dataset.id) : Q.workshop(el.dataset.id);
    if (it) icsModal([{ id: it.id, kind: el.dataset.kind, title: it.title, date: it.date, start: it.start, end: it.end, description: it.description, location: it.location }], 'Add to calendar');
  };

  /* =========================================================== WORKSHOPS */
  const wsList = () => {
    let list = Q.upcomingWorkshops();
    if (UIS.wsCat) list = list.filter((w) => w.category === UIS.wsCat);
    if (!list.length) return U.empty(UIS.wsCat ? 'No ' + esc(UIS.wsCat) + ' workshops are scheduled yet.' : 'No workshops are scheduled yet. Please check back soon.', UIS.wsCat ? '<button class="pill pill--teal" data-act="wsReset">Show all workshops</button>' : (Q.isAdmin() ? '<a class="btn btn--teal btn--sm" href="#admin-workshops">Add a workshop</a>' : ''), 'calendar-days');
    return list.map(U.workshopCard).join('');
  };
  Pages.workshops = {
    nav: 'workshops',
    title: () => 'Workshops',
    render() {
      const cats = S().settings.workshopCategories;
      return '<div class="page"><h1 class="page-title">Workshop Catalog</h1><div class="layout layout--ws"><aside class="side" aria-label="Workshop navigation"><section class="panel"><h2 class="panel__head">Workshop Categories</h2><ul class="side-list">' +
        cats.map((c) => '<li><button class="side-link' + (UIS.wsCat === c ? ' is-on' : '') + '" data-act="wsCat" data-cat="' + esc(c) + '" aria-pressed="' + (UIS.wsCat === c) + '">' + esc(c) + '</button></li>').join('') + '</ul></section>' +
        '<button class="panel side-btn side-btn--sans" data-act="wsReset">Upcoming Workshops</button><button class="panel side-btn side-btn--sans" data-act="bookings">My Bookings</button><button class="panel side-btn side-btn--sans" data-act="instructors">Instructors</button></aside>' +
        '<section class="ws-list" id="ui-ws" aria-label="Workshops">' + wsList() + '</section></div></div>';
    }
  };
  A.wsCat = (el) => {
    UIS.wsCat = UIS.wsCat === el.dataset.cat ? null : el.dataset.cat;
    $$('.side-link[data-act="wsCat"]').forEach((b) => { const on = b.dataset.cat === UIS.wsCat; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    $('#ui-ws').innerHTML = wsList();
  };
  A.wsReset = () => {
    UIS.wsCat = null;
    $$('.side-link[data-act="wsCat"]').forEach((b) => { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); });
    const l = $('#ui-ws'); if (l) l.innerHTML = wsList();
  };
  A.bookings = () => { if (!S().me) { needSignIn('#account', 'Please sign in to see your bookings.'); return; } AZ.accountTab = 'bookings'; U.go('#account'); };
  A.instructors = () => {
    const seen = new Set(), rows = [];
    S().workshops.filter((w) => w.status === 'active').forEach((w) => { if (!seen.has(w.host)) { seen.add(w.host); rows.push('<li>' + U.avatar(w.hostImg, w.host) + '<span>' + esc(w.host) + '<small>' + esc(w.title) + '</small></span></li>'); } });
    S().events.filter((e) => e.status === 'active').forEach((e) => e.hosts.forEach((h) => { if (!seen.has(h.name)) { seen.add(h.name); rows.push('<li>' + U.avatar(h.img, h.name) + '<span>' + esc(h.name) + '<small>' + esc(h.role || e.title) + '</small></span></li>'); } }));
    U.openModal({ title: 'Instructors', body: rows.length ? '<ul class="list">' + rows.join('') + '</ul>' : '<p>Our instructors will be listed here soon.</p>' });
  };

  Pages.workshop = {
    nav: 'workshops',
    title: (id) => { const w = Q.workshop(id); return w ? w.title : 'Workshop'; },
    render(id) {
      const w = Q.workshop(id);
      if (!w) return Pages.notfound.render('That workshop could not be found.');
      const past = w.date < S().today, left = Q.left('workshop', w), full = left === 0, reg = myReg('workshop', w.id), free = !(w.price > 0);
      let cta;
      if (past) cta = '<p class="notice">' + ico('info', 18) + ' This workshop has ended. See the <a class="link" href="#workshops">workshop catalog</a> for what is next.</p>';
      else if (full && !reg) cta = '<p class="notice notice--warn">' + ico('info', 18) + ' This workshop is fully booked.</p>';
      else if (free) cta = '<div class="cta-row cta-row--one"><button class="cta cta--teal' + (reg ? ' is-done' : '') + '" data-act="' + (reg ? 'unrsvp' : 'rsvp') + '" data-kind="workshop" data-id="' + esc(w.id) + '"><strong>' + (reg ? 'Cancel my place' : 'Reserve my place') + '</strong><span>' + (reg ? 'You\u2019re on the list' : 'Free workshop') + '</span></button></div>';
      else cta = '<div class="cta-row cta-row--one"><button class="cta cta--orange" data-act="addWorkshop" data-id="' + esc(w.id) + '"><strong>Book this workshop</strong><span>' + money(w.price) + ' per place</span></button></div>';
      return '<div class="page"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>' + ico('chevron-right', 14) + '<a href="#workshops">Workshops</a>' + ico('chevron-right', 14) + '<span>' + esc(w.category) + '</span></nav>' +
        (w.status !== 'active' ? '<p class="notice notice--warn">' + ico('eye', 18) + ' Preview: this workshop is a draft and only you can see it.</p>' : '') +
        '<article class="panel gb wsd"><div class="wsd__media">' + U.img(w.image, w.title) + '</div><div class="wsd__body"><p>' + U.tag(w.category, 'orange') + '</p><h1>' + esc(w.title) + '</h1>' +
        '<p class="meta">' + U.avatar(w.hostImg, w.host) + '<span>Led by <strong>' + esc(w.host) + '</strong></span></p>' +
        '<p class="meta">' + ico('calendar', 22) + '<span>' + esc(U.dateLong(w.date)) + ' | ' + esc(U.timeRange(w.start, w.end)) + '</span></p>' +
        '<p class="meta">' + ico('clock', 22) + '<span>' + esc(U.duration(w.start, w.end)) + '</span></p>' +
        '<p class="meta">' + ico('tag', 22) + '<span>' + (free ? 'Free' : money(w.price) + ' per place') + '</span></p>' +
        (w.capacity > 0 && !past ? '<p class="meta">' + ico('users', 22) + '<span>' + (full ? 'Fully booked' : U.plural(left, 'place') + ' left of ' + w.capacity) + '</span></p>' : '') +
        '<div class="event__text">' + par(w.description) + '</div>' + cta +
        (!past ? '<p class="addcal">' + ico('calendar-plus', 18) + ' Add to calendar: <a class="link" href="' + gcalUrl(w, 'workshop') + '" target="_blank" rel="noopener noreferrer">Google</a> \u2022 <button class="link-btn" data-act="icsOne" data-kind="workshop" data-id="' + esc(w.id) + '">Apple / Outlook (.ics)</button></p>' : '') + '</div></article></div>';
    }
  };
  A.addWorkshop = (el) => {
    const w = Q.workshop(el.dataset.id);
    if (!w) return;
    AZ.cart.add('workshop', w.id, 1);
    U.toast(w.title + ' added to your cart');
  };

  /* =========================================================== CALENDAR */
  function calItems() {
    const out = [];
    S().events.filter((e) => e.status === 'active').forEach((e) => out.push({ id: e.id, kind: 'event', cat: e.category, tone: Q.eventTone(e.category), chip: e.shortTitle || e.title, title: e.title, host: (e.hosts[0] || {}).name || '', date: e.date, start: e.start, end: e.end, description: e.description, location: e.location, href: '#event-' + e.id }));
    S().workshops.filter((w) => w.status === 'active').forEach((w) => out.push({ id: w.id, kind: 'workshop', cat: 'workshops', tone: 'orange', chip: w.title, title: w.title, host: w.host, date: w.date, start: w.start, end: w.end, description: w.description, location: '', href: '#workshop-' + w.id }));
    return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  }
  const calCats = () => { const c = S().settings.eventCategories.map((x) => ({ id: x.id, label: x.label })); if (!c.some((x) => x.id === 'workshops')) c.push({ id: 'workshops', label: 'Workshops' }); return c; };
  const catOn = (id) => UIS.cal.cats[id] !== false;
  const visibleCal = () => {
    const mine = new Set((S().myRegs || []).map((r) => r.kind + ':' + r.ref));
    return calItems().filter((it) => catOn(it.cat) && (!UIS.cal.mine || mine.has(it.kind + ':' + it.id)));
  };
  function calInit() {
    const c = UIS.cal;
    if (c.y == null) { const d = U.parseYmd(S().today); c.y = d.getFullYear(); c.m = d.getMonth(); }
    if (!c.sel) c.sel = S().today;
  }
  function calPanel() {
    calInit();
    const c = UIS.cal;
    const items = visibleCal();
    const byDay = {};
    items.forEach((it) => { (byDay[it.date] = byDay[it.date] || []).push(it); });
    const first = new Date(c.y, c.m, 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const days = new Date(c.y, c.m + 1, 0).getDate();
    const total = Math.ceil((lead + days) / 7) * 7;
    let cells = '';
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d) => { cells += '<div class="cal__dow" aria-hidden="true">' + d + '</div>'; });
    for (let i = 0; i < total; i++) {
      const dn = i - lead + 1;
      if (dn < 1 || dn > days) { cells += '<div class="cell cell--blank" aria-hidden="true"></div>'; continue; }
      const key = c.y + '-' + U.pad(c.m + 1) + '-' + U.pad(dn);
      const list = byDay[key] || [];
      const chips = list.slice(0, 2).map((it) => '<span class="chip chip--' + it.tone + '">' + esc(it.chip) + '</span>').join('') + (list.length > 2 ? '<span class="chip chip--more">+' + (list.length - 2) + ' more</span>' : '');
      const label = U.dateShort(key) + (list.length ? ': ' + list.map((x) => x.title).join(', ') : '');
      cells += '<button class="cell' + (c.sel === key ? ' is-sel' : '') + (key === S().today ? ' is-today' : '') + '" data-act="day" data-date="' + key + '" aria-label="' + esc(label) + '" aria-pressed="' + (c.sel === key) + '"><span class="cell__n">' + dn + '</span>' + chips + '</button>';
    }
    return '<div class="cal__head"><button class="iconbtn" data-act="calPrev" aria-label="Previous month">' + ico('chevron-left', 22) + '</button><h2 aria-live="polite">' + U.MONTHS[c.m] + ' ' + c.y + '</h2><button class="iconbtn" data-act="calNext" aria-label="Next month">' + ico('chevron-right', 22) + '</button><button class="chip-btn" data-act="calToday">Today</button></div>' +
      '<div class="cal__grid">' + cells + '</div>' + calDetail(byDay[c.sel] || []);
  }
  function calDetail(list) {
    const sel = UIS.cal.sel;
    const head = U.dateLong(sel);
    if (!list.length) return '<div class="cal-detail panel" aria-live="polite"><div><h3>' + esc(head) + ' \u2022 No events</h3><p class="cal-detail__meta">Nothing scheduled</p><p>Pick a day with an event to see the details.</p></div></div>';
    const it = list[0];
    return '<div class="cal-detail panel" aria-live="polite"><div><h3>' + esc(U.dateShort(sel)) + ' \u2022 ' + esc(it.title) + '</h3><p class="cal-detail__meta">' + esc((it.host ? it.host + ' | ' : '') + U.timeRange(it.start, it.end)) + '</p><p>' + esc((it.description || '').slice(0, 220)) + (it.description && it.description.length > 220 ? '\u2026' : '') + '</p>' +
      (list.length > 1 ? '<p class="cal-detail__more">Also on this day: ' + list.slice(1).map((x) => '<a class="link" href="' + x.href + '">' + esc(x.title) + '</a>').join(', ') + '</p>' : '') + '</div>' +
      '<a class="btn btn--teal btn--sm" href="' + it.href + '">RSVP / Add to Calendar</a></div>';
  }
  const paintCal = () => { const p = $('#ui-cal'); if (p) p.innerHTML = calPanel(); };
  const allCalOn = () => calCats().every((c) => catOn(c.id));

  Pages.calendar = {
    nav: 'events',
    title: () => 'Community Calendar',
    render() {
      const row = (id, label, checked) => '<li><label class="check"><input type="checkbox" data-calcat="' + esc(id) + '"' + (checked ? ' checked' : '') + '><span>' + esc(label) + '</span></label></li>';
      return '<div class="page"><h1 class="page-title">Community Calendar</h1><div class="layout layout--cal"><aside class="panel cal-side"><h2 class="panel__head">Categories</h2><ul class="checks">' + row('all', 'All Events', allCalOn()) +
        calCats().map((c) => row(c.id, c.label, catOn(c.id))).join('') + (S().me ? '<li><label class="check"><input type="checkbox" id="ui-mine"' + (UIS.cal.mine ? ' checked' : '') + '><span>Only my bookings</span></label></li>' : '') +
        '</ul><button class="btn-outline" data-act="sync">Sync Calendar</button></aside><section class="panel gb cal" id="ui-cal" aria-label="Calendar">' + calPanel() + '</section></div></div>';
    },
    mount(root) {
      $$('input[data-calcat]', root).forEach((cb) => cb.addEventListener('change', () => {
        const id = cb.dataset.calcat;
        if (id === 'all') calCats().forEach((c) => { UIS.cal.cats[c.id] = cb.checked; }); else UIS.cal.cats[id] = cb.checked;
        $$('input[data-calcat]', root).forEach((o) => { o.checked = o.dataset.calcat === 'all' ? allCalOn() : catOn(o.dataset.calcat); });
        paintCal();
      }));
      const mine = $('#ui-mine', root);
      if (mine) mine.addEventListener('change', () => { UIS.cal.mine = mine.checked; paintCal(); });
    }
  };
  A.calCat = (el) => { calCats().forEach((c) => { UIS.cal.cats[c.id] = c.id === el.dataset.cat; }); UIS.cal.mine = false; const f = calItems().find((it) => it.cat === el.dataset.cat && it.date >= S().today); if (f) { const d = U.parseYmd(f.date); UIS.cal.y = d.getFullYear(); UIS.cal.m = d.getMonth(); UIS.cal.sel = f.date; } };
  A.calMine = () => { UIS.cal.mine = !!S().me; calCats().forEach((c) => { UIS.cal.cats[c.id] = true; }); if (!S().me) { UIS.after = '#calendar'; } };
  A.day = (el) => { UIS.cal.sel = el.dataset.date; paintCal(); const again = $('.cell[data-date="' + UIS.cal.sel + '"]'); if (again) again.focus({ preventScroll: true }); };
  const shiftMonth = (n) => { calInit(); const d = new Date(UIS.cal.y, UIS.cal.m + n, 1); UIS.cal.y = d.getFullYear(); UIS.cal.m = d.getMonth(); UIS.cal.sel = U.ymd(d); paintCal(); };
  A.calPrev = () => shiftMonth(-1);
  A.calNext = () => shiftMonth(1);
  A.calToday = () => { const d = U.parseYmd(S().today); UIS.cal.y = d.getFullYear(); UIS.cal.m = d.getMonth(); UIS.cal.sel = S().today; paintCal(); };
  A.sync = () => icsModal(visibleCal().filter((it) => it.date >= S().today));

  /* =========================================================== OFFERS */
  Pages.offers = {
    nav: 'offers',
    title: () => 'Offers',
    render() {
      const list = Q.liveOffers().filter((o) => o.public);
      return '<div class="page"><h1 class="page-title">Offers &amp; Discounts</h1>' +
        (list.length ? '<p class="lead">Copy a code, add something lovely to your cart and enter it at checkout. Offers without a code are applied for you.</p><div class="offers offers--page">' + list.map(U.offerCard).join('') + '</div>'
          : U.empty('There are no offers on right now. Check back soon, or browse the marketplace.', '<a class="btn btn--teal btn--sm" href="#marketplace">Browse Marketplace</a>' + (Q.isAdmin() ? ' <a class="btn btn--orange btn--sm" href="#admin-offers">Create an offer</a>' : ''), 'gift')) +
        '<section class="panel gb how"><h2 class="panel__head">How offers work</h2><ol><li>Add items to your cart.</li><li>Enter your code in the box on the cart page.</li><li>We apply the best single offer to your order, then work out postage and tax.</li></ol></section></div>';
    }
  };
  A.copyCode = async (el) => { if (await U.copyText(el.dataset.code)) U.toast('Code ' + el.dataset.code + ' copied'); else U.toast('Select the code and copy it with Ctrl+C.'); };
  A.useCode = (el) => { AZ.cart.setCode(el.dataset.code); U.toast('Code ' + el.dataset.code + ' will be applied in your cart'); };
})(typeof window !== 'undefined' ? window : globalThis);
