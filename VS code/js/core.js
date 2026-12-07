/* A to Z core: the data model, the sample content and every action the site can perform.
   It has no page code and no storage code, so the same file runs in the browser (data kept in this
   browser) and inside server.js (data kept on the server). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AZCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class AZError extends Error {
    constructor(message, code) { super(message); this.code = code || 400; }
  }

  /* ---------- small helpers ---------- */
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const cents = (n) => Math.round((Number(n) || 0) * 100);
  const strip = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const clean = (v, max) => strip(v).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  const text = (v, max) => strip(v).replace(/\r\n?/g, '\n').trim().slice(0, max || 5000);
  const num = (v, min, max, def) => { let n = Number(v); if (v === '' || v == null || !isFinite(n)) n = def == null ? 0 : def; return Math.min(max, Math.max(min, n)); };
  const int = (v, min, max, def) => Math.round(num(v, min, max, def));
  const bool = (v) => v === true || v === 'true' || v === 1 || v === 'on';
  const pick = (v, list, def) => (list.includes(v) ? v : def);
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00'));
  const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const slug = (s) => clean(s, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const safeUrl = (u) => {
    u = String(u || '').trim();
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u) && u.length < 3000000) return u;
    if (/^https:\/\/[^\s"'<>]+$/i.test(u) && u.length < 600) return u;
    if (/^(assets|uploads)\/[\w./-]+$/.test(u) && u.indexOf('..') < 0) return u;
    return '';
  };
  const safeLink = (u) => {
    u = String(u || '').trim();
    if (/^#[\w-]{0,80}$/.test(u)) return u;
    if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u.slice(0, 500);
    return '';
  };
  const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
  function randomBytes(n) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    if (g.crypto && g.crypto.getRandomValues) return g.crypto.getRandomValues(new Uint8Array(n));
    try { return new Uint8Array(require('crypto').randomBytes(n)); } catch (e) {
      const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); return a;
    }
  }
  const uid = (prefix, n) => (prefix ? prefix + '-' : '') + Array.from(randomBytes(n || 8), (b) => B36[b % 36]).join('');
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const offerLive = (o, today) => !!o.active && (!o.startsAt || o.startsAt <= today) && (!o.endsAt || o.endsAt >= today) && (!o.limit || o.used < o.limit);
  const CONDITIONS = ['New', 'Open box', 'Used - like new', 'Used - good', 'Used - acceptable'];
  const ORDER_STATUS = ['pending', 'paid', 'fulfilled', 'completed', 'cancelled', 'refunded'];

  /* ---------- sample content ---------- */
  function seed(IMG, now) {
    IMG = IMG || {};
    const today = new Date(now || Date.now());
    let sat = addDays(today, 5);
    while (sat.getDay() !== 6) sat = addDays(sat, 1);
    const t0 = now || Date.now();
    const ship = (free, cost) => ({ free, cost: free ? 0 : cost, days: 2 });
    const ret = { accept: true, days: 30 };
    const P = (id, title, category, brand, price, qty, variant, img, extra) => Object.assign({
      id, title, category, brand, condition: 'New', sku: 'AZ-' + id.toUpperCase().slice(0, 8), variant, description: '',
      images: img ? [img] : [], price, comparePrice: 0, qty, lowStock: 3, maxPerOrder: 0, sold: 0, shipping: ship(true, 0),
      returns: ret, location: '', specifics: [], status: 'active', featured: false, sellerId: null, sellerName: 'A to Z',
      createdAt: t0, sample: true
    }, extra || {});
    const products = [
      P('tea-set', 'Mindful Tea Set', 'Teas', 'Zen Living', 59.99, 24, 'Ceramic & Glass', IMG.prodTea, { description: 'A glass teapot and cups on a wooden tray, made for slow, mindful tea rituals.\n\nPour, wait, breathe. Ideal for a quiet morning or an evening wind-down.', specifics: [{ k: 'Material', v: 'Glass and wood' }, { k: 'Includes', v: 'Teapot, cups and tray' }] }),
      P('diffuser', 'Aromatherapy Diffuser', 'Aromatherapy', 'Serene Home', 79.5, 18, 'Aromatherapy', IMG.prodDiffuser, { description: 'A wood-finish ultrasonic diffuser that fills the room with a soft mist and a gentle glow.', shipping: ship(false, 5.95), specifics: [{ k: 'Finish', v: 'Wood effect' }, { k: 'Light', v: 'Soft colour ring' }] }),
      P('skincare', 'Organic Skincare Bundle', 'Skincare', 'Pure Botanics', 110, 12, 'Skincare', IMG.prodSkincare, { description: 'A gentle, plant-based skincare bundle to build a simple daily routine.', comparePrice: 128 }),
      P('cushion-teal', 'Meditation Cushion', 'Meditation', 'Zen Living', 45, 30, 'Forest teal', IMG.prodCushionTeal, { description: 'A supportive round cushion that lifts your hips so sitting still feels easier.' }),
      P('cushion-sand', 'Meditation Cushion', 'Meditation', 'Zen Living', 45, 30, 'Sand', IMG.prodCushionSand, { description: 'A supportive round cushion that lifts your hips so sitting still feels easier.' }),
      P('crystals', 'Healing Crystals Set', 'Meditation', 'Terra & Stone', 35, 40, 'Polished stones', IMG.prodCrystals, { description: 'A mixed set of polished stones to keep on your desk, altar or bedside table.' }),
      P('crystals-2', 'Healing Crystals Set', 'Meditation', 'Terra & Stone', 35, 15, 'Gift set', IMG.prodOrange, { description: 'A gift-ready set of polished stones with a calming citrus-and-linen wrap.' }),
      P('journal', 'Journaling Workbook', 'Meditation', 'Paper & Pine', 25, 50, 'Workbook', IMG.prodJournal, { description: 'A guided workbook with prompts to help you reflect, plan and unwind.' }),
      P('essentials-kit', 'Mindful Essentials Kit', 'Meditation', 'A to Z', 26.9, 40, 'Starter kit', IMG.tile1, { featured: true, description: 'A small starter kit of everyday essentials for a calmer routine.' }),
      P('marketplace-box', 'Mindful Marketplace Box', 'Teas', 'A to Z', 23.3, 40, 'Gift box', IMG.tile2, { featured: true, description: 'A gift box of small treats, ready to give or keep.' }),
      P('radiance-kit', 'Holistic Radiance Kit', 'Skincare', 'A to Z', 33.5, 25, 'Care kit', IMG.prodOrange, { featured: true, description: 'A bright, citrus-led care kit for a quick reset.' })
    ];

    const E = (o) => Object.assign({ id: '', title: '', shortTitle: '', category: 'yoga', date: '', start: '10:00', end: '12:00', location: '', description: '', image: '', hosts: [], memberFree: true, ticketPrice: 0, capacity: 0, status: 'active', featured: false, hostId: null, createdAt: t0, sample: true }, o);
    const events = [
      E({
        id: 'yoga-day', title: 'Community Yoga & Meditation Day', shortTitle: 'Community Yoga', category: 'yoga', date: ymd(sat), start: '10:00', end: '15:00',
        location: 'The Green Oval Park, Central City', image: IMG.eventBanner,
        description: 'Join us for a day of rejuvenation and connection. Led by experienced instructors, this event will include beginner-friendly yoga flows, guided mindfulness meditation, and a community picnic lunch. Open to all levels. Free for ‘Wellbeing Hub’ members, small fee for non-members.',
        hosts: [{ name: 'Sarah Jenkins', role: 'Yoga', img: IMG.avSarah, imgs: [IMG.avSarah, IMG.avGuest2, IMG.avGuest3] }, { name: 'Dr. Alistair Chen', role: 'Meditation', img: IMG.avAlistair }],
        memberFree: true, ticketPrice: 25, capacity: 60, featured: true
      })
    ];

    const W = (o) => Object.assign({ id: '', title: '', host: '', hostImg: '', category: 'Wellness', date: '', start: '10:00', end: '12:00', price: 0, capacity: 0, image: '', description: '', status: 'active', createdAt: t0, sample: true }, o);
    const workshops = [
      W({ id: 'storytelling', title: 'Mindful Storytelling Workshop', host: 'Maya Patel', hostImg: IMG.avMaya, category: 'Creativity', date: ymd(addDays(sat, 7)), start: '13:00', end: '16:00', price: 65, capacity: 16, image: IMG.wsStory, description: 'Join us for an immersive storytelling workshop designed to connect community members through shared narratives.' }),
      W({ id: 'aerial', title: 'Advanced Aerial Yoga Flow', host: 'Sarah Jenkins', hostImg: IMG.avSarah, category: 'Movement', date: ymd(addDays(sat, 8)), start: '10:00', end: '12:00', price: 55, capacity: 12, image: IMG.wsAerial, description: 'Build strength and flexibility on the silks with a flowing, advanced sequence led by Sarah Jenkins.' }),
      W({ id: 'skincare-diy', title: 'DIY Natural Skincare', host: 'Dr. Alistair Chen', hostImg: IMG.avAlistair, category: 'Wellness', date: ymd(addDays(sat, 10)), start: '18:00', end: '20:00', price: 75, capacity: 14, image: IMG.wsSkin, description: 'Make your own gentle, plant-based skincare to take home, guided step by step by Dr. Alistair Chen.' })
    ];

    const O = (o) => Object.assign({ id: '', name: '', code: '', type: 'percent', value: 0, minSpend: 0, startsAt: '', endsAt: '', active: true, public: true, limit: 0, used: 0, description: '', createdAt: t0, sample: true }, o);
    const offers = [
      O({ id: 'welcome10', name: 'Welcome offer', code: 'WELLBEING10', type: 'percent', value: 10, description: 'Take 10% off your order.' }),
      O({ id: 'atoz15', name: 'Big basket saver', code: 'ATOZ15', type: 'percent', value: 15, minSpend: 100, description: 'Take 15% off when you spend £100 or more.' }),
      O({ id: 'freeship75', name: 'Free shipping over £75', code: '', type: 'shipping', value: 0, minSpend: 75, description: 'Free delivery on orders of £75 or more. Applied automatically.' })
    ];

    const A = (o) => Object.assign({ id: '', title: '', category: '', summary: '', body: '', cover: '', author: 'The A to Z team', date: ymd(today), status: 'active', createdAt: t0, sample: true }, o);
    const note = '\n\nThis is general wellbeing information, not medical advice. If you have a health condition, check with a professional first.';
    const articles = [
      A({ id: 'breathing-break', title: 'A five-minute breathing break', category: 'Breathwork', cover: IMG.eventBanner, summary: 'A simple counted breath you can do at your desk, on the sofa or in the park.', body: 'You do not need a mat or any experience. You only need a few quiet minutes.\n\n## How to do it\n- Sit comfortably with your feet on the floor and your shoulders loose.\n- Breathe in through your nose for a count of four.\n- Breathe out slowly through your nose or mouth for a count of six.\n- Keep going for five minutes, letting your attention rest on the feeling of the breath.\n\nIf your mind wanders, that is normal. Notice it, then come back to the count. If you feel light-headed, return to your usual breathing.' + note }),
      A({ id: 'mindful-tea', title: 'How to brew a mindful cup of tea', category: 'Tea & Rituals', cover: IMG.prodTea, summary: 'Turn a daily habit into a small ritual with five slow steps.', body: 'A cup of tea is an easy way to practise slowing down.\n\n## Five slow steps\n- Warm your pot or cup with hot water first.\n- Measure the leaves and notice their smell.\n- Use water at the temperature your tea likes: cooler for green and white teas, hotter for black and herbal blends.\n- Set a timer and put your phone out of reach while it steeps.\n- Sip slowly. Notice the warmth, the taste and the way it changes.\n\nThe point is not perfect tea. It is a few minutes that belong to you.' }),
      A({ id: 'evening-wind-down', title: 'A gentle evening wind-down', category: 'Sleep', cover: IMG.prodDiffuser, summary: 'Small, repeatable habits that help the day end well.', body: 'Good evenings are made of small signals that tell your body the day is finishing.\n\n## Try a few of these\n- Dim the lights and put screens away about an hour before bed.\n- Do some slow stretches or a short body scan.\n- Have a warm, caffeine-free drink.\n- Write down tomorrow’s three priorities so your mind can let go.\n- Keep a regular bedtime, even at the weekend.\n\nPick two that feel easy and repeat them for a week before adding more.' + note }),
      A({ id: 'meditation-cushion', title: 'Choosing and using a meditation cushion', category: 'Meditation', cover: IMG.prodCushionTeal, summary: 'Find a seat that lets you stay still without strain.', body: 'A good seat makes meditation feel kinder on the body.\n\n## What to look for\n- Your knees should rest at or below the level of your hips.\n- Sit on the front third of the cushion so your pelvis tilts slightly forward.\n- If your knees float, support them with folded blankets.\n- Prefer kneeling? Try a cushion or bench between your calves.\n\nStart with five minutes and add a minute whenever it feels natural.' }),
      A({ id: 'journaling-prompts', title: 'Journaling prompts for a fresh start', category: 'Journaling', cover: IMG.prodJournal, summary: 'Five questions to get your pen moving.', body: 'Write by hand if you can, for ten minutes, without editing yourself.\n\n## Prompts\n- What is one thing I am proud of this week?\n- What gave me energy, and what drained it?\n- What would a calmer version of tomorrow look like?\n- Who would I like to thank, and why?\n- What is one small thing I can do for myself today?\n\nThere are no wrong answers. Keep the pages private so you can write honestly.' })
    ];

    const G = (id, name, description) => ({ id, name, description, createdAt: t0, sample: true });
    const groups = [
      G('morning-movers', 'Morning Movers', 'Share your yoga and movement routines and find a practice buddy.'),
      G('mindful-makers', 'Mindful Makers', 'For storytellers, journalers and creatives from our workshops.'),
      G('tea-reflection', 'Tea & Reflection', 'Slow down with a cup of tea and swap recipes, rituals and ideas.'),
      G('say-hello', 'Say Hello', 'New here? Introduce yourself and meet the community.')
    ];

    const policy = (title, body) => ({ title, body });
    return {
      v: 2, seq: 0, createdAt: t0,
      settings: {
        siteName: 'A to Z', tagline: 'Wellbeing Hub', email: '', phone: '', address: '', hours: '',
        currency: '£', taxRate: 8, freeShippingOver: 0, commission: 10, orderPrefix: 'AZ',
        payments: {
          cod: { on: true, label: 'Pay on delivery or at the event', note: 'Pay when your order arrives or when you check in at the event.' },
          bank: { on: false, label: 'Bank transfer', note: '' }
        },
        announcement: { on: false, text: '', link: '' },
        theme: { style: 'cosmos', lightning: true, thunder: true },
        social: { instagram: '', facebook: '', youtube: '' },
        categories: ['Teas', 'Aromatherapy', 'Skincare', 'Meditation'],
        workshopCategories: ['Creativity', 'Movement', 'Wellness', 'Nutrition'],
        eventCategories: [{ id: 'yoga', label: 'Yoga & Meditation', tone: 'teal' }, { id: 'workshops', label: 'Workshops', tone: 'orange' }, { id: 'retreats', label: 'Retreats', tone: 'teal' }]
      },
      content: {
        home: {
          headline: 'Your Complete Wellbeing Journey:\nConnect, Share, and Grow', heroImage: '',
          ctaPrimary: { label: 'Explore the Hub', link: '#events' },
          ctaSecondary: { label: 'Browse Marketplace', link: '#marketplace' },
          features: [
            { title: 'Community Connect', text: 'Meet people who share your goals, join the conversation and swap stories in a warm, supportive community.', link: '#community' },
            { title: 'Mindful Marketplace', text: '', link: '#marketplace' },
            { title: 'Holistic Resources', text: 'Guides, practices and expert-led sessions that support your mind, body and spirit, all in one place.', link: '#resources' }
          ],
          sections: { offers: true, events: true, resources: true, community: true }
        },
        about: {
          heading: 'About A to Z',
          intro: 'A to Z is a new wellbeing hub where people connect, learn and shop mindfully, from the first yoga class to the last cup of tea.',
          body: 'We started A to Z because looking after yourself should feel welcoming, not complicated.\n\nOn one site you can join live events and workshops, read practical guides, meet other members, and shop carefully chosen wellbeing products.\n\nWe are just getting started, and we are building this together with our community. If you have an idea, a question or something you would love to see here, we would like to hear from you.',
          values: [
            { title: 'Welcoming to everyone', text: 'Every level, every background. Come as you are.' },
            { title: 'Mindful by design', text: 'Slow, simple and calm, online and in person.' },
            { title: 'Made together', text: 'Members help shape the events, products and guides we offer.' },
            { title: 'Honest and caring', text: 'Clear prices, clear policies and real people behind every message.' }
          ]
        },
        faq: [
          { q: 'What is A to Z?', a: 'A to Z is a wellbeing hub that brings together events, workshops, a marketplace of mindful products, practical guides and a friendly community.' },
          { q: 'Do I need an account?', a: 'You can browse and buy as a guest. An account lets you RSVP to member events, keep your orders in one place, post in the community and review products.' },
          { q: 'How do I book an event or workshop?', a: 'Open the event or workshop, then RSVP (members) or add a ticket to your cart and check out. Your bookings are listed in your account.' },
          { q: 'How does payment work?', a: 'At checkout you choose from the payment methods we have switched on, such as pay on delivery or pay at the event. We confirm your order straight away and mark it as paid once your payment reaches us.' },
          { q: 'How long does delivery take?', a: 'Most items leave us within two business days. The delivery time and cost for each item are shown on its product page and at checkout.' },
          { q: 'Can I return something?', a: 'Yes. Most products can be returned within 30 days in their original condition. See the Shipping & Returns page for details.' },
          { q: 'Can I sell on A to Z or host an event?', a: 'Members can submit a listing or an event from their account. Our team reviews each submission before it goes live.' },
          { q: 'How do I contact you?', a: 'Use the contact form and we will reply as soon as we can.' }
        ],
        pages: {
          privacy: policy('Privacy Policy', 'This policy explains what we collect and why.\n\n## What we collect\n- Your name, email address and delivery details when you create an account, book or order.\n- The messages you send us through the contact form.\n- Basic details about your orders, bookings and RSVPs.\n\n## How we use it\n- To process orders and bookings and to keep you updated about them.\n- To reply to your messages.\n- To run and improve the site.\n\n## Who we share it with\nOnly the people who help us deliver your order or run your event, and only what they need. We do not sell your personal data.\n\n## Cookies and storage\nWe store your cart and sign-in on your own device so the site works as you expect.\n\n## Your choices\nYou can ask us to show, correct or delete your data at any time through the contact page.'),
          terms: policy('Terms of Service', 'By using A to Z you agree to these terms.\n\n## Using the site\nPlease use the site lawfully and respectfully. We may remove content or accounts that cause harm.\n\n## Accounts\nKeep your sign-in details private. You are responsible for activity on your account.\n\n## Orders and payment\nPrices are shown at checkout. An order is confirmed when we accept it and is marked as paid when we receive your payment.\n\n## Events and workshops\nPlaces are limited. If we cancel an event or workshop you will receive a full refund or credit.\n\n## Listings by members\nMembers are responsible for their listings and events. We review submissions but cannot guarantee every detail.\n\n## Wellbeing information\nContent on this site is general wellbeing information and is not medical advice.\n\n## Changes\nWe may update these terms from time to time. Continuing to use the site means you accept the updated terms.'),
          shipping: policy('Shipping & Returns', 'We want you to be happy with every order.\n\n## Delivery\nDelivery time and cost are shown on each product page and again at checkout. Some orders qualify for free shipping.\n\n## Returns\nMost products can be returned within 30 days if they are unused and in their original packaging. Each listing shows its own returns policy.\n- Contact us first so we can send you the details.\n- Return postage is paid by the customer unless the item was faulty or not as described.\n\n## Refunds\nWe refund to your original payment method once we receive the item.\n\n## Events and workshops\nIf you cannot attend, tell us at least 48 hours before the start and we will refund or credit your booking. If we cancel, you receive a full refund.')
        }
      },
      products, events, workshops, offers, articles, groups,
      members: [], orders: [], messages: [], posts: [], reviews: [], registrations: []
    };
  }

  /* ---------- validation of what the admin and members send ---------- */
  const COLS = {
    products: { prefix: 'p', member: true, owner: 'sellerId' },
    events: { prefix: 'e', member: true, owner: 'hostId' },
    workshops: { prefix: 'w' },
    offers: { prefix: 'o' },
    articles: { prefix: 'a' },
    groups: { prefix: 'g' }
  };
  const imgList = (v, max) => (Array.isArray(v) ? v : []).map(safeUrl).filter(Boolean).slice(0, max);
  const NORM = {
    products(d, db) {
      const o = {};
      o.title = clean(d.title, 80);
      if (o.title.length < 3) throw new AZError('Add a title of at least 3 characters.');
      o.category = clean(d.category, 40);
      if (!o.category) throw new AZError('Choose a category.');
      o.brand = clean(d.brand, 60);
      o.condition = pick(d.condition, CONDITIONS, 'New');
      o.sku = clean(d.sku, 40);
      o.variant = clean(d.variant, 60);
      o.description = text(d.description, 5000);
      o.images = imgList(d.images, 12);
      o.price = round2(num(d.price, 0, 1000000));
      if (!(o.price > 0)) throw new AZError('Enter a price above zero.');
      const cmp = round2(num(d.comparePrice, 0, 1000000));
      o.comparePrice = cmp > o.price ? cmp : 0;
      o.qty = int(d.qty, 0, 100000, 1);
      o.lowStock = int(d.lowStock, 0, 1000, 3);
      o.maxPerOrder = int(d.maxPerOrder, 0, 1000, 0);
      const s = d.shipping || {};
      o.shipping = { free: bool(s.free), cost: round2(num(s.cost, 0, 10000)), days: int(s.days, 0, 30, 2) };
      if (o.shipping.free) o.shipping.cost = 0;
      const r = d.returns || {};
      o.returns = { accept: bool(r.accept), days: int(r.days, 0, 365, 30) };
      o.location = clean(d.location, 80);
      o.specifics = (Array.isArray(d.specifics) ? d.specifics : []).map((x) => ({ k: clean(x && x.k, 40), v: clean(x && x.v, 120) })).filter((x) => x.k && x.v).slice(0, 20);
      o.status = pick(d.status, ['active', 'draft', 'pending'], 'draft');
      if (o.status === 'active' && !o.images.length) throw new AZError('Add at least one photo before you list the item.');
      o.featured = bool(d.featured);
      return o;
    },
    events(d, db) {
      const o = {};
      o.title = clean(d.title, 100);
      if (o.title.length < 3) throw new AZError('Add a title of at least 3 characters.');
      o.shortTitle = clean(d.shortTitle, 24);
      const cats = db.settings.eventCategories.map((c) => c.id);
      o.category = pick(d.category, cats, cats[0] || 'yoga');
      o.date = clean(d.date, 10);
      if (!isDate(o.date)) throw new AZError('Choose a date for the event.');
      o.start = isTime(d.start) ? d.start : '10:00';
      o.end = isTime(d.end) ? d.end : '';
      if (o.end && o.end <= o.start) throw new AZError('The end time must be after the start time.');
      o.location = clean(d.location, 120);
      o.description = text(d.description, 4000);
      o.image = safeUrl(d.image);
      o.hosts = (Array.isArray(d.hosts) ? d.hosts : []).map((h) => {
        const x = { name: clean(h && h.name, 60), role: clean(h && h.role, 40), img: safeUrl(h && h.img) };
        const stack = imgList(h && h.imgs, 4);
        if (stack.length) x.imgs = stack;
        return x;
      }).filter((h) => h.name).slice(0, 8);
      o.memberFree = bool(d.memberFree);
      o.ticketPrice = round2(num(d.ticketPrice, 0, 100000));
      o.capacity = int(d.capacity, 0, 100000, 0);
      o.featured = bool(d.featured);
      o.status = pick(d.status, ['active', 'draft', 'pending'], 'draft');
      return o;
    },
    workshops(d, db) {
      const o = {};
      o.title = clean(d.title, 100);
      if (o.title.length < 3) throw new AZError('Add a title of at least 3 characters.');
      o.host = clean(d.host, 60);
      if (!o.host) throw new AZError('Add the name of the person leading the workshop.');
      o.hostImg = safeUrl(d.hostImg);
      o.category = clean(d.category, 40) || 'Wellness';
      o.date = clean(d.date, 10);
      if (!isDate(o.date)) throw new AZError('Choose a date for the workshop.');
      o.start = isTime(d.start) ? d.start : '10:00';
      o.end = isTime(d.end) ? d.end : '12:00';
      if (o.end <= o.start) throw new AZError('The end time must be after the start time.');
      o.price = round2(num(d.price, 0, 100000));
      o.capacity = int(d.capacity, 0, 100000, 0);
      o.image = safeUrl(d.image);
      o.description = text(d.description, 4000);
      o.status = pick(d.status, ['active', 'draft'], 'draft');
      return o;
    },
    offers(d, db, ctx, old) {
      const o = {};
      o.name = clean(d.name, 60);
      if (!o.name) throw new AZError('Give the offer a name.');
      o.code = clean(d.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (o.code && db.offers.some((x) => x.code === o.code && (!old || x.id !== old.id))) throw new AZError('Another offer already uses that code.');
      o.type = pick(d.type, ['percent', 'amount', 'shipping'], 'percent');
      o.value = o.type === 'shipping' ? 0 : round2(num(d.value, 0, o.type === 'percent' ? 100 : 100000));
      if (o.type !== 'shipping' && !(o.value > 0)) throw new AZError('Enter how much the offer takes off.');
      o.minSpend = round2(num(d.minSpend, 0, 1000000));
      o.startsAt = isDate(d.startsAt) ? d.startsAt : '';
      o.endsAt = isDate(d.endsAt) ? d.endsAt : '';
      if (o.startsAt && o.endsAt && o.endsAt < o.startsAt) throw new AZError('The end date must be on or after the start date.');
      o.active = bool(d.active);
      o.public = bool(d.public);
      o.limit = int(d.limit, 0, 1000000, 0);
      o.description = clean(d.description, 200);
      return o;
    },
    articles(d) {
      const o = {};
      o.title = clean(d.title, 120);
      if (o.title.length < 3) throw new AZError('Add a title of at least 3 characters.');
      o.category = clean(d.category, 30) || 'General';
      o.summary = clean(d.summary, 220);
      o.body = text(d.body, 20000);
      if (!o.body) throw new AZError('Write the article text.');
      o.cover = safeUrl(d.cover);
      o.author = clean(d.author, 60) || 'The A to Z team';
      o.date = isDate(d.date) ? d.date : ymd(new Date());
      o.status = pick(d.status, ['active', 'draft'], 'draft');
      return o;
    },
    groups(d) {
      const o = { name: clean(d.name, 40), description: clean(d.description, 200) };
      if (o.name.length < 2) throw new AZError('Give the group a name.');
      return o;
    }
  };

  const CONTENT_NORM = {
    home(v) {
      const h = v || {};
      const cta = (c, def) => ({ label: clean(c && c.label, 40) || def, link: safeLink(c && c.link) || '#home' });
      const f = Array.isArray(h.features) ? h.features : [];
      const sec = h.sections || {};
      return {
        headline: text(h.headline, 160) || 'Welcome', heroImage: safeUrl(h.heroImage),
        ctaPrimary: cta(h.ctaPrimary, 'Explore'), ctaSecondary: cta(h.ctaSecondary, 'Shop'),
        features: [0, 1, 2].map((i) => ({ title: clean(f[i] && f[i].title, 40), text: clean(f[i] && f[i].text, 220), link: safeLink(f[i] && f[i].link) || '#home' })),
        sections: { offers: bool(sec.offers), events: bool(sec.events), resources: bool(sec.resources), community: bool(sec.community) }
      };
    },
    about(v) {
      const a = v || {};
      return {
        heading: clean(a.heading, 80) || 'About us', intro: clean(a.intro, 300), body: text(a.body, 6000),
        values: (Array.isArray(a.values) ? a.values : []).map((x) => ({ title: clean(x && x.title, 50), text: clean(x && x.text, 200) })).filter((x) => x.title).slice(0, 8)
      };
    },
    faq(v) {
      return (Array.isArray(v) ? v : []).map((x) => ({ q: clean(x && x.q, 160), a: text(x && x.a, 1500) })).filter((x) => x.q && x.a).slice(0, 40);
    },
    pages(v) {
      const out = {};
      ['privacy', 'terms', 'shipping'].forEach((k) => { const p = (v && v[k]) || {}; out[k] = { title: clean(p.title, 80) || k, body: text(p.body, 20000) }; });
      return out;
    }
  };

  const SETTINGS_FIELDS = {
    siteName: ['s', 40], tagline: ['s', 60], email: ['s', 120], phone: ['s', 40], address: ['s', 200], hours: ['s', 120],
    currency: ['s', 3], taxRate: ['n', 0, 50], freeShippingOver: ['n', 0, 100000], commission: ['n', 0, 100], orderPrefix: ['s', 6],
    'payments.cod.on': ['b'], 'payments.cod.label': ['s', 60], 'payments.cod.note': ['s', 200],
    'payments.bank.on': ['b'], 'payments.bank.label': ['s', 60], 'payments.bank.note': ['t', 600],
    'announcement.on': ['b'], 'announcement.text': ['s', 160], 'announcement.link': ['l'],
    'theme.style': ['e', ['cosmos', 'storm']], 'theme.lightning': ['b'], 'theme.thunder': ['b'],
    'social.instagram': ['u'], 'social.facebook': ['u'], 'social.youtube': ['u']
  };
  function setPath(obj, path, val) {
    const parts = path.split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]] = o[parts[i]] || {};
    o[parts[parts.length - 1]] = val;
  }
  const strList = (v, max, each) => { const seen = new Set(); const out = []; (Array.isArray(v) ? v : []).forEach((x) => { const s = clean(x, each); if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push(s); } }); return out.slice(0, max); };

  /* ---------- prices, offers and totals ---------- */
  function takenCount(db, kind, ref) {
    let n = 0;
    for (const r of db.registrations) if (!r.cancelled && r.kind === kind && r.ref === ref) n += r.qty;
    return n;
  }
  function priceLines(db, rawLines, member) {
    const out = [];
    for (const raw of (Array.isArray(rawLines) ? rawLines : []).slice(0, 40)) {
      const kind = raw && raw.kind;
      const ref = String((raw && raw.ref) || '');
      if (!['product', 'event', 'workshop'].includes(kind)) continue;
      const want = int(raw.qty, 1, 99, 1);
      const line = { key: kind + ':' + ref, kind, ref, qty: want, unavailable: false, issue: '', title: 'This item', sub: '', date: '', img: '', unit: 0, max: 0, seller: '', ship: null };
      let src;
      if (kind === 'product') {
        src = db.products.find((x) => x.id === ref);
        if (src && src.status === 'active') Object.assign(line, { title: src.title, sub: src.variant || src.category, img: src.images[0] || '', unit: src.price, seller: src.sellerName, ship: src.shipping, max: Math.min(src.qty, src.maxPerOrder || 99) });
        else src = null;
      } else if (kind === 'event') {
        src = db.events.find((x) => x.id === ref);
        if (src && src.status === 'active' && src.ticketPrice > 0) {
          const left = src.capacity > 0 ? Math.max(0, src.capacity - takenCount(db, 'event', ref)) : 99;
          const free = !!member && src.memberFree;
          Object.assign(line, { title: src.title, sub: free ? 'Free for members' : 'Ticket', date: src.date, img: src.image, unit: free ? 0 : src.ticketPrice, max: Math.min(left, free ? 1 : 20), memberFree: free });
        } else src = null;
      } else {
        src = db.workshops.find((x) => x.id === ref);
        if (src && src.status === 'active') {
          const left = src.capacity > 0 ? Math.max(0, src.capacity - takenCount(db, 'workshop', ref)) : 99;
          Object.assign(line, { title: src.title, sub: 'Workshop', date: src.date, img: src.image, unit: src.price, max: Math.min(left, 20) });
        } else src = null;
      }
      if (!src) { line.qty = 0; line.unavailable = true; line.issue = 'No longer available'; }
      else if (line.max < 1) { line.qty = 0; line.unavailable = true; line.issue = 'Sold out'; }
      else if (want > line.max) { line.qty = line.max; line.issue = line.memberFree ? 'Members get one free place each' : 'Only ' + line.max + ' available'; }
      out.push(line);
    }
    return out;
  }
  function computeTotals(db, lines, code, nowMs) {
    const today = ymd(new Date(nowMs));
    const live = lines.filter((l) => !l.unavailable && l.qty > 0);
    const sub = live.reduce((s, l) => s + cents(l.unit) * l.qty, 0);
    const hasProducts = live.some((l) => l.kind === 'product');
    let ship = 0;
    for (const l of live) if (l.kind === 'product' && l.ship && !l.ship.free) ship += cents(l.ship.cost);
    const codeU = String(code || '').trim().toUpperCase();
    let best = null, shipOffer = null, codeMessage = '', codeFound = false;
    for (const o of db.offers) {
      if (!offerLive(o, today)) continue;
      if (o.code && o.code !== codeU) continue;
      if (o.code) codeFound = true;
      if (sub < cents(o.minSpend)) { if (o.code) codeMessage = 'Spend ' + db.settings.currency + round2((cents(o.minSpend) - sub) / 100).toFixed(2) + ' more to use this code.'; continue; }
      if (o.type === 'shipping') { if (hasProducts && !shipOffer) shipOffer = o; continue; }
      const d = o.type === 'percent' ? Math.round((sub * o.value) / 100) : Math.min(sub, cents(o.value));
      if (d > 0 && (!best || d > best.d)) best = { o, d };
    }
    if (codeU && !codeFound) codeMessage = 'That code is not valid or has expired.';
    const discount = best ? best.d : 0;
    const threshold = cents(db.settings.freeShippingOver);
    const freeShip = !!shipOffer || (threshold > 0 && hasProducts && sub >= threshold);
    if (freeShip) ship = 0;
    const tax = Math.round(((sub - discount) * db.settings.taxRate) / 100);
    const applied = [];
    if (best) applied.push({ id: best.o.id, name: best.o.name, code: best.o.code, saved: discount / 100 });
    if (shipOffer) applied.push({ id: shipOffer.id, name: shipOffer.name, code: shipOffer.code, saved: 0 });
    const codeApplied = !!codeU && applied.some((a) => a.code === codeU);
    return {
      subtotal: sub / 100, discount: discount / 100, shipping: ship / 100, tax: tax / 100, total: (sub - discount + ship + tax) / 100,
      freeShipping: freeShip, applied, codeApplied, codeMessage: codeApplied ? '' : codeMessage,
      count: live.reduce((n, l) => n + l.qty, 0), hasProducts
    };
  }

  /* ---------- what each visitor is allowed to see ---------- */
  const pub = (m) => (m ? { id: m.id, name: m.name, email: m.email, role: m.role, phone: m.phone || '', address: m.address || '', groups: m.groups || [], status: m.status, joinedAt: m.joinedAt } : null);
  function view(db, ctx) {
    const me = ctx.user || null;
    const isAdmin = !!me && me.role === 'admin';
    const today = ymd(new Date(ctx.now));
    const taken = {};
    for (const r of db.registrations) if (!r.cancelled) taken[r.kind + ':' + r.ref] = (taken[r.kind + ':' + r.ref] || 0) + r.qty;
    const live = (a) => (isAdmin ? a : a.filter((x) => x.status === 'active'));
    const visibleIds = new Set(db.products.filter((p) => p.status === 'active').map((p) => p.id));
    const v = {
      mode: ctx.mode || 'local', now: ctx.now, today, rev: db.rev || 0, savedAt: db.savedAt || 0,
      me: pub(me), settings: db.settings, content: db.content, taken, memberCount: db.members.filter((m) => m.role === 'member').length,
      products: live(db.products), events: live(db.events), workshops: live(db.workshops), articles: live(db.articles),
      offers: isAdmin ? db.offers : db.offers.filter((o) => o.public && offerLive(o, today)),
      groups: db.groups.map((g) => Object.assign({}, g, { members: db.members.filter((m) => (m.groups || []).includes(g.id)).length })),
      posts: db.posts.slice(-80).reverse(),
      reviews: db.reviews.filter((r) => isAdmin || visibleIds.has(r.productId))
    };
    if (me) {
      v.myOrders = db.orders.filter((o) => o.memberId === me.id);
      v.myRegs = db.registrations.filter((r) => r.memberId === me.id && !r.cancelled);
      v.mySubmissions = { products: db.products.filter((p) => p.sellerId === me.id), events: db.events.filter((e) => e.hostId === me.id) };
    }
    if (isAdmin) {
      v.members = db.members.map(pub);
      v.orders = db.orders;
      v.messages = db.messages;
      v.registrations = db.registrations;
    }
    return v;
  }

  /* ---------- actions ---------- */
  const H = {};
  const needAdmin = (ctx) => { if (!ctx.user) throw new AZError('Please sign in.', 401); if (ctx.user.role !== 'admin') throw new AZError('Only the site admin can do that.', 403); };
  const needMember = (ctx) => { if (!ctx.user) throw new AZError('Please sign in first.', 401); };

  H.signup = async (db, p, ctx) => {
    const name = clean(p.name, 80);
    const email = clean(p.email, 120).toLowerCase();
    const pw = String(p.password || '');
    if (name.length < 2) throw new AZError('Enter your full name.');
    if (!EMAIL_RE.test(email)) throw new AZError('Enter a valid email address.');
    if (pw.length < 8) throw new AZError('Use at least 8 characters for the password.');
    if (db.members.some((m) => m.email === email)) throw new AZError('An account with this email already exists. Try signing in.', 409);
    const m = { id: uid('m', 10), name, email, role: 'member', status: 'active', joinedAt: ctx.now, groups: [], phone: '', address: '', pass: await ctx.hash(pw) };
    db.members.push(m);
    ctx.login(m.id);
    return pub(m);
  };
  /* members sign in with their email; the admin signs in with the ID "admin" (sent as `username`) */
  H.login = async (db, p, ctx) => {
    const byId = !!clean(p.username, 120);
    const who = clean(byId ? p.username : p.email, 120).toLowerCase();
    const m = who && db.members.find((x) => (byId ? x.username === who : x.email === who));
    if (!m || !(await ctx.verify(String(p.password || ''), m.pass))) throw new AZError('That ' + (byId ? 'ID' : 'email') + ' and password do not match.', 401);
    if (m.status !== 'active') throw new AZError('This account is suspended. Please contact us.', 403);
    ctx.login(m.id);
    return pub(m);
  };
  H.logout = async (db, p, ctx) => { ctx.login(null); return true; };
  /* There is no action that creates an admin or promotes a member: the one admin account is made by ensureAdmin() below,
     and signup() above only ever makes members. */
  H.changePassword = async (db, p, ctx) => {
    needMember(ctx);
    const m = db.members.find((x) => x.id === ctx.user.id);
    if (!(await ctx.verify(String(p.current || ''), m.pass))) throw new AZError('Your current password is not right.', 403);
    if (String(p.next || '').length < 8) throw new AZError('Use at least 8 characters for the new password.');
    m.pass = await ctx.hash(String(p.next));
    return true;
  };
  H.profileSave = async (db, p, ctx) => {
    needMember(ctx);
    const m = db.members.find((x) => x.id === ctx.user.id);
    const name = clean(p.name, 80);
    if (name.length < 2) throw new AZError('Enter your full name.');
    m.name = name; m.phone = clean(p.phone, 40); m.address = clean(p.address, 240);
    return pub(m);
  };

  H.quote = async (db, p, ctx) => {
    const lines = priceLines(db, p.lines, !!ctx.user);
    return Object.assign({ lines }, computeTotals(db, lines, p.code, ctx.now));
  };
  H.placeOrder = async (db, p, ctx) => {
    const lines = priceLines(db, p.lines, !!ctx.user);
    if (!lines.length) throw new AZError('Your cart is empty.');
    const bad = lines.find((l) => l.unavailable || l.issue);
    if (bad) throw new AZError(bad.title + ': ' + (bad.issue || 'not available') + '. Please update your cart.', 409);
    const t = computeTotals(db, lines, p.code, ctx.now);
    const c = p.customer || {};
    const name = clean(c.name, 80), email = clean(c.email, 120).toLowerCase();
    if (name.length < 2) throw new AZError('Enter your name.');
    if (!EMAIL_RE.test(email)) throw new AZError('Enter a valid email address.');
    const a = p.address || {};
    const address = { line1: clean(a.line1, 120), line2: clean(a.line2, 120), city: clean(a.city, 60), region: clean(a.region, 60), postcode: clean(a.postcode, 20), country: clean(a.country, 60) };
    if (t.hasProducts && (!address.line1 || !address.city || !address.postcode)) throw new AZError('Enter your delivery address.');
    const pay = db.settings.payments;
    const method = t.total > 0 ? pick(p.payment, ['cod', 'bank'].filter((k) => pay[k].on), '') : 'none';
    if (!method) throw new AZError('Choose a payment method.');
    const id = uid('o', 12);
    const order = {
      id, number: (db.settings.orderPrefix || 'AZ') + '-' + (1001 + db.seq++), createdAt: ctx.now, memberId: ctx.user ? ctx.user.id : null,
      customer: { name, email, phone: clean(c.phone, 40) }, address, note: text(p.note, 500), payment: method,
      lines: lines.map((l) => ({ kind: l.kind, ref: l.ref, title: l.title, sub: l.sub, date: l.date, img: l.img, unit: l.unit, qty: l.qty, seller: l.seller })),
      subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, tax: t.tax, total: t.total, offers: t.applied.map((x) => x.name + (x.code ? ' (' + x.code + ')' : '')),
      status: t.total > 0 ? 'pending' : 'paid', history: [{ at: ctx.now, status: t.total > 0 ? 'pending' : 'paid' }]
    };
    for (const l of lines) {
      if (l.kind === 'product') { const s = db.products.find((x) => x.id === l.ref); s.qty -= l.qty; s.sold = (s.sold || 0) + l.qty; }
      else db.registrations.push({ id: uid('r', 10), kind: l.kind, ref: l.ref, memberId: ctx.user ? ctx.user.id : null, name, email, qty: l.qty, via: 'order', orderId: id, createdAt: ctx.now, cancelled: false });
    }
    t.applied.forEach((x) => { const o = db.offers.find((y) => y.id === x.id); if (o) o.used = (o.used || 0) + 1; });
    db.orders.push(order);
    return order;
  };
  H.orderGet = async (db, p, ctx) => {
    const o = db.orders.find((x) => x.id === String(p.id));
    if (!o) throw new AZError('We could not find that order.', 404);
    const admin = ctx.user && ctx.user.role === 'admin';
    if (!admin && o.memberId && (!ctx.user || ctx.user.id !== o.memberId)) throw new AZError('Please sign in to see this order.', 403);
    return o;
  };
  H.orderStatus = async (db, p, ctx) => {
    needAdmin(ctx);
    const o = db.orders.find((x) => x.id === p.id);
    if (!o) throw new AZError('Order not found.', 404);
    const status = pick(p.status, ORDER_STATUS, '');
    if (!status || status === o.status) return o;
    if (o.status === 'cancelled' || o.status === 'refunded') throw new AZError('This order is closed and cannot be changed.');
    if (status === 'cancelled' || status === 'refunded') {
      for (const l of o.lines) if (l.kind === 'product') { const s = db.products.find((x) => x.id === l.ref); if (s) { s.qty += l.qty; s.sold = Math.max(0, (s.sold || 0) - l.qty); } }
      db.registrations.forEach((r) => { if (r.orderId === o.id) r.cancelled = true; });
    }
    o.status = status;
    o.history.push({ at: ctx.now, status });
    return o;
  };

  H.register = async (db, p, ctx) => {
    needMember(ctx);
    const kind = pick(p.kind, ['event', 'workshop'], '');
    const src = kind === 'event' ? db.events.find((x) => x.id === p.ref && x.status === 'active') : db.workshops.find((x) => x.id === p.ref && x.status === 'active');
    if (!src) throw new AZError('That booking is no longer available.', 404);
    const free = kind === 'event' ? (src.memberFree || !(src.ticketPrice > 0)) : !(src.price > 0);
    if (!free) throw new AZError('This one needs a ticket. Add it to your cart instead.');
    if (db.registrations.some((r) => !r.cancelled && r.kind === kind && r.ref === src.id && r.memberId === ctx.user.id)) throw new AZError('You are already on the list.', 409);
    if (src.capacity > 0 && takenCount(db, kind, src.id) >= src.capacity) throw new AZError('Sorry, this one is full.', 409);
    const r = { id: uid('r', 10), kind, ref: src.id, memberId: ctx.user.id, name: ctx.user.name, email: ctx.user.email, qty: 1, via: 'rsvp', orderId: '', createdAt: ctx.now, cancelled: false };
    db.registrations.push(r);
    return r;
  };
  H.unregister = async (db, p, ctx) => {
    needMember(ctx);
    db.registrations.forEach((r) => { if (!r.cancelled && r.kind === p.kind && r.ref === p.ref && r.memberId === ctx.user.id && r.via === 'rsvp') r.cancelled = true; });
    return true;
  };

  H.contact = async (db, p, ctx) => {
    if (clean(p.website, 200)) return true; // spam trap field
    const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), msg = text(p.text, 3000);
    if (name.length < 2) throw new AZError('Enter your name.');
    if (!EMAIL_RE.test(email)) throw new AZError('Enter a valid email address.');
    if (msg.length < 5) throw new AZError('Write a short message.');
    db.messages.push({ id: uid('msg', 10), name, email, subject: clean(p.subject, 100) || 'General question', text: msg, createdAt: ctx.now, read: false });
    if (db.messages.length > 1000) db.messages.splice(0, db.messages.length - 1000);
    return true;
  };

  H.groupJoin = async (db, p, ctx) => {
    needMember(ctx);
    const g = db.groups.find((x) => x.id === p.id);
    const m = db.members.find((x) => x.id === ctx.user.id);
    if (!g) throw new AZError('Group not found.', 404);
    m.groups = m.groups || [];
    if (!m.groups.includes(g.id)) m.groups.push(g.id);
    return true;
  };
  H.groupLeave = async (db, p, ctx) => {
    needMember(ctx);
    const m = db.members.find((x) => x.id === ctx.user.id);
    m.groups = (m.groups || []).filter((id) => id !== p.id);
    return true;
  };
  H.postCreate = async (db, p, ctx) => {
    needMember(ctx);
    const t = text(p.text, 500);
    if (t.length < 2) throw new AZError('Write a message first.');
    const gid = db.groups.some((g) => g.id === p.groupId) ? p.groupId : '';
    const post = { id: uid('po', 10), memberId: ctx.user.id, name: ctx.user.name, text: t, groupId: gid, createdAt: ctx.now };
    db.posts.push(post);
    if (db.posts.length > 2000) db.posts.splice(0, db.posts.length - 2000);
    return post;
  };
  H.postDelete = async (db, p, ctx) => {
    needMember(ctx);
    const i = db.posts.findIndex((x) => x.id === p.id);
    if (i < 0) return true;
    if (ctx.user.role !== 'admin' && db.posts[i].memberId !== ctx.user.id) throw new AZError('You can only delete your own posts.', 403);
    db.posts.splice(i, 1);
    return true;
  };
  H.reviewSave = async (db, p, ctx) => {
    needMember(ctx);
    const prod = db.products.find((x) => x.id === p.productId && x.status === 'active');
    if (!prod) throw new AZError('Product not found.', 404);
    const stars = int(p.stars, 1, 5, 5);
    const t = text(p.text, 800);
    const old = db.reviews.find((r) => r.productId === prod.id && r.memberId === ctx.user.id);
    if (old) Object.assign(old, { stars, text: t, createdAt: ctx.now });
    else db.reviews.push({ id: uid('rv', 10), productId: prod.id, memberId: ctx.user.id, name: ctx.user.name, stars, text: t, createdAt: ctx.now });
    return true;
  };
  H.reviewDelete = async (db, p, ctx) => {
    needMember(ctx);
    const i = db.reviews.findIndex((x) => x.id === p.id);
    if (i < 0) return true;
    if (ctx.user.role !== 'admin' && db.reviews[i].memberId !== ctx.user.id) throw new AZError('You can only delete your own review.', 403);
    db.reviews.splice(i, 1);
    return true;
  };

  /* generic create / update / delete for the things the admin manages (members can send their own listings and events) */
  H.save = async (db, p, ctx) => {
    const col = String(p.collection || '');
    const meta = COLS[col];
    if (!meta) throw new AZError('Unknown section.', 404);
    needMember(ctx);
    const admin = ctx.user.role === 'admin';
    if (!admin && !meta.member) throw new AZError('Only the site admin can do that.', 403);
    const list = db[col];
    const inc = p.doc || {};
    const old = inc.id ? list.find((x) => x.id === inc.id) : null;
    if (old && !admin && old[meta.owner] !== ctx.user.id) throw new AZError('You can only change your own submissions.', 403);
    const o = NORM[col](inc, db, ctx, old);
    if (!admin) {
      if (o.status !== 'draft') o.status = 'pending';
      o.featured = false;
    }
    if (old) {
      Object.assign(old, o, { updatedAt: ctx.now, sample: false });
      return old;
    }
    const doc = Object.assign({ id: uid(meta.prefix, 8), createdAt: ctx.now, sample: false }, col === 'products' ? { sold: 0, sellerId: admin ? null : ctx.user.id, sellerName: admin ? 'A to Z' : ctx.user.name } : {}, col === 'events' ? { hostId: admin ? null : ctx.user.id } : {}, col === 'offers' ? { used: 0 } : {}, o);
    list.push(doc);
    return doc;
  };
  H.remove = async (db, p, ctx) => {
    const col = String(p.collection || '');
    const meta = COLS[col];
    if (!meta) throw new AZError('Unknown section.', 404);
    needMember(ctx);
    const admin = ctx.user.role === 'admin';
    const list = db[col];
    const i = list.findIndex((x) => x.id === p.id);
    if (i < 0) return true;
    if (!admin && (!meta.member || list[i][meta.owner] !== ctx.user.id)) throw new AZError('You can only delete your own submissions.', 403);
    list.splice(i, 1);
    if (col === 'groups') db.members.forEach((m) => { m.groups = (m.groups || []).filter((g) => g !== p.id); });
    if (col === 'products') db.reviews = db.reviews.filter((r) => r.productId !== p.id);
    return true;
  };
  H.setStatus = async (db, p, ctx) => {
    needAdmin(ctx);
    const meta = COLS[String(p.collection || '')];
    if (!meta) throw new AZError('Unknown section.', 404);
    const x = db[p.collection].find((y) => y.id === p.id);
    if (!x) throw new AZError('Not found.', 404);
    const status = pick(p.status, ['active', 'draft', 'pending'], '');
    if (!status) throw new AZError('Unknown status.');
    if (status === 'active' && p.collection === 'products' && !x.images.length) throw new AZError('Add a photo before listing this item.');
    x.status = status;
    return x;
  };

  H.settingsSave = async (db, p, ctx) => {
    needAdmin(ctx);
    const d = p.patch || {};
    const s = db.settings;
    for (const path of Object.keys(d)) {
      const f = SETTINGS_FIELDS[path];
      if (!f) continue;
      const v = d[path];
      let out;
      if (f[0] === 's') out = clean(v, f[1]);
      else if (f[0] === 't') out = text(v, f[1]);
      else if (f[0] === 'n') out = round2(num(v, f[1], f[2]));
      else if (f[0] === 'b') out = bool(v);
      else if (f[0] === 'e') out = pick(v, f[1], f[1][0]);
      else if (f[0] === 'l') out = safeLink(v);
      else out = /^https?:\/\/[^\s"'<>]+$/i.test(String(v || '').trim()) ? String(v).trim().slice(0, 300) : '';
      if (path === 'siteName' && !out) out = 'A to Z';
      if (path === 'currency' && !out) out = '£';
      setPath(s, path, out);
    }
    if ('categories' in d) { const l = strList(d.categories, 30, 40); if (l.length) s.categories = l; }
    if ('workshopCategories' in d) { const l = strList(d.workshopCategories, 30, 40); if (l.length) s.workshopCategories = l; }
    if ('eventCategories' in d && Array.isArray(d.eventCategories)) {
      const seen = new Set();
      const l = [];
      d.eventCategories.forEach((c) => {
        const label = clean(c && c.label, 40);
        if (!label) return;
        let id = clean(c && c.id, 30) || slug(label) || 'cat';
        while (seen.has(id)) id += '-2';
        seen.add(id);
        l.push({ id, label, tone: pick(c && c.tone, ['teal', 'orange'], 'teal') });
      });
      if (l.length) s.eventCategories = l.slice(0, 12);
    }
    return s;
  };
  H.contentSave = async (db, p, ctx) => {
    needAdmin(ctx);
    const key = String(p.key || '');
    if (!CONTENT_NORM[key]) throw new AZError('Unknown content section.', 404);
    db.content[key] = CONTENT_NORM[key](p.value);
    return db.content[key];
  };

  H.memberSave = async (db, p, ctx) => {
    needAdmin(ctx);
    const m = db.members.find((x) => x.id === p.id);
    if (!m) throw new AZError('Member not found.', 404);
    if (m.role === 'admin' && m.id !== ctx.user.id) throw new AZError('You cannot change another admin.', 403);
    if (p.status && m.role !== 'admin') m.status = pick(p.status, ['active', 'suspended'], m.status);
    if (p.name) m.name = clean(p.name, 80) || m.name;
    if (p.password) {
      if (String(p.password).length < 8) throw new AZError('Use at least 8 characters for the password.');
      m.pass = await ctx.hash(String(p.password));
    }
    return pub(m);
  };
  H.memberRemove = async (db, p, ctx) => {
    needAdmin(ctx);
    const i = db.members.findIndex((x) => x.id === p.id);
    if (i < 0) return true;
    if (db.members[i].role === 'admin') throw new AZError('Admin accounts cannot be removed here.', 403);
    db.members.splice(i, 1);
    db.posts = db.posts.filter((x) => x.memberId !== p.id);
    db.reviews = db.reviews.filter((x) => x.memberId !== p.id);
    return true;
  };
  H.messageSave = async (db, p, ctx) => {
    needAdmin(ctx);
    const m = db.messages.find((x) => x.id === p.id);
    if (m) m.read = bool(p.read);
    return true;
  };
  H.messageRemove = async (db, p, ctx) => {
    needAdmin(ctx);
    db.messages = db.messages.filter((x) => x.id !== p.id);
    return true;
  };

  const EXPORT_KEYS = ['settings', 'content', 'products', 'events', 'workshops', 'offers', 'articles', 'groups'];
  H.dataExport = async (db, p, ctx) => {
    needAdmin(ctx);
    const out = { app: 'atoz', version: 1, exportedAt: ctx.now };
    EXPORT_KEYS.forEach((k) => { out[k] = db[k]; });
    return out;
  };
  H.dataImport = async (db, p, ctx) => {
    needAdmin(ctx);
    const d = p.data;
    if (!d || d.app !== 'atoz') throw new AZError('That does not look like an A to Z export.');
    const next = {};
    for (const col of Object.keys(COLS)) {
      next[col] = (Array.isArray(d[col]) ? d[col] : []).slice(0, 5000).map((doc) => {
        const n = NORM[col](doc || {}, Object.assign({}, db, { offers: [], settings: d.settings && d.settings.eventCategories ? Object.assign({}, db.settings, { eventCategories: d.settings.eventCategories }) : db.settings }), ctx, null);
        const keep = {};
        ['createdAt', 'sold', 'sellerId', 'sellerName', 'hostId', 'used'].forEach((k) => { if (doc && doc[k] != null) keep[k] = doc[k]; });
        return Object.assign({ id: /^[\w-]{1,40}$/.test(String(doc && doc.id)) ? doc.id : uid(COLS[col].prefix, 8), createdAt: ctx.now, sample: false }, keep, n);
      });
    }
    if (d.settings) {
      const tmp = { settings: db.settings };
      const flat = {};
      Object.keys(SETTINGS_FIELDS).forEach((k) => { const v = k.split('.').reduce((o, x) => (o == null ? o : o[x]), d.settings); if (v !== undefined) flat[k] = v; });
      ['categories', 'workshopCategories', 'eventCategories'].forEach((k) => { if (d.settings[k]) flat[k] = d.settings[k]; });
      await H.settingsSave(db, { patch: flat }, ctx);
    }
    if (d.content) Object.keys(CONTENT_NORM).forEach((k) => { if (d.content[k] !== undefined) db.content[k] = CONTENT_NORM[k](d.content[k]); });
    Object.keys(next).forEach((k) => { db[k] = next[k]; });
    return true;
  };
  H.clearSample = async (db, p, ctx) => {
    needAdmin(ctx);
    let n = 0;
    Object.keys(COLS).forEach((col) => { const before = db[col].length; db[col] = db[col].filter((x) => !x.sample); n += before - db[col].length; });
    db.reviews = db.reviews.filter((r) => db.products.some((x) => x.id === r.productId));
    return n;
  };
  H.resetSample = async (db, p, ctx) => {
    needAdmin(ctx);
    const fresh = seed(p.IMG || {}, ctx.now);
    Object.keys(COLS).forEach((col) => { db[col] = db[col].filter((x) => !x.sample).concat(fresh[col].filter((x) => !db[col].some((y) => y.id === x.id))); });
    return true;
  };

  const READS = new Set(['quote', 'orderGet', 'dataExport']);
  async function dispatch(db, action, payload, ctx) {
    const fn = H[action];
    if (!fn) throw new AZError('Unknown action: ' + action, 404);
    const result = await fn(db, payload || {}, ctx);
    const wrote = !READS.has(action);
    if (wrote) db.rev = (db.rev || 0) + 1; // goes up with every change, so any window can tell it is out of date
    return { result, wrote };
  }
  /* ---------- the one admin account ----------
     There is exactly one admin and it is always there: ID "admin", password "admin" until the owner changes the
     password (Settings, Security). Nothing in the app can create another admin or promote a member, and sign-up only
     ever makes members. The stored password is a PBKDF2-SHA256 hash in the format the browser and the server both
     write and check; it is only used when the account is first made, so a changed password is never put back. */
  const ADMIN_ID = 'm-admin';
  const ADMIN_LOGIN = 'admin';
  const ADMIN_START_PASS = 'pbkdf2$150000$QSB0byBaIGFkbWluIDAxIQ==$wt/KYz3Zdsg8opc9BRAoSX3KeKKYKF96vcsUXEQN2Gs=';
  function ensureAdmin(db) {
    let a = db.members.find((m) => m.id === ADMIN_ID);
    if (!a) {
      a = { id: ADMIN_ID, name: 'Admin', email: 'admin@example.com', role: 'admin', status: 'active', joinedAt: db.createdAt || Date.now(), groups: [], phone: '', address: '', pass: ADMIN_START_PASS };
      db.members.unshift(a);
    }
    a.role = 'admin'; a.status = 'active'; a.username = ADMIN_LOGIN;
    if (!a.pass) a.pass = ADMIN_START_PASS;
    // an admin made any other way (an older version let the first visitor set one up) becomes an ordinary member
    db.members.forEach((m) => { if (m !== a && m.role === 'admin') m.role = 'member'; if (m !== a && m.username) delete m.username; });
  }
  /* back to the starting password ("admin"): for an owner who has forgotten theirs (node server.js --reset-admin) */
  function resetAdmin(db) { ensureAdmin(db); const a = db.members.find((m) => m.id === ADMIN_ID); a.pass = ADMIN_START_PASS; return a; }
  function ensure(db) {
    ['members', 'orders', 'messages', 'posts', 'reviews', 'registrations', 'products', 'events', 'workshops', 'offers', 'articles', 'groups'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; });
    if (typeof db.seq !== 'number') db.seq = 0;
    ensureAdmin(db);
    if ((db.v || 1) < 2) {
      // version 2: prices are in pounds. Only the old default symbol is changed, and only once, so a symbol chosen later stays.
      if (db.settings && db.settings.currency === '$') db.settings.currency = '£';
      db.offers.forEach((o) => { if (o && o.sample) { o.name = String(o.name || '').replace(/\$(?=\d)/g, '£'); o.description = String(o.description || '').replace(/\$(?=\d)/g, '£'); } });
      db.v = 2;
    }
    return db;
  }

  return { AZError, seed, view, dispatch, ensure, resetAdmin, priceLines, computeTotals, helpers: { round2, cents, ymd, offerLive, safeUrl, safeLink, slug, uid, isDate, isTime, CONDITIONS, ORDER_STATUS, EMAIL_RE } };
});
