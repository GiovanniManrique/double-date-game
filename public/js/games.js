// The mini games. Each run() resolves to points per player [a, b, c, d]; `team` games pay couples, the rest pay places.
const who = (p, mood, extra = '') => `<div class="pp" data-pp="${p}" style="--c:${COL[p]}">${Art.char(G.pl[p].c, mood || 'idle', COL[p])}<b>${esc(nm(p))}</b>${extra}</div>`;
const facesRow = (mood, extra = () => '') => `<div class="faces">${ALL.map(p => who(p, mood, extra(p))).join('')}</div>`;
const lock = p => { const e = $(`[data-pp="${p}"]`); if (e) e.classList.add('locked'); };
const score2 = s => `<div class="score2">${[0, 1].map(c => `<div class="team t${c}"><span>${esc(cn(c))}</span><b data-sc="${c}">${s[c]}</b></div>`).join('')}</div>`;
const setScore = (c, v) => { const e = $(`[data-sc="${c}"]`); if (e) { e.textContent = v; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } };
const personal = p => Custom.person(p);

const strip = pts => `<div class="strip">${ALL.map(p => `<span style="--c:${COL[p]}">${esc(nm(p))}<b>${pts[p]}</b></span>`).join('')}</div>`;
const restrip = pts => { const e = $('#scene .strip'); if (e) e.outerHTML = strip(pts); };
const names = ps => ps.length === 4 ? 'Everybody' : ps.length < 3 ? ps.map(nm).join(' and ') : `${ps.slice(0, -1).map(nm).join(', ')} and ${nm(ps[ps.length - 1])}`;
const passing = () => pads.length === 1 && pads[0].seats.length > 2 || !pads.length; // one device for (nearly) everybody
const chip = (w, cls) => { const g = $('[data-got]'); if (g) g.insertAdjacentHTML('beforeend', `<span class="${cls}">${esc(w)}</span>`); return g && g.lastElementChild; };
// one prompt with a time limit; resolves to null when the time is up
const askIn = (p, v, sec) => hold(res => { let stop = null; show(p, v, (_, a, x) => { if (a !== 'ok') return; stop && stop(); clearViews(); res(x); }); stop = timer(sec, () => { clearViews(); res(null); }); });

// ---------- one performer, one guesser, one minute ----------
async function performance_(o) {
  const s = [0, 0];
  for (const p of [0, 2, 1, 3]) {
    const g = partner(p), t = couple(p), heard = !o.ban || !pads.some(d => d.seats.includes(p) && rivals(p).every(r => d.seats.includes(r))), rule = heard ? o.rule : 'The forbidden words are off limits, and so is any part of the answer. One rival reads along over your shoulder.';
    scene(`${score2(s)}<div class="vs">${who(p, 'happy', `<small>${o.does}</small>`)}<span class="arrow">${Art.icon('play')}</span>${who(g, 'wow', '<small>guesses</small>')}</div><h1>${tag(p)}, ${o.go}</h1><p class="lead">${rule}</p>`, o.bg);
    await ask([p], { k: 'btn', s: 1, t: 'You have ' + o.secs + ' seconds. ' + o.phone, u: heard ? '' : 'If a forbidden word slips out, the rival reading along taps Buzz.', b: 'Start the clock' });
    let n = 0; Snd.music('think');
    scene(`${score2(s)}<div class="live"><div class="clock">${o.secs}</div><div class="mid">${who(p, 'happy')}</div><div class="count"><b data-n>0</b><span>right</span></div></div><div class="got" data-got></div><p class="lead" data-short>${o.short}</p>`, o.bg);
    await hold(done => {
      let word = null, open = 1, buzz = 3, since = 0, prev = null; // open: 1 playing, 2 one last answer, 0 closed
      const total = d => { n += d; $('[data-n]').textContent = n; };
      const close = () => { if (!open) return; open = 0; clearViews(); if (word) chip(o.word(word), 'n'); done(); };
      const end = () => { if (open !== 1) return; open = 2; stop(); Snd.play('timeup'); if (o.ban) clearViews(rivals(p)); $('[data-short]').textContent = 'Time!'; later(700, close); };
      const mark = ok => { prev = { e: chip(o.word(word), ok ? 'y' : 'n'), ok }; Snd.play(ok ? 'right' : 'whoosh'); if (ok) total(1); word = null; open === 2 ? close() : next(); };
      const listen = () => {
        if (!o.ban || open !== 1) return; if (buzz < 1) return clearViews(rivals(p));
        show(rivals(p), { w: o.word(word), x: word[1], s: 0, z: 1, j: 1, k: 'word', t: 'Catch a forbidden word!', u: `${buzz} ${buzz > 1 ? 'buzzes' : 'buzz'} left`, b: ['Buzz! They said it'] }, (_, a) => {
          if (a !== 'ok' || open !== 1) return;
          if (clock - since < 1500 && prev && prev.buzzed) return listen(); // both rivals heard the same slip
          buzz--; Snd.play('wrong'); $('[data-short]').textContent = 'Buzz! That was a forbidden word.';
          if (clock - since < 1500 && prev && prev.ok) { prev.ok = false; prev.buzzed = true; prev.e.className = 'n bz'; total(-1); return listen(); } // the slip was on the word before
          prev = { e: chip(o.word(word), 'n bz'), buzzed: true }; next();
        });
      };
      const next = () => {
        if (!open) return; word = deal(o.deck, 1)[0]; since = clock; clearViews();
        show(p, { w: o.word(word), x: o.ban && word[1], s: 1, g: 1, k: 'word', t: o.top, b: ['Got it', 'Skip'] }, (_, a, v) => a === 'ok' && open && word && mark(!v)); listen();
      };
      const stop = timer(o.secs, end); next();
    });
    s[t] += n; setScore(t, s[t]); Snd.music('party');
    await verdict(`${nm(g)} got ${n}`);
  }
  return [s[0], s[0], s[1], s[1]];
}

