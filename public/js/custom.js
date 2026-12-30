// Everything personal: names, characters, and the questions about each of you. Kept in the page's shared storage, so phone and TV see the same thing.
const Custom = (() => {
  const blank = () => ({ pl: ALL.map(() => ({ n: '', c: '', about: '', takeName: '', take: '' })), act: '', draw: '', likely: '', know: '', wrote: '', lucky: '', pun: '' });
  const TEXT = ['act', 'draw', 'likely', 'know', 'wrote', 'lucky', 'pun'];
  // One stored field per box (p0_about, act, ...), so two people filling in different boxes can never overwrite each other.
  const BOX = [...ALL.flatMap(i => ['n', 'c', 'about', 'takeName', 'take'].map(k => [`p${i}_${k}`, x => x.pl[i], k])), ...TEXT.map(k => [k, x => x, k])];
  const copy = x => JSON.parse(JSON.stringify(x)), LONG = ['about', 'take', ...TEXT];
  let ref = null, timer = 0, loaded = false, there = false, busy = false; const subs = [];
  const fill = x => { const b = blank(); if (x && Array.isArray(x.pl)) b.pl = b.pl.map((p, i) => ({ ...p, ...x.pl[i] })); if (x) for (const [f, o, k] of BOX) if (typeof x[f] === 'string') o(b)[k] = x[f]; return b; };
  let d = blank(); try { d = fill(JSON.parse(localStorage.getItem('dd.custom'))); } catch (e) {}
  let base = copy(d); try { const b = JSON.parse(localStorage.getItem('dd.base')); if (b) base = fill(b); } catch (e) {} // what storage held when we last heard from it
  // Takes the changes made from `was` to `mine` and lays them over `got`. Lists are merged line by line.
  const merge = (was, mine, got, long) => {
    if (mine === was || mine === got) return got; if (got === was || !long) return mine;
    const W = was.split('\n'), M = mine.split('\n'), T = got.split('\n');
    return M.filter(l => !l.trim() || !W.includes(l) || T.includes(l)).concat(T.filter(l => l.trim() && !W.includes(l) && !M.includes(l))).join('\n');
  };
  const clean = l => l.trim().replace(/^(?:[-–—•●▪◦‣·*]|\d{1,3}[.)])\s+/, '').trim(), cut = (l, n) => l.length > n ? l.slice(0, n - 1).trimEnd() + '…' : l;
  const lines = s => String(s || '').split('\n').map(clean).filter(Boolean);
  const parts = l => { const a = l.split(/[|｜¦]/).map(x => x.trim()); while (a.length && !a[a.length - 1]) a.pop(); while (a.length && !a[0]) a.shift(); return a.map((x, i) => cut(x, i ? 70 : 160)); };
  const five = s => lines(s).map(parts).filter(a => a.length === 5 && a.every(Boolean)), short = s => lines(s).map(l => cut(l, 160));
  const read = {
    act: short, draw: short, likely: s => short(s).map(l => l.replace(/^(who(?:['’]s| is) )?(the )?most likely to /i, '').replace(/[?.\s]+$/, '')).filter(Boolean),
    wrote: short, know: s => five(s).map(([q, ...o]) => ({ q, o })), about: five,
    lucky: s => lines(s).map(l => ({ t: 'House special', d: cut(l, 220) })),
    pun: s => lines(s).map(l => { const m = /^([^:：]{1,28})[:：]\s*(\S.*)$/.exec(l); return m ? { n: m[1].trim(), t: cut(m[2], 200) } : { n: cut(l, 20), t: cut(l, 200) }; }),
    take: s => lines(s).map(l => { const m = /^(.*\S)\s*[=＝]\s*(\S.*)$/.exec(l) || /^(.*?\S)\s*[|｜]\s*(\S.*)$/.exec(l); return m ? [cut(m[1], 90), cut(m[2], 60)] : []; }).filter(a => a[0] && a[1])
  };
  const tell = () => subs.forEach(f => f(d)), keep = () => { try { localStorage.setItem('dd.custom', JSON.stringify(d)); localStorage.setItem('dd.base', JSON.stringify(base)); } catch (e) {} };
  const changed = () => BOX.filter(([, o, k]) => o(d)[k] !== o(base)[k]);
  function save() { keep(); clearTimeout(timer); timer = setTimeout(push, 700); }
  async function push() { // one write at a time, and only the boxes that changed
    clearTimeout(timer); if (!ref) return state('Saved on this device only'); if (!loaded || busy) return; const c = changed(); if (!c.length) return state('Saved');
    busy = true; const p = {}; for (const [f, o, k] of c) p[f] = o(d)[k];
    try { if (there) { await ref.update(p); for (const [f, o, k] of c) o(base)[k] = p[f]; keep(); } else { await ref.set(p); there = true; } busy = false; // the very first save is sent again as an update, in case two phones made the document at once
      if (changed().length) timer = setTimeout(push, 100); else state('Saved'); }
    catch (e) { busy = false; state('Saved on this device only'); timer = setTimeout(push, 8000); }
  }
  let state = () => {};
  // Our photos: one small document each, so they load one by one and two people can add at the same time.
  const shots = new Map(), edits = {}, clocks = {}; let store = null, asked = false; const psubs = []; const MAX = 40;
  const ptell = () => psubs.forEach(f => f());
  function wantPhotos() { // only the TV and an open editor download them
    if (asked || !store) return; asked = true;
    try { store.collection('photos').onSnapshot(s => {
      const ids = new Set(); s.docs.forEach(d => { const v = d.data(); if (!v || typeof v.src !== 'string' || !/^data:image\//.test(v.src)) return; ids.add(d.id); shots.set(d.id, { a: edits[d.id] ?? String(v.a || ''), src: v.src, at: +v.at || 0 }); });
      if (!(s.metadata && s.metadata.fromCache)) { for (const [id, v] of shots) if (!ids.has(id) && !v.local) shots.delete(id); }
      ptell(); }, () => {}); } catch (e) { console.warn('photos', e && e.code); }
  }
  const photos = {
    max: MAX, get all() { return [...shots].map(([id, v]) => ({ id, ...v })).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); }, on(f) { psubs.push(f); }, want: wantPhotos,
    async add(src, a = '') {
      if (shots.size >= MAX) return false; const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v = { a, src, at: Date.now() }; shots.set(id, { ...v, local: true }); ptell();
      if (!store) return state('Photos only last until this page closes'), true;
      try { await store.doc('photos/' + id).set(v); const x = shots.get(id); if (x) { delete x.local; if (x.a !== v.a) photos.name(id, x.a); } state('Saved'); } catch (e) { state(e && e.code === 'quota_exceeded' ? 'No room for more photos' : 'That photo was not saved online'); } return true;
    },
    name(id, a, now) {
      const v = shots.get(id); if (!v) return; v.a = a = String(a).slice(0, 40); edits[id] = a; clearTimeout(clocks[id]);
      clocks[id] = setTimeout(async () => { if (!store) return state('Photos only last until this page closes'); if (v.local) return; try { await store.doc('photos/' + id).update({ a }); state('Saved'); } catch (e) { state(shots.has(id) ? 'Saved on this device only' : 'That photo was removed'); } if (edits[id] === a) delete edits[id]; }, now ? 0 : 700);
    },
    async drop(id) { shots.delete(id); delete edits[id]; clearTimeout(clocks[id]); ptell(); if (store) try { await store.doc('photos/' + id).delete(); state('Saved'); } catch (e) { state('Could not remove that one'); } }
  };
  async function start() {
    let db = null; try { db = window.claude && await window.claude.use('db'); } catch (e) {} if (!db) return push(); Pics.use(db); store = db; const tv = setInterval(() => { if (document.body.classList.contains('tv')) { clearInterval(tv); wantPhotos(); } else if (document.body.classList.contains('phone')) clearInterval(tv); }, 700); if ($('#editor').classList.contains('on')) wantPhotos();
    ref = db.doc('game/custom');
    ref.onSnapshot(s => {
      if (!loaded && s.metadata && s.metadata.fromCache && !s.exists) return;
      loaded = true; there = s.exists; if (!s.exists) { base = blank(); if (changed().length) save(); return; }
      const raw = s.data(), got = fill(raw); for (const [f, o, k] of BOX) if (raw.pl || raw[f] !== undefined) /* a box storage has never heard of is not a deletion */ o(d)[k] = merge(o(base)[k], o(d)[k], o(got)[k], LONG.includes(k)); base = got; keep(); tell(); if (changed().length) save();
    }, () => {});
  }
  return {
    start, save, flush() { push(); for (const id in edits) photos.name(id, edits[id], 1); }, read, merge, album: photos, photos: () => photos.all.filter(v => v.a.trim()).map(v => ({ a: v.a.trim(), src: v.src })), get data() { return d; }, on(f) { subs.push(f); f(d); }, set onState(f) { state = f; },
    list: k => read[k] ? read[k](d[k] || '') : [], person: p => ({ about: read.about(d.pl[p].about), take: { name: d.pl[p].takeName || nm(p) + '’s topic', items: read.take(d.pl[p].take) } })
  };
})();

// ---------- the editor ----------
const CREDITS = `<details><summary><b>Credits</b></summary><p>Thank you to the people behind these open games. Sticker Party by Harry Chapman (MIT): scoring for Who wrote that, the last stretch twist, duel bets and the writing prompts. GameNest (Apache 2.0): word pairs for Odd one out, shortened here. Play With TV by Leadup Technologies (MIT): the frame rate guard and the sofa idea. Junk Jam by kaveyro (MIT): the sofa idea. Drawphone by Tanner Krewson (MIT), Out of Context, Scribble.rs and JParty: ideas for the drawing telephone, undo, and wagers. Brand icons: Simple Icons (CC0). Full notices are in CREDITS.txt.</p></details>`;
const Editor = (() => {
  let tab = 0; const el = () => $('#editor');
  const area = (id, label, help, v, key) => `<label for="${id}"><b>${label}</b> <em data-n="${id}"></em><span>${help}</span></label><textarea id="${id}" data-k="${key}" rows="6" spellcheck="true">${esc(v)}</textarea>`;
  const NEED = { about: 3, take: 8 };
  const why = (k, v) => { const l = v.split('\n').filter(l => l.trim()), b = l.filter(x => !Custom.read[k](x).length); if (!b.length) return ''; const n = b[0].split(/[|｜¦]/).filter(x => x.trim()).length; return `Not used yet: "${b[0].trim().slice(0, 28)}" ${k === 'take' ? 'needs clue = answer' : n < 5 ? `needs a question and 4 answers with | between them, it has ${n < 2 ? 'none' : n - 1}` : 'has too many answers, it needs 4'}${b.length > 1 ? ` (and ${b.length - 1} more)` : ''}`; };
  const count = () => el().querySelectorAll('textarea').forEach(t => { const k = t.dataset.k, all = t.value.split('\n').filter(l => l.trim()).length, ok = Custom.read[k](t.value).length; el().querySelector(`[data-n="${t.id}"]`).textContent = all ? `${ok} ready${NEED[k] > ok ? `, ${NEED[k] - ok} more and it goes in the game` : ''}${ok < all ? `. ${why(k, t.value)}` : ''}` : ''; });
  // ---- photos: shrunk on this device before anything is stored
  const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function shrink(file) {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); }), im = await pic(url), W = im.naturalWidth || 640, H = im.naturalHeight || 480, c = document.createElement('canvas'), x = c.getContext('2d');
    for (const [side, q] of [[640, .8], [640, .68], [640, .55], [520, .55], [400, .5], [320, .4]]) { const k = Math.min(1, side / Math.max(W, H)); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); const o = c.toDataURL('image/jpeg', q); if (o.length < 88000) return o; }
    throw Error('too big');
  }
  async function addFiles(files) {
    const m = t => { const e = $('[data-pm]', el()); if (e) { e.textContent = t; e.hidden = !t; } }; let bad = 0, n = 0, full = 0;
    for (const f of files) { m(`Adding ${++n} of ${files.length}...`); if (Custom.album.all.length >= Custom.album.max) { full = files.length - n + 1; break; } try { await Custom.album.add(await shrink(f)); } catch (e) { bad++; } }
    m([full ? `That is ${Custom.album.max} photos, the most it can hold. ${full} left out.` : '', bad ? `${bad} could not be opened. Try a screenshot of ${bad > 1 ? 'them' : 'it'}.` : ''].filter(Boolean).join(' '));
    const e = [...el().querySelectorAll('[data-photo]')].find(i => !i.value); if (e && n) e.closest('.shot').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function shots() { // adds and removes tiles in place, so a box being typed in is never rebuilt
    const box = $('[data-shots]', el()); if (!box) return; const all = Custom.album.all, ids = new Set(all.map(v => v.id));
    [...box.children].forEach(e => ids.has(e.dataset.shot) || e.remove());
    all.forEach((v, i) => {
      let e = [...box.children].find(x => x.dataset.shot === v.id);
      if (!e) { e = document.createElement('div'); e.className = 'shot'; e.dataset.shot = v.id; const im = document.createElement('img'); im.alt = ''; im.src = v.src; const t = document.createElement('input'); t.dataset.photo = v.id; t.maxLength = 40; t.autocomplete = 'off'; t.placeholder = 'Who or what is it?'; t.setAttribute('aria-label', 'Who or what is in this photo?'); const b = document.createElement('button'); b.className = 'b sm'; b.dataset.drop = v.id; b.textContent = 'Remove'; e.append(im, t, b); }
      const t = e.querySelector('input'); if (t !== document.activeElement && t.value !== v.a) t.value = v.a; if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
    });
    const ok = Custom.photos().length, n = $('[data-pn]', el()), no = all.length - ok; n.textContent = all.length ? `${ok} ready${ok < 8 ? `, ${8 - ok} more and they go in the game` : ''}${no ? `. ${no} still need${no > 1 ? '' : 's'} an answer` : ''}` : '';
  }
  // The phone's own prompt is hidden behind this page, so say so when the TV is waiting.
  function turn() { const e = $('[data-turn]', el()); if (!e) return; const p = $('#pad'); e.hidden = !(document.body.classList.contains('phone') && !p.querySelector('.k-me') && p.querySelector('[data-i], [data-hold], [data-say], [data-key]')); }
  setInterval(() => { if (el() && el().classList.contains('on')) turn(); }, 600);
  function draw() {
    const d = Custom.data, p = d.pl[tab];
    el().innerHTML = `<header><h1>Make it ours</h1><small data-save role="status"></small><button class="b" data-close>Done</button><p data-turn hidden><b>The game is waiting for you</b><button class="b sm" data-close>Go play</button></p></header><nav>${ALL.map(i => `<button class="b sm ${tab === i ? 'on' : ''}" style="--c:${COL[i]}" data-tab="${i}">${esc(d.pl[i].n || 'Player ' + (i + 1))}</button>`).join('')}<button class="b sm ${tab === 4 ? 'on' : ''}" data-tab="4">Everybody</button></nav><div class="form">` + (tab < 4
      ? `<label for="e-n"><b>Name</b></label><input id="e-n" maxlength="12" value="${esc(p.n)}" autocomplete="off">
         <b>Character</b><div class="cast">${Art.chars.map(c => `<button data-pick="${c.id}" class="${(p.c || G.pl[tab].c) === c.id ? 'on' : ''}" aria-label="${esc(c.name)}">${Art.char(c.id, 'happy', COL[tab])}</button>`).join('')}</div>
         ${area('e-a', 'Quiz questions about them', 'One per line, right answer first: What is their coffee order? | Iced latte | Black | Tea | Hot chocolate. Three or more give them their own column on the big board.', p.about, 'about')}
         <label for="e-t"><b>Their turf war topic</b><span>What do they know better than anybody?</span></label><input id="e-t" maxlength="18" value="${esc(p.takeName)}" autocomplete="off">
         ${area('e-i', 'Clues for that topic', 'One per line: clue = answer. 8 at least, 16 is better. Emoji work well.', p.take, 'take')}`
      : `<label for="e-p"><b>Our photos</b> <em data-pn></em><span>Friends, pets, that one haircut. Add a picture, say who or what it is, and it goes up on the TV in the floor duels. 8 or more with answers and they become a topic in Turf war. They stay on the TV, not on the internet.</span></label><label class="b" for="e-p" data-add>Add photos</label><input type="file" id="e-p" accept="image/*" multiple><p data-pm role="status" hidden></p><div class="shots" data-shots></div>`
        + area('e-act', 'Things to act out', 'One per line. Inside jokes welcome.', d.act, 'act') + area('e-draw', 'Things to draw', 'One per line.', d.draw, 'draw') + area('e-likely', 'Who is most likely to...', 'One per line, just the ending: cry at a car commercial.', d.likely, 'likely')
        + area('e-know', 'How well do you know them', 'One per line, {n} is the person: What does {n} order first? | Fries | Wings | Salad | Dessert', d.know, 'know') + area('e-wrote', 'Fill in the blank', 'One prompt per line. Everybody types an answer, then you guess who wrote what.', d.wrote, 'wrote') + area('e-lucky', 'Dares for the lucky squares', 'One per line. Use {me}, {partner} and {rival}.', d.lucky, 'lucky') + area('e-pun', 'Punishments for the wheel', 'One per line, a short name first: The horse: Text your mom "we need to talk about the horse." You can\'t explain for 10 minutes.', d.pun, 'pun') + CREDITS) + '</div>';
    count(); shots(); turn(); if (tab === 4) Custom.album.want();
  }
  const ID = { 'e-n': ['n'], 'e-a': ['about'], 'e-t': ['takeName'], 'e-i': ['take'], 'e-act': 'act', 'e-draw': 'draw', 'e-likely': 'likely', 'e-know': 'know', 'e-wrote': 'wrote', 'e-lucky': 'lucky', 'e-pun': 'pun' };
  addEventListener('DOMContentLoaded', () => {
    el().addEventListener('change', e => { if (e.target.id !== 'e-p') return; const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); });
    Custom.album.on(shots);
    el().addEventListener('input', e => { if (e.target.dataset.photo) { Custom.album.name(e.target.dataset.photo, e.target.value); shots(); const s = $('[data-save]', el()); if (s) s.textContent = 'Saving...'; return; } const t = e.target, k = ID[t.id]; if (!k) return; const o = Array.isArray(k) ? Custom.data.pl[tab] : Custom.data, f = [].concat(k)[0]; o[f] = Custom.merge(t.shown ?? t.defaultValue, t.value, o[f], t.tagName === 'TEXTAREA'); t.shown = t.value; Custom.save(); count(); const s = $('[data-save]', el()); if (s) s.textContent = 'Saving...'; });
    el().addEventListener('focusout', e => { if (e.target.dataset.photo) Custom.album.name(e.target.dataset.photo, e.target.value, 1); setTimeout(() => Editor.refresh()); });
    el().addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.drop) { if (b.dataset.sure) return Custom.album.drop(b.dataset.drop); b.dataset.sure = 1; b.textContent = 'Sure?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Remove'; }, 3000); return; } if (b.dataset.tab) { tab = +b.dataset.tab; draw(); el().scrollTop = 0; } else if (b.dataset.pick) { Custom.data.pl[tab].c = b.dataset.pick; Custom.save(); draw(); } else if ('close' in b.dataset) { el().classList.remove('on'); applyCustom(); } });
    addEventListener('pagehide', () => Custom.flush()); document.addEventListener('visibilitychange', () => document.hidden && Custom.flush());
    Custom.onState = s => { const e = $('[data-save]', el()); if (e) e.textContent = s; };
  });
  return { open() { draw(); el().classList.add('on'); }, get shown() { return el().classList.contains('on'); }, refresh() { // somebody else's edits show up in every box except the one being typed in
    if (!this.shown) return; for (const id in ID) { const t = $('#' + id), k = ID[id]; if (!t || t === document.activeElement) continue; const v = Array.isArray(k) ? Custom.data.pl[tab][k[0]] : Custom.data[k]; if (t.value !== v) t.value = v; t.shown = v; }
    ALL.forEach(i => { const b = $(`[data-tab="${i}"]`, el()); if (b) b.textContent = Custom.data.pl[i].n || 'Player ' + (i + 1); }); count(); } };
})();
function applyCustom() { // names and characters from storage into the running game
  const d = Custom.data; G.pl.forEach((p, i) => { p.n = d.pl[i].n.trim() || 'Player ' + (i + 1); if (d.pl.some((o, j) => j < i && o.n.trim() && o.n.trim().toLowerCase() === p.n.toLowerCase())) p.n = p.n.slice(0, 10).trim() + ' ' + (i + 1); if (Art.chars.some(c => c.id === d.pl[i].c)) p.c = d.pl[i].c; });
  if (Stage.ready) { Stage.cast(G.pl); hud(); }
}
