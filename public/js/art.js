// Art: every character, icon, emblem and die, returned as self-contained SVG strings.
// No ids, styles or external refs, so strings can be inlined many times or rasterised through a data: URL.
const Art = (() => {
  const INK = '#17323a', DEEP = '#075e70', SEA = '#12a5b5', CREAM = '#fff6e0', SAND = '#ffe6b0', CORAL = '#ff5a52',
    SUN = '#ffc233', GRASS = '#7cc46a', BLUE = '#2f7df6', MINT = '#12b886', PINK = '#ff8fa3', WOOD = '#c98a4b';

  // ---------- tiny drawing kit ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, k = .22) => mix(c, '#3a1d4a', k), lite = (c, k = .35) => mix(c, '#ffffff', k);
  const R = n => Math.round(n * 10) / 10;
  const E = (x, y, rx, ry, f, x2 = '') => `<ellipse cx="${R(x)}" cy="${R(y)}" rx="${R(rx)}" ry="${R(ry)}" fill="${f}" ${x2}/>`;
  const C = (x, y, r, f, x2) => E(x, y, r, r, f, x2);
  const B = (x, y, w, h, r, f, x2 = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${x2}/>`;
  const P = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
  const L = (d, c, w, x2 = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x2}/>`;
  const G = (t, s) => `<g transform="${t}">${s}</g>`;
  const O = (w = 3, c = INK) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const at = (x, y, rx, ry, a) => `${R(x + rx * Math.cos(a * Math.PI / 180))} ${R(y + ry * Math.sin(a * Math.PI / 180))}`;
  // crescent hugging the inside of an ellipse between two angles: the shadow plane of a round form
  const cres = (x, y, rx, ry, a, b, k, f, x2) => P(`M${at(x, y, rx, ry, a)}A${rx} ${ry} 0 ${b - a > 180 ? 1 : 0} 1 ${at(x, y, rx, ry, b)}A${R(rx * k)} ${R(ry * k)} 0 0 0 ${at(x, y, rx, ry, a)}Z`, f, x2);
  const glow = (x, y, rx, ry, a = 200, b = 262, w = 6, o = .55) => L(`M${at(x, y, rx, ry, a)}A${rx} ${ry} 0 0 1 ${at(x, y, rx, ry, b)}`, '#fff', w, `opacity="${o}"`);
  const ball = (x, y, rx, ry, c) => E(x, y, rx, ry, c) + cres(x, y, rx, ry, -25, 150, 1.18, dark(c)) + glow(x, y, rx - 7, ry - 7);
  const heart = (x, y, s, f, x2) => P(`M${x} ${y + s}C${x - s * 1.7} ${y - s * .1} ${x - s} ${y - s * 1.2} ${x} ${y - s * .35}C${x + s} ${y - s * 1.2} ${x + s * 1.7} ${y - s * .1} ${x} ${y + s}Z`, f, x2);
  const starD = (x, y, r, n = 5, k = .5) => 'M' + Array.from({ length: n * 2 }, (_, i) => at(x, y, i % 2 ? r * k : r, i % 2 ? r * k : r, i * 180 / n - 90)).join('L') + 'Z';

  // ---------- characters ----------
  // spec: c fur, m muzzle/belly, eye {x,y}, head shape, ears(tilt) drawn behind the head, back (tail), face extras
  const skull = (x, y, rx, ry) => ({ x, y, rx, ry, d: `M${x - rx} ${y}A${rx} ${ry} 0 0 1 ${x + rx} ${y}A${rx} ${ry} 0 0 1 ${x - rx} ${y}Z` });
  const both = f => f(-1) + f(1);
  const rot = (a, x, y, s) => G(`rotate(${R(a)} ${x} ${y})`, s);
  const ear = (tilt, x, y, d, f, inner, fi) => both(s => G(s > 0 ? '' : 'matrix(-1 0 0 1 200 0)', rot(tilt, x, y, P(d, f) + (inner ? P(inner, fi) : ''))));
  const SPEC = {
    capy: { name: 'Capy', c: '#c48a55', m: '#8f5c38', eye: [40, 70], lid: .42, mouth: 124, foot: '#6f4630',
      head: { x: 100, y: 84, rx: 61, ry: 57, d: 'M62 36C78 25 122 25 138 36C153 48 165 86 161 112C157 136 132 143 100 143C68 143 43 136 39 112C35 86 47 48 62 36Z' },
      ears: (t, c) => ear(t * .6, 140, 44, 'M130 42C128 24 154 20 157 38C158 52 142 58 134 54Z', c, 'M138 42C138 32 150 31 151 40C151 46 143 49 139 47Z', '#8f5c38'),
      face: () => P('M100 80C126 80 145 94 144 114C143 133 122 139 100 139C78 139 57 133 56 114C55 94 74 80 100 80Z', '#a56f45') + P('M100 80C126 80 145 94 144 114C143 133 122 139 100 139C130 132 136 104 100 80Z', '#8f5c38', 'opacity=".55"')
        + both(s => E(100 + s * 14, 97, 6, 4.5, '#43281c', `transform="rotate(${s * 25} ${100 + s * 14} 97)"`)),
      top: () => ball(100, 23, 17, 14, '#ff9f2e') + P('M101 12C105 3 116 3 120 7C115 14 107 17 101 12Z', '#4fa845') + L('M100 14V11', '#6f4630', 3) },
    frog: { name: 'Frog', c: '#74c947', m: '#d9f2a8', eye: [39, 50], er: 1.12, mouth: 100, wide: 1, foot: '#ffb03a', head: skull(100, 94, 69, 46),
      ears: (t, c) => both(s => C(100 + s * 39, 52, 26, c)), 
      face: () => cres(100, 94, 69, 46, 25, 155, 1.5, '#d9f2a8') + both(s => E(100 + s * 7, 80, 2.6, 2, '#3b7a2a')) + both(s => C(100 + s * 14, 58, 3.4, '#58a836') + C(100 + s * 5, 65, 2.2, '#58a836')) },
    duck: { name: 'Duck', c: '#ffdc4d', m: '#ff9330', eye: [29, 72], mouth: 0, foot: '#ff8a2a', head: skull(100, 82, 60, 55),
      ears: (t, c) => L('M100 34C96 20 86 16 80 20', c, 9) + L('M101 34C103 19 111 11 119 14', c, 10) + L('M102 36C112 28 122 27 127 31', c, 8),
      face: m => {
        const open = m === 'happy' ? 24 : m === 'wow' ? 27 : 0, sad = m === 'sad';
        return (open ? P(`M76 101C78 ${101 + open * 1.45} 122 ${101 + open * 1.45} 124 101Z`, '#e0701c') + P(`M82 102C85 ${100 + open} 115 ${100 + open} 118 102Z`, '#a62c3b') + (m === 'happy' ? E(100, 115, 11, 5, PINK) : '') : sad ? L('M80 114Q100 105 120 114', '#e0701c', 6) : L('M80 108Q100 119 120 108', '#e0701c', 7))
          + P(sad ? 'M66 108C72 90 88 86 100 86C112 86 128 90 134 108C122 103 112 101 100 101C88 101 78 103 66 108Z' : 'M65 98C74 90 87 84 100 84C113 84 126 90 135 98C130 109 114 111 100 111C86 111 70 109 65 98Z', '#ff9330')
          + L('M80 95Q88 90 97 90', '#ffd08a', 4.5) + both(s => E(100 + s * 8, 94, 2.4, 1.8, '#c95f14'));
      } },
    cat: { name: 'Cat', c: '#4b5670', m: '#fff1de', eye: [31, 78], iris: '#ffd23f', line: '#ffe9a8', mouth: 108, foot: '#fff1de', head: skull(100, 86, 65, 51),
      ears: (t, c) => ear(t, 138, 56, 'M112 44Q142 8 152 10Q164 14 161 74Z', c, 'M128 42Q146 21 149 24Q155 28 152 62Z', '#ff9fb0'),
      back: c => ({ d: 'M128 188C166 196 178 170 168 146C164 136 172 128 180 132', w: 17, c, tip: '#fff1de' }),
      face: () => P('M100 58C104 78 112 92 126 100C134 122 116 131 100 131C84 131 66 122 74 100C88 92 96 78 100 58Z', '#fff1de') + P('M92 96H108Q109 103 100 106Q91 103 92 96Z', '#ff7d92')
        + both(s => L(`M${100 + s * 46} 100L${100 + s * 74} 95M${100 + s * 46} 109L${100 + s * 73} 113`, '#fff1de', 3)) },
    axo: { name: 'Axo', c: '#ffa9c0', m: '#ffd6e0', eye: [38, 84], er: .92, mouth: 100, foot: '#f4839f', head: skull(100, 90, 66, 47),
      ears: t => both(s => [[-34, 58, 26, 36], [-6, 82, 20, 66], [18, 104, 26, 96]].map(([, y0, x1, y1]) => {
        const x = 100 + s * 52, X = 100 + s * (105 - x1), Y = y1 + t * .5 - 6;
        return L(`M${x} ${y0}Q${(x + X) / 2 + s * 4} ${(y0 + Y) / 2 - 8} ${X} ${Y}`, '#ef5f86', 13) + L(`M${x + s * 8} ${y0 - 3}Q${(x + X) / 2 + s * 4} ${(y0 + Y) / 2 - 10} ${X} ${Y - 1}`, '#ff8fab', 5);
      }).join('')),
      back: () => ({ d: 'M130 186C156 190 168 178 174 166', w: 17, c: '#ffa9c0', tip: '#ef5f86' }),
      face: () => cres(100, 90, 66, 47, 40, 140, 1.7, '#ffd6e0') + both(s => C(100 + s * 12, 56, 3, '#f58aa6') + C(100 + s * 24, 62, 2.2, '#f58aa6')) },
    coon: { name: 'Coon', c: '#9fa9b2', m: '#ffffff', eye: [30, 80], mouth: 111, foot: '#3d4650',
      head: { x: 100, y: 86, rx: 68, ry: 50, d: 'M100 34C136 34 158 54 162 80L176 94L162 99L166 112L148 115C136 128 118 136 100 136C82 136 64 128 52 115L34 112L38 99L24 94L38 80C42 54 64 34 100 34Z' },
      ears: (t, c) => ear(t, 144, 52, 'M118 44C122 14 160 8 162 36C163 52 156 62 148 68Z', c, 'M130 42C134 26 151 22 152 38C152 48 147 54 143 57Z', '#3d4650'),
      back: () => ({ d: 'M128 188C160 194 178 176 174 142', w: 24, c: '#9fa9b2', rings: '#3d4650' }),
      face: () => both(s => P(`M${100 + s * 4} 82C${100 + s * 14} 56 ${100 + s * 50} 56 ${100 + s * 62} 90C${100 + s * 58} 108 ${100 + s * 40} 106 ${100 + s * 30} 104C${100 + s * 18} 104 ${100 + s * 8} 98 ${100 + s * 4} 82Z`, '#3d4650')
        + L(`M${100 + s * 14} 55Q${100 + s * 34} 46 ${100 + s * 50} 60`, '#fff', 8)) + P('M94 40H106L104 78H96Z', '#77828c') + P('M100 84C114 86 128 104 126 115C122 130 112 133 100 133C88 133 78 130 74 115C72 104 86 86 100 84Z', '#fff') + P('M89 93Q100 87 111 93Q110 103 100 106Q90 103 89 93Z', INK) + E(97, 94, 4, 2, '#fff', 'opacity=".6"') },
    bear: { name: 'Bear', c: '#8d5636', m: '#f0c995', eye: [30, 72], mouth: 110, foot: '#6b3e26', head: skull(100, 84, 63, 55),
      ears: (t, c) => ear(t * .5, 142, 50, 'M122 40C126 16 164 18 164 44C164 60 152 66 144 66Z', c, 'M134 42C138 28 154 31 153 44C152 52 147 56 142 56Z', '#f0a987'),
      face: () => ball(100, 107, 31, 25, '#f0c995') + P('M85 90Q100 82 115 90Q114 103 100 107Q86 103 85 90Z', '#38221a') + E(95, 91, 5, 2.4, '#fff', 'opacity=".55"') },
    bun: { name: 'Bun', c: '#fff4ea', m: '#ffffff', eye: [29, 86], mouth: 111, foot: '#ffe0d6', head: skull(100, 92, 60, 48),
      ears: (t, c) => G('matrix(-1 0 0 1 200 0)', rot(t * 1.5 + 4, 122, 54, P('M106 58C99 27 108 8 122 8C137 8 141 32 134 60Z', c) + P('M114 52C109 31 114 17 122 17C131 17 132 34 126 53Z', '#ffa3b1')))
        + rot(t * 1.5 + 10, 122, 54, P('M106 58C99 27 108 8 122 8C137 8 141 32 134 60Z', c) + P('M114 52C109 31 114 17 122 17C131 17 132 34 126 53Z', '#ffa3b1')),
      back: () => ({ d: 'M136 180L139 179', w: 25, c: '#ffffff' }),
      face: () => P('M93 98H107Q108 104 100 107Q92 104 93 98Z', '#ff7d92') },
  };
  const ARMS = { // hand positions left (mirrored on the right) and elbow
    idle: [50, 176, 54, 158], happy: [24, 118, 46, 146], sad: [62, 187, 56, 166], wow: [42, 130, 40, 158] };

  function eyes(s, m) {
    const [ex, ey] = s.eye, k = s.er || 1, line = s.line || INK, rim = `stroke="${dark(s.c, .4)}" stroke-width="2.5"`;
    return both(q => {
      const x = 100 + q * ex, y = ey;
      if (m === 'happy') return L(`M${x - 13 * k} ${y + 6}Q${x} ${y - 17 * k} ${x + 13 * k} ${y + 6}`, s.id === 'coon' ? '#fff' : line, 6.5);
      const w = m === 'wow', rx = (w ? 17 : 15) * k, ry = (w ? 21 : 18) * k, px = x - q * 1.5, py = y + (m === 'sad' ? 4 : w ? 0 : 1);
      const pr = w ? 8 : 11.5 * k, ph = w ? 9.5 : 14 * k;
      return E(x, y, rx, ry, s.iris || '#fff', rim) + E(px, py, s.iris && !w ? pr * .82 : pr, ph, '#142229')
        + C(px - 3.5 * k, py - 5 * k, (w ? 3 : 4.4) * k, '#fff') + (w ? '' : C(px + 4 * k, py + 6 * k, 2.2 * k, '#fff', 'opacity=".85"'))
        + (s.lid && m === 'idle' ? P(`M${x - rx - 1.5} ${y - ry * .12}A${rx + 1.5} ${ry + 1.5} 0 0 1 ${x + rx + 1.5} ${y - ry * .12}Z`, dark(s.c, .1)) + L(`M${x - rx - 1} ${y - ry * .12}H${x + rx + 1}`, dark(s.c, .5), 3.5) : '')
        + (m === 'sad' ? P(`M${at(x, y, rx + 1.2, ry + 1.2, q < 0 ? 188 : -8)}A${rx + 1.2} ${ry + 1.2} 0 0 ${q < 0 ? 1 : 0} ${at(x, y, rx + 1.2, ry + 1.2, q < 0 ? 306 : 234)}Z`, s.id === 'coon' ? '#59646e' : dark(s.c, .12))
          + L(`M${x - q * rx * .8} ${y - ry - 5}Q${x + q * 4} ${y - ry - 1} ${x + q * (rx + 1)} ${y - 5}`, s.id === 'coon' ? '#fff' : s.line || dark(s.c, .55), 4.5) : '')
        + (w ? L(`M${x - 9} ${y - ry - 8}Q${x} ${y - ry - 14} ${x + 9} ${y - ry - 8}`, s.line || dark(s.c, .55), 4.5) : '');
    }) + (m === 'sad' ? P(`M${100 + ex + 8} ${ey + 17}q10 13 0 18q-10 -5 0 -18Z`, '#58c8f0', O(2, '#2a8fc0')) : '');
  }
  function mouth(s, m) {
    const y = s.mouth, w = s.wide ? 34 : 15, c = s.id === 'cat' || s.id === 'coon' || !s.line ? '#4a2226' : s.line;
    if (!y) return '';
    if (m === 'happy') return P(`M${100 - w * 1.05} ${y - 1}Q100 ${y + 7} ${100 + w * 1.05} ${y - 1}C${100 + w} ${y + 27} ${100 - w} ${y + 27} ${100 - w * 1.05} ${y - 1}Z`, '#8c2434', O(3.5, '#4a2226')) + E(100, y + 14, w * .5, 5, '#ff8b96');
    if (m === 'sad') return L(`M${100 - w * .75} ${y + 11}Q100 ${y - 3} ${100 + w * .75} ${y + 11}`, c, 5);
    if (m === 'wow') return E(100, y + 9, s.wide ? 15 : 9.5, 12, '#8c2434', O(3.5, '#4a2226')) + E(100, y + 15, 5.5, 3.6, '#ff8b96');
    return s.wide || s.id === 'axo' ? L(`M${100 - w * 1.1} ${y}Q100 ${y + (s.wide ? 24 : 15)} ${100 + w * 1.1} ${y}`, c, 5) : L(`M${100 - w * .9} ${y + 2}Q${100 - w * .4} ${y + 11} 100 ${y + 2}Q${100 + w * .4} ${y + 11} ${100 + w * .9} ${y + 2}`, c, 4.5);
  }

  // whole figure without the <svg> wrapper, so emblems can reuse it
  function figure(id, m = 'idle', color = CORAL, arms) {
    const s = SPEC[id] || SPEC.capy; s.id = SPEC[id] ? id : 'capy';
    const h = s.head, c = s.c, tail = s.back && s.back(c), tilt = m === 'sad' ? 24 : m === 'wow' ? -7 : m === 'happy' ? -3 : 0;
    const [hx, hy, qx, qy] = arms || ARMS[m] || ARMS.idle, sl = q => { const X = v => q < 0 ? v : 200 - v; return `M${X(74)} 150Q${X(qx)} ${qy} ${X(hx)} ${hy}`; };
    const torso = 'M72 136C62 154 60 176 66 188Q100 198 134 188C140 176 138 154 128 136Z', ears = s.ears(tilt, c);
    const leg = q => B(q < 0 ? 73 : 107, 180, 20, 24, 6, c), foot = q => E(100 + q * 19, 201, 17, 8.5, s.foot);
    const arm = q => L(sl(q), color, 20) + L(sl(q), q < 0 ? lite(color, .18) : dark(color, .12), 13) + (q < 0 ? C(hx, hy, 11.5, c) + glow(hx, hy, 7, 7, 190, 270, 3.5, .5) : C(200 - hx, hy, 11.5, c) + cres(200 - hx, hy, 11.5, 11.5, -20, 140, 1.3, dark(c, .2)));
    const front = m === 'wow' || m === 'happy';
    // one ink contour around the whole silhouette, then the shaded forms on top
    const line = `<g fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round">`
      + ears.replace(/fill="#\w+"/g, '').replace(/stroke="#\w+" stroke-width="(\d+)"/g, (_, w) => `stroke="${INK}" stroke-width="${+w + 9}"`)
      + P(h.d, INK) + P(torso, INK) + both(q => leg(q) + foot(q)).replace(/fill="#\w+"/g, '') + (s.top ? C(100, 23, 15, INK) : '') + '</g>'
      + both(q => L(sl(q), INK, 29) + C(q < 0 ? hx : 200 - hx, hy, 16, INK)) + (tail ? L(tail.d, INK, tail.w + 9) : '');
    const tailArt = tail ? L(tail.d, tail.c, tail.w) + (tail.rings ? `<path d="${tail.d}" fill="none" stroke="${tail.rings}" stroke-width="${tail.w}" stroke-dasharray="9 11" stroke-dashoffset="-14"/>` : '') + (tail.tip ? `<path d="${tail.d}" pathLength="100" fill="none" stroke="${tail.tip}" stroke-width="${tail.w}" stroke-linecap="round" stroke-dasharray="22 200" stroke-dashoffset="-80"/>` : '') : '';
    const body = both(q => leg(q) + foot(q)) + cres(119, 201, 17, 8.5, 0, 160, 1.4, dark(s.foot)) + P(torso, color)
      + P('M128 136C138 154 140 176 134 188Q117 194 100 195.500C122 182 126 160 116 138Z', dark(color, .2)) + L('M69 183Q100 192 131 183', lite(color, .4), 5)
      + heart(97, 168, 10, CREAM);
    const scarf = P('M116 146C124 158 126 168 122 180L139 178C143 164 138 152 130 142Z', lite(color, .16)) + L('M116 147C124 158 126 168 122.5 179', dark(color, .32), 3)
      + P('M56 132C66 124 134 124 144 132C151 141 146 150 138 153C116 160 84 160 62 153C54 150 49 141 56 132Z', lite(color, .12)) + P('M144 132C151 141 146 150 138 153C116 160 84 160 62 153C92 155 130 152 144 132Z', dark(color, .16)) + L('M60 139Q62 146 72 148', '#fff', 4.5, 'opacity=".5"');
    const head = ears + (s.top ? s.top() : '') + P(h.d, c) + cres(h.x, h.y, h.rx, h.ry, -12, 128, 1.16, dark(c, .16)) + glow(h.x, h.y, h.rx - 8, h.ry - 7, 208, 252, 6, .5)
      + s.face(m) + (id === 'coon' ? '' : both(q => E(100 + q * (h.rx - 17), h.y + (id === 'frog' ? 4 : 18), 9, 6, '#ff6f7d', 'opacity=".5"'))) + eyes(s, m) + mouth(s, m);
    return line + tailArt + (front ? '' : both(arm)) + body + (front ? '' : both(arm)) + scarf + head + (front ? both(arm) : '');
  }
  const svg = (w, h, s, size) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${size ? ` width="${w}" height="${h}"` : ''}>${s}</svg>`;

  // ---------- icons (48 x 48). Objects are coloured; plain interface glyphs use currentColor. ----------
  const o3 = O(3), cur = 'currentColor', Lc = (d, w = 5) => L(d, cur, w);
  const note = (x, y, k, c) => G(`translate(${x} ${y}) scale(${k})`, L('M0 0V-24L18 -28V-4', c, 5) + E(-5, 1, 6.5, 5, c) + E(13, -3, 6.5, 5, c));
  const pancake = (x, y, w, c = '#f0b055') => B(x - w, y, w * 2, 9, 4.5, c, o3) + L(`M${x - w + 6} ${y + 3}H${x + w - 10}`, '#ffd98f', 2.5);
  const ICON = {
    coin: () => C(24, 25.5, 19, '#d98a12', o3) + C(24, 22.5, 19, SUN, o3) + C(24, 22.5, 13, '#ffd968') + P(starD(24, 23, 9.5), '#e39a17') + glow(24, 22.5, 14.5, 14.5, 195, 260, 3, .9),
    crown: () => P('M6 15L15 23L24 8L33 23L42 15L38 39H10Z', SUN, o3) + P('M10 33H39L38 39H10Z', '#e39a17') + C(24, 28, 4, CORAL) + C(14, 30, 2.6, SEA) + C(34, 30, 2.6, SEA) + both(q => C(24 + q * 18, 14, 3.5, '#ffe08a', o3)) + C(24, 8, 4, '#ffe08a', o3),
    dice: () => G('rotate(-10 24 24)', B(7, 8, 34, 34, 9, '#d9e4e4', o3) + B(7, 7, 34, 30, 9, '#fff') + [[16, 16], [32, 16], [24, 24], [16, 32], [32, 32]].map(p => C(p[0], p[1], 3.6, CORAL)).join('')),
    shop: () => P('M9 20H39V41H9Z', CREAM, o3) + B(14, 27, 9, 14, 1, SEA, O(2.5)) + B(27, 27, 8, 7, 1, '#9fe0e6', O(2.5)) + P('M8 7H40L45 19C45 25 37 25 35 20C33 25 26 25 24 20C22 25 15 25 13 20C11 25 3 25 3 19Z', CORAL, o3) + P('M18 8.500H24V20C22 23.5 16 23.5 14.5 20ZM30 8.500H35L38 20C37 23 36 22 35 20Z', '#fff'),
    lucky: () => L('M25 26Q27 38 34 43', '#2c8a4e', 4.5) + [45, 135, 225, 315].map(a => rot(a, 24, 22, heart(24, 11.5, 8.5, '#3fbf6b', O(2.5)))).join('') + [45, 135, 225, 315].map(a => rot(a, 24, 22, heart(24, 11.5, 7.3, '#3fbf6b') + L('M24 21V14', '#9be8a8', 2))).join(''),
    oops: () => P('M10 6C20 26 30 32 45 27C44 40 22 46 11 30C5 21 5 12 10 6Z', '#ffd84a', o3) + P('M13 29C22 39 36 39 43 31C38 42 21 43 13 29Z', '#e3a51d') + P('M8 5L14 4L13 10L9 10Z', '#7a5a2a', O(2)) + L('M34 6V14M42 9L38 16M26 9L30 16', CORAL, 4),
    play: () => P('M14 9Q14 5 18 7L39 21Q43 24 39 27L18 41Q14 43 14 39Z', cur),
    pen: () => P('M8 40L11 29L32 8Q35 5 38 8L40 10Q43 13 40 16L19 37Z', SUN, o3) + P('M8 40L11 29L19 37Z', SAND, o3) + P('M8 40L9.5 35L13 38.500Z', INK) + P('M28 12L36 20L40 16Q43 13 40 10L38 8Q35 5 32 8Z', PINK, o3),
    mask: () => P('M6 10Q24 16 42 10C44 30 36 43 24 43C12 43 4 30 6 10Z', CREAM, o3) + P('M42 10C44 30 36 43 24 43C36 36 38 24 36 12Z', '#f0d9a8') + L('M12 21Q16 16 20 21M28 21Q32 16 36 21', INK, 3.5) + P('M13 28Q24 33 35 28Q33 39 24 39Q15 39 13 28Z', CORAL, O(2.5)),
    talk: () => P('M10 7H38Q44 7 44 13V27Q44 33 38 33H25L14 42V33H10Q4 33 4 27V13Q4 7 10 7Z' + [15, 24, 33].map(x => `M${x - 3} 20a3 3 0 0 0 6 0a3 3 0 0 0 -6 0Z`).join(''), cur, 'fill-rule="evenodd"'),
    hum: () => note(16, 37, 1.05, cur),
    grid: () => [6, 19, 32].map(x => [6, 19, 32].map(y => B(x, y, 10, 10, 3, cur)).join('')).join(''),
    board: () => B(4, 7, 40, 28, 5, SEA, o3) + [9, 20, 31].map(x => B(x, 12, 8, 7, 2, SUN) + B(x, 22, 8, 7, 2, x === 20 ? CORAL : SUN)).join('') + L('M16 36L12 43M32 36L36 43', INK, 4),
    heart: () => heart(24, 24, 17, CORAL, o3) + L('M12 18Q13 12 18 12', '#fff', 3.5, 'opacity=".8"'),
    bomb: () => C(21, 28, 15.5, '#33505a', o3) + cres(21, 28, 15, 15, -20, 140, 1.2, '#203941') + L('M31 16Q36 8 42 12', WOOD, 4) + P(starD(42, 11, 7, 6), SUN, O(1.5, CORAL)) + L('M12 25Q13 19 18 18', '#fff', 3.5, 'opacity=".7"'),
    brain: () => P('M23 8C18 3 10 7 11 13C5 15 4 23 8 26C5 32 10 39 16 38C18 43 23 42 24 39C25 42 30 43 32 38C38 39 43 32 40 26C44 23 43 15 37 13C38 7 30 3 25 8Z', PINK, o3) + L('M24 10V38M16 15Q20 17 18 22M12 26Q17 25 18 30M32 15Q28 17 30 22M36 26Q31 25 30 30', '#c94f6d', 3),
    target: () => C(24, 24, 19, '#fff', o3) + C(24, 24, 15.5, CORAL) + C(24, 24, 10.5, '#fff') + C(24, 24, 5.5, CORAL) + L('M24 24L38 10', INK, 3.5) + P('M35 13L36 6L41 3V7L45 8L42 13Z', SUN, O(2)),
    bolt: () => P('M27 3L9 27H21L18 45L39 19H26Z', SUN, o3) + L('M24 11L15.5 23', '#fff3c0', 3),
    swap: () => Lc('M8 17H37M29 8L38 17L29 26', 5.5) + Lc('M40 33H11M19 24L10 33L19 42', 5.5),
    steal: () => P('M11 20C6 34 8 43 24 43C40 43 42 34 37 20Q24 25 11 20Z', '#5c7f88', o3) + P('M37 20C42 34 40 43 24 43C35 38 35 28 32 21Z', '#456670') + P('M13 20Q9 10 18 12Q24 5 30 12Q39 10 35 20Q24 25 13 20Z', '#7fa3ab', o3) + L('M14 20Q24 24 34 20', CORAL, 4) + C(24, 33, 6.5, SUN) + P(starD(24, 33, 4), '#d98a12'),
    steps: () => [[16, 31, -8], [32, 15, 12]].map(([x, y, a]) => rot(a, x, y, E(x, y - 3, 6.5, 8.5, cur) + E(x, y + 11, 5, 4.5, cur))).join(''),
    phone: () => P('M18 3H30Q36 3 36 9V39Q36 45 30 45H18Q12 45 12 39V9Q12 3 18 3ZM17 9V34H31V9ZM21.6 39.5a2.4 2.4 0 0 0 4.8 0a2.4 2.4 0 0 0 -4.8 0Z', cur, 'fill-rule="evenodd"'),
    tv: () => P('M9 8H39Q45 8 45 14V30Q45 36 39 36H9Q3 36 3 30V14Q3 8 9 8ZM8 13V31H40V13Z', cur, 'fill-rule="evenodd"') + Lc('M16 42H32', 5),
    people: () => C(16, 15, 7.5, cur) + P('M3 40Q3 26 16 26Q29 26 29 40Z', cur) + C(34, 17, 6, cur) + P('M32 40Q32 31 28 26.500Q34 24 39 27Q45 30 45 40Z', cur),
    gear: () => `<path fill-rule="evenodd" fill="${cur}" d="${'M' + Array.from({ length: 32 }, (_, i) => at(24, 24, i % 4 < 2 ? 21 : 15.5, i % 4 < 2 ? 21 : 15.5, i * 11.25)).join('L')}ZM24 17A7 7 0 0 0 24 31A7 7 0 0 0 24 17Z" stroke="${cur}" stroke-width="2" stroke-linejoin="round"/>`,
    sound: () => P('M5 18H12L23 9V39L12 30H5Z', cur, O(3, cur)) + Lc('M30 17Q35 24 30 31M36 11Q45 24 36 37', 4.5),
    mute: () => P('M5 18H12L23 9V39L12 30H5Z', cur, O(3, cur)) + Lc('M31 18L43 30M43 18L31 30', 5),
    check: () => Lc('M8 26L19 37L40 12', 8), cross: () => Lc('M11 11L37 37M37 11L11 37', 8),
    star: () => P(starD(24, 25, 20), SUN, O(4)) + P(starD(24, 25, 18), SUN) + L('M24 13L20.5 20.500L14 21.5', '#fff3c0', 3),
    clock: () => `<circle cx="24" cy="24" r="17.5" fill="none" stroke="${cur}" stroke-width="5.5"/>` + Lc('M24 14V25L31 29', 4.5),
    vote: () => P('M9 24H16V42H9Q6 42 6 39V27Q6 24 9 24Z', cur) + P('M19 24L25 7Q31 6 31 13L30 20H39Q44 20 43 25L40 38Q39 42 35 42H19Z', cur),
    sort: () => [[8, 34], [20, 24], [32, 14]].map(([y, w]) => B(5, y, w, 8, 4, cur)).join('') + '',
    pancake: () => pancake(24, 34, 18) + pancake(24, 26, 16) + pancake(24, 18, 17) + P('M10 18C10 11 38 11 38 18C36 22 33 19 32 24C31 29 27 27 27 22Q18 24 10 18Z', '#b5651d', O(2)) + B(19, 9, 11, 8, 2, '#ffe58a', O(2.5)),
    rope: () => ['M11 19C16 40 44 26 38 37C33 45 15 45 10 37C4 26 32 40 37 19'].map(d => L(d, INK, 8.5) + L(d, '#e0a95e', 4)).join('') + both(q => rot(q * 12, 24 + q * 13, 14, B(24 + q * 13 - 4.5, 4, 9, 18, 4, CORAL, O(2.5)))),
    pause: () => B(10, 7, 10, 34, 4, cur) + B(28, 7, 10, 34, 4, cur),
    home: () => P('M24 5L4 23Q4 26 9 25V39Q9 42 12 42H19V31H29V42H36Q39 42 39 39V25Q44 26 44 23Z', cur, O(2, cur)),
    edit: () => P('M16 33L18 25L36 7Q38 5 40 7L42 9Q44 11 42 13L24 31Z', cur) + Lc('M23 11H11Q7 11 7 15V37Q7 41 11 41H33Q37 41 37 37V26', 5),
    back: () => Lc('M22 9L8 24L22 39M9 24H40', 7),
  };

  // ---------- emblems (240 x 240) ----------
  const O5 = O(5);
  // badge: chunky rounded tile, lower lip + sunburst rays + light edge
  const badge = (c, art, floor) => B(12, 18, 216, 214, 50, dark(c, .42)) + B(12, 8, 216, 212, 50, c)
    + Array.from({ length: 9 }, (_, i) => P(`M120 114L${at(120, 114, 104, 102, i * 40 - 4)}L${at(120, 114, 104, 102, i * 40 + 14)}Z`, lite(c, .22), 'opacity=".6"')).join('')
    + (floor ? P('M12 168Q120 142 228 168V170Q228 220 178 220H62Q12 220 12 170Z', floor) : '') + L('M24 74Q24 22 70 20', '#fff', 7, 'opacity=".5"') + art;
  const who = (id, m, col, x, y, k, arms) => G(`translate(${x - 100 * k} ${y - 208 * k}) scale(${k})`, E(104, 209, 48, 8, INK, 'opacity=".22"') + figure(id, m, col, arms));
  const bubble = (x, y, w, h, c, tail) => P(`M${x + 18} ${y}H${x + w - 18}Q${x + w} ${y} ${x + w} ${y + 18}V${y + h - 18}Q${x + w} ${y + h} ${x + w - 18} ${y + h}H${x + (tail > 0 ? w * .72 : w * .48)}L${x + (tail > 0 ? w * .8 : w * .2)} ${y + h + 22}L${x + (tail > 0 ? w * .5 : w * .26)} ${y + h}H${x + 18}Q${x} ${y + h} ${x} ${y + h - 18}V${y + 18}Q${x} ${y} ${x + 18} ${y}Z`, c, O5);
  const qm = (x, y, k, c, w = 11) => G(`translate(${x} ${y}) scale(${k})`, L('M-14 -14C-14 -36 17 -36 17 -14C17 0 0 0 0 14', c, w) + C(0, 31, w * .62, c));
  const stackArt = (x, y, n, w) => Array.from({ length: n }, (_, i) => { const dx = [0, 5, -4, 6, -2][i], Y = y - i * 21; return B(x - w + dx, Y - 22, w * 2, 23, 11, '#e99a3c', O5) + B(x - w + dx + 5, Y - 19, w * 2 - 14, 8, 4, '#ffd48a'); }).join('');
  const EMBLEM = {
    phone: () => badge('#ff9f5a', who('bun', 'wow', CORAL, 62, 208, .5) + who('frog', 'happy', BLUE, 178, 208, .5) + B(30, 34, 74, 58, 8, '#fff', O5) + heart(67, 64, 17, CORAL) + B(136, 34, 74, 58, 8, '#fff', O5) + L('M150 72Q158 44 172 60T198 52', INK, 6) + C(190, 74, 5, INK) + L('M108 52Q120 40 132 52M124 42L133 53L120 56', INK, 6), '#d9663a'),
    wrote: () => badge('#7cc46a', G('rotate(-9 90 110)', B(38, 42, 112, 134, 10, '#fff', O5) + L('M56 70H130M56 92H118M56 114H132', '#b9c9cc', 9)) + G('rotate(10 160 130)', B(104, 62, 104, 128, 10, CREAM, O5) + qm(156, 122, 1.5, CORAL)) + who('capy', 'idle', SUN, 66, 214, .46), '#4b9a55'),
    spy: () => badge('#5b8def', who('axo', 'happy', CORAL, 62, 206, .5) + who('bear', 'happy', SUN, 178, 206, .5) + who('coon', 'idle', INK, 120, 216, .72) + P('M70 92H170Q172 78 152 78L146 44Q120 34 94 44L88 78Q68 78 70 92Z', INK, O5) + B(89, 66, 62, 10, 2, CORAL), '#3358b5'),
    sofa: () => badge('#58c4e8', who('cat', 'wow', BLUE, 46, 204, .56) + who('duck', 'happy', MINT, 194, 204, .56) + G('rotate(-6 120 140)', B(62, 96, 116, 54, 16, CORAL, O5) + B(50, 116, 30, 46, 12, dark(CORAL, .14), O5) + B(160, 116, 30, 46, 12, dark(CORAL, .14), O5) + B(78, 130, 84, 28, 8, lite(CORAL, .25), O5)) + L('M96 66V48M120 60V38M144 66V48', '#fff', 7), '#d9a95e'),
    charades: () => badge('#ff8a4c', P('M120 14L30 190H210Z', '#fff3c0', 'opacity=".5"') + E(120, 192, 88, 18, '#fff3c0') + who('frog', 'wow', BLUE, 120, 196, .84, [22, 96, 40, 142])
      + L('M36 104L25 93M34 126H22M204 104L215 93M206 126H218', '#fff', 7), '#c74a3a'),
    taboo: () => badge('#2fb3bf', who('coon', 'idle', SUN, 78, 212, .68) + bubble(100, 26, 114, 78, '#fff', -1) + L('M124 54H190M124 76H172', '#b9c9cc', 10) + `<circle cx="172" cy="150" r="37" fill="#fff" stroke="${INK}" stroke-width="21"/><circle cx="172" cy="150" r="37" fill="none" stroke="${CORAL}" stroke-width="12"/>` + L('M146 124L198 176', CORAL, 12), DEEP),
    hum: () => badge('#ffb52e', who('duck', 'happy', MINT, 104, 212, .82, [44, 172, 48, 156]) + [[168, 80, 1.5, CORAL], [48, 74, 1.1, '#fff'], [190, 142, 1, BLUE]].map(([x, y, k, c]) => note(x, y, k, INK).replace(/stroke-width="5"/, 'stroke-width="12"').replace(/rx="6.5" ry="5"/g, 'rx="10" ry="8.5"') + note(x, y, k, c)).join(''), '#e8783a'),
    draw: () => badge('#58c4e8', L('M74 150L52 214M166 150L188 214', INK, 17) + L('M74 150L52 214M166 150L188 214', WOOD, 8) + B(40, 40, 160, 126, 10, WOOD, O5) + B(51, 50, 138, 104, 5, '#fffdf6') + L('M68 132C72 84 96 74 104 100S128 138 142 104', BLUE, 9) + heart(94, 76, 11, CORAL) + C(160, 74, 11, SUN)
      + G('translate(142 106) rotate(42)', P('M0 0L-12 -26H12Z', SAND, O5) + P('M0 0L-5 -11H5Z', INK) + B(-12, -92, 24, 66, 0, SUN, O5) + B(2, -90, 8, 62, 0, '#e39a17') + B(-12, -110, 24, 18, 7, PINK, O5)), '#3f9d62'),
    board: () => badge('#ff6f61', B(32, 34, 176, 120, 16, DEEP, O5) + [0, 1, 2, 3].map(c => [0, 1, 2].map(r => B(43 + c * 40, 45 + r * 34, 34, 28, 6, r === 1 && c === 2 ? CREAM : r === 0 ? SUN : SEA) + (r === 1 && c === 2 ? '' : B(51 + c * 40, 56 + r * 34, 18, 6, 3, r ? '#bdeef2' : '#fff6d5'))).join('')).join('') + qm(140, 92, .36, CORAL, 14)
      + [[70, CORAL], [120, SUN], [170, MINT]].map(([x, c]) => B(x - 21, 180, 42, 34, 8, '#fff', O5) + E(x, 180, 15, 9, dark(c, .3), O(4)) + E(x, 175, 15, 9, c, O(4))).join(''), '#b83a44'),
    takeover: () => badge('#4a9ff5', [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => { const x = 120 + (c - r) * 27, y = 104 + (c + r) * 13.5, k = c + r < 2 || (c === 0 && r === 2) ? BLUE : c > 1 || (c === 1 && r === 1) ? CORAL : r > 2 ? MINT : SUN; return P(`M${x} ${y}L${x + 27} ${y + 13.5}L${x} ${y + 27}L${x - 27} ${y + 13.5}Z`, k, O(4)); }).join('')).join('')
      + who('bear', 'happy', CORAL, 176, 158, .47) + who('cat', 'wow', BLUE, 66, 158, .47) + P('M116 60L128 36L118 38L126 18L104 44L114 43Z', SUN, O(4)), '#2a68c8'),
    potato: () => badge('#ffcf4d', P('M58 128C54 78 104 62 138 74C182 84 194 126 182 162C170 200 104 210 74 186C60 174 60 150 58 128Z', '#c98a4b', O5) + P('M182 162C170 200 104 210 74 186C130 190 162 158 168 98C186 114 188 142 182 162Z', '#a86a34') + L('M74 116Q80 92 104 86', '#eebc80', 8)
      + [[88, 168], [152, 108], [146, 172]].map(([x, y]) => E(x, y, 6, 4, '#8a5427')).join('') + both(q => E(118 + q * 24, 130, 13, 16, '#fff', O(3)) + C(118 + q * 21, 132, 7, INK) + L(`M${118 + q * 12} 108L${118 + q * 34} 102`, INK, 6)) + P('M102 156Q118 150 134 156Q132 174 118 174Q104 174 102 156Z', '#8c2434', O(4)) + L('M106 159H130', '#fff', 5)
      + L('M124 72Q124 46 150 46', INK, 13) + L('M124 72Q124 46 150 46', '#fff', 6) + P(starD(162, 44, 25, 8, .55), CORAL, O5) + P(starD(162, 44, 13, 8, .55), '#fff3c0') + L('M36 96Q26 84 36 72T36 48M206 92Q216 80 206 68', '#fff', 7), '#e8903a'),
    meld: () => badge('#ff8fa3', who('bun', 'happy', CORAL, 66, 214, .58) + who('axo', 'happy', SUN, 172, 214, .55) + P('M60 78C40 42 86 20 112 36C140 10 206 26 186 70C200 100 158 112 134 98C108 116 66 108 60 78Z', '#fff', O5) + [[96, 116, 7], [84, 128, 4], [150, 116, 7], [160, 128, 4]].map(p => C(p[0], p[1], p[2], '#fff', O(3))).join('') + P(starD(124, 68, 29), SUN, O5) + P(starD(124, 68, 25), SUN), '#d95c7c'),
    know: () => badge('#36c08e', who('capy', 'idle', MINT, 82, 214, .74) + rot(9, 168, 100, B(126, 40, 82, 110, 13, '#fffdf6', O5) + B(134, 48, 66, 94, 8, '#ffe0dc') + heart(167, 96, 34, CORAL) + qm(167, 88, .72, '#fff', 13)) + L('M112 164L142 146', INK, 26) + L('M114 163L141 147', MINT, 15) + C(146, 144, 12, '#c48a55', O(4)), '#1f8d68'),
    likely: () => badge('#b98be0', [[42, 62, 1, CORAL], [198, 62, -1, BLUE], [42, 200, 1, SUN], [198, 200, -1, MINT]].map(([x, y, q, c], i) => G(`translate(${x} ${y}) scale(${q} 1) rotate(${i < 2 ? 22 : -30})`, B(-30, -17, 40, 34, 8, c, O5) + P('M8 -16H28L54 -9Q62 -2 54 5L34 6Q38 20 26 21H8Z', '#ffd9b0', O5) + L('M30 6H20M28 14H20', '#d99a68', 4))).join('') + who('cat', 'wow', '#ff8a4c', 120, 210, .74) + G('translate(92 28) scale(1.15)', ICON.crown())),
    closest: () => badge('#ffd25a', C(114, 122, 78, '#fff', O5) + C(114, 122, 64, CORAL) + C(114, 122, 47, '#fff') + C(114, 122, 31, SEA) + C(114, 122, 13, SUN) + cres(114, 122, 78, 78, -10, 120, 1.12, INK, 'opacity=".16"')
      + [[120, 116, 74, -62, CORAL], [82, 158, -44, 40, MINT], [150, 160, 52, 34, BLUE]].map(([x, y, dx, dy, c]) => L(`M${x} ${y}L${x + dx} ${y + dy}`, INK, 13) + L(`M${x} ${y}L${x + dx} ${y + dy}`, '#dfe9ea', 5) + L(`M${x + dx * .55} ${y + dy * .55}L${x + dx} ${y + dy}`, INK, 25) + L(`M${x + dx * .55} ${y + dy * .55}L${x + dx} ${y + dy}`, c, 15)).join('')),
    sort: () => badge('#3bb4c1', B(34, 48, 78, 140, 10, CORAL, O5) + B(128, 48, 78, 140, 10, SUN, O5) + C(98, 122, 6, INK) + C(192, 122, 6, INK) + qm(68, 104, 1.05, '#fff', 13) + qm(162, 104, 1.05, '#fff', 13) + who('frog', 'wow', BLUE, 120, 216, .5), '#1c7f8c'),
    rope: () => badge('#7ed0f0', E(120, 206, 46, 7, INK, 'opacity=".25"') + G('translate(40 16) scale(.8)', figure('bun', 'happy', CORAL, [10, 136, 40, 152])) + L('M42 128C-4 234 244 234 198 128', INK, 14) + L('M42 128C-4 234 244 234 198 128', '#fff', 6.5) + rot(24, 44, 124, B(34, 96, 19, 42, 8, CORAL, O5)) + rot(-24, 196, 124, B(187, 96, 19, 42, 8, SUN, O5)) + C(47, 124, 11, '#fff4ea', O(4)) + C(193, 124, 11, '#fff4ea', O(4)) + L('M78 196L70 206M162 196L170 206', '#fff', 6), '#e0a95e'),
    mash: () => badge('#2fae86', E(120, 178, 86, 32, INK) + E(120, 170, 82, 30, '#e8eef0', O5) + P('M62 142V160C62 190 178 190 178 160V142Z', '#b8322f', O5) + E(120, 142, 58, 25, CORAL, O5) + L('M76 138Q90 124 116 122', '#fff', 6, 'opacity=".6"')
      + P('M98 26H146V88Q160 82 168 92L160 122Q152 138 134 138Q112 140 104 122L92 104Q88 90 100 92Z', '#ffd9b0', O5) + P('M146 88Q160 82 168 92L160 122Q152 138 134 138Q148 120 146 88Z', '#eab487') + B(90, 16, 64, 34, 10, SUN, O5) + L('M116 104V122M132 104V122', '#d99a68', 5) + L('M46 112L28 100M42 138L22 138M194 112L212 100M198 138L218 138', '#fff', 8), '#1c7f62'),
    stack: () => badge('#ff9a5c', E(120, 204, 84, 14, '#fff', O5) + stackArt(120, 200, 5, 58) + P('M66 100C68 84 170 84 174 100C172 112 160 104 158 124C156 142 142 138 142 118C142 108 132 110 126 112C116 114 104 110 100 128C96 142 84 136 86 118C88 104 68 112 66 100Z', '#a3551a', O5) + L('M82 98Q100 92 118 92', '#e09a58', 6) + rot(-8, 118, 80, B(100, 64, 40, 24, 5, '#ffe58a', O5) + B(104, 67, 26, 7, 3, '#fffbe0')) + L('M52 40H188', '#fff', 6, 'opacity=".8" stroke-dasharray="2 14"'), '#d8623a'),
    ten: () => badge('#ff6b6b', B(106, 20, 28, 26, 6, '#dfe9ea', O5) + rot(42, 120, 128, B(110, 34, 20, 20, 5, '#dfe9ea', O5)) + C(120, 130, 78, DEEP, O5) + C(120, 126, 78, SUN, O5) + C(120, 126, 60, '#fffdf6', O(4)) + cres(120, 126, 60, 60, -10, 130, 1.12, '#dfe9d8') + Array.from({ length: 12 }, (_, i) => L(`M${at(120, 126, 52, 52, i * 30)}L${at(120, 126, i % 3 ? 48 : 45, i % 3 ? 48 : 45, i * 30)}`, INK, 5)).join('')
      + L('M92 110L102 102V152', INK, 14) + `<ellipse cx="138" cy="127" rx="16" ry="24" fill="none" stroke="${INK}" stroke-width="14"/>` + L('M92 110L102 102V152', CORAL, 7) + `<ellipse cx="138" cy="127" rx="16" ry="24" fill="none" stroke="${CORAL}" stroke-width="7"/>`),
    quick: () => badge('#5b8def', B(48, 26, 78, 186, 26, INK) + B(54, 32, 66, 174, 21, '#33505a') + [[62, '#7a3a3c'], [119, '#86692a'], [176, '#3be07f']].map(([y, c], i) => (i === 2 ? C(87, y, 34, '#3be07f', 'opacity=".35"') : '') + C(87, y, 23, c, O(4)) + glow(87, y, 15, 15, 200, 262, 5, i === 2 ? .9 : .3)).join('') + P('M180 34L128 124H162L146 204L214 100H178L200 34Z', SUN, O5) + L('M178 48L144 112', '#fff3c0', 7), '#3563c4'),
  };

  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return {
    chars: Object.keys(SPEC).map(id => ({ id, name: SPEC[id].name })),
    char: (id, mood = 'idle', color = CORAL) => svg(200, 220, figure(id, mood, color), 1),
    icon: name => svg(48, 48, ICON[name] ? ICON[name]() : C(24, 24, 10, cur)),
    emblem: id => svg(240, 240, EMBLEM[id] ? EMBLEM[id]() : badge(SEA, P(starD(120, 116, 70), SUN, O5))),
    die: n => svg(100, 100, B(5, 7, 90, 89, 22, INK) + B(8, 9, 84, 83, 19, '#d5dfe0') + B(8, 8, 84, 76, 19, '#ffffff') + L('M17 32Q17 17 32 17', '#eaf3f3', 5)
      + (PIPS[n] || PIPS[1]).map(i => { const x = 26 + (i % 3) * 24, y = 23 + Math.floor(i / 3) * 24, r = n === 1 ? 14 : 9; return C(x, y + 1.5, r, n === 1 ? '#b8322f' : '#0b2027') + C(x, y, r - .5, n === 1 ? CORAL : INK) + C(x - r * .3, y - r * .35, r * .25, '#fff', 'opacity=".5"'); }).join('')),
  };
})();
