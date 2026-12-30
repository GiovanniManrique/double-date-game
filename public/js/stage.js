// The one canvas behind everything: draws the island and its tokens, or an arcade game. Drops its own resolution if the machine can't hold 60.
const Stage = (() => {
  const cv = document.getElementById('stage'), ctx = cv.getContext('2d', { alpha: false });
  const cam = { x: 960, y: 540, s: 0 }, tk = [], sprites = {}, floats = [], bits = [], tweens = new Set();
  let mode = 'off', game = null, gameDone = null, q = 1, W = 0, H = 0, D = 1, near = null, crown = [], die = null, t = 0, last = 0, slow = 0, count = 0, warm = 0, base = 0, flat = false, paused = false, covered = false, inset = { top: 0, bottom: 0 };
  const ease = k => 1 - (1 - k) ** 3;

  async function raster(svg, w, h) {
    if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    svg = svg.replace(/<svg([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${w}" height="${h}">`);
    const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await i.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); return c;
  }
  const cast = {};
  async function sprite(c, p) { // four moods of one character in one player's colour
    const k = c + p; if (!cast[k]) cast[k] = (async () => { const o = {}; for (const m of ['idle', 'happy', 'sad', 'wow']) o[m] = await raster(Art.char(c, m, COL[p]), 400, 440); return o; })();
    return cast[k];
  }
  function size() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    D = Math.min(dpr, Math.sqrt(2.3e6 / (w * h))) * q; if (w * h * D * D < 9e5 && q === 1) D = dpr;
    W = w; H = h; cv.width = Math.round(w * D); cv.height = Math.round(h * D);
  }
  const area = () => ({ x: 0, y: inset.top, w: W, h: Math.max(120, H - inset.top - inset.bottom) });

  function aim() {
    const a = area(), fit = Math.min(W / World.W, H / World.H), cover = Math.max(W / World.W, H / World.H);
    let s, x, y;
    if (near == null) { s = W > H ? cover : Math.min(W / 1760, a.h / 800); x = 960; y = W > H ? 540 : 570; }
    else { s = Math.max(fit * 1.45, Math.min(a.w, a.h) / 640); x = near.x; y = near.y - 40; }
    const oy = (a.y + a.h / 2) / H; // the open area is not the centre of the screen when the bar and controls are showing
    const vw = W / s, vh = H / s;
    x = vw < World.W ? Math.min(World.W - vw / 2, Math.max(vw / 2, x)) : 960;
    let top = y - vh * oy; if (vh < World.H) top = Math.min(World.H - vh, Math.max(0, top)); else if (near == null && W > H) top = (World.H - vh) / 2;
    return { s, x, y: top + vh / 2 };
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05);
    if (mode === 'off' || document.hidden) return;
    // Frame rate guard, after Play With TV's AdaptiveQuality: 3 s warm-up, then judge 2.5 s at a time; step the resolution down, never back up
    if (raw < .25) { if (warm < 3) warm += raw; else { slow += raw; count++; if (slow >= 2.5) { const fps = count / slow; if (q === 1) base = fps; if (fps < 52 && q > .62 && !flat) { q = q > .9 ? .85 : q > .8 ? .72 : .6; size(); warm = 1.5; } else if (q < .62 && !flat && fps < 52 && fps < base * 1.12) { flat = true; q = 1; size(); } /* no gain: a slow screen, not a slow machine */ slow = count = 0; } } }
    if (!paused) { t += dt; for (const w of tweens) w(dt); }
    if (covered) return;
    if (mode === 'game') {
      if (!paused) { game.update(dt); }
      const a = area(), s = Math.min(a.w / 1920, a.h / 1080);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#075e70'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.setTransform(s * D, 0, 0, s * D, (a.x + (a.w - 1920 * s) / 2) * D, (a.y + (a.h - 1080 * s) / 2) * D);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1920, 1080); ctx.clip(); game.draw(ctx, t); ctx.restore();
      if (game.done && gameDone) { const f = gameDone; gameDone = null; f(game.rank); }
      return;
    }
    const a = aim(), k = cam.s ? 1 - Math.exp(-dt * 3.6) : 1;
    cam.s += (a.s - cam.s) * k; cam.x += (a.x - cam.x) * k; cam.y += (a.y - cam.y) * k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (W / cam.s > World.W - 2 || H / cam.s > World.H - 2) { ctx.fillStyle = '#12a5b5'; ctx.fillRect(0, 0, cv.width, cv.height); }
    const s = cam.s * D; ctx.setTransform(s, 0, 0, s, cv.width / 2 - cam.x * s, cv.height / 2 - cam.y * s);
    World.draw(ctx, t, s); board(dt); World.drawFront(ctx, t);
  }
  function board(dt) {
    if (sprites.crown) for (const c of crown) { const n = World.nodes[c], b = Math.sin(t * 2.4) * 7; ctx.save(); ctx.translate(n.x, n.y - 78 + b); ctx.rotate(t * .5); ctx.drawImage(sprites.rays, -85, -85, 170, 170); ctx.restore(); ctx.drawImage(sprites.crown, n.x - 46, n.y - 124 + b, 92, 92); }
    const order = tk.slice().sort((a, b) => a.y + a.oy - b.y - b.oy);
    for (const k of order) {
      const mates = tk.filter(o => o.node === k.node && !o.go), i = mates.indexOf(k), many = mates.length > 1 && i >= 0;
      const tx = many ? (i - (mates.length - 1) / 2) * 52 : 0, ty = many ? (i % 2 ? 12 : -8) : 0;
      k.ox += (tx - k.ox) * Math.min(1, dt * 9); k.oy += (ty - k.oy) * Math.min(1, dt * 9);
      const x = k.x + k.ox, y = k.y + k.oy, sh = Math.max(.45, 1 - k.h / 130);
      ctx.fillStyle = 'rgba(23,50,58,.28)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 36 * sh, 12 * sh, 0, 0, 7); ctx.fill();
      const im = k.img && k.img[k.mood]; if (!im) continue;
      const br = Math.sin(t * 3 + k.p * 1.7) * .018, w = 116 * k.sx * (1 - br), h = 127.6 * k.sy * (1 + br);
      if (k.on) { ctx.fillStyle = '#fff'; const ay = y - k.h - h - 14 + Math.sin(t * 6) * 5; if (!die || die.p !== k.p) { ctx.fillStyle = COL[k.p]; ctx.beginPath(); ctx.moveTo(x - 17, ay - 14); ctx.lineTo(x + 17, ay - 14); ctx.lineTo(x, ay + 8); ctx.fill(); } }
      ctx.drawImage(im, x - w / 2, y - k.h - h * .945, w, h);
    }
    if (die && sprites.d1) {
      const k = tk[die.p], n = die.n.length;
      die.n.forEach((v, i) => {
        const f = die.hit ? v : 1 + (Math.floor(t * 14) + i * 2) % 6, z = die.hit ? 84 * (1 + .5 * Math.max(0, 1 - die.t * 5)) : 78;
        ctx.save(); ctx.translate(k.x + k.ox + (k.y < 420 ? (k.x > 1500 ? -1 : 1) * (112 + i * 96) : (i - (n - 1) / 2) * 96), k.y + k.oy - (k.y < 420 ? 84 : 200) + Math.sin(t * 4 + i) * 6); ctx.rotate(die.hit ? 0 : Math.sin(t * 9 + i) * .16); ctx.drawImage(sprites['d' + f], -z / 2, -z / 2, z, z); ctx.restore();
      });
      if (!paused) die.t += dt;
    }
    for (let i = bits.length; i--;) { const b = bits[i]; b.l -= dt; if (b.l <= 0) { bits.splice(i, 1); continue; } b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, b.l * 3); ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.z, b.z); }
    ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (let i = floats.length; i--;) { const f = floats[i]; f.l += dt; if (f.l > 1.5) { floats.splice(i, 1); continue; } const u = ease(Math.min(1, f.l * 2)); ctx.globalAlpha = Math.min(1, (1.5 - f.l) * 3); ctx.font = `${f.z}px "Lilita One", sans-serif`; ctx.lineWidth = f.z / 4.5; ctx.strokeStyle = '#17323a'; ctx.strokeText(f.s, f.x, f.y - 70 * u); ctx.fillStyle = f.c; ctx.fillText(f.s, f.x, f.y - 70 * u); }
    ctx.globalAlpha = 1;
  }
  const tween = (sec, f) => new Promise(res => { let u = 0; const w = dt => { u = Math.min(1, u + dt / sec); f(u); if (u === 1) { tweens.delete(w); res(); } }; tweens.add(w); });
  const burst = (x, y, cols, n = 22) => { while (n--) bits.push({ x, y, vx: (Math.random() - .5) * 460, vy: -150 - Math.random() * 360, l: .7 + Math.random() * .6, c: cols[n % cols.length], z: 7 + Math.random() * 8 }); };
  const float = (p, s, c = '#fff', z = 58) => { const k = tk[p]; floats.push({ x: k.x + k.ox, y: k.y - 135, s, c, z, l: 0 }); };

  return {
    raster, sprite, float,
    async load() {
      await World.load();
      sprites.crown = await raster(Art.icon('crown'), 220, 220); for (let i = 1; i < 7; i++) sprites['d' + i] = await raster(Art.die(i), 200, 200);
      const c = sprites.rays = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'); g.translate(120, 120);
      const r = g.createRadialGradient(0, 0, 10, 0, 0, 120); r.addColorStop(0, 'rgba(255,240,170,.95)'); r.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = r;
      for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.beginPath(); g.moveTo(0, 0); g.lineTo(-20, -120); g.lineTo(20, -120); g.fill(); }
      size(); addEventListener('resize', size); requestAnimationFrame(frame);
    },
    async cast(pl) { for (let p = 0; p < 4; p++) { tk[p] = tk[p] || { p, node: 0, x: World.nodes[0].x, y: World.nodes[0].y, h: 0, sx: 1, sy: 1, ox: 0, oy: 0, mood: 'idle' }; const im = await sprite(pl[p].c, p); tk[p].img = im; } },
    board() { mode = 'board'; game = null; }, off() { mode = 'off'; },
    cover(v) { covered = v; if (v) floats.length = bits.length = 0; }, pause(v) { paused = v; }, inset(top, bottom) { inset = { top, bottom }; },
    put(p, node) { const n = World.nodes[node], k = tk[p]; k.node = node; k.x = n.x; k.y = n.y; k.h = 0; k.mood = 'idle'; },
    crown(n) { crown = n == null ? [] : [].concat(n); }, look(p) { tk.forEach(k => k.on = k.p === p); near = p == null ? null : tk[p]; }, lookNode(n) { near = n == null ? null : World.nodes[n]; },
    mood(p, m) { if (tk[p]) tk[p].mood = m; },
    burst(p, cols) { const k = tk[p]; burst(k.x + k.ox, k.y - 90, cols || ['#ffc233', '#fff', COL[p]]); },
    async hop(p, node, sec = .32) {
      const k = tk[p], a = { x: k.x, y: k.y }, b = World.nodes[node]; k.go = 1;
      await tween(sec, u => { k.x = a.x + (b.x - a.x) * u; k.y = a.y + (b.y - a.y) * u; k.h = Math.sin(u * Math.PI) * 58; const v = Math.abs(u - .5) * 2; k.sy = 1.1 - v * .16; k.sx = .94 + v * .12; });
      k.node = node; k.go = 0; k.h = 0; tween(.16, u => { const v = Math.sin(u * Math.PI); k.sx = 1 + v * .12; k.sy = 1 - v * .12; });
    },
    die(p, n) { die = p == null ? null : { p, n: Array(n || 1).fill(1), hit: false, t: 0 }; },
    async roll(p, ns) {
      const k = tk[p]; k.mood = 'wow'; if (!die) this.die(p, ns.length);
      await tween(.12, u => { k.sy = 1 - .2 * u; k.sx = 1 + .14 * u; });
      await tween(.17, u => { k.h = 74 * ease(u); k.sy = .8 + .35 * u; k.sx = 1.14 - .2 * u; });
      die.n = ns; die.hit = true; die.t = 0; burst(k.x + k.ox, k.y - 210, ['#fff', '#ffc233', COL[p]], 18);
      await tween(.2, u => { k.h = 74 * (1 - u * u); }); k.sx = k.sy = 1; k.mood = 'idle';
    },
    play(g) { mode = 'game'; game = g; near = null; return new Promise(r => { gameDone = r; }); },
    stop() { gameDone = null; game = null; mode = 'board'; tweens.clear(); die = null; tk.forEach(k => { k.go = 0; k.h = 0; k.sx = k.sy = 1; }); },
    get stats() { return { q, W, H, D, px: cv.width * cv.height, mode }; }
  };
})();

