/* Double Date sound: every cue and tune is synthesised here with WebAudio (no files).
   engine(ctx) works on a live or an offline context, so tests can render it (see Snd.engine). */
(function () {
  'use strict';

  // ---------- helpers ----------
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pc = s => PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
  const midi = s => 12 * (+s.slice(-1) + 1) + pc(s);
  const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 6: [0, 4, 7, 9] };

  // 'C Am F#m7' -> chords with ukulele voicings (each open string G C E A raised to the nearest chord tone)
  const chords = str => str.split(/[\s|]+/).filter(Boolean).map(s => {
    const [, r, k] = /^([A-G][#b]?)(.*)$/.exec(s);
    const root = pc(r), tones = KIND[k].map(i => (root + i + 12) % 12);
    const uke = [67, 60, 64, 69].map(n => { while (!tones.includes(n % 12)) n++; return n; });
    return { root, kind: KIND[k], uke };
  });
  // 'E5 G5/2 - -/2 | ...' : notes with a length in eighths; every bar adds up to 8. Result maps step -> [midi, length]
  const melody = str => {
    const out = {};
    str.split('|').forEach((bar, b) => {
      let e = 0;
      bar.trim().split(/\s+/).forEach(tok => {
        const [n, len] = tok.split('/'), l = +(len || 1);
        if (n !== '-') out[b * 16 + e * 2] = [midi(n), l];
        e += l;
      });
      if (e !== 8) throw new Error('bar ' + b + ' has ' + e + ' eighths');
    });
    return out;
  };

  // ---------- tunes ----------
  // Patterns: bass and strum are 8 eighths, drums are 16 sixteenths.
  // bass: r root, f fifth, t third, o octave, a step into the next chord. strum: D down, U up, x muted chop.
  // lead: one instrument per 4-bar phrase (w whistle, m marimba, u ukulele).
  const TUNES = {
    board: {
      bpm: 112, swing: .3, vol: 1, lead: 'wwmm',
      ch: 'C Am F G | C Am Dm G | F G Em Am | F G C G7',
      bass: 'r.f.r.ta', strum: '..D.xUDU', kick: 'k.......k.......', snap: '....s.......s...', shake: 'h.l.h.l.h.l.h.l.',
      mel: `G4 C5 E5 - D5 C5 E5/2 | - A4 C5 E5 D5/2 C5/2 | A4 C5 F5 - E5 D5 C5/2 | D5/2 B4 D5 G4/2 -/2 |
            G4 C5 E5 - G5 E5 C5/2 | - A4 C5 E5 A5/2 G5/2 | F5 E5 D5 - F5 E5 D5/2 | B4 D5 G5/2 -/4 |
            A5 F5 C5 F5 A5/2 G5 F5 | G5 D5 B4 D5 G5/2 F5 D5 | E5 - G5 - B5 G5 E5/2 | A5 G5 E5 C5 E5/2 -/2 |
            F5 A5 F5 C5 D5 F5 -/2 | D5 G5 D5 B4 C5 D5 -/2 | E5 - D5 - C5 G4 E4 G4 | C5/2 -/2 D5 - B4 -`
    },
    think: {
      bpm: 88, swing: .22, vol: 1.1, lead: 'mumu', arp: 1,
      ch: 'FM7 Dm7 Gm7 C7 | FM7 Dm7 BbM7 C7 | BbM7 Am7 Gm7 C7 | BbM7 C7 F6 C7',
      bass: 'r...f..a', strum: '', kick: '', snap: '', shake: 'l...h...l...h...', wood: 'o...........o...',
      mel: `C5/2 A4/2 -/4 | -/2 D5 C5 A4/4 | Bb4/2 D5/2 -/4 | -/2 E5 D5 C5/4 |
            C5/2 F5/2 -/4 | -/2 E5 D5 A4/4 | D5/2 F5/2 -/4 | E5/3 D5 C5/4 |
            D5 F5 -/2 A5/2 F5/2 | C5 E5 -/2 G5/2 E5/2 | Bb4 D5 -/2 F5/2 D5/2 | E5/4 -/4 |
            F5/2 D5/2 Bb4/4 | E5/2 C5/2 G4/4 | A4/2 C5/2 F5/4 | -/8`
    },
    arcade: {
      bpm: 144, swing: 0, vol: .88, lead: 'mmwm',
      ch: 'G G C D | G Em C D | Em C G D | C D G D7',
      bass: 'rorofofa', strum: 'x.DUx.DU', kick: 'k...k...k...k...', snap: '....s.......s..s', shake: 'l.h.l.h.l.h.l.hh',
      mel: `D5 G5 B5 G5 A5 G5 D5/2 | D5 G5 B5 G5 D6/2 B5/2 | C6 B5 A5 G5 E5 G5 A5/2 | F#5 A5 D5 F#5 A5/2 -/2 |
            D5 G5 B5 G5 A5 G5 D5/2 | E5 G5 B5 G5 E5/2 G5/2 | E5 G5 C6 B5 A5 G5 E5/2 | D5 E5 F#5 A5 D6/2 -/2 |
            B5/3 A5 G5/2 E5/2 | G5/3 E5 C5/2 E5/2 | D5/3 G5 B5/2 G5/2 | A5/4 F#5/2 D5/2 |
            E5 G5 E5 G5 C6 G5 E5 G5 | F#5 A5 F#5 A5 D6 A5 F#5 A5 | B5 - G5 - D5 G5 B5 - | G5/2 -/2 A5 F#5 D5 -`
    },
    tense: {
      bpm: 104, swing: .12, vol: 1.05, lead: 'mmum',
      ch: 'Am Am F E7 | Am Am Dm E7 | Dm Am Dm E7 | F Dm E7 E7',
      bass: 'r.r.r.fa', strum: '..x...x.', kick: 'k.....k.k.......', snap: '', shake: 'l.l.h.l.l.l.h.l.', wood: 'o...i...o...i...',
      mel: `A4 - C5 - E5 - D#5 E5 | -/4 C5 B4 A4/2 | A4 - C5 - F5 - E5 F5 | -/4 E5 D5 B4/2 |
            A4 - C5 - E5 - D#5 E5 | -/4 A5 G5 E5/2 | F5 - D5 - A4 - D5 F5 | E5/2 G#4/2 B4/2 -/2 |
            D5 E5 F5 - D5/2 A4/2 | C5 D5 E5 - C5/2 A4/2 | D5 E5 F5 - A5/2 F5/2 | E5/2 D5/2 B4/2 G#4/2 |
            A4 C5 F5 C5 A4 C5 F5 C5 | A4 D5 F5 D5 A4 D5 F5 D5 | G#4 B4 D5 B4 E5 D5 B4 D5 | E5 - E5 - G#4 B4 -/2`
    },
    party: {
      bpm: 126, swing: .1, vol: 1, lead: 'wmwm',
      ch: 'D A Bm G | D A G A | G A F#m Bm | G A D A7',
      bass: 'r.orf.oa', strum: 'D.DUxUDU', kick: 'k...k...k...k...', snap: '....s.......s...', shake: 'l.h.l.h.l.h.lhh.',
      mel: `F#5/2 A5 F#5 -  D5 E5 F#5 | E5/2 C#5 A4 -/2 A4 C#5 | D5/2 F#5 D5 - B4 C#5 D5 | B4/2 D5/2 G5/2 -/2 |
            A5 F#5 D5 F#5 A5 F#5 D5/2 | E5 A5 C#5 E5 A5/2 -/2 | B5 G5 D5 G5 B5/2 A5 G5 | A5/2 E5/2 C#5/2 -/2 |
            B5/3 A5 G5/2 D5/2 | C#5/3 E5 A5/4 | A5/3 F#5 C#5/2 F#5/2 | B4/2 D5/2 F#5/4 |
            G5 B5 G5 D5 G5 B5 G5/2 | A5 E5 C#5 E5 A5 E5 A5/2 | F#5 - A5 - D5 E5 F#5 D5 | D5/2 -/2 E5 C#5 A4 -`
    },
    win: {
      bpm: 120, swing: .25, vol: 1.05, lead: 'wmwm',
      ch: 'F C Dm Bb | F C Bb C | Bb C Am Dm | Bb C F C7',
      bass: 'r.f.r.fa', strum: 'D.DU.UDU', kick: 'k.......k.k.....', snap: '....s.......s...', shake: 'h.l.h.l.h.l.h.l.',
      mel: `C5 F5 A5/3 G5 F5/2 | G5/2 E5 C5 -/4 | D5 F5 A5/3 G5 F5/2 | D5/2 F5/2 Bb5/2 -/2 |
            C5 F5 A5 F5 C6/2 A5/2 | G5 E5 C5 E5 G5/2 -/2 | Bb5 A5 G5 F5 D5 F5 Bb5/2 | G5 A5 Bb5 G5 C6/2 -/2 |
            Bb5/3 A5 G5/2 F5/2 | G5/3 F5 E5/2 C5/2 | A5/3 G5 E5/2 C5/2 | F5/2 E5/2 D5/4 |
            D5 F5 Bb5 F5 D5 F5 Bb5/2 | E5 G5 C6 G5 E5 G5 C6/2 | A5 - F5 - C5 F5 A5 - | F5/2 -/2 G5 E5 C5 -`
    }
  };

  // ---------- engine ----------
  function engine(ctx) {
    const sr = ctx.sampleRate;
    const node = (make, set, to) => {
      const n = ctx[make]();
      for (const k in set) { if (n[k] instanceof AudioParam) n[k].value = set[k]; else n[k] = set[k]; }
      if (to) n.connect(to);
      return n;
    };
    const gain = (v, to) => node('createGain', { gain: v }, to);

    // buses: music (speech band dipped, ducks under big cues) + cues -> master -> compressor -> soft clip
    const curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .22 * Math.tanh((a - .7) / .22));
    }
    const clip = node('createWaveShaper', { curve }, ctx.destination);
    const post = gain(.6, clip);
    const comp = node('createDynamicsCompressor', { threshold: -14, knee: 8, ratio: 8, attack: .003, release: .18 }, post);
    const master = gain(1, comp);
    const cues = gain(1, master);
    const dip = node('createBiquadFilter', { type: 'peaking', frequency: 2000, Q: .7, gain: -6 }, master);
    const duck = gain(1, gain(.56, dip)); // music sits ~14 dB under the cues so people can talk over it

    // --- pre-rendered instrument notes: one small buffer each, so a playing note costs almost nothing
    const cache = {};
    const render = (key, secs, fill) => {
      if (!cache[key]) {
        const b = ctx.createBuffer(1, Math.ceil(secs * sr), sr), d = b.getChannelData(0), n = d.length;
        fill(d);
        for (let i = 0; i < 400; i++) d[n - 1 - i] *= i / 400;
        cache[key] = b;
      }
      return cache[key];
    };
    const partials = (f, list) => d => {
      for (const [mul, amp, dec] of list) {
        const w = 2 * Math.PI * f * mul / sr;
        if (f * mul > sr * .45) continue;
        for (let i = 0; i < d.length; i++) d[i] += amp * Math.sin(w * i) * Math.exp(-i / sr / dec) * Math.min(1, i / 90);
      }
    };
    const INST = {
      m: n => render('m' + n, .8, partials(hz(n), [[1, .8, .2], [2, .08, .1], [3.98, .22, .05], [9.8, .06, .016]])),
      bell: n => render('l' + n, 1.4, partials(hz(n), [[1, .5, .4], [2, .22, .3], [3.01, .14, .16], [5.4, .07, .07]])),
      bass: n => render('b' + n, .7, partials(hz(n), [[1, .75, .24], [2, .32, .17], [3, .15, .09], [4, .07, .05]])),
      u: n => render('u' + n, 1.1, d => { // plucked string (Karplus-Strong), tuned by playbackRate below
        const N = Math.round(sr / hz(n)), s = new Float32Array(N);
        let y = 0, mean = 0;
        for (let i = 0; i < N; i++) { y += .45 * (Math.random() * 2 - 1 - y); s[i] = y; mean += y / N; }
        for (let i = 0; i < N; i++) s[i] = (s[i] - mean) * 1.5;
        for (let i = 0, p = 0; i < d.length; i++) {
          const q = p + 1 === N ? 0 : p + 1;
          d[i] = s[p]; s[p] = .4965 * (s[p] + s[q]); p = q;
        }
      })
    };
    const noiseBuf = () => render('noise', 1.5, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    const hit = (key, secs, fn) => render(key, secs, d => { for (let i = 0; i < d.length; i++) d[i] = fn(i / sr); });
    const DRUM = {
      kick: () => hit('kick', .22, t => Math.sin(2 * Math.PI * (55 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 17)),
      snap: () => { let l = 0; return hit('snap', .13, t => { const x = Math.random() * 2 - 1, y = x - l; l = x; return y * .5 * Math.exp(-t * 42) + .35 * Math.sin(1250 * 2 * Math.PI * t) * Math.exp(-t * 70); }); },
      shake: () => { let l = 0; return hit('shake', .07, t => { const x = Math.random() * 2 - 1, y = x - l; l = x; return y * .5 * Math.min(1, t * 90) * Math.exp(-t * 60); }); },
      wood: () => hit('wood', .09, t => (Math.sin(2 * Math.PI * 880 * t) + .4 * Math.sin(2 * Math.PI * 2130 * t)) * .6 * Math.exp(-t * 60))
    };

    // --- voices. Each stops itself and unhooks when finished.
    const end = (src, t, stop, out) => {
      src.onended = () => out.disconnect();
      src.start(t); src.stop(stop);
    };
    const buf = (b, t, v, to, rate) => {
      const g = gain(v, to || cues), s = ctx.createBufferSource();
      s.buffer = b; s.playbackRate.value = rate || 1; s.connect(g);
      end(s, t, t + b.duration / (rate || 1), g);
    };
    const note = (inst, n, t, v, to) =>
      buf(INST[inst](n), t, v, to, inst === 'u' ? hz(n) * (Math.round(sr / hz(n)) + .5) / sr : 1);
    const env = (g, t, d, v, a) => {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + a);
      g.gain.setTargetAtTime(0, t + a, (d - a) / 4.5);
    };
    // pitched sweep: f -> to over d seconds. lp = optional lowpass to soften saw/square
    const tone = (t, f, to, d, v, type, lp, a) => {
      const out = gain(0, cues), o = node('createOscillator', { type: type || 'sine' });
      o.connect(lp ? node('createBiquadFilter', { type: 'lowpass', frequency: lp }, out) : out);
      o.frequency.setValueAtTime(f, t);
      if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d * .9);
      env(out, t, d, v, a || .004);
      end(o, t, t + d + .05, out);
    };
    // filtered noise burst
    const noise = (t, f, to, d, v, type, q, a) => {
      const out = gain(0, cues), s = ctx.createBufferSource();
      const flt = node('createBiquadFilter', { type: type || 'bandpass', Q: q || 1 }, out);
      s.buffer = noiseBuf(); s.loop = true; s.connect(flt);
      flt.frequency.setValueAtTime(f, t);
      flt.frequency.exponentialRampToValueAtTime(to, t + d);
      env(out, t, d, v, a || .003);
      end(s, t, t + d + .05, out);
    };
    const whistle = (n, t, d, v, to) => {
      const out = gain(0, to), o = node('createOscillator', { type: 'sine' }, out);
      const f = hz(n), lfo = node('createOscillator', { frequency: 5.6 }), dep = gain(0, o.frequency);
      lfo.connect(dep);
      o.frequency.setValueAtTime(f * .965, t);
      o.frequency.exponentialRampToValueAtTime(f, t + .05);
      dep.gain.setValueAtTime(0, t + .12); dep.gain.linearRampToValueAtTime(f * .009, t + .3);
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(v, t + .035);
      out.gain.setTargetAtTime(v * .75, t + .05, .15);
      out.gain.setTargetAtTime(0, t + d - .04, .03);
      lfo.start(t); lfo.stop(t + d + .15);
      end(o, t, t + d + .15, out);
    };
    const horn = (t, notes, d, v) => notes.forEach((n, i) => tone(t, hz(n) * (1 + i * .001), hz(n), d, v, 'sawtooth', 1900, .02));
    const run = (inst, notes, t, gap, v) => notes.forEach((n, i) => note(inst, n, t + i * gap, v));
    const strum = (t, notes, v, to) => notes.forEach((n, i) => note('u', n, t + i * .013, v, to));

    // ---------- cues ----------
    const rnd = (a, b) => a + Math.random() * (b - a);
    const CUES = {
      tap(t) { tone(t, 760 * rnd(.96, 1.04), 540, .1, .8); buf(DRUM.wood(), t, .35, cues, 1.5); },
      pop(t) { tone(t, 330 * rnd(.92, 1.1), 1000, .12, .85); },
      coin(t) { note('bell', 86, t, .5); note('bell', 90, t + .07, .5); note('bell', 93, t + .14, .6); },
      lose(t) { [70, 67, 63].forEach((n, i) => tone(t + i * .13, hz(n), hz(n - 1), .2, .5, 'triangle')); tone(t + .39, hz(58), hz(51), .42, .55, 'triangle'); },
      dice(t) { for (let i = 0, x = 0; i < 9; i++) { buf(DRUM.wood(), t + x, rnd(.4, .75), cues, rnd(1.1, 2)); x += .045 + i * .008; } },
      land(t) { buf(DRUM.kick(), t, .7, cues, 1.5); buf(DRUM.wood(), t, .7, cues, .8); note('m', 79, t + .05, .5); },
      hop(t) { tone(t, 390, 640, .14, .75, 'triangle'); buf(DRUM.wood(), t + .1, .3, cues, .9); },
      jump(t) { tone(t, 280 * rnd(.97, 1.04), 860, .24, .75, 'triangle'); },
      trip(t) { tone(t, 720, 150, .3, .5, 'triangle'); buf(DRUM.kick(), t + .27, .8, cues, 1.3); [0, .1, .17].forEach((d, i) => buf(DRUM.wood(), t + .3 + d, .5 - i * .13, cues, .7 + i * .1)); },
      crown(t) { run('bell', [74, 78, 81, 86, 90, 93, 98], t, .075, .42); strum(t + .53, [62, 69, 74, 78], .5); noise(t + .45, 5000, 9000, .9, .1, 'highpass', 1, .2); },
      shop(t) { note('bell', 83, t, .6); note('bell', 79, t + .17, .6); [0, .06].forEach(d => buf(DRUM.shake(), t + .36 + d, .6)); note('bell', 91, t + .42, .4); },
      lucky(t) { run('m', [67, 69, 72, 74, 76, 79, 81, 84, 86, 88], t, .045, .5); note('bell', 91, t + .47, .5); },
      buzz(t) { [57, 64].forEach(n => tone(t, hz(n), hz(n), .3, .34, 'square', 1700)); tone(t, 330, 660, .09, .4, 'triangle'); },
      right(t) { note('bell', 79, t, .6); note('m', 79, t, .4); note('bell', 84, t + .11, .7); note('bell', 88, t + .11, .4); },
      wrong(t) { [[0, 52], [.19, 48]].forEach(([d, n]) => { tone(t + d, hz(n), hz(n - .6), d ? .42 : .17, .5, 'sawtooth', 900); tone(t + d, hz(n + 6), hz(n + 5.4), d ? .42 : .17, .25, 'sawtooth', 900); }); },
      tick(t) { buf(DRUM.wood(), t, 1, cues, 1.25); },
      timeup(t) { for (let i = 0; i < 7; i++) note('bell', i % 2 ? 84 : 88, t + i * .075, .5); horn(t + .55, [55, 59, 62], .6, .24); },
      drum(t) { for (let i = 0; i < 34; i++) { buf(DRUM.snap(), t + i * .048, (.14 + i * .012) * (i % 2 ? .8 : 1), cues, .42); if (i % 4 === 0) buf(DRUM.kick(), t + i * .048, .15 + i * .01, cues, 1.4); } buf(DRUM.kick(), t + 1.66, .9, cues, 1.1); noise(t + 1.66, 6000, 4000, .5, .3, 'highpass'); },
      fanfare(t) { [[0, 67], [.13, 67], [.26, 67], [.39, 72], [.65, 70], [.82, 72]].forEach(([d, n], i) => horn(t + d, [n, n - (i === 4 ? 5 : 3), n - 12], i === 5 ? .95 : .2, .22)); [0, .39, .82].forEach(d => buf(DRUM.kick(), t + d, .6)); run('bell', [84, 88, 91, 96], t + .84, .07, .3); },
      whoosh(t) { noise(t, 350, 2600, .4, .9, 'bandpass', 1.2, .16); },
      join(t) { tone(t, 330, 900, .09, .4); strum(t + .06, [60, 64, 67, 72], .55); note('bell', 84, t + .16, .4); },
      splat(t) { noise(t, 2400, 220, .22, .95, 'lowpass', 2); tone(t, 260, 60, .2, .7); [.12, .2, .26].forEach(d => tone(t + d, rnd(500, 800), 260, .05, .22)); },
      win(t) { horn(t, [60, 64, 67], .2, .22); horn(t + .2, [62, 65, 70], .2, .22); horn(t + .4, [64, 67, 72], 1.5, .24); [0, .2, .4].forEach(d => buf(DRUM.kick(), t + d, .7)); strum(t + .4, [60, 67, 72, 76], .5); run('bell', [84, 88, 91, 96, 91, 96, 100], t + .45, .09, .34); noise(t + .4, 5500, 5000, 1.1, .22, 'highpass'); },
      boom(t) { tone(t, 150, 38, .75, 1); noise(t, 1500, 90, .6, 1, 'lowpass'); tone(t, 300, 90, .2, .4, 'triangle'); },
      reveal(t) { horn(t, [55, 62, 67], .13, .24); horn(t + .15, [60, 67, 72, 76], .85, .22); buf(DRUM.kick(), t + .15, .8); run('bell', [84, 91, 96], t + .18, .06, .35); noise(t + .15, 6000, 5000, .7, .2, 'highpass'); }
    };
    const DUCK = { drum: 1.8, fanfare: 1.6, win: 1.9, reveal: 1, timeup: 1.1, crown: 1, boom: .8, right: .4, wrong: .5 };

    function play(name, t) {
      if (!CUES[name]) return;
      CUES[name](t);
      if (DUCK[name]) {
        const g = duck.gain;
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
        g.setTargetAtTime(.4, t, .03);
        g.setTargetAtTime(1, t + DUCK[name], .25);
      }
    }

    // ---------- music ----------
    // tune(name) -> { step(i, t) plays sixteenth i of the loop, len, dt, fade } on its own gain so tunes can crossfade
    function tune(name) {
      const T = TUNES[name], ch = T.C || (T.C = chords(T.ch)), mel = T.M || (T.M = melody(T.mel));
      const dt = 60 / T.bpm / 4, len = ch.length * 16;
      const out = gain(0, duck), pan = (p, v) => {
        const g = gain(v * T.vol, null);
        if (ctx.createStereoPanner) g.connect(node('createStereoPanner', { pan: p }, out)); else g.connect(out);
        return g;
      };
      const mid = pan(0, .34), left = pan(-.3, .16), right = pan(.28, .3);
      // one soft echo on the lead gives a little seaside air
      const echo = node('createDelay', { delayTime: dt * 3 }), fb = gain(.22, echo), wet = gain(.24, out);
      right.connect(echo); echo.connect(fb); echo.connect(wet);

      function step(i, t0) {
        const bar = i >> 4, s = i % 16, c = ch[bar], e = s >> 1, phrase = bar >> 2;
        const t = t0 + (s % 4 === 2 ? T.swing * dt * 2 : s % 2 ? T.swing * dt : 0);
        const hum = rnd(.88, 1.06);
        if (s % 2 === 0) {
          const b = T.bass[e];
          if (b && b !== '.') {
            const lo = c.root < 4 ? 36 + c.root : 24 + c.root, nx = ch[(bar + 1) % ch.length].root;
            const nlo = nx < 4 ? 36 + nx : 24 + nx;
            const n = b === 'f' ? lo + 7 : b === 't' ? lo + c.kind[1] : b === 'o' ? lo + 12 : b === 'a' ? (nlo > lo ? nlo - 2 : nlo + 2) : lo;
            note('bass', n, t, .62 * hum, mid);
          }
          const k = T.strum[e];
          if (k === 'D') strum(t, c.uke.slice().sort((a, b) => a - b), .5 * hum, left);
          else if (k === 'U') strum(t, c.uke.slice(2).sort((a, b) => b - a), .4 * hum, left);
          else if (k === 'x') buf(DRUM.snap(), t, .32 * hum, left, .8);
          if (T.arp && e % 2 === 1) note('u', c.uke[[1, 2, 0, 3][e >> 1]], t, .75 * hum, left);
          const m = mel[i];
          if (m) {
            const L = T.lead[phrase], d = m[1] * dt * 2;
            if (L === 'w') whistle(m[0] + 12, t, d * .92, .2, right);
            else note(L, m[0], t, (L === 'u' ? .62 : .5) * hum, right);
          }
        }
        // last bar of each phrase gets a tiny drum fill
        const fill = bar % 4 === 3 && s >= 14 && T.snap;
        if (T.kick[s] === 'k') buf(DRUM.kick(), t, .55, mid);
        if (T.snap[s] === 's' || fill) buf(DRUM.snap(), t, (fill ? .16 : .26) * hum, mid);
        const h = T.shake[s];
        if (h === 'h' || h === 'l') buf(DRUM.shake(), t, (h === 'h' ? .24 : .12) * hum, mid);
        const w = T.wood && T.wood[s];
        if (w === 'o' || w === 'i') buf(DRUM.wood(), t, .13, mid, w === 'o' ? .8 : 1);
      }
      return {
        step, len, dt,
        fadeIn(t, d) { out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + d); },
        fadeOut(t, d) {
          const g = out.gain;
          if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
          g.setTargetAtTime(0, t, d / 4);
        },
        kill() { out.disconnect(); fb.disconnect(); }
      };
    }
    return { play, tune, master, cues: Object.keys(CUES), tunes: Object.keys(TUNES) };
  }

  // ---------- live player ----------
  const AC = window.AudioContext || window.webkitAudioContext;
  const last = {};
  let ctx = null, eng = null, cur = null, want = null, timer = 0, muted = false;

  const safe = fn => function () { try { return fn.apply(null, arguments); } catch (e) { console.warn('Snd', e); } };

  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return Promise.resolve();
    const p = ctx.resume(); // also covers the iOS 'interrupted' state
    return p ? p.catch(() => {}) : Promise.resolve();
  }
  function pump() {
    if (!cur || ctx.state !== 'running') return;
    const now = ctx.currentTime, ahead = now + (document.hidden ? 1.6 : .3), T = cur.tune;
    if (cur.next < now) { // the timer was asleep: jump ahead but stay on the beat
      const skip = Math.ceil((now + .03 - cur.next) / T.dt);
      cur.next += skip * T.dt; cur.i = (cur.i + skip) % T.len;
    }
    while (cur.next < ahead) {
      if (!muted) T.step(cur.i, cur.next);
      cur.i = (cur.i + 1) % T.len; cur.next += T.dt;
    }
  }
  function applyMusic() {
    if (!ctx || (cur && cur.name) === want || (!cur && !want)) return;
    const now = ctx.currentTime, old = cur;
    if (old) { old.tune.fadeOut(now, .8); setTimeout(() => old.tune.kill(), 1800); }
    cur = null;
    if (want) {
      cur = { name: want, tune: eng.tune(want), i: 0, next: now + (old ? .35 : .08) };
      cur.tune.fadeIn(now, old ? .7 : .15);
    }
    clearInterval(timer);
    if (cur) { timer = setInterval(safe(pump), 60); pump(); }
  }

  const Snd = {
    engine, // engine(context) for offline rendering in tests
    get muted() { return muted; },
    unlock: safe(() => {
      if (!AC) return;
      if (!ctx) {
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        eng = engine(ctx);
        eng.master.gain.value = muted ? 0 : 1;
        const back = safe(() => { if (!document.hidden) wake().then(safe(pump)); });
        document.addEventListener('visibilitychange', () => { back(); safe(pump)(); });
        ['pageshow', 'focus'].forEach(e => window.addEventListener(e, back));
        ['pointerdown', 'touchend', 'keydown'].forEach(e => window.addEventListener(e, back, { passive: true }));
        ctx.onstatechange = back;
      }
      wake();
      applyMusic();
    }),
    play: safe(name => {
      if (!ctx || muted) return;
      const asked = performance.now();
      if (asked - (last[name] || -99) < 28) return; // four phones at once should not stack up
      last[name] = asked;
      const go = () => eng.play(name, ctx.currentTime + .004);
      if (ctx.state === 'running') go();
      else wake().then(safe(() => { if (ctx.state === 'running' && performance.now() - asked < 350) go(); }));
    }),
    music: safe(name => {
      want = TUNES[name] ? name : null; // remembered, so a tune asked for before unlock starts on unlock
      applyMusic();
    }),
    setMuted: safe(m => {
      muted = !!m;
      if (ctx) eng.master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .03);
    })
  };
  window.Snd = Snd;
})();
