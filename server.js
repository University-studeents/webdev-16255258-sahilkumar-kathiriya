#!/usr/bin/env node
/* A to Z server: runs the same shop logic as the browser version (js/core.js) but keeps everything in one place,
   so every visitor, member and order ends up in the same admin dashboard.

   Start it with:   node server.js          (or double-click start.bat on Windows / start.command on a Mac)
   No installs needed. It only uses what comes with Node.js 18 or newer.

   Everything the admin changes is written to DATA_DIR the moment it is saved, so it is still there tomorrow, next week
   or after a restart, and every visitor sees it. A copy of the data is also kept once a day in DATA_DIR/backups.

   Options:
     --open               open the site in your browser when the server has started
     --reset-admin        put the admin password back to "admin" and quit (stop the server first)

   Settings (all optional, set them as environment variables):
     PORT=3000            the port to listen on
     HOST=0.0.0.0         0.0.0.0 = reachable from other computers, 127.0.0.1 = this computer only
     DATA_DIR=./data      where the data and uploaded photos are kept (back this folder up!)
     TRUST_PROXY=1        set this when the site sits behind a proxy such as Nginx, Caddy or Cloudflare
*/
'use strict';

if (Number(String(process.versions.node).split('.')[0]) < 18) {
  console.error('\n  A to Z needs Node.js 18 or newer, and this computer has ' + process.version + '.\n  Please install the current "LTS" version from https://nodejs.org and start again.\n');
  process.exit(1);
}

