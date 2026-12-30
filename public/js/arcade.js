/* Arcade: five one-button canvas games for four players. See Arcade[id].create(players) at the bottom.
   Layout: helpers, sprites, particles, the shared Game base (lead-in, end beat, banner), then one class per game. */
(() => {
'use strict';
const W = 1920, H = 1080, TAU = Math.PI * 2;
const C = { sea: '#12a5b5', deep: '#075e70', ink: '#17323a', sand: '#ffe6b0', cream: '#fff6e0', coral: '#ff5a52',
  sun: '#ffc233', grass: '#7cc46a', white: '#ffffff', wood: '#d99a5b', green: '#3ccf6e' };
const COLS = [270, 730, 1190, 1650];
const CONFETTI = [C.coral, C.sun, C.sea, C.grass, C.cream, '#2f7df6'];

// ---------- maths ----------
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
const outBack = t => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const near = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };

// Groups player indexes best to worst; equal scores share a group.
function groupBy(score) {
  const ids = score.map((_, i) => i).sort((a, b) => score[a] > score[b] ? -1 : score[a] < score[b] ? 1 : a - b);
  const out = [];
  ids.forEach((id, k) => k && score[id] === score[ids[k - 1]] ? out[out.length - 1].push(id) : out.push([id]));
  return out;
}

// ---------- painting helpers (used while pre-rendering) ----------
function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const box = (x, y, w, h, r) => c => rr(c, x, y, w, h, r);
const oval = (x, y, a, b = a) => c => { c.moveTo(x + a, y); c.ellipse(x, y, a, b, 0, 0, TAU); c.closePath(); };
const poly = (...p) => c => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
function fill(c, path, color) { c.beginPath(); path(c); c.fillStyle = color; c.fill(); }
function stroke(c, path, color, w) { c.beginPath(); path(c); c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
// The house style: base colour, light edge upper left, shadow plane lower right, optional ink outline.
function form(c, path, base, o = 12, e = 5, line = 0) {
  if (line) stroke(c, path, C.ink, line * 2);
  c.save(); c.beginPath(); path(c); c.clip();
  c.fillStyle = mix(base, C.white, .5); c.fillRect(-5000, -5000, 1e4, 1e4);
  c.translate(e, e); fill(c, path, base); c.translate(-e, -e);
  c.translate(-o, -o); c.beginPath(); path(c); c.rect(-5000, -5000, 1e4, 1e4);
  c.fillStyle = 'rgba(23,50,58,.2)'; c.fill('evenodd');
  c.restore();
}
function grad(c, y0, y1, ...stops) {
  const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g;
}
function glow(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function cloud(c, x, y, s) {
  const puffs = [[-70, 6, 40], [-25, -18, 52], [35, -10, 46], [80, 10, 32]];
  for (const [dy, col] of [[8, '#f3c9a4'], [0, C.cream]]) {
    puffs.forEach(p => fill(c, oval(x + p[0] * s, y + (p[1] + dy) * s, p[2] * s), col));
    fill(c, box(x - 108 * s, y + (8 + dy) * s, 220 * s, 34 * s, 17 * s), col);
  }
}
function seaBand(c, y, h, sunX) {
  c.fillStyle = grad(c, y, y + h, '#5fcfcb', C.sea, '#0c8496'); c.fillRect(0, y, W, h);
  for (let i = 0; i < 90; i++) {
    const k = Math.random(), yy = y + 6 + k * (h - 14), w = 16 + k * 70, onSun = i < 40;
    const x = onSun ? sunX + (Math.random() - .5) * (60 + k * 190) : Math.random() * W;
    fill(c, box(x - w / 2, yy, w, 3 + k * 5, 4), onSun ? 'rgba(255,236,180,.75)' : 'rgba(255,255,255,.3)');
  }
}
function wheel(c, x, y, r) {
  stroke(c, k => { k.moveTo(x - r * .55, y + r * 1.25); k.lineTo(x, y); k.lineTo(x + r * .55, y + r * 1.25); }, C.deep, r * .09);
  stroke(c, oval(x, y, r), C.cream, r * .09); stroke(c, oval(x, y, r * .72), C.cream, r * .04);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    stroke(c, k => { k.moveTo(x, y); k.lineTo(px, py); }, C.cream, r * .035);
    form(c, box(px - r * .11, py - r * .04, r * .22, r * .2, r * .07), CONFETTI[i % 4], r * .05, r * .02);
  }
  form(c, oval(x, y, r * .13), C.sun, 4, 2);
}
function stripes(c, x, y, w, h, n, a, b, drop) { // awning with scalloped edge
  for (let i = 0; i < n; i++) {
    const sw = w / n, col = i % 2 ? a : b;
    c.fillStyle = col; c.fillRect(x + i * sw, y, sw + 1, h);
    fill(c, oval(x + (i + .5) * sw, y + h, sw / 2, drop), col);
  }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, y, w, 7);
  c.fillStyle = 'rgba(23,50,58,.14)'; c.fillRect(x, y + h - 10, w, 10);
}
function bunting(c, x0, y0, x1, y1, sag, n) {
  const at = t => [lerp(x0, x1, t), lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag];
  stroke(c, k => { k.moveTo(x0, y0); for (let i = 1; i <= 24; i++) k.lineTo(...at(i / 24)); }, C.ink, 4);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at((i + .15) / n), [bx, by] = at((i + .85) / n);
    form(c, poly(ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2 + (x1 - x0) / n * .8), CONFETTI[i % 5], 6, 3);
  }
}

// ---------- sprites ----------
const SS = 1.5; // sprite density, so text stays crisp on a 4K screen
function sprite(w, h, paint, ss = SS, opaque = false) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * ss); c.height = Math.ceil(h * ss);
  const g = c.getContext('2d', { alpha: !opaque }); g.scale(ss, ss); paint(g); return { c, w, h };
}
const cache = new Map();   // small sprites: emptied when a game is created, so late web fonts are picked up
const keep = (key, make) => { let s = cache.get(key); if (!s) cache.set(key, s = make()); return s; };
let scene = { id: '', art: null }; // big backdrops: only the current game is kept in memory
const backdrop = (id, make) => (scene.id === id ? scene : scene = { id, art: make() }).art;

const ruler = document.createElement('canvas').getContext('2d');
const face = size => `${size}px "Lilita One", "Arial Rounded MT Bold", "Arial Black", sans-serif`;
function text(str, size = 60, color = C.white, edge = C.ink, maxW = 1700) {
  return keep(`${str}|${size}|${color}|${edge}|${maxW}`, () => {
    ruler.font = face(size);
    const lw = size * .2, w = ruler.measureText(str).width, k = Math.min(1, maxW / w);
    return sprite(w * k + lw * 2, size * 1.35 + lw, g => {
      g.font = face(size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.translate((w * k + lw * 2) / 2, (size * 1.35 + lw) / 2); g.scale(k, k);
      g.lineWidth = lw; g.strokeStyle = edge; g.strokeText(str, 0, size * .06); g.strokeText(str, 0, 0);
      g.fillStyle = color; g.fillText(str, 0, 0);
    });
  });
}
function tag(name, color, maxW = 260) { // name on a pill in the player's colour
  return keep(`tag|${name}|${color}|${maxW}`, () => {
    const t = text(name, 42, C.white, C.ink, maxW - 44), w = Math.max(130, t.w + 34);
    return sprite(w + 10, 72, g => {
      form(g, box(5, 5, w, 60, 30), color, 7, 4, 4); g.drawImage(t.c, 5 + (w - t.w) / 2, 35 - t.h / 2, t.w, t.h);
    });
  });
}
function stamp(ctx, s, x, y, sx = 1, sy = sx, rot = 0) {
  if (!rot) return ctx.drawImage(s.c, x - s.w * sx / 2, y - s.h * sy / 2, s.w * sx, s.h * sy);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(s.c, -s.w * sx / 2, -s.h * sy / 2, s.w * sx, s.h * sy); ctx.restore();
}
// Fast-changing numbers: fixed-width digits from cached glyphs.
function digits(ctx, str, x, y, size, color = C.white, scale = 1) {
  const adv = ch => (ch === '.' ? .3 : .56) * size * scale;
  let w = 0; for (const ch of str) w += adv(ch);
  let px = x - w / 2; for (const ch of str) { const a = adv(ch); stamp(ctx, text(ch, size, color), px + a / 2, y, scale); px += a; }
}
const rays = () => keep('rays', () => sprite(560, 560, g => {
  g.translate(280, 280);
  const gr = g.createRadialGradient(0, 0, 40, 0, 0, 275); gr.addColorStop(0, 'rgba(255,230,140,.95)'); gr.addColorStop(1, 'rgba(255,230,140,0)');
  for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); fill(g, poly(0, 0, 275, -40, 275, 40), gr); }
}, 1));
const medal = k => keep('medal' + k, () => sprite(130, 130, g => {
  const col = [C.sun, '#cfdde0', '#e09a5c', '#8fb0b5'][k];
  form(g, c => { for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 52 : 60; c[i ? 'lineTo' : 'moveTo'](65 + Math.cos(a) * r, 65 + Math.sin(a) * r); } c.closePath(); }, col, 9, 5, 4);
  const t = text(['1st', '2nd', '3rd', '4th'][k], 46); g.drawImage(t.c, 65 - t.w / 2, 65 - t.h / 2, t.w, t.h);
}));
const gull = up => keep('gull' + up, () => sprite(200, 150, g => {
  const wing = up ? [70, 80, 20, 8, 122, 66] : [70, 74, 22, 138, 122, 78];
  form(g, poly(158, 78, 196, 86, 158, 94), '#ff9d2e', 4, 2, 4);
  form(g, c => { c.moveTo(20, 74); c.quadraticCurveTo(90, 40, 130, 62); c.arc(144, 76, 24, -1.9, 1.7); c.quadraticCurveTo(80, 118, 20, 74); c.closePath(); }, C.white, 9, 3, 4);
  form(g, poly(...wing), '#c9dde0', 8, 4, 4);
  fill(g, oval(150, 70, 5), C.ink);
}));

// ---------- particles: one fixed pool, no per-frame allocation ----------
class Bits {
  constructor(n = 320) { this.a = Array.from({ length: n }, () => ({ life: 0 })); this.k = 0; }
  add(kind, x, y, vx, vy, size, life, color, g = 900) {
    const b = this.a[this.k = (this.k + 1) % this.a.length];
    b.kind = kind; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.size = size; b.life = b.max = life; b.color = color; b.g = g;
    b.r = rnd(0, TAU); b.vr = rnd(-9, 9);
  }
  burst(kind, x, y, n, speed, size, colors, life = .8, g = 900) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = speed * rnd(.35, 1);
      this.add(kind, x, y, Math.cos(a) * v, Math.sin(a) * v - speed * .25, size * rnd(.6, 1.2), life * rnd(.6, 1.1), Array.isArray(colors) ? pick(colors) : colors, g);
    }
  }
  puff(x, y, n = 5, color = C.cream) { for (let i = 0; i < n; i++) this.add(0, x + rnd(-30, 30), y, rnd(-130, 130), rnd(-110, -10), rnd(9, 20), rnd(.25, .5), color, -60); }
  ring(x, y, size, color = C.white) { this.add(3, x, y, 0, 0, size, .45, color, 0); }
  update(dt) {
    for (const b of this.a) if (b.life > 0) {
      b.life -= dt; b.vy += b.g * dt; if (b.kind === 1) b.vx *= 1 - 1.5 * dt, b.vy *= 1 - 1.8 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
    }
  }
  draw(ctx) {
    for (const b of this.a) if (b.life > 0) {
      const k = b.life / b.max, s = b.size * Math.min(1, k * 2.2);
      if (b.kind === 3) { // ring
        ctx.strokeStyle = b.color; ctx.lineWidth = 22 * k; ctx.beginPath(); ctx.arc(b.x, b.y, b.size * outCubic(1 - k) + 8, 0, TAU); ctx.stroke(); continue;
      }
      ctx.fillStyle = b.color; ctx.beginPath();
      if (b.kind === 0) ctx.arc(b.x, b.y, s, 0, TAU);
      else {
        const c = Math.cos(b.r), n = Math.sin(b.r);
        if (b.kind === 1) { // confetti: a tumbling strip
          const w = s, h = s * .55 * Math.abs(Math.sin(b.r * 1.7)) + 2;
          ctx.moveTo(b.x + c * w - n * h, b.y + n * w + c * h); ctx.lineTo(b.x - c * w - n * h, b.y - n * w + c * h);
          ctx.lineTo(b.x - c * w + n * h, b.y - n * w - c * h); ctx.lineTo(b.x + c * w + n * h, b.y + n * w - c * h);
        } else for (let i = 0; i < 10; i++) { // star
          const a = b.r + i / 10 * TAU, q = i % 2 ? s * .48 : s; ctx.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q);
        }
      }
      ctx.fill();
    }
  }
}

