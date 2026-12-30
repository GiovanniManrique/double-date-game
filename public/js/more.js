// Three games that grew out of other people's open games. See CREDITS.txt.

// ---------- drawing telephone, after Drawphone and Out of Context: word, drawing, guess, drawing, guess ----------
async function telephone() {
  try { return await telephone_(); } finally { Pics.clean(); } // also when the game is skipped
}
async function telephone_() {
  const solo = shared(), starts = solo ? [0, 2] : ALL, chain = starts.map(p => ({ start: p, word: deal('draw', 1)[0], steps: [] })), pts = [0, 0, 0, 0], secs = solo ? 0 : 70;
  for (let r = 0; r < 4; r++) {
    const drawing = r % 2 === 0, jobs = chain.map(c => ({ c, p: (c.start + r) % 4 }));
    scene(`<p class="kick">Step ${r + 1} of 4</p><h1>${drawing ? r ? 'Now draw what you read' : 'Draw your secret word' : 'What on earth is this?'}</h1>${secs ? `<div class="clock">${secs}</div>` : ''}<div class="faces">${jobs.map(j => who(j.p, 'happy', solo ? `<small>${drawing ? 'draws' : 'guesses'}</small>` : '')).join('')}</div><p class="lead">${drawing ? 'No letters. Tap Done when it is good enough.' : 'Look at the drawing and type your best guess.'}</p>`, drawing ? 'sand' : 'mint'); Snd.music('think');
    if (!drawing) for (const j of jobs) j.pic = await until(Pics.put(j.c.steps[r - 1].ink));
    await hold(done => {
      let left = jobs.length, stop = null; const out = jobs.map(() => null);
      const end = () => { stop && stop(); clearViews(); jobs.forEach((j, i) => j.c.steps.push(drawing ? { p: j.p, ink: out[i] || [] } : { p: j.p, text: out[i] || 'No idea' })); done(); };
      const finish = p => { views[p] = null; sync(); lock(p); Snd.play('pop'); if (!--left) end(); };
      jobs.forEach((j, i) => {
        if (drawing) { out[i] = []; show(j.p, { k: 'draw', s: 1, w: r ? j.c.steps[r - 1].text : j.c.word, b: ['Done'] }, (p, a, v) => { if (a === 'ink') out[i].push(String(v)); else if (a === 'undo' || a === 'clear') out[i].push(a); else if (a === 'ok') finish(p); }); }
        else show(j.p, { k: 'text', s: 1, t: 'What is this?', pic: j.pic, m: 40, h: 'Your best guess' }, (p, a, v) => { if (a === 'ok' || a === 'draft') out[i] = String(v).trim().slice(0, 40); if (a === 'ok') finish(p); });
      });
      if (secs) stop = timer(secs, end);
    });
  }
  Snd.music('party');
  for (const c of chain) {
    scene(`<p class="kick">${esc(nm(c.start))} started with</p><h1 class="huge">${esc(c.word)}</h1>`, 'coral'); Snd.play('drum'); await cont('Show the first drawing', '');
    for (let r = 0; r < 4; r++) {
      const s = c.steps[r];
      if (s.ink) { scene(`<div class="studio"><div class="side">${who(s.p, 'happy')}<p class="lead">drew ${r ? esc(c.steps[r - 1].text) : esc(c.word)}</p></div><div class="paper"><canvas width="900" height="675" data-slow="45"></canvas></div></div>`, 'sand tight'); easel($('.paper canvas')).all(s.ink); await wait(1200); await cont('And the guess was...', ''); }
      else { Snd.play('reveal'); scene(`${who(s.p, 'wow')}<p class="lead">thought that was</p><h1 class="huge pop">${esc(s.text)}</h1>${r === 3 ? `<p class="lead">It started as ${esc(c.word)}.</p>` : ''}`, 'mint'); if (r < 3) await cont('Next', ''); }
    }
    const { v } = await ask(ALL, { k: 'opts', t: `Did "${c.word}" survive?`, u: `It ended as "${c.steps[3].text}". If it died, you get to blame somebody.`, o: ['Yes, close enough', 'Not even slightly'] });
    let bad = null; if (!v) { Snd.play('right'); Confetti(80); } else { Snd.play('lose'); const l = c.steps.map(s => s.p); bad = l[(await ask(ALL, { k: 'opts', t: 'Who broke it?', u: 'Everybody else gets a point.', o: l.map((p, i) => `${nm(p)}, who ${i % 2 ? `wrote "${c.steps[i].text}"` : 'drew'}${i ? '' : ' first'}`) })).v]; }
    c.steps.forEach(s => { if (s.p !== bad) pts[s.p]++; });
  }
  // the vote, with everybody's work on the wall; on separate phones you can only vote for the other couple
  const art = p => chain.flatMap(c => c.steps.filter(s => s.ink && s.p === p)), drew = ALL.filter(p => art(p).length), pick = p => solo ? drew.filter(x => x !== p) : rivals(p);
  scene(`<h1>Best artist?</h1><div class="faces wall">${drew.map(p => who(p, 'happy', art(p).map(() => '<canvas width="900" height="675"></canvas>').join(''))).join('')}</div><p class="lead">Vote in secret${solo ? '' : ' for somebody in the other couple'}. Every vote is worth 2.</p>`, 'sun');
  drew.forEach(p => $(`[data-pp="${p}"]`).querySelectorAll('canvas').forEach((c, i) => easel(c, true).all(art(p)[i].ink)));
  const voters = ALL.filter(p => pick(p).length > 1 || !solo || !drew.includes(p)), vote = await askEach(voters, p => ({ k: 'opts', s: 1, t: 'Whose drawing was best?', o: pick(p).map(nm) }), { each: lock });
  const got = [0, 0, 0, 0]; voters.forEach(p => { const x = pick(p)[vote[p]]; if (x != null) got[x]++; });
  Snd.play('reveal'); drew.forEach(p => { pts[p] += got[p] * 2; const e = $(`[data-pp="${p}"]`); e.insertAdjacentHTML('beforeend', `<small>${got[p]} vote${got[p] === 1 ? '' : 's'}</small>`); if (got[p] === Math.max(...got)) e.classList.add('yes'); });
  const w = drew.filter(p => got[p] === Math.max(...got)); await verdict(w.length > 1 ? 'A tie. Art is subjective.' : `${nm(w[0])} is the best artist here. Low bar.`); return pts;
}

