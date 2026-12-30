// A night on the island: rounds, turns, spaces, the shop, the crown and the ending.
let CROWN = 20; const ITEMS = {
  double: { name: 'Double dice', cost: 10, say: 'Roll two dice at once.' }, pick: { name: 'Pick your steps', cost: 6, say: 'Choose any number from 1 to 6.' },
  swap: { name: 'Trade places', cost: 9, say: 'Swap spots with anybody.' }, steal: { name: 'Sticky fingers', cost: 4, say: 'Take 12 coins from a rival.' }
};
const OOPS = ['You paid for parking. Twice.', 'A gull stole your fries.', 'You tipped 40% by accident.', 'The claw machine won.', 'You bought the big popcorn.', 'You lost a bet with a child.', 'Souvenir hat. No regrets.', 'You dropped your ice cream.'];
const save = () => { try { localStorage.setItem('dd.save', JSON.stringify({ pl: G.pl.map(({ n, c, ...r }) => r), round: G.round, rounds: G.rounds, turn: G.step, crown: G.crown, twist: G.twist, used: G.used, decks: G.decks, next: G.next, paid: G.paid, funny: G.funny, regret: G.regret })); } catch (e) {} };
const saved = () => { try { return JSON.parse(localStorage.getItem('dd.save')); } catch (e) { return null; } };
const forget = () => { try { localStorage.removeItem('dd.save'); } catch (e) {} };
const freshPlayer = () => ({ $: G.rounds <= 5 ? 20 : 10, w: 0, pos: 0, items: [], wins: 0, steps: 0, oops: 0, roll: null, dice: 1, dw: 0, dl: 0, dared: 0, refused: 0, spent: 0, stole: 0, broke: 0, dates: 0 });
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const inOrder = () => G.round % 2 ? [0, 2, 1, 3] : [3, 1, 2, 0]; // the first go alternates between the couples
const atCrown = i => G.crown.includes(i);
const behind = () => { const r = rankAll(); return shuffle(ALL).sort((a, b) => r[b] - r[a]); }; // last place first, ties at random
const stat = (p, k, n = 1) => { G.pl[p][k] = (G.pl[p][k] || 0) + n; };

async function partyGame(resume) {
  if (resume) {
    const { turn: step, ...rest } = resume; Object.assign(G, { decks: {}, used: [], next: null, paid: false, funny: [0, 0, 0, 0], regret: 0, ...rest, step: step || 0, pl: G.pl.map((p, i) => ({ ...p, ...freshPlayer(), ...resume.pl[i] })) });
    G.pl.forEach(p => { p.items = (p.items || []).filter(i => ITEMS[i]); }); G.crown = [].concat(G.crown).filter(i => World.nodes[i]); // a night saved before there were two crowns has just one
  } else {
    G.pl.forEach(p => Object.assign(p, freshPlayer())); Object.assign(G, { round: 1, step: 0, turn: 0, used: [], twist: null, next: null, paid: false, funny: [0, 0, 0, 0], regret: 0, crown: [] });
    G.crown = shuffle(World.crownSpots.filter(i => i > 6)).slice(0, 2);
  }
  while (G.crown.length < 2) G.crown.push(freeSpot()); CROWN = G.twist === 'cheap' ? 10 : 20; G.turn = inOrder()[G.step] ?? 4;
  G.playing = true; document.body.classList.add('hudon'); noScene(); Stage.board(); Stage.look(null); Stage.crown(G.crown); ALL.forEach(p => Stage.put(p, G.pl[p].pos)); hud(); fitDock(); Snd.music('board');
  if (!resume) {
    await wait(900); cap(`Most crowns wins. A crown costs ${CROWN} coins.`); await wait(3400); Stage.lookNode(G.crown[0]); cap('There is a crown right here...'); await wait(2300); Stage.lookNode(G.crown[1]); cap('...and another one here.'); await wait(2300); Stage.look(null); cap('Mini games pay the coins. One after every round.'); await wait(3000);
  }
  for (; G.round <= G.rounds; G.round++, G.step = 0) {
    Snd.music('board'); Stage.look(null); if (!(G.step === 4 && G.paid)) { cap(G.round === G.rounds ? 'Last round! Most crowns wins.' : `Round ${G.round} of ${G.rounds}`); Snd.play('fanfare'); await wait(2100); }
    if (!G.twist && G.round >= G.rounds - 1 && G.step === 0) await twist();
    let walked = false;
    for (; G.step < 4; G.step++) { G.turn = inOrder()[G.step]; save(); hud(); await turn(G.turn); walked = true; }
    G.turn = 4; if (walked && G.twist === 'restless') { G.crown = [freeSpot(), 0]; G.crown[1] = freeSpot(); Stage.crown(G.crown); Stage.lookNode(G.crown[0]); cap('The restless crowns move again'); await wait(1900); Stage.lookNode(G.crown[1]); await wait(1500); }
    hud(); Stage.look(null); cap(''); save();
    if (!G.paid) { const special = G.round === G.rounds ? 'takeover' : G.round === Math.ceil(G.rounds / 2) ? 'board' : null; G.next = G.next && GAMES[G.next] ? G.next : special || await choose3(); save(); await playMini(G.next, special ? 2 : 1); }
    G.next = null; G.paid = false;
  }
  await finale();
}