// ---------- shared game flow: 3-2-1, play, end beat ----------
const LEAD = 3, END = 2.4;
class Game {
  constructor(players) {
    cache.clear();
    this.players = players; this.done = false; this.rank = []; this.sound = null;
    this.state = 'lead'; this.t = 0; this.clock = 0; this.stamp = 0; this.endT = 0;
    this.bits = new Bits(); this.pops = []; this.call = null; this.shake = 0; this.tapped = false;
    this.acts = players.map(() => ({ q: 0, v: 0, mood: 'idle', moodT: 0, x: 0, y: 0, place: 0 })); // squash spring + mood
    this.tags = players.map(p => tag(p.name, p.color));
  }
  play_(name) { if (this.sound) this.sound(name); }
  kick(i, v) { this.acts[i].v += v; }                       // positive = squash, negative = stretch
  mood(i, m, secs = .8) { this.acts[i].mood = m; this.acts[i].moodT = secs; }
  pop(str, x, y, size = 56, color = C.white) { this.pops.push({ s: text(str, size, color), x, y, age: 0 }); }
  say(str, color = C.white, y = 330, secs = 1.1) { this.call = { s: text(str, 130, color), y, age: 0, secs }; }
  at(lag) { return this.t + clamp((performance.now() - this.stamp) / 1000, 0, .05) - lag; } // when the thumb really landed
  input(p, lag = 0) {
    if (!this.players[p]) return;
    if (this.state !== 'play') { this.kick(p, 3); return; }
    this.tapped = true; this.press(p, clamp(+lag || 0, 0, .25));
  }
  update(dt) {
    this.stamp = performance.now(); this.clock += dt;
    if (this.state === 'lead') {
      const a = Math.floor(this.clock), b = Math.floor(this.clock - dt);
      if (a !== b && a < LEAD) this.play_('tick');
      if (this.clock >= LEAD) { this.state = 'play'; this.play_('whoosh'); this.begin(); }
    } else if (this.state === 'play') { this.t += dt; this.step(dt); }
    else if ((this.endT += dt) >= END) this.done = true;
    if (this.state === 'end' && this.winners && Math.random() < dt * 40) this.bits.add(1, rnd(0, W), -20, rnd(-60, 60), rnd(200, 420), rnd(10, 20), 2.4, pick(CONFETTI), 260);
    this.always(dt);
    for (const a of this.acts) {
      a.v += (-420 * a.q - 15 * a.v) * dt; a.q = clamp(a.q + a.v * dt, -.4, .45);
      if (a.moodT > 0 && (a.moodT -= dt) <= 0) a.mood = 'idle';
    }
    for (let i = this.pops.length; i--;) if ((this.pops[i].age += dt) > 1.1) this.pops.splice(i, 1);
    if (this.call && (this.call.age += dt) > this.call.secs) this.call = null;
    this.shake = Math.max(0, this.shake - dt * 40);
    this.bits.update(dt);
  }
  begin() {} always() {} step() {} press() {}
  finish(score) {
    if (this.state === 'end') return;
    this.rank = groupBy(score); this.state = 'end'; this.call = null;
    this.winners = this.tapped ? this.rank[0] : null;
    let place = 0;
    for (const g of this.rank) { for (const i of g) { this.acts[i].place = place; this.mood(i, !this.tapped ? 'wow' : place ? 'sad' : 'happy', 9); } place += g.length; }
    const names = this.rank[0].map(i => this.players[i].name), n = names.length;
    this.banner = this.makeBanner(!this.tapped ? 'NOBODY MOVED!' : n === 1 ? names[0].toUpperCase() + ' WINS!' : n === this.players.length ? 'EVERYBODY TIES!' : names.join(' + ').toUpperCase() + ' TIE!',
      this.tapped && n === 1 ? this.players[this.rank[0][0]].color : C.sea);
    this.play_(this.winners ? 'win' : 'lose');
    if (this.winners) for (const x of [420, 960, 1500]) this.bits.burst(1, x, 260, 34, 900, 18, CONFETTI, 1.8, 500);
  }
  makeBanner(str, color) {
    const t = text(str, 124, C.white, C.ink, 1240), w = t.w + 130;
    return sprite(w + 180, 230, g => {
      for (const s of [-1, 1]) {
        const m = (w + 180) / 2, e = m + s * (w / 2 + 80), i = m + s * (w / 2 - 50);
        form(g, poly(e, 70, i, 70, i, 212, e, 212, e - s * 45, 141), mix(color, C.ink, .35), 8, 4, 5);
      }
      form(g, box(90, 20, w, 172, 34), color, 14, 7, 6);
      g.drawImage(t.c, 90 + (w - t.w) / 2, 106 - t.h / 2, t.w, t.h);
    }, 1);
  }
  // Draws player i standing with feet at x,y; adds shadow, squash, idle breathing, and the winner's dance.
  hero(ctx, i, x, y, h, lift = 0, rot = 0, shadow = true) {
    const a = this.acts[i], win = this.winners && a.place === 0, t = this.clock;
    if (win) {
      const b = Math.abs(Math.sin(this.endT * 7 + i)); lift += b * h * .28 * clamp(this.endT * 3); rot += Math.sin(this.endT * 7 + i) * .1;
      stamp(ctx, rays(), x, y - h * .5 - lift, 1.1 * outBack(this.endT * 3), undefined, t * .7);
    } else if (this.state === 'end') rot += Math.sin(t * 2.4 + i) * .035;
    if (shadow) { const k = 1 / (1 + lift / 160); ctx.fillStyle = 'rgba(23,50,58,.28)'; ctx.beginPath(); ctx.ellipse(x, y, h * .32 * k, h * .075 * k, 0, 0, TAU); ctx.fill(); }
    const q = a.q + Math.sin(t * 3.1 + i * 1.7) * .012, sx = (1 + q) * h / 440, sy = (1 - q) * h / 440;
    const img = this.players[i].img; ctx.save(); ctx.translate(x, y - lift); if (rot) ctx.rotate(rot); ctx.scale(sx, sy);
    ctx.drawImage(img[a.mood] || img.idle, -200, -416); ctx.restore();
    a.x = x; a.y = y - h * .98 - lift;
  }
  timer(ctx, left, total, x = 960, y = 86) {
    if (this.state === 'end') return;
    const hot = left < 5 && this.state === 'play', s = hot ? 1 + .12 * Math.max(0, 1 - (left % 1 === 0 ? 1 : 1 - left % 1) * 4) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill();
    ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU); ctx.fill();
    ctx.fillStyle = hot ? C.coral : C.sun; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 62, -TAU / 4, -TAU / 4 + TAU * clamp(left / total)); ctx.fill();
    ctx.restore(); digits(ctx, String(Math.max(0, Math.ceil(left))), x, y, 68, C.white, s);
  }
  draw(ctx, t = this.clock) {
    ctx.save(); ctx.globalAlpha = 1;
    this.under(ctx, t);
    ctx.save(); if (this.shake) ctx.translate(rnd(-1, 1) * this.shake, rnd(-1, 1) * this.shake);
    this.scene(ctx, t); this.bits.draw(ctx);
    ctx.restore();
    for (const p of this.pops) stamp(ctx, p.s, p.x, p.y - outCubic(p.age) * 70, outBack(p.age * 5) * (p.age > .9 ? (1.1 - p.age) * 5 : 1));
    if (this.call) { const c = this.call; stamp(ctx, c.s, 960, c.y, outBack(c.age * 4) * clamp((c.secs - c.age) * 7), undefined, Math.sin(c.age * 9) * .02); }
    if (this.state === 'lead') {
      const n = Math.floor(this.clock), k = this.clock - n;
      if (n < LEAD) stamp(ctx, text(String(LEAD - n), 330, [C.coral, C.sun, C.grass][n]), 960, 400, outBack(k * 3.5) * (k > .8 ? 1 - (k - .8) * 4 : 1), undefined, (1 - outCubic(k * 3)) * -.3);
    }
    if (this.state === 'end') {
      if (this.winners) this.acts.forEach((a, i) => { const k = outBack((this.endT - .35 - a.place * .12) * 4); if (k > 0) stamp(ctx, medal(a.place), clamp(a.x + 92, 70, W - 70), Math.max(300, a.y + 30), k); });
      const k = clamp(this.endT * 2.6); stamp(ctx, this.banner, 960, lerp(-160, 170, outBack(k)), 1, 1, Math.sin(this.endT * 4) * .012);
    }
    ctx.restore();
  }
  under(ctx) { ctx.drawImage(this.bg.c, 0, 0, W, H); }
  scene() {}
}