// ---------- drawing ----------
async function drawing() {
  const s = [0, 0];
  for (const p of [0, 2, 1, 3]) {
    const g = partner(p), t = couple(p); let n = 0;
    scene(`${score2(s)}<div class="vs">${who(p, 'happy', '<small>draws</small>')}<span class="arrow">${Art.icon('pen')}</span>${who(g, 'wow', '<small>guesses</small>')}</div><h1>${tag(p)}, grab the pen</h1><p class="lead">No letters, no numbers, no talking. ${esc(nm(g))} shouts guesses.</p>`, 'sand');
    await ask([p], { k: 'btn', s: 1, t: 'You have 75 seconds. Draw as many as you can.', b: 'Start drawing' });
    Snd.music('think');
    scene(`<div class="studio"><div class="side">${who(p, 'happy')}<div class="clock">75</div><div class="count"><b data-n>0</b><span>right</span></div></div><div class="paper"><canvas width="900" height="675"></canvas></div></div><div class="got" data-got></div>`, 'sand tight');
    const board = easel($('.paper canvas'));
    await hold(done => {
      let open = 1, w = null;
      const close = () => { if (!open) return; open = 0; clearViews(); if (w) chip(w, 'n'); done(); };
      const end = () => { if (open !== 1) return; open = 2; stop(); Snd.play('timeup'); later(700, close); };
      const next = () => {
        if (!open) return; w = deal('draw', 1)[0]; clearViews(); board.clear();
        show(p, { k: 'draw', w, s: 1, b: ['Got it', 'Skip'] }, (_, a, v) => {
          if (a === 'ink') board.ink(v); else if (a === 'undo') board.undo(); else if (a === 'clear') board.clear();
          else if (a === 'ok' && open) { if (!v) { n++; $('[data-n]').textContent = n; } Snd.play(v ? 'whoosh' : 'right'); chip(w, v ? 'n' : 'y'); w = null; open === 2 ? close() : next(); }
        });
      };
      const stop = timer(75, end); next();
    });
    board.end(); s[t] += n; Snd.music('party');
    await verdict(`${nm(g)} got ${n}`);
  }
  return [s[0], s[0], s[1], s[1]];
}

// ---------- quiz questions: nothing is asked twice in one night ----------
const asked = q => { const d = G.decks; d.asked = (d.asked || []).concat(q).slice(-160); };
const usedQ = q => (G.decks.asked || []).includes(q);
const fresh = clues => { const f = clues.filter(c => !usedQ(c[0])); return f.length ? f : clues; };
// one question of middling difficulty, for the island duels
function pickClue(not = []) {
  const mid = c => c.clues.slice(1, -1), all = CONTENT.board.filter(c => !not.includes(c.name)), left = l => l.flatMap(c => mid(c).filter(x => !usedQ(x[0])));
  let pool = left(all.filter(c => c.top)); if (!pool.length || Math.random() < .35) pool = left(all).length ? left(all) : pool; if (!pool.length) pool = all.flatMap(mid);
  const q = pool[rnd(pool.length)]; asked(q[0]); return q;
}
// three clues from a topic, easy to hard, new ones first
function three(clues) {
  const f = shuffle(clues.filter(c => !usedQ(c[0]))), old = shuffle(clues.filter(c => usedQ(c[0]))), take = f.concat(old).slice(0, 3);
  return clues.filter(c => take.includes(c));
}

// ---------- wagers, after JParty: a hidden square for one, and a last question for everybody ----------
const stakes = n => { const m = Math.max(500, n); return [...new Set([100, Math.round(m / 200) * 100, m])]; };
const quizCard = (kick, q, opts, foot) => `<p class="kick">${kick}</p><h1 class="clue">${esc(q)}</h1><div class="answers">${opts.map((o, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i>${esc(o)}</div>`).join('')}</div>${foot}`;
async function jackpot(p, col, q, right, opts, pts) {
  scene(`<div class="big pop">${Art.icon('star')}</div><h1>Hidden jackpot, but personal!</h1><p class="lead">${esc(cn(1 - couple(p)))} pick one photo from ${tag(p)}'s camera roll. Everybody gets to see it. Then ${esc(nm(p))} answers alone.</p>`, 'sun'); Snd.play('fanfare');
  await ask(rivals(p), { k: 'opts', t: `Pick one photo from ${nm(p)}'s camera roll and show everybody.`, u: 'Be cruel, but not that cruel.', o: ['Shown', 'Skip the photo'] });
  scene(`<div class="big pop">${Art.icon('star')}</div><h1>${tag(p)}, how much are you betting?</h1><p class="lead">The topic is ${esc(col.name)}. <span class="clock in">30</span></p>`, 'sun');
  const s = stakes(pts[p]), bet = s[(await askIn(p, { k: 'opts', t: 'How much do you bet?', u: `You have ${pts[p]} points.`, o: s.map(String) }, 30)) ?? 0];
  scene(quizCard(`${esc(nm(p))} bets ${bet}`, q, opts, `<p class="lead" data-say><span class="clock in">30</span></p>${strip(pts)}`), 'sun'); Snd.music('think');
  const v = await askIn(p, { k: 'opts', t: q, o: opts }, 30), ok = v != null && opts[v] === right; Snd.music('party'); $(`[data-o="${opts.indexOf(right)}"]`).classList.add('right'); if (!ok && v != null) $(`[data-o="${v}"]`).classList.add('wrong');
  pts[p] += ok ? bet : -bet; restrip(pts); Snd.play(ok ? 'right' : 'wrong'); if (ok) Confetti(90); $('[data-say]').innerHTML = `${v == null ? 'Too slow. ' : ''}${tag(p)} ${ok ? 'wins' : 'loses'} ${bet}!`; await cont('Next', '', 7000); return ok;
}
async function lastCall(cat, pts) {
  const f = fresh(cat.clues), [q, right, ...bad] = f[Math.floor(f.length / 2)], opts = shuffle([right, ...bad]); asked(q);
  scene(`<p class="kick">Last question, everybody plays</p><h1>The topic is ${esc(cat.name)}</h1><p class="lead">Bet in secret. Right wins your bet, wrong loses it.${passing() ? '' : ' <span class="clock in">40</span>'}</p>${facesRow('wow', p => `<small>${pts[p]} points</small>`)}`, 'coral'); Snd.play('fanfare');
  const slow = passing() ? 0 : 40, run = () => slow ? timer(slow, () => {}) : () => {}, ms = slow ? slow * 1000 + 400 : 0; let stop = run(); // no clock while one phone goes around
  const bet = await askEach(ALL, p => ({ k: 'opts', s: 1, t: `Topic: ${cat.name}. Your bet?`, u: `You have ${pts[p]} points.`, o: ['Nothing', ...stakes(pts[p]).map(String)] }), { each: lock, ms }), won = ALL.map(p => bet[p] ? stakes(pts[p])[bet[p] - 1] : 0); stop();
  scene(quizCard(`${esc(cat.name)}${slow ? ` <span class="clock in">${slow}</span>` : ''}`, q, opts, facesRow('idle')), 'coral'); Snd.music('think'); stop = run();
  const a = await askEach(ALL, () => ({ k: 'opts', s: 1, t: q, o: opts }), { each: lock, ms }); stop(); Snd.music('party'); Snd.play('drum'); await wait(1200); $(`[data-o="${opts.indexOf(right)}"]`).classList.add('right'); Snd.play('reveal');
  ALL.forEach(p => { const ok = opts[a[p]] === right, e = $(`[data-pp="${p}"]`); pts[p] += ok ? won[p] : -won[p]; e.classList.remove('locked'); e.classList.add(ok ? 'yes' : 'no'); e.insertAdjacentHTML('beforeend', `<small>${won[p] ? `${ok ? '+' : '-'}${won[p]} = ${pts[p]}` : `no bet, ${pts[p]}`}</small>`); });
  await cont('See the results', '');
}

