/* A to Z store: browser storage, the two ways of reaching the data (in this browser, or on the Node server),
   password hashing, the shopping cart and photo processing. Everything is attached to window.AZ. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});
  const Core = g.AZCore;
  const DB_KEY = 'atoz.db.v1';
  const SESSION_KEY = 'atoz.session.v1';
  const REV_KEY = 'atoz.rev.v1';
  const CART_KEY = 'atoz.cart.v2';

  /* a storage call that never answers (some locked-down windows do this) must not freeze the site */
  const within = (p, ms, what) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(what + ' did not answer')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

  /* ---------- key/value drivers: IndexedDB, then localStorage, then plain memory ---------- */
  function memoryDriver() {
    const m = new Map();
    return { name: 'memory', get: async (k) => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); } };
  }
  function lsDriver() {
    const ls = g.localStorage;
    ls.setItem('__az__', '1');
    ls.removeItem('__az__');
    return { name: 'localStorage', get: async (k) => ls.getItem(k), set: async (k, v) => { ls.setItem(k, v); }, del: async (k) => { ls.removeItem(k); } };
  }
  function idbDriver() {
    return new Promise((resolve, reject) => {
      let req;
      try { req = g.indexedDB.open('atoz', 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onerror = () => reject(req.error || new Error('indexedDB failed'));
      req.onblocked = () => reject(new Error('indexedDB blocked'));
      req.onsuccess = () => {
        const db = req.result;
        const tx = (mode, fn) => new Promise((res, rej) => {
          let r;
          try {
            const t = db.transaction('kv', mode);
            r = fn(t.objectStore('kv'));
            t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
            t.onerror = () => rej(t.error);
            t.onabort = () => rej(t.error || new Error('aborted'));
          } catch (e) { rej(e); }
        });
        resolve({
          name: 'indexedDB',
          get: (k) => within(tx('readonly', (s) => s.get(k)), 10000, 'storage').then((v) => (v === undefined ? null : v)),
          set: (k, v) => within(tx('readwrite', (s) => s.put(v, k)), 15000, 'storage'),
          del: (k) => within(tx('readwrite', (s) => s.delete(k)), 10000, 'storage')
        });
      };
    });
  }
  async function pickDriver() {
    try {
      if (g.indexedDB) { const d = await within(idbDriver(), 4000, 'indexedDB'); await d.set('__az__', '1'); await d.del('__az__'); return d; }
    } catch (e) { /* fall through */ }
    try { return lsDriver(); } catch (e) { /* fall through */ }
    return memoryDriver();
  }

  /* ---------- passwords: PBKDF2-SHA256 (WebCrypto, with a small pure-JS fallback for plain-http pages) ---------- */
  const K256 = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const IV256 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const SCHED = new Uint32Array(64);
  function compress(H, M, o) {
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], gg = H[6], h = H[7];
    for (let i = 0; i < 16; i++) SCHED[i] = M[o + i];
    for (let i = 16; i < 64; i++) {
      const x = SCHED[i - 15], y = SCHED[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      SCHED[i] = (SCHED[i - 16] + s0 + SCHED[i - 7] + s1) | 0;
    }
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (h + S1 + ((e & f) ^ (~e & gg)) + K256[i] + SCHED[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = gg; gg = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + gg) | 0; H[7] = (H[7] + h) | 0;
  }
  function wordsOf(bytes) {
    const n = Math.ceil(bytes.length / 4);
    const w = new Uint32Array(n);
    for (let i = 0; i < bytes.length; i++) w[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    return w;
  }
  /* finish a hash from `state`, which has already absorbed `prior` bytes, with the final `bytes` */
  function finish(state, bytes, prior) {
    const total = prior + bytes.length;
    const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const bits = total * 8;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 4, bits >>> 0);
    dv.setUint32(padded.length - 8, Math.floor(bits / 4294967296));
    const H = Int32Array.from(state);
    const M = new Uint32Array(padded.length / 4);
    for (let i = 0; i < M.length; i++) M[i] = dv.getUint32(i * 4);
    for (let o = 0; o < M.length; o += 16) compress(H, M, o);
    return H;
  }
  function pbkdf2Js(pw, salt, iterations) {
    let key = pw;
    if (key.length > 64) { const hh = finish(IV256, key, 0); key = new Uint8Array(32); new DataView(key.buffer); hh.forEach((v, i) => new DataView(key.buffer).setUint32(i * 4, v >>> 0)); }
    const ipad = new Uint8Array(64).fill(0x36), opad = new Uint8Array(64).fill(0x5c);
    for (let i = 0; i < key.length; i++) { ipad[i] ^= key[i]; opad[i] ^= key[i]; }
    const Hi = Int32Array.from(IV256), Ho = Int32Array.from(IV256);
    compress(Hi, wordsOf(ipad), 0);
    compress(Ho, wordsOf(opad), 0);
    const first = new Uint8Array(salt.length + 4);
    first.set(salt);
    first[first.length - 1] = 1;
    let u = finish(Ho, (() => { const inner = finish(Hi, first, 64); const b = new Uint8Array(32); inner.forEach((v, i) => new DataView(b.buffer).setUint32(i * 4, v >>> 0)); return b; })(), 64);
    const t = Int32Array.from(u);
    const blk = new Uint32Array(16);
    const st = new Int32Array(8);
    for (let n = 1; n < iterations; n++) {
      blk.fill(0); for (let i = 0; i < 8; i++) blk[i] = u[i] >>> 0; blk[8] = 0x80000000; blk[15] = 768;
      st.set(Hi); compress(st, blk, 0);
      blk.fill(0); for (let i = 0; i < 8; i++) blk[i] = st[i] >>> 0; blk[8] = 0x80000000; blk[15] = 768;
      st.set(Ho); compress(st, blk, 0);
      u = Int32Array.from(st);
      for (let i = 0; i < 8; i++) t[i] ^= u[i];
    }
    const out = new Uint8Array(32);
    t.forEach((v, i) => new DataView(out.buffer).setUint32(i * 4, v >>> 0));
    return out;
  }
  const textBytes = (s) => new TextEncoder().encode(s);
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(pw, salt, iter) {
    const subtle = g.crypto && g.crypto.subtle;
    if (subtle) {
      const key = await subtle.importKey('raw', textBytes(pw), 'PBKDF2', false, ['deriveBits']);
      return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
    }
    return pbkdf2Js(textBytes(pw), salt, iter);
  }
  AZ.crypto = {
    pbkdf2Js,
    async hash(pw) {
      const iter = g.crypto && g.crypto.subtle ? 150000 : 20000;
      const salt = g.crypto.getRandomValues(new Uint8Array(16));
      return 'pbkdf2$' + iter + '$' + toB64(salt) + '$' + toB64(await derive(pw, salt, iter));
    },
    async verify(pw, stored) {
      const p = String(stored || '').split('$');
      if (p[0] !== 'pbkdf2' || p.length !== 4) return false;
      const got = toB64(await derive(pw, fromB64(p[2]), Number(p[1])));
      let diff = got.length ^ p[3].length;
      for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ (p[3].charCodeAt(i) || 0);
      return diff === 0;
    }
  };

  /* ---------- adapter 1: the whole shop runs in this browser ----------
     The data lives in this browser's storage. Several windows of the same site share it, so before every change the latest
     copy is read back (another window may have saved since), changes are queued one at a time across windows, and the other
     windows are told afterwards so what they show catches up. */
  function LocalAdapter(driver) {
    let db = null;
    let session = null;
    let rev = '';
    let savedAt = 0;
    let chain = Promise.resolve();
    let onExternal = null;
    const channel = typeof g.BroadcastChannel === 'function' ? (() => { try { return new g.BroadcastChannel('atoz-sync'); } catch (e) { return null; } })() : null;
    const makeRev = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const load = async () => {
      const raw = await driver.get(DB_KEY);
      db = raw ? Core.ensure(JSON.parse(raw)) : null;
      rev = (await driver.get(REV_KEY).catch(() => '')) || '';
      savedAt = (db && db.savedAt) || 0;
    };
    const persist = async () => {
      db.savedAt = Date.now();
      await driver.set(DB_KEY, JSON.stringify(db));
      rev = makeRev();
      savedAt = db.savedAt;
      await driver.set(REV_KEY, rev).catch(() => {});
      if (channel) { try { channel.postMessage({ rev }); } catch (e) { /* not fatal */ } }
    };
    /* another window may have saved since we last looked: pick its copy up before changing anything */
    const fresh = async () => {
      if (driver.name === 'memory') return;
      let r;
      try { r = await driver.get(REV_KEY); } catch (e) { return; }
      if (r && r !== rev) { try { await load(); } catch (e) { /* keep what we have */ } if (!db) db = Core.ensure(Core.seed(g.IMG, Date.now())); }
    };
    /* one change at a time across every open window (where the browser can do that) */
    async function exclusive(fn) {
      const L = g.navigator && g.navigator.locks;
      if (!L || driver.name === 'memory') return fn();
      let started = false;
      try { return await L.request('atoz-db', async () => { started = true; return fn(); }); }
      catch (e) { if (started) throw e; return fn(); }
    }
    const ctx = () => ({
      now: Date.now(), mode: 'local',
      user: session ? db.members.find((m) => m.id === session) || null : null,
      hash: AZ.crypto.hash, verify: AZ.crypto.verify, login: (id) => { session = id; }
    });
    /* everything that reads or changes the data goes through this one queue (and, across windows, the lock above) */
    const enqueue = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    if (channel) {
      channel.onmessage = (m) => {
        if (!m || !m.data || !m.data.rev || m.data.rev === rev) return;
        enqueue(() => exclusive(async () => { await load(); if (!db) db = Core.ensure(Core.seed(g.IMG, Date.now())); })).then(() => { if (onExternal) onExternal(); }).catch(() => {});
      };
    }
    return {
      mode: 'local', driverName: driver.name,
      lastSaved: () => savedAt,
      setExternalHandler(fn) { onExternal = fn; },
      async init() {
        try { await load(); } catch (e) { db = null; }
        if (!db) { db = Core.ensure(Core.seed(g.IMG, Date.now())); try { await persist(); } catch (e) { /* kept in memory */ } }
        session = (await driver.get(SESSION_KEY).catch(() => null)) || null;
        return Core.view(db, ctx());
      },
      /* re-read what is saved (another window, or this one coming back into view) and report the current state */
      refresh() {
        return enqueue(() => exclusive(async () => { await fresh(); return Core.view(db, ctx()); }));
      },
      call(action, payload) {
        return enqueue(() => exclusive(async () => {
          await fresh();
          const before = session;
          let out;
          try { out = await Core.dispatch(db, action, payload, ctx()); }
          catch (e) { session = before; try { await load(); } catch (x) { /* keep what we have */ } throw e; }
          if (out.wrote) {
            try { await persist(); }
            catch (e) { session = before; await load().catch(() => {}); throw new Core.AZError(driver.name === 'memory' ? 'This window cannot save anything, so that change was not kept.' : 'Your browser could not save that. Its storage may be full: try smaller photos or remove something you no longer need.'); }
          }
          if (session !== before) driver.set(SESSION_KEY, session || '').catch(() => {});
          return { result: out.result, state: Core.view(db, ctx()) };
        }));
      }
    };
  }

  /* ---------- adapter 2: the Node server (server.js) holds the data ---------- */
  function RemoteAdapter() {
    const send = async (path, body) => {
      let r;
      try {
        r = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' });
      } catch (e) { throw new Error('Cannot reach the server. Check your connection and try again.'); }
      let j = null;
      try { j = await r.json(); } catch (e) { /* not json */ }
      if (!r.ok || !j || j.error) { const err = new Error((j && j.error) || 'The server could not do that (' + r.status + ').'); err.code = r.status; throw err; }
      return j;
    };
    return {
      mode: 'remote', driverName: 'server',
      lastSaved: () => 0,
      setExternalHandler() { /* the server is asked again from time to time instead (see AZ.db.watch) */ },
      async init() { return (await send('api/state')).state; },
      async refresh() { return (await send('api/state')).state; },
      async call(action, payload) { const j = await send('api/rpc', { action, payload }); return { result: j.result, state: j.state }; }
    };
  }

  /* ---------- the facade the pages use ---------- */
  const listeners = new Set();
  AZ.db = {
    adapter: null, state: null, storage: null, persisted: null,
    async init() {
      this.storage = await pickDriver();
      this.adapter = g.AZ_SERVER ? RemoteAdapter() : LocalAdapter(this.storage);
      this.state = await this.adapter.init();
      this.adapter.setExternalHandler(() => { this.refresh().catch(() => {}); });
      await AZ.cart.init(this.storage);
      return this.state;
    },
    get mode() { return this.adapter ? this.adapter.mode : 'local'; },
    get persistent() { return this.mode === 'remote' || (this.storage && this.storage.name !== 'memory'); },
    /* where the data is kept and whether other people will see changes, for the admin pages */
    status() {
      const remote = this.mode === 'remote';
      return {
        mode: remote ? 'server' : (this.persistent ? 'browser' : 'memory'),
        driver: remote ? 'server' : (this.storage ? this.storage.name : 'memory'),
        shared: remote,
        persisted: this.persisted,
        lastSaved: remote ? (this.state && this.state.savedAt) || 0 : (this.adapter && this.adapter.lastSaved ? this.adapter.lastSaved() : 0)
      };
    },
    /* ask the browser to keep this site's data even when it is short of space (the owner's own browser only) */
    async keepData() {
      try {
        const st = g.navigator && g.navigator.storage;
        if (this.mode !== 'local' || !this.persistent || !st || !st.persist) return this.persisted;
        this.persisted = (await st.persisted()) || (await st.persist());
      } catch (e) { /* not available here */ }
      return this.persisted;
    },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /* pick up changes made somewhere else (another window, or the owner on another computer) and tell the pages */
    async refresh() {
      if (!this.adapter) return false;
      const before = this.state && this.state.rev;
      const next = await this.adapter.refresh();
      const changed = !this.state || next.rev !== before || (next.me && next.me.id) !== (this.state.me && this.state.me.id);
      this.state = next;
      if (changed) listeners.forEach((fn) => { try { fn('external'); } catch (e) { /* a listener must not break a refresh */ } });
      return changed;
    },
    async call(action, payload) {
      const r = await this.adapter.call(action, payload || {});
      this.state = r.state;
      listeners.forEach((fn) => { try { fn(action); } catch (e) { /* a listener must not break a call */ } });
      return r.result;
    }
  };

  /* ---------- cart: lines {kind, ref, qty} plus an offer code, kept in the browser ---------- */
  const cartListeners = new Set();
  AZ.cart = {
    items: [], code: '', storage: null,
    async init(storage) {
      this.storage = storage;
      try {
        const raw = await storage.get(CART_KEY);
        const d = raw ? JSON.parse(raw) : null;
        if (d && Array.isArray(d.items)) {
          this.items = d.items.filter((i) => i && ['product', 'event', 'workshop'].includes(i.kind) && i.ref).map((i) => ({ kind: i.kind, ref: String(i.ref), qty: Math.min(99, Math.max(1, Math.round(Number(i.qty)) || 1)) })).slice(0, 40);
          this.code = typeof d.code === 'string' ? d.code.slice(0, 24) : '';
        }
      } catch (e) { this.items = []; this.code = ''; }
    },
    on(fn) { cartListeners.add(fn); return () => cartListeners.delete(fn); },
    save() {
      if (this.storage) this.storage.set(CART_KEY, JSON.stringify({ items: this.items, code: this.code })).catch(() => {});
      cartListeners.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    },
    count() { return this.items.reduce((n, i) => n + i.qty, 0); },
    key: (kind, ref) => kind + ':' + ref,
    find(kind, ref) { return this.items.find((i) => i.kind === kind && i.ref === ref); },
    add(kind, ref, qty) {
      const f = this.find(kind, ref);
      if (f) f.qty = Math.min(99, f.qty + (qty || 1));
      else this.items.push({ kind, ref, qty: Math.min(99, qty || 1) });
      this.save();
    },
    setQty(kind, ref, qty) { const f = this.find(kind, ref); if (f) { f.qty = Math.min(99, Math.max(1, qty)); this.save(); } },
    remove(kind, ref) { this.items = this.items.filter((i) => !(i.kind === kind && i.ref === ref)); this.save(); },
    clear() { this.items = []; this.code = ''; this.save(); },
    setCode(code) { this.code = String(code || '').trim().toUpperCase().slice(0, 24); this.save(); },
    lines() { return this.items.map((i) => ({ kind: i.kind, ref: i.ref, qty: i.qty })); },
    async quote() {
      const q = await AZ.db.call('quote', { lines: this.lines(), code: this.code });
      let changed = false;
      q.lines.forEach((l) => {
        const it = this.find(l.kind, l.ref);
        if (it && !l.unavailable && l.qty && l.qty !== it.qty) { it.qty = l.qty; changed = true; }
      });
      if (changed) this.save();
      return q;
    }
  };

  /* ---------- photos: shrink in the browser so storage stays small ---------- */
  AZ.media = {
    ACCEPT: 'image/png,image/jpeg,image/webp,image/gif',
    async fromFile(file, opt) {
      opt = opt || {};
      if (!file || !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error('Please choose a JPG, PNG, WebP or GIF picture.');
      if (file.size > 20 * 1024 * 1024) throw new Error('That picture is over 20 MB. Please choose a smaller one.');
      const max = opt.max || 1400;
      let bmp, w, h;
      try {
        bmp = await createImageBitmap(file);
        w = bmp.width; h = bmp.height;
      } catch (e) {
        bmp = await new Promise((res, rej) => { const url = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That picture could not be read.')); }; im.src = url; });
        w = bmp.naturalWidth; h = bmp.naturalHeight;
      }
      let sx = 0, sy = 0, sw = w, sh = h;
      if (opt.square) { const s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; }
      const scale = Math.min(1, max / Math.max(sw, sh));
      const cw = Math.max(1, Math.round(sw * scale)), ch = Math.max(1, Math.round(sh * scale));
      const cv = document.createElement('canvas');
      cv.width = cw; cv.height = ch;
      const cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff';
      const png = file.type === 'image/png';
      if (!png) cx.fillRect(0, 0, cw, ch);
      cx.drawImage(bmp, sx, sy, sw, sh, 0, 0, cw, ch);
      if (bmp.close) bmp.close();
      let out = png ? cv.toDataURL('image/png') : '';
      if (!out || out.length > 420000) {
        if (png) { cx.globalCompositeOperation = 'destination-over'; cx.fillRect(0, 0, cw, ch); }
        out = cv.toDataURL('image/jpeg', opt.quality || 0.82);
      }
      return out;
    },
    async upload(dataUrl) {
      if (AZ.db.mode !== 'remote' || !/^data:/.test(dataUrl)) return dataUrl;
      const r = await fetch('api/upload', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: dataUrl }), credentials: 'same-origin' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error || 'The picture could not be uploaded.');
      return j.url;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