// ====================================================================== rope: Boardwalk Hop
const LANE = [592, 716, 850, 996], LSCALE = [.86, .94, 1.02, 1.1], SLANT = .72, CLEAR = 100, HOP = 172;
const laneX = y => 480 + (996 - y) * SLANT;
const THINGS = [{ kind: 'line', hw: 16, rel: 1 }, { kind: 'barrel', hw: 42, rel: 1.3 }, { kind: 'crab', hw: 40, rel: 1.12 }, { kind: 'castle', hw: 42, rel: 1 }];
const ropeArt = () => ({
  sky: sprite(W, 500, c => {
    c.fillStyle = grad(c, 0, 270, '#5cc3cf', '#bfe3c8', '#ffd796', '#ffab7a'); c.fillRect(0, 0, W, 270);
    glow(c, 1430, 215, 420, '255,240,180', .95); fill(c, oval(1430, 212, 74), '#fff3c4');
    cloud(c, 260, 110, 1.1); cloud(c, 800, 70, .8); cloud(c, 1160, 150, .6); cloud(c, 1760, 90, 1);
    seaBand(c, 262, 238, 1430);
  }, 1, true),
  coast: sprite(W * 2, 190, c => { // a far headland that repeats every 1920
    for (const o of [0, W]) {
      form(c, k => { k.moveTo(o + 60, 190); k.quadraticCurveTo(o + 220, 70, o + 470, 110); k.quadraticCurveTo(o + 700, 40, o + 960, 190); k.closePath(); }, '#5fae7c', 14, 6);
      for (let i = 0; i < 9; i++) { const x = o + 230 + i * 62, h = 40 + (i * 37 % 30), y = 176 - h; form(c, box(x, y, 50, h + 20, 4), [C.cream, '#ffd0a0', '#ffb3a0'][i % 3], 9, 3); form(c, poly(x - 6, y + 4, x + 25, y - 24, x + 56, y + 4), i % 2 ? C.coral : C.sea, 5, 3); }
      wheel(c, o + 830, 88, 66);
      form(c, k => { k.moveTo(o + 1280, 190); k.quadraticCurveTo(o + 1400, 120, o + 1560, 190); k.closePath(); }, '#7cb884', 8, 4);
      form(c, poly(o + 1392, 150, o + 1402, 50, o + 1430, 50, o + 1440, 150), C.white, 9, 3); c.fillStyle = C.coral; c.fillRect(o + 1397, 84, 38, 24);
      form(c, box(o + 1398, 26, 36, 26, 5), C.sun, 6, 3);
    }
  }, 1),
  rail: sprite(W + 960, 330, c => {
    for (let x = 0; x <= W + 960; x += 240) form(c, box(x - 13, 226, 26, 104, 6), C.cream, 9, 4);
    for (const y of [240, 284]) form(c, box(-20, y, W + 1000, 18, 8), C.cream, 7, 4);
    for (let x = 240; x < W + 960; x += 960) { // lamps
      form(c, box(x - 9, 40, 18, 290, 8), C.deep, 7, 3); glow(c, x, 44, 90, '255,226,140', .8);
      form(c, oval(x, 44, 32), '#ffe9a0', 9, 5, 4); form(c, box(x - 24, 4, 48, 14, 7), C.deep, 4, 2);
      bunting(c, x, 90, x + 480, 226, 30, 9); bunting(c, x - 480, 226, x, 90, 30, 9);
    }
  }, 1),
  deck: sprite(W + 480, 610, c => { // planks slanted so that all four lanes meet each hurdle together
    const tones = [C.wood, '#e3aa6c', '#d09052', '#dfa364', '#d6965a'], sh = 610 * SLANT;
    c.fillStyle = C.wood; c.fillRect(0, 0, W + 480, 610);
    for (let i = -1; i < 32; i++) {
      const x = i * 96, k = ((i % 5) + 5) % 5;
      fill(c, poly(x + sh, 0, x + 96 + sh, 0, x + 96, 610, x, 610), tones[k]);
      fill(c, poly(x + sh, 0, x + 7 + sh, 0, x + 7, 610, x, 610), 'rgba(255,240,200,.4)');
      fill(c, poly(x + 88 + sh, 0, x + 96 + sh, 0, x + 96, 610, x + 88, 610), 'rgba(90,45,15,.42)');
      for (const y of [40, 560]) fill(c, oval(x + 46 + sh - y * SLANT, y, 6, 4), 'rgba(90,45,15,.5)');
    }
    c.fillStyle = grad(c, 0, 60, 'rgba(23,50,58,.3)', 'rgba(23,50,58,0)'); c.fillRect(0, 0, W + 480, 60);
    c.fillStyle = grad(c, 556, 610, 'rgba(90,45,15,0)', 'rgba(90,45,15,.45)'); c.fillRect(0, 556, W + 480, 54);
  }, 1, true),
  barrel: sprite(130, 130, c => {
    form(c, oval(65, 65, 54), '#b5652f', 14, 6, 5); stroke(c, oval(65, 65, 41), C.sun, 9);
    for (const y of [44, 65, 86]) stroke(c, k => { k.moveTo(33, y); k.lineTo(97, y); }, 'rgba(60,25,10,.45)', 5);
  }),
  crab: sprite(150, 120, c => {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) stroke(c, k => { k.moveTo(75 + s * 34, 80); k.lineTo(75 + s * (54 + i * 6), 90 + i * 4 - (2 - i) * 9); k.lineTo(75 + s * (52 + i * 6), 114); }, '#b8322f', 7);
      form(c, k => { k.moveTo(75 + s * 54, 42); k.arc(75 + s * 54, 32, 18, s > 0 ? -.4 : Math.PI + .4 - TAU, s > 0 ? 4.6 : 1.8 + Math.PI - 1.3); k.closePath(); }, C.coral, 5, 3, 4);
    }
    form(c, oval(75, 80, 48, 32), C.coral, 11, 5, 5);
    for (const x of [58, 92]) { form(c, oval(x, 46, 13), C.white, 4, 2, 4); fill(c, oval(x - 3, 47, 6), C.ink); }
    stroke(c, k => { k.moveTo(62, 84); k.quadraticCurveTo(75, 95, 88, 84); }, C.ink, 5);
  }),
  castle: sprite(130, 130, c => {
    form(c, k => { k.moveTo(8, 124); k.lineTo(20, 60); for (const [x, y] of [[20, 44], [34, 44], [34, 56], [46, 56], [46, 24], [58, 24], [58, 34], [72, 34], [72, 24], [84, 24], [84, 56], [96, 56], [96, 44], [110, 44], [110, 60], [122, 124]]) k.lineTo(x, y); k.closePath(); }, '#f2c36f', 12, 5, 5);
    fill(c, k => { k.moveTo(52, 124); k.arc(65, 98, 13, Math.PI, 0); k.lineTo(78, 124); k.closePath(); }, '#a86f2e');
    stroke(c, k => { k.moveTo(65, 24); k.lineTo(65, 4); }, C.ink, 5); form(c, poly(65, 2, 92, 10, 65, 19), C.coral, 3, 2, 2);
  }),
  heart: sprite(56, 52, c => form(c, k => { k.moveTo(28, 46); k.bezierCurveTo(-8, 22, 8, -4, 28, 14); k.bezierCurveTo(48, -4, 64, 22, 28, 46); k.closePath(); }, C.coral, 5, 4, 4)),
  noHeart: sprite(56, 52, c => form(c, k => { k.moveTo(28, 46); k.bezierCurveTo(-8, 22, 8, -4, 28, 14); k.bezierCurveTo(48, -4, 64, 22, 28, 46); k.closePath(); }, '#8a7a66', 0, 0, 4)),
  ring: sprite(230, 110, c => { form(c, oval(115, 55, 106, 46), C.coral, 12, 6, 5); for (const a of [.5, 2.2, 3.7, 5.4]) form(c, oval(115 + Math.cos(a) * 88, 55 + Math.sin(a) * 34, 20, 14), C.white, 4, 2); fill(c, oval(115, 50, 66, 22), '#0c8496'); }),
});
class Rope extends Game {
  constructor(p) {
    super(p); this.art = backdrop('rope', ropeArt); this.small = p.map(q => tag(q.name, q.color, 230));
    this.dist = 0; this.obs = []; this.nextD = 0; this.count = 0; this.level = 0; this.speed = 520;
    this.run = p.map(() => ({ hearts: 2, jump: null, air: .62, safe: 0, hit: null, out: null, outId: 0, lag: .12, buf: false, splashed: false }));
  }
  begin() { this.nextD = this.dist + 1900; }
  height(r, t) { if (r.jump === null) return 0; const k = (t - r.jump) / r.air; return k <= 0 || k >= 1 ? 0 : 4 * HOP * k * (1 - k); }
  leap(i, t) {
    const r = this.run[i]; r.jump = t; r.air = lerp(.62, .43, this.level); r.buf = false;
    this.kick(i, -4.5); this.bits.puff(laneX(LANE[i]), LANE[i], 5); this.play_('jump');
  }
  press(i, lag) {
    const r = this.run[i]; if (r.out !== null) return;
    r.lag = Math.max(r.lag * .9, lag);
    const t = this.at(lag);
    if (r.jump !== null) { if (r.jump + r.air - t < .14) r.buf = true; return; }
    this.leap(i, Math.min(t, this.t));
    if (r.hit && this.height(r, r.hit.t) >= CLEAR + 30 * this.level) r.hit = null; // the jump was in time, the network was not
  }
  step(dt) {
    const t = this.t, L = this.level = clamp(t / 40), v = this.speed = 820 + 1650 * L;
    while (t < 49 && this.nextD - this.dist < 2700) {
      const kinds = t < 6 ? 2 : 4, twin = t > 9 && Math.random() < .28 + L * .2;
      this.obs.push({ d: this.nextD, id: ++this.count, k: THINGS[Math.random() * kinds | 0], hit: 0 });
      this.nextD += v * (twin ? lerp(.86, .56, L) : lerp(1.45, .7, L) * rnd(.9, 1.4));
    }
    for (const o of this.obs) {
      const dx = o.d - this.dist, hw = o.k.hw;
      if (dx > hw || dx + v * dt < -hw) continue;
      this.run.forEach((r, i) => { if (r.out === null && !r.hit && t > r.safe && this.height(r, t) < CLEAR + 30 * this.level) r.hit = { t, o }; });
    }
    if (this.obs.length && this.obs[0].d - this.dist < -900) this.obs.shift();
    let alive = 0, waiting = false;
    this.run.forEach((r, i) => {
      if (r.hit && t - r.hit.t >= (r.lag > .02 ? r.lag + .03 : 0)) this.trip(i, r);
      if (r.jump !== null && t >= r.jump + r.air) { // land
        r.jump = null; this.kick(i, 5); this.bits.puff(laneX(LANE[i]), LANE[i], 4);
        if (r.buf) this.leap(i, t);
      }
      if (r.out === null) alive++; if (r.hit) waiting = true;
    });
    for (const s of [12, 24, 36]) if (t >= s && t - dt < s) { this.say(s === 36 ? 'TURBO!' : 'FASTER!', C.sun); this.play_('whoosh'); }
    if (!waiting && (alive <= 1 || t >= 51)) this.finish(this.run.map(r => r.out === null ? 1e6 + r.hearts : r.outId)); // time up: hearts decide;
  }
  trip(i, r) {
    const y = LANE[i], x = laneX(y); r.hearts--; r.safe = this.t + 1.15;
    this.bits.burst(2, x, y - 90, 12, 620, 22, [C.sun, C.white, this.players[i].color], .7); this.bits.ring(x, y - 60, 130);
    this.shake = 9; this.kick(i, 8); this.play_('trip');
    if (r.hearts <= 0) { r.out = this.clock; r.outId = r.hit.o.id; this.mood(i, 'wow', .9); this.pop('OUT!', x + 190, y - 110, 84, this.players[i].color); }
    else { this.mood(i, 'sad', 1); this.pop('OOPS!', x + 190, y - 110, 64, this.players[i].color); }
    r.hit = null;
  }
  always(dt) {
    if (this.state === 'end') this.speed = near(this.speed, 0, 2.5, dt);
    this.dist += this.speed * dt;
    this.run.forEach((r, i) => {
      if (r.jump !== null && this.state === 'end') { r.end = (r.end || 0) + dt; if (this.t + r.end > r.jump + r.air) r.jump = null; }
      if (r.out !== null && !r.splashed && this.clock - r.out > .85) {
        r.splashed = true; this.play_('splat'); this.bits.burst(0, 330 + i * 420, 400, 16, 520, 15, [C.white, '#a8e6e6', '#5fcfcb'], .7);
      }
    });
  }
  under(ctx, t) {
    const a = this.art, d = this.dist;
    ctx.drawImage(a.sky.c, 0, 0);
    ctx.drawImage(a.coast.c, (d * .05) % W, 0, W, 190, 0, 80, W, 190);
    this.run.forEach((r, i) => { if (r.splashed) this.float(ctx, i, t); });
    ctx.drawImage(a.rail.c, d % 960 | 0, 0, W, 330, 0, 148, W, 330);
    ctx.drawImage(a.deck.c, d % 480 | 0, 0, W, 610, 0, 470, W, 610);
  }
  float(ctx, i, t) { // knocked-out players watch from a rubber ring
    const x = 330 + i * 420, y = 396 + Math.sin(t * 2 + i) * 7, won = this.winners && this.acts[i].place === 0;
    stamp(ctx, this.art.ring, x, y, 1, 1, Math.sin(t * 1.6 + i) * .05);
    if (!won && this.state !== 'end' && this.acts[i].mood !== 'sad') this.mood(i, 'sad', 9);
    ctx.save(); ctx.beginPath(); ctx.rect(x - 200, y - 420, 400, 424); ctx.clip(); this.hero(ctx, i, x, y + 44, 172, 0, Math.sin(t * 1.6 + i) * .05, false); ctx.restore();
    ctx.drawImage(this.art.ring.c, 0, 82, 345, 83, x - 115, y, 230, 55);
  }
  scene(ctx, t) {
    const sp = this.speed, live = this.state !== 'end';
    if (sp > 1300) { // speed streaks
      ctx.fillStyle = 'rgba(255,246,224,.5)';
      for (let k = 0; k < 9; k++) { const w = 120 + sp * .09, x = W - ((this.dist * 1.6 + k * 811) % (W + 500)); ctx.fillRect(x, 520 + (k * 197) % 520, w, 5); }
    }
    for (let i = 0; i < 4; i++) {
      const y = LANE[i], x = laneX(y), s = LSCALE[i], r = this.run[i];
      for (const o of this.obs) { const ox = x + (o.d - this.dist) * o.k.rel; if (ox > -200 && ox < W + 420) this.hurdle(ctx, o, i, ox, y, s, t); }
      if (r.out !== null) { if (!r.splashed) this.fly(ctx, i, r, x, y, s); continue; }
      const safe = live && this.t < r.safe && this.state === 'play';
      if (safe && Math.floor(this.clock * 14) % 2) continue;
      const up = this.height(r, this.t + (r.end || 0)), ph = this.dist * .011 + i, go = up ? 0 : clamp(sp / 500);
      this.hero(ctx, i, x, y, 235 * s, up * s + Math.abs(Math.sin(ph)) * 13 * go, Math.sin(ph) * .075 * go + (up ? .1 : .04 * go));
    }
    this.run.forEach((r, i) => { // names last, so a jumping neighbour never hides them
      if (r.out !== null) { if (r.splashed) stamp(ctx, this.small[i], 330 + i * 420, 462, .94); return; }
      const tx = laneX(LANE[i]) - 186 - this.small[i].w / 2;
      stamp(ctx, this.small[i], tx, LANE[i] - 40);
      for (let h = 0; h < 2; h++) stamp(ctx, h < r.hearts ? this.art.heart : this.art.noHeart, tx + (h - .5) * 52, LANE[i] + 14, .85);
    });
  }
  fly(ctx, i, r, x, y, s) {
    const k = clamp((this.clock - r.out) / .85), tx = 330 + i * 420;
    this.hero(ctx, i, lerp(x, tx, k), lerp(y, 420, k), lerp(235 * s, 172, k), Math.sin(k * Math.PI) * 330, -k * TAU * 1.5, false);
  }
  hurdle(ctx, o, i, x, y, s, t) {
    const a = this.art;
    if (o.k.kind === 'line') { // a flag rope strung across all four lanes
      const y0 = i ? (LANE[i - 1] + y) / 2 : y - 62, y1 = i < 3 ? (LANE[i + 1] + y) / 2 : y + 60, h = 74 * s;
      const x0 = x + (y - y0) * SLANT, x1 = x + (y - y1) * SLANT;
      ctx.fillStyle = 'rgba(23,50,58,.22)'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 16, y0); ctx.lineTo(x1 + 16, y1); ctx.lineTo(x1, y1); ctx.fill();
      if (i === 0 || i === 3) { const px = i ? x1 : x0, py = i ? y1 : y0; ctx.fillStyle = C.ink; ctx.fillRect(px - 15, py - h - 26, 30, h + 30); ctx.fillStyle = C.coral; ctx.fillRect(px - 10, py - h - 21, 20, h + 20); ctx.fillStyle = C.cream; ctx.fillRect(px - 10, py - h + 8, 20, 18); }
      ctx.lineCap = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = 17 * s; ctx.beginPath(); ctx.moveTo(x0, y0 - h); ctx.lineTo(x1, y1 - h); ctx.stroke();
      ctx.strokeStyle = C.cream; ctx.lineWidth = 9 * s; ctx.stroke();
      for (let k = 0; k < 2; k++) {
        const fx = lerp(x0, x1, .3 + k * .45), fy = lerp(y0, y1, .3 + k * .45) - h, w = 24 * s;
        ctx.fillStyle = CONFETTI[(i * 2 + k) % 4]; ctx.beginPath(); ctx.moveTo(fx + w * .5 * SLANT, fy - w * .5); ctx.lineTo(fx - w * .5 * SLANT, fy + w * .7); ctx.lineTo(fx + 30 * s + Math.sin(t * 9 + k) * 5, fy + 30 * s); ctx.fill();
      }
      return;
    }
    ctx.fillStyle = 'rgba(23,50,58,.25)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 2, 56 * s, 15 * s, 0, 0, TAU); ctx.fill();
    if (o.k.kind === 'barrel') stamp(ctx, a.barrel, x, y - 52 * s, s * .95, undefined, x * -.018);
    else if (o.k.kind === 'crab') stamp(ctx, a.crab, x, y - (46 + Math.abs(Math.sin(t * 16 + i)) * 9) * s, s, undefined, Math.sin(t * 16 + i) * .08);
    else stamp(ctx, a.castle, x, y - 56 * s, s);
  }
}