const freeSpot = () => { const o = World.crownSpots.filter(i => !atCrown(i)), quiet = o.filter(i => !G.pl.some(p => p.pos === i)), a = quiet.length ? quiet : o; return a[rnd(a.length)]; };
// The home stretch: whoever is last bends the rules (from Sticker Party)
async function twist() {
  const last = behind(), p = last[0], T = [['cheap', 'Crown sale', 'Crowns cost 10 coins from now on.'], ['restless', 'Restless crowns', 'Both crowns move after every round.'], ['care', 'Care package', 'The two players at the back each get 10 coins and a free item.']];
  scene(`<p class="kick">${G.round === G.rounds ? 'Last round' : 'Two rounds to go'}</p><h1>${tag(p)} is last, so ${tag(p)} changes the rules</h1><div class="answers">${T.map(([, n, d], i) => `<div data-o="${i}"><i>${'ABC'[i]}</i><span>${n}<br><small>${d}</small></span></div>`).join('')}</div>`, 'mint'); Snd.play('fanfare');
  const { v } = await ask([p], { k: 'opts', t: 'Pick a new rule', o: T.map(t => `${t[1]}. ${t[2]}`) }); $(`[data-o="${v}"]`).classList.add('right'); Snd.play('reveal'); G.twist = T[v][0]; await wait(1700); noScene();
  if (G.twist === 'cheap') CROWN = 10; if (G.twist === 'care') { last.slice(0, 2).forEach(x => { coins(x, 10); if (G.pl[x].items.length < 2) G.pl[x].items.push(Object.keys(ITEMS)[rnd(4)]); }); hud(); }
  cap(T[v][2]); await wait(1800);
}

async function turn(p) {
  const pl = G.pl[p]; Stage.look(p); cap(`${pl.n}, you're up`); await wait(600);
  let dice = pl.dice || 1, n = pl.roll ?? null; // a roll that was already on the table stays on the table
  if (n == null && atCrown(pl.pos) && pl.$ >= CROWN) await crown(p);
  while (n == null) {
    Stage.die(p, dice); const its = dice === 1 ? pl.items : [], far = atCrown(pl.pos) ? 0 : dist(pl.pos);
    const { v } = await ask([p], { k: 'btn', t: 'Your turn!', u: far ? `${far} step${far === 1 ? '' : 's'} to the nearest crown` : 'You are standing on a crown', b: dice > 1 ? 'Roll both' : 'Roll', x: its.length ? its.map(i => `${ITEMS[i].name}: ${ITEMS[i].say}`) : undefined });
    if (!v) { const r = Array.from({ length: dice }, () => 1 + rnd(6)); n = r.reduce((a, b) => a + b); pl.steps += Math.min(6, n); pl.roll = n; save(); Snd.play('dice'); await until(Stage.roll(p, r)); Snd.play('pop'); if (dice > 1 && r[0] === r[1]) { cap('Doubles! +5 coins'); coins(p, 5); await wait(700); } }
    else { n = await useItem(p, its[v - 1], () => { dice = pl.dice = 2; }); if (n == null) save(); }
  }
  if (pl.roll == null) pl.steps += Math.min(6, n); pl.roll = n; save();
  cap(n ? `${pl.n} moves ${n}` : ''); await wait(n ? 550 : 1); Stage.die(null); await walk(p, n); pl.roll = 0; save(); await land(p); pl.roll = null; pl.dice = 1; Stage.mood(p, 'idle'); hud(); await wait(500);
}
// steps to the nearest crown
const dist = from => { let seen = new Set([from]), edge = [from], d = 0; while (edge.length && d < 60) { if (d && edge.some(atCrown)) return d; d++; edge = [...new Set(edge.flatMap(i => World.nodes[i].next))].filter(i => !seen.has(i) || atCrown(i)); edge.forEach(i => seen.add(i)); } return 28; };

