// The TV's brain: players, prompts, waiting, scores and screens. Games are written as plain async functions on top of this.
const $ = (s, r = document) => r.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length; i--;) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ALL = [0, 1, 2, 3], couple = p => p >> 1, partner = p => p ^ 1, rivals = p => couple(p) ? [0, 1] : [2, 3];
class Stop extends Error { constructor(kind) { super('stop ' + kind); this.kind = kind; } }

const G = { pl: ALL.map(i => ({ n: 'Player ' + (i + 1), c: ['capy', 'duck', 'cat', 'axo'][i], $: 10, w: 0, pos: 0, items: [], wins: 0, steps: 0, oops: 0 })), round: 0, rounds: 5, turn: 0, crown: 2, playing: false, used: [], decks: {} };
const nm = p => G.pl[p].n;
const cn = c => `${nm(c * 2)} & ${nm(c * 2 + 1)}`;
const tag = p => `<b class="nm" style="--c:${COL[p]}">${esc(nm(p))}</b>`;

// ---------- waiting: every wait can be paused, and thrown away when a game is skipped ----------
const pending = new Set(); let clock = 0, paused = false, inMini = false; const alarms = new Set();
setInterval((() => { let last = performance.now(); return () => { const n = performance.now(), d = Math.min(300, n - last); last = n; if (paused) return; clock += d; for (const a of alarms) if (clock >= a.at) { alarms.delete(a); a.f(); } }; })(), 30);
function hold(fn) { const p = new Promise((res, rej) => { pending.add(rej); fn(v => { pending.delete(rej); res(v); }, rej); }); p.catch(() => {}); return p; }
const later = (ms, f) => { const a = { at: clock + ms, f }; alarms.add(a); return () => alarms.delete(a); };
const wait = ms => hold(res => later(ms, res));
const until = promise => hold(res => promise.then(res));
function abort(kind) { const all = [...pending]; pending.clear(); alarms.clear(); clearViews(); if (dock) dock.holder = null; Stage.stop(); if (paused) pause(false); all.forEach(r => r(new Stop(kind))); }

// ---------- prompts ----------
let pid = Date.now() % 1e9; const views = [null, null, null, null], on = {}; let pads = [], dock = null, caption = '';
const claimed = p => pads.some(d => d.seats.includes(p));
const shared = () => ALL.some(p => !claimed(p)) ? ALL.filter(p => !claimed(p)).length > 1 || pads.some(d => d.seats.length > 1) : pads.some(d => d.seats.length > 1);
function pack() {
  const list = [], at = views.map(v => { if (!v) return null; let i = list.indexOf(v); if (i < 0) i = list.push(v) - 1; return i; });
  return { list, at, pl: G.pl.map(p => ({ n: p.n, c: p.c, $: p.$, w: p.w })), cap: caption.slice(0, 140), on: G.playing ? 1 : 0, pz: paused ? (inMini ? 2 : 1) : 0, pb: paused ? pausedBy : undefined };
}
let syncing = false;
function sync() { if (syncing) return; syncing = true; queueMicrotask(() => { syncing = false; const st = pack(); Net.publish(st); if (dock) { dock.set(st, ALL.filter(p => !claimed(p))); fitDock(); } }); }
function show(ps, v, f) { ps = [].concat(ps); const o = { i: pid++, ...v }; ps.forEach(p => { views[p] = o; }); on[o.i] = f; sync(); return o; }
function clearViews(ps = ALL) { ps.forEach(p => { const v = views[p]; views[p] = null; if (v && !views.includes(v)) delete on[v.i]; }); sync(); }
const held = []; // taps that crossed with a pause wait here until it is over
function input(m) {
  if (m.a === 'sys') return system(m.v, m.p);
  const v = views[m.p]; if (!v || v.i !== m.i) return; if (paused) { if (m.a !== 'd') held.push(m); return; } const f = on[v.i]; if (f) f(m.p, m.a, m.v, m.lag || 0);
}
// one prompt for one or several people; the first answer counts
const ask = (ps, v) => hold(res => { ps = [].concat(ps); show(ps, v, (p, a, x) => { if (a !== 'ok') return; Snd.play('tap'); clearViews(ps); res({ p, v: x }); }); });
// a prompt each; resolves when everybody has answered (or the time is up)
const askEach = (ps, make, { each, ms } = {}) => hold(res => {
  const out = [null, null, null, null]; let left = ps.length, stop = null;
  const end = () => { stop && stop(); clearViews(ps); document.querySelectorAll('.pp.locked').forEach(e => e.classList.remove('locked')); res(out); };
  ps.forEach(p => show(p, make(p), (_, a, x) => { if (a !== 'ok' || out[p] != null) return; out[p] = x; clearViews([p]); Snd.play('pop'); each && each(p, x); if (!--left) end(); }));
  if (ms) stop = later(ms, end);
});
const cont = (b = 'Next', t = '', ms = 0) => hold(res => { const done = () => { off && off(); clearViews(); res(); }; const off = ms && later(ms, done); show(ALL, { k: 'btn', t, b }, (p, a) => { if (a === 'ok') { Snd.play('tap'); done(); } }); });
// The punch line: up on the TV for the room, and on the button that moves things along.
const say = t => { if (!t) return; const l = [...document.querySelectorAll('#scene .lead')].pop(); if (l) { l.textContent = t; l.classList.remove('pop'); void l.offsetWidth; l.classList.add('pop'); } else $('#scene').insertAdjacentHTML('beforeend', `<p class="lead pop">${esc(t)}</p>`); };
const verdict = (t, b = 'Next', ms = 0) => { say(t); return cont(b, t, ms); };
// fastest finger; forgives each phone its own delay (the button also appeared later there) by waiting a blink before deciding
const race = (ps, label, ms) => hold(res => {
  const one = new Set(ps.map(p => { const d = pads.find(d => d.seats.includes(p)); return d ? d.peer : 'tv'; })).size < 2;
  let hits = [], stop = null; const done = p => { stop && stop(); clearViews(ps); res(p); };
  ps.forEach(p => show(p, { k: 'pad', b: label }, (_, a, x, lag) => { if (a !== 'd' || hits.some(h => h.p === p)) return; hits.push({ p, t: performance.now() - lag * 2000 }); if (hits.length === 1) later(one ? 60 : 400, () => { hits.sort((a, b) => a.t - b.t); done(hits[0].p); }); }));
  if (ms) stop = later(ms, () => { if (!hits.length) done(null); });
});