// ====================================================================== mash: Balloon Burst
const FULL = 70, PUMP_TIME = 13;
const mashArt = () => sprite(W, H, c => {
  c.fillStyle = grad(c, 0, 760, '#2fb1c0', '#8fdccb', '#ffe3a1'); c.fillRect(0, 0, W, 760);
  c.save(); c.beginPath(); c.rect(0, 0, W, 760); c.clip(); c.translate(960, 760); // sunburst sky
  for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); fill(c, poly(0, 0, 1500, -130, 1500, 130), 'rgba(255,246,214,.2)'); } c.restore();
  cloud(c, 500, 130, 1.1); cloud(c, 1430, 150, 1); cloud(c, 40, 300, .9); cloud(c, 1880, 330, .9);
  form(c, k => { k.moveTo(-20, 770); k.quadraticCurveTo(300, 520, 700, 690); k.quadraticCurveTo(1200, 560, 1500, 660); k.quadraticCurveTo(1750, 560, 1940, 690); k.lineTo(1940, 770); k.closePath(); }, '#8fce86', 18, 7);
  wheel(c, 960, 520, 150);
  const tent = (x, y, w, h, col) => {
    for (let i = 0; i < 6; i++) fill(c, poly(x + i * w / 6, y + h, x + (i + 1) * w / 6, y + h, x + w * (.1 + .8 * (i + 1) / 6), y, x + w * (.1 + .8 * i / 6), y), i % 2 ? C.cream : col);
    for (let i = 0; i < 6; i++) fill(c, poly(x + w * (.02 + .96 * i / 6), y + 14, x + w * (.02 + .96 * (i + 1) / 6), y + 14, x + w / 2, y - h * .75), i % 2 ? C.cream : col);
    fill(c, poly(x + w * .62, y - h * .55, x + w * 1.0, y + h, x + w * .72, y + h), 'rgba(23,50,58,.1)');
    fill(c, k => { k.moveTo(x + w * .4, y + h); k.quadraticCurveTo(x + w * .5, y + h * .1, x + w * .6, y + h); k.closePath(); }, C.deep);
    stroke(c, k => { k.moveTo(x + w / 2, y - h * .72); k.lineTo(x + w / 2, y - h * .72 - 46); }, C.ink, 6); form(c, poly(x + w / 2, y - h * .72 - 48, x + w / 2 + 50, y - h * .72 - 32, x + w / 2, y - h * .72 - 16), C.sun, 5, 3);
  };
  tent(-60, 590, 380, 180, C.coral); tent(1600, 590, 380, 180, C.sea); tent(420, 640, 250, 130, C.sun); tent(1260, 640, 250, 130, C.coral);
  bunting(c, -20, 40, 700, 60, 90, 12); bunting(c, 1220, 60, 1940, 40, 90, 12);
  c.fillStyle = grad(c, 750, H, '#93d17a', '#5fae5f'); c.fillRect(0, 750, W, H - 750);
  fill(c, poly(760, 750, 1160, 750, 1500, H, 420, H), C.sand); fill(c, poly(1080, 750, 1160, 750, 1500, H, 1300, H), 'rgba(217,154,91,.28)');
  for (let i = 0; i < 70; i++) { const x = i * 397 % W, y = 780 + i * 173 % 290; stroke(c, k => { k.moveTo(x - 7, y - 12); k.lineTo(x, y); k.lineTo(x + 7, y - 13); }, 'rgba(40,110,60,.45)', 4); }
  for (const x of COLS) { form(c, oval(x, 962, 206, 56), '#c9824a', 16, 0, 5); form(c, oval(x, 940, 206, 56), C.cream, 12, 7, 5); stroke(c, oval(x, 940, 170, 42), C.sun, 8); }
}, 1, true);
const balloon = (col, f) => keep('balloon' + col + f, () => sprite(440, 500, c => {
  const body = k => { k.moveTo(220, 446); k.bezierCurveTo(90, 400, 20, 300, 20, 210); k.bezierCurveTo(20, 90, 110, 16, 220, 16); k.bezierCurveTo(330, 16, 420, 90, 420, 210); k.bezierCurveTo(420, 300, 350, 400, 220, 446); k.closePath(); };
  form(c, poly(220, 436, 252, 484, 188, 484), mix(col, C.ink, .2), 8, 4, 6); form(c, body, col, 34, 10, 7);
  c.save(); c.translate(128, 116); c.rotate(-.7); fill(c, oval(0, 0, 52, 26), 'rgba(255,255,255,.75)'); c.restore(); fill(c, oval(82, 186, 13), 'rgba(255,255,255,.7)');
  const eye = f === 2 ? 40 : 27;
  for (const s of [-1, 1]) {
    fill(c, oval(220 + s * 66, 214, eye + 6), C.ink); fill(c, oval(220 + s * 66, 214, eye), C.white); fill(c, oval(220 + s * (f === 2 ? 60 : 66), 216, f === 2 ? 11 : 15), C.ink);
    if (f) stroke(c, k => { k.moveTo(220 + s * 32, 152 - f * 6); k.lineTo(220 + s * 96, 168 - f * 2); }, C.ink, 11);
    fill(c, oval(220 + s * 122, 270, 27, 18), 'rgba(255,255,255,.35)');
  }
  if (f === 0) stroke(c, k => { k.moveTo(184, 272); k.quadraticCurveTo(220, 312, 256, 272); }, C.ink, 11);
  if (f === 1) stroke(c, k => { k.moveTo(180, 294); k.quadraticCurveTo(200, 274, 220, 294); k.quadraticCurveTo(240, 314, 260, 294); }, C.ink, 11);
  if (f === 2) { form(c, box(168, 280, 104, 50, 20), C.white, 6, 0, 8); for (const x of [194, 220, 246]) stroke(c, k => { k.moveTo(x, 282); k.lineTo(x, 328); }, C.ink, 5); form(c, k => { k.moveTo(340, 92); k.quadraticCurveTo(372, 140, 340, 146); k.quadraticCurveTo(308, 140, 340, 92); k.closePath(); }, '#9fe3ee', 6, 4, 4); }
}, 1.2));
class Mash extends Game {
  constructor(p) {
    super(p); this.bg = backdrop('mash', mashArt); this.left = PUMP_TIME; this.lastTap = 0; this.first = null;
    this.air = p.map(() => ({ n: 0, size: 0, wob: 0, wv: 0, foot: 0, popAt: null, pulse: 1 }));
    p.forEach(q => { for (const f of [0, 1, 2]) balloon(q.color, f); });
  }
  press(i, lag) {
    const a = this.air[i]; if (a.popAt !== null) { this.kick(i, -3); return; }
    a.n++; a.foot = 1; a.wv += 5.5; a.pulse = 0; this.kick(i, 4.5);
    if (this.clock - this.lastTap > .05) { this.lastTap = this.clock; this.play_('tap'); }
    if (a.n % 2) this.bits.add(0, COLS[i] + 118, 905, rnd(40, 170), rnd(-140, -40), rnd(9, 16), .4, C.white, -40);
    if (a.n >= FULL) this.burst(i, a, this.at(lag));
  }
  burst(i, a, when) {
    a.popAt = when; const x = COLS[i], y = 400, col = this.players[i].color;
    this.bits.burst(1, x, y, 46, 1150, 24, [col, mix(col, C.white, .4), C.sun, C.white], 1.3, 500); this.bits.burst(2, x, y, 12, 800, 30, [C.sun, C.white], .8);
    this.bits.ring(x, y, 330); this.bits.ring(x, y, 220, C.sun); this.shake = 20; this.play_('boom'); this.mood(i, 'happy', 9); this.kick(i, -7);
    this.pop('POP!', x, y + 40, 150, C.sun);
    if (this.first === null) { this.first = when; this.left = Math.min(this.left, 3); }
  }
  step(dt) {
    const was = Math.ceil(this.left); this.left -= dt; const now = Math.ceil(this.left);
    if (now !== was && now <= 5 && now > 0) this.play_('tick');
    if (this.t > .1 && this.t - dt <= .1) this.say('PUMP!', C.sun);
    if (this.left <= 0 || this.air.every(a => a.popAt !== null)) {
      if (this.first === null) this.play_('timeup');
      this.finish(this.air.map(a => a.popAt !== null ? 1e4 - a.popAt : a.n));
    }
  }
  always(dt) {
    for (const a of this.air) { a.size = near(a.size, a.n / FULL, 16, dt); a.wv += (-300 * a.wob - 9 * a.wv) * dt; a.wob = clamp(a.wob + a.wv * dt, -.2, .2); a.foot = near(a.foot, 0, 14, dt); a.pulse = Math.min(1, a.pulse + dt * 5); }
  }
  scene(ctx, t) {
    this.air.forEach((a, i) => {
      const x = COLS[i], p = this.players[i], px = x + 96, py = 938, down = a.foot * 34;
      // hose with a bulge of air running up it
      ctx.lineCap = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(px + 34, py - 20); ctx.bezierCurveTo(x + 230, 900, x + 210, 640, x, 640); ctx.stroke(); ctx.strokeStyle = C.deep; ctx.lineWidth = 13; ctx.stroke();
      if (a.pulse < 1) { const k = a.pulse, m = 1 - k, bx = m * m * m * (px + 34) + 3 * m * m * k * (x + 230) + 3 * m * k * k * (x + 210) + k * k * k * x, by = m * m * m * (py - 20) + 3 * m * m * k * 900 + 3 * m * k * k * 640 + k * k * k * 640; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(bx, by, 18, 0, TAU); ctx.fill(); }
      if (a.popAt === null) {
        const tense = clamp((a.size - .7) / .3), s = lerp(.2, .94, Math.pow(a.size, .8)), f = a.size > .72 ? 2 : a.size > .38 ? 1 : 0, b = balloon(p.color, f);
        const j = tense * 7, sway = Math.sin(t * 1.7 + i) * .035;
        ctx.save(); ctx.translate(x + rnd(-j, j), 652 + rnd(-j, j)); ctx.rotate(sway); ctx.scale(s * (1 + a.wob), s * (1 - a.wob)); ctx.drawImage(b.c, -220, -484, 440, 500); ctx.restore();
      } else { ctx.strokeStyle = p.color; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x, 640); ctx.quadraticCurveTo(x + Math.sin(t * 15) * 34, 610, x + Math.sin(t * 11) * 48, 580); ctx.stroke(); }
      // pump: pedal squeezes down with every tap
      ctx.fillStyle = C.ink; ctx.beginPath(); rr(ctx, px - 58, py - 70 + down, 116, 74 - down, 14); ctx.fill();
      ctx.fillStyle = p.color; for (let k = 0; k < 3; k++) { const hh = (58 - down) / 3; ctx.fillRect(px - 50, py - 62 + down + k * hh + 2, 100, Math.max(2, hh - 4)); }
      ctx.fillStyle = C.ink; ctx.beginPath(); rr(ctx, px - 70, py - 90 + down, 140, 28, 12); ctx.fill(); ctx.fillStyle = C.sun; ctx.beginPath(); rr(ctx, px - 64, py - 84 + down, 128, 16, 8); ctx.fill();
      this.hero(ctx, i, x - 42, 945, 268, a.popAt !== null && this.state !== 'end' ? Math.abs(Math.sin(t * 8)) * 50 : a.foot * 12, a.foot * .1);
      stamp(ctx, this.tags[i], x, 1010, 1.1);
    });
    this.timer(ctx, this.left, PUMP_TIME);
  }
}

