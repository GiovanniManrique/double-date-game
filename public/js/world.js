// World: the island board. Everything still is baked once into one bitmap; only a few cheap sprites move each frame.
const World = (() => {
  const W = 1920, H = 1080, BAKE = 1.5, TAU = Math.PI * 2;
  const INK = '#17323a', CREAM = '#fff6e0', SAND = '#ffe6b0', CORAL = '#ff5a52', SUN = '#ffc233', BLUE = '#2f7df6', MINT = '#12b886',
    SEA = '#12a5b5', GRASS = '#7cc46a', WOOD = '#c98f55', PINK = '#ff8fa3';

  // ---------- geometry ----------
  // smooth curve through points -> dense list of [x, y]
  function spline(p, closed, n = 24) {
    const out = [], N = p.length, at = i => closed ? p[(i + N) % N] : p[Math.max(0, Math.min(N - 1, i))];
    for (let i = 0; i < (closed ? N : N - 1); i++) for (let k = 0; k < n; k++) {
      const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    if (!closed) out.push(p[N - 1]);
    return out;
  }
  // n evenly spaced points along a dense line (closed: n points; open: n points strictly between the ends)
  function spread(line, n, closed) {
    const L = closed ? [...line, line[0]] : line, acc = [0];
    for (let i = 1; i < L.length; i++) acc.push(acc[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    const total = acc[acc.length - 1];
    return Array.from({ length: n }, (_, k) => {
      const d = closed ? total * k / n : total * (k + 1) / (n + 1); let i = 1; while (acc[i] < d) i++;
      const t = (d - acc[i - 1]) / (acc[i] - acc[i - 1]); return [0, 1].map(j => L[i - 1][j] + (L[i][j] - L[i - 1][j]) * t);
    });
  }
  // push a closed outline outwards (+) or inwards (-)
  const grow = (p, d) => p.map(([x, y], i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = typeof d === 'function' ? d(i) : d;
    return [x + dy / l * r, y - dx / l * r];
  });
  const relax = (p, n) => { while (n--) p = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; }); return p; };
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

  const ROUTE = spline([[330, 880], [215, 765], [232, 600], [205, 440], [280, 290], [450, 262], [600, 372], [770, 372], [900, 262], [1070, 240], [1230, 325], [1390, 340], [1530, 245], [1690, 310], [1705, 460],
    [1575, 555], [1570, 685], [1695, 775], [1655, 892], [1485, 895], [1340, 790], [1170, 775], [1030, 872], [860, 900], [700, 832], [530, 892]], true);
  const LOOP = 28, main = spread(ROUTE, LOOP, true);
  const near = (x, y) => main.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - y) < Math.hypot(main[b][0] - x, main[b][1] - y) ? i : b, 0);
  const FORK = near(1230, 325), JOIN = near(1077, 843);
  const CUT = spline([main[FORK], [1105, 420], [1015, 545], [1025, 700], main[JOIN]], false);
  const TYPE = { S: 'start', C: 'coin', O: 'oops', L: 'lucky', H: 'shop', D: 'duel' };
  const KINDS = 'SCCLCOCHCDLCCOCLDCCOCLCHCDLO' + 'COLC'; // main loop, then the bridge
  const nodes = [...main, ...spread(CUT, 4, false)].map(([x, y], i) => ({ x: Math.round(x), y: Math.round(y), type: TYPE[KINDS[i]], next: [i < LOOP ? (i + 1) % LOOP : i === LOOP + 3 ? JOIN : i + 1] }));
  nodes[FORK].next = [FORK + 1, LOOP];

  const COAST = spline([[330, 985], [170, 905], [112, 750], [132, 600], [102, 430], [170, 240], [320, 160], [490, 172], [590, 268], [710, 276], [810, 186], [940, 150], [1110, 138], [1260, 205], [1390, 212], [1530, 142], [1730, 190],
    [1812, 320], [1800, 490], [1690, 575], [1682, 665], [1790, 725], [1800, 880], [1700, 988], [1480, 995], [1350, 905], [1195, 890], [1080, 968], [880, 998], [700, 938], [520, 992]], true, 10);
  const wob = i => -36 + 7 * Math.sin(i * .37) + 5 * Math.sin(i * .91), TURF = relax(grow(COAST, wob), 12);
  const LX = 1012, LY = 520; // heart-shaped lagoon
  const LAGOON = spline([[0, -62], [48, -112], [118, -112], [160, -56], [146, 20], [92, 88], [0, 162], [-92, 88], [-146, 20], [-160, -56], [-118, -112], [-48, -112]].map(([x, y]) => [LX + x, LY + 42 + y * .93]), true, 10);

  // landmarks: x, y = middle of the base; w, h = drawn size
  const SITES = { Diner: [402, 752, 196, 150], Cinema: [398, 545, 170, 190], 'Ferris wheel': [632, 725, 212, 245], Lighthouse: [1775, 695, 90, 215], 'Mini golf': [818, 768, 150, 130],
    'Karaoke bar': [1392, 606, 164, 180], Pier: [650, 285, 120, 140], 'Photo booth': [1262, 706, 92, 124] };
  const places = Object.entries(SITES).map(([name, [x, y, w, h]]) => ({ name, x, y: Math.round(y - h / 2), w, h }));

  // ---------- drawing kit (c is the context being baked) ----------
  let c;
  const rgb = h => h.length < 7 ? [1, 2, 3].map(i => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const dark = (a, k = .22) => mix(a, '#2a2352', k), lite = (a, k = .3) => mix(a, '#fff8e0', k);
  const trace = (p, close = true, dx = 0, dy = 0) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)); if (close) c.closePath(); };
  const fill = f => { c.fillStyle = f; c.fill(); }, stroke = (s, w) => { c.strokeStyle = s; c.lineWidth = w; c.stroke(); };
  const poly = (f, ...p) => { trace(p); fill(f); };
  const el = (f, x, y, rx, ry = rx, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); fill(f); };
  const line = (s, w, ...p) => { trace(p, false); stroke(s, w); };
  const arc = (s, w, x, y, rx, ry, a, b) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, b); stroke(s, w); };
  const box = (f, x, y, w, h, r = 0) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); fill(f); };
  const path = (f, d) => { c.fillStyle = f; c.fill(new Path2D(d)); };
  const put = (x, y, k, fn) => { c.save(); c.translate(x, y); c.scale(k, k); fn(); c.restore(); };
  const star = (f, x, y, r, k = .5) => poly(f, ...Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * k : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }));
  const heart = (f, x, y, s) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .1, x - s, y - s * 1.2, x, y - s * .35); c.bezierCurveTo(x + s, y - s * 1.2, x + s * 1.7, y - s * .1, x, y + s); fill(f); };
  const SHADE = 'rgba(24,40,86,.2)';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];

  // building body standing on y = 0: ground shadow, front wall with a shaded side, roof slab seen from above
  function block(w, h, d, wall, roof, x = 0) {
    const l = x - w / 2, r = x + w / 2;
    poly(SHADE, [l + 6, 0], [r, -h * .85], [r + h * .42, -h * .32], [r + h * .42, 8], [r + 12, 15], [l + 24, 15]);
    box(wall, l, -h, w, h, 5); box(dark(wall, .13), r - w * .2, -h, w * .2, h, 5); box(dark(wall, .3), l, -7, w, 7, 3);
    poly(dark(roof, .28), [l - 6, -h + 9], [r + 6, -h + 9], [r + 6, -h - 2], [l - 6, -h - 2]);
    poly(roof, [l - 6, -h], [r + 6, -h], [r - 3, -h - d], [l + 3, -h - d]);
    poly(lite(roof), [l - 6, -h], [l + 7, -h], [l + 14, -h - d], [l + 3, -h - d]); line(lite(roof, .5), 3, [l + 3, -h - d], [r - 3, -h - d]);
  }
  const windowLit = (x, y, w, h, r = 4) => { box('#7a4a2c', x - 3, y - 3, w + 6, h + 6, r + 2); box('#ffd877', x, y, w, h, r); box('#fff2b8', x, y, w * .45, h * .55, r); };
  function awning(x, y, w, h, a, b, n) { // striped, scalloped
    poly(SHADE, [x, y + h], [x + w, y + h], [x + w, y + h + 9], [x, y + h + 9]);
    for (let i = 0; i < n; i++) { const s = w / n, X = x + i * s, f = i % 2 ? b : a; poly(f, [X + (i ? 0 : 4), y], [X + s - (i === n - 1 ? 4 : 0), y], [X + s, y + h], [X, y + h]); el(dark(f, .1), X + s / 2, y + h, s / 2, 6); }
    line('rgba(255,255,255,.7)', 2.5, [x + 5, y + 1.5], [x + w - 5, y + 1.5]);
  }

  const DRAW = {
    Diner() {
      block(180, 66, 42, '#fff1d6', '#2fb3bf'); box(CORAL, -90, -26, 180, 13); box('#ffffff', -90, -29, 180, 3); box('#d9e6ea', -90, -13, 180, 3);
      windowLit(-80, -56, 40, 25); windowLit(38, -56, 40, 25); box('#7a4a2c', -22, -57, 44, 57, 5); box('#ffd877', -17, -52, 16, 48, 3); box('#ffe9a6', 1, -52, 16, 48, 3);
      awning(-98, -78, 196, 17, CORAL, '#fff', 14);
      el(SHADE, 8, -88, 44, 10); el('#e9a045', 0, -92, 38, 11); box('#8a4a2c', -40, -106, 80, 12, 6); path('#6cc04a', 'M-43 -108Q-32 -98 -22 -107Q-10 -97 0 -106Q12 -96 22 -106Q32 -97 43 -108L38 -113H-38Z'); box(SUN, -36, -115, 72, 7, 2);
      path('#f0a94e', 'M-40 -114C-40 -156 40 -156 40 -114Z'); path('#d4843a', 'M40 -114C40 -134 26 -145 8 -146C22 -138 24 -126 18 -114Z'); [[-18, -130], [-4, -138], [-6, -124], [10, -132], [22, -124]].forEach(([x, y]) => el('#fff3cf', x, y, 3, 2, .4));
    },
    Cinema() {
      block(164, 92, 26, '#3f74d8', '#2b55a8'); block(74, 128, 14, '#4d86ec', '#2b55a8');
      [-70, -56, 52, 66].forEach(x => box('#ffd36a', x, -90, 6, 84, 3));
      box('#7a2434', -30, -44, 60, 44, 4); box('#ffd877', -25, -39, 23, 37, 3); box('#ffe9a6', 2, -39, 23, 37, 3); box('#fff', -72 + 4, -38, 24, 30, 3); box(CORAL, -65, -35, 18, 24, 2); box('#fff', 45, -38, 24, 30, 3); box(MINT, 48, -35, 18, 24, 2); heart('#fff', -56, -24, 6); star('#fff', 57, -23, 7);
      poly(SHADE, [-78, -46], [78, -46], [74, -34], [-74, -34]); box('#b8322f', -80, -78, 160, 34, 7); box('#fff6e0', -71, -72, 142, 22, 4);
      [-52, -26, 0, 26, 52].forEach((x, i) => i % 2 ? heart(CORAL, x, -62, 7) : star('#e39a17', x, -61, 8));
      el('#1f3f86', 0, -124, 31); el('#e8eef4', 0, -127, 29); el('#c6d2de', 3, -124, 25); el('#e8eef4', 0, -127, 24); for (let i = 0; i < 5; i++) el('#33507e', 13.5 * Math.cos(i * TAU / 5 - 1.57), -127 + 13.5 * Math.sin(i * TAU / 5 - 1.57), 6); el('#33507e', 0, -127, 3.5);
    },
    'Ferris wheel'() {
      el(SHADE, 24, 4, 104, 17); box('#e8cf9c', -86, -14, 172, 20, 9); box(CREAM, -86, -18, 172, 18, 9);
      [[-64, 1], [64, 0]].forEach(([x, l]) => { line(dark(BLUE, .3), 15, [x + 4, -12], [3, -132]); line(l ? lite(BLUE, .25) : BLUE, 11, [x, -14], [0, -134]); }); line(BLUE, 8, [-36, -58], [36, -58]);
      box('#fff1d6', -24, -44, 48, 34, 4); box(dark('#fff1d6', .13), 12, -44, 12, 34, 4); windowLit(-14, -36, 20, 14, 2); awning(-30, -56, 60, 13, SUN, '#fff', 6);
    },
    Lighthouse() {
      el('rgba(7,70,90,.35)', 8, 12, 82, 27); [['#7d8d92', 0, 4, 72, 24], ['#a9b8ba', -4, -4, 66, 21], ['#8fa0a4', 34, 3, 30, 15], ['#c3cfcf', -40, -2, 24, 11]].forEach(a => el(...a)); el(GRASS, -2, -10, 47, 13); el('#97d880', -10, -12, 32, 8);
      const tw = y => 25 + (y + 10) * .07; // tower narrows as y falls
      poly('#fffaf0', [-tw(-10), -10], [tw(-10), -10], [tw(-140), -140], [-tw(-140), -140]); el('#fffaf0', 0, -10, 25, 7);
      [[-32, -56], [-80, -104], [-126, -140]].forEach(([a, b]) => poly(CORAL, [-tw(a), a], [tw(a), a], [tw(b), b], [-tw(b), b])); poly('rgba(35,40,90,.17)', [6, -5], [tw(-10), -10], [tw(-140), -140], [5, -140]); line('rgba(255,255,255,.55)', 4, [-tw(-14) + 6, -16], [-tw(-136) + 6, -136]);
      path('#7a4a2c', 'M-9 -5V-24Q-9 -33 0 -33Q9 -33 9 -24V-5Z'); windowLit(-5, -76, 10, 14, 5);
      el('#33505a', 0, -140, 25, 7); el('#4d6d78', 0, -143, 25, 7); box('#fff0a8', -12, -168, 24, 25, 3); box('#fffce4', -12, -168, 9, 25, 3); [-12, 0, 12].forEach(x => line('#33505a', 3, [x, -168], [x, -143])); line('#33505a', 2.5, [-23, -152], [23, -152]); [-23, 23].forEach(x => line('#33505a', 2.5, [x, -152], [x, -142]));
      path(CORAL, 'M-19 -167Q-14 -188 0 -190Q14 -188 19 -167Z'); path(dark(CORAL), 'M19 -167Q14 -188 0 -190Q8 -182 7 -167Z'); el(SUN, 0, -193, 5);
    },
    'Mini golf'() {
      el(SHADE, 8, -22, 78, 34); el('#c98f55', 0, -28, 76, 33); el('#4fae5a', 0, -33, 74, 31); el('#62c46a', -4, -35, 66, 26); [[-38, -28], [-16, -20], [-26, -42]].forEach(([x, y]) => el('rgba(255,255,255,.13)', x, y, 15, 5));
      el('#2b6b3a', -40, -30, 8, 4); line('#fff', 3.5, [-40, -30], [-40, -80]); poly(CORAL, [-39, -80], [-12, -71], [-39, -61]); poly(dark(CORAL), [-39, -70], [-12, -71], [-39, -61]); el('#fff', -8, -20, 5); el('rgba(20,40,60,.25)', -4, -16, 6, 2.5);
      poly(SHADE, [20, -30], [52, -34], [74, -26], [40, -20]); poly('#fff1d6', [12, -32], [54, -32], [47, -90], [19, -90]); poly(dark('#fff1d6', .16), [38, -32], [54, -32], [47, -90], [36, -90]); path('#3d5b46', 'M24 -30V-42Q33 -53 42 -42V-30Z'); poly(BLUE, [14, -88], [52, -88], [33, -112]); poly(dark(BLUE), [36, -88], [52, -88], [33, -112]);
    },
    'Karaoke bar'() {
      block(156, 80, 36, '#e8618c', '#8a3f78'); box('#7a2f5e', -22, -50, 44, 50, 5); box('#ffd877', -17, -45, 15, 43, 3); box('#ffe9a6', 2, -45, 15, 43, 3); windowLit(-68, -46, 36, 25); windowLit(32, -46, 34, 25);
      [[-50, -27], [49, -27]].forEach(([x, y]) => { line('#7a2f5e', 3, [x - 4, y], [x - 4, y - 13], [x + 7, y - 15], [x + 7, y - 3]); el('#7a2f5e', x - 7, y, 4, 3); el('#7a2f5e', x + 4, y - 3, 4, 3); });
      box('#5e2a55', -76, -76, 152, 21, 8); box(MINT, -71, -72, 142, 13, 5); [-54, -27, 0, 27, 54].forEach((x, i) => box(i % 2 ? '#fff' : SUN, x - 5, -69, 10, 7, 3));
      el(SHADE, 18, -92, 40, 9); c.save(); c.translate(-4, -104); c.rotate(.5); poly('#33505a', [-8, 14], [8, 14], [5.5, -32], [-5.5, -32]); poly('#54727c', [-8, 14], [-2, 14], [-1.5, -32], [-5.5, -32]); box(SUN, -13, -40, 26, 10, 4); el('#b7c6cd', 0, -56, 22); el('#e6eef0', -4, -59, 16);
      c.save(); c.beginPath(); c.arc(0, -56, 22, 0, TAU); c.clip(); for (let i = -3; i < 4; i++) { line('rgba(60,90,105,.45)', 2, [i * 8 - 22, -80], [i * 8 + 22, -32]); line('rgba(60,90,105,.45)', 2, [i * 8 + 22, -80], [i * 8 - 22, -32]); } c.restore(); c.restore();
    },
    Pier() {
      el('rgba(7,70,90,.3)', 16, -62, 60, 74); for (const y of [-118, -84, -48, -14]) [-29, 29].forEach(x => box('#8a5a34', x - 4, y, 8, 26, 3)); box(dark(WOOD, .3), -29, -124, 58, 132, 4); box(WOOD, -31, -128, 62, 130, 4); for (let y = -124; y < 0; y += 11) { box(lite(WOOD, .22), -31, y, 62, 6); }
      box(dark(WOOD, .3), -56, -122, 112, 12, 5); box(lite(WOOD, .1), -56, -146, 112, 30, 6); for (let x = -50; x < 54; x += 12) line(dark(WOOD, .15), 2, [x, -145], [x, -118]);
      [-44, 44].forEach(x => line('#fff', 5, [x, -124], [x, -160])); poly(CORAL, [-56, -154], [56, -154], [30, -182], [-30, -182]); poly('#fff', [-22, -154], [22, -154], [12, -182], [-12, -182]); poly(dark(CORAL), [38, -154], [56, -154], [30, -182], [20, -182]); el(SUN, 0, -184, 5);
      [[-30, -96], [30, -96], [-30, -52], [30, -52], [-30, -6], [30, -6]].forEach(([x, y]) => { line('#fff', 4.5, [x, y], [x, y - 20]); el('#ffe9a0', x, y - 22, 5); });
    },
    'Photo booth'() {
      block(80, 84, 22, '#19b48b', '#0f8f70'); [-40, -16, 8].forEach(x => box('rgba(255,255,255,.8)', x, -84, 12, 77)); box('#0f6f5a', -30, -68, 44, 68, 5); for (let i = 0; i < 5; i++) box(i % 2 ? CORAL : dark(CORAL, .14), -30 + i * 8.8, -66, 9.5, 54, 3); line('#ffd36a', 4, [-32, -66], [16, -66]); el('#33505a', -10, -4, 13, 4);
      box('#fff', 20, -64, 16, 44, 2); [CORAL, SUN, BLUE].forEach((f, i) => { box(lite(f, .55), 22, -61 + i * 13.5, 12, 11); heart(f, 28, -56 + i * 13.5, 3.5); });
      box('#0c5e4c', -44, -90, 88, 18, 6); [-30, -10, 10, 30].forEach((x, i) => heart(i % 2 ? SUN : '#fff', x, -82, 6)); el(SHADE, 8, -96, 28, 6); box('#33505a', -25, -126, 50, 32, 7); box('#54727c', -25, -126, 50, 10, 6); box('#33505a', -10, -133, 20, 10, 3); el('#fff', 0, -109, 13); el('#12a5b5', 0, -109, 9.5); el('#0b4e5c', 1, -108, 5); el('#fff', -3, -112, 2.5); el(SUN, 18, -119, 3);
    },
  };

  // ---------- small props, all standing on (0, 0) ----------
  function palm(k) {
    el(SHADE, 16, 3, 30, 9); c.lineCap = 'round'; const dx = k * 24 - 12;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-dx * .4, -28, dx, -54); stroke('#8a5a34', 10); c.beginPath(); c.moveTo(-1.5, -1); c.quadraticCurveTo(-dx * .4 - 1.5, -28, dx - 1.5, -54); stroke('#c08a52', 5);
    const leaf = (a, l, f) => { c.save(); c.translate(dx, -55); c.rotate(a); path(f, `M0 0Q${l * .45} -17 ${l} 9Q${l * .5} 3 0 5Z`); path(lite(f, .22), `M0 0Q${l * .45} -17 ${l} 9Q${l * .45} -9 0 1Z`); c.restore(); };
    [[2.9, 34, '#2f8f55'], [.35, 38, '#2f8f55'], [1.2, 28, '#2f8f55']].forEach(a => leaf(...a)); c.save(); c.translate(dx * 2, 0); c.scale(-1, 1); [[.1, 40, '#48b060'], [.75, 32, '#3d9f58'], [-.7, 32, '#5cc06a']].forEach(a => leaf(...a)); c.restore(); [[-.15, 40, '#48b060'], [-.85, 32, '#5cc06a']].forEach(a => leaf(...a));
    el('#7a4a2c', dx - 4, -50, 4.5); el('#8f5a36', dx + 4, -49, 4.5);
  }
  function tree(k, f = pick(['#4fa85a', '#5db562', '#44a06a'])) {
    el(SHADE, 13, 3, 27, 9); box('#8a5a34', -4.5, -18, 9, 20, 3);
    el(dark(f, .26), 3, -34, 24, 22); el(f, 0, -37, 24, 22); el(lite(f, .2), -6, -43, 15, 13); el(lite(f, .42), -10, -48, 6, 4.5);
    if (k > .3) [[8, -30], [-12, -28], [12, -44], [-1, -36]].forEach(([x, y]) => el(k > .6 ? '#ff8f6a' : '#ffd76a', x, y, 3.2));
  }
  const pine = () => { el(SHADE, 12, 3, 22, 7); box('#7a4a2c', -4, -12, 8, 14, 2); [[0, 24, 26], [-15, 20, 24], [-30, 15, 22]].forEach(([y, w, h]) => { poly('#2f8a5c', [-w, y - 8], [w, y - 8], [0, y - 8 - h]); poly('#4cab72', [-w, y - 8], [-w * .1, y - 8], [0, y - 8 - h]); el('#2f8a5c', 0, y - 8, w, 4); }); };
  function house(k) {
    const roof = [CORAL, BLUE, '#ff9a4d', '#17a589'][Math.floor(k * 4)], wall = ['#fff1d6', '#ffe0d0', '#e6f4ea'][Math.floor(k * 11) % 3];
    poly(SHADE, [-22, 8], [26, -20], [50, -6], [48, 10], [-10, 10]); box(wall, -26, -30, 52, 30, 3); box(dark(wall, .14), 12, -30, 14, 30, 3);
    box('#b8674a', 11, -66, 9, 18, 2); poly(dark(roof, .28), [-32, -25], [32, -25], [32, -30], [-32, -30]); poly(roof, [-32, -29], [32, -29], [21, -58], [-21, -58]); poly(lite(roof, .28), [-32, -29], [-19, -29], [-11, -58], [-21, -58]); [-39, -49].forEach(y => line(dark(roof, .16), 2, [-26, y], [27, y])); line(lite(roof, .5), 3, [-21, -58], [21, -58]);
    path('#7a4a2c', 'M-6 0V-14Q0 -22 6 -14V0Z'); windowLit(-20, -20, 9, 10, 2); windowLit(12, -20, 9, 10, 2);
  }
  function umbrella(k) {
    const f = [CORAL, SUN, BLUE, MINT][Math.floor(k * 4)]; el(SHADE, 14, 5, 27, 11); c.save(); c.rotate(-.2); box(lite(f, .35), 8, -8, 15, 30, 3); box('#fff', 8, -1, 15, 4); box('#fff', 8, 9, 15, 4); c.restore(); line('#fff', 4, [0, 2], [-3, -28]);
    c.save(); c.translate(-3, -26); c.rotate(-.12); for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(-2, -7); c.ellipse(0, 0, 28, 17, 0, i * TAU / 8, (i + 1) * TAU / 8); c.closePath(); fill(i % 2 ? '#fff' : f); } c.beginPath(); c.moveTo(-2, -7); c.ellipse(0, 0, 28, 17, 0, -.4, 1.9); c.closePath(); fill('rgba(35,40,90,.14)'); el(lite(f, .5), -2, -8, 3); c.restore();
  }
  const bush = k => { const f = k > .5 ? '#58ad5c' : '#4a9f60'; el(SHADE, 7, 2, 21, 7); el(dark(f, .2), 2, -8, 20, 11); el(f, 0, -10, 19, 11); el(lite(f, .25), -5, -14, 10, 6); [[-9, -8], [5, -13], [11, -6]].forEach(([x, y]) => el([PINK, '#fff', SUN][Math.floor(k * 9) % 3], x, y, 2.8)); };
  const flowers = k => [[0, 0], [9, -5], [-8, -4], [3, -10], [-3, 6]].forEach(([x, y], i) => { el('#fff', x, y, 3.4, 2.8); el([CORAL, SUN, PINK][(i + Math.floor(k * 3)) % 3], x, y, 1.9, 1.6); });

  // ---------- spaces ----------
  const LOOK = { coin: SUN, oops: CORAL, lucky: '#1fb877', shop: BLUE, duel: '#23414b', start: '#fff6e0' };
  const GLYPH = {
    coin() { arc('#c67c0c', 4, 0, 0, 22, 18.5, 0, TAU); star('#c67c0c', 0, .5, 13); },
    oops() { path('#fff', 'M-6.5 -20H6.500L4 6H-4Z'); el('#fff', 0, 15, 5.5, 5); },
    lucky() { for (let i = 0; i < 4; i++) { c.save(); c.rotate(Math.PI / 4 + i * Math.PI / 2); heart('#fff', 0, -11, 10); c.restore(); } line('#fff', 5, [2, 4], [9, 20]); },
    shop() { box('#fff', -17, -4, 34, 22, 3); box(BLUE, -11, 4, 9, 14, 2); box(BLUE, 3, 4, 9, 8, 2); poly('#fff', [-17, -20], [17, -20], [23, -5], [-23, -5]); [-17.5, -6, 6, 17.5].forEach((x, i) => el(i % 2 ? '#bcd6ff' : '#fff', x, -4, 5.8, 5)); [-6, 17.5].forEach((x, i) => poly('#bcd6ff', i ? [9, -20] : [-9, -20], i ? [17, -20] : [0, -20], [x + 5.8, -4], [x - 5.8, -4])); },
    duel() { poly(SUN, [5, -23], [-14, 4], [-2, 4], [-6, 23], [14, -5], [2, -5]); },
    start() { line(INK, 5, [-9, 19], [-9, -23]); path(CORAL, 'M-8 -23Q4 -29 20 -19Q14 -13 18 -5Q4 -13 -8 -4Z'); },
  };
  function space({ x, y, type }) {
    const f = LOOK[type], r = type === 'start' ? 53 : 44, q = r * .84;
    c.save(); c.translate(x, y); el('rgba(70,45,30,.28)', 5, 14, r + 3, q + 1); const side = type === 'start' ? CORAL : dark(f, .34);
    el(side, 0, 8, r, q); box(side, -r, 0, r * 2, 8); el(type === 'start' ? CORAL : lite(f, .5), 0, 0, r, q); el(f, 0, 0, r - 4.5, q - 4.5); c.beginPath(); c.ellipse(0, 0, r - 4.5, q - 4.5, 0, -.5, 2.4); c.ellipse(-3, -4, r - 5, q - 5, 0, 2.3, -.4, true); fill(dark(f, .12));
    arc('rgba(255,255,255,.75)', 3.5, 0, 0, r - 10, q - 9.5, 3.6, 4.5); c.translate(0, -1); c.scale(1.08, 1); GLYPH[type](); c.restore();
  }

  // ---------- baking ----------
  const samples = [...ROUTE, ...CUT], GARLAND = [[520, 508], [640, 496], [765, 512]], bulbs = [], live = []; // garland: feet of the string-light posts; live: shore props whose tops overlap the foam, drawn each frame
  function scenery() { // seeded scatter: nothing may touch the path, a landmark, the lagoon or another prop
    const taken = places.map(p => [p.x - p.w / 2 - 6, p.y - p.h / 2 - 4, p.x + p.w / 2 + 14, p.y + p.h / 2 + 12]), out = []; taken.push([505, 440, 780, 516]);
    const tryAt = (x, y, w, h, land, gap) => {
      if (!land(x, y) || !land(x - w, y - 6) || !land(x + w, y - 6)) return false;
      if (samples.some(s => Math.abs(s[0] - x) < w + gap && s[1] > y - h - gap + 6 && s[1] < y + gap)) return false;
      const r = [x - w, y - h, x + w, y + 6]; if (taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) return false;
      taken.push([x - w * .85, y - h * .8, x + w * .85, y + 4]); return true;
    };
    const turf = grow(COAST, -52), pond = grow(LAGOON, 22), isle = grow(COAST, -14), grass = (x, y) => inside(turf, x, y) && !inside(pond, x, y), beach = (x, y) => inside(isle, x, y) && !inside(grow(TURF, 2), x, y);
    const add = (n, w, h, land, gap, fn, tries = 900) => { while (n && tries--) { const x = 90 + rnd() * 1740, y = 150 + rnd() * 860; if (tryAt(x, y, w, h, land, gap)) { const k = rnd(), tall = h > 40 && !inside(COAST, x, y - h - 4); if (tall) live.push({ palm: fn === palm, k, x, y }); else out.push([y, () => put(x, y, .92 + rnd() * .16, () => fn(k))]); n--; } } };
    add(9, 34, 66, grass, 44, house, 3000); add(9, 22, 44, beach, 40, umbrella, 6000); add(16, 26, 80, (x, y) => inside(isle, x, y) && !inside(pond, x, y), 56, palm, 5000);
    add(20, 25, 60, grass, 42, k => tree(k), 3000); add(8, 20, 56, grass, 42, pine, 2000); add(24, 18, 20, grass, 40, bush, 2500); add(34, 10, 10, grass, 40, flowers, 2500);
    return out;
  }
  function road(line_, closed, w) {
    c.lineJoin = c.lineCap = 'round'; trace(line_, closed, 0, 8); stroke('#5b9a50', w + 8); trace(line_, closed, 0, 5); stroke('#d9b377', w + 2); trace(line_, closed); stroke('#f3d9a2', w); stroke('#fff0cd', w - 13);
  }
  function chevron(a, b, f) { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; c.save(); c.translate(x, y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x)); c.lineCap = c.lineJoin = 'round'; line(f, 7, [-5, -9], [5, 0], [-5, 9]); c.restore(); }

  function paintSea() {
    let g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#36bfc2'); g.addColorStop(.45, SEA); g.addColorStop(1, '#0a7488'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(120, -60, 20, 120, -60, 760); g.addColorStop(0, 'rgba(255,200,120,.9)'); g.addColorStop(.4, 'rgba(255,160,90,.35)'); g.addColorStop(1, 'rgba(255,140,80,0)'); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    c.lineCap = 'round'; for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * H, s = 9 + rnd() * 9; if (inside(grow(COAST, 26), x, y)) continue; c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s / 2, y - 6, x, y); c.quadraticCurveTo(x + s / 2, y - 6, x + s, y); stroke('rgba(255,255,255,.3)', 3); }
    c.lineJoin = 'round'; trace(COAST, true, 14, 30); fill('rgba(6,72,96,.3)'); [[130, .16], [92, .2], [56, .3]].forEach(([w, a]) => { trace(COAST); stroke(`rgba(120,232,216,${a})`, w); });
  }
  function paintLand() {
    trace(COAST, true, 0, 13); stroke('#ffffff', 9); fill('#d9ab6c'); trace(COAST); stroke('rgba(255,255,255,.8)', 7); fill(SAND);
    trace(grow(COAST, -9)); stroke('#f6d596', 8); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H; if (inside(COAST, x, y)) el(rnd() > .5 ? '#f0cb8a' : '#fff3d0', x, y, 2.4, 1.8); }
    trace(TURF, true, 0, 9); fill('#4f9d52'); trace(TURF); fill(GRASS); c.save(); c.clip();
    for (let i = 0; i < 70; i++) el(i % 2 ? 'rgba(160,220,124,.38)' : 'rgba(84,168,88,.26)', rnd() * W, 150 + rnd() * 850, 34 + rnd() * 70, 18 + rnd() * 34);
    c.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = rnd() * W, y = 150 + rnd() * 850; line(i % 3 ? 'rgba(62,140,74,.5)' : 'rgba(196,238,150,.7)', 2.4, [x - 4, y - 6], [x, y], [x + 4, y - 7]); } c.restore();
    trace(TURF); stroke('rgba(190,236,142,.65)', 4);
  }
  function paintLagoon() {
    c.lineJoin = 'round'; trace(LAGOON); stroke('#5b9a50', 40); trace(LAGOON, true, 0, -3); stroke(SAND, 34); trace(LAGOON); fill('#0e8fa3'); c.save(); c.clip(); trace(LAGOON, true, 0, 13); fill('#27b9c4'); trace(grow(LAGOON, -26), true, 0, 8); fill('#1fadbb');
    [[-96, -30], [92, -46], [-60, 34], [72, 22], [104, 0], [-112, -62]].forEach(([x, y]) => { c.beginPath(); c.moveTo(LX + x - 14, LY + 42 + y); c.quadraticCurveTo(LX + x - 7, LY + 35 + y, LX + x, LY + 42 + y); c.quadraticCurveTo(LX + x + 7, LY + 35 + y, LX + x + 14, LY + 42 + y); stroke('rgba(255,255,255,.55)', 3); }); c.restore();
    trace(LAGOON); stroke('rgba(255,255,255,.85)', 5);
    [[108, 62, 0], [84, 84, 1], [-66, 84, 1]].forEach(([x, y, f]) => { el('#3f9f58', LX + x, LY + y, 14, 8); el('#62c46a', LX + x - 1, LY + y - 2, 12, 6); if (f) el(PINK, LX + x + 2, LY + y - 6, 5, 4); });
  }
  function paintBridge() {
    const zone = grow(LAGOON, 14), on = CUT.filter(p => inside(zone, p[0], p[1])); if (on.length < 4) return;
    const w = 40, pts = spread(on, Math.round(on.length * 1.6), false); c.lineCap = 'butt'; c.lineJoin = 'round';
    trace(on, false, 16, 26); stroke('rgba(6,72,96,.3)', w * 2); trace(on, false, 0, 11); stroke('#8a5a34', w * 2 + 4); trace(on, false); stroke('#a56f42', w * 2 + 4);
    pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], a = Math.atan2(q[1] - o[1], q[0] - o[0]); c.save(); c.translate(p[0], p[1]); c.rotate(a); box(i % 2 ? '#e2b077' : '#d6a067', -4.5, -w, 8.5, w * 2, 2); box('rgba(255,244,214,.45)', -4.5, -w, 2.5, w * 2, 1); c.restore(); });
    [-1, 1].forEach(s => { const rail = on.map((p, i) => { const q = on[Math.min(i + 1, on.length - 1)], o = on[Math.max(i - 1, 0)], a = Math.atan2(q[1] - o[1], q[0] - o[0]); return [p[0] - Math.sin(a) * w * s, p[1] + Math.cos(a) * w * s - 15]; }); rail.forEach((p, i) => { if (i % 9 === 0 || i === rail.length - 1) { line('#8a5a34', 7, [p[0], p[1] + 17], [p[0], p[1] - 2]); el('#fff', p[0], p[1] - 3, 6); bulbs.push([p[0], p[1] - 3]); } }); trace(rail, false); stroke('#fff', 4.5); });
  }
  function garland() {
    GARLAND.forEach(([x, y]) => { el(SHADE, x + 12, y + 2, 16, 5); line('#7a4a2c', 6, [x, y], [x, y - 56]); line('#b57b48', 2.5, [x - 1, y], [x - 1, y - 56]); el(SUN, x, y - 58, 5); });
    for (let i = 1; i < GARLAND.length; i++) { const [x0, y0] = GARLAND[i - 1], [x1, y1] = GARLAND[i], my = (y0 + y1) / 2 - 56 + 34; c.beginPath(); c.moveTo(x0, y0 - 55); c.quadraticCurveTo((x0 + x1) / 2, my, x1, y1 - 55); stroke('#4a5a52', 2.5);
      for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t; bulbs.push([x0 * u + x1 * t, (y0 - 55) * u * u + 2 * my * u * t + (y1 - 55) * t * t + 5]); } }
  }
  function bake() {
    paintSea(); paintLand(); paintLagoon();
    // little lanes from each landmark's door to the main path
    for (const [n, [x, y]] of Object.entries(SITES)) { if (n === 'Lighthouse' || n === 'Pier') continue; const p = ROUTE.reduce((b, s) => Math.hypot(s[0] - x, s[1] - y) < Math.hypot(b[0] - x, b[1] - y) && s[1] > y ? s : b, [x, 9999]); if (p[1] < 9999) road(spline([[x, y + 2], [(x + p[0]) / 2 + 8, (y + p[1]) / 2], p], false, 8), false, 38); }
    road(CUT, false, 66); road(ROUTE, true, 78); paintBridge();
    nodes.forEach((a, i) => a.next.forEach((j, k) => chevron(a, nodes[j], i === FORK || i >= LOOP ? CORAL : '#dfb36c')));
    nodes.forEach(space);
    [...scenery(), ...Object.entries(SITES).map(([n, [x, y]]) => [y, () => put(x, y, 1, DRAW[n])])].sort((a, b) => a[0] - b[0]).forEach(a => { c.lineCap = c.lineJoin = 'round'; a[1](); });
    garland();
    // golden hour wash: warm from the upper left, cooler to the lower right
    const g = c.createLinearGradient(0, 0, W * .9, H); g.addColorStop(0, 'rgba(255,190,80,.42)'); g.addColorStop(.5, 'rgba(255,214,140,.1)'); g.addColorStop(1, 'rgba(40,50,130,.26)'); c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    const v = c.createLinearGradient(0, 0, W * .9, H); v.addColorStop(0, 'rgba(255,176,84,.13)'); v.addColorStop(.55, 'rgba(255,184,110,.05)'); v.addColorStop(1, 'rgba(60,40,120,.09)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  }

  // ---------- moving sprites ----------
  function canvasFor(w, h, k, fn, ox = w / 2, oy = h / 2) { const s = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k); c = s.getContext('2d'); c.scale(k, k); c.translate(ox, oy); c.lineCap = c.lineJoin = 'round'; fn(); return { s, w, h, ox, oy }; }
  let base, S = {};
  const FX = SITES['Ferris wheel'][0], FY = SITES['Ferris wheel'][1] - 134, FR = 88, CARS = [CORAL, SUN, MINT, '#fff', CORAL, SUN, MINT, '#fff'];
  const BOATS = [['sail', 1846, 975, 1], ['row', 560, 200, .9], ['sail', 1868, 560, .8], ['swan', LX - 92, LY + 30, .8], ['row', 60, 640, .9], ['sail', 1275, 985, .75]];
  function sprites() {
    S.wheel = canvasFor(200, 200, 2, () => {
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line('#d9e6ea', 5, [0, 0], [FR * Math.cos(a), FR * Math.sin(a)]); line('#fff', 2.5, [0, 0], [FR * Math.cos(a), FR * Math.sin(a)]); }
      arc(dark(CORAL, .25), 9, 0, 1, FR, FR, 0, TAU); arc(CORAL, 6.5, 0, 0, FR, FR, 0, TAU); arc('#fff', 3.5, 0, 0, FR * .62, FR * .62, 0, TAU); for (let i = 0; i < 24; i++) el(i % 2 ? '#fff3b0' : SUN, FR * Math.cos(i * TAU / 24), FR * Math.sin(i * TAU / 24), 2.8);
    });
    S.hub = canvasFor(44, 44, 2, () => { el(dark(BLUE), 0, 2, 19); el(BLUE, 0, 0, 18); heart('#fff', 0, 1, 10); });
    CARS.forEach((f, i) => S['car' + i] = canvasFor(38, 42, 2, () => { line('#33505a', 3, [0, 2], [0, 10]); box(dark(f, .28), -15, 10, 30, 23, 8); box(f, -15, 9, 30, 20, 8); box('#ffe9a6', -11, 14, 22, 8, 3); path(dark(f, .1), 'M-17 12Q0 -3 17 12Z'); }, 19, 5));
    S.blades = canvasFor(90, 90, 2, () => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); line('#8a5a34', 3.5, [0, 0], [0, -40]); box(SUN, 1, -41, 12, 28, 2); box('#ffe08a', 1, -41, 5, 28, 2); c.restore(); } el(CORAL, 0, 0, 6); });
    S.glow = canvasFor(120, 120, 1, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 60); g.addColorStop(0, 'rgba(255,246,190,.95)'); g.addColorStop(.3, 'rgba(255,224,120,.5)'); g.addColorStop(1, 'rgba(255,210,90,0)'); c.fillStyle = g; c.fillRect(-60, -60, 120, 120); });
    S.sail = canvasFor(110, 110, 2, () => { el('rgba(6,72,96,.3)', 8, 28, 42, 9); poly('#fff', [-3, -40], [-3, 12], [-32, 12]); poly(CORAL, [3, -46], [3, 12], [34, 12]); poly(dark(CORAL), [20, -14], [34, 12], [14, 12]); line('#8a5a34', 4, [0, -48], [0, 18]); path('#fff1d6', 'M-38 14H40Q32 32 20 32H-22Q-32 32 -38 14Z'); path(BLUE, 'M-34 21H36Q30 32 20 32H-22Q-30 32 -34 21Z'); });
    S.row = canvasFor(90, 60, 2, () => { el('rgba(6,72,96,.3)', 5, 10, 36, 10); path('#b8322f', 'M-36 -6H36Q30 14 16 14H-16Q-30 14 -36 -6Z'); path(CORAL, 'M-36 -6H36Q34 5 30 7H-30Q-34 5 -36 -6Z'); el('#8a5a34', 0, -6, 36, 6); [-12, 12].forEach(x => box('#e2b077', x - 5, -11, 10, 9, 2)); line('#e2b077', 4, [-22, -12], [-40, 12]); line('#e2b077', 4, [22, -12], [40, 12]); heart('#fff', 0, 5, 5); });
    S.swan = canvasFor(80, 80, 2, () => { el('rgba(6,72,96,.3)', 4, 20, 32, 8); path('#fff', 'M-28 6Q-10 -6 14 4Q30 0 32 -8Q36 22 6 22Q-24 24 -28 6Z'); path('#dfe9ea', 'M32 -8Q36 22 6 22Q-14 23 -23 15Q14 18 32 -8Z'); c.beginPath(); c.moveTo(-18, 8); c.bezierCurveTo(-34, -10, -8, -16, -16, -28); stroke('#fff', 8); el('#fff', -18, -28, 7.5, 6.5); poly('#ff9330', [-24, -30], [-34, -25], [-23, -24]); el(INK, -19, -30, 1.6); });
    live.sort((a, b) => a.y - b.y).forEach(o => Object.assign(o, canvasFor(110, 110, 2, () => o.palm ? palm(o.k) : umbrella(o.k), 55, 92)));
    const puff = f => [[-46, 8, 34, 20], [-14, -8, 38, 32], [28, -2, 34, 26], [58, 10, 28, 17], [4, 12, 66, 17]].forEach(([x, y, a, b]) => el(f, x, y, a, b));
    S.cloud = canvasFor(200, 100, 1.5, () => { c.save(); c.translate(0, 4); puff('#dcebf0'); c.restore(); puff('#ffffff'); }); S.shade = canvasFor(200, 100, .5, () => puff('#173a5a'));
    // light positions: string lights (with posts baked in the scene), marquee chase, lighthouse
    const [cx, cy] = SITES.Cinema; for (let i = 0; i < 15; i++) bulbs.push([cx - 76 + i * 152 / 14, cy - 75], [cx - 76 + i * 152 / 14, cy - 47]);
    const [kx, ky] = SITES['Karaoke bar']; for (let i = 0; i < 12; i++) bulbs.push([kx - 74 + i * 148 / 11, ky - 82]);
    const [dx, dy] = SITES.Diner; for (let i = 0; i < 12; i++) bulbs.push([dx - 82 + i * 15, dy - 107]);
  }

  const draw3 = (ctx, o, x, y, k = 1) => ctx.drawImage(o.s, x - o.ox * k, y - o.oy * k, o.w * k, o.h * k);
  function spin(ctx, o, x, y, a) { ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(o.s, -o.ox, -o.oy, o.w, o.h); ctx.rotate(-a); ctx.translate(-x, -y); }
  const RIM = grow(COAST, 1).map(([x, y], i) => [x, y, y - COAST[i][1], COAST[i][0] - x]).map(([x, y, ny, nx]) => [x, y, -nx, ny]); // point + outward normal
  const DRY = RIM.map(([x, y]) => (Math.abs(x - 650) < 66 && y < 300) || Math.hypot(x - 1775, (y - 690) * 1.6) < 95); // foam skips the pier and lighthouse rock
  const LIGHTS = ['#fff3b0', '#ff8f7a', '#9fe9c8'], CLOUD = [[0, 128, 1.05, 9], [900, 1012, 1.2, 7], [1500, 150, .8, 11]], cloudX = (o, t) => (o[0] + t * o[3]) % (W + 360) - 180;

  function draw(ctx, t) {
    if (!base) return;
    ctx.drawImage(base, 0, 0, W, H);
    // two foam lines rolling out from the beach
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#fff';
    for (let k = 0; k < 2; k++) {
      const p = (t * .16 + k * .5) % 1, d = 6 + p * 30; ctx.globalAlpha = .75 * Math.sin(p * Math.PI); ctx.lineWidth = 6 - p * 3.5; ctx.beginPath();
      for (let i = 0, up = true; i <= RIM.length; i++) { const j = i % RIM.length, r = RIM[j]; if (DRY[j]) { up = true; continue; } const e = d + 4 * Math.sin(j * .55 + t * .9 + k * 2), x = r[0] + r[2] * e, y = r[1] + r[3] * e + 6; up ? ctx.moveTo(x, y) : ctx.lineTo(x, y); up = false; }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const o of live) o.palm ? spin(ctx, o, o.x, o.y, Math.sin(t * .9 + o.x) * .025) : draw3(ctx, o, o.x, o.y);
    for (let i = 0; i < BOATS.length; i++) { const b = BOATS[i], o = S[b[0]], a = Math.sin(t * 1.1 + i * 2) * .06, x = b[1] + Math.sin(t * .23 + i) * 9, y = b[2] + Math.sin(t * 1.4 + i * 1.7) * 3; ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(o.s, -o.ox * b[3], -o.oy * b[3], o.w * b[3], o.h * b[3]); ctx.rotate(-a); ctx.translate(-x, -y); }
    const w = t * .22; spin(ctx, S.wheel, FX, FY, w); for (let i = 0; i < 8; i++) { const a = w + i * TAU / 8; draw3(ctx, S['car' + i], FX + FR * Math.cos(a), FY + FR * Math.sin(a)); } draw3(ctx, S.hub, FX, FY);
    spin(ctx, S.blades, SITES['Mini golf'][0] + 33, SITES['Mini golf'][1] - 88, t * .7);
    // lights: three colours, each twinkling on its own beat
    for (let k = 0; k < 3; k++) { ctx.globalAlpha = .55 + .45 * Math.sin(t * 3.2 + k * 2.1); ctx.fillStyle = LIGHTS[k]; ctx.beginPath(); for (let i = k; i < bulbs.length; i += 3) { ctx.moveTo(bulbs[i][0] + 4, bulbs[i][1]); ctx.arc(bulbs[i][0], bulbs[i][1], 4, 0, TAU); } ctx.fill(); }
    ctx.globalAlpha = .65 + .35 * Math.sin(t * 1.8); draw3(ctx, S.glow, SITES.Lighthouse[0], SITES.Lighthouse[1] - 156, 1.1);
    ctx.globalAlpha = .1; for (const o of CLOUD) draw3(ctx, S.shade, cloudX(o, t) + 60, o[1] + (o[1] > 600 ? -60 : 95), o[2] * 1.2);
    ctx.globalAlpha = 1;
  }
  function drawFront(ctx, t) {
    if (!base) return;
    ctx.globalAlpha = .78; for (const o of CLOUD) draw3(ctx, S.cloud, cloudX(o, t), o[1], o[2]); ctx.globalAlpha = 1;
    ctx.lineCap = ctx.lineJoin = 'round'; // gulls
    for (let i = 0; i < 4; i++) {
      const x = (i * 530 + t * (34 + i * 5)) % (W + 120) - 60, y = [210, 640, 960, 330][i] + Math.sin(t * .7 + i * 2) * 26, f = Math.sin(t * 6 + i * 1.9) * 7;
      ctx.beginPath(); ctx.moveTo(x - 19, y - f); ctx.quadraticCurveTo(x - 9, y - 9 - f * .3, x, y); ctx.quadraticCurveTo(x + 9, y - 9 - f * .3, x + 19, y - f); ctx.strokeStyle = '#4d6d78'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4.5; ctx.stroke();
    }
  }
  let loading;
  const load = () => loading = loading || new Promise(done => { base = canvasFor(W, H, BAKE, bake, 0, 0).s; sprites(); done(); });
  return { W, H, nodes, places, crownSpots: [2, 6, 14, 17, 24, 28], load, draw, drawFront };
})();
