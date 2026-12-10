/* A to Z editors: the eBay-style listing form plus the event, workshop, offer and article forms.
   The admin dashboard and the member pages (sell an item, host an event) both use these. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const U = AZ.ui;
  const { $, $$, esc, ico, field, readForm, money } = U;

  /* ---------- shared widgets ---------- */
  const imageField = (name, label, value, o) => {
    o = o || {};
    return '<div class="imgfld' + (o.round ? ' imgfld--round' : '') + '" data-imgfld data-square="' + (o.square ? 1 : 0) + '" data-max="' + (o.max || 1400) + '">' +
      '<div class="imgfld__preview" data-prev>' + U.img(value, label) + '</div>' +
      '<div class="imgfld__side"><span class="imgfld__label">' + esc(label) + '</span>' +
      '<div class="imgfld__btns"><button type="button" class="btn btn--sm btn--teal" data-imgpick>' + ico('upload', 18) + ' <span>' + (value ? 'Change' : 'Upload') + '</span></button>' +
      '<button type="button" class="chip-btn" data-imgclear' + (value ? '' : ' hidden') + '>Remove</button></div>' +
      (o.hint ? '<p class="fld__hint">' + o.hint + '</p>' : '') +
      '<input type="hidden" name="' + esc(name) + '" value="' + esc(value || '') + '"><input type="file" accept="' + AZ.media.ACCEPT + '" hidden data-imgfile></div></div>';
  };
  /* one handler per form root for every image field inside it */
  function bindImageFields(root) {
    if (root.__imgBound) return;
    root.__imgBound = true;
    root.addEventListener('click', (e) => {
      const f = e.target.closest('[data-imgfld]');
      if (!f) return;
      if (e.target.closest('[data-imgpick]')) $('[data-imgfile]', f).click();
      if (e.target.closest('[data-imgclear]')) setImage(f, '');
    });
    root.addEventListener('change', async (e) => {
      const input = e.target.closest('[data-imgfile]');
      if (!input) return;
      const f = input.closest('[data-imgfld]');
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      f.classList.add('is-busy');
      try {
        const data = await AZ.media.fromFile(file, { square: f.dataset.square === '1', max: Number(f.dataset.max) || 1400 });
        setImage(f, await AZ.media.upload(data));
      } catch (err) { U.toast(U.errMsg(err), 'error'); }
      f.classList.remove('is-busy');
    });
  }
  function setImage(f, url) {
    $('input[type=hidden]', f).value = url;
    $('[data-prev]', f).innerHTML = U.img(url, 'Preview');
    $('[data-imgclear]', f).hidden = !url;
    $('[data-imgpick] span', f).textContent = url ? 'Change' : 'Upload';
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const chips = (name, options, value, label) =>
    '<fieldset class="chips" role="radiogroup" aria-label="' + esc(label || name) + '">' +
    options.map((o) => { const v = typeof o === 'string' ? o : o.value; const t = typeof o === 'string' ? o : o.label; return '<label class="chipopt"><input type="radio" name="' + esc(name) + '" value="' + esc(v) + '"' + (String(v) === String(value) ? ' checked' : '') + '><span>' + esc(t) + '</span></label>'; }).join('') + '</fieldset>';
  const stepper = (name, label, value, min, max, step, hint) => {
    const id = 'f-' + name.replace(/\W/g, '-') + '-s';
    return '<div class="fld"><label for="' + id + '">' + esc(label) + '</label><div class="stepper"><button type="button" data-step="-' + (step || 1) + '" aria-label="Decrease ' + esc(label) + '">−</button>' +
      '<input class="input" id="' + id + '" type="number" name="' + name + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + esc(value) + '" inputmode="numeric"><button type="button" data-step="' + (step || 1) + '" aria-label="Increase ' + esc(label) + '">+</button></div>' +
      (hint ? '<p class="fld__hint">' + hint + '</p>' : '') + '</div>';
  };
  const moneyField = (name, label, value, hint, required) => {
    const id = 'f-' + name.replace(/\W/g, '-') + '-m';
    return '<div class="fld"><label for="' + id + '">' + esc(label) + (required ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label><div class="money"><span class="money__sym" aria-hidden="true">' + esc(U.S().settings.currency) + '</span>' +
      '<input class="input" id="' + id + '" type="number" name="' + name + '" min="0" step="0.01" inputmode="decimal" value="' + esc(value === 0 || value ? value : '') + '"' + (required ? ' required' : '') + ' aria-describedby="' + id + '-err"></div>' +
      (hint ? '<p class="fld__hint">' + hint + '</p>' : '') + '<p class="field__err" id="' + id + '-err" role="alert" hidden></p></div>';
  };
  /* delegated: steppers, markdown toolbar */
  function bindControls(root) {
    if (root.__ctlBound) return;
    root.__ctlBound = true;
    root.addEventListener('click', (e) => {
      const st = e.target.closest('[data-step]');
      if (st) {
        const input = $('input', st.parentElement);
        const step = Number(st.dataset.step);
        const min = input.min === '' ? -Infinity : Number(input.min), max = input.max === '' ? Infinity : Number(input.max);
        input.value = Math.min(max, Math.max(min, (Number(input.value) || 0) + step));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      const tb = e.target.closest('[data-md]');
      if (tb) {
        const ta = $('textarea', tb.closest('.fld'));
        const a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b);
        const kind = tb.dataset.md;
        let ins = sel;
        if (kind === 'bold') ins = '**' + (sel || 'bold text') + '**';
        else if (kind === 'heading') ins = '\n## ' + (sel || 'Heading') + '\n';
        else if (kind === 'list') ins = (a && ta.value[a - 1] !== '\n' ? '\n' : '') + (sel || 'First point\nSecond point').split('\n').map((l) => '- ' + l.replace(/^[-*]\s+/, '')).join('\n') + '\n';
        else if (kind === 'link') ins = '[' + (sel || 'link text') + '](https://)';
        ta.setRangeText(ins, a, b, 'end');
        ta.focus();
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }
  const mdToolbar = () => '<div class="mdbar" role="toolbar" aria-label="Text formatting"><button type="button" class="chip-btn" data-md="bold"><strong>B</strong> Bold</button><button type="button" class="chip-btn" data-md="heading">Heading</button><button type="button" class="chip-btn" data-md="list">' + ico('list', 14) + ' List</button><button type="button" class="chip-btn" data-md="link">' + ico('link', 14) + ' Link</button></div>';

  const sec = (n, title, body, sub) =>
    '<section class="formsec panel gb"><header class="formsec__head"><span class="formsec__n">' + n + '</span><div><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></header><div class="formsec__body">' + body + '</div></section>';

  function formError(form, msg) {
    let box = $('.formerr', form);
    if (!box) { box = document.createElement('p'); box.className = 'formerr'; box.setAttribute('role', 'alert'); form.prepend(box); }
    box.textContent = msg; box.hidden = !msg;
    if (msg) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /* generic submit wrapper: reads the intent button, calls the save action and reports back */
  function wireSubmit(root, o) {
    const form = $('form', root);
    let last = null;
    form.addEventListener('click', (e) => { const b = e.target.closest('button[type=submit]'); if (b) last = b; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.submitter || last;
      const intent = (btn && btn.dataset.intent) || 'publish';
      U.clearErrs(form);
      formError(form, '');
      let doc;
      try { doc = o.collect(form, intent); } catch (err) { if (err.field) U.setErr(form, err.field, err.message); formError(form, err.message); return; }
      try {
        const saved = await U.busy(btn, 'Saving…', () => AZ.db.call('save', { collection: o.collection, doc }));
        U.toast(o.doneText(saved, intent));
        o.onSaved(saved, intent);
      } catch (err) { formError(form, U.errMsg(err)); }
    });
    $('[data-cancel]', form).addEventListener('click', () => o.onCancel());
  }
  const bad = (msg, field) => { const e = new Error(msg); e.field = field; return e; };
  const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

  /* ---------- the listing form (eBay style) ---------- */
  function listing(root, o) {
    const S = U.S();
    const member = o.mode === 'member';
    const p = o.product || {};
    const cats = S.settings.categories.slice();
    if (p.category && cats.indexOf(p.category) < 0) cats.push(p.category);
    const spec = (p.specifics && p.specifics.length ? p.specifics : [{ k: '', v: '' }]);
    const ship = p.shipping || { free: false, cost: 0, days: 2 };
    const ret = p.returns || { accept: true, days: 30 };
    let photos = (p.images || []).slice();
    const specRow = (s) => '<div class="specrow"><input class="input" name="spec-k" placeholder="e.g. Colour" aria-label="Specific name" value="' + esc(s.k) + '"><input class="input" name="spec-v" placeholder="e.g. Forest green" aria-label="Specific value" value="' + esc(s.v) + '"><button type="button" class="iconbtn" data-specdel aria-label="Remove this row">' + ico('x', 18) + '</button></div>';

    root.innerHTML =
      '<form class="listform" novalidate><div class="listform__main">' +
      sec(1, 'Photos', '<div class="photos" data-photos></div>', 'Add up to 12 photos. The first one is the cover photo buyers see in search.') +
      sec(2, 'Title and category',
        field({ name: 'title', label: 'Item title', required: true, value: p.title, placeholder: 'e.g. Mindful Tea Set, glass teapot with 4 cups', attrs: 'maxlength="80"', hint: '<span data-count>0</span>/80 characters. Be clear and specific.' }) +
        '<div class="grid2">' + field({ name: 'category', label: 'Category', type: 'select', options: cats, value: p.category || cats[0] }) +
        '<div class="fld"><label id="lbl-cond">Condition</label>' + chips('condition', U.S() && AZ.conditions, p.condition || 'New', 'Condition') + '</div></div>') +
      sec(3, 'Item specifics',
        '<div class="grid2">' + field({ name: 'brand', label: 'Brand', value: p.brand, placeholder: 'e.g. Zen Living' }) + field({ name: 'variant', label: 'Colour, size or type', value: p.variant, placeholder: 'e.g. Forest teal' }) + '</div>' +
        field({ name: 'sku', label: 'SKU or reference (optional)', value: p.sku, placeholder: 'Your own stock code' }) +
        '<div class="fld"><label>More details</label><div data-specs>' + spec.map(specRow).join('') + '</div><button type="button" class="chip-btn" data-specadd>' + ico('plus', 14) + ' Add a detail</button></div>',
        'Details help buyers compare. Brand and colour are used by the marketplace filters.') +
      sec(4, 'Description',
        '<div class="fld">' + mdToolbar() + field({ name: 'description', label: 'Describe your item', type: 'textarea', rows: 8, value: p.description, hint: 'Tell the story, what is included and any flaws. Use the buttons above for bold text, headings and lists.' }).replace('<div class="fld ">', '<div class="fld fld--bare">') + '</div>') +
      sec(5, 'Price and quantity',
        '<div class="grid2">' + moneyField('price', 'Price', p.price, 'What buyers pay for one item.', true) + moneyField('comparePrice', 'Was price (optional)', p.comparePrice || '', 'Shows a sale tag and a crossed-out price. Must be higher than the price.') + '</div>' +
        '<div class="grid3">' + stepper('qty', 'Quantity available', p.qty == null ? 1 : p.qty, 0, 100000, 1, 'Goes down automatically as items sell.') +
        stepper('lowStock', 'Low stock warning at', p.lowStock == null ? 3 : p.lowStock, 0, 1000, 1, 'Shows “Only n left” at this level.') +
        stepper('maxPerOrder', 'Limit per order', p.maxPerOrder || 0, 0, 1000, 1, '0 means no limit.') + '</div>') +
      sec(6, 'Shipping',
        '<div class="fld"><label>Postage</label>' + chips('shipMode', [{ value: 'free', label: 'Free shipping' }, { value: 'paid', label: 'Charge for shipping' }], ship.free ? 'free' : 'paid', 'Postage') + '</div>' +
        '<div class="grid3" data-shipcost' + (ship.free ? ' hidden' : '') + '>' + moneyField('shipping.cost', 'Shipping cost', ship.cost || '', 'Added once per item type in the cart.') + '</div>' +
        '<div class="grid2">' + stepper('shipping.days', 'Handling time (days)', ship.days == null ? 2 : ship.days, 0, 30, 1, 'Days until you post it.') + field({ name: 'location', label: 'Item location', value: p.location, placeholder: 'City, country' }) + '</div>') +
      sec(7, 'Returns',
        '<div class="fld"><label>Do you accept returns?</label>' + chips('returnMode', [{ value: 'yes', label: 'Accept returns' }, { value: 'no', label: 'No returns' }], ret.accept ? 'yes' : 'no', 'Returns') + '</div>' +
        '<div class="fld" data-retdays' + (ret.accept ? '' : ' hidden') + '><label>Return window</label>' + chips('returns.days', [{ value: 14, label: '14 days' }, { value: 30, label: '30 days' }, { value: 60, label: '60 days' }], [14, 30, 60].indexOf(ret.days) >= 0 ? ret.days : 30, 'Return window') + '</div>') +
      (member ? '' : sec(8, 'Visibility', field({ name: 'featured', label: 'Feature this item on the home page', type: 'checkbox', value: !!p.featured, hint: 'Featured items appear in the Mindful Marketplace carousel.' }))) +
      '</div>' +
      '<aside class="listform__side"><div class="sticky"><section class="panel gb prevbox"><h2 class="panel__head">Live preview</h2><div class="prevbox__card" data-preview inert></div></section>' +
      '<section class="panel gb checklist"><h2 class="panel__head">Ready to list?</h2><ul data-check></ul></section>' +
      '<div class="listform__actions"><button class="btn btn--teal" type="submit" data-intent="publish">' + (member ? 'Submit for review' : (p.id && p.status === 'active' ? 'Save changes' : 'List item')) + '</button>' +
      '<button class="btn btn--ghost" type="submit" data-intent="draft">Save as draft</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>' +
      (member ? '<p class="fld__hint">Our team checks each item before it goes live. You can follow its status in your account.</p>' : '') + '</div></aside></form>';

    const form = $('form', root);
    bindControls(root);

    /* photos */
    const host = $('[data-photos]', root);
    const busyTiles = { n: 0 };
    function paintPhotos() {
      host.innerHTML = '<div class="photos__grid">' + photos.map((u, i) =>
        '<figure class="photo' + (i === 0 ? ' is-cover' : '') + '" data-i="' + i + '"><img src="' + esc(u) + '" alt="Photo ' + (i + 1) + '">' + (i === 0 ? '<figcaption>Cover photo</figcaption>' : '') +
        '<div class="photo__tools"><button type="button" data-ph="left" aria-label="Move photo ' + (i + 1) + ' earlier"' + (i === 0 ? ' disabled' : '') + '>' + ico('arrow-left', 16) + '</button>' +
        '<button type="button" data-ph="cover" aria-label="Make photo ' + (i + 1) + ' the cover"' + (i === 0 ? ' disabled' : '') + '>' + ico('star', 16) + '</button>' +
        '<button type="button" data-ph="right" aria-label="Move photo ' + (i + 1) + ' later"' + (i === photos.length - 1 ? ' disabled' : '') + '>' + ico('arrow-right', 16) + '</button>' +
        '<button type="button" data-ph="del" aria-label="Remove photo ' + (i + 1) + '">' + ico('trash-2', 16) + '</button></div></figure>').join('') +
        Array.from({ length: busyTiles.n }, () => '<div class="photo photo--busy" aria-label="Processing photo"><span class="spinner"></span></div>').join('') +
        (photos.length + busyTiles.n < 12 ? '<button type="button" class="photo photo--add" data-phadd>' + ico('upload', 26) + '<strong>Add photos</strong><span>or drop them here</span></button>' : '') +
        '</div><input type="file" accept="' + AZ.media.ACCEPT + '" multiple hidden data-phfile><p class="fld__hint">' + photos.length + ' of 12 photos. Drag files here, or choose them from your device. We shrink big pictures for you.</p>';
      refresh();
    }
    async function addFiles(files) {
      const list = Array.from(files).filter((f) => f.type.indexOf('image/') === 0).slice(0, 12 - photos.length);
      if (!list.length) { if (files.length) U.toast('Please choose picture files (JPG, PNG, WebP or GIF).', 'error'); return; }
      busyTiles.n += list.length; paintPhotos();
      for (const f of list) {
        try { const data = await AZ.media.fromFile(f); photos.push(await AZ.media.upload(data)); }
        catch (err) { U.toast(U.errMsg(err), 'error'); }
        busyTiles.n--; paintPhotos();
      }
    }
    host.addEventListener('click', (e) => {
      if (e.target.closest('[data-phadd]')) { $('[data-phfile]', host).click(); return; }
      const b = e.target.closest('[data-ph]');
      if (!b) return;
      const i = Number(b.closest('.photo').dataset.i);
      const k = b.dataset.ph;
      if (k === 'del') photos.splice(i, 1);
      else if (k === 'left' && i > 0) photos.splice(i - 1, 0, photos.splice(i, 1)[0]);
      else if (k === 'right' && i < photos.length - 1) photos.splice(i + 1, 0, photos.splice(i, 1)[0]);
      else if (k === 'cover' && i > 0) photos.unshift(photos.splice(i, 1)[0]);
      paintPhotos();
    });
    host.addEventListener('change', (e) => { const f = e.target.closest('[data-phfile]'); if (f) { addFiles(f.files); f.value = ''; } });
    ['dragenter', 'dragover'].forEach((ev) => host.addEventListener(ev, (e) => { e.preventDefault(); host.classList.add('is-drop'); }));
    ['dragleave', 'drop'].forEach((ev) => host.addEventListener(ev, (e) => { e.preventDefault(); host.classList.remove('is-drop'); }));
    host.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

    /* specifics rows */
    $('[data-specadd]', root).addEventListener('click', () => {
      const wrap = $('[data-specs]', root);
      if ($$('.specrow', wrap).length >= 20) return;
      wrap.insertAdjacentHTML('beforeend', specRow({ k: '', v: '' }));
      $$('.specrow input', wrap).slice(-2)[0].focus();
    });
    $('[data-specs]', root).addEventListener('click', (e) => {
      const d = e.target.closest('[data-specdel]');
      if (!d) return;
      const row = d.closest('.specrow');
      if ($$('.specrow', row.parentElement).length > 1) row.remove(); else $$('input', row).forEach((i) => { i.value = ''; });
      refresh();
    });

    /* show and hide dependent fields */
    form.addEventListener('change', () => {
      $('[data-shipcost]', form).hidden = form.elements.shipMode.value === 'free';
      $('[data-retdays]', form).hidden = form.elements.returnMode.value === 'no';
    });

    const collect = (frm, intent) => {
      const d = readForm(frm);
      const spec = $$('.specrow', frm).map((r) => ({ k: r.querySelector('[name=spec-k]').value, v: r.querySelector('[name=spec-v]').value }));
      const doc = {
        id: p.id || undefined, title: d.title, category: d.category, brand: d.brand, variant: d.variant, sku: d.sku, condition: d.condition, description: d.description,
        images: photos.slice(), price: d.price, comparePrice: d.comparePrice, qty: d.qty, lowStock: d.lowStock, maxPerOrder: d.maxPerOrder,
        shipping: { free: d.shipMode === 'free', cost: d.shipMode === 'free' ? 0 : (d.shipping && d.shipping.cost), days: d.shipping && d.shipping.days },
        returns: { accept: d.returnMode === 'yes', days: d.returns && d.returns.days },
        location: d.location, specifics: spec, featured: !!d.featured, status: intent === 'draft' ? 'draft' : 'active'
      };
      if (intent !== 'draft') {
        if (String(doc.title || '').trim().length < 3) throw bad('Add a title of at least 3 characters.', 'title');
        if (!photos.length) throw bad('Add at least one photo so buyers can see the item.');
        if (!(num(doc.price) > 0)) throw bad('Enter a price above zero.', 'price');
        if (doc.comparePrice !== '' && num(doc.comparePrice) > 0 && num(doc.comparePrice) <= num(doc.price)) throw bad('The “was” price must be higher than the price.', 'comparePrice');
      } else {
        if (String(doc.title || '').trim().length < 3) throw bad('Give the draft a title first (3 characters or more).', 'title');
        if (!(num(doc.price) > 0)) doc.price = 1;
      }
      return doc;
    };

    /* live preview and checklist */
    function refresh() {
      const d = readForm(form);
      const title = String(d.title || '').trim();
      $('[data-count]', form).textContent = String(String(d.title || '').length);
      const pseudo = {
        id: 'preview', title: title || 'Your item title', images: photos, price: num(d.price) || 0, comparePrice: num(d.comparePrice), qty: d.qty === '' ? 1 : num(d.qty), lowStock: num(d.lowStock),
        variant: d.variant, status: 'active', shipping: { free: d.shipMode === 'free', cost: num(d.shipping && d.shipping.cost) }
      };
      $('[data-preview]', root).innerHTML = U.productCard(pseudo);
      const desc = String(d.description || '').trim();
      const items = [
        [title.length >= 3, 'A clear title'], [photos.length > 0, 'At least one photo'], [num(d.price) > 0, 'A price'],
        [desc.length >= 30, 'A description (30+ characters)'], [d.shipMode === 'free' || num(d.shipping && d.shipping.cost) > 0, 'Shipping set up'],
        [num(d.qty) > 0, 'Some stock']
      ];
      $('[data-check]', root).innerHTML = items.map((x) => '<li class="' + (x[0] ? 'is-ok' : '') + '">' + ico(x[0] ? 'circle-check' : 'circle-help', 18) + '<span>' + x[1] + '</span></li>').join('');
    }
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    paintPhotos();

    wireSubmit(root, {
      collection: 'products', collect,
      doneText: (doc, intent) => (intent === 'draft' ? 'Draft saved' : member ? 'Sent for review. We will let you know here once it is live.' : doc.status === 'active' ? 'Your item is live' : 'Saved'),
      onSaved: o.onSaved, onCancel: o.onCancel
    });
  }

  /* ---------- event form ---------- */
  function eventForm(root, o) {
    const S = U.S();
    const member = o.mode === 'member';
    const e0 = o.event || {};
    const hosts = (e0.hosts && e0.hosts.length ? e0.hosts : [{ name: '', role: '', img: '' }]);
    const hostRow = (h) => '<div class="hostrow" data-host data-imgs="' + esc(JSON.stringify(h.imgs || [])) + '">' + imageField('hostimg', 'Photo', h.img, { square: true, max: 240, round: true }) +
      '<div class="hostrow__f"><input class="input" name="hostname" placeholder="Name" aria-label="Host name" value="' + esc(h.name) + '"><input class="input" name="hostrole" placeholder="Role, e.g. Yoga" aria-label="Host role" value="' + esc(h.role) + '"></div>' +
      '<button type="button" class="iconbtn" data-hostdel aria-label="Remove this host">' + ico('x', 18) + '</button></div>';
    root.innerHTML = '<form class="listform listform--one" novalidate><div class="listform__main">' +
      sec(1, 'The basics',
        field({ name: 'title', label: 'Event name', required: true, value: e0.title, placeholder: 'e.g. Community Yoga & Meditation Day', attrs: 'maxlength="100"' }) +
        '<div class="grid2">' + field({ name: 'shortTitle', label: 'Short name for the calendar', value: e0.shortTitle, placeholder: 'e.g. Community Yoga', attrs: 'maxlength="24"', hint: 'Shown on the calendar grid.' }) +
        field({ name: 'category', label: 'Category', type: 'select', options: S.settings.eventCategories.map((c) => ({ value: c.id, label: c.label })), value: e0.category }) + '</div>' +
        '<div class="grid3">' + field({ name: 'date', label: 'Date', type: 'date', required: true, value: e0.date }) + field({ name: 'start', label: 'Starts', type: 'time', value: e0.start || '10:00' }) + field({ name: 'end', label: 'Ends', type: 'time', value: e0.end || '12:00' }) + '</div>' +
        field({ name: 'location', label: 'Where', value: e0.location, placeholder: 'Venue and town' })) +
      sec(2, 'Picture and description',
        imageField('image', 'Banner picture', e0.image, { max: 1600, hint: 'A wide picture works best.' }) +
        field({ name: 'description', label: 'About this event', type: 'textarea', rows: 6, value: e0.description })) +
      sec(3, 'Hosts', '<div data-hosts>' + hosts.map(hostRow).join('') + '</div><button type="button" class="chip-btn" data-hostadd>' + ico('plus', 14) + ' Add a host</button>') +
      sec(4, 'Tickets and places',
        '<div class="fld"><label>Who pays?</label>' + chips('priceMode', [{ value: 'free', label: 'Free for everyone' }, { value: 'member', label: 'Free for members, ticket for others' }, { value: 'paid', label: 'Everyone buys a ticket' }], e0.id ? (e0.ticketPrice > 0 ? (e0.memberFree ? 'member' : 'paid') : 'free') : 'member', 'Pricing') + '</div>' +
        '<div class="grid2" data-ticket>' + moneyField('ticketPrice', 'Ticket price', e0.ticketPrice || '', 'Charged to non-members, or everyone if members are not free.') + stepper('capacity', 'Places available', e0.capacity || 0, 0, 100000, 1, '0 means unlimited.') + '</div>' +
        '<div class="grid2" data-cap hidden>' + stepper('capacity2', 'Places available', e0.capacity || 0, 0, 100000, 1, '0 means unlimited.') + '</div>') +
      (member ? '' : sec(5, 'Visibility', field({ name: 'featured', label: 'Feature this event', type: 'checkbox', value: !!e0.featured, hint: 'The event shown first on the Events page.' }))) +
      '<div class="listform__actions listform__actions--row"><button class="btn btn--teal" type="submit" data-intent="publish">' + (member ? 'Submit for review' : (e0.id ? 'Save changes' : 'Publish event')) + '</button><button class="btn btn--ghost" type="submit" data-intent="draft">Save as draft</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>' +
      '</div></form>';
    const form = $('form', root);
    bindImageFields(root); bindControls(root);
    const syncMode = () => {
      const m = form.elements.priceMode.value;
      $('[data-ticket]', form).hidden = m === 'free';
      $('[data-cap]', form).hidden = m !== 'free';
    };
    form.addEventListener('change', syncMode); syncMode();
    $('[data-hostadd]', root).addEventListener('click', () => { const w = $('[data-hosts]', root); if ($$('[data-host]', w).length < 8) w.insertAdjacentHTML('beforeend', hostRow({ name: '', role: '', img: '' })); });
    $('[data-hosts]', root).addEventListener('click', (e) => { const d = e.target.closest('[data-hostdel]'); if (d) { const r = d.closest('[data-host]'); if ($$('[data-host]', root).length > 1) r.remove(); else { $$('input[type=text],input:not([type])', r).forEach((i) => { i.value = ''; }); setImage($('[data-imgfld]', r), ''); } } });
    wireSubmit(root, {
      collection: 'events',
      collect: (frm, intent) => {
        const d = readForm(frm);
        const hs = $$('[data-host]', frm).map((r) => { let imgs = []; try { imgs = JSON.parse(r.dataset.imgs || '[]'); } catch (x) { /* none */ } const h = { name: r.querySelector('[name=hostname]').value, role: r.querySelector('[name=hostrole]').value, img: r.querySelector('[name=hostimg]').value }; if (imgs.length) h.imgs = imgs; return h; }).filter((h) => String(h.name).trim());
        const m = d.priceMode;
        const doc = {
          id: e0.id || undefined, title: d.title, shortTitle: d.shortTitle, category: d.category, date: d.date, start: d.start, end: d.end, location: d.location, image: d.image, description: d.description,
          hosts: hs, memberFree: m !== 'paid', ticketPrice: m === 'free' ? 0 : d.ticketPrice, capacity: m === 'free' ? d.capacity2 : d.capacity, featured: !!d.featured, status: intent === 'draft' ? 'draft' : 'active'
        };
        if (String(doc.title || '').trim().length < 3) throw bad('Add an event name of at least 3 characters.', 'title');
        if (!doc.date) throw bad('Choose a date for the event.', 'date');
        if (doc.end && doc.end <= doc.start) throw bad('The end time must be after the start time.', 'end');
        if (m !== 'free' && !(num(doc.ticketPrice) > 0)) throw bad('Enter a ticket price, or choose “Free for everyone”.', 'ticketPrice');
        return doc;
      },
      doneText: (doc, intent) => (intent === 'draft' ? 'Draft saved' : member ? 'Sent for review. We will let you know here once it is live.' : 'Event saved'),
      onSaved: o.onSaved, onCancel: o.onCancel
    });
  }

  /* ---------- workshop form ---------- */
  function workshopForm(root, o) {
    const S = U.S();
    const w0 = o.workshop || {};
    const cats = S.settings.workshopCategories.slice();
    if (w0.category && cats.indexOf(w0.category) < 0) cats.push(w0.category);
    root.innerHTML = '<form class="listform listform--one" novalidate><div class="listform__main">' +
      sec(1, 'The basics',
        field({ name: 'title', label: 'Workshop name', required: true, value: w0.title, attrs: 'maxlength="100"' }) +
        '<div class="grid2">' + field({ name: 'category', label: 'Category', type: 'select', options: cats, value: w0.category || cats[0] }) + field({ name: 'host', label: 'Led by', required: true, value: w0.host, placeholder: 'Instructor name' }) + '</div>' +
        '<div class="grid3">' + field({ name: 'date', label: 'Date', type: 'date', required: true, value: w0.date }) + field({ name: 'start', label: 'Starts', type: 'time', value: w0.start || '10:00' }) + field({ name: 'end', label: 'Ends', type: 'time', value: w0.end || '12:00' }) + '</div>') +
      sec(2, 'Pictures and description',
        '<div class="grid2">' + imageField('image', 'Workshop picture', w0.image, { max: 1200 }) + imageField('hostImg', 'Instructor photo', w0.hostImg, { square: true, max: 240, round: true }) + '</div>' +
        field({ name: 'description', label: 'About this workshop', type: 'textarea', rows: 6, value: w0.description })) +
      sec(3, 'Price and places', '<div class="grid2">' + moneyField('price', 'Price per place', w0.price || '', 'Leave empty or 0 for a free workshop.') + stepper('capacity', 'Places available', w0.capacity || 0, 0, 100000, 1, '0 means unlimited.') + '</div>') +
      '<div class="listform__actions listform__actions--row"><button class="btn btn--teal" type="submit" data-intent="publish">' + (w0.id ? 'Save changes' : 'Publish workshop') + '</button><button class="btn btn--ghost" type="submit" data-intent="draft">Save as draft</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>' +
      '</div></form>';
    bindImageFields(root); bindControls(root);
    wireSubmit(root, {
      collection: 'workshops',
      collect: (frm, intent) => {
        const d = readForm(frm);
        const doc = { id: w0.id || undefined, title: d.title, category: d.category, host: d.host, hostImg: d.hostImg, date: d.date, start: d.start, end: d.end, price: d.price, capacity: d.capacity, image: d.image, description: d.description, status: intent === 'draft' ? 'draft' : 'active' };
        if (String(doc.title || '').trim().length < 3) throw bad('Add a workshop name of at least 3 characters.', 'title');
        if (!String(doc.host || '').trim()) throw bad('Add the name of the person leading it.', 'host');
        if (!doc.date) throw bad('Choose a date for the workshop.', 'date');
        if (doc.end <= doc.start) throw bad('The end time must be after the start time.', 'end');
        return doc;
      },
      doneText: (doc, intent) => (intent === 'draft' ? 'Draft saved' : 'Workshop saved'),
      onSaved: o.onSaved, onCancel: o.onCancel
    });
  }

  /* ---------- offer / discount form ---------- */
  function offerForm(root, o) {
    const x = o.offer || {};
    const curr = U.S().settings.currency;
    const type = x.type || 'percent';
    const preset = (label, v) => '<button type="button" class="chip-btn" data-preset=\'' + esc(JSON.stringify(v)) + '\'>' + esc(label) + '</button>';
    root.innerHTML = '<form class="listform listform--one" novalidate><div class="listform__main">' +
      sec(1, 'Offer details',
        '<div class="fld"><label>Quick start</label><div class="presets">' + preset('10% off everything', { name: 'Welcome offer', type: 'percent', value: 10, minSpend: 0, code: 'WELCOME10' }) +
        preset('Free shipping over ' + curr + '50', { name: 'Free shipping over ' + curr + '50', type: 'shipping', value: 0, minSpend: 50, code: '' }) +
        preset(curr + '5 off', { name: curr + '5 off', type: 'amount', value: 5, minSpend: 0, code: 'SAVE5' }) + preset('Sale weekend, 20%', { name: 'Sale weekend', type: 'percent', value: 20, minSpend: 0, code: 'SALE20' }) + '</div></div>' +
        field({ name: 'name', label: 'Offer name', required: true, value: x.name, placeholder: 'e.g. Black Friday sale', attrs: 'maxlength="60"' }) +
        '<div class="fld"><label>What does it give?</label>' + chips('type', [{ value: 'percent', label: 'Percent off' }, { value: 'amount', label: 'Money off' }, { value: 'shipping', label: 'Free shipping' }], type, 'Offer type') + '</div>' +
        '<div class="grid3"><div data-valuebox>' + moneyField('value', type === 'percent' ? 'Percent off' : 'Amount off', x.value || '', '', false).replace('class="money__sym" aria-hidden="true">' + esc(curr), 'class="money__sym" data-sym aria-hidden="true">' + (type === 'percent' ? '%' : esc(curr))) + '</div>' +
        moneyField('minSpend', 'Minimum spend', x.minSpend || '', 'Leave empty for none.') + stepper('limit', 'Times it can be used', x.limit || 0, 0, 1000000, 1, '0 means unlimited.') + '</div>' +
        '<div class="fld"><label for="f-code">Discount code</label><div class="codebox"><input class="input" id="f-code" name="code" value="' + esc(x.code || '') + '" placeholder="e.g. WELCOME10" maxlength="24" autocapitalize="characters" spellcheck="false"><button type="button" class="chip-btn" data-gen>Make one</button></div><p class="fld__hint">Shoppers type this at checkout. Leave it empty and the offer applies automatically.</p></div>' +
        field({ name: 'description', label: 'Short description (shown to shoppers)', value: x.description, attrs: 'maxlength="200"', placeholder: 'e.g. Take 10% off your first order.' })) +
      sec(2, 'When is it on?',
        '<div class="grid2">' + field({ name: 'startsAt', label: 'Starts on (optional)', type: 'date', value: x.startsAt }) + field({ name: 'endsAt', label: 'Ends on (optional)', type: 'date', value: x.endsAt }) + '</div>' +
        '<div class="grid2">' + field({ name: 'active', label: 'Offer is switched on', type: 'checkbox', value: x.id ? x.active : true }) + field({ name: 'public', label: 'Show it on the Offers page', type: 'checkbox', value: x.id ? x.public : true, hint: 'Turn off for secret codes you share yourself.' }) + '</div>') +
      '<div class="listform__actions listform__actions--row"><button class="btn btn--teal" type="submit" data-intent="publish">' + (x.id ? 'Save offer' : 'Create offer') + '</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>' +
      '</div></form>';
    const form = $('form', root);
    bindControls(root);
    const sync = () => {
      const t = form.elements.type.value;
      $('[data-valuebox]', form).hidden = t === 'shipping';
      const sym = $('[data-sym]', form); if (sym) sym.textContent = t === 'percent' ? '%' : curr;
      const lab = $('[data-valuebox] label', form); if (lab) lab.firstChild.textContent = t === 'percent' ? 'Percent off ' : 'Amount off ';
    };
    form.addEventListener('change', sync); sync();
    $('[data-gen]', form).addEventListener('click', () => { const w = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 8; i++) c += w[Math.floor(Math.random() * w.length)]; form.elements.code.value = c; });
    $$('[data-preset]', form).forEach((b) => b.addEventListener('click', () => {
      const v = JSON.parse(b.dataset.preset);
      form.elements.name.value = v.name; form.elements.value.value = v.value || ''; form.elements.minSpend.value = v.minSpend || ''; form.elements.code.value = v.code;
      $$('input[name=type]', form).forEach((r) => { r.checked = r.value === v.type; });
      sync();
    }));
    wireSubmit(root, {
      collection: 'offers',
      collect: (frm) => {
        const d = readForm(frm);
        const doc = { id: x.id || undefined, name: d.name, code: d.code, type: d.type, value: d.type === 'shipping' ? 0 : d.value, minSpend: d.minSpend, startsAt: d.startsAt, endsAt: d.endsAt, limit: d.limit, active: !!d.active, public: !!d.public, description: d.description };
        if (!String(doc.name || '').trim()) throw bad('Give the offer a name.', 'name');
        if (doc.type !== 'shipping' && !(num(doc.value) > 0)) throw bad('Enter how much the offer takes off.', 'value');
        if (doc.type === 'percent' && num(doc.value) > 100) throw bad('A percentage cannot be more than 100.', 'value');
        if (doc.startsAt && doc.endsAt && doc.endsAt < doc.startsAt) throw bad('The end date must be on or after the start date.', 'endsAt');
        return doc;
      },
      doneText: () => 'Offer saved',
      onSaved: o.onSaved, onCancel: o.onCancel
    });
  }

  /* ---------- article form ---------- */
  function articleForm(root, o) {
    const a = o.article || {};
    root.innerHTML = '<form class="listform listform--one" novalidate><div class="listform__main">' +
      sec(1, 'Article',
        field({ name: 'title', label: 'Title', required: true, value: a.title, attrs: 'maxlength="120"' }) +
        '<div class="grid3">' + field({ name: 'category', label: 'Topic', value: a.category, placeholder: 'e.g. Breathwork' }) + field({ name: 'author', label: 'Author', value: a.author || 'The A to Z team' }) + field({ name: 'date', label: 'Date', type: 'date', value: a.date || U.S().today }) + '</div>' +
        field({ name: 'summary', label: 'Short summary', value: a.summary, attrs: 'maxlength="220"', hint: 'One or two sentences shown on the card.' }) +
        imageField('cover', 'Cover picture', a.cover, { max: 1400 }) +
        '<div class="fld">' + mdToolbar() + field({ name: 'body', label: 'Article text', type: 'textarea', rows: 14, value: a.body, hint: 'Use a blank line between paragraphs. Start a line with ## for a heading or - for a bullet point.' }).replace('<div class="fld ">', '<div class="fld fld--bare">') + '</div>') +
      '<div class="listform__actions listform__actions--row"><button class="btn btn--teal" type="submit" data-intent="publish">' + (a.id && a.status === 'active' ? 'Save changes' : 'Publish') + '</button><button class="btn btn--ghost" type="submit" data-intent="draft">Save as draft</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>' +
      '</div></form>';
    bindImageFields(root); bindControls(root);
    wireSubmit(root, {
      collection: 'articles',
      collect: (frm, intent) => {
        const d = readForm(frm);
        const doc = { id: a.id || undefined, title: d.title, category: d.category, author: d.author, date: d.date, summary: d.summary, cover: d.cover, body: d.body, status: intent === 'draft' ? 'draft' : 'active' };
        if (String(doc.title || '').trim().length < 3) throw bad('Add a title of at least 3 characters.', 'title');
        if (!String(doc.body || '').trim()) throw bad('Write the article text.', 'body');
        return doc;
      },
      doneText: (doc, intent) => (intent === 'draft' ? 'Draft saved' : 'Article saved'),
      onSaved: o.onSaved, onCancel: o.onCancel
    });
  }

  AZ.conditions = ['New', 'Open box', 'Used - like new', 'Used - good', 'Used - acceptable'];
  AZ.forms = { listing, eventForm, workshopForm, offerForm, articleForm, imageField, bindImageFields, bindControls, chips, stepper, moneyField, sec, formError, setImage, mdToolbar };
})(typeof window !== 'undefined' ? window : globalThis);
