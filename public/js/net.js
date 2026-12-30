// Live link between the TV and the phones. Everything travels as "presence": it survives dropped messages and every signed-in viewer may send it.
// Phone -> TV: a short queue of taps, each numbered, resent until the TV acknowledges it. TV -> phones: what each player should see right now.
const Net = (() => {
  let room = null, role = null, onHost = () => {}, onPads = () => {}, onInput = () => {}, onRival = () => {}, hostPeer = null, status = 'connecting';
  const watchers = [];
  // phone side
  let q = [], seq = 0, seats = [], lag = 0.06, heardOnce = false, tidy = 0; const sentAt = {};
  // TV side
  const seen = {}, known = {}, t0 = Date.now(); let out = null, timer = 0, recheck = 0;
  const size = o => new TextEncoder().encode(JSON.stringify(o)).length;

  async function start() {
    try { room = window.claude && await window.claude.use('room'); } catch (e) { room = null; }
    status = room ? 'ready' : 'alone';
    watchers.forEach(f => f());
    if (!room) return;
    room.onPeers(({ peers }) => { heard(peers); }, () => { status = 'alone'; watchers.forEach(f => f()); });
    if (role) announce();
  }
  const tvs = peers => peers.filter(p => p.presence.role === 'tv' && !p.sameTab).sort((a, b) => (b.presence.t || 0) - (a.presence.t || 0));

  function heard(peers) {
    if (role === 'tv') {
      let acked = false; const here = new Set();
      const pads = [], rival = peers.some(p => p.presence.role === 'tv' && !p.sameTab && (p.presence.t || 0) > t0); onRival(rival);
      for (const p of peers) {
        const d = p.presence; if (d.role !== 'pad' || p.sameTab) continue;
        here.add(p.peer);
        pads.push({ peer: p.peer, seats: Array.isArray(d.seats) ? d.seats.filter(s => s >= 0 && s < 4) : [] });
        for (const m of Array.isArray(d.q) ? d.q : []) if (m && m.n > (seen[p.peer] || 0)) {
          seen[p.peer] = m.n; acked = true;
          if (!rival) onInput({ i: m.i, p: m.p, a: String(m.a), v: m.v, lag: Math.min(.25, Math.max(0, (+m.l || 0) / 1000)) });
        }
      }
      // A phone that locks or blinks off the wifi keeps its seat for a while, so nobody's secret jumps to the TV.
      const now = Date.now(); for (const d of pads) if (here.has(d.peer)) known[d.peer] = { ...d, at: now };
      let ghosts = 0; for (const k in known) if (!here.has(k)) { if (now - known[k].at < 25000 && !known[k].seats.every(s => pads.some(d => !d.away && d.seats.includes(s)))) { ghosts++; pads.push({ peer: k, seats: known[k].seats, away: true }); } else delete known[k]; }
      clearTimeout(recheck); if (ghosts) recheck = setTimeout(() => room && heard(room.peers()), 1500);
      for (const k in seen) if (!here.has(k) && !known[k]) delete seen[k];
      onPads(pads);
      if (acked) push();
    } else {
      const h = tvs(peers)[0] || null, me = peers.find(p => p.sameTab);
      hostPeer = h && h.peer;
      if (role === 'pad' && h && me) {
        const a = (h.presence.ack || {})[me.peer] || 0;
        if (q.length && q[0].n <= a) {
          for (const m of q) if (m.n <= a && sentAt[m.n]) { const s = Math.min(.5, (performance.now() - sentAt[m.n]) / 2000); lag = heardOnce ? lag * .8 + s * .2 : s; heardOnce = true; delete sentAt[m.n]; }
          q = q.filter(m => m.n > a); clearTimeout(tidy); if (q.some(m => !sentAt[m.n])) flush(); else tidy = setTimeout(flush, 400);
        }
      }
      onHost(h ? h.presence.st || null : null, !!h);
    }
  }
  function announce() {
    if (!room) return;
    if (role === 'tv') push(); else if (role === 'pad') { room.presence({ role: 'pad', seats }).catch(() => {}); flush(); }
  }
  function push() { // TV: bundle several changes into one send
    if (timer || !room || role !== 'tv') return; // only the TV may ever speak as the TV
    timer = setTimeout(() => {
      timer = 0; const msg = { role: 'tv', t: t0, st: out, ack: { ...seen } };
      for (let n = 180; size(msg) > 3900 && n > 10; n -= 20) msg.st = JSON.parse(JSON.stringify(out), (k, v) => typeof v === 'string' && v.length > n && k !== 'pic' ? v.slice(0, n - 1) + '…' : v); // a very long line must never cut the phones off
      room.presence(msg).catch(e => { console.warn('send', e && e.code); setTimeout(push, 300); });
    }, 12);
  }
  let queued = false;
  function flush() {
    if (!room || queued) return; queued = true;
    setTimeout(() => {
      queued = false; const batch = []; let n = 0;
      for (const m of q) { n += size(m) + 1; if (n > 3300) break; batch.push(m); sentAt[m.n] = sentAt[m.n] || performance.now(); }
      room.presence({ q: batch }).catch(() => { for (const m of batch) delete sentAt[m.n]; setTimeout(flush, 300); });
    }, 0);
  }
  return {
    start,
    get status() { return status; }, get hostHere() { return !!hostPeer; },
    watch(f) { watchers.push(f); },
    asTV(o) { role = 'tv'; onInput = o.input; onPads = o.pads; onRival = o.rival || onRival; announce(); if (room) heard(room.peers()); },
    asPad(o) { role = 'pad'; onHost = o.host; announce(); if (room) heard(room.peers()); },
    listen(f) { onHost = f; if (room) heard(room.peers()); },
    seats(s) { seats = s; announce(); },
    publish(st) { out = st; push(); },
    send(m) { q.push({ n: ++seq, i: m.i, p: m.p, a: m.a, v: m.v, l: Math.round(lag * 1000) }); flush(); },
    leave() { role = null; if (room) room.presence({ role: null, seats: null, q: null, st: null, ack: null }).catch(() => {}); }
  };
})();
