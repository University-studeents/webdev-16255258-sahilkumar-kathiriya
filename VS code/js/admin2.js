/* A to Z admin dashboard, part 2: guides, community groups, home page, about page, FAQ, policies and settings. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, money, Q } = U;
  const A = (AZ.actions = AZ.actions || {});
  const Admin = AZ.admin;
  const H = Admin.helpers;
  const { head, tabs, curTab, rep, rowTpl, bindRep, flat, back, linkList, linkField } = H;
  const S = () => AZ.db.state;
  const call = (a, p) => AZ.db.call(a, p);
  const refresh = () => AZ.route(true);
  const fail = (e) => U.toast(U.errMsg(e), 'error');
  const clone = U.clone;
  const UIS = AZ.uiState;
  const F = () => AZ.forms;
  const sec = (n, t, body, sub) => F().sec(n, t, body, sub);
  const errBox = (form, msg) => { let b = $('.formerr', form); if (!b) { b = document.createElement('p'); b.className = 'formerr'; b.setAttribute('role', 'alert'); form.prepend(b); } b.textContent = msg; b.hidden = !msg; if (msg) b.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const chip = (cls, label) => '<span class="status status--' + cls + '">' + esc(label) + '</span>';
  const saveBar = (viewHref, label) => '<div class="savebar"><button class="btn btn--teal" type="submit">' + esc(label || 'Save changes') + '</button>' + (viewHref ? '<a class="btn btn--ghost" href="' + viewHref + '">' + ico('external-link', 16) + ' View page</a>' : '') + '</div>';

  /* a submit handler: collect(form) returns what to send; run(value) does the call */
  function wire(form, collect, run, done) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      U.clearErrs(form);
      errBox(form, '');
      let value;
      try { value = collect(form); } catch (err) { if (err.field) U.setErr(form, err.field, err.message); errBox(form, err.message); return; }
      try { await U.busy($('button[type=submit]', form), 'Saving…', () => run(value)); U.toast(done); } catch (err) { errBox(form, U.errMsg(err)); }
    });
  }
  const contentSave = (key) => (value) => call('contentSave', { key, value });
  const bad = (msg, field) => { const e = new Error(msg); e.field = field; return e; };

  /* =========================================================== GUIDES */
  Admin.register({
    id: 'articles', label: 'Guides', icon: 'book-open',
    render(rest) {
      const st = S();
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        if (rest !== 'new' && !st.articles.some((x) => x.id === rest.slice(5))) return head('Guide not found', '', back('#admin-articles', 'All guides')) + '<p class="notice notice--warn">That guide could not be found.</p>';
        return head(rest === 'new' ? 'Write a guide' : 'Edit guide', 'Guides appear in the Resources section.', back('#admin-articles', 'All guides')) + '<div id="ui-admin-form"></div>';
      }
      const list = st.articles.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
      return head('Guides', 'Articles and practices for the Resources section.', '<a class="btn btn--teal" href="#admin-articles-new">' + ico('plus', 18) + ' Write a guide</a>') +
        (list.length ? '<div class="tablewrap panel gb"><table class="atable"><thead><tr><th class="atable__img"><span class="sr-only">Cover</span></th><th>Guide</th><th>Date</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          list.map((a) => '<tr data-id="' + esc(a.id) + '"><td class="atable__img">' + U.img(a.cover, a.title) + '</td><td data-label="Guide"><strong><a class="link" href="#article-' + esc(a.id) + '">' + esc(a.title) + '</a></strong><small>' + esc(a.category) + ' • ' + esc(a.author) + '</small></td><td data-label="Date">' + esc(U.dateCart(a.date)) + '</td>' +
            '<td data-label="Status"><select class="input input--select input--sm" data-inline="status" aria-label="Status"><option value="active"' + (a.status === 'active' ? ' selected' : '') + '>Published</option><option value="draft"' + (a.status === 'draft' ? ' selected' : '') + '>Draft</option></select></td>' +
            '<td class="atable__acts"><div class="rowacts"><a class="chip-btn" href="#admin-articles-edit-' + esc(a.id) + '">Edit</a><button class="chip-btn chip-btn--orange" data-act="adDelete" data-col="articles" data-id="' + esc(a.id) + '" data-label="' + esc(a.title) + '">Delete</button></div></td></tr>').join('') + '</tbody></table></div>'
          : U.empty('No guides yet. Share a practice, a recipe or a story and it will appear in Resources.', '<a class="btn btn--teal btn--sm" href="#admin-articles-new">' + ico('plus', 16) + ' Write your first guide</a>', 'book-open'));
    },
    mount(root, rest) {
      if (rest === 'new' || rest.indexOf('edit-') === 0) {
        const host = $('#ui-admin-form', root);
        if (!host) return;
        const a = rest === 'new' ? null : S().articles.find((x) => x.id === rest.slice(5));
        F().articleForm(host, { article: a, mode: 'admin', onSaved: () => U.go('#admin-articles'), onCancel: () => U.go('#admin-articles') });
        return;
      }
      root.addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-inline="status"]');
        if (!sel) return;
        try { await call('setStatus', { collection: 'articles', id: sel.closest('tr').dataset.id, status: sel.value }); U.toast(sel.value === 'active' ? 'Published' : 'Moved to drafts'); } catch (err) { fail(err); refresh(); }
      });
    }
  });

  /* =========================================================== COMMUNITY GROUPS */
  Admin.register({
    id: 'groups', label: 'Community', icon: 'message-circle',
    render() {
      const st = S();
      const gname = (id) => { const x = st.groups.find((y) => y.id === id); return x ? x.name : 'Everyone'; };
      return head('Community', 'Groups members can join, and the posts they share.', '<button class="btn btn--teal" data-act="adGroupEdit">' + ico('plus', 18) + ' New group</button>') +
        (st.groups.length ? '<div class="tablewrap panel gb"><table class="atable"><thead><tr><th>Group</th><th>Members</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          st.groups.map((x) => '<tr><td data-label="Group"><strong>' + esc(x.name) + '</strong><small>' + esc(x.description) + '</small></td><td data-label="Members">' + x.members + '</td><td class="atable__acts"><div class="rowacts"><button class="chip-btn" data-act="adGroupEdit" data-id="' + esc(x.id) + '">Edit</button><button class="chip-btn chip-btn--orange" data-act="adDelete" data-col="groups" data-id="' + esc(x.id) + '" data-label="' + esc(x.name) + '">Delete</button></div></td></tr>').join('') + '</tbody></table></div>'
          : U.empty('No groups yet. Groups give your members places to chat about what they care about.', '<button class="btn btn--teal btn--sm" data-act="adGroupEdit">' + ico('plus', 16) + ' Create a group</button>', 'message-circle')) +
        '<h2 class="adsub">Recent posts</h2>' +
        (st.posts.length ? '<ul class="adlist panel gb">' + st.posts.slice(0, 20).map((p) => '<li class="adlist__row"><div><strong>' + esc(p.name) + '</strong> ' + U.tag(gname(p.groupId), 'teal') + '<small>' + esc(U.ago(p.createdAt)) + '</small><p>' + esc(p.text.length > 160 ? p.text.slice(0, 160) + '…' : p.text) + '</p></div><button class="chip-btn chip-btn--orange" data-act="postDelete" data-id="' + esc(p.id) + '">Delete</button></li>').join('') + '</ul>' : '<p class="muted">No posts yet. Posts from your members will show here so you can keep the community friendly.</p>');
    }
  });
  A.adGroupEdit = (el) => {
    const x = el.dataset.id ? S().groups.find((y) => y.id === el.dataset.id) : null;
    const box = U.openModal({ title: x ? 'Edit group' : 'New group', body: '<form id="ui-group" novalidate>' + U.field({ name: 'name', label: 'Group name', required: true, value: x ? x.name : '', attrs: 'maxlength="40" data-autofocus' }) + U.field({ name: 'description', label: 'Short description', type: 'textarea', rows: 3, value: x ? x.description : '', attrs: 'maxlength="200"' }) + '<div class="modal__actions"><button type="button" class="btn btn--sm btn--ghost" data-act="closeModal">Cancel</button><button class="btn btn--sm btn--teal" type="submit">Save group</button></div></form>' });
    const f = $('#ui-group', box);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = U.readForm(f);
      if (!U.setErr(f, 'name', d.name.trim().length >= 2 ? '' : 'Give the group a name.')) return;
      try { await call('save', { collection: 'groups', doc: { id: x ? x.id : undefined, name: d.name, description: d.description } }); U.closeModal(); U.toast('Group saved'); refresh(); } catch (err) { fail(err); }
    });
  };

  /* =========================================================== HOME PAGE */
  Admin.register({
    id: 'home', label: 'Home page', icon: 'house',
    render() {
      const C = S().content.home, f = C.features;
      const feat = (i, hint) => sec(i + 2, 'Feature card ' + (i + 1), '<div class="grid2">' + U.field({ name: 'f' + i + 'Title', label: 'Title', value: f[i].title }) + linkField('f' + i + 'Link', 'Opens when clicked', f[i].link) + '</div>' + U.field({ name: 'f' + i + 'Text', label: 'Description', type: 'textarea', rows: 2, value: f[i].text, hint: hint }));
      return head('Home page', 'Change the words, the picture and the sections visitors see first.', '<a class="btn btn--ghost btn--sm" href="#home">' + ico('external-link', 16) + ' View page</a>') +
        '<form class="edform" id="ui-ed-home" novalidate>' + linkList() +
        sec(1, 'Hero banner',
          U.field({ name: 'headline', label: 'Headline', type: 'textarea', rows: 3, value: C.headline, hint: 'Press Enter to start a new line.' }) +
          F().imageField('heroImage', 'Banner picture', C.heroImage, { hint: 'A wide picture works best. Leave it empty to use the picture that comes with the site.', max: 1800 }) +
          '<div class="grid2"><div>' + U.field({ name: 'cta1Label', label: 'First button text', value: C.ctaPrimary.label }) + linkField('cta1Link', 'First button opens', C.ctaPrimary.link) + '</div><div>' + U.field({ name: 'cta2Label', label: 'Second button text', value: C.ctaSecondary.label }) + linkField('cta2Link', 'Second button opens', C.ctaSecondary.link) + '</div></div>') +
        feat(0, '') + feat(1, 'This card shows your featured products. The description is not displayed here, but you can still keep it for your own notes.') + feat(2, '') +
        sec(5, 'Sections on the home page', '<div class="switches">' +
          U.field({ name: 'secOffers', label: 'Offers and discounts', type: 'checkbox', value: C.sections.offers, hint: 'Shows your live public offers.' }) +
          U.field({ name: 'secEvents', label: 'Coming up (events and workshops)', type: 'checkbox', value: C.sections.events }) +
          U.field({ name: 'secResources', label: 'Resource library', type: 'checkbox', value: C.sections.resources }) +
          U.field({ name: 'secCommunity', label: 'Join the community', type: 'checkbox', value: C.sections.community }) + '</div>') +
        saveBar('#home') + '</form>';
    },
    mount(root) {
      const form = $('#ui-ed-home', root);
      F().bindImageFields(form);
      wire(form, (frm) => {
        const d = flat(frm);
        if (!String(d.headline).trim()) throw bad('Write a headline for the top of the page.', 'headline');
        return {
          headline: d.headline, heroImage: d.heroImage,
          ctaPrimary: { label: d.cta1Label, link: d.cta1Link }, ctaSecondary: { label: d.cta2Label, link: d.cta2Link },
          features: [0, 1, 2].map((i) => ({ title: d['f' + i + 'Title'], text: d['f' + i + 'Text'], link: d['f' + i + 'Link'] })),
          sections: { offers: d.secOffers, events: d.secEvents, resources: d.secResources, community: d.secCommunity }
        };
      }, contentSave('home'), 'Home page saved');
    }
  });

  /* =========================================================== ABOUT PAGE */
  const valueRow = (v) => rowTpl('<input class="input" name="v-title" placeholder="Title" aria-label="Title" value="' + esc(v.title) + '"><input class="input" name="v-text" placeholder="One short sentence" aria-label="Description" value="' + esc(v.text) + '">');
  Admin.register({
    id: 'about', label: 'About page', icon: 'info',
    render() {
      const a = S().content.about;
      return head('About page', 'Tell visitors who you are and what you stand for.', '<a class="btn btn--ghost btn--sm" href="#about">' + ico('external-link', 16) + ' View page</a>') +
        '<form class="edform" id="ui-ed-about" novalidate>' +
        sec(1, 'Introduction', U.field({ name: 'heading', label: 'Page heading', value: a.heading }) + U.field({ name: 'intro', label: 'Introduction', type: 'textarea', rows: 3, value: a.intro, hint: 'One or two sentences shown under the heading.' })) +
        sec(2, 'Your story', '<div class="fld">' + F().mdToolbar() + U.field({ name: 'body', label: 'Main text', type: 'textarea', rows: 10, value: a.body, hint: 'Leave a blank line between paragraphs. Use ## for a heading and - for a list.' }).replace('<div class="fld ">', '<div class="fld fld--bare">') + '</div>') +
        sec(3, 'What you stand for', rep('values', a.values.map(valueRow), valueRow({ title: '', text: '' }), 'Add a value'), 'Up to 8 short points shown as cards.') +
        saveBar('#about') + '</form>';
    },
    mount(root) {
      const form = $('#ui-ed-about', root);
      bindRep(form); F().bindControls(form);
      wire(form, (frm) => {
        const d = flat(frm);
        return { heading: d.heading, intro: d.intro, body: d.body, values: $$('[data-rep="values"] .rep__row', frm).map((r) => ({ title: $('[name="v-title"]', r).value, text: $('[name="v-text"]', r).value })) };
      }, contentSave('about'), 'About page saved');
    }
  });

  /* =========================================================== FAQ */
  const faqRow = (x) => rowTpl('<input class="input" name="faq-q" placeholder="Question" aria-label="Question" value="' + esc(x.q) + '"><textarea class="input input--area" name="faq-a" rows="3" placeholder="Answer" aria-label="Answer">' + esc(x.a) + '</textarea>');
  Admin.register({
    id: 'faq', label: 'FAQ', icon: 'circle-help',
    render() {
      const list = S().content.faq;
      return head('Frequently asked questions', 'Answer the questions customers ask most. Use the arrows to change the order.', '<a class="btn btn--ghost btn--sm" href="#faq">' + ico('external-link', 16) + ' View page</a>') +
        '<form class="edform" id="ui-ed-faq" novalidate>' + sec(1, 'Questions and answers', rep('faq', list.map(faqRow), faqRow({ q: '', a: '' }), 'Add a question')) + saveBar('#faq') + '</form>';
    },
    mount(root) {
      const form = $('#ui-ed-faq', root);
      bindRep(form);
      wire(form, (frm) => $$('[data-rep="faq"] .rep__row', frm).map((r) => ({ q: $('[name="faq-q"]', r).value, a: $('[name="faq-a"]', r).value })).filter((x) => x.q.trim() && x.a.trim()), contentSave('faq'), 'FAQ saved');
    }
  });

  /* =========================================================== POLICIES */
  const POL = [['privacy', 'Privacy policy'], ['terms', 'Terms of service'], ['shipping', 'Shipping & returns']];
  Admin.register({
    id: 'policies', label: 'Policies', icon: 'file-text',
    render() {
      const t = curTab('policies', POL), p = S().content.pages[t];
      return head('Policies', 'The legal and shop pages linked from the footer. Review the wording and adjust it to match how you really work.', '<a class="btn btn--ghost btn--sm" href="#' + t + '">' + ico('external-link', 16) + ' View page</a>') + tabs('policies', POL, t) +
        '<form class="edform" id="ui-ed-pol" novalidate data-key="' + t + '">' + sec(1, p.title || t, U.field({ name: 'title', label: 'Page title', value: p.title }) + '<div class="fld">' + F().mdToolbar() + U.field({ name: 'body', label: 'Text', type: 'textarea', rows: 18, value: p.body, hint: 'Leave a blank line between paragraphs. Use ## for a heading and - for a list.' }).replace('<div class="fld ">', '<div class="fld fld--bare">') + '</div>') + saveBar('', 'Save ' + (POL.find((x) => x[0] === t) || ['', 'page'])[1].toLowerCase()) + '</form>' +
        '<p class="notice">' + ico('info', 18) + ' These starter texts are general. We are not lawyers, so please have your final policies checked by a professional.</p>';
    },
    mount(root) {
      const form = $('#ui-ed-pol', root);
      F().bindControls(form);
      wire(form, (frm) => {
        const d = flat(frm);
        if (!String(d.title).trim()) throw bad('Give the page a title.', 'title');
        return Object.assign({}, S().content.pages, { [frm.dataset.key]: { title: d.title, body: d.body } });
      }, contentSave('pages'), 'Page saved');
    }
  });

  /* =========================================================== SETTINGS */
  const SET = [['site', 'Site details'], ['shop', 'Shop & payments'], ['announce', 'Announcement bar'], ['cats', 'Categories'], ['look', 'Appearance'], ['data', 'Data & backup'], ['live', 'Put it online'], ['security', 'Security']];
  const sampleCount = () => { const st = S(); return [st.products, st.events, st.workshops, st.offers, st.articles, st.groups].reduce((n, l) => n + l.filter((x) => x.sample).length, 0); };
  const catRow = (name, v) => rowTpl('<input class="input" name="' + name + '" placeholder="Category name" aria-label="Category name" value="' + esc(v) + '">');
  const evCatRow = (c) => rowTpl('<input type="hidden" name="ecat-id" value="' + esc(c.id) + '"><input class="input" name="ecat-label" placeholder="Category name" aria-label="Event category name" value="' + esc(c.label) + '"><select class="input input--select" name="ecat-tone" aria-label="Colour"><option value="teal"' + (c.tone === 'teal' ? ' selected' : '') + '>Teal</option><option value="orange"' + (c.tone === 'orange' ? ' selected' : '') + '>Orange</option></select>');
  const tabForm = {
    site(s) {
      return sec(1, 'About your business', '<div class="grid2">' + U.field({ name: 'siteName', label: 'Site name', value: s.siteName, required: true, attrs: 'maxlength="40"', hint: 'Shown in the header, the footer and the browser tab.' }) + U.field({ name: 'tagline', label: 'Tagline', value: s.tagline, attrs: 'maxlength="60"', hint: 'The small line under the site name.' }) + '</div>') +
        sec(2, 'How customers reach you', '<div class="grid2">' + U.field({ name: 'email', label: 'Email address', type: 'email', value: s.email }) + U.field({ name: 'phone', label: 'Phone number', type: 'tel', value: s.phone }) + '</div>' +
          U.field({ name: 'address', label: 'Address', value: s.address }) + U.field({ name: 'hours', label: 'Opening hours', value: s.hours, placeholder: 'e.g. Mon to Fri, 9am to 5pm' }), 'Shown on the Contact page. Leave anything empty to hide it.') +
        sec(3, 'Social media', U.field({ name: 'social.instagram', label: 'Instagram address', value: s.social.instagram, placeholder: 'https://instagram.com/yourname' }) + U.field({ name: 'social.facebook', label: 'Facebook address', value: s.social.facebook, placeholder: 'https://facebook.com/yourpage' }) + U.field({ name: 'social.youtube', label: 'YouTube address', value: s.social.youtube, placeholder: 'https://youtube.com/@yourchannel' }), 'Icons appear in the footer and on the Contact page only when you add an address.');
    },
    shop(s) {
      const P = s.payments;
      return sec(1, 'Prices and tax', '<div class="grid3">' + U.field({ name: 'currency', label: 'Currency symbol', value: s.currency, attrs: 'maxlength="3"', hint: 'e.g. £, $ or €.' }) + U.field({ name: 'taxRate', label: 'Tax rate (%)', type: 'number', value: s.taxRate, attrs: 'min="0" max="50" step="0.1" inputmode="decimal"', hint: 'Added to every order. Use 0 for none.' }) + U.field({ name: 'orderPrefix', label: 'Order number prefix', value: s.orderPrefix, attrs: 'maxlength="6"', hint: 'Orders look like ' + esc(s.orderPrefix) + '-1001.' }) + '</div>') +
        sec(2, 'Shipping and fees', '<div class="grid2">' + F().moneyField('freeShippingOver', 'Free shipping over', s.freeShippingOver || '', 'Orders above this amount ship free. Leave empty or 0 to turn it off.') + U.field({ name: 'commission', label: 'Marketplace fee for members (%)', type: 'number', value: s.commission, attrs: 'min="0" max="100" step="0.5" inputmode="decimal"', hint: 'Shown to members who list items. It is not collected automatically.' }) + '</div>') +
        sec(3, 'How customers pay', '<p class="fld__hint">' + ico('lock', 14) + ' This site never collects card details. Customers choose a method below and you mark each order as paid once the money reaches you.</p>' +
          '<div class="payset"><div class="payset__head">' + U.field({ name: 'payments.cod.on', label: 'Pay on delivery or at the event', type: 'checkbox', value: P.cod.on }) + '</div><div class="grid2">' + U.field({ name: 'payments.cod.label', label: 'Name shown at checkout', value: P.cod.label }) + U.field({ name: 'payments.cod.note', label: 'Instructions for the customer', value: P.cod.note }) + '</div></div>' +
          '<div class="payset"><div class="payset__head">' + U.field({ name: 'payments.bank.on', label: 'Bank transfer', type: 'checkbox', value: P.bank.on }) + '</div><div class="grid2">' + U.field({ name: 'payments.bank.label', label: 'Name shown at checkout', value: P.bank.label }) + U.field({ name: 'payments.bank.note', label: 'Your bank details and instructions', type: 'textarea', rows: 3, value: P.bank.note, hint: 'Shown to the customer after they order.' }) + '</div></div>');
    },
    announce(s) {
      const a = s.announcement;
      return sec(1, 'Announcement bar', '<p class="fld__hint">A thin bar across the top of every page. Use it for a sale, a closing date or news.</p>' + U.field({ name: 'announcement.on', label: 'Show the announcement bar', type: 'checkbox', value: a.on }) +
        U.field({ name: 'announcement.text', label: 'Message', value: a.text, attrs: 'maxlength="160"', placeholder: 'e.g. Free shipping this weekend with code ATOZ15' }) + linkField('announcement.link', 'Link (optional)', a.link) +
        '<div class="fld"><label>Preview</label><div class="announce announce--preview" id="ui-ann-prev"><span>' + esc(a.text || 'Your message appears here') + '</span></div></div>') + linkList();
    },
    cats(s) {
      return sec(1, 'Product categories', rep('cats', s.categories.map((c) => catRow('cat', c)), catRow('cat', ''), 'Add a category'), 'Shown in the Marketplace sidebar and the listing form. Renaming one does not change items already listed in it.') +
        sec(2, 'Workshop categories', rep('wcats', s.workshopCategories.map((c) => catRow('wcat', c)), catRow('wcat', ''), 'Add a category'), 'Offered when you create a workshop.') +
        sec(3, 'Event categories', rep('ecats', s.eventCategories.map(evCatRow), evCatRow({ id: '', label: '', tone: 'teal' }), 'Add a category'), 'Used for the filters on Events and the Community Calendar. The colour sets the tag colour.');
    },
    look(s) {
      const style = s.theme.style === 'storm' ? 'storm' : 'cosmos';
      const opt = (id, title, text) => '<label class="themeopt themeopt--' + id + '"><input type="radio" name="theme.style" value="' + id + '"' + (style === id ? ' checked' : '') + '>' +
        '<span class="themeopt__art" aria-hidden="true"></span><span class="themeopt__body"><strong>' + title + '</strong><span>' + text + '</span></span>' +
        '<span class="themeopt__tick" aria-hidden="true">' + ico('check', 16) + '</span></label>';
      return sec(1, 'Theme', '<div class="themepick" role="radiogroup" aria-label="Theme">' +
        opt('cosmos', 'Cosmos', 'Deep space: a nebula and twinkling stars behind every page, violet and gold colours, and frosted-glass boxes.') +
        opt('storm', 'Storm', 'The original look: a stormy backdrop with neon lightning, teal and orange colours, and frosted-glass boxes.') +
        '</div>', 'The change shows as soon as you save. It recolours every page, including the admin.') +
        sec(2, 'Backdrop', '<div class="switches">' + U.field({ name: 'theme.lightning', label: 'Background artwork', type: 'checkbox', value: s.theme.lightning, hint: 'The nebula and stars (Cosmos) or the lightning art (Storm) behind every page. Switch it off for a plain dark background.' }) + '</div>');
    },
    security() {
      return sec(1, 'Change your password', '<p class="fld__hint">' + ico('lock', 14) + ' The admin ID is <strong>admin</strong>. If you are still using the starting password, change it here before you share the site.</p>' + U.field({ name: 'current', label: 'Current password', type: 'password', required: true, attrs: 'autocomplete="current-password"' }) + '<div class="grid2">' + U.field({ name: 'next', label: 'New password', type: 'password', required: true, attrs: 'autocomplete="new-password"', hint: 'At least 8 characters.' }) + U.field({ name: 'again', label: 'Repeat new password', type: 'password', required: true, attrs: 'autocomplete="new-password"' }) + '</div>');
    }
  };
  function dataTab() {
    const st = S();
    const n = sampleCount();
    return Admin.saveCard() +
      sec(1, 'Back up and restore', '<p>Your products, events, workshops, offers, guides, groups, page text and settings. Members, orders and messages are not included.</p><div class="rowacts"><button class="btn btn--teal btn--sm" type="button" data-act="adDownload">' + ico('download', 16) + ' Download backup file</button><button class="btn btn--ghost btn--sm" type="button" data-act="adExport">' + ico('copy', 16) + ' Show backup text</button></div>' +
        '<div class="fld"><label for="ui-import">Restore from a backup</label><textarea class="input input--area codebox" id="ui-import" rows="5" placeholder="Paste a backup here, or choose a file below"></textarea></div><div class="rowacts"><label class="btn btn--ghost btn--sm filebtn">' + ico('upload', 16) + ' Choose backup file<input type="file" accept=".json,application/json" id="ui-import-file" hidden></label><button class="btn btn--orange btn--sm" type="button" data-act="adImport">Restore backup</button></div>', 'Restoring replaces the items above with the ones in the backup.') +
      sec(2, 'Sample content', '<p>' + (n ? 'Your site includes <strong>' + n + '</strong> sample items (products, events, workshops, offers, guides and groups) so it does not look empty while you set up.' : 'There is no sample content on your site.') + ' Anything you edit becomes yours and stops counting as a sample.</p><div class="rowacts"><button class="btn btn--orange btn--sm" type="button" data-act="adClearSample"' + (n ? '' : ' disabled') + '>Remove sample content</button><button class="btn btn--ghost btn--sm" type="button" data-act="adRestoreSample">Restore sample content</button></div>');
  }
  /* step by step: how to make every visitor see what the admin saves, and keep it for good */
  function liveTab() {
    const server = AZ.db.status().mode === 'server';
    const c = (t) => '<code>' + esc(t) + '</code>';
    let n = 0;
    return '<div class="edform">' + Admin.saveCard() +
      (server ? '' : sec(++n, 'Why other people cannot see your changes yet',
        '<p>This copy of the site keeps its data inside the browser you are using. That is why your changes are still here when you come back later, and also why every other visitor has a separate copy of their own.</p>' +
        '<p>To make everyone see the same site, run it with the included server. Your changes are then saved in one place and every visitor sees them straight away, today and in five days.</p>')) +
      sec(++n, 'Run it on your own computer', '<ol class="livesteps">' +
        '<li>Install <strong>Node.js</strong>, the free “LTS” version, from nodejs.org.</li>' +
        '<li>Unzip the site folder you downloaded.</li>' +
        '<li>Double-click ' + c('start.bat') + ' (Windows) or ' + c('start.command') + ' (Mac). On Linux run ' + c('./start.sh') + '. On any computer you can also open a terminal in the folder and run ' + c('node server.js') + '.</li>' +
        '<li>Your browser opens the site. Sign in at ' + c('/#admin') + ' with the ID ' + c('admin') + ' and the password ' + c('admin') + ', then change the password under Settings, Security.</li>' +
        '<li>Keep that window open while the site should be online.<small>Everything you save goes into the ' + c('data') + ' folder next to the site, with a fresh copy every day in ' + c('data/backups') + '. Other devices on the same Wi-Fi can use the “On your network” address shown in that window.</small></li></ol>') +
      sec(++n, 'Put it on the internet', '<p>So that customers anywhere see your changes, run the same server on a host.</p><ol class="livesteps">' +
        '<li>Choose a host that can run a Node.js app <strong>and keeps a disk between restarts</strong> (a small virtual server, or a Node hosting service with a persistent disk).</li>' +
        '<li>Upload the site folder and set the start command to ' + c('node server.js') + ' (or ' + c('npm start') + '). It needs Node 18 or newer.</li>' +
        '<li>Set ' + c('DATA_DIR') + ' to the folder of that persistent disk, for example ' + c('/data') + '. That folder is where your changes are kept.</li>' +
        '<li>If the host puts HTTPS in front of the site, also set ' + c('TRUST_PROXY') + ' to ' + c('1') + '.</li>' +
        '<li>Open the address the host gives you, sign in at ' + c('/#admin') + ' and change the password.</li></ol>' +
        '<p class="fld__hint">' + ico('triangle-alert', 14) + ' A host without a persistent disk starts from a blank copy each time it restarts, and your changes would be lost. A ' + c('Dockerfile') + ' is included for hosts that run containers.</p>') +
      sec(++n, 'Bring what you have built here', '<p>Use <strong>Download backup file</strong> in the Data &amp; backup tab, open the server version of the site, sign in as admin and restore the file there. Products, events, workshops, offers, guides, groups, page text and settings come across. Members, orders and messages stay where they were made.</p>') +
      sec(++n, 'If you forget the admin password', '<p>Stop the server, open a terminal in the site folder and run ' + c('node server.js --reset-admin') + ' (or ' + c('npm run reset-admin') + '). The password goes back to ' + c('admin') + '. Sign in and change it straight away.</p>') +
      '</div>';
  }
  Admin.register({
    id: 'settings', label: 'Settings', icon: 'settings',
    render() {
      const s = S().settings, t = curTab('settings', SET);
      const body = t === 'data' ? dataTab() : t === 'live' ? liveTab() : '<form class="edform" id="ui-ed-set" novalidate data-tab="' + t + '">' + tabForm[t](s) + saveBar('', t === 'security' ? 'Change password' : 'Save changes') + '</form>';
      return head('Settings', 'Details, payments and options for your whole site.') + tabs('settings', SET, t) + body;
    },
    mount(root) {
      const t = curTab('settings', SET);
      bindRep(root);
      const imp = $('#ui-import-file', root);
      if (imp) imp.addEventListener('change', () => { const f = imp.files && imp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#ui-import', root).value = String(r.result || ''); }; r.readAsText(f); });
      const form = $('#ui-ed-set', root);
      if (!form) return;
      if (t === 'announce') { const prev = $('#ui-ann-prev span', root), inp = form.elements['announcement.text']; inp.addEventListener('input', () => { prev.textContent = inp.value || 'Your message appears here'; }); }
      if (t === 'security') {
        wire(form, (frm) => {
          const d = flat(frm);
          if (d.next.length < 8) throw bad('Use at least 8 characters.', 'next');
          if (d.next !== d.again) throw bad('The passwords do not match.', 'again');
          return d;
        }, (d) => call('changePassword', { current: d.current, next: d.next }).then(() => form.reset()), 'Password changed');
        return;
      }
      wire(form, (frm) => {
        const d = flat(frm);
        if (t === 'cats') {
          const list = (sel, nm) => $$('[data-rep="' + sel + '"] [name="' + nm + '"]', frm).map((i) => i.value.trim()).filter(Boolean);
          const ev = $$('[data-rep="ecats"] .rep__row', frm).map((r) => ({ id: $('[name="ecat-id"]', r).value, label: $('[name="ecat-label"]', r).value, tone: $('[name="ecat-tone"]', r).value })).filter((c) => c.label.trim());
          const cats = list('cats', 'cat');
          if (!cats.length) throw bad('Keep at least one product category.');
          if (!ev.length) throw bad('Keep at least one event category.');
          return { categories: cats, workshopCategories: list('wcats', 'wcat'), eventCategories: ev };
        }
        if (t === 'site' && !String(d.siteName).trim()) throw bad('Give your site a name.', 'siteName');
        return d;
      }, (patch) => call('settingsSave', { patch }), 'Settings saved');
    }
  });

  const backupText = async () => JSON.stringify(await call('dataExport'), null, 2);
  /* the backup as text in a box to copy: always works, whatever the window allows */
  const showBackup = (json) => {
    const box = U.openModal({ title: 'Your backup', wide: true, body: '<p>Copy this text and keep it somewhere safe. To restore it later, paste it into <strong>Restore from a backup</strong>.</p><textarea class="input input--area codebox" id="ui-export" rows="12" readonly spellcheck="false"></textarea><div class="modal__actions"><button class="btn btn--sm btn--ghost" data-act="closeModal">Close</button><button class="btn btn--sm btn--teal" data-act="adCopyExport">' + ico('copy', 16) + ' Copy backup</button></div>' });
    $('#ui-export', box).value = json;
  };
  A.adExport = async () => { try { showBackup(await backupText()); } catch (e) { fail(e); } };
  /* the Claude preview window has its own "save a file" step; elsewhere there is no such thing */
  async function previewSaver() {
    try {
      if (!g.claude || typeof g.claude.use !== 'function') return { preview: false, api: null };
      const api = await Promise.race([g.claude.use('downloads'), new Promise((resolve) => setTimeout(() => resolve(null), 4000))]);
      return { preview: true, api: api && typeof api.save === 'function' ? api : null };
    } catch (e) { return { preview: true, api: null }; }
  }
  /* the backup as a file, whichever way this window allows it:
       a normal browser takes a plain download; the Claude preview uses its own save step;
       a window that blocks downloads, or cannot store anything at all, gets the copy-and-paste box instead */
  A.adDownload = async () => {
    if (AZ.db.mode !== 'remote' && !AZ.db.persistent) return A.adExport();
    try {
      const json = await backupText();
      const name = 'atoz-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      const via = await previewSaver();
      if (via.api) {
        try { await via.api.save({ filename: name, data: json }); U.toast('Backup saved as ' + name + '. Keep it somewhere safe.'); }
        catch (e) {
          if (e && e.code === 'declined') { U.toast('Nothing was saved.'); return; }
          U.toast('This window cannot save files, so the backup text is shown to copy instead.');
          showBackup(json);
        }
        return;
      }
      if (via.preview) { showBackup(json); return; }
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener'; a.hidden = true;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
      U.toast('Backup saved as ' + name + '. Keep it somewhere safe.');
    } catch (e) { fail(e); }
  };
  A.adCopyExport = async () => {
    const ta = $('#ui-export');
    if (!ta) return;
    if (await U.copyText(ta.value)) U.toast('Backup copied'); else { ta.focus(); ta.select(); U.toast('Press Ctrl+C (or Cmd+C) to copy the selected text.'); }
  };
  A.adImport = async () => {
    const ta = $('#ui-import');
    let data;
    try { data = JSON.parse(ta.value); } catch (e) { U.toast('That does not look like a backup. Paste the whole text you exported.', 'error'); return; }
    if (!(await U.confirmBox({ title: 'Restore this backup?', text: 'Your current products, events, workshops, offers, guides, groups, page text and settings will be replaced.', ok: 'Restore backup' }))) return;
    try { await call('dataImport', { data }); U.toast('Backup restored'); refresh(); } catch (e) { fail(e); }
  };
  A.adClearSample = async () => {
    if (!(await U.confirmBox({ title: 'Remove all sample content?', text: 'The sample products, events, workshops, offers, guides and groups are deleted. Anything you created or edited yourself stays.', ok: 'Remove sample content' }))) return;
    try { const n = await call('clearSample'); U.toast('Removed ' + U.plural(n, 'sample item')); refresh(); } catch (e) { fail(e); }
  };
  A.adRestoreSample = async () => {
    if (!(await U.confirmBox({ title: 'Restore the sample content?', text: 'The sample items come back next to your own. Your own items are not touched.', ok: 'Restore samples', danger: false }))) return;
    try { await call('resetSample', { IMG: g.IMG || {} }); U.toast('Sample content restored'); refresh(); } catch (e) { fail(e); }
  };

  /* the "Edit this page" shortcut an admin sees while browsing the public site */
  AZ.editLink = function (key, arg) {
    const map = {
      home: ['#admin-home'], about: ['#admin-about'], faq: ['#admin-faq'], resources: ['#admin-articles'], community: ['#admin-groups'], marketplace: ['#admin-listings'], offers: ['#admin-offers'],
      events: ['#admin-events'], upcoming: ['#admin-events'], calendar: ['#admin-events'], workshops: ['#admin-workshops'], orders: ['#admin-orders'],
      privacy: ['#admin-policies', 'policies', 'privacy'], terms: ['#admin-policies', 'policies', 'terms'], shipping: ['#admin-policies', 'policies', 'shipping'], contact: ['#admin-settings', 'settings', 'site'],
      product: ['#admin-listings-edit-' + arg], event: ['#admin-events-edit-' + arg], workshop: ['#admin-workshops-edit-' + arg], article: ['#admin-articles-edit-' + arg]
    };
    const m = map[key];
    return m ? { href: m[0], group: m[1] || '', tab: m[2] || '' } : null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
