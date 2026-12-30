// Start-up, the menus on the TV, and the phone's own screens.
Stage.ready = false;
const LINK = window.DD_LINK || '';
let role = null, isReady; const loading = new Promise(r => { isReady = r; });
const remember = r => { try { sessionStorage.setItem('dd.role', r); } catch (e) {} };

// ---------- the TV ----------
let oops = '';
async function startTV() {
  if (role) return; role = 'tv'; remember('tv'); document.body.classList.add('tv'); try { navigator.audioSession.type = 'playback'; } catch (e) {} Snd.unlock();
  $('#pause .card').insertAdjacentHTML('beforeend', '<button class="b soft" id="untv">This is not the TV</button>');
  $('#untv').onclick = () => { try { sessionStorage.removeItem('dd.role'); } catch (e) {} Net.leave(); setTimeout(() => { if (location.hash) location.replace(location.pathname + location.search); else location.reload(); }, 150); };
  const over = document.createElement('div'); over.id = 'over'; over.innerHTML = '<div class="card"><h1>Another screen took over</h1><p>The phones now follow the newest TV. Close that one to carry on here.</p></div>'; document.body.append(over);
  dock = new Pad($('#dock'), m => input({ ...m, lag: 0 }), { tv: true });
  // somebody everyone is waiting for has a phone that went dark: say so, instead of looking stuck
  const gone = document.createElement('div'); gone.id = 'gone'; gone.setAttribute('role', 'status'); document.body.append(gone); let dark = 0;
  setInterval(() => {
    const p = ALL.filter(s => views[s] && !views[s].z && pads.some(d => d.away && d.seats.includes(s)) && !pads.some(d => !d.away && d.seats.includes(s))); dark = p.length && !paused ? dark + 1 : 0;
    const t = dark > 2 ? `Waiting for ${andList(p.map(nm))}. Unlock the phone, or the controls move to this screen in a moment.` : ''; if (t) gone.textContent = t; gone.classList.toggle('on', !!t);
  }, 1000);
  new MutationObserver(fitDock).observe($('#dock'), { childList: true, attributes: true, attributeFilter: ['class'] });
  Net.asTV({ input, rival(on) { over.classList.toggle('on', on); }, pads(p) {
    const old = pads, before = JSON.stringify(old.map(x => x.seats)); pads = p; if (before === JSON.stringify(p.map(x => x.seats))) return;
    if (p.length) Snd.play('join'); drawPads(); sync();
    for (const d of p) { const was = old.find(o => o.peer === d.peer); if (was) for (const s of d.seats) if (!was.seats.includes(s) && p.some(o => o !== d && !o.away && o.seats.includes(s))) cap(`Two phones are ${nm(s)} now`); }
  } });
  try { const l = await navigator.wakeLock.request('screen'); void l; } catch (e) {}
  if (!Stage.ready) { cap('Setting up the island...'); await loading; }
  for (;;) {
    try { await lobby(); }
    catch (e) { if (!(e instanceof Stop)) { console.error(e); oops = 'Something tripped. Tap Keep playing to pick up where you were.'; } }
    G.playing = false; inMini = false; Stage.board(); Stage.look(null); Stage.crown(null); ALL.forEach(p => Stage.put(p, 0)); clearViews();
  }
}
const drawPads = () => { const e = $('[data-pads]'); if (e) e.innerHTML = pads.length ? `${pads.length} phone${pads.length > 1 ? 's' : ''} connected` : !Web.up ? 'Connecting the phone link...' : 'No phones yet. The controls below work too.'; const l = $('[data-seats]'); if (l) l.innerHTML = lobbyFaces(); };
const lobbyFaces = () => ALL.map(p => who(p, 'happy', `<small>${claimed(p) ? 'on a phone' : 'on this screen'}</small>`)).join('');
async function lobby() {
  document.body.classList.remove('hudon'); Snd.music('party'); Stage.board(); Stage.look(null); Stage.crown(null); ALL.forEach(p => Stage.put(p, 0));
  await hold(done => {
    const draw = () => { scene(`<h1 class="logo">Double Date</h1><div class="lobby"><div class="faces" data-seats>${lobbyFaces()}</div><div class="join">${window.DD_QR ? `<div class="qr">${window.DD_QR}</div>` : ''}<div><h2>Scan with your phone</h2><p>Point the camera at the square and tap the link. No app, no account.</p><p class="byhand">Or open <b>${DD_HOST}</b><br>and type <b class="code">${DD_CODE}</b></p><p class="kick" data-pads></p></div></div></div>`, 'clear lob'); drawPads(); }; draw(); if (oops) { cap(oops); oops = ''; }
    const ready = new Set();
    ALL.forEach(p => show(p, { k: 'me' }, (q, a, v) => {
      if (a === 'name') { Custom.data.pl[q].n = String(v).slice(0, 12); Custom.save(); applyCustom(); const e = $(`[data-pp="${q}"] b`); if (e) e.textContent = nm(q); }
      else if (a === 'char') { const c = Art.chars.map(x => x.id), taken = G.pl.filter((_, i) => i !== q).map(x => x.c); let i = c.indexOf(G.pl[q].c); do { i = (i + (v < 0 ? -1 : 1) + c.length) % c.length; } while (taken.includes(c[i])); Custom.data.pl[q].c = c[i]; Custom.save(); applyCustom(); const l = $('[data-seats]'); if (l) l.innerHTML = lobbyFaces(); Snd.play('pop'); }
      else if (a === 'ok') { // every phone says it is ready, so nobody gets cut off halfway through their name
        const again = ready.has(q), d = pads.find(d => !d.away && d.seats.includes(q)); (d ? d.seats : ALL.filter(s => !claimed(s))).forEach(s => ready.add(s)); Snd.play('pop');
        const late = ALL.filter(s => !ready.has(s) && pads.some(d => !d.away && d.seats.includes(s)));
        if (!late.length || again) { clearViews(); return done(); }
        ALL.forEach(s => { if (views[s]) views[s].r = late.map(nm).join(' and '); }); sync();
      }
    }));
  });
  for (;;) {
    const old = saved(), o = [...(old && old.round <= old.rounds + 1 ? [`Keep playing (round ${Math.min(old.round, old.rounds)} of ${old.rounds})`] : []), 'Short night, 5 rounds', 'Full night, 8 rounds', 'Long night, 12 rounds', 'Just mini games'];
    document.body.classList.remove('hudon'); scene(`<h1 class="logo">Double Date</h1><div class="faces">${ALL.map(p => who(p, 'happy')).join('')}</div><p class="lead">Short is about 30 minutes, full about 45, long about an hour.</p>`, 'clear lob');
    const { v } = await ask(ALL, { k: 'opts', t: 'What are we playing?', o }), pick = o[v];
    if (/^Keep/.test(pick)) return partyGame(old); if (/rounds$/.test(pick)) { G.rounds = +pick.match(/\d+/)[0]; return partyGame(); }
    if (await freePlay()) continue;
  }
}
async function freePlay() {
  G.pl.forEach(p => Object.assign(p, { $: 0, w: 0, items: [], wins: 0 })); G.playing = false; const ids = Object.keys(GAMES);
  for (;;) {
    document.body.classList.add('hudon'); hud(); Snd.music('party'); scene(`<h1>Pick a mini game</h1><div class="gcards">${ids.map((i, n) => tile(i, `data-ans="${n}"`)).join('')}</div>`, 'sea tight');
    const { v } = await ask(ALL, { k: 'opts', t: 'Pick a mini game', o: [...ids.map(i => GAMES[i].name), 'Back to the menu'] }); if (v >= ids.length) return true; await playMini(ids[v], 1, true);
  }
}
const answer = v => { const p = ALL.find(p => views[p] && ['btn', 'opts'].includes(views[p].k)); if (p != null) input({ i: views[p].i, p, a: 'ok', v }); };
addEventListener('keydown', e => {
  if (role !== 'tv' || Editor.shown) return;
  if (e.key === 'Escape') return system('pause'); if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.repeat) return;
  if (!paused) { // number pad, and two keys each for This or that
    const k = { Enter: 'OK', Backspace: '←' }[e.key] || e.key, kb = [...document.querySelectorAll('#dock [data-key]')].find(b => b.dataset.key === k); if (kb) { e.preventDefault(); return kb.click(); }
    if (/^[1-8]$/.test(e.key)) { const b = $(`#dock .duo1:not(.sent) [data-p="${(e.key - 1) >> 1}"][data-v="${(e.key - 1) & 1}"]`); if (b) { e.preventDefault(); return dock.down({ target: b, preventDefault() {} }); } }
  }
  if ('1234'.includes(e.key) && dock.press(+e.key - 1)) return e.preventDefault();
  if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { const p = ALL.find(p => views[p] && views[p].k === 'btn'); if (p != null) { e.preventDefault(); answer(0); } }
});