// ---------- screens ----------
const cap = s => { caption = s; const el = $('#cap'), who = s ? G.pl.findIndex(x => s.startsWith(x.n) && !/[\p{L}\p{N}]/u.test(s[x.n.length] || ' ')) : -1; el.textContent = s; el.style.borderColor = who < 0 ? '' : COL[who]; el.classList.toggle('on', !!s); if (s) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } sync(); };
function scene(html, cls = '') { const el = $('#scene'); el.className = 'on ' + cls; el.innerHTML = html; Stage.cover(!/\bclear\b/.test(cls)); if (html) cap(''); fitDock(); }
function noScene() { const el = $('#scene'); el.className = ''; el.innerHTML = ''; Stage.cover(false); }
async function wipe(c, f) { const w = $('#wipe'); Snd.play('whoosh'); w.style.background = c; w.className = 'in'; await until(new Promise(r => setTimeout(r, 330))); f && f(); await until(new Promise(r => setTimeout(r, 60))); w.className = 'out'; setTimeout(() => { if (w.className === 'out') w.className = ''; }, 420); }
const shownCoins = [null, null, null, null];
function hud() {
  const h = $('#hud'); if (!h.children.length) h.innerHTML = ALL.map(p => `<div class="plate" data-p="${p}" style="--c:${COL[p]}"><span class="pf"></span><div><b></b><span class="nums">${Art.icon('coin')}<i class="co"></i>${Art.icon('crown')}<i class="cr"></i><em></em></span></div></div>`).join('');
  const ord = rankAll();
  G.pl.forEach((pl, p) => {
    const e = h.children[p], f = $('.pf', e); if (f.dataset.c !== pl.c) { f.dataset.c = pl.c; f.innerHTML = Art.char(pl.c, 'idle', COL[p]); }
    $('b', e).textContent = pl.n; $('.cr', e).textContent = pl.w; $('em', e).textContent = pl.items.length ? '+' + pl.items.length + ' item' + (pl.items.length > 1 ? 's' : '') : '';
    e.classList.toggle('now', G.playing && G.turn === p); e.dataset.rank = ord.every(r => r === 1) ? 0 : ord[p];
    const c = $('.co', e), from = shownCoins[p] == null ? pl.$ : shownCoins[p]; shownCoins[p] = pl.$;
    if (from === pl.$) c.textContent = pl.$; else { const s = Math.sign(pl.$ - from), n = Math.abs(pl.$ - from), lap = Math.max(30, Math.min(80, 700 / n)); let k = from; clearInterval(c.t); c.t = setInterval(() => { k += s; c.textContent = k; if (k === pl.$) clearInterval(c.t); }, lap); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  });
  sync();
}
const rankAll = () => { const v = G.pl.map(p => p.w * 1000 + p.$); return v.map(x => 1 + v.filter(y => y > x).length); };
function coins(p, n, quiet) { const pl = G.pl[p], got = Math.max(-pl.$, n) || 0; pl.$ += got; if (!quiet && got) { Stage.float(p, (got > 0 ? '+' : '') + got, n > 0 ? '#ffc233' : '#ff8a80'); Snd.play(n > 0 ? 'coin' : 'lose'); if (n > 0) Stage.burst(p, ['#ffc233', '#ffe08a']); } hud(); return got; }
function fitDock() { requestAnimationFrame(() => { const d = $('#dock'), h = d.classList.contains('on') ? d.offsetHeight : 0, t = document.body.classList.contains('hudon') ? $('#hud').offsetHeight : 0; document.body.style.setProperty('--dock', h + 'px'); document.body.style.setProperty('--hud', t + 'px'); Stage.inset(t, h); fitScene(); }); }
// Shrinks a screen just enough when the controls below leave it too little room.
function fitScene() {
  const c = $('#scene'); if (!c.classList.contains('on') || !c.children.length) return; c.style.setProperty('--fit', 1);
  const st = getComputedStyle(c), room = c.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom), k = [...c.children].filter(e => e.offsetHeight), need = Math.max(...k.map(e => e.offsetTop + e.offsetHeight)) - Math.min(...k.map(e => e.offsetTop));
  if (need > room + 2) c.style.setProperty('--fit', Math.max(.45, room / need * .985).toFixed(3));
}
addEventListener('resize', fitDock); let refit = 0;
new MutationObserver(() => { if (!refit) refit = requestAnimationFrame(() => { refit = 0; fitScene(); }); }).observe($('#scene'), { childList: true, subtree: true });