const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_FILE = path.join(DATA_DIR, 'sessions.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const KEEP_BACKUPS = 30;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const ARGS = process.argv.slice(2);

const Core = require('./js/core.js');
const IMG = (() => {
  const g = {};
  new Function('window', 'globalThis', fs.readFileSync(path.join(ROOT, 'js', 'images.js'), 'utf8'))(g, g);
  return g.IMG || {};
})();

/* ------------------------------------------------------------------ data */
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const pause = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { /* just carry on */ } };
/* write to a temporary file, flush it to the disk, then swap it in, so a crash or a power cut can never leave half a file */
function writeJson(file, value) {
  const tmp = file + '.tmp-' + process.pid;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, JSON.stringify(value));
    try { fs.fsyncSync(fd); } catch (e) { /* a few file systems cannot flush; the swap below still protects the file */ }
  } finally { fs.closeSync(fd); }
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; }
    catch (e) {
      // on Windows an antivirus or a backup tool can hold the file for a moment: wait and try again
      if (i >= 5 || !/^(EPERM|EACCES|EBUSY)$/.test(e.code)) { try { fs.unlinkSync(tmp); } catch (x) { /* ignore */ } throw e; }
      pause(60 * (i + 1));
    }
  }
}
const two = (n) => String(n).padStart(2, '0');
const dayStamp = (t) => { const d = new Date(t); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
/* once a day, before the first change of that day, keep a copy of the data as it stood (the last 30 days are kept) */
function dailyBackup() {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    const target = path.join(BACKUP_DIR, 'db-' + dayStamp(Date.now()) + '.json');
    if (fs.existsSync(target)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.copyFileSync(DB_FILE, target);
    const all = fs.readdirSync(BACKUP_DIR).filter((f) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    all.slice(0, Math.max(0, all.length - KEEP_BACKUPS)).forEach((f) => { try { fs.unlinkSync(path.join(BACKUP_DIR, f)); } catch (e) { /* ignore */ } });
  } catch (e) { /* a failed backup must never stop a save */ }
}

let db;
if (fs.existsSync(DB_FILE)) {
  try { db = Core.ensure(JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); }
  catch (e) {
    const bad = DB_FILE + '.broken-' + Date.now();
    fs.copyFileSync(DB_FILE, bad);
    console.error('The data file could not be read (' + e.message + '). A copy was kept as ' + path.basename(bad) + '.');
    process.exit(1);
  }
} else {
  db = Core.ensure(Core.seed(IMG, Date.now()));
  writeJson(DB_FILE, db);
}

let lastBackup = 0;
function persist() {
  const now = Date.now();
  dailyBackup();
  if (fs.existsSync(DB_FILE) && now - lastBackup > 10 * 60 * 1000) {
    try { fs.copyFileSync(DB_FILE, DB_FILE + '.bak'); lastBackup = now; } catch (e) { /* keep going */ }
  }
  db.savedAt = now;
  writeJson(DB_FILE, db);
}

/* ------------------------------------------------------------------ passwords (same format as the browser version) */
const ITER = 150000;
const pbkdf2 = (pw, salt, iter) => new Promise((resolve, reject) => crypto.pbkdf2(pw, salt, iter, 32, 'sha256', (e, k) => (e ? reject(e) : resolve(k))));
async function hash(pw) {
  const salt = crypto.randomBytes(16);
  return 'pbkdf2$' + ITER + '$' + salt.toString('base64') + '$' + (await pbkdf2(pw, salt, ITER)).toString('base64');
}
async function verify(pw, stored) {
  const p = String(stored || '').split('$');
  if (p[0] !== 'pbkdf2' || p.length !== 4) return false;
  const iter = Number(p[1]);
  if (!(iter >= 1000 && iter <= 2000000)) return false;
  const want = Buffer.from(p[3], 'base64');
  const got = await pbkdf2(pw, Buffer.from(p[2], 'base64'), iter);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

/* ------------------------------------------------------------------ sessions */
const sessions = new Map(); // id -> { m: memberId, t: lastSeen }
try {
  const saved = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  for (const [k, v] of Object.entries(saved)) if (v && v.m && Date.now() - v.t < 30 * 86400000) sessions.set(k, v);
} catch (e) { /* first run */ }
let sessionTimer = null;
function saveSessions() {
  if (sessionTimer) return;
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    try { writeJson(SESSION_FILE, Object.fromEntries(sessions)); } catch (e) { /* not fatal */ }
  }, 500);
}
const SESSION_DAYS = 30;
const sidFrom = (req) => {
  const m = /(?:^|;\s*)az_sid=([a-f0-9]{48})/.exec(req.headers.cookie || '');
  return m ? m[1] : '';
};

/* ------------------------------------------------------------------ the one admin account
   Core.ensure() always makes sure exactly one admin exists (ID "admin", password "admin" until it is changed under
   Settings, Security). There is no sign-up for admins and no setup code. A database made by an older version is
   updated the first time it is loaded, and the change is written back below.
   An owner who has forgotten the password stops the server and runs:  node server.js --reset-admin */
if (ARGS.includes('--reset-admin')) {
  const a = Core.resetAdmin(db);
  persist();
  for (const [k, v] of sessions) if (v.m === a.id) sessions.delete(k);
  try { writeJson(SESSION_FILE, Object.fromEntries(sessions)); } catch (e) { /* not fatal */ }
  console.log('\n  Done. The admin ID is  admin  and the password is  admin  again.\n  Start the site, sign in at /#admin and change the password under Settings, Security.\n');
  process.exit(0);
}
persist();

/* ------------------------------------------------------------------ small helpers */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};
const clientIp = (req) => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || 'unknown';
const isHttps = (req) => req.socket.encrypted || (TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https');

function send(res, status, body, headers) {
  const h = Object.assign({}, SECURITY, headers || {});
  if (body !== undefined && !h['Content-Length'] && !(body instanceof fs.ReadStream)) h['Content-Length'] = Buffer.byteLength(body);
  res.writeHead(status, h);
  res.end(body);
}
const sendJson = (res, status, obj, headers) => send(res, status, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0, over = false;
    const chunks = [];
    req.on('data', (c) => {
      if (over) return;
      size += c.length;
      if (size > limit) { over = true; chunks.length = 0; reject(Object.assign(new Error('That request is too large.'), { status: 413 })); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (!over) resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', reject);
  });
}
const closing = (status) => (status === 413 ? { Connection: 'close' } : {});

/* slow down guessing and spam: a few tries per address in a window */
const hits = new Map();
function tooMany(ip, bucket, max, windowMs) {
  const key = bucket + '|' + ip;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of hits) if (!list.some((t) => now - t < 3600000)) hits.delete(k);
  for (const [k, s] of sessions) if (now - s.t > SESSION_DAYS * 86400000) { sessions.delete(k); saveSessions(); }
}, 10 * 60 * 1000).unref();

const LIMITS = { login: [12, 600000], signup: [10, 3600000], contact: [8, 3600000], changePassword: [10, 600000], reviewSave: [30, 3600000], postCreate: [40, 3600000] };

/* ------------------------------------------------------------------ the shop, one request at a time */
let queue = Promise.resolve();
const serial = (job) => { const p = queue.then(job, job); queue = p.catch(() => {}); return p; };

function memberFor(req) {
  const sid = sidFrom(req);
  const s = sid && sessions.get(sid);
  if (!s) return { sid: '', user: null };
  const user = db.members.find((m) => m.id === s.m) || null;
  if (!user || user.status === 'suspended') return { sid: '', user: null };
  if (Date.now() - s.t > 3600000) { s.t = Date.now(); saveSessions(); }
  return { sid, user };
}