// ---------- the phone ----------
function startPad() {
  if (role) return; role = 'pad'; remember('pad'); document.body.classList.add('phone'); document.documentElement.classList.add('phone'); Stage.off(); Snd.setMuted(true);
  let mine = []; try { mine = JSON.parse(localStorage.getItem('dd.seats')) || []; } catch (e) {} let st = null;
  const pad = new Pad($('#pad'), m => Net.send(m)), bar = $('#pbar');
  let shown = '', was_ = [], kept = null, gone = 0;
  const seats = () => {
    const names = st ? st.pl : G.pl, k = names.map(x => x.n + x.c).join('|') + was_; if (k === shown && $('#pad [data-seat]')) return; shown = k;
    if (pad.key) kept = { key: pad.key, live: pad.live, nodes: [...pad.el.childNodes] }; pad.key = ''; pad.st = null; pad.el.classList.remove('busy'); pad.over.classList.remove('on'); document.body.classList.remove('padson');
    $('#pad').innerHTML = `<div class="pbody"><h2>Who has this phone?</h2><button class="b big" data-seat="0123">One phone for everybody</button><div class="opts">${[['01', 'One couple'], ['23', 'The other couple']].map(([s, l]) => `<button class="b" style="--c:${COL[+s[0]]}" data-seat="${s}">${l}<br><small>${esc(names[+s[0]].n)} and ${esc(names[+s[1]].n)}</small></button>`).join('')}${ALL.map(p => `<button class="b seat" style="--c:${COL[p]}" data-seat="${p}">${Art.char(names[p].c, 'happy', COL[p])}<span>Just ${esc(names[p].n)}</span></button>`).join('')}</div>${was_.length ? `<button class="b soft" data-seat="${was_.join('')}">Never mind</button>` : ''}<p class="tip">Set your phone to stay awake for 5 minutes, so it does not lock in the middle of a game.</p></div>`; $('#pad').classList.add('on');
  };
  const wait_ = () => { pad.key = ''; pad.st = null; shown = ''; pad.over.classList.remove('on'); $('#pad').classList.add('on'); $('#pad').innerHTML = `<div class="pbody"><div class="faces">${ALL.map(p => who(p, 'wow')).join('')}</div><h2>Looking for the TV</h2><p>Room <b class="code">${DD_CODE}</b>. On the TV, open <b>${DD_HOST}</b> and press <b>This is the TV</b>. If the TV shows other letters, scan its code again.</p><button class="b soft" data-newcode>Type the letters instead</button></div>`; };
  const draw = () => { if (!st) return wait_(); if (!mine.length) return seats(); pad.set(st, mine); };
  $('#pad').addEventListener('click', e => { const b = e.target.closest('[data-seat]'); if (!b) return; shown = ''; mine = [...b.dataset.seat].map(Number); if (kept && b.textContent === 'Never mind') { pad.el.replaceChildren(...kept.nodes); pad.key = kept.key; pad.live = kept.live; } kept = null; try { localStorage.setItem('dd.seats', JSON.stringify(mine)); } catch (x) {} Net.seats(mine); draw(); });
  $('#pad').addEventListener('click', e => { if (e.target.closest('[data-newcode]')) Web.ask($('#pad .pbody')); });
  bar.innerHTML = `<button class="b sm" data-b="seat">${Art.icon('people')} Players</button><button class="b sm" data-b="edit">${Art.icon('edit')} Make it ours</button><button class="b sm" data-b="pause">${Art.icon('pause')} Pause</button>`;
  bar.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'seat') { was_ = mine.length ? mine : was_; mine = []; draw(); } else if (b.dataset.b === 'edit') Editor.open(); else if (st) Net.send({ i: 0, p: mine[0] || 0, a: 'sys', v: 'hold' }); });
  Net.asPad({ host(s) { clearTimeout(gone); if (!s && st) { gone = setTimeout(() => { st = null; wait_(); }, 4000); return; } st = s; if (s) s.pl.forEach((p, i) => { G.pl[i].n = p.n; G.pl[i].c = p.c; }); draw(); } }); if (mine.length) Net.seats(mine);
  Net.watch(draw); draw(); try { navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}