// ---------- the quiz board ----------
async function quizBoard() {
  const VAL = [100, 200, 300], pts = [0, 0, 0, 0], left = new Set(), moms = [1, 1]; G.funny = G.funny || [0, 0, 0, 0];
  const mine = shuffle(ALL.filter(p => personal(p).about.length >= 3)).map(p => ({ name: 'All about ' + nm(p), who: p, clues: three(personal(p).about) }));
  G.decks.cats = G.decks.cats || []; const open = () => { const l = shuffle(CONTENT.board.filter(c => !G.decks.cats.includes(c.name))); return [...l.filter(c => c.top), ...l.filter(c => !c.top)]; };
  let pool = open(); if (pool.length < 6) { G.decks.cats = []; pool = open(); }
  const rest = pool.slice(0, Math.max(1, 5 - mine.length)), last = pool[rest.length]; G.decks.cats.push(...rest.map(c => c.name), last.name);
  const cols = shuffle([...mine, ...rest.map(c => ({ name: c.name, clues: three(c.clues) }))]).slice(0, 5), cells = cols.length * 3;
  for (let j = 0; j < cells; j++) left.add(j);
  const free = [...left].filter(j => cols[Math.floor(j / 3)].who == null), keep = G.playing && G.rounds < 6 ? 5 : 0; let twin = free[rnd(free.length)], boss = ALL.slice().sort((a, b) => G.pl[a].$ - G.pl[b].$)[0], first = true;
  while (left.size > keep) {
    scene(`<div class="qgrid">${cols.map(c => `<h3 class="${c.name.length > 22 ? 'long' : ''}">${esc(c.name)}</h3>`).join('')}${VAL.map((v, y) => cols.map((_, x) => `<div class="${left.has(x * 3 + y) ? '' : 'gone'}">${v}</div>`).join('')).join('')}</div>${strip(pts)}<p class="lead">${tag(boss)} picks a square.${first ? ' The choices only appear after somebody buzzes.' : keep && left.size - keep < 4 ? ` ${left.size - keep} left to play.` : ''}</p>`, 'deep tight'); first = false;
    const { v: j } = await ask([boss], { k: 'grid', t: 'Pick a square', h: cols.map(c => c.who == null ? c.name : nm(c.who)), r: VAL, off: [...Array(cells)].map((_, i) => left.has(i) ? '0' : '1').join('') });
    if (!left.delete(j)) continue;
    const col = cols[Math.floor(j / 3)], [q, right, ...wrong] = col.clues[j % 3], val = VAL[j % 3]; let opts = shuffle([right, ...wrong]), can = ALL.filter(p => p !== col.who), solved = null; asked(q);
    if (j === twin) { await jackpot(boss, col, q, right, opts, pts); continue; }
    scene(`<p class="kick">${esc(col.name)} for ${val}</p><h1 class="clue">${esc(q)}</h1><div class="answers hide">${opts.map((o, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i>${esc(o)}</div>`).join('')}</div><p class="lead" data-say>${col.who != null ? `${esc(nm(col.who))} sits this one out.` : 'Read it out loud...'}</p>${strip(pts)}`, 'deep');
    await wait(1300 + q.length * 38);
    while (can.length && solved == null && opts.filter(Boolean).length > 1) {
      $('[data-say]').innerHTML = 'Buzz!'; Snd.play('drum');
      const p = await race(can, 'BUZZ', 12000); if (p == null) break;
      Snd.play('buzz'); $('.answers').classList.remove('hide'); $('[data-say]').innerHTML = `${tag(p)}, what is it? <span class="clock in">12</span>`;
      const pick = await hold(res => {
        let stop; const put = () => show(p, { k: 'opts', t: q, o: opts.map(o => o || '×'), x: moms[couple(p)] ? ['Phone a mom (60 seconds)'] : undefined }, (_, a, v) => {
          if (a !== 'ok') return; stop();
          if (v === 4) { moms[couple(p)] = 0; Snd.play('lucky'); $('[data-say]').innerHTML = `${tag(p)} is calling a mom... <span class="clock in">60</span>`; clearViews(); put(); stop = timer(60, late); return; }
          clearViews(); res(v);
        }), late = () => { clearViews(); res(-1); }; put(); stop = timer(12, late);
      });
      const e = $(`[data-o="${pick}"]`);
      if (opts[pick] === right) { solved = p; pts[p] += val; boss = p; e.classList.add('right'); restrip(pts); Snd.play('right'); Confetti(50, [COL[p], '#fff', '#ffc233']); $('[data-say]').innerHTML = `${tag(p)} gets ${val}!`; }
      else {
        const said = opts[pick]; pts[p] -= val; restrip(pts); Snd.play('wrong'); if (e) { e.classList.add('wrong'); opts[pick] = ''; } can = can.filter(x => x !== p); $('[data-say]').innerHTML = said ? `Nope. ${tag(p)} loses ${val}.` : `Too slow. ${tag(p)} loses ${val}.`;
        // Confidently Wrong: a wrong answer that gets a laugh costs nothing
        const laugh = said && await hold(res => { const off = later(3500, () => { clearViews(); res(false); }); show(rivals(p), { k: 'btn', t: `${nm(p)} said "${said}"`, u: `${rivals(p).map(nm).join(' and ')}, if that made you laugh, tap. They keep their points.`, b: 'That was funny' }, (_, a) => { if (a === 'ok') { off(); clearViews(); res(true); } }); });
        if (laugh) { pts[p] += val; G.funny[p]++; restrip(pts); Snd.play('lucky'); $('[data-say]').innerHTML = `Confidently wrong! ${tag(p)} keeps the points.`; await wait(1500); } else if (!said) await wait(1500);
      }
    }
    if (solved == null) { $('.answers').classList.remove('hide'); const i = opts.indexOf(right); $(`[data-o="${i}"]`).classList.add('right'); $('[data-say]').textContent = 'Nobody got it.'; }
    await cont('Next', '', 7000);
  }
  await lastCall(last, pts);
  return pts;
}

// ---------- picture topics for the territory duel; only the TV needs them ----------
const PIC_IDS = ['guy', 'bald', 'dogs', 'gas', 'food', 'mugs', 'jobs', 'hit', 'tools', 'shoes', 'purse', 'logos']; let picsJob = null;
const loadPics = () => picsJob = picsJob || Promise.race([Promise.all(PIC_IDS.map(id => new Promise(r => { const s = document.createElement('script'); s.src = `data/pics/${id}.js`; s.onload = s.onerror = r; document.head.append(s); }))), new Promise(r => setTimeout(r, 9000))]);
{ const t = setInterval(() => { if (typeof role !== 'undefined' && role === 'tv') { clearInterval(t); setTimeout(loadPics, 6000); } }, 3000); }
const svgURL = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(/xmlns=/.test(s) ? s : s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
const picTopic = t => ({ key: t.id, name: t.name, items: t.cards.map(c => [c.h || '', c.a, c.ok, () => c.src || (c.src = svgURL(c.s))]) });
function topics() { // two per player: their own first, then pictures, then a few word ones
  const d = G.decks, out = [], n = 8; d.pics = d.pics || []; d.turf = d.turf || [];
  const snaps = typeof Custom.photos === 'function' ? Custom.photos() || [] : [], own = ALL.map(p => { const t = personal(p).take; return t && t.items.length >= 8 ? { ...t, of: p } : null; });
  let need = n - own.filter(Boolean).length; const pool = []; if (snaps.length >= 8) pool.push({ name: 'Our photos', items: snaps.map(x => ['', x.a, '', () => x.src]) });
  const all = window.PICS || []; let left = all.filter(t => !d.pics.includes(t.id)); if (left.length < Math.min(all.length, need, 6)) { d.pics = []; left = left.concat(shuffle(all.filter(t => !left.includes(t))).slice(0, 6 - left.length)); }
  pool.push(...shuffle(left).slice(0, Math.max(0, Math.min(need, 7) - pool.length)).map(picTopic));
  let words = CONTENT.takeover.filter(t => !d.turf.includes(t.name)); if (words.length < need - pool.length) { d.turf = []; words = CONTENT.takeover; }
  pool.push(...shuffle(words).slice(0, need - pool.length)); const mix = shuffle(pool);
  ALL.forEach(p => out.push(own[p] || mix.pop(), mix.pop())); return out;
}

// ---------- the territory duel ----------
async function takeover() {
  await until(loadPics());
  const N = 4, SECS = 45, own = [], cat = [], cats = topics(), deck = cats.map(c => shuffle(c.items)), at = cats.map(() => 0), spent = [0, 0, 0, 0]; let back = false;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (x > 1 ? 2 : 0) + (y > 1 ? 1 : 0); own.push(p); cat.push(p * 2 + ((x + y) % 2)); }
  const near = i => { const x = i % N, y = (i - x) / N, o = []; if (x) o.push(i - 1); if (x < N - 1) o.push(i + 1); if (y) o.push(i - N); if (y < N - 1) o.push(i + N); return o; };
  const far = (i, j) => Math.abs(i % N - j % N) + Math.abs((i >> 2) - (j >> 2)), has = p => own.filter(o => o === p).length;
  const grid = (hot = [], lit = -1) => `<div class="turf">${own.map((p, i) => `<div style="--c:${COL[p]}" class="${hot.includes(i) ? 'hot' : ''}${lit === i ? ' lit' : ''}">${hot.includes(i) ? `<i>${'ABCDEFGHIJKLMNOP'[hot.indexOf(i)]}</i>` : ''}${Art.char(G.pl[p].c, 'idle', COL[p])}<b class="${cats[cat[i]].name.length > 15 ? 'long' : ''}">${esc(cats[cat[i]].name)}</b></div>`).join('')}</div>`;
  const tally = () => strip(ALL.map(has));
  const order = [0, 2, 1, 3], fights = G.playing && G.rounds < 6 ? 4 : 6; let late = [];
  for (let f = 0; f < fights; f++) {
    if (f === 4) late = shuffle(ALL).sort((x, y) => has(x) - has(y)).slice(0, 2);
    const a = f < 4 ? order[f] : late[f - 4], us = i => couple(own[i]) === couple(a);
    const hot = own.map((_, i) => i).filter(i => !us(i) && near(i).some(us)); if (!hot.length) break;
    scene(`<div class="turfwrap">${grid(hot)}<div class="side"><p class="kick">Duel ${f + 1} of ${fights}</p><h1>${tag(a)}, pick a square to attack</h1><p class="lead">Win and you take it. Lose and they take ${has(a) ? 'your closest square' : 'nothing, you have nothing left'}.</p>${tally()}</div></div>`, 'sea tight');
    const { v } = await ask([a], { k: 'opts', t: 'Attack which square?', o: hot.map((i, n) => `${'ABCDEFGHIJKLMNOP'[n]}. ${cats[cat[i]].name} (${nm(own[i])})`) });
    const tile = hot[v] ?? hot[0], d = own[tile], c = cat[tile], C = cats[c], judges = [partner(a), partner(d)], pic = typeof C.items[0][3] === 'function', other = x => x === a ? d : a;
    const same = judges.every(p => !claimed(p)) || pads.some(x => judges.every(p => x.seats.includes(p))); // both judges on one screen
    const mem = C.key ? G.decks.pics : G.decks.turf, id = C.key || C.name; if (C.of == null && !mem.includes(id)) mem.push(id);
    scene(`<p class="kick">${esc(C.name)}</p><div class="vs">${who(a, 'happy')}<span class="arrow">${Art.icon('bolt')}</span>${who(d, 'wow')}</div><h1>${tag(a)} against ${tag(d)}</h1><p class="lead">${pic ? 'Say what you see.' : 'Say the answer out loud.'} Right, and the clock jumps to your rival. A pass costs 3 seconds. ${tag(d)} goes first.</p><p class="lead">${tag(judges[0])} and ${tag(judges[1])} judge. Each judge can sabotage one rival, once a game.</p>`, 'sea');
    const go = { k: 'btn', s: same && !claimed(judges[0]) ? 0 : 1, j: 1, w2: same ? judges.map(nm).join(' and ') : undefined, t: same ? `${nm(judges[0])} and ${nm(judges[1])} judge` : 'You judge this one', u: same && !claimed(judges[0]) ? 'The answer stays hidden here. Judge by ear.' : `Your screen shows the answers, so hide it from ${nm(a)} and ${nm(d)}.`, b: same ? 'Start the duel' : 'Ready' };
    if (same) await ask(judges, go); else await askEach(judges, () => go); // on two phones both judges are ready before the clock starts
    const time = { [a]: SECS, [d]: SECS }; let turn = d; Snd.music('tense');
    const side = p => `<div class="dp" data-d="${p}" style="--c:${COL[p]}">${Art.char(G.pl[p].c, 'idle', COL[p])}<b>${esc(nm(p))}</b><span data-t="${p}">${SECS}</span></div>`;
    scene(`<div class="duel">${side(a)}<div class="dq${pic ? ' pics' : ''}"><div data-q></div><p data-last></p></div>${side(d)}</div>`, 'sea tight');
    const loser = await hold(done => {
      let open = true, cur, stop, since = -9999; const draw = p => { const e = $(`[data-t="${p}"]`); e.textContent = Math.max(0, Math.ceil(time[p])); e.classList.toggle('low', time[p] <= 5); };
      const lights = () => [a, d].forEach(p => $(`[data-d="${p}"]`).classList.toggle('now', p === turn));
      const end = () => { open = false; stop && stop(); clearViews(); Snd.play('timeup'); $('[data-last]').textContent = 'It was: ' + cur[1]; done(turn); };
      const ahead = k => { const x = deck[c][k % deck[c].length]; if (x && typeof x[3] === 'function') new Image().src = x[3](); };
      const put = () => {
        clearViews(); const foe = partner(other(turn)), base = { k: 'word', s: 1, j: 1, t: nm(turn) + (cur[0] && !pic ? ': ' + cur[0] : ', what is it?'), w: cur[1] }, also = p => cur[2] && claimed(p) ? { u: 'Also right: ' + cur[2] } : {};
        const act = map => (p, x, v) => {
          if (x !== 'ok' || !open) return; const what = map[v];
          if (what === 'sab') { spent[foe] = 1; Snd.play('lucky'); $('.duel').insertAdjacentHTML('beforeend', `<div class="sab pop">SABOTAGE! ${esc(nm(foe))} gets 5 seconds to distract ${esc(nm(turn))}. No touching.</div>`); const e = $('.sab:last-child'); later(5000, () => e && e.remove()); return put(); }
          if (clock - since < 700) return put(); // two judges, one answer
          $('[data-last]').textContent = (what === 'pass' ? 'It was: ' : '') + cur[1]; Snd.play(what === 'pass' ? 'wrong' : 'right');
          if (what === 'pass') { time[turn] -= 3; draw(turn); if (time[turn] <= 0) return end(); } else { turn = other(turn); document.querySelectorAll('.sab').forEach(e => e.remove()); } lights(); next();
        };
        const sab = spent[foe] ? [] : ['Sabotage'];
        if (same) show(judges, { ...base, ...also(judges[0]), b: ['Right', 'Pass', ...sab] }, act(['right', 'pass', 'sab']));
        else { show(partner(turn), { ...base, ...also(partner(turn)), b: ['Right', 'Pass'] }, act(['right', 'pass'])); show(foe, { ...base, ...also(foe), b: ['Right', ...sab] }, act(['right', 'sab'])); }
      };
      const next = () => {
        if (!open) return; const k = at[c]++, L = deck[c].length; if (k && k % L === 0) deck[c] = shuffle(deck[c]); cur = deck[c][k % L]; since = clock; const q = $('[data-q]');
        if (pic) { q.className = 'pic pop'; q.innerHTML = `<img alt="" src="${esc(cur[3]())}">${cur[0] ? `<small>${esc(cur[0])}</small>` : ''}`; ahead(k + 1); ahead(k + 2); }
        else { q.textContent = cur[0]; q.className = /\p{Extended_Pictographic}/u.test(cur[0]) ? 'emo pop' : 'pop'; } put();
      };
      const tick = () => { time[turn] -= .25; draw(turn); if (time[turn] <= 0) return end(); if (time[turn] <= 5 && time[turn] % 1 === 0) Snd.play('tick'); stop = later(250, tick); };
      lights(); next(); stop = later(250, tick);
    });
    const winner = other(loser); Snd.music('party'); await wait(1600); let lit = tile, line = '';
    if (winner === a) own[tile] = a; else { lit = own.map((o, i) => i).filter(i => own[i] === a).sort((x, y) => far(x, tile) - far(y, tile))[0] ?? -1; if (lit >= 0) own[lit] = d; else line = 'There was nothing left to take.'; }
    Snd.play('fanfare'); scene(`<div class="turfwrap">${grid([], lit)}<div class="side"><h1>${tag(winner)} ${line ? 'holds on' : 'takes a square!'}</h1>${line ? `<p class="lead">${line}</p>` : ''}${tally()}</div></div>`, 'sea tight'); Confetti(60, [COL[winner], '#fff']);
    await cont(f === fights - 1 && has(loser) ? 'See the results' : 'Next', '');
    if (!back && !has(loser)) { // Revenge: the first one wiped off the map comes back once
      back = true; const big = rivals(loser).sort((x, y) => has(y) - has(x))[0], i = own.map((_, i) => i).filter(i => own[i] === big).pop(); own[i] = loser; Snd.play('lucky');
      scene(`<div class="turfwrap">${grid([], i)}<div class="side"><p class="kick">First one off the map</p><h1>Revenge! ${tag(loser)} is back</h1><p class="lead">One square, straight from ${tag(big)}. It only works once.</p>${tally()}</div></div>`, 'coral tight'); await cont(f === fights - 1 ? 'See the results' : 'Next duel', '');
    }
  }
  return ALL.map(has);
}

// ---------- everybody answers in secret ----------
async function knowMe() {
  const pts = [0, 0, 0, 0];
  for (let p of shuffle(ALL).concat(shuffle(ALL)).slice(0, passing() ? 4 : 6)) {
    const q = deal('know', 1)[0], flat = x => ` ${x.toLowerCase().replace(/['’]s\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')} `, named = /\{\s*(n|name)\s*\}/i.test(q.q) ? [] : ALL.filter(x => flat(q.q).includes(flat(nm(x)))); if (named.length === 1) p = named[0]; // a question that names somebody is about them
    const text = q.q.replace(/\{\s*(n|name)\s*\}/gi, () => nm(p));
    scene(`<p class="kick">How well do you know ${esc(nm(p))}?</p><h1 class="clue">${esc(text)}</h1><div class="answers">${q.o.map((o, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i>${esc(o)}</div>`).join('')}</div>${facesRow('idle', x => x === p ? '<small>answers truthfully</small>' : '<small>guesses</small>')}<p class="lead">2 points for a match. ${esc(nm(p))} scores when ${esc(nm(partner(p)))} gets it.</p>${strip(pts)}`, 'coral');
    const a = await askEach(ALL, x => ({ k: 'opts', s: 1, t: x === p ? 'Be honest: ' + text : `What will ${nm(p)} say? ${text}`, o: q.o }), { each: lock });
    Snd.play('drum'); await wait(900); $(`[data-o="${a[p]}"]`).classList.add('right'); Snd.play('reveal'); const hit = ALL.filter(x => x !== p && a[x] === a[p]);
    hit.forEach(x => { pts[x] += 2; $(`[data-pp="${x}"]`).classList.add('yes'); }); if (hit.includes(partner(p))) pts[p] += 2; restrip(pts);
    ALL.filter(x => x !== p).forEach(x => $(`[data-pp="${x}"] small`).textContent = 'said ' + 'ABCD'[a[x]]);
    await verdict(hit.includes(partner(p)) ? `${nm(partner(p))} knows ${nm(p)}!` : `${nm(partner(p))} has some explaining to do.`);
  }
  return pts;
}
async function meld() {
  const s = [0, 0];
  for (const q of deal('meld', passing() ? 4 : 6)) {
    scene(`${score2(s)}<h1 class="clue">${esc(q.q)}</h1><div class="answers">${q.o.map((o, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i>${esc(o)}</div>`).join('')}</div>${facesRow('idle')}<p class="lead">Match your partner. No talking, no eyebrows.</p>`, 'mint');
    const a = await askEach(ALL, x => ({ k: 'opts', s: 1, t: q.q, u: 'Match ' + nm(partner(x)), o: q.o }), { each: lock });
    Snd.play('drum'); await wait(800); Snd.play('reveal');
    ALL.forEach(x => $(`[data-pp="${x}"]`).insertAdjacentHTML('beforeend', `<small>${esc(q.o[a[x]])}</small>`));
    [0, 1].forEach(c => { if (a[c * 2] === a[c * 2 + 1]) { s[c]++; setScore(c, s[c]); [c * 2, c * 2 + 1].forEach(x => $(`[data-pp="${x}"]`).classList.add('yes')); Snd.play('right'); } });
    const both = [0, 1].filter(c => a[c * 2] === a[c * 2 + 1]);
    await verdict(both.length === 2 ? 'Both couples match!' : both.length ? `${cn(both[0])} share a brain.` : 'Nobody matched. Awkward.');
  }
  return [s[0], s[0], s[1], s[1]];
}
const BLAME = ['No appeal.', 'The people have spoken.', 'Even they know it.', 'Case closed.', 'Say it with your chest.', 'Nobody is shocked.', 'There is video evidence.'];
async function likely() {
  const pts = [0, 0, 0, 0], end = shuffle(BLAME);
  for (const l of deal('likely', passing() ? 3 : 5)) {
    scene(`<p class="kick">Who is most likely to</p><h1 class="clue">${esc(l)}?</h1>${facesRow('wow')}<p class="lead">Vote in secret. The biggest vote scores 2, if both couples are in on it.</p>${strip(pts)}`, 'sun');
    const a = await askEach(ALL, () => ({ k: 'opts', s: 1, t: `Most likely to ${l}?`, o: ALL.map(nm) }), { each: lock });
    Snd.play('drum'); await wait(1000); Snd.play('reveal'); const n = ALL.map(x => a.filter(v => v === x).length), top = Math.max(...n), won = ALL.filter(x => n[x] === top), fair = won.filter(w => [0, 1].every(c => a[c * 2] === w || a[c * 2 + 1] === w));
    ALL.forEach(x => { const e = $(`[data-pp="${x}"]`); e.classList.remove('locked'); e.insertAdjacentHTML('beforeend', `<small>${n[x]} vote${n[x] === 1 ? '' : 's'}</small>`); if (n[x] === top) e.classList.add('yes'); });
    if (top > 1) ALL.forEach(x => { if (fair.includes(a[x])) pts[x] += 2; }); restrip(pts);
    await verdict(top < 2 ? 'A perfect split. No points.' : !fair.length ? 'Couples voting as a bloc. No points for that.' : won.length > 1 ? `${names(won)} tie. Nobody is surprised.` : `${nm(won[0])}. ${end.pop() || 'No appeal.'}`);
  }
  return pts;
}
async function closest() {
  const pts = [0, 0, 0, 0];
  for (const q of deal('closest', passing() ? 3 : 4)) {
    const y = !q.unit || /year/i.test(q.unit) ? 1 : 0, say = v => y ? String(v) : v.toLocaleString('en-US');
    scene(`<p class="kick">Closest number wins</p><h1 class="clue">${esc(q.q)}</h1>${facesRow('idle')}<p class="lead">Closest gets 3, second gets 1, and spot on gets 2 extra.</p>${strip(pts)}`, 'sea');
    const a = await askEach(ALL, () => ({ k: 'num', s: 1, t: q.q, u: q.unit, y }), { each: lock }), off = a.map(v => Math.abs(v - q.a)), ord = [...new Set(off)].sort((x, z) => x - z);
    ALL.forEach(x => $(`[data-pp="${x}"]`).insertAdjacentHTML('beforeend', `<small>${say(a[x])}</small>`)); Snd.play('drum'); await wait(1400);
    $('#scene h1').insertAdjacentHTML('afterend', `<div class="reveal pop">${say(q.a)} <small>${esc(q.unit || '')}</small></div>${q.note ? `<p class="lead note">${esc(q.note)}</p>` : ''}`); Snd.play('reveal');
    ALL.forEach(x => { const g = off[x] === ord[0] ? 3 + (off[x] === 0 ? 2 : 0) : off[x] === ord[1] ? 1 : 0; pts[x] += g; if (off[x] === ord[0]) $(`[data-pp="${x}"]`).classList.add('yes'); }); restrip(pts);
    const w = ALL.filter(x => off[x] === ord[0]); await verdict(w.length === 4 ? 'Everybody is exactly as wrong.' : names(w) + (off[w[0]] ? ' got closest' : ' got it exactly!'));
  }
  return pts;
}
async function sorting() {
  G.decks.sortp = G.decks.sortp || []; let ps = CONTENT.sort.filter(s => !G.decks.sortp.includes(s.a)); if (!ps.length) { G.decks.sortp = []; ps = CONTENT.sort; }
  const s = ps[rnd(ps.length)], pts = [0, 0, 0, 0], sec = passing() ? 12 : 7; G.decks.sortp.push(s.a);
  scene(`<h1>${esc(s.a)} or ${esc(s.b)}?</h1><p class="lead">${esc(s.ask)} You get ${sec} seconds each time.</p>${facesRow('wow')}`, 'grass'); await cont('Go', '');
  for (const [w, k] of shuffle(s.items).slice(0, 8)) {
    scene(`<div class="clock">${sec}</div><h1 class="clue huge pop">${esc(w)}</h1><div class="answers two"><div data-o="0">${esc(s.a)}</div><div data-o="1">${esc(s.b)}</div></div>${facesRow('idle')}${strip(pts)}`, 'grass');
    const stop = timer(sec, () => {}); const a = await askEach(ALL, () => ({ k: 'duo', t: w, o: [s.a, s.b] }), { each: lock, ms: sec * 1000 + 600 }); stop();
    $(`[data-o="${k}"]`).classList.add('right'); $(`[data-o="${1 - k}"]`).classList.add('dim'); Snd.play('reveal');
    ALL.forEach(x => { const e = $(`[data-pp="${x}"]`); e.classList.remove('locked'); if (a[x] === k) { pts[x]++; e.classList.add('yes'); } else e.classList.add('no'); }); restrip(pts); await wait(2300);
  }
  return pts;
}
async function potato() {
  const booms = [0, 0, 0, 0], order = [0, 2, 1, 3]; let i = rnd(4); const row = mood => `<div class="faces ring">${order.map(p => who(p, mood, `<small data-nx="${p}">${booms[p] ? '✹'.repeat(booms[p]) : ''}</small>`)).join('<span class="arrow">' + Art.icon('play') + '</span>')}</div>`;
  for (let r = 0; r < 4; r++) {
    const topic = deal('potato', 1)[0]; let boom = false;
    scene(`<p class="kick">Round ${r + 1} of 4</p><h1 class="clue">${esc(topic)}</h1><p class="lead">Name one out loud, then pass the bomb. No repeats. A bad answer can be sent back once. ${tag(order[i % 4])} starts.</p>${row('wow')}`, 'coral'); await cont('Light the fuse', '');
    scene(`<h1 class="clue">${esc(topic)}</h1><div class="bomb">${Art.emblem('potato')}</div>${row('idle')}<p class="lead" data-say></p>`, 'coral'); Snd.music('tense');
    const len = 16000 + Math.random() * 22000; let beat; const b = $('.bomb'), t0 = clock;
    await hold(done => {
      const tick = () => { Snd.play('tick'); b.classList.toggle('b2'); const u = (clock - t0) / len; beat = later(720 - 500 * u, tick); }; tick();
      later(len, () => { boom = true; beat && beat(); clearViews(); done(); });
      let can = false, redo = false, born = 0; // may this player refuse the bomb?
      const put = () => {
        const p = order[i % 4], from = order[(i + 3) % 4]; document.querySelectorAll('#scene .pp').forEach(e => e.classList.toggle('has', +e.dataset.pp === p));
        show(p, { k: 'btn', t: topic, u: 'Say one out loud first!', b: 'Pass the bomb', x: can ? [`${nm(from)}'s answer doesn't count!`] : undefined }, (_, a, v) => {
          if (a !== 'ok' || boom) return; if (clock - born < 500) return put(); born = clock; Snd.play('whoosh'); clearViews();
          if (v) { i += 3; can = false; redo = true; $('[data-say]').textContent = `Doesn't count! Back to ${nm(from)}.`; } else { i++; can = !redo; redo = false; $('[data-say]').textContent = `${nm(order[i % 4])} has it. ${nm(order[(i + 1) % 4])} is next.`; } put();
        });
      }; $('[data-say]').textContent = `${nm(order[i % 4])} has it. ${nm(order[(i + 1) % 4])} is next.`; put();
    });
    const p = order[i % 4]; booms[p]++; Snd.play('boom'); b.className = 'bomb gone'; const e = $(`[data-pp="${p}"]`); e.classList.remove('has'); e.classList.add('no'); $(`[data-nx="${p}"]`).textContent = '✹'.repeat(booms[p]); $('#scene').classList.add('shake'); Snd.music('party');
    await verdict(`Boom! ${nm(p)} was holding it.`);
  }
  return booms.map(l => 4 - l);
}
const arcade = id => async () => {
  const A = Arcade[id], pl = []; for (const p of ALL) pl.push({ name: nm(p), color: COL[p], couple: couple(p), img: await until(Stage.sprite(G.pl[p].c, p)) });
  noScene(); cap(''); document.body.classList.remove('hudon'); const g = A.create(pl); g.sound = n => Snd.play(n); Snd.music('arcade');
  let hit = false; ALL.forEach(p => show(p, { k: 'pad', b: A.label }, (_, a, x, lag) => { if (a === 'd') { hit = true; g.input(p, lag); } })); fitDock();
  const rank = await until(Stage.play(g)); clearViews(); document.body.classList.add('hudon'); Stage.board(); if (!hit) return null; // nobody even tried
  const pts = [0, 0, 0, 0]; rank.forEach((grp, i) => grp.forEach(p => { pts[p] = rank.length - i; })); return pts;
};