function cookie(req, value, maxAge) {
  return 'az_sid=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (isHttps(req) ? '; Secure' : '');
}

async function handleRpc(req, res) {
  const who = memberFor(req);
  const limit = who.user && who.user.role === 'admin' ? 30 * 1024 * 1024 : 2 * 1024 * 1024;
  let body;
  try { body = JSON.parse((await readBody(req, limit)) || '{}'); } catch (e) { return sendJson(res, e.status || 400, { error: e.status === 413 ? e.message : 'That request could not be read.' }, closing(e.status)); }
  const action = String(body.action || '');
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
  const lim = LIMITS[action];
  if (lim && tooMany(clientIp(req), action, lim[0], lim[1])) return sendJson(res, 429, { error: 'Too many attempts. Please wait a few minutes and try again.' });

  try {
    const out = await serial(async () => {
      const cur = memberFor(req);
      let newMember;
      let loginCalled = false;
      const ctx = {
        now: Date.now(), mode: 'remote', user: cur.user, hash, verify,
        login: (id) => { loginCalled = true; newMember = id; }
      };
      let r;
      try {
        r = await Core.dispatch(db, action, payload, ctx);
        if (r.wrote) persist();
      } catch (e) {
        try { db = Core.ensure(JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); } catch (x) { /* keep what is in memory */ }
        throw e;
      }
      return { r, cur, loginCalled, newMember, state: null, ctx };
    });
    /* work out the cookie to send back */
    const headers = {};
    let sid = out.cur.sid;
    if (out.loginCalled) {
      if (sid) sessions.delete(sid);
      if (out.newMember) {
        sid = crypto.randomBytes(24).toString('hex');
        sessions.set(sid, { m: out.newMember, t: Date.now() });
        headers['Set-Cookie'] = cookie(req, sid, SESSION_DAYS * 86400);
      } else {
        sid = '';
        headers['Set-Cookie'] = cookie(req, '', 0);
      }
      saveSessions();
    }
    const user = sid ? (sessions.get(sid) && db.members.find((m) => m.id === sessions.get(sid).m)) || null : null;
    const state = Core.view(db, Object.assign({}, out.ctx, { user }));
    return sendJson(res, 200, { result: out.r.result, state }, headers);
  } catch (e) {
    if (e instanceof Core.AZError) return sendJson(res, e.code || 400, { error: e.message });
    console.error('Error in action "' + action + '":', e);
    return sendJson(res, 500, { error: 'Something went wrong on the server. Please try again.' });
  }
}

function handleState(req, res) {
  const { user } = memberFor(req);
  sendJson(res, 200, { state: Core.view(db, { now: Date.now(), mode: 'remote', user, hash, verify, login() {} }) });
}