// ---------- start ----------
(async () => {
  $('#home .hero').innerHTML = ['bear', 'bun', 'frog', 'coon'].map((c, p) => Art.char(c, 'happy', COL[p])).join('');
  $('#mute').innerHTML = Art.icon('sound'); $('#full').innerHTML = Art.icon('tv'); $('#pbtn').innerHTML = Art.icon('pause');
  $('#btv').onclick = e => { if ($('#home').classList.contains('found') && !e.currentTarget.dataset.sure) { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'A TV is already on. Take over?'; return; } startTV(); }; $('#bpad').onclick = () => Web.phone ? startPad() : Web.ask($('#home .go')); $('#bedit').onclick = () => Editor.open();
  $('#mute').onclick = () => system('mute'); $('#pbtn').onclick = () => system('pause'); $('#full').onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen || (() => {})).call(d.documentElement); };
  $('#pause').addEventListener('click', e => { const b = e.target.closest('[data-sys]'); if (b) system(b.dataset.sys); });
  $('#scene').addEventListener('click', e => { const b = e.target.closest('[data-ans]'); if (b) answer(+b.dataset.ans); });
  $('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
  document.addEventListener('touchstart', () => {}, { passive: true });
  if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) $('#full').hidden = true;
  if (matchMedia('(max-width: 700px)').matches) document.body.classList.add('small');
  Custom.on(() => { applyCustom(); Editor.refresh(); if (role === 'tv') drawPads(); });
  Net.listen((st, here) => { $('#home').classList.toggle('found', !!here && !role); });
  Net.start(); Custom.start(); Net.watch(() => role === 'tv' && drawPads());
  let r = null; try { r = sessionStorage.getItem('dd.role'); } catch (e) {} const h = location.hash.slice(1);
  if (Web.phone) startPad(); Web.on(() => role === 'tv' && drawPads());
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise(f => setTimeout(f, 2500))]); } catch (e) {}
  if (role === 'pad') return document.body.classList.add('loaded'); // a controller never shows the island
  await Stage.load(); await Stage.cast(G.pl); ALL.forEach(p => Stage.put(p, 0)); Stage.ready = true; if (role !== 'pad') Stage.board(); isReady(); applyCustom(); document.body.classList.add('loaded');
  if (h === 'tv' || r === 'tv') startTV();
})();
