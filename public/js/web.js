// The game on its own website. Gives the rest of the game the two things it expects: a live room shared by TV and phones, and storage.
// Room: every device keeps two overlapping connections to api/ws, so a connection reaching its time limit is never noticed.
// Storage: lives in the TV's own browser. Phones read and write it through the link. Nothing is kept on the site.
(() => {
  const say = (s, t) => { if (s.ws.readyState === 1) { s.ws.send(t); return true; } return false; };
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', rnd = n => [...crypto.getRandomValues(new Uint8Array(n))];
  const tidy = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), q = new URLSearchParams(location.search), asked = tidy(q.get('r')), PHONE = asked.length === 5;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let code = asked; if (!PHONE) { code = tidy(ls.get('dd.code')); if (code.length !== 5) { code = rnd(5).map(x => ALPHA[x % ALPHA.length]).join(''); ls.set('dd.code', code); } try { if (sessionStorage.getItem('dd.role') === 'pad') sessionStorage.removeItem('dd.role'); } catch (e) {} } else { ls.set('dd.last', code); try { sessionStorage.setItem('dd.role', 'pad'); } catch (e) {} }
  const me = rnd(12).map(x => (x % 36).toString(36)).join('');

  // ---------- the room ----------
  const lists = {}, socks = [], subs = [], inbox = {}, notes = []; let mine = {}, v = 0, wait = 300, timer = 0, told = '', wasUp = false;
  const up = () => socks.some(s => s.ready), now = () => Date.now();
  const all = () => { const m = new Map(); for (const s of socks) if (s.ready) for (const [id, x] of s.peers) { const o = m.get(id); if (!o || o.v < x.v) m.set(id, x); } return m; };
  const peers = () => [{ peer: me, isMe: true, sameTab: true, presence: mine }, ...[...all()].map(([id, x]) => ({ peer: id, isMe: false, sameTab: false, presence: x.p }))];
  let due = false; const fire = () => { if (due) return; due = true; queueMicrotask(() => { due = false; if (up() !== wasUp) { wasUp = up(); notes.forEach(f => f()); } const p = peers(); subs.forEach(f => f({ peers: p })); }); };
  function open() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws?r=${code}&id=${me}`), s = { ws, peers: new Map(), born: now(), heard: now(), ready: false }; socks.push(s);
    const over = () => { const i = socks.indexOf(s); if (i < 0) return; socks.splice(i, 1); clearTimeout(s.slow); try { ws.close(); } catch (e) {} fire(); if (!up() && !socks.length) { clearTimeout(timer); timer = setTimeout(() => socks.length || open(), wait); wait = Math.min(wait * 1.7, 5000); } };
    s.over = over; s.slow = setTimeout(() => s.ready || over(), 8000);
    ws.onmessage = e => {
      s.heard = now(); if (e.data === '.') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m[0] === 'w') { s.at = m[1]; const list = lists[s.at] = lists[s.at] || new Map(); list.clear(); for (const [id, n, p] of m[2]) list.set(id, { v: n, p }); s.peers = list; /* the server speaks to our newest connection only, so all connections to one server share a list */ if (!s.ready) { s.ready = true; wait = 300; say(s, JSON.stringify(['p', v, mine])); } fire(); }
      else if (m[0] === 'p') { const o = s.peers.get(m[1]); if (!o || o.v < m[2]) { s.peers.set(m[1], { v: m[2], p: m[3] }); fire(); } }
      else if (m[0] === 'x') { s.peers.delete(m[1]); fire(); }
      else if (m[0] === 'm') got(m[1], m[2], m[3]);
    };
    ws.onclose = ws.onerror = over; return s;
  }
  const hasTV = () => [...all().values()].some(x => x.p.role === 'tv');
  let sought = 0, beat = false;
  setInterval(() => {
    const n = now(); beat = !beat; for (const s of [...socks]) { if (!s.ready) continue; if (n - s.heard > 10000 || (beat && !say(s, '.'))) s.over(); }
    const live = socks.filter(s => s.ready); if (!live.length) return; const young = Math.max(...live.map(s => s.born)), old = s => n - s.born;
    // Two at a time, a fresh one well before the old one runs out, and more tries when somebody is only reachable through an old one (the host may run several copies of the server).
    const thin = [...all().keys()].some(id => !live.some(s => old(s) < 170000 && s.peers.has(id)));
    if (socks.length === live.length && live.length < 6 && (n - young > 110000 || (live.length < 2 && n - young > 2500) || (thin && n - young > 3000))) open();
    const spare = s => live.some(o => o !== s && o.born > s.born && n - o.born > 2000) && [...s.peers.keys()].every(id => live.some(o => o !== s && o.born > s.born && o.peers.has(id)));
    for (const s of [...live]) if ((old(s) > 230000 || live.length > 3) && spare(s)) { live.splice(live.indexOf(s), 1); s.over(); }
    if (PHONE && !hasTV() && n - sought > 2800 && n - young > 1200) { sought = n; if (socks.length > 3) socks[0].over(); open(); } // the TV may be on another copy of the server
  }, 1500);
  const poke = () => { // back from a lock screen or a wifi change: trust nothing that does not answer at once
    if (document.hidden) return; wait = 300; if (!socks.length) { clearTimeout(timer); return open(); }
    const at = now(); for (const s of [...socks]) if (s.ready) { if (!say(s, '.')) { s.over(); continue; } setTimeout(() => { if (s.heard < at && socks.includes(s)) { s.over(); if (!socks.length) open(); } }, 1500); }
  };
  addEventListener('online', poke); addEventListener('pageshow', e => e.persisted && poke()); document.addEventListener('visibilitychange', poke);
  addEventListener('pagehide', () => { for (const s of [...socks]) { s.ws.onclose = null; s.ws.close(); } socks.length = 0; });
  const room = {
    onPeers(f) { subs.push(f); fire(); return () => {}; }, peers,
    presence(patch) { mine = { ...mine }; for (const k in patch) patch[k] === null ? delete mine[k] : mine[k] = patch[k]; mine = JSON.parse(JSON.stringify(mine)); const t = JSON.stringify(['p', ++v, mine]); for (const s of socks) if (s.ready) say(s, t); fire(); return Promise.resolve(); }
  };

  // ---------- notes from one device to another: numbered, answered, and sent again until they are ----------
  const waiting = {}, dealt = new Set(); let serve = null, news = null;
  const path = to => socks.filter(s => s.ready && s.ws.readyState === 1 && s.peers.has(to)).pop();
  const tell = (to, body, tries = 12) => new Promise((ok, no) => {
    const id = me.slice(0, 4) + rnd(8).map(x => (x % 36).toString(36)).join(''); let n = 0; const go = () => { if (n++ >= tries) { delete waiting[id]; return no({ code: 'unavailable' }); } const s = path(to); if (s) say(s, JSON.stringify(['m', to, id, body])); w.t = setTimeout(go, s ? 1500 + n * 500 : 700); };
    const w = waiting[id] = { ok }; go();
  });
  async function got(from, id, body) {
    if (!body || typeof body !== 'object') return; const back = r => { const s = path(from); if (s) say(s, JSON.stringify(['m', from, id, { re: 1, r }])); };
    if (body.re) { const w = waiting[id]; if (w) { clearTimeout(w.t); delete waiting[id]; w.ok(body.r); } return; }
    const k = from + id; if (dealt.has(k)) { if (inbox[k] !== undefined) back(inbox[k]); return; } dealt.add(k); if (dealt.size > 900) { const o = dealt.values().next().value; dealt.delete(o); delete inbox[o]; }
    let r = null; try { r = body.op === 'news' ? news && news(from, body) : serve && await serve(from, body); } catch (e) { r = { err: (e && e.code) || 'failed' }; } inbox[k] = r ?? null; back(inbox[k]);
  }

  // ---------- storage ----------
  const snap = (id, x) => ({ id: id.split('/').pop(), exists: x !== undefined, data: () => x === undefined ? undefined : JSON.parse(JSON.stringify(x)), metadata: { fromCache: false } });
  const okKey = k => typeof k === 'string' && /^(game\/custom|photos\/[a-z0-9]{1,40}|pics\/[a-z0-9]{1,40})$/.test(k);
  function hostDb() { // this browser owns the data
    const box = new Map(), docs = {}, cols = {}, fans = new Map(); let idb = null, n = now();
    const disk = (k, x) => { if (!idb) return; try { const t = idb.transaction('d', 'readwrite').objectStore('d'); x === undefined ? t.delete(k) : t.put(x, k); } catch (e) {} };
    const colSnap = c => ({ docs: [...box].filter(([k]) => k.startsWith(c + '/')).map(([k, x]) => snap(k, x)), metadata: { fromCache: false } });
    const changed = k => { const c = k.split('/')[0]; (docs[k] || []).forEach(f => f(snap(k, box.get(k)))); (cols[c] || []).forEach(f => f(colSnap(c))); const x = box.get(k); n++; for (const [to, set] of fans) if (set.has(k) || set.has(c)) tell(to, { op: 'news', k, v: n, x: x === undefined ? null : x }).catch(() => { if (!all().has(to)) fans.delete(to); }); };
    const set = (k, x) => { if (!okKey(k) || !x || typeof x !== 'object') throw { code: 'invalid_argument' }; const t = JSON.stringify(x); if (t.length > 400000) throw { code: 'invalid_argument' }; if (k.startsWith('photos/') && !box.has(k) && [...box.keys()].filter(y => y.startsWith('photos/')).length >= 60) throw { code: 'quota_exceeded' }; box.set(k, x); disk(k, x); changed(k); };
    const update = (k, x) => { if (!box.has(k)) throw { code: 'not_found' }; set(k, { ...box.get(k), ...x }); }, del = k => { if (box.delete(k)) { disk(k); changed(k); } };
    serve = (from, b) => {
      if (b.op === 'get') return { x: okKey(b.k) ? box.get(b.k) ?? null : null }; if (b.op === 'set') return set(b.k, b.x), {}; if (b.op === 'update') return update(b.k, b.x), {}; if (b.op === 'delete') return okKey(b.k) && del(b.k), {};
      if (b.op === 'sub') { if (!fans.has(from)) fans.set(from, new Set()); fans.get(from).add(b.k); return b.k.includes('/') ? { v: n, x: box.get(b.k) ?? null } : { v: n, ids: [...box.keys()].filter(k => k.startsWith(b.k + '/')) }; }
      throw { code: 'invalid_argument' };
    };
    const db = {
      doc: k => ({ get: async () => snap(k, box.get(k)), set: async x => set(k, JSON.parse(JSON.stringify(x))), update: async x => update(k, JSON.parse(JSON.stringify(x))), delete: async () => del(k), onSnapshot(f) { (docs[k] = docs[k] || []).push(f); setTimeout(() => f(snap(k, box.get(k))), 0); return () => {}; } }),
      collection: c => ({ onSnapshot(f) { (cols[c] = cols[c] || []).push(f); setTimeout(() => f(colSnap(c)), 0); return () => {}; } })
    };
    return new Promise(done => {
      const go = setTimeout(() => done(db), 3000), end = () => { clearTimeout(go); done(db); };
      try { const r = indexedDB.open('double-date', 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onerror = end; r.onsuccess = () => { idb = r.result; const c = idb.transaction('d').objectStore('d').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return end(); if (x.key.startsWith('pics/')) disk(x.key); else if (!box.has(x.key)) box.set(x.key, x.value); x.continue(); }; c.onerror = end; }; } catch (e) { end(); }
    });
  }
  function padDb() { // the TV owns the data, this phone asks for it
    const tv = () => { const t = [...all()].filter(([, x]) => x.p.role === 'tv').sort((a, b) => (b[1].p.t || 0) - (a[1].p.t || 0))[0]; return t && t[0]; };
    const ask = async b => { for (let i = 0; !tv() && i < 20; i++) await new Promise(r => setTimeout(r, 400)); const t = tv(); if (!t) throw { code: 'unavailable' }; const r = await tell(t, b); if (r && r.err) throw { code: r.err }; return r || {}; };
    const docs = {}, cols = {}, seen = {}, have = {}; let tied = null, tying = false;
    const put = (k, n, x) => { if (n < (seen[k] || 0)) return; seen[k] = n; x === null ? delete have[k] : have[k] = x; (docs[k] || []).forEach(f => f(snap(k, x === null ? undefined : x))); const c = k.split('/')[0]; if (cols[c]) colTell(c); };
    const colTell = (c, full = cols[c].full) => { clearTimeout(cols[c].t); cols[c].t = setTimeout(() => { const s = { docs: Object.keys(have).filter(k => k.startsWith(c + '/')).map(k => snap(k, have[k])), metadata: { fromCache: !full } }; cols[c].f.forEach(f => f(s)); }, 60); };
    news = (from, b) => { if (from === tv() && okKey(b.k)) put(b.k, b.v, b.x); return {}; };
    async function sub(k) {
      const r = await ask({ op: 'sub', k }); if (k.includes('/')) return put(k, r.v, r.x);
      cols[k].full = false; const ids = new Set(r.ids); for (const x of Object.keys(have)) if (x.startsWith(k + '/') && !ids.has(x)) delete have[x];
      for (const id of r.ids) if (!have[id]) { const g = await ask({ op: 'get', k: id }); if (g.x) put(id, Math.max(r.v, seen[id] || 0), g.x); } cols[k].full = true; colTell(k);
    }
    const tie = async () => { const t = tv(); if (!t || tying) return; if (t === tied) return; tying = true; for (const k in seen) delete seen[k]; try { for (const k of [...Object.keys(docs), ...Object.keys(cols)]) await sub(k); tied = t; } catch (e) {} tying = false; };
    setInterval(tie, 1000); let here = true; subs.push(() => { if (!tv()) { if (here) { here = false; tied = null; } } else here = true; }); // after any gap, ask for everything again
    const later = k => { if (tied) sub(k).catch(() => { tied = null; }); };
    return {
      doc: k => ({ get: async () => { const r = await ask({ op: 'get', k }); return snap(k, r.x === null ? undefined : r.x); }, set: x => ask({ op: 'set', k, x }), update: x => ask({ op: 'update', k, x }), delete: () => ask({ op: 'delete', k }), onSnapshot(f) { (docs[k] = docs[k] || []).push(f); later(k); return () => {}; } }),
      collection: c => ({ onSnapshot(f) { (cols[c] = cols[c] || { f: [], full: false }).f.push(f); later(c); return () => {}; } })
    };
  }
  let store = null;
  window.claude = { use: async n => { if (n === 'room') { if (!socks.length) open(); return room; } if (n === 'db') return store = store || (PHONE ? padDb() : hostDb()); return null; } };

  // ---------- the scan code ----------
  const link = `${location.origin}/?r=${code}#phone`, qr = qrcode(0, 'M'); qr.addData(link); qr.make();
  const c = qr.getModuleCount(); let d = ''; for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) if (qr.isDark(y, x)) { let w = 1; while (x + w < c && qr.isDark(y, x + w)) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w - 1; }
  window.DD_LINK = link; window.DD_CODE = code; window.DD_HOST = location.host;
  window.DD_QR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c + 8} ${c + 8}" shape-rendering="crispEdges" role="img" aria-label="Scan to join"><rect width="${c + 8}" height="${c + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  window.Web = {
    phone: PHONE, code, get up() { return up(); }, on(f) { notes.push(f); }, get socks() { return socks.map(s => ({ at: s.at, ready: s.ready, age: now() - s.born, n: s.peers.size })); }, _kill(i) { socks[i] && socks[i].ws.close(); },
    join(c) { c = tidy(c); if (c.length !== 5) return false; if (c === code && PHONE) location.reload(); else location.href = `/?r=${c}#phone`; return true; },
    ask(el) { // typing the code by hand, for a phone that cannot scan
      const last = PHONE ? '' : tidy(ls.get('dd.last')); el.innerHTML = `<form class="codebox"><label for="codein">Type the 5 letters from the TV</label><input id="codein" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${last}"><button class="b big">Join</button></form>`;
      const f = el.querySelector('form'), i = f.querySelector('input'); i.focus(); i.select(); f.onsubmit = e => { e.preventDefault(); if (!Web.join(i.value)) { i.value = tidy(i.value); i.focus(); f.querySelector('label').textContent = 'It is 5 letters or numbers, on the TV next to the square code'; } };
    }
  };
})();