// ====================================================================== stack: Pancake Pile
const PLATE = 922, STACK_TIME = 32, CAKE = 220;
const stackArt = () => sprite(W, H, c => {
  c.fillStyle = grad(c, 0, 930, '#1b8f9d', '#4bb9b7'); c.fillRect(0, 0, W, 930);
  for (let y = 560; y < 930; y += 62) for (let x = -(y / 62 % 2 | 0) * 60; x < W; x += 120) form(c, box(x + 4, y + 4, 112, 54, 8), '#bfe5d6', 5, 3);
  form(c, box(-20, 536, W + 40, 26, 6), C.cream, 9, 5);
  for (const x of [150, 1060]) { // two big windows over the bay
    c.save(); c.beginPath(); rr(c, x, 110, 710, 390, 40); c.clip();
    c.fillStyle = grad(c, 110, 340, '#74cfe0', '#d8f1da'); c.fillRect(x, 110, 710, 240); glow(c, x + 200, 320, 260, '255,240,190', .9);
    cloud(c, x + 480, 210, .8); cloud(c, x + 130, 180, .55); c.fillStyle = grad(c, 330, 500, '#4cc3c6', '#0e8a9b'); c.fillRect(x, 330, 710, 180);
    for (let i = 0; i < 16; i++) fill(c, box(x + i * 173 % 680, 346 + i * 41 % 140, 50, 5, 3), 'rgba(255,255,255,.4)');
    form(c, poly(x + 430, 372, x + 570, 372, x + 545, 402, x + 455, 402), C.coral, 7, 3); form(c, poly(x + 500, 366, x + 500, 270, x + 560, 366), C.white, 8, 3); form(c, poly(x + 492, 366, x + 492, 292, x + 452, 366), C.sand, 6, 3);
    c.restore(); stroke(c, box(x, 110, 710, 390, 40), C.ink, 34); stroke(c, box(x, 110, 710, 390, 40), C.cream, 24);
    stroke(c, k => { k.moveTo(x + 355, 116); k.lineTo(x + 355, 494); }, C.cream, 18);
    stripes(c, x - 40, 60, 790, 64, 14, C.coral, C.cream, 24);
  }
  c.fillStyle = grad(c, 800, 930, 'rgba(7,94,112,0)', 'rgba(7,94,112,.35)'); c.fillRect(0, 800, W, 130);
  form(c, box(-20, 916, W + 40, 34, 10), '#e8f1f0', 12, 6, 4); // counter
  for (let y = 0; y < 3; y++) for (let x = 0; x < 33; x++) { c.fillStyle = (x + y) % 2 ? C.coral : C.cream; c.fillRect(x * 60, 950 + y * 60, 60, 60); }
  c.fillStyle = grad(c, 950, 990, 'rgba(23,50,58,.4)', 'rgba(23,50,58,0)'); c.fillRect(0, 950, W, 40);
  for (const x of COLS) { form(c, oval(x + 45, 930, 148, 17), '#c4d6d8', 8, 0, 4); form(c, oval(x + 45, 923, 148, 15), C.white, 6, 3, 3); }
}, 1, true);
const cake = (w, fluffy) => { w = Math.max(16, Math.ceil(w / 6) * 6); return keep(`cake${w}${fluffy}`, () => sprite(w + 8, 48, c => {
  form(c, box(4, 4, w, 40, 18), fluffy ? '#f0a83c' : '#dd8f3a', 7, 3, 3); c.save(); c.beginPath(); rr(c, 4, 4, w, 40, 18); c.clip();
  c.fillStyle = fluffy ? '#ffe08a' : '#f6c065'; c.fillRect(0, 4, w + 8, 14); c.fillStyle = '#a8602a'; c.fillRect(0, 32, w + 8, 12); c.restore();
})); };
class Stack extends Game {
  constructor(p) {
    super(p); this.bg = backdrop('stack', stackArt); this.tags = p.map(q => tag(q.name, q.color, 250)); this.left = STACK_TIME; this.px = 10; this.bestCm = 0;
    this.cols = p.map((_, i) => ({ x: COLS[i] + 45, pile: [], cm: 0, w: CAKE, cur: null, fall: null, next: 0, side: i % 2 ? 1 : -1, wob: 0, wv: 0, drop: 0 }));
    this.scraps = Array.from({ length: 16 }, () => ({ life: 0 }));
  }
  begin() { this.cols.forEach(c => this.serve(c)); }
  serve(c) { c.side = -c.side; c.cur = { born: this.t, amp: 222 - c.w / 2, per: Math.max(1.55, 2.7 - c.pile.length * .06) }; }
  swing(c, t) { return c.side * c.cur.amp * Math.cos(Math.max(0, t - c.cur.born) / c.cur.per * TAU); }
  press(i, lag) {
    const c = this.cols[i]; if (!c.cur || c.fall) return;
    const t = this.at(lag); if (t < c.cur.born + .04) return;
    c.fall = { x: this.swing(c, t), k: 0, at: t }; // timed from the real press, so a slow phone loses no time
    this.play_('whoosh'); this.kick(i, -2);
  }
  scrap(x, y, w, h, vx, fluffy) { const s = this.scraps.reduce((a, b) => b.life < a.life ? b : a); s.x = x; s.y = y; s.w = w; s.h = h; s.vx = vx; s.vy = -160; s.r = 0; s.vr = vx * .012; s.life = 1.4; s.fluffy = fluffy; }
  land(i, c) {
    const top = c.pile[c.pile.length - 1], tx = top ? top.x : 0, tw = top ? top.w : CAKE + 40, x = c.fall.x, w = c.w, off = x - tx;
    const y = PLATE - c.cm * this.px, h = 3 * this.px; c.next = c.fall.at + .4; c.fall = null; c.cur = null;
    const l = Math.max(x - w / 2, tx - tw / 2), r = Math.min(x + w / 2, tx + tw / 2), over = r - l;
    if (over < 8) { // clean miss: the pancake is lost, the pile is not
      this.scrap(c.x + x, y, w, h, Math.sign(off) * 220); this.mood(i, 'sad', .9); this.pop('MISS!', COLS[i] - 138, 690, 64, C.coral); this.play_('splat'); return;
    }
    const perfect = Math.abs(off) <= 9; let nx = (l + r) / 2, nw = Math.max(64, over); // never thinner than 64, so nobody is stuck
    if (perfect) { nx = top ? tx : x; nw = Math.min(CAKE, w + 14); this.mood(i, 'happy', .8); this.pop('FLUFFY!', COLS[i] - 138, 690, 64, C.sun); this.play_('coin'); this.bits.burst(2, c.x + nx, y - 20, 9, 460, 20, [C.sun, C.white], .6); this.bits.ring(c.x + nx, y - 14, 170, C.sun); }
    else {
      if (w - over > 5) this.scrap(c.x + (off > 0 ? r + (w - over) / 2 : l - (w - over) / 2), y, w - over, h, Math.sign(off) * 260);
      if (over < w * .55) this.mood(i, 'wow', .7); this.play_('land');
    }
    c.pile.push({ x: nx, w: nw, cm: perfect ? 4 : 3, squash: 1 }); c.cm += perfect ? 4 : 3; c.w = nw; c.wv += clamp(off / 60, -1, 1) * 1.6; c.drop = 1;
    this.kick(i, 3); this.bits.puff(c.x + nx, y, 4);
  }
  step(dt) {
    const was = Math.ceil(this.left); this.left -= dt; const now = Math.ceil(this.left);
    if (now !== was && now <= 5 && now > 0) this.play_('tick');
    this.cols.forEach((c, i) => { if (c.fall) { c.fall.k = clamp((this.t - c.fall.at) / .17); if (c.fall.k >= 1) this.land(i, c); } else if (!c.cur && this.t >= c.next) this.serve(c); });
    if (this.t > .1 && this.t - dt <= .1) this.say('STACK!', C.sun);
    if (this.left <= 0 && !this.cols.some(c => c.fall)) { this.play_('timeup'); this.finish(this.cols.map(c => c.cm)); }
  }
  always(dt) {
    this.bestCm = Math.max(...this.cols.map(c => c.cm)); this.px = near(this.px, Math.min(10, 590 / Math.max(1, this.bestCm)), 5, dt);
    for (const c of this.cols) { c.wv += (-60 * c.wob - 3.2 * c.wv) * dt; c.wob += c.wv * dt; c.drop = near(c.drop, 0, 10, dt); for (const p of c.pile) p.squash = near(p.squash, 0, 11, dt); }
    for (const s of this.scraps) if (s.life > 0) { s.life -= dt; s.vy += 1700 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; }
  }
  scene(ctx, t) {
    for (let i = 0; i < 4; i++) this.hero(ctx, i, COLS[i] - 138, 1000, 300, 0, 0, false);
    ctx.drawImage(this.bg.c, 0, 910, W, 170, 0, 910, W, 170); // the counter, in front of the cooks
    this.cols.forEach((c, i) => {
      const px = this.px, n = c.pile.length; let y = PLATE;
      for (let k = 0; k < n; k++) {
        const p = c.pile[k], h = p.cm * px, sway = c.wob * 26 * Math.pow((k + 1) / 12, 1.5), sq = 1 + p.squash * .16, s = cake(p.w, p.cm > 3);
        ctx.drawImage(s.c, c.x + p.x + sway - p.w * sq / 2 - 4, y - h / Math.sqrt(sq) - 3, p.w * sq + 8, h / Math.sqrt(sq) + 7); y -= h;
        if (k === n - 1) { // butter and syrup on top
          const bx = c.x + p.x + sway, bw = Math.min(52, p.w * .5); ctx.fillStyle = '#a8501e'; ctx.beginPath(); rr(ctx, bx - bw * .9, y - 5, bw * 1.8, 10, 5); ctx.fill(); ctx.fillStyle = '#fff3a8'; ctx.beginPath(); rr(ctx, bx - bw / 2, y - 17, bw, 14, 4); ctx.fill();
        }
      }
      if (c.cur && this.state === 'play') {
        const x = c.x + (c.fall ? c.fall.x : this.swing(c, this.t)), hy = y - 128, h = 3 * px, s = cake(c.w, false), born = outBack((this.t - c.cur.born) * 6);
        const cy = c.fall ? lerp(hy, y - h, c.fall.k * c.fall.k) : hy, st = c.fall ? 1 - .1 * c.fall.k : born;
        ctx.drawImage(s.c, x - c.w * st / 2 - 4, cy - 3, c.w * st + 8, h + 7);
        const gx = c.fall ? x + c.fall.k * 40 * c.side : x, gy = hy - 52 - (c.fall ? c.fall.k * 60 : 0), g = gull(Math.sin(t * 17 + i) > 0);
        ctx.strokeStyle = '#ff9d2e'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(gx - 10, gy + 20); ctx.lineTo(gx - 14, gy + 50); ctx.moveTo(gx + 14, gy + 20); ctx.lineTo(gx + 14, gy + 50); ctx.stroke();
        const dir = -Math.sin((this.t - c.cur.born) / c.cur.per * TAU) * c.side < 0 ? -1 : 1;
        ctx.save(); ctx.translate(gx, gy); ctx.scale(dir * .85, .85); ctx.drawImage(g.c, -100, -78, 200, 150); ctx.restore();
      }
      stamp(ctx, this.tags[i], COLS[i] - 100, 1022); const lead = c.cm > 0 && c.cm === this.bestCm;
      digits(ctx, String(c.cm), COLS[i] + 98, 1020, 68, lead ? C.sun : C.white, 1 + c.drop * .3); stamp(ctx, text('cm', 38), COLS[i] + 190, 1030);
    });
    for (const s of this.scraps) if (s.life > 0) stamp(ctx, cake(s.w, false), s.x, s.y, 1, s.h / 48 + .1, s.r);
    this.timer(ctx, this.left, STACK_TIME);
  }
}