// countdown shown in any element with class "clock"
function timer(sec, over) {
  let left = sec, stop; const tick = () => { document.querySelectorAll('.clock').forEach(e => { if (e.firstChild) e.firstChild.data = left; else e.textContent = left; e.classList.toggle('low', left <= 5); }); if (left <= 0) return over(); if (left <= 5) Snd.play('tick'); left--; stop = later(1000, tick); };
  tick(); return () => stop && stop();
}
// draws from a deck without repeats; personal entries come up first
function deal(key, n) {
  const mine = Custom.list(key), id = x => typeof x === 'string' ? x : x.q || x.d || JSON.stringify(x), base = CONTENT[key] || [], out = [], d = G.decks[key] = G.decks[key] || { m: [], b: [] };
  while (out.length < n) {
    const freshM = mine.map((_, i) => i).filter(i => !d.m.includes(id(mine[i]))); let freshB = base.map((_, i) => i).filter(i => !d.b.includes(i));
    if (freshM.length && (Math.random() < .65 || !base.length)) { const i = freshM[rnd(freshM.length)]; d.m.push(id(mine[i])); out.push(mine[i]); continue; }
    if (!freshB.length) { // used up: the older half goes back in, so nothing from the last few minutes returns
      if (!base.length && !mine.length) break; const half = (a, n) => n > 1 ? a.slice(-Math.floor(n / 2)) : []; if (!freshM.length) d.m = half(d.m, mine.length); d.b = half(d.b, base.length); freshB = base.map((_, i) => i).filter(i => !d.b.includes(i)); if (!freshB.length) continue; }
    const i = freshB[rnd(freshB.length)]; d.b.push(i); out.push(base[i]);
  }
  return out;
}

// ---------- pause, sound, skip ----------
let pausedBy = '';
function pause(v, by) { paused = v; pausedBy = v && by != null ? nm(by) : ''; Stage.pause(v); $('#pause').classList.toggle('on', v); $('#pause h1').textContent = pausedBy ? `Paused by ${pausedBy}` : 'Paused'; $('#pause [data-sys=skip]').hidden = !inMini; sync(); if (!v) held.splice(0).forEach(input); }
function system(v, p) {
  if (v === 'hold') return paused || pause(true, p);
  if (v === 'pause') return pause(!paused); if (v === 'resume') return pause(false);
  if (v === 'mute') { Snd.setMuted(!Snd.muted); $('#mute').innerHTML = Art.icon(Snd.muted ? 'mute' : 'sound'); return; }
  if (v === 'skip' && inMini) return abort('mini'); if (v === 'quit') return abort('quit');
}
