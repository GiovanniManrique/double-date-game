// The controller. The same component fills a phone and, for anyone without a phone, the strip along the bottom of the TV.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COL = ['#ff5a52', '#ffb31a', '#2f7df6', '#12b886'];
const INKS = ['#17323a', '#ff5a52', '#ffb31a', '#2f7df6', '#12b886', '#8a5a3b'];
const face = (c, p, mood) => `<span class="face" style="--c:${COL[p]}">${Art.char(c, mood || 'idle', COL[p])}</span>`;

// Phone buttons with something to look at: a face next to a name, a price next to an item, a title above its small print.
const ITEMART = { 'Double dice': 'dice', 'Pick your steps': 'steps', 'Trade places': 'swap', 'Sticky fingers': 'steal' };
function dress(list, pl) {
  const who = list.map(l => pl.findIndex(x => l === x.n || l.startsWith(x.n + ' (') || l.startsWith(x.n + ', who '))), named = who.filter(p => p >= 0).length > 1;
  const buy = list.map(l => l.match(/^(.+), (\d+) coins\. (.+)$/)), use = list.map(l => l.match(/^(.+?): (.+)$/)), two = list.map(l => l.match(/^(.{5,24}?)\. (.+)$/));
  const pic = t => ITEMART[t] ? Art.icon(ITEMART[t]) : '', card = (t, s, c = '') => `${pic(t)}<span class="tx"><b>${esc(t)}</b><small>${esc(s)}</small></span>${c}`;
  const games = typeof GAMES === 'object' ? list.map(l => Object.keys(GAMES).find(k => GAMES[k].name === l)) : [], MIN = { 5: 30, 8: 45, 12: 60 };
  return list.map((l, j) => {
    if (games.filter(Boolean).length > 1) return games[j] ? { c: 'gm', h: `${Art.emblem(games[j])}<span class="tx"><b>${esc(l)}</b></span>` } : null;
    const n = l.match(/^(\w+ night), (\d+) rounds$/); if (n) return { c: 'rich', h: `${Art.icon('dice')}<span class="tx"><b>${n[1]}</b><small>${n[2]} rounds, about ${MIN[n[2]] || n[2] * 6} minutes</small></span>` };
    const sq = l.match(/^([A-P])\. (.+) \((.+)\)$/), own = sq ? pl.findIndex(x => x.n === sq[3]) : -1; if (own >= 0) return { c: 'rich sq', s: `--c:${COL[own]}`, h: `<em>${sq[1]}</em><span class="tx"><b>${esc(sq[2])}</b><small>${esc(sq[3])}</small></span>${face(pl[own].c, own)}` };
    if (named) return who[j] < 0 ? null : { c: 'nmb', s: `--c:${COL[who[j]]}`, h: `${face(pl[who[j]].c, who[j])}<span class="tx"><b>${esc(pl[who[j]].n)}</b>${l.length > pl[who[j]].n.length ? `<small>${esc(l.slice(pl[who[j]].n.length).replace(/^ \((.*)\)$/, '$1').replace(/^, /, ''))}</small>` : ''}</span>` };
    if (buy.some(Boolean)) return buy[j] && { c: 'rich', h: card(buy[j][1], buy[j][3], `<i>${Art.icon('coin')}${buy[j][2]}</i>`) };
    if (use[j] && ITEMART[use[j][1]]) return { c: 'rich', h: card(use[j][1], use[j][2]) };
    if (list.length > 1 && list.length < 4 && two.every(Boolean)) return { c: 'rich', h: card(two[j][1], two[j][2]) };
    return null;
  });
}