// ====================================================================== ten: Perfect Ten
const NAP = 15.5, POD = 812;
const tenArt = () => sprite(W, H, c => {
  c.fillStyle = grad(c, 0, 760, '#0b6c7c', '#1fa0a8', '#78cfc0'); c.fillRect(0, 0, W, 780);
  for (let i = 0; i < 40; i++) { const x = 280 + i * 337 % 1360, y = 90 + i * 191 % 560, s = 9 + i % 3 * 5; fill(c, k => { for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, r = j % 2 ? s * .35 : s; k[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } k.closePath(); }, 'rgba(255,240,190,.5)'); }
  c.fillStyle = grad(c, 770, H, '#e8b070', '#b9713a'); c.fillRect(0, 770, W, H - 770); // stage boards
  for (let i = -8; i <= 8; i++) stroke(c, k => { k.moveTo(960 + i * 130, 770); k.lineTo(960 + i * 230, H); }, 'rgba(90,45,15,.35)', 5);
  c.fillStyle = 'rgba(255,240,200,.55)'; c.fillRect(0, 770, W, 7);
  for (const [x, tx] of [[330, 960], [1590, 960]]) { const g = c.createLinearGradient(x, 0, tx, 700); g.addColorStop(0, 'rgba(255,240,190,.5)'); g.addColorStop(1, 'rgba(255,240,190,.02)'); fill(c, poly(x - 30, 0, x + 30, 0, tx + 420, 860, tx - 420, 860), g); }
  for (const s of [-1, 1]) for (let i = 4; i >= 0; i--) { // side curtains
    const x = s < 0 ? i * 52 - 30 : W - i * 52 - 60, len = 850 - i * 14; form(c, k => { k.moveTo(x, -20); k.lineTo(x + 90, -20); k.lineTo(x + 90 - s * i * 3, len); k.quadraticCurveTo(x + 45, len + 34, x - s * i * 3, len); k.closePath(); }, i % 2 ? '#e2453f' : C.coral, 26, 6);
  }
  for (let i = 0; i < 6; i++) { form(c, k => { k.moveTo(i * 320, -20); k.quadraticCurveTo(i * 320 + 160, 210, i * 320 + 320, -20); k.closePath(); }, i % 2 ? '#e2453f' : C.coral, 22, 7); stroke(c, k => { k.moveTo(i * 320 + 6, 0); k.quadraticCurveTo(i * 320 + 160, 200, i * 320 + 314, 0); }, C.sun, 11); }
  for (let x = 60; x < W; x += 120) { glow(c, x, 1050, 90, '255,230,150', .5); form(c, k => { k.moveTo(x - 32, H); k.arc(x, H - 6, 32, Math.PI, 0); k.closePath(); }, C.sun, 8, 5, 4); }
}, 1, true);
const podium = col => keep('podium' + col, () => sprite(350, 224, c => { form(c, box(22, 26, 306, 190, 18), col, 16, 7, 5); form(c, box(6, 6, 338, 44, 18), mix(col, C.white, .3), 9, 6, 5); form(c, box(48, 116, 254, 90, 18), C.ink, 0, 0); }));
const dial = hidden => keep('dial' + hidden, () => sprite(520, 560, c => {
  c.translate(260, 296);
  form(c, box(-32, -288, 64, 60, 14), C.sun, 8, 5, 6); form(c, oval(0, 0, 244), hidden ? C.coral : C.sun, 24, 10, 8);
  if (hidden) {
    form(c, oval(0, 0, 196), '#ff7d6a', 16, 8); const q = text('?', 250, C.cream); c.drawImage(q.c, -q.w / 2, -q.h / 2 - 10, q.w, q.h);
    const m = text('NO PEEKING', 42, C.white); c.save(); c.translate(0, 142); c.drawImage(m.c, -m.w / 2, -m.h / 2, m.w, m.h); c.restore(); return;
  }
  form(c, oval(0, 0, 204), C.cream, 14, 6);
  for (let i = 0; i < 50; i++) { c.save(); c.rotate(i / 50 * TAU); fill(c, box(i % 5 ? -3 : -6, -196, i % 5 ? 6 : 12, i % 5 ? 14 : 28, 3), i ? C.ink : C.coral); c.restore(); }
  for (let i = 1; i <= 10; i++) { const a = i / 10 * TAU - TAU / 4, n = text(String(i), i === 10 ? 54 : 40, i === 10 ? C.coral : C.ink, C.cream); c.drawImage(n.c, Math.cos(a) * 146 - n.w / 2, Math.sin(a) * 146 - n.h / 2, n.w, n.h); }
}));
class Ten extends Game {
  constructor(p) {
    super(p); this.bg = backdrop('ten', tenArt); this.taps = p.map(() => null); this.shown = p.map(() => 0); this.flip = 0; this.phase = 'count'; this.phaseT = 0; this.order = [];
    dial(true); dial(false);
  }
  press(i, lag) {
    if (this.phase !== 'count' || this.taps[i] !== null) return;
    this.taps[i] = Math.max(0, Math.round(this.at(lag) * 100) / 100);
    this.kick(i, 6); this.mood(i, 'wow', .9); this.play_('pop'); this.pop('LOCKED IN!', COLS[i], POD - 300, 60, C.sun); this.bits.ring(COLS[i], POD - 120, 150, this.players[i].color); this.bits.puff(COLS[i], POD, 6);
  }
  off(i) { return this.taps[i] === null ? Infinity : Math.round(Math.abs(this.taps[i] - 10) * 100); } // in hundredths
  step(dt) {
    const t = this.t; this.phaseT += dt;
    if (this.phase === 'count') {
      for (const s of [1, 2, 3]) if (t >= s && t - dt < s) this.play_('tick');
      if (t >= 3.2 && t - dt < 3.2) this.play_('whoosh');
      const last = Math.max(...this.taps.map(v => v === null ? NAP : v));
      if (t >= NAP || t > last + .8) {
        this.phase = 'show'; this.phaseT = 0; this.say(this.taps.every(v => v === null) ? 'ANYONE?' : "LET'S SEE!", C.sun, 330, 1); this.play_('drum');
        this.order = this.players.map((_, i) => i).filter(i => this.taps[i] !== null).sort((a, b) => this.off(b) - this.off(a)); this.idx = 0;
        this.taps.forEach((v, i) => { if (v === null) { this.shown[i] = 1; this.mood(i, 'sad', 9); } });
      }
    } else {
      const i = this.order[this.idx], start = 1.1, roll = this.idx === this.order.length - 1 ? 1.25 : .7;
      if (i === undefined) { if (this.phaseT > start + .25) this.finish(this.players.map((_, k) => -this.off(k))); return; }
      if (this.phaseT > start) {
        if (!this.shown[i] && this.phaseT - dt <= start) this.play_('drum');
        this.shown[i] = clamp((this.phaseT - start) / roll);
        if (this.shown[i] >= 1) this.slam(i);
      }
    }
  }
  slam(i) {
    const d = this.off(i), v = this.taps[i], x = COLS[i], best = this.idx === this.order.length - 1;
    this.pop(d === 0 ? 'PERFECT!' : (d / 100).toFixed(2) + (v > 10 ? ' LATE' : ' EARLY'), x + (i === 1 ? -50 : i === 2 ? 50 : 0), POD - 246, 58, d < 30 ? C.sun : C.white);
    this.bits.burst(2, x, POD + 150, best ? 22 : 9, 620, 22, [C.sun, C.white, this.players[i].color], .8); this.bits.ring(x, POD + 150, 190, this.players[i].color);
    this.kick(i, 7); this.mood(i, d < 50 ? 'happy' : 'sad', 2); this.shake = best ? 14 : 7; this.play_(best ? 'right' : 'reveal');
    this.idx++; this.phaseT = .75;
  }
  always(dt) { this.flip = near(this.flip, this.phase === 'count' && this.t > 3.2 ? 1 : 0, 9, dt); }
  scene(ctx, t) {
    const cx = 960, cy = 300, k = Math.cos(this.flip * Math.PI), hidden = k < 0, count = this.phase === 'count' && this.state === 'play';
    const swing = hidden ? Math.sin(t * 2.17) * .05 + Math.sin(t * 3.71) * .03 : 0; // off-beat on purpose, so it is no metronome
    ctx.strokeStyle = C.ink; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(cx - 120, -10); ctx.lineTo(cx, 40); ctx.lineTo(cx + 120, -10); ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(swing); ctx.scale(Math.max(.02, Math.abs(k)), 1); stamp(ctx, dial(hidden), 0, -16);
    if (!hidden) {
      this.taps.forEach((v, i) => { if (v !== null && this.shown[i] > 0) this.hand(ctx, v * outCubic(this.shown[i]), 178, this.players[i].color, 14, true); });
      if (this.phase === 'count') this.hand(ctx, Math.min(this.t, 4), 176, C.coral, 16);
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
      if (count) digits(ctx, this.t.toFixed(2), 0, 74, 78, C.white);
    }
    ctx.restore();
    if (this.phase === 'count' && this.t > 5.2 && this.t < 9.4 && this.state === 'play') { // a very unhelpful gull
      const x = lerp(-420, W + 420, (this.t - 5.2) / 4.2), y = 640 + Math.sin(t * 3.3) * 16, s = text('IS IT 10 YET?', 50);
      stamp(ctx, gull(Math.sin(t * 14) > 0), x, y - 470); stamp(ctx, s, x - 330, y - 466, 1, 1, Math.sin(t * 5) * .04); ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 85, y - 474); ctx.lineTo(x - 135, y - 468); ctx.stroke();
    }
    this.players.forEach((p, i) => {
      const x = COLS[i], v = this.taps[i], s = this.shown[i]; stamp(ctx, podium(p.color), x, POD + 104);
      const wait = count && v === null; this.hero(ctx, i, x, POD + 6, 262, 0, wait ? Math.sin(t * 2.3 + i * 2) * .03 : 0);
      stamp(ctx, this.tags[i], x, POD + 76, 1);
      if (v === null) { if (s) stamp(ctx, text('ZZZ', 64, '#a9c6cb'), x, POD + 158); else digits(ctx, '..'.slice(0, 1 + (t * 1.3 | 0) % 2), x, POD + 150, 70); }
      else if (!s) stamp(ctx, text('LOCKED', 54, C.sun), x, POD + 158, 1 + Math.max(0, this.acts[i].q) * .4);
      else digits(ctx, (v * outCubic(s)).toFixed(2), x, POD + 158, 78, s >= 1 ? this.off(i) < 30 ? C.sun : C.white : '#a9c6cb');
    });
  }
  hand(ctx, secs, len, color, w, pin) {
    ctx.save(); ctx.rotate(secs / 10 * TAU); ctx.lineCap = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = w + 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
    if (pin) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(0, -len - 26, 27, 0, TAU); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -len - 26, 21, 0, TAU); ctx.fill(); } ctx.restore();
  }
}