async function useItem(p, id, two) {
  const pl = G.pl[p]; pl.items.splice(pl.items.indexOf(id), 1); hud(); Snd.play('lucky'); cap(`${pl.n} uses ${ITEMS[id].name}`);
  if (id === 'double') { two(); return null; }
  if (id === 'pick') { Stage.die(null); return 1 + (await ask([p], { k: 'opts', t: 'How many steps?', o: ['1', '2', '3', '4', '5', '6'] })).v; }
  if (id === 'steal') { const r = rivals(p), v = r[(await ask([p], { k: 'opts', t: 'Take 12 coins from who?', o: r.map(x => `${nm(x)} (${G.pl[x].$} coins)`) })).v], got = -coins(v, -12, 1); if (got) coins(p, got); stat(p, 'stole', got); cap(got ? `${pl.n} takes ${got} coins from ${nm(v)}` : `${nm(v)} has nothing to take. Awkward.`); await wait(1500); return null; }
  const o = ALL.filter(x => x !== p), v = o[(await ask([p], { k: 'opts', t: 'Trade places with who?', o: o.map(nm) })).v]; const a = pl.pos; pl.pos = G.pl[v].pos; G.pl[v].pos = a; Stage.burst(p); Stage.burst(v); Snd.play('whoosh'); Stage.put(p, pl.pos); Stage.put(v, a); cap(`${pl.n} and ${nm(v)} trade places`); await wait(1500); return null;
}
async function walk(p, n) {
  const pl = G.pl[p];
  while (n--) {
    let next = World.nodes[pl.pos].next; let to = next[0];
    if (next.length > 1) { cap(`${pl.n}, which way?`); const far = j => atCrown(j) ? 1 : dist(j) + 1; to = next[(await ask([p], { k: 'opts', t: 'Which way?', u: `${n + 1} more to walk`, o: [`Stay on the coast. Crown in ${far(next[0])}`, `Cross the bridge. Crown in ${far(next[1])}`] })).v]; cap(''); }
    Snd.play('hop'); await until(Stage.hop(p, to)); pl.pos = to; pl.roll = n;
    if (to === 0) { cap('Payday! +8 coins'); coins(p, 8); await wait(700); }
    if (atCrown(to)) await crown(p);
    if (World.nodes[to].type === 'shop') await shop(p);
    if (n && G.pl[partner(p)].pos === to) { coins(p, 1, 1); coins(partner(p), 1, 1); Stage.float(p, 'High five! +1', '#fff', 40); Snd.play('coin'); }
    save();
  }
}
async function crown(p) {
  const pl = G.pl[p], here = pl.pos; if (pl.$ < CROWN) { stat(p, 'broke'); cap(`A crown costs ${CROWN} coins. ${pl.n} has ${pl.$}.`); Stage.mood(p, 'sad'); await wait(1900); Stage.mood(p, 'idle'); cap(''); return; }
  cap(`${pl.n} found a crown`); const { v } = await ask([p], { k: 'opts', t: `Buy the crown for ${CROWN} coins?`, u: `You have ${pl.$} coins. Most crowns wins.`, o: ['Yes, crown me', 'No thanks'] }); if (v) return cap('');
  coins(p, -CROWN, 1); pl.w++; Stage.mood(p, 'happy'); Snd.play('crown'); Stage.burst(p); Confetti(140); Stage.float(p, 'CROWN!', '#ffc233', 90); cap(`${pl.n} has ${pl.w} crown${pl.w > 1 ? 's' : ''}!`); hud();
  const to = freeSpot(); G.crown = G.crown.map(i => i === here ? to : i); save(); await wait(2600); Stage.crown(G.crown); Stage.lookNode(to); cap('That crown moved here'); await wait(2400); Stage.look(p); Stage.mood(p, 'idle'); cap(''); await wait(600);
}
async function shop(p) {
  const pl = G.pl[p], can = Object.keys(ITEMS).filter(i => ITEMS[i].cost <= pl.$); if (G.round === G.rounds || pl.items.length > 1 || !can.length) return; // items work from your next turn, so the shop is shut in the last round
  Snd.play('shop'); cap(`${pl.n} is in the shop`);
  const { v } = await ask([p], { k: 'opts', t: `Shop. You have ${pl.$} coins.`, u: `Crowns cost ${CROWN}, so mind your wallet.`, o: [...can.map(i => `${ITEMS[i].name}, ${ITEMS[i].cost} coins. ${ITEMS[i].say}`), 'Just looking'] });
  if (v < can.length) { coins(p, -ITEMS[can[v]].cost, 1); stat(p, 'spent', ITEMS[can[v]].cost); pl.items.push(can[v]); save(); hud(); cap(`${pl.n} buys ${ITEMS[can[v]].name}. Use it before your next roll.`); Snd.play('coin'); await wait(2000); } cap('');
}
async function land(p) {
  const pl = G.pl[p], type = World.nodes[pl.pos].type, mate = partner(p);
  if (type === 'coin') { coins(p, 3); await wait(700); }
  else if (type === 'oops') { pl.oops++; if (G.regret < 2 && Math.random() < .2) await regret(p); else { Stage.mood(p, 'sad'); cap(OOPS[rnd(OOPS.length)] + ' -3 coins'); coins(p, -3); await wait(2000); } }
  else if (type === 'lucky') await lucky(p);
  else if (type === 'duel') await duel(p);
  if (pl.pos && G.pl[mate].pos === pl.pos) { cap(`Date spot! ${cn(couple(p))} get 5 coins each`); Stage.mood(p, 'happy'); Stage.mood(mate, 'happy'); coins(p, 5); coins(mate, 5); stat(p, 'dates'); stat(mate, 'dates'); await wait(1900); Stage.mood(mate, 'idle'); }
}
async function lucky(p) {
  Snd.play('lucky'); const pl = G.pl[p], r = Math.random();
  if (r < .6) {
    const d = deal('lucky', 1)[0], rv = rivals(p)[rnd(2)], text = d.d.replaceAll('{me}', () => pl.n).replaceAll('{partner}', () => nm(partner(p))).replaceAll('{rival}', () => nm(rv));
    scene(`<div class="card pop"><p class="kick">${esc(d.t)}</p><h1>${esc(text)}</h1><p class="lead">8 coins if it is good, 3 for trying. ${esc(cn(1 - couple(p)))} decide.</p></div>`, 'grass');
    const { v } = await ask(rivals(p), { k: 'opts', t: `${andList(rivals(p).map(nm))}, did ${pl.n} earn it?`, u: text, o: ['Yes, pay the full 8', 'No, 3 for trying'] }); noScene(); await wait(300);
    if (!v) { stat(p, 'dared'); cap(`${pl.n} earned it`); Stage.mood(p, 'happy'); coins(p, 8); Confetti(50); } else { stat(p, 'refused'); cap('The judges are unmoved. 3 coins for trying.'); Stage.mood(p, 'sad'); coins(p, 3); } await wait(1900); return;
  }
  if (r < .66 && G.regret < 2) return regret(p, true);
  if (r < .7) { cap('Somebody left a tip jar. +6 coins'); coins(p, 6); }
  else if (r < .8) { cap('Everybody chips in 2 coins for you'); let n = 0; ALL.filter(x => x !== p).forEach(x => { n -= coins(x, -2, 1); }); coins(p, n); }
  else if (r < .9) { const it = Object.keys(ITEMS)[rnd(4)]; if (pl.items.length < 2) { pl.items.push(it); cap(`You found an item: ${ITEMS[it].name}`); hud(); Stage.burst(p); } else { cap('You found 5 coins'); coins(p, 5); } }
  else { cap(`Date night bonus! ${cn(couple(p))} get 4 coins each`); coins(p, 4); coins(partner(p), 4); }
  Stage.mood(p, 'happy'); await wait(2200);
}
async function duel(p) { // one question, first to buzz
  Snd.play('drum'); cap(`Duel for 6 coins! ${nm(p)} picks a rival`); const r = rivals(p), o = r[(await ask([p], { k: 'opts', t: 'Duel for 6 coins! Pick a rival', u: 'One question. First to buzz answers.', o: r.map(x => `${nm(x)} (${G.pl[x].$} coins)`) })).v];
  const fans = ALL.filter(x => x !== p && x !== o && G.pl[x].$ >= 3), bets = [null, null, null, null];
  for (const f of fans) { cap(`${nm(p)} against ${nm(o)}. ${nm(f)}, who wins this?`); const { v } = await ask([f], { k: 'opts', t: `${nm(p)} against ${nm(o)}. Bet 3 coins?`, o: [nm(p), nm(o), 'No bet'] }); bets[f] = v === 2 ? null : v ? o : p; }
  const pick = () => { const c = CONTENT.board[rnd(CONTENT.board.length)]; return c.clues[1 + rnd(2)]; }, [q, right, ...bad] = typeof pickClue === 'function' ? pickClue() : pick(), opts = shuffle([right, ...bad.slice(0, 3)]);
  scene(`<div class="vs">${who(p, 'happy')}<span class="arrow">${Art.icon('bolt')}</span>${who(o, 'wow')}</div><h1 class="clue">${esc(q)}</h1><div class="answers">${opts.map((x, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i>${esc(x)}</div>`).join('')}</div><p class="lead" data-say>First to buzz answers. Get it wrong and your rival wins.</p>`, 'deep');
  await wait(1500 + q.length * 35); const b = await race([p, o], 'BUZZ', 15000); let win = null;
  if (b != null) {
    Snd.play('buzz'); $('[data-say]').innerHTML = `${tag(b)} buzzed. What is it? <span class="clock in">12</span>`;
    const v = await hold(res => { const stop = timer(12, () => { clearViews(); res(-1); }); show(b, { k: 'opts', t: q, o: opts }, (_, a, x) => { if (a === 'ok') { stop(); clearViews(); res(x); } }); });
    const ok = opts[v] === right; win = ok ? b : b === p ? o : p; if (!ok && v >= 0) $(`[data-o="${v}"]`).classList.add('wrong'); if (!ok) G.funny[b]++; Snd.play(ok ? 'right' : 'wrong');
  }
  $(`[data-o="${opts.indexOf(right)}"]`).classList.add('right'); $('[data-say]').innerHTML = win == null ? 'Nobody buzzed. Nobody wins.' : win === b ? `Right! ${tag(win)} wins the duel` : `Nope. ${tag(win)} wins the duel without a word`; await wait(3200); noScene(); await wait(300);
  if (win != null) { const l = win === p ? o : p, got = -coins(l, -6, 1); stat(win, 'dw'); stat(l, 'dl'); Stage.mood(win, 'happy'); if (got) { cap(`${nm(win)} takes ${got} coins from ${nm(l)}`); coins(win, got); } else cap(`${nm(l)} has no coins to lose`); await wait(1700); Stage.mood(win, 'idle'); const paid = fans.filter(f => bets[f] != null); if (paid.length) { paid.forEach(f => coins(f, bets[f] === win ? 3 : -3)); cap(paid.map(f => `${nm(f)} ${bets[f] === win ? 'won' : 'lost'} the bet`).join('. ')); await wait(1900); } cap(''); }
}

// ---------- mini games: choosing, playing, paying ----------
const tile = (id, extra = '', how = '') => `<div class="gcard" ${extra}>${Art.emblem(id)}<b>${esc(GAMES[id].name)}</b><small>${GAMES[id].mins < 2 ? 'Under a minute' : 'About ' + GAMES[id].mins + ' minutes'}</small>${how ? `<p>${esc(how)}</p>` : ''}</div>`;
async function choose3() {
  let pool = Object.keys(GAMES).filter(i => i !== 'board' && i !== 'takeover' && !G.used.includes(i)); if (pool.length < 3) { G.used = []; pool = Object.keys(GAMES).filter(i => i !== 'board' && i !== 'takeover'); }
  const ar = shuffle(pool.filter(i => GAMES[i].arcade)), ta = shuffle(pool.filter(i => !GAMES[i].arcade)), DECK = { wrote: 'wrote', charades: 'act', draw: 'draw', phone: 'draw', know: 'know', likely: 'likely' }, own = ta.findIndex(i => DECK[i] && Custom.list(DECK[i]).length > 2); if (own > 0) ta.unshift(...ta.splice(own, 1)); // one of the three always uses what you wrote yourselves
  const three = shuffle([...ar.slice(0, 1), ...ta.slice(0, 2), ...ar.slice(1), ...ta.slice(2)].slice(0, 3));
  const p = behind()[0], even = new Set(rankAll()).size === 1; Snd.music('party');
  await wipe('#ffc233', () => scene(`<h1>Mini game time!</h1><div class="gcards three">${three.map((i, n) => tile(i, `data-ans="${n}"`, GAMES[i].how)).join('')}</div><p class="lead">${even ? `Dead even, so luck says ${tag(p)} picks.` : `${tag(p)} is behind, so ${tag(p)} picks.`}</p>`, 'sun'));
  const { v } = await ask([p], { k: 'opts', t: 'Pick the mini game', o: three.map(i => GAMES[i].name) }); document.querySelectorAll('.gcard').forEach((e, i) => e.classList.add(i === v ? 'yes' : 'dim')); Snd.play('reveal'); await wait(1000); return three[v];
}
async function playMini(id, mult = 1, free) {
  const g = GAMES[id]; G.used.push(id); inMini = true; sync(); let pts = null;
  try {
    Snd.music('party');
    await wipe('#ff5a52', () => { document.body.classList.add('hudon'); scene(`<div class="intro"><div class="emb">${Art.emblem(id)}</div><div><h1>${esc(g.name)}</h1><p class="lead">${esc(g.how)}</p><p class="kick">${g.team ? 'Couple against couple' : 'Everybody for themselves'}${mult > 1 ? '. Double coins!' : ''}</p></div></div>`, 'cream'); });
    await wait(2500); await cont('Let’s go', g.name); pts = await g.run();
  } catch (e) { if (!(e instanceof Stop) || e.kind !== 'mini') throw e; }
  finally { inMini = false; }
  Stage.board(); document.body.classList.add('hudon'); if (!pts) { if (!free) { G.paid = true; save(); } noScene(); Stage.look(null); hud(); cap('Skipped. No coins this time.'); await wait(1200); return; }
  const gain = [0, 0, 0, 0];
  if (g.team) { const a = pts[0], b = pts[2]; ALL.forEach(p => { gain[p] = a === b ? 6 : pts[p] === Math.max(a, b) ? 10 : 3; }); }
  else { const pay = [10, 6, 3, 1]; ALL.forEach(p => { gain[p] = pay[pts.filter(x => x > pts[p]).length]; }); }
  const top = Math.max(...gain), ord = ALL.slice().sort((a, b) => gain[b] - gain[a]); ALL.forEach(p => { gain[p] *= mult; }); if (new Set(pts).size > 1) ALL.forEach(p => { if (gain[p] === top * mult) G.pl[p].wins++; });
  await wipe('#12b886', () => { Stage.look(null); scene(`<h1>${new Set(pts).size === 1 ? 'It’s a tie!' : g.team ? pts[0] === pts[2] ? 'It’s a tie!' : esc(cn(pts[0] > pts[2] ? 0 : 1)) + ' win!' : andList(ord.filter(p => gain[p] === top * mult).map(p => esc(nm(p)))) + (ord.filter(p => gain[p] === top * mult).length > 1 ? ' win!' : ' wins!')}</h1>${g.team && !g.arcade ? `<p class="kick">${Math.max(pts[0], pts[2])} to ${Math.min(pts[0], pts[2])}</p>` : ''}<div class="podium">${ord.map(p => `<div style="--c:${COL[p]};--h:${gain[p] / (top * mult)}">${Art.char(G.pl[p].c, gain[p] === top * mult ? 'happy' : gain[p] < 5 * mult ? 'sad' : 'idle', COL[p])}<b>${esc(nm(p))}</b><span>+${gain[p]} ${Art.icon('coin')}</span></div>`).join('')}</div>`, 'sea'); });
  Snd.play('win'); Confetti(120); ALL.forEach(p => coins(p, gain[p], 1)); if (!free) { G.paid = true; save(); } await cont(free ? 'Pick another game' : 'Back to the island', '', 9000); if (!free) await wipe('#12a5b5', () => { noScene(); hud(); });
}

// ---------- the ending ----------
async function finale() {
  G.playing = false; Snd.music('win'); hud();
  const best = k => { const m = Math.max(...G.pl.map(p => p[k])); return m ? ALL.filter(p => G.pl[p][k] === m) : []; };
  await wipe('#ffc233', () => scene('<h1>One more thing</h1><p class="lead">Two bonus prizes are still in the box. Each one is worth a crown.</p>', 'sun')); await cont('Open the box', '');
  for (const [k, t, s] of [['wins', 'The champion', 'Won the most mini games'], ['steps', 'The wanderer', 'Walked the most steps']]) {
    const w = best(k); if (!w.length) continue; scene(`<p class="kick">${s}</p><h1>${t} is...</h1><div class="big">${Art.icon('crown')}</div>`, 'coral'); Snd.play('drum'); await wait(2000);
    w.forEach(p => { G.pl[p].w++; }); hud(); Snd.play('crown'); Confetti(100); scene(`<p class="kick">${s}</p><h1>${w.length > 3 ? 'All of you' : andList(w.map(nm).map(esc))}!</h1><div class="faces">${w.map(p => who(p, 'happy')).join('')}</div><p class="lead">+1 crown${w.length > 1 ? ' each' : ''}</p>`, 'coral'); await cont('Next', '', 6000);
  }
  const v = p => G.pl[p].w * 1000 + G.pl[p].$, ord = ALL.slice().sort((a, b) => v(b) - v(a)), cs = [v(0) + v(1), v(2) + v(3)], cc = cs[0] === cs[1] ? null : cs[0] > cs[1] ? 0 : 1, tops = ord.filter(p => v(p) === v(ord[0]));
  await wipe('#ff5a52', () => scene(`<p class="kick">${tops.length > 1 ? 'Winners' : 'Winner'} of the night</p><h1>${tops.length > 3 ? 'Everybody' : andList(tops.map(nm).map(esc))}!</h1><div class="podium">${ord.map((p, i) => `<div style="--c:${COL[p]};--h:${tops.includes(p) ? 1 : 1 - i * .24}">${tops.includes(p) ? `<i class="hat">${Art.icon('crown')}</i>` : ''}${Art.char(G.pl[p].c, tops.includes(p) ? 'happy' : 'idle', COL[p])}<b>${esc(nm(p))}</b><span>${G.pl[p].w} ${Art.icon('crown')} ${G.pl[p].$} ${Art.icon('coin')}</span></div>`).join('')}</div>`, 'sun')); Snd.play('win'); Confetti(260); await cont('And the royal couple is...', '');
  const royals = cc == null ? ALL : [cc * 2, cc * 2 + 1], low = cc == null ? rnd(2) : 1 - cc;
  await wipe('#12a5b5', () => scene(`<p class="kick">The royal couple</p><h1>${cc == null ? 'Everybody! A perfect tie.' : esc(cn(cc))}</h1><div class="faces huge">${royals.map(p => who(p, 'happy')).join('')}</div><p class="lead">${cc == null ? 'Nobody escapes that easily. Luck picks who meets the wheel.' : 'The other couple does the dishes. But first, they meet the wheel.'}</p>`, 'coral')); Snd.play('crown'); Confetti(320); await cont('Hand out the awards', '');
  await awards(); await lastWheel(low, cc == null); forget(); await cont('Back to the start', '');
}

// Four awards nobody asked for, worked out from what really happened tonight
async function awards() {
  const s = n => n === 1 ? '' : 's', A = [
    ['Loudest Wrong Answer', p => G.funny[p], n => `Wrong ${n} time${s(n)}, never quietly`], ['Most Likely to Google It in the Bathroom', p => G.pl[p].dl, n => `Lost ${n} duel${s(n)}. Took a long break after.`],
    ['Quickest Thumb on the Island', p => G.pl[p].dw, n => `Won ${n} duel${s(n)} without a warm-up`], ['Shopping as a Personality', p => G.pl[p].spent, n => `Spent ${n} coins in a gift shop`],
    ['Unlucky and Proud', p => G.pl[p].oops, n => `Stepped on ${n} red space${s(n)}, on purpose probably`], ['Robbed by the Judges', p => G.pl[p].refused, n => `Turned down ${n} time${s(n)}. We saw it. It was good.`],
    ['Will Do Anything for 8 Coins', p => G.pl[p].dared, n => `Performed ${n} time${s(n)} for pocket change`], ['Hands Where We Can See Them', p => G.pl[p].stole, n => `Walked off with ${n} coins that were not theirs`],
    ['Mini Game Menace', p => G.pl[p].wins, n => `Won ${n} of them and mentioned it every time`], ['Window Shopper of the Year', p => G.pl[p].broke, n => `Stood under a crown ${n} time${s(n)} with no money`],
    ['Dragon Asleep on the Gold', p => G.pl[p].$ > 25 ? G.pl[p].$ : 0, n => `Finished with ${n} coins and nothing to show for them`], ['Main Character Walk', p => G.pl[p].steps, n => `${n} steps around the same island`]
  ], spare = shuffle([['Best Supporting Partner', 'Held it together. Mostly.'], ['Demands a Recount', 'You will hear about this in the car'], ['Peaked in Round One', 'And it was beautiful'], ['Emotional Support Player', 'Not here to win. Clearly.']]), got = [null, null, null, null];
  for (const need of [1, 0]) for (const [t, f, why] of [...A.slice(0, 2), ...shuffle(A.slice(2))]) { if (Object.values(got).some(g => g && g[0] === t)) continue; const n = ALL.map(f), m = Math.max(...n), lead = ALL.filter(p => n[p] === m), p = need ? (m && lead.length === 1 ? lead[0] : null) : shuffle(ALL).filter(p => !got[p] && n[p] > 0).sort((a, b) => n[b] - n[a])[0]; if (p != null && !got[p]) got[p] = [t, why(n[p])]; }
  ALL.forEach(p => { got[p] = got[p] || spare.pop(); });
  await wipe('#ffc233', () => scene(`<h1>Awards nobody asked for</h1><div class="awards">${ALL.map(p => `<div style="--c:${COL[p]}">${Art.char(G.pl[p].c, 'wow', COL[p])}<em>${esc(nm(p))}</em><b>${esc(got[p][0])}</b><small>${esc(got[p][1])}</small></div>`).join('')}</div>`, 'sun')); Snd.play('fanfare'); Confetti(90); await wait(2500); await cont('Well deserved', '');
}

// ---------- the wheel: punishments for the couple in last place, and now and then for somebody unlucky ----------
const punish = n => { const seen = new Set(), all = [...shuffle(Custom.list('pun') || []), ...shuffle(CONTENT.pun || [])].filter(x => x && x.n && !seen.has(x.n) && seen.add(x.n)); return shuffle(all.slice(0, n)); };
const WHEEL = ['#ff5a52', '#ffc233', '#2f7df6', '#12b886', '#ff8f5a', '#8d6be8'];
function wheelArt(list) {
  const w = 360 / list.length, at = (a, r) => { const x = (a - 90) * Math.PI / 180; return (200 + r * Math.cos(x)).toFixed(1) + ' ' + (200 + r * Math.sin(x)).toFixed(1); };
  return `<div class="wheel"><svg viewBox="0 0 400 400" data-rot>${list.map((x, i) => { const n = x.n.length > 18 ? x.n.slice(0, 17) + '…' : x.n; return `<path d="M200 200L${at(i * w, 192)}A192 192 0 0 1 ${at((i + 1) * w, 192)}Z" fill="${WHEEL[i % 6]}" stroke="#17323a" stroke-width="4" stroke-linejoin="round"/><text transform="rotate(${i * w + w / 2 - 90} 200 200)" x="368" y="200" text-anchor="end" dominant-baseline="central">${esc(n)}</text>`; }).join('')}<circle cx="200" cy="200" r="30" fill="#fff6e0" stroke="#17323a" stroke-width="6"/></svg><svg class="pin" viewBox="0 0 60 70"><path d="M6 6h48L30 62z" fill="#fff6e0" stroke="#17323a" stroke-width="7" stroke-linejoin="round"/></svg></div>`;
}
// turns the wheel by its own clock so a pause really stops it; lands inside the chosen slice
function turnWheel(list, k, from = 0) {
  const el = $('[data-rot]'), w = 360 / list.length, stop = (360 - (k + .5 + (Math.random() - .5) * .66) * w + 360) % 360, goal = from + 1800 + ((stop - from % 360) + 360) % 360;
  return until(new Promise(res => { let u = 0, prev = clock, lastTick = -1; const step = () => { if (!el || !el.isConnected) return res(goal); u = Math.min(1, u + (clock - prev) / 5200); prev = clock; const a = from + (goal - from) * (1 - (1 - u) ** 3.4); el.style.transform = `rotate(${a}deg)`; const n = Math.floor(a / w); if (n !== lastTick) { lastTick = n; Snd.play('tick'); } if (u < 1) requestAnimationFrame(step); else res(goal); }; step(); }));
}
async function spin({ ps, title, lead, bg, list, btn = 'Spin the wheel' }) {
  await wipe('#8d6be8', () => scene(`<div class="spin">${wheelArt(list)}<div class="side"><p class="kick">${title}</p><h1 data-pn>${lead}</h1><p class="lead" data-pt></p></div></div>`, bg + ' tight')); cap('');
  const { p } = await ask(ps, { k: 'btn', t: title.replace(/<[^>]+>/g, ''), u: 'The TV shows what you get.', b: btn }); return p;
}
async function reveal(list, k, from) { const deg = await turnWheel(list, k, from), x = list[k]; Snd.play('reveal'); const n = $('[data-pn]'); n.textContent = x.n; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); $('[data-pt]').textContent = x.t || ''; await wait(1500); return deg; }
async function lastWheel(c, tied) {
  const ps = [c * 2, c * 2 + 1], list = punish(12); if (list.length < 2) return; let k = rnd(list.length), deg = 0, veto = true;
  await spin({ ps, title: tied ? 'A perfect tie, so luck decides' : 'Last place spins the wheel', lead: `${tag(ps[0])} ${tag(ps[1])}`, bg: 'deep', list }); Snd.music('tense');
  for (;;) {
    deg = await reveal(list, k, deg); Snd.music('win'); if (!veto) break; const x = list[k];
    const { v } = await ask(ps, { k: 'opts', t: x.n, u: x.t || '', o: ['Accept it', 'Use our veto (only one)'] }); if (!v) break;
    veto = false; $('[data-pn]').textContent = 'Vetoed!'; $('[data-pt]').textContent = 'No more vetoes. The next one is yours.'; Snd.play('whoosh'); await wait(1600); let j; do j = rnd(list.length); while (j === k); k = j; Snd.music('tense');
  }
  $('[data-pt]').textContent = (list[k].t || list[k].n) + ' Good luck, both of you.'; Snd.play('fanfare'); Confetti(120);
}
async function regret(p, good) { // the wheel in the middle of the night: one player, do it or pay
  G.regret++; const pl = G.pl[p], them = cn(1 - couple(p)), list = punish(12).map(x => ({ ...x, t: (x.t || '').replace(/the people who beat you/gi, () => them).replace(/the winners/gi, () => them).replace(' for losing tonight', ' for tonight') })); if (list.length < 2) return; const k = rnd(list.length); Snd.play('lucky');
  await spin({ ps: [p], title: 'Wheel of regret', lead: `${tag(p)}, give it a spin`, bg: good ? 'grass' : 'coral', list }); await reveal(list, k, 0);
  const { v } = await ask([p], { k: 'opts', t: list[k].n, u: list[k].t || '', o: ['Do it for 8 coins', good ? 'No thanks' : 'Chicken out for 3 coins'] }); noScene(); await wait(300);
  if (!v) { stat(p, 'dared'); cap(`${pl.n} has no shame. +8 coins`); Stage.mood(p, 'happy'); coins(p, 8); } else if (good) cap(`${pl.n} keeps some dignity`); else { cap(`${pl.n} chickens out. -3 coins`); Stage.mood(p, 'sad'); coins(p, -3); } await wait(1800);
}