const GAMES = {
  phone: { name: 'Lost in translation', how: 'Draw a word, guess the drawing, draw the guess. Then see how badly it went wrong.', mins: 6, run: telephone },
  wrote: { name: 'Who wrote that?', how: 'Everybody types an answer. Guess who wrote each one, and score for fooling people.', mins: 5, run: whoWrote },
  spy: { name: 'Odd one out', how: 'Three of you get the same word. One gets something close. Give clues and find them.', mins: 5, run: oddOne },
  charades: { name: 'Silent treatment', how: 'Act it out without a sound. Your partner guesses as many as they can.', mins: 6, team: 1, run: () => performance_({ deck: 'act', secs: 60, does: 'acts', go: 'act it out', rule: 'No talking, no sounds, no pointing at things in the room.', short: 'No talking. No sounds.', phone: 'Act out as many as you can. Close enough counts.', top: 'Act this out', word: w => w, bg: 'coral' }) },
  taboo: { name: 'Don’t say it', how: 'Describe the word without the forbidden words. The other couple listens closely.', mins: 5, team: 1, run: () => performance_({ deck: 'taboo', secs: 50, ban: 1, does: 'describes', go: 'start talking', rule: 'Four words are forbidden, and so is any part of the answer. The rivals buzz if one slips out.', short: 'Four words are forbidden. The rivals are listening.', phone: 'Describe it without the forbidden words.', top: 'Describe', word: w => w[0], bg: 'mint' }) },
  hum: { name: 'Hum dinger', how: 'Hum the tune. No words. Your partner names the song.', mins: 4, team: 1, run: () => performance_({ deck: 'hum', secs: 40, does: 'hums', go: 'hum it', rule: 'Only humming. Dancing is allowed and encouraged.', short: 'Only humming!', phone: 'Hum as many songs as you can.', top: 'Hum this', word: w => w, bg: 'sun' }) },
  draw: { name: 'Bad artists', how: 'Draw on the phone and it shows up on the TV. Your partner shouts guesses.', mins: 6, team: 1, run: drawing },
  board: { name: 'The big board', how: 'Pick a square, hear the question, buzz first. The choices appear when you buzz. Wrong answers cost points, unless they are funny.', mins: 8, run: quizBoard },
  takeover: { name: 'Turf war', how: 'Attack a square and shout what is in the pictures before your clock runs out. The winner takes land.', mins: 9, run: takeover },
  potato: { name: 'Hot potato', how: 'Name something that fits, then pass the bomb before it blows.', mins: 3, run: potato },
  meld: { name: 'Same brain', how: 'You and your partner answer in secret. Match and you score.', mins: 2, team: 1, run: meld },
  know: { name: 'Know me or not', how: 'One of you answers honestly. Everybody else guesses what they said.', mins: 3, run: knowMe },
  likely: { name: 'Pointing fingers', how: 'Vote for the most likely person. Side with the crowd to score.', mins: 2, run: likely },
  closest: { name: 'Close enough', how: 'Every answer is a number. Closest guess wins.', mins: 2, run: closest },
  sort: { name: 'This or that', how: 'One strange word, two choices, no time to think.', mins: 2, run: sorting },
  rope: { mins: 1 }, mash: { mins: 1 }, stack: { mins: 1 }, ten: { mins: 1 }, quick: { mins: 1 }, sofa: { mins: 1, team: 1 }
};
for (const id of ['rope', 'mash', 'stack', 'ten', 'quick', 'sofa']) Object.assign(GAMES[id], { name: Arcade[id].name, how: Arcade[id].how, run: arcade(id), arcade: 1 });