// ====================================================================== quick: Green Means Go
const ROUNDS = 5, WINDOW = 1.5, FEET = 900;
const quickArt = () => sprite(W, H, c => {
  c.fillStyle = grad(c, 0, 420, '#63c7d3', '#ffe6b4', '#ffc58c'); c.fillRect(0, 0, W, 660); glow(c, 960, 330, 620, '255,244,200', .9); cloud(c, 720, 90, .8); cloud(c, 1240, 130, .7);
  const shop = (x, w, h, wall, aw, roof) => {
    const y = 650 - h; if (roof) form(c, poly(x - 14, y + 6, x + w / 2, y - 90, x + w + 14, y + 6), roof, 14, 6, 4);
    form(c, box(x, y, w, h + 10, 8), wall, 20, 7, 4);
    for (let i = 0; i < 2; i++) { const wx = x + w * (.12 + i * .44); form(c, box(wx, y + 34, w * .3, 92, 12), '#8fdbe0', 8, 5, 4); c.fillStyle = C.cream; c.fillRect(wx + w * .15 - 4, y + 36, 8, 88); form(c, box(wx - 8, y + 124, w * .3 + 16, 18, 6), C.grass, 5, 4); }
    form(c, box(x + w * .08, 480, w * .5, 130, 10), '#ffe9a8', 9, 6, 4); form(c, box(x + w * .66, 480, w * .24, 172, 10), C.deep, 9, 5, 4); fill(c, oval(x + w * .71, 570, 7), C.sun);
    stripes(c, x - 12, 430, w + 24, 46, 8, aw, C.cream, 20);
  };
  shop(-40, 330, 420, '#ffb59b', C.coral, C.deep); shop(290, 280, 500, C.sand, C.sea); shop(570, 250, 380, '#a9dccb', C.sun, C.coral);
  shop(1100, 250, 380, '#ffd59a', C.sea, C.deep); shop(1350, 280, 500, '#f7a59a', C.sun); shop(1630, 330, 420, '#bfe3d0', C.coral, C.coral);
  c.fillStyle = grad(c, 500, 650, '#4cc0c4', C.sea); c.fillRect(822, 500, 276, 150);
  form(c, box(-20, 640, W + 40, 52, 4), '#f1dcb4', 12, 6); for (let x = 30; x < W; x += 130) { c.fillStyle = 'rgba(23,50,58,.13)'; c.fillRect(x, 646, 5, 34); }
  c.fillStyle = grad(c, 690, H, '#5b7f86', '#3f636b'); c.fillRect(0, 690, W, H - 690); c.fillStyle = 'rgba(23,50,58,.3)'; c.fillRect(0, 690, W, 14);
  for (let i = -6; i < 6; i++) fill(c, poly(960 + (i + .1) * 170, 716, 960 + (i + .62) * 170, 716, 960 + (i + .62) * 205, 806, 960 + (i + .1) * 205, 806), 'rgba(255,246,224,.85)');
}, 1, true);
const lamp = on => keep('lamp' + on, () => sprite(300, 640, c => {
  form(c, box(130, 560, 40, 80, 6), '#23505a', 12, 4, 5); form(c, box(40, 16, 220, 566, 60), '#23505a', 22, 8, 7);
  [[C.coral, 'red'], [C.sun, 'amber'], ['#37e07a', 'green']].forEach(([col, n], i) => { const y = 122 + i * 176, lit = on === n; if (lit) glow(c, 150, y, 150, hex(col).join(), .75); form(c, oval(150, y, 74), lit ? col : mix(col, C.ink, .74), 14, lit ? 10 : 4, 6); if (lit) fill(c, oval(122, y - 30, 20, 13), 'rgba(255,255,255,.85)'); stroke(c, k => { k.moveTo(72, y - 34); k.quadraticCurveTo(150, y - 122, 228, y - 34); }, C.ink, 14); });
}));
const FAKES = {
  lime: { say: 'JUST A LIME', art: c => { form(c, oval(130, 130, 108), '#5cc84a', 16, 8, 6); fill(c, oval(130, 130, 86), '#eaf8c0'); for (let i = 0; i < 8; i++) { c.save(); c.translate(130, 130); c.rotate(i / 8 * TAU); fill(c, k => { k.moveTo(0, -12); k.lineTo(26, -70); k.quadraticCurveTo(0, -86, -26, -70); k.closePath(); }, '#a5e05c'); c.restore(); } } },
  broccoli: { say: 'BROCCOLI!', art: c => { form(c, box(96, 130, 68, 110, 22), '#a8d86a', 12, 6, 6); [[70, 112, 50], [188, 112, 50], [130, 74, 62], [130, 124, 50]].forEach(p => form(c, oval(p[0], p[1], p[2]), '#3fa650', 12, 6, 6)); for (const x of [108, 152]) { fill(c, oval(x, 118, 13), C.white); fill(c, oval(x, 120, 7), C.ink); } stroke(c, k => { k.moveTo(112, 146); k.quadraticCurveTo(130, 162, 148, 146); }, C.ink, 7); } },
  sock: { say: 'A GREEN SOCK', art: c => { form(c, k => { k.moveTo(70, 20); k.lineTo(160, 20); k.lineTo(162, 140); k.quadraticCurveTo(240, 170, 236, 212); k.quadraticCurveTo(230, 244, 170, 240); k.lineTo(100, 236); k.quadraticCurveTo(66, 226, 68, 180); k.closePath(); }, '#39c46b', 16, 8, 6); form(c, box(58, 12, 114, 46, 14), C.cream, 8, 5, 6); form(c, oval(210, 212, 25), C.sun, 6, 4); } },
};
class Quick extends Game {
  constructor(p) {
    super(p); this.bg = backdrop('quick', quickArt); this.points = p.map(() => 0); this.best = p.map(() => Infinity); this.round = 0; this.phase = 'idle'; this.phaseT = 0; this.light = 'red'; this.fake = null; this.flash = 0;
    this.tap = p.map(() => null); // null, 'early', or reaction in seconds
    const kinds = Object.keys(FAKES).sort(() => Math.random() - .5); this.plan = [null, kinds[0], null, 'amber', kinds[1]]; // which round has which trick
    if (Math.random() < .5) [this.plan[1], this.plan[2]] = [this.plan[2], this.plan[1]];
    for (const n of ['red', 'amber', 'green']) lamp(n);
  }
  prop(k) { return keep('fake' + k, () => sprite(260, 260, FAKES[k].art)); }
  begin() { this.next(); }
  next() {
    this.phase = 'wait'; this.phaseT = 0; this.light = 'red'; this.tap.fill(null); this.fake = null; this.started = this.t;
    const trick = this.plan[this.round]; this.goAt = this.t + rnd(1.7, 3.9); this.fakeAt = trick ? this.t + rnd(1.2, 1.9) : Infinity; if (trick) this.goAt = this.fakeAt + rnd(1.3, 2.4);
    this.say('ROUND ' + (this.round + 1), C.white, 420, .9);
  }
  press(i, lag) {
    if (this.tap[i] !== null || this.phase === 'result') return;
    const t = this.at(lag); if (t < this.started) return;
    if (this.phase === 'wait' || t < this.goAt) { // jumped the light
      this.tap[i] = 'early'; this.points[i]--; this.mood(i, 'sad', 1.6); this.kick(i, 9); this.play_('buzz'); this.pop('TOO SOON!', COLS[i], FEET - 300, 58, C.coral);
      this.bits.burst(0, COLS[i], FEET - 220, 18, 480, 15, ['#a8e6f0', C.white, '#6fcfe0'], .7); return;
    }
    this.tap[i] = Math.round((t - this.goAt) * 1000) / 1000; this.best[i] = Math.min(this.best[i], this.tap[i]); this.kick(i, -8); this.mood(i, 'wow', .6); this.play_('pop'); this.bits.puff(COLS[i], FEET, 7); this.bits.ring(COLS[i], FEET - 110, 160, this.players[i].color);
  }
  step(dt) {
    const t = this.t; this.phaseT += dt;
    if (this.phase === 'wait') {
      if (t >= this.fakeAt && !this.fake) { const kind = this.plan[this.round]; this.fake = { kind, at: t }; if (kind === 'amber') { this.light = 'amber'; this.pop('ALMOST...', 960, 700, 64, C.sun); } else this.pop(FAKES[kind].say, 960, 700, 64); this.play_(kind === 'amber' ? 'tick' : 'pop'); }
      if (this.fake && this.light === 'amber' && t > this.fake.at + .8) this.light = 'red';
      if (t >= this.goAt) { this.goAt = t; this.phase = 'go'; this.phaseT = 0; this.light = 'green'; this.fake = null; this.flash = 1; this.play_('right'); this.say('GO!', '#6cf09a', 360, .8); }
      else if (this.tap.every(v => v === 'early')) this.result();
    } else if (this.phase === 'go') { if (this.phaseT > WINDOW || this.tap.every(v => v !== null)) this.result(); }
    else if (this.phaseT > 1.7) { if (++this.round < ROUNDS) this.next(); else { this.round = ROUNDS - 1; this.end(); } }
  }
  result() {
    this.phase = 'result'; this.phaseT = 0; this.call = null; this.gain = this.tap.map(v => v === 'early' ? -1 : 0);
    const good = groupBy(this.tap.map(v => typeof v === 'number' ? -v : -Infinity)); let place = 0;
    for (const g of good) { for (const i of g) if (typeof this.tap[i] === 'number') { this.gain[i] = Math.max(0, 3 - place); this.points[i] += this.gain[i]; if (!place) { this.mood(i, 'happy', 1.6); this.kick(i, -5); this.bits.burst(2, COLS[i], FEET - 180, 14, 640, 24, [C.sun, C.white], .8); } } place += g.length; }
    this.play_(good[0].some(i => typeof this.tap[i] === 'number') ? 'coin' : 'lose');
  }
  end() {
    this.finish(this.points.map((p, i) => p * 100 - (this.best[i] === Infinity ? 50 : this.best[i] * 10)));
    const w = this.rank[0]; if (this.tapped && w.length === 1 && this.points.filter(p => p === this.points[w[0]]).length > 1) this.banner = this.makeBanner(`${this.players[w[0]].name} WINS WITH THE QUICKEST TAP!`.toUpperCase(), this.players[w[0]].color);
  } // same points: quickest single tap wins
  always(dt) { this.flash = Math.max(0, this.flash - dt * 2.2); }
  scene(ctx, t) {
    const go = this.light === 'green', s = 1 + this.flash * .13;
    if (go) stamp(ctx, rays(), 960, 470, 2 + this.flash, undefined, t * .8);
    stamp(ctx, lamp(this.light), 960, 352 - this.flash * 12, s, 1 + this.flash * .05, this.phase === 'wait' && this.state === 'play' ? Math.sin(t * 2.2) * .012 : 0);
    if (this.fake && this.fake.kind !== 'amber') { const a = this.t - this.fake.at, k = outBack(a * 5) * (a > .95 ? clamp(1 - (a - .95) * 6) : 1); if (k > 0) stamp(ctx, this.prop(this.fake.kind), 1215, 400 - Math.abs(Math.sin(a * 9)) * 26, k * 1.1, undefined, Math.sin(a * 12) * .16); }
    const sign = text(`ROUND ${this.round + 1} OF ${ROUNDS}`, 50); ctx.fillStyle = C.ink; ctx.beginPath(); rr(ctx, 40, 34, sign.w + 40, 84, 26); ctx.fill(); ctx.fillStyle = C.deep; ctx.beginPath(); rr(ctx, 46, 40, sign.w + 28, 72, 21); ctx.fill(); stamp(ctx, sign, 60 + sign.w / 2, 77);
    this.players.forEach((p, i) => {
      const x = COLS[i], v = this.tap[i], num = typeof v === 'number', show = this.phase === 'result' && this.state === 'play';
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(x, FEET + 8, 178, 42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = v === 'early' ? '#8ba3a8' : p.color; ctx.beginPath(); ctx.ellipse(x, FEET, 172, 38, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, FEET, 148, 30, 0, 0, TAU); ctx.stroke();
      const hop = num && this.phase === 'go' ? Math.sin(clamp((this.t - this.goAt - v) / .4) * Math.PI) * 90 : 0, ready = this.phase === 'wait' && v === null;
      this.hero(ctx, i, x, FEET + 4, 285, hop, ready ? Math.sin(t * 5 + i) * .025 : 0);
      stamp(ctx, this.tags[i], x - 50, 990, 1.1); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x + 140, 990, 48, 0, TAU); ctx.fill(); ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(x + 140, 990, 41, 0, TAU); ctx.fill(); stamp(ctx, text(String(this.points[i]), 62), x + 140, 990, 1 + (show && this.gain[i] ? .35 * clamp(1 - this.phaseT * 2) : 0));
      if (show) {
        const k = outBack(this.phaseT * 5 - i * .3); if (k > 0) { ctx.fillStyle = C.ink; ctx.beginPath(); rr(ctx, x - 140 * k, FEET - 372 * k - 330 * (1 - k), 280 * k, 84 * k, 30); ctx.fill(); stamp(ctx, text(num ? v.toFixed(3) : v === 'early' ? 'TOO SOON' : 'ASLEEP?', 56, num ? this.gain[i] === 3 ? C.sun : C.white : '#c5d6d8'), x, FEET - 330, k); }
        const k2 = outBack(this.phaseT * 5 - 1.5); if (k2 > 0 && this.gain[i]) stamp(ctx, text((this.gain[i] > 0 ? '+' : '') + this.gain[i], 80, this.gain[i] > 0 ? '#8ff0a8' : C.coral), x + 130, FEET - 230, k2);
      }
    });
  }
}