class Pad {
  constructor(el, send, opt = {}) {
    this.el = el; this.send = send; this.tv = !!opt.tv; this.done = new Set(); this.holder = null; this.key = ''; this.seats = []; this.st = null; this.live = null; this.born = 0; this.guard = 0; this.sent = this.next = null;
    if (!this.tv) { // the pause card lies on top, so a half-typed answer or drawing is still there afterwards
      this.over = document.createElement('div'); this.over.className = 'pover'; el.after(this.over);
      this.over.addEventListener('click', e => { const b = e.target.closest('[data-sys]'); if (b) this.tell(this.seats[0] || 0, 0, 'sys', b.dataset.sys); });
    }
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('click', e => this.click(e));
    el.addEventListener('input', e => this.typed(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; if (e.target.closest('.say')) this.el.querySelector('[data-say]').click(); else if (e.target.closest('[data-name]')) e.target.blur(); });
    el.addEventListener('focusin', e => { if (e.target.matches('[data-name]')) setTimeout(() => e.target.select(), 0); });
  }
  set(st, seats) {
    if (this.st && this.st.pz && !(st && st.pz)) { this.done.clear(); this.sent = null; } // a tap that crossed with the pause was lost: offer it again
    this.st = st; if (seats) this.seats = seats;
    if (this.seats.some(p => { const v = this.view(p); return v && !v.s && !v.z; })) this.holder = null; // everybody has seen this screen, so the next secret needs its cover again
    this.render();
  }
  view(p) { const s = this.st, i = s && s.at ? s.at[p] : null; return i == null ? null : s.list[i]; }
  // which prompts this device should show now
  pick() {
    const all = this.seats.map(p => [p, this.view(p)]).filter(([, v]) => v && !this.done.has(v.i));
    if (all.some(([, v]) => v.s)) all.sort((a, b) => (b[0] === this.last) - (a[0] === this.last)); // whoever has the phone goes first
    let main = all.filter(([, v]) => !v.z); if (!main.length) main = all;
    const seen = new Set(); return main.filter(([, v]) => !seen.has(v.i) && seen.add(v.i));
  }
  get busy() { return this.pick().length > 0; }
  render() {
    const st = this.st; if (!st) return;
    const act = this.pick(), n = p => esc(st.pl[p].n);
    let key, html, live = null, guard = 350;
    if (this.over) {
      const on = !!st.pz; this.over.classList.toggle('on', on); document.body.classList.toggle('night', !!st.on);
      if (on) { this.over.innerHTML = `<div class="pbody"><h2>${st.pb ? `Paused by ${esc(st.pb)}` : 'Paused'}</h2><button class="b big" data-sys="resume">Keep playing</button>${st.pz === 2 ? '<button class="b" data-sys="skip">Skip this mini game</button>' : ''}<button class="b" data-sys="mute">Sound on or off</button><button class="b soft" data-sys="quit">End the game</button></div>`; return; }
    }
    if (this.sent) { // the TV has not reacted yet: do not flash the next person's screen
      const { p, i, more, t } = this.sent, w = this.view(p), same = w && w.i === i;
      if (same ? act.length : more && !w && performance.now() - t < 1500) { this.el.classList.add('busy'); clearTimeout(this.again); this.again = setTimeout(() => this.render(), 1600); return; }
      if (!same) this.sent = null;
    }
    this.el.classList.remove('busy');
    if (!act.length) {
      const p = this.seats[0]; key = 'idle' + this.seats + st.pl.map(x => x.n + x.c + x.$ + x.w) + st.cap;
      html = this.tv ? '' : `<div class="pbody idle s${this.seats.length}">${this.seats.length ? this.seats.map(s => `<div class="me" style="--c:${COL[s]}">${face(st.pl[s].c, s)}<b>${n(s)}</b><span>${Art.icon('coin')}${st.pl[s].$} ${Art.icon('crown')}${st.pl[s].w}</span></div>`).join('') : ''}<p class="cap">${esc(st.cap || 'Watch the TV')}</p></div>`;
    } else if (act[0][1].k === 'me') {
      return this.renderMe(act);
    } else if (act.every(([, v]) => v.k === 'pad' || v.k === 'duo')) {
      key = act.map(([p, v]) => p + ':' + v.i).join();
      const k = act[0][1].k;
      if (k === 'duo' && act.every(([, v]) => this.el.querySelector(`.duo1 [data-i="${v.i}"]`))) { this.el.querySelectorAll('.duo1').forEach(e => e.classList.toggle('sent', !act.some(([, v]) => e.querySelector(`[data-i="${v.i}"]`)))); return; } // rows stay put while others are still tapping
      html = k === 'pad'
        ? `<div class="pads n${act.length}">${act.map(([p, v]) => `<button class="pad" style="--c:${COL[p]}${act.length === 3 && this.seats.length === 4 && !this.tv ? `;grid-area:${(p >> 1) + 1}/${(p & 1) + 1}` : ''}" data-pad="${p}" data-i="${v.i}"><small>${n(p)}${this.tv ? ' · key ' + (p + 1) : ''}</small><b>${esc(v.b)}</b>${this.tv ? '' : face(st.pl[p].c, p, 'happy')}</button>`).join('')}</div>`
        : `<div class="pads duo n${act.length}">${act.map(([p, v]) => `<div class="duo1" style="--c:${COL[p]}"><small>${n(p)}${this.tv ? ` · keys ${p * 2 + 1} and ${p * 2 + 2}` : ''}</small><div>${v.o.map((o, j) => `<button class="b" data-p="${p}" data-i="${v.i}" data-v="${j}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>`;
    } else {
      const [p, v] = act[0], group = this.seats.filter(s => (this.view(s) || {}).i === v.i).length > 1;
      if (v.z && !this.tv) guard = 1000; // a second buzz must not burn the next word
      if (v.z && this.tv) { // on the TV the word itself has to stay hidden
        key = 'z' + v.i; html = `<div class="pbody k-buzz"><p>Rivals, listen closely. Tap if a forbidden word slips out.</p><button class="b no" data-p="${p}" data-i="${v.i}" data-v="0">${esc(v.b[0])}</button></div>`;
      } else if (v.s && !(this.tv && v.j) && (this.tv || this.seats.length > 1) && this.holder !== p) {
        key = 'pass' + p + v.i; html = `<div class="pbody" style="--c:${COL[p]}">${face(st.pl[p].c, p, 'wow')}<h2>${this.tv ? `Only ${n(p)} may look` : `Pass the phone to ${v.w2 ? esc(v.w2) : n(p)}`}</h2><p>${this.tv ? 'Everybody else, close your eyes.' : 'No peeking, everybody else.'}</p><button class="b big" data-hold="${p}">I'm ${n(p)}</button></div>`;
      } else {
        live = [p, v]; key = 'v' + v.i;
        const who = group ? '' : `<div class="who" style="--c:${COL[p]}">${face(st.pl[p].c, p)}<b>${n(p)}</b></div>`;
        const bt = (l, j, cls = '', d) => `<button class="b ${cls} ${d ? d.c : ''}"${d && d.s ? ` style="${d.s}"` : ''} data-p="${p}" data-i="${v.i}" data-v="${j}"${l === '×' ? ' disabled>Already wrong' : '>' + (d ? d.h : esc(l))}</button>`;
        const fine = this.tv ? () => [] : l => dress(l, st.pl), O = v.k === 'opts' ? fine(v.o) : [], X = v.k === 'btn' && v.x ? fine(v.x) : [];
        // rivals without a phone of their own buzz from here
        const spy = () => { const z = this.seats.map(s => [s, this.view(s)]).find(([, z]) => z && z.z && z.i !== v.i); return z ? `<button class="b sm third" data-p="${z[0]}" data-i="${z[1].i}" data-v="0">${this.tv ? 'Rivals: they said it!' : esc(z[1].b[0])}</button>` : ''; };
        const T = v.t ? `<h2>${esc(v.t)}</h2>` : '', S = v.u && v.k !== 'num' ? `<p>${esc(v.u)}</p>` : '';
        const body = {
          btn: () => `${T}${S}${bt(v.b, 0, 'big')}${v.x ? `<div class="row">${v.x.map((l, j) => bt(l, j + 1, '', X[j])).join('')}</div>` : ''}`,
          opts: () => `${T}${S}<div class="opts ${O.some(d => d && d.c === 'gm') ? v.o.length > 4 ? 'many gms' : 'gms' : O.some(d => d && d.c === 'rich') ? '' : O.some(Boolean) ? 'folk' : v.o.length > 4 ? 'many' : ''}">${v.o.map((l, j) => bt(l, j, '', O[j])).join('')}</div>${v.x ? `<div class="row extra">${v.x.map((l, j) => bt(l, v.o.length + j, 'sm')).join('')}</div>` : ''}`,
          word: () => `${T}<div class="word">${v.j && this.tv ? '<b>Answer hidden</b><small>Judge by ear. It shows after.</small>' : `<div class="secret ${this.tv && v.g ? 'hid' : ''}"><b>${esc(v.w)}</b>${v.x ? `<small>Don't say: ${v.x.map(esc).join(', ')}</small>` : ''}</div>`}</div>${this.tv && v.g && !v.j ? '<button class="b sm" data-peek>Hold to peek</button>' : ''}${S}<div class="row two">${v.b.map((l, j) => bt(l, j, j > 1 ? 'sm third' : j ? l === 'Sabotage' ? 'no sm' : 'no' : 'yes')).join('')}${spy()}</div>`,
          num: () => `${T}<output class="numv" data-num></output><p>${esc(v.u || '')}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0, 'OK'].map(k => `<button class="b" data-key="${k}">${k}</button>`).join('')}</div>`,
          text: () => `${T}${S}${v.pic ? '<canvas class="look" width="900" height="675"></canvas>' : ''}<input class="say" id="say" enterkeyhint="send" maxlength="${v.m || 60}" autocomplete="off" placeholder="${esc(v.h || 'Type here')}"><button class="b big" data-say>Send it</button>`,
          grid: () => `${T}<div class="gridk" style="--n:${v.h.length}">${v.h.map(h => `<small>${esc(h)}</small>`).join('')}${v.r.map((r, y) => v.h.map((_, x) => { const j = x * v.r.length + y, off = v.off[j] === '1'; return `<button class="b" ${off ? 'disabled' : ''} data-p="${p}" data-i="${v.i}" data-v="${j}">${off ? '' : esc(r)}</button>`; }).join('')).join('')}</div>`,
          draw: () => `<div class="drawtop"><span>${this.tv ? '<button class="b sm" data-peek>Hold to peek</button>' : 'Draw:'}</span><b class="${this.tv ? 'hid' : ''}">${esc(v.w)}</b></div><canvas class="ink" width="900" height="675"></canvas><div class="inks">${INKS.map((c, j) => `<button data-ink="${j}" class="${j ? '' : 'on'}" style="--c:${c}" aria-label="Colour ${j + 1}"></button>`).join('')}<button class="b sm" data-size>Pen</button><button class="b sm" data-undo>Undo</button><button class="b sm" data-clear>Clear</button></div><div class="row two">${v.b.map((l, j) => bt(l, j, j ? 'no' : 'yes')).join('')}</div>`
        }[v.k];
        html = `<div class="pbody k-${v.k}">${who}${body ? body() : ''}</div>`;
      }
    }
    if (key === this.key) return;
    if (/^\d:/.test(this.key)) guard = 700; // a late thumb on BUZZ must not answer for the winner
    const kind = act.length ? act[0][1].k + (key.startsWith('pass') ? 'p' : '') : 'idle'; this.el.classList.toggle('still', kind === this.kind && /^(idle|word|pad|duo)$/.test(kind)); this.kind = kind; // the next word or caption swaps in place, only a new kind of screen bounces in
    this.key = key; this.live = live; this.num = ''; this.born = performance.now(); this.guard = guard; clearTimeout(this.dr); this.el.innerHTML = html; this.el.classList.toggle('on', !!html);
    if (!this.tv) document.body.classList.toggle('padson', !!this.el.querySelector('.pads'));
    if (this.tv && live && live[1].k === 'text') this.el.querySelector('.say').focus({ preventScroll: true });
    if (html && !this.tv && live && navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
    const c = this.el.querySelector('canvas.ink'); if (c) this.ink(c, live);
    const lk = this.el.querySelector('canvas.look'); if (lk) Pics.get(live[1].pic).then(ink => { if (ink && lk.isConnected) easel(lk, true).all(ink); else if (!ink) lk.replaceWith(Object.assign(document.createElement('p'), { textContent: 'The drawing did not load. Make something up!' })); });
  }
  // names and characters, everybody this device plays for on one screen; never redraws a field being typed in
  renderMe(act) {
    if (!this.tv) document.body.classList.remove('padson');
    this.kind = 'me'; const st = this.st, key = 'me' + act.map(([, v]) => v.i) + act.map(a => a[0]);
    if (this.key !== key) {
      this.key = key; this.live = null; this.el.classList.add('on');
      this.el.innerHTML = `<div class="pbody k-me"><h2>Who's playing?</h2>${act.map(([p, v]) => `<div class="mrow" style="--c:${COL[p]}" data-mp="${p}"><button class="b sm" data-char="-1" aria-label="Previous character">${Art.icon('back')}</button><span class="mface"></span><button class="b sm flip" data-char="1" aria-label="Next character">${Art.icon('back')}</button><input id="nm${p}${this.tv ? 't' : ''}" data-name="${p}" data-i="${v.i}" maxlength="12" autocomplete="off" spellcheck="false" aria-label="Name of player ${p + 1}"></div>`).join('')}<p>Coral and yellow are one couple. Blue and green are the other.</p><button class="b big" data-p="${act[0][0]}" data-i="${act[0][1].i}" data-v="go"></button></div>`;
    }
    const go = this.el.querySelector('[data-v=go]'), late = act[0][1].r, gt = late ? `Waiting for ${late}. Tap to start anyway` : "Everybody's ready"; if (go.textContent !== gt) { go.textContent = gt; go.classList.toggle('late', !!late); }
    for (const [p] of act) {
      const r = this.el.querySelector(`[data-mp="${p}"]`), i = r.querySelector('input'), f = r.querySelector('.mface');
      if (f.dataset.c !== st.pl[p].c) { f.dataset.c = st.pl[p].c; f.innerHTML = face(st.pl[p].c, p, 'happy'); }
      if (document.activeElement !== i) i.value = st.pl[p].n;
    }
  }
  tell(p, i, a, v) { this.send({ p, i, a, v }); }
  down(e) {
    this.pressed = this.key;
    const u = e.target.closest('.duo1 [data-v]'); if (u) { e.preventDefault(); if (this.done.has(+u.dataset.i)) return; u.closest('.duo1').classList.add('sent'); return this.finish(+u.dataset.p, +u.dataset.i, +u.dataset.v); }
    const b = e.target.closest('[data-pad]');
    if (b) { e.preventDefault(); this.press(+b.dataset.pad); return; }
    const k = e.target.closest('[data-peek]');
    if (k) { const w = this.el.querySelector('.hid'); if (!w) return; w.classList.remove('hid'); const hide = () => w.classList.add('hid'); addEventListener('pointerup', hide, { once: true }); addEventListener('pointercancel', hide, { once: true }); }
  }
  press(p) { // a tap on the one big button
    const v = this.view(p); if (!v || v.k !== 'pad' || !this.seats.includes(p)) return false;
    this.tell(p, v.i, 'd', 0); const b = this.el.querySelector(`[data-pad="${p}"]`);
    if (b) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    return true;
  }
  click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled || (e.detail && (this.pressed !== this.key || b.closest('.duo1')))) return; const d = b.dataset;
    if (this.st && this.st.pz || this.el.classList.contains('busy')) return;
    if ((d.v != null || d.hold || 'say' in d || d.key === 'OK') && performance.now() - this.born < this.guard) return; // meant for the screen before this one
    if (d.hold) { this.holder = this.last = +d.hold; this.key = ''; return this.render(); }
    if (d.char) { const p = +b.closest('[data-mp]').dataset.mp; return this.tell(p, this.view(p).i, 'char', +d.char); }
    if (d.key && this.live) {
      const o = this.el.querySelector('[data-num]');
      if (d.key === 'OK') { if (this.num !== '') this.finish(this.live[0], this.live[1].i, +this.num); return; }
      this.num = d.key === '←' ? this.num.slice(0, -1) : ((this.num === '0' ? '' : this.num) + d.key).slice(0, 9); o.textContent = this.num === '' ? '' : this.live[1].y ? this.num : (+this.num).toLocaleString('en-US'); return;
    }
    if (d.ink) { this.colour = +d.ink; this.el.querySelectorAll('[data-ink]').forEach(x => x.classList.toggle('on', x === b)); return; }
    if ('say' in d) { const t = this.el.querySelector('.say').value.replace(/\s+/g, ' ').trim(); if (t) this.finish(this.live[0], this.live[1].i, t.slice(0, this.live[1].m || 60)); return; }
    if ('size' in d) { this.fat = !this.fat; b.textContent = this.fat ? 'Marker' : 'Pen'; return; }
    if ('undo' in d || 'clear' in d) return this.redo('undo' in d);
    if (d.v === 'go') { if (performance.now() - (this.went || -1e4) > 900) { this.went = performance.now(); this.tell(+d.p, +d.i, 'ok', 'go'); } return; }
    if (d.v != null) { b.classList.add('picked'); this.finish(+d.p, +d.i, +d.v); }
  }
  finish(p, i, v) {
    const w = this.view(p) || {}; clearTimeout(this.dr);
    // Words that keep coming (and the button that starts them) need the cover only once. Everything else secret is covered every time.
    if (this.tv && w.s && !w.more && w.k !== 'btn' && !((w.k === 'word' || w.k === 'draw') && w.b.length > 1)) this.holder = null;
    this.done.add(i); if (this.done.size > 60) this.done.delete(this.done.values().next().value);
    if (!this.tv && w.k !== 'duo') this.sent = { p, i, more: w.more, t: performance.now() };
    this.tell(p, i, 'ok', v); this.render();
    setTimeout(() => { const s = this.view(p); if (s && s.i === i && this.done.delete(i)) { if (this.sent && this.sent.i === i) this.sent = null; this.render(); } }, 2500); // the TV never heard it: offer it again
  }
  typed(e) { const i = e.target.closest('[data-name]'); if (i) this.tell(+i.dataset.name, +i.dataset.i, 'name', i.value.slice(0, 12)); else if (e.target.matches('.say') && this.live) { const [p, v] = this.live, t = e.target; clearTimeout(this.dr); this.dr = setTimeout(() => this.tell(p, v.i, 'draft', t.value.replace(/\s+/g, ' ').trim().slice(0, v.m || 60)), 300); } }
  // drawing: points are packed two characters per coordinate and sent about 20 times a second.
  // Undo works a whole stroke at a time, as in Scribble.rs. Message: colour, n(ew) or c(ontinued), thin 0 or fat 1, then points.
  ink(c, [p, v]) {
    const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; this.colour = 0; this.fat = false; const strokes = []; let cur = null, pen = null;
    let last = null, buf = '', head = '', timer = 0;
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', two = n => A[n >> 6] + A[n & 63];
    const ship = () => { clearTimeout(timer); timer = 0; if (buf) { this.tell(p, v.i, 'ink', head + buf); buf = ''; head = head[0] + 'c' + head[2]; } };
    const at = e => { const r = c.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    const seg = (s, l, [a, b]) => { x.strokeStyle = s.c; x.lineWidth = s.w; x.beginPath(); x.moveTo(l[0] * 900, l[1] * 675); x.lineTo(a * 900 + .1, b * 675); x.stroke(); };
    const add = q => { if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < .004) return; seg(cur, last || q, q); cur.p.push(q); last = q; buf += two(Math.round(q[0] * 4095)) + two(Math.round(q[1] * 4095)); if (!timer) timer = setTimeout(ship, 48); };
    this.redo = one => { ship(); last = null; if (one) strokes.pop(); else strokes.length = 0; x.clearRect(0, 0, 900, 675); strokes.forEach(s => s.p.forEach((q, i) => seg(s, s.p[i - 1] || q, q))); this.tell(p, v.i, one ? 'undo' : 'clear', 0); };
    c.addEventListener('pointerdown', e => { e.preventDefault(); if (pen != null) return; pen = e.pointerId; try { c.setPointerCapture(e.pointerId); } catch (_) {} ship(); last = null; head = this.colour + 'n' + (this.fat ? 1 : 0); strokes.push(cur = { c: INKS[this.colour], w: this.fat ? 26 : 9, p: [] }); add(at(e)); });
    c.addEventListener('pointermove', e => { if (e.pointerId === pen && last && e.buttons) (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).concat(e).forEach(k => add(at(k))); });
    const lift = e => { if (e.pointerId !== pen) return; pen = null; last = null; ship(); }; c.addEventListener('pointerup', lift); c.addEventListener('pointercancel', lift);
  }
}
// Plays incoming strokes back smoothly on any canvas, live or from a saved drawing.
function easel(c, instant) {
  const x = c.getContext('2d'), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', todo = []; let done = [], last = null, live = true;
  x.lineCap = x.lineJoin = 'round'; const blank = () => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 900, 675); }; blank();
  const dot = d => { if (d.first || !last) last = d; x.strokeStyle = d.c; x.lineWidth = d.w; x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(d.x + .1, d.y); x.stroke(); last = d; };
  const one = d => { if (d === 0 || d === 1) { if (d) { let i = done.length - 1; while (i > 0 && !done[i].first) i--; done.length = Math.max(0, i); } else done = []; blank(); last = null; done.forEach(dot); last = null; } else { done.push(d); dot(d); } };
  const step = () => { if (!live || !c.isConnected) return; let n = Math.max(2, Math.ceil(todo.length / (c.dataset.slow || 5))); while (n-- && todo.length) one(todo.shift()); requestAnimationFrame(step); };
  if (!instant) requestAnimationFrame(step);
  const o = {
    ink(v) { v = String(v); const col = INKS[+v[0]] || INKS[0], w = v[2] === '1' ? 26 : 9; let first = v[1] === 'n'; const g = k => A.indexOf(v[k]) * 64 + A.indexOf(v[k + 1]); for (let i = 3; i + 3 < v.length; i += 4) { const d = { x: g(i) / 4095 * 900, y: g(i + 2) / 4095 * 675, c: col, w, first }; instant ? one(d) : todo.push(d); first = false; } },
    undo() { instant ? one(1) : todo.push(1); }, clear() { instant ? one(0) : todo.push(0); }, all(list) { list.forEach(m => m === 'undo' ? o.undo() : m === 'clear' ? o.clear() : o.ink(m)); }, end() { live = false; }
  };
  return o;
}
// Finished drawings that a phone has to show are too big for the live link, so they go through the page's storage.
const Pics = (() => {
  const mine = {}; let db = null;
  return {
    use(d) { db = d; },
    async put(ink) { const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); mine[id] = ink; if (db) try { await db.doc('pics/' + id).set({ ink }); } catch (e) { console.warn('drawing not shared', e && e.code); } return id; },
    async get(id) { if (mine[id]) return mine[id]; for (let i = 0; db && i < 4; i++) { try { const s = await db.doc('pics/' + id).get(); if (s.exists) return s.data().ink; } catch (e) {} await new Promise(r => setTimeout(r, 500)); } return null; },
    clean() { for (const id in mine) { delete mine[id]; if (db) db.doc('pics/' + id).delete().catch(() => {}); } }
  };
})();