// ---------- who wrote that, from Sticker Party ----------
function scoreWho(cards, guesses, same = (a, b) => a === b) { // +1 for each right guess; writers get +1 for each person they fool
  const out = [0, 0, 0, 0];
  guesses.forEach((g, guesser) => Object.entries(g).forEach(([i, guess]) => { const writer = cards[i]; if (writer === guesser) return; if (same(guess, writer)) out[guesser]++; else out[writer]++; }));
  return out;
}
async function whoWrote() {
  const pts = [0, 0, 0, 0], plain = s => s.toLowerCase().replace(/[\s.,!?'"’]+/g, '') || s;
  for (const prompt of deal('wrote', 2)) {
    scene(`<p class="kick">Everybody answers</p><h1 class="clue">${esc(prompt)}</h1>${facesRow('happy')}<p class="lead">Be funny. Be sneaky. Write like somebody else.</p>`, 'grass'); Snd.music('think');
    const said = await askEach(ALL, () => ({ k: 'text', s: 1, t: prompt, m: 60, h: 'Your answer' }), { each: lock }), cards = shuffle(ALL); Snd.music('party');
    scene(`<h1 class="clue">${esc(prompt)}</h1><div class="answers said">${cards.map((w, i) => `<div data-o="${i}"><i>${'ABCD'[i]}</i><span>${esc(said[w])}</span></div>`).join('')}</div>${facesRow('idle')}<p class="lead">Read them out loud, then guess who wrote each one. 1 point per right guess, 1 for everybody you fool.</p>`, 'grass');
    const guesses = [{}, {}, {}, {}];
    await Promise.all(ALL.map(async p => {
      const mine = [0, 1, 2, 3].filter(i => cards[i] !== p), o = ALL.filter(x => x !== p);
      for (const i of mine) guesses[p][i] = o[(await ask([p], { k: 'opts', s: 1, more: i === mine[2] ? 0 : 1, t: `${'ABCD'[i]}. Who wrote "${said[cards[i]]}"?`, o: o.map(nm) })).v];
      lock(p);
    }));
    Snd.play('drum'); await wait(900); const got = scoreWho(cards, guesses, (a, b) => plain(said[a]) === plain(said[b])); cards.forEach((w, i) => { $(`[data-o="${i}"]`).insertAdjacentHTML('beforeend', tag(w)); }); Snd.play('reveal');
    ALL.forEach(p => { pts[p] += got[p]; const e = $(`[data-pp="${p}"]`); e.classList.remove('locked'); e.insertAdjacentHTML('beforeend', `<small>+${got[p]} = ${pts[p]}</small>`); });
    const top = Math.max(...got), w = ALL.filter(p => got[p] === top); await verdict(w.length === 4 ? 'Everybody is equally suspicious.' : `${names(w)} did best this time.`);
  }
  return pts;
}

// ---------- odd one out, with word pairs from GameNest ----------
async function oddOne() {
  const pts = [0, 0, 0, 0];
  const rounds = passing() ? 2 : 3;
  for (let r = 0; r < rounds; r++) {
    const [a, b] = shuffle(deal('pairs', 1)[0]), odd = rnd(4), first = rnd(4), order = ALL.map(i => (i + first) % 4);
    scene(`<p class="kick">Round ${r + 1} of ${rounds}</p><h1>Read your secret word</h1>${facesRow('wow')}<p class="lead">Three of you have the same word. One has a close cousin, and nobody knows who, not even them.</p>`, 'sea');
    await askEach(ALL, p => ({ k: 'word', s: 1, t: 'Your secret word', w: p === odd ? b : a, u: 'Remember it. Do not say it.', b: ['Got it'] }), { each: lock });
    scene(`<h1>One clue each, twice around</h1><div class="faces">${order.map((p, i) => who(p, 'idle', `<small>${['goes first', 'second', 'third', 'last'][i]}</small>`)).join('')}</div><p class="lead">Say one short clue about your word. Vague enough to hide, clear enough to be trusted.</p>${strip(pts)}`, 'sea'); Snd.music('think');
    await wait(4000);
    if (!ALL.every(claimed) || pads.some(d => d.seats.length > 1)) await cont('Time to vote', 'When everybody has given two clues');
    else await hold(res => ALL.forEach(p => show(p, { k: 'btn', s: 1, t: 'Your word: ' + (p === odd ? b : a), u: 'Wait until everybody has given two clues.', b: 'Time to vote' }, (_, x) => { if (x === 'ok') { Snd.play('tap'); clearViews(); res(); } }))); Snd.music('tense');
    scene(`<h1>Who has the other word?</h1>${facesRow('wow')}<p class="lead">Vote in secret. 2 points for finding them. The odd one gets 3 for slipping away, and a tie counts as slipping away.</p>`, 'coral');
    const v = await askEach(ALL, p => ({ k: 'opts', s: 1, t: 'Who is the odd one out?', o: ALL.filter(x => x !== p).map(nm) }), { each: lock }), pick = v.map((x, p) => ALL.filter(y => y !== p)[x]), n = ALL.map(p => pick.filter(x => x === p).length), top = Math.max(...n), caught = n[odd] === top && n.filter(x => x === top).length === 1;
    const got = ALL.map(p => p === odd ? caught ? 0 : 3 : pick[p] === odd ? 2 : 0), split = !caught && n[odd] === top;
    Snd.play('drum'); await wait(1400); Snd.play('reveal'); Snd.music('party'); ALL.forEach(p => { pts[p] += got[p]; });
    scene(`<h1>${tag(odd)} was the odd one ${caught ? 'and got caught!' : split ? 'and the vote was split. Got away with it!' : 'and got away with it!'}</h1><div class="answers two"><div><span>${esc(a)}<br><small>three of you</small></span></div><div><span>${esc(b)}<br><small>only ${esc(nm(odd))}</small></span></div></div><div class="faces">${ALL.map(p => who(p, p === odd ? caught ? 'sad' : 'happy' : pick[p] === odd ? 'happy' : 'sad', `<small>voted ${esc(nm(pick[p]))}<br>+${got[p]} = ${pts[p]}</small>`)).join('')}</div>`, caught ? 'mint' : 'coral'); await cont('Next', '');
  }
  return pts;
}