// ====================================================================== sofa: Moving Day
// Idea from the sofa-carrying games in Junk Jam and Play With TV: two partners, one sofa, one shared rhythm.
const STEPS = 90, SOFA_Y = [650, 985], SOFA_S = [.92, 1.12], SOFA_CAP = 40;
const sofaArt = () => ({
  street: sprite(W, H, c => {
    c.fillStyle = grad(c, 0, 420, '#5cc3cf', '#bfe3c8', '#ffd796'); c.fillRect(0, 0, W, 430);
    glow(c, 300, 120, 380, '255,240,180', .9); cloud(c, 620, 100, 1); cloud(c, 1240, 70, 1.2); cloud(c, 1700, 130, .8);
    const col = ['#ffb3a0', C.cream, '#9fd8dc', '#ffd98a', '#f4a6b4', '#bfe0a4', '#ffd0a0'], roof = [C.coral, C.sea, '#e8783a', C.deep, '#d9566b', '#e8783a', C.sea];
    for (let i = 0; i < 7; i++) {
      const x = -30 + i * 285, w = 270, y = 170 + (i * 53 % 70), h = 470 - y;
      form(c, box(x, y, w, h, 6), col[i], 16, 6, 5); form(c, poly(x - 16, y + 6, x + w / 2, y - 86, x + w + 16, y + 6), roof[i], 14, 6, 5);
      for (const k of [0, 1]) { const wx = x + 34 + k * 122; form(c, box(wx, y + 40, 78, 74, 10), '#ffe9a3', 8, 4, 5); stroke(c, k2 => { k2.moveTo(wx + 39, y + 42); k2.lineTo(wx + 39, y + 112); }, C.ink, 5); form(c, box(wx - 6, y + 112, 90, 18, 6), roof[(i + 2) % 7], 4, 2, 4); }
      form(c, box(x + 100, y + h - 122, 70, 124, 12), roof[(i + 3) % 7], 9, 4, 5); fill(c, oval(x + 156, y + h - 58, 6), C.sun);
    }
    c.fillStyle = grad(c, 460, 700, '#e9d3a8', '#dcc08e'); c.fillRect(0, 462, W, 240); form(c, box(-20, 690, W + 40, 34, 4), '#c7a877', 8, 4);
    c.fillStyle = grad(c, 720, H, '#6d8a92', '#5b7780'); c.fillRect(0, 722, W, H); for (let i = 0; i < 9; i++) fill(c, box(40 + i * 225, 868 - 60, 130, 13, 6), '#ffffff55');
    for (const s of [0, 1]) { // a van for each couple at the far end
      const y = SOFA_Y[s] + 8, k = SOFA_S[s], vx = 1650; c.save(); c.translate(vx, y); c.scale(k, k);
      c.fillStyle = 'rgba(23,50,58,.25)'; c.beginPath(); c.ellipse(120, 4, 210, 24, 0, 0, TAU); c.fill();
      form(c, box(-20, -300, 330, 270, 22), s ? '#2f7df6' : C.coral, 18, 8, 7); fill(c, box(-2, -276, 92, 226, 12), C.ink); form(c, box(-70, -44, 90, 16, 6), C.wood, 5, 3, 5);
      for (const wx of [60, 240]) { fill(c, oval(wx, -20, 42), C.ink); fill(c, oval(wx, -20, 20), C.cream); }
      fill(c, k2 => { k2.moveTo(200, -120); k2.bezierCurveTo(110, -180, 160, -250, 200, -205); k2.bezierCurveTo(240, -250, 290, -180, 200, -120); }, C.white); c.restore();
    }
  }, 1, true),
  sofa: [C.coral, '#2f7df6'].map(col => sprite(330, 190, g => {
    form(g, box(38, 12, 254, 108, 34), col, 14, 6, 7); form(g, box(56, 84, 218, 54, 18), mix(col, C.white, .22), 9, 5, 6);
    for (const x of [10, 260]) form(g, box(x, 62, 60, 96, 26), mix(col, C.ink, .12), 10, 5, 7);
    for (const x of [44, 270]) fill(g, box(x, 156, 16, 26, 5), C.ink); fill(g, oval(165, 60, 9), C.cream); fill(g, oval(105, 60, 9), C.cream); fill(g, oval(225, 60, 9), C.cream);
  }))
});
class Sofa extends Game {
  constructor(p) {
    super(p); const a = this.art = backdrop('sofa', sofaArt); this.bg = a.street;
    this.cp = [0, 1].map(c => ({ pos: 0, show: 0, next: c * 2, trip: 0, tilt: 0, early: 0, run: 0, last: -9 }));
  }
  begin() { this.say('LEFT, RIGHT!', C.sun, 300); }
  press(p, lag) {
    const c = this.cp[p >> 1], t = this.at(lag); if (c.trip > 0) return;
    if (p !== c.next) { if (!c.early) { c.early = .13; c.earlyAt = t; } return; } // may only have arrived out of order
    const both = c.early > 0, gap = both ? c.earlyAt - t : 9; c.early = 0;
    if (t - c.last < .08 || Math.abs(gap) < .08) { c.early = 1e-6; return; } // together: step() drops it
    c.last = t; this.go(p, c); if (both && gap > 0) { c.last = c.earlyAt; this.go(p ^ 1, c); }
  }
  go(p, c) {
    c.pos++; c.run++; c.next = p ^ 1; c.tilt = (p & 1 ? 1 : -1) * .1; this.kick(p, 4); this.play_('hop');
    if (c.run % 12 === 0) { this.pop('IN STEP!', this.x(c) + 40, this.y(p >> 1) - 330, 60, C.sun); this.mood(p, 'happy'); this.mood(p ^ 1, 'happy'); }
    if (c.pos >= STEPS) this.over();
  }
  over() {
    this.finish([0, 0, 1, 1].map(k => this.cp[k].pos)); this.acts.forEach(a => { if (a.place) a.place = 1; }); if (!this.tapped || this.rank.length === 1) return;
    const [a, b] = this.rank[0].map(i => this.players[i]); this.banner = this.makeBanner(`${a.name} & ${b.name} WIN!`.toUpperCase(), a.color); this.play_('fanfare');
  }
  x(c) { return 330 + c.show / STEPS * 1130; }
  y(k) { return SOFA_Y[k]; }
  step(dt) {
    this.cp.forEach((c, k) => {
      if (c.trip > 0) c.trip -= dt;
      if (c.early > 0 && (c.early -= dt) <= 0) { // both ends pulled at once
        c.early = 0; c.trip = .8; c.run = 0; c.pos = Math.max(0, c.pos - 1); this.play_('trip'); this.shake = 9; this.pop('OOF!', this.x(c), this.y(k) - 330, 74, C.coral);
        for (const i of [k * 2, k * 2 + 1]) { this.mood(i, 'wow', .8); this.kick(i, 7); } this.bits.puff(this.x(c), this.y(k) - 20, 12);
      }
    });
    if (this.t >= SOFA_CAP) this.over();
  }
  always(dt) { for (const c of this.cp) { const v = c.show; c.show = near(c.show, c.pos, 11, dt); c.v = (c.show - v) / dt; c.tilt = near(c.tilt, 0, 6, dt); } }
  scene(ctx, t) {
    this.cp.forEach((c, k) => {
      const s = SOFA_S[k], x = this.x(c), y = this.y(k), wob = c.trip > 0 ? Math.sin(t * 34) * .13 : 0, h = 262 * s, walk = Math.min(1, Math.abs(c.v || 0) / 4);
      [k * 2, k * 2 + 1].forEach((p, e) => this.hero(ctx, p, x + (e ? 190 : -190) * s, y, h, Math.abs(Math.sin(t * 13 + e * 1.57)) * 16 * walk, wob * .7));
      stamp(ctx, this.art.sofa[k], x, y - 92 * s - Math.abs(Math.sin(t * 13)) * 8 * walk, s, s, c.tilt + wob);
      if (this.state === 'end') return;
      [k * 2, k * 2 + 1].forEach((p, e) => {
        const px = x + (e ? 190 : -190) * s; stamp(ctx, this.tags[p], px, y + 38, .92);
        if (this.state === 'play' && c.next === p && c.trip <= 0) { const b = Math.sin(t * 12) * 9, ax = x + (e ? 106 : -106) * s, ay = y - h * .78 + b; ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(ax, ay, 40, 0, TAU); ctx.fill(); ctx.fillStyle = this.players[p].color; ctx.beginPath(); ctx.arc(ax, ay, 33, 0, TAU); ctx.fill(); ctx.fillStyle = C.white; ctx.beginPath(); ctx.moveTo(ax - 17, ay - 8); ctx.lineTo(ax + 17, ay - 8); ctx.lineTo(ax, ay + 18); ctx.fill(); }
      });
    });
    this.timer(ctx, SOFA_CAP - this.t, SOFA_CAP);
  }
}

// ---------- public ----------
const entry = (name, label, how, Kind) => ({ name, label, how, create: players => new Kind(players) });
window.Arcade = {
  rope: entry('Boardwalk Hop', 'JUMP', 'Tap to hop over everything on the boardwalk. Two hearts each, last one running wins.', Rope),
  mash: entry('Balloon Burst', 'PUMP', 'Tap as fast as you can. First to pop their balloon wins.', Mash),
  stack: entry('Pancake Pile', 'DROP', 'Tap to drop each pancake on your pile. The tallest stack wins, and neat drops are extra fluffy.', Stack),
  ten: entry('Perfect Ten', 'STOP', 'The clock hides after 3 seconds. Tap when you think it hits exactly 10.', Ten),
  sofa: entry('Moving Day', 'STEP', 'Carry a sofa to the van with your partner. Take turns tapping: left, right, left, right. Tap together and you drop it.', Sofa),
  quick: entry('Green Means Go', 'GO', 'Tap the moment the light turns green. Too soon costs you a point. If points tie, the quickest single tap wins.', Quick),
};
})();