const MAGIC = [
  ['image/png', '.png', (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ['image/jpeg', '.jpg', (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/gif', '.gif', (b) => b.length > 6 && b.toString('latin1', 0, 3) === 'GIF'],
  ['image/webp', '.webp', (b) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP']
];
async function handleUpload(req, res) {
  const { user } = memberFor(req);
  if (!user) return sendJson(res, 401, { error: 'Please sign in to upload pictures.' });
  if (tooMany(clientIp(req), 'upload', 120, 3600000)) return sendJson(res, 429, { error: 'Too many uploads. Please wait a little while.' });
  let body;
  try { body = JSON.parse(await readBody(req, 8 * 1024 * 1024)); } catch (e) { return sendJson(res, e.status || 400, { error: e.status === 413 ? 'That picture is too large.' : 'That upload could not be read.' }, closing(e.status)); }
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(body.data || ''));
  if (!m) return sendJson(res, 400, { error: 'Please choose a JPG, PNG, WebP or GIF picture.' });
  const buf = Buffer.from(m[2], 'base64');
  const kind = MAGIC.find((k) => k[0] === m[1]);
  if (!kind || !kind[2](buf)) return sendJson(res, 400, { error: 'That file is not a real picture.' });
  if (buf.length > 6 * 1024 * 1024) return sendJson(res, 413, { error: 'That picture is too large.' });
  const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32) + kind[1];
  const file = path.join(UPLOAD_DIR, name);
  if (!fs.existsSync(file)) { const tmp = file + '.tmp-' + process.pid; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, file); }
  return sendJson(res, 200, { url: 'uploads/' + name });
}

/* ------------------------------------------------------------------ files */
const PUBLIC_DIRS = new Set(['css', 'js', 'assets']);
function serveFile(req, res, file, opts) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
    const headers = { 'Content-Type': type, 'ETag': etag, 'Cache-Control': opts && opts.immutable ? 'public, max-age=31536000, immutable' : 'no-cache', 'Content-Length': st.size };
    if (req.headers['if-none-match'] === etag) return send(res, 304, undefined, { ETag: etag });
    if (req.method === 'HEAD') return send(res, 200, undefined, headers);
    res.writeHead(200, Object.assign({}, SECURITY, headers));
    fs.createReadStream(file).pipe(res);
  });
}
function serveIndex(req, res) {
  fs.readFile(path.join(ROOT, 'index.html'), 'utf8', (err, html) => {
    if (err) return send(res, 500, 'index.html is missing', { 'Content-Type': 'text/plain; charset=utf-8' });
    const out = html.replace('<script src=', '<script>window.AZ_SERVER = true;</script>\n<script src=');
    send(res, 200, req.method === 'HEAD' ? undefined : out, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(out) });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let p;
    try { p = decodeURIComponent(url.pathname); } catch (e) { return send(res, 400, 'Bad request'); }

    if (p === '/api/state' && req.method === 'GET') return handleState(req, res);
    if (p === '/api/rpc' || p === '/api/upload') {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
      const origin = req.headers.origin;
      if (origin) {
        let ok = false;
        const want = (TRUST_PROXY && req.headers['x-forwarded-host']) || req.headers.host;
        try { ok = new URL(origin).host === want; } catch (e) { ok = false; }
        if (!ok) return sendJson(res, 403, { error: 'That request came from another website.' });
      }
      if (!/^application\/json/i.test(req.headers['content-type'] || '')) return sendJson(res, 415, { error: 'Send JSON.' });
      return p === '/api/rpc' ? handleRpc(req, res) : handleUpload(req, res);
    }
    if (p === '/healthz') return send(res, 200, 'ok', { 'Content-Type': 'text/plain; charset=utf-8' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

    if (p === '/' || p === '/index.html') return serveIndex(req, res);
    const parts = p.split('/').filter(Boolean);
    if (parts.some((s) => s === '..' || s.startsWith('.') || s.includes('\\') || s.includes('\0'))) return send(res, 404, 'Not found');
    if (parts[0] === 'uploads' && parts.length === 2) return serveFile(req, res, path.join(UPLOAD_DIR, parts[1]), { immutable: true });
    if (PUBLIC_DIRS.has(parts[0]) && parts.length >= 2) {
      const file = path.join(ROOT, ...parts);
      if (!file.startsWith(path.join(ROOT, parts[0]) + path.sep)) return send(res, 404, 'Not found');
      return serveFile(req, res, file);
    }
    return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, 'Server error');
  }
});

server.requestTimeout = 60000;
server.headersTimeout = 20000;
server.keepAliveTimeout = 5000;

function lanAddresses() {
  const out = [];
  try {
    Object.values(os.networkInterfaces()).forEach((list) => (list || []).forEach((i) => { if (i && i.family === 'IPv4' && !i.internal) out.push(i.address); }));
  } catch (e) { /* not available */ }
  return out;
}
function openBrowser(url) {
  try {
    const { spawn } = require('child_process');
    const c = process.platform === 'win32' ? spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true })
      : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true });
    c.on('error', () => { /* no browser to open: the address above still works */ });
    c.unref();
  } catch (e) { /* ignore */ }
}

server.on('error', (e) => {
  if (e && e.code === 'EADDRINUSE') console.error('\n  Port ' + PORT + ' is already in use. If A to Z is already running, just open http://localhost:' + PORT + '\n  Otherwise pick another port, for example:  PORT=3001 node server.js  (on Windows:  set PORT=3001  first)\n');
  else console.error('\n  The server could not start: ' + (e && e.message) + '\n');
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const where = 'http://' + (HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST) + ':' + PORT;
  console.log('\n  A to Z is running at ' + where);
  if (HOST === '0.0.0.0' || HOST === '::') lanAddresses().forEach((ip) => console.log('  On your network:   http://' + ip + ':' + PORT));
  console.log('  Admin dashboard:   ' + where + '/#admin   (ID: admin, password: admin until you change it under Settings, Security)');
  console.log('\n  Every change you save in the admin dashboard is written to ' + DATA_DIR);
  console.log('  and is what every visitor sees, today and in five days. A copy is kept each day in the "backups" folder there.');
  console.log('  Keep this window open while the site should be online. Press Ctrl+C to stop it.\n');
  if (ARGS.includes('--open') || process.env.OPEN_BROWSER === '1') openBrowser(where + '/#admin');
});

function shutdown() {
  try { writeJson(SESSION_FILE, Object.fromEntries(sessions)); } catch (e) { /* ignore */ }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
