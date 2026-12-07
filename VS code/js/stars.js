/* A to Z starfield: the twinkling stars (and the odd shooting star) that sit on top of the nebula in the Cosmos theme.
   It draws on the canvas #stars inside the screen's background layers, at about 30 frames a second, and stops when the
   tab is hidden. With reduced motion it paints the stars once and leaves them still. */
(function (g) {
  'use strict';
  const AZ = (g.AZ = g.AZ || {});

  let canvas = null, ctx = null, W = 0, H = 0, dpr = 1;
  let stars = [], shoot = null, nextShoot = 0;
  let enabled = false, raf = 0, last = 0, ready = false;

  const reduced = () => g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TINTS = ['255,255,255', '255,255,255', '208,216,255', '226,208,255', '255,236,200'];

  function build() {
    const n = clamp(Math.round((W * H) / 9000), 70, 260);
    stars = [];
    for (let i = 0; i < n; i++) {
      stars.push({
        x: Math.random() * W, y: Math.random() * H,
        r: 0.45 + Math.pow(Math.random(), 3) * 1.5,
        a: 0.3 + Math.random() * 0.55,
        sp: rand(0.5, 2.4), ph: rand(0, 6.283),
        tint: TINTS[Math.floor(Math.random() * TINTS.length)]
      });
    }
  }

  function resize() {
    if (!canvas) return;
    const box = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: g.innerWidth, height: g.innerHeight };
    dpr = Math.min(2, g.devicePixelRatio || 1);
    W = Math.max(1, Math.round(box.width)); H = Math.max(1, Math.round(box.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    if (enabled) paint(performance.now());
  }

  function paint(now) {
    ctx.clearRect(0, 0, W, H);
    const t = now / 1000;
    const still = reduced();
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = still ? 0.8 : 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      const a = s.a * (0.35 + 0.65 * tw);
      ctx.fillStyle = 'rgba(' + s.tint + ',' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
      if (s.r > 1.25 && a > 0.5) {                 // the brighter stars get a small cross-shaped glint
        const L = s.r * 5 * (0.5 + tw * 0.7);
        ctx.strokeStyle = 'rgba(' + s.tint + ',' + (a * 0.55).toFixed(3) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(s.x - L, s.y); ctx.lineTo(s.x + L, s.y);
        ctx.moveTo(s.x, s.y - L); ctx.lineTo(s.x, s.y + L);
        ctx.stroke();
      }
    }
    if (still) return;
    if (!shoot && now >= nextShoot) {
      const ang = Math.PI * rand(0.76, 0.86);
      shoot = { x: rand(W * 0.3, W * 1.02), y: rand(-10, H * 0.32), dx: Math.cos(ang), dy: Math.sin(ang), len: rand(200, 330), born: now, dur: rand(620, 900) };
      nextShoot = now + rand(9000, 17000);
    }
    if (shoot) {
      const k = (now - shoot.born) / shoot.dur;
      if (k >= 1) shoot = null;
      else {
        const e = 1 - Math.pow(1 - k, 2);
        const hx = shoot.x + shoot.dx * shoot.len * e, hy = shoot.y + shoot.dy * shoot.len * e;
        const tl = Math.min(shoot.len * 0.55, shoot.len * e);
        const tx = hx - shoot.dx * tl, ty = hy - shoot.dy * tl;
        const fade = Math.sin(Math.PI * Math.min(1, k * 1.05));
        const grad = ctx.createLinearGradient(tx, ty, hx, hy);
        grad.addColorStop(0, 'rgba(190,170,255,0)');
        grad.addColorStop(1, 'rgba(255,248,235,' + (0.95 * fade).toFixed(3) + ')');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
        const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 9);
        glow.addColorStop(0, 'rgba(255,250,240,' + (0.9 * fade).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(200,170,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 6.2832); ctx.fill();
      }
    }
  }

  function loop(now) {
    raf = 0;
    if (!enabled || !ctx) return;
    if (!document.hidden && now - last >= 32) { last = now; paint(now); }
    if (!reduced()) raf = g.requestAnimationFrame(loop);
  }

  function start() {
    if (!ready || !enabled) return;
    canvas.hidden = false;
    if (!W || !H) resize();
    paint(performance.now());
    if (!reduced() && !raf) raf = g.requestAnimationFrame(loop);
  }

  function init() {
    canvas = document.getElementById('stars');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    ready = true;
    canvas.hidden = true;
    resize();
    g.addEventListener('resize', resize);
    nextShoot = performance.now() + rand(4000, 8000);
    if (enabled) start();
  }

  AZ.stars = {
    init,
    setEnabled(v) {
      enabled = !!v;
      if (!ready) return;
      if (enabled) start();
      else { canvas.hidden = true; if (raf) { g.cancelAnimationFrame(raf); raf = 0; } }
    },
    get enabled() { return enabled; },
    get count() { return stars.length; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