// Confetti over any screen; its loop only runs while there is something falling.
const Confetti = (() => {
  const c = document.getElementById('fx'), x = c.getContext('2d'); let ps = [], on = false, prev = 0;
  const step = now => {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now; x.clearRect(0, 0, c.width, c.height);
    ps = ps.filter(p => p.y < c.height + 30);
    for (const p of ps) { p.vy += 500 * dt; p.vx *= 1 - dt; p.vy *= 1 - dt * 1.4; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; x.setTransform(Math.cos(p.r), Math.sin(p.r), -Math.sin(p.r) * p.f, Math.cos(p.r) * p.f, p.x, p.y); p.f = Math.cos(p.r * 1.7); x.fillStyle = p.c; x.fillRect(-p.z, -p.z / 2, p.z * 2, p.z); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (ps.length) requestAnimationFrame(step); else on = false;
  };
  return (n = 120, cols = [...COL, '#fff']) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!on) { const k = Math.min(1, 1600 / innerWidth); c.width = innerWidth * k; c.height = innerHeight * k; }
    const u = c.width / 1600 + .35; while (n--) ps.push({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .5, vx: (Math.random() - .5) * 200, vy: Math.random() * 200, r: Math.random() * 7, w: (Math.random() - .5) * 9, z: (7 + Math.random() * 6) * u, f: 1, c: cols[n % cols.length] });
    if (!on) { on = true; prev = performance.now(); requestAnimationFrame(step); }
  };
})();
