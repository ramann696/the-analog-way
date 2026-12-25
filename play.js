/* Six waves: six short challenges. Each is one wave of the story, one gesture, and one real idea from analog electronics.
   To add a wave, add an entry to LEVELS: ask (what to do), start, move/tap (input), tick (returns progress), wave, draw, sound. */
const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, f) => a + (b - a) * f;
const ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(sin(a), cos(a));
const GOLD = '#ffc13d', DARK = '#1c1b2e';

export function play({ g, kayak, ball, mixed, places, box, onClose }) {
  const $ = q => box.querySelector(q), card = $('.calm'), end = $('.finish'), hud = $('.hud');
  let W, H, mid, A, open = true, going = false, n = 0, p = 0, won = -1, shade = 2, last = 0, clock = 0, boatX = -200, stroke = 0, sparks = [], S = {}, mine = null, keys = {};

  /* ---------- sound: two tones and some hiss, so every challenge can be heard as well as seen ---------- */
  let ac = null, out, toneA, toneB, hiss;
  function wake() {
    if (!ac) {
      ac = new AudioContext(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
      const tone = type => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; v.gain.value = 0; o.connect(v).connect(out); o.start(); return { o, v }; }; toneA = tone('sine'); toneB = tone('triangle');
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(), low = ac.createBiquadFilter(), v = ac.createGain(); src.buffer = buf; src.loop = true; low.frequency.value = 1400; v.gain.value = 0; src.connect(low).connect(v).connect(out); src.start(); hiss = { v };
    } ac.resume();
  }
  function mix([fa, va] = [220, 0], [fb, vb] = [220, 0], h = 0) { if (!ac) return; const t = ac.currentTime; toneA.o.frequency.setTargetAtTime(fa, t, .03); toneA.v.gain.setTargetAtTime(va * .16, t, .05); toneB.o.frequency.setTargetAtTime(fb, t, .03); toneB.v.gain.setTargetAtTime(vb * .16, t, .05); hiss.v.gain.setTargetAtTime(h * .1, t, .05); }
  function note(f, at = 0, vol = .22, len = .9) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .015); v.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .05); }
  const NOTES = [261.6, 293.7, 329.6, 392, 440, 523.3];

  /* ---------- drawing helpers ---------- */
  const trace = (f, from = -8, to = W + 8, gap = 4) => { g.beginPath(); for (let x = from; x <= to; x += gap) g.lineTo(x, mid - f(x)); };
  const pen = (c, w, a = 1) => { g.strokeStyle = c; g.lineWidth = w; g.globalAlpha = a; g.stroke(); g.globalAlpha = 1; };
  const thick = () => Math.max(5, Math.min(8, W / 150));
  function gold(f, from, to) { trace(f, from, to); pen(DARK, thick() + 5); trace(f, from, to); pen(GOLD, thick()); }

  /* ---------- the six ---------- */
  const LEVELS = [
    { step: 2, ask: 'Do nothing. Hold still until the water settles.', /* the bias point: quiet comes before any signal */
      start() { S = { e: 1 }; }, move(dx, dy) { S.e = Math.min(1.1, S.e + Math.hypot(dx, dy) / 420); }, tap() { S.e = Math.min(1.1, S.e + .35); }, key() { S.e = Math.min(1.1, S.e + .05); },
      tick(dt) { S.e *= Math.exp(-dt * .85); return S.e < .14 ? dt / 4 : -dt * .5; },
      wave: (x, t) => S.e * A * .55 * (sin(x * .019 + t * 5) + .7 * sin(x * .043 - t * 6.4)),
      draw(t) { const x = W * .6, y = mid - LEVELS[0].wave(x, t), h = A * 1.25 * ease(p), lean = S.e * 24 * sin(t * 5); if (h < 2) return; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#2f8f57'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - h * .5, x + lean, y - h); g.stroke();
        for (const d of [-1, 1]) { g.save(); g.translate(x + lean, y - h); g.rotate(d < 0 ? PI + .5 : -.5); const l = h * .62; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .2, -l * .42, l * .8, -l * .34, l, 0); g.bezierCurveTo(l * .8, l * .2, l * .2, l * .2, 0, 0); g.fill(); g.restore(); } },
      sound: t => [[62 + 14 * sin(t * 5), S.e * 1.6], undefined, S.e * .7] },
    { step: 3, ask: 'Slide the gold strand sideways until the two mirror each other.', /* a differential pair: equal and opposite cancels */
      start() { S = { ph: .5 }; }, move(dx) { S.ph -= dx / W * TAU * (W < 640 ? 1.4 : 2.3); }, key(d, dt) { S.ph -= d.x * dt * 2; },
      tick(dt) { S.ph += dt * .1; S.off = Math.abs(wrap(S.ph - PI)); return S.off < .32 ? dt / 1.5 : -dt * .8; },
      wave: (x, t) => A * .85 * sin(x / W * TAU * (W < 640 ? 1.4 : 2.3) + t * .7 + S.ph), other: (x, t) => A * .85 * sin(x / W * TAU * (W < 640 ? 1.4 : 2.3) + t * .7),
      draw(t) { const near = ease(1 - S.off / 1.2), L = LEVELS[1]; g.lineCap = 'round'; for (let x = 14, i = 0; x < W; x += 38, i++) { g.globalAlpha = .12 + .8 * near; g.strokeStyle = ['#ffb01f', '#7fd6b0', '#f25c78', '#a9b8ff'][i % 4]; g.lineWidth = 4; g.beginPath(); g.moveTo(x, mid - L.wave(x, t)); g.lineTo(x, mid - L.other(x, t)); g.stroke(); } g.globalAlpha = 1; trace(x => L.other(x, t)); pen('#7fd6b0', thick() + 1); },
      sound: () => [[196, Math.abs(cos(S.ph / 2)) * 1.5]] },
    { step: 4, ask: 'Stretch, squeeze and lift the gold wave until it sits on the pale one.', /* tuning: two close notes beat, then the beating stops */
      start() { S = { c: 1.6, a: .4, k: 0, to: [[3, .85], [4.6, .5]] }; }, move(dx, dy) { S.c = clamp(S.c - dx / W * 4.2, .8, 6.5); S.a = clamp(S.a - dy / A * .8, .1, 1.1); }, key(d, dt) { S.c = clamp(S.c - d.x * dt * 1.1, .8, 6.5); S.a = clamp(S.a - d.y * dt * .6, .1, 1.1); },
      tick(dt) { const [c, a] = S.to[S.k]; S.near = clamp(1 - Math.abs(S.c - c) / .8, 0, 1) * clamp(1 - Math.abs(S.a - a) / .6, 0, 1); const hit = Math.abs(S.c - c) < .11 && Math.abs(S.a - a) < .12; if (S.k === 0 && p >= .5) { S.k = 1; burst(W / 2); note(NOTES[2]); } return hit ? dt / 1.8 : -Math.min(dt * .6, Math.max(0, p - S.k * .5)); },
      shape: (x, t, c, a) => A * a * sin((x / W - .5) * TAU * c * (W < 640 ? .55 : 1) + t * .8), wave: (x, t) => LEVELS[2].shape(x, t, S.c, S.a),
      draw(t) { const L = LEVELS[2], [c, a] = S.to[S.k]; trace(x => L.shape(x, t, 1.6, .4)); pen('#7fd6b0', 4, .5 - .32 * p); trace(x => L.shape(x, t, c, a)); pen('#fff3e2', thick() * 2.6, .4 + .45 * S.near); },
      sound: () => [[105 * S.to[S.k][0], .8], [105 * S.c, .8]] },
    { step: 5, ask: 'Tap to read it again. Every reading adds up.', /* averaging: the signal adds, the noise does not */
      start() { S = { n: 1, v: Array.from({ length: 160 }, () => Math.random() * 2 - 1), ghost: null, g: 0 }; },
      tap() { const f = Array.from({ length: 160 }, () => Math.random() * 2 - 1); S.v = S.v.map((v, i) => (v * S.n + f[i]) / (S.n + 1)); S.n += 1; S.ghost = f; S.g = 1; note(180 + S.n * 14, 0, .1, .25); },
      tick(dt) { S.g = Math.max(0, S.g - dt * 3.4); if (p < 1) S.n = Math.max(1, S.n - dt * .55); return (S.n - 1) / 15 - p; },
      clean: (x, t) => A * (.72 * sin(x / W * TAU * (W < 640 ? 1.5 : 2.6) + t * .6) + .16 * sin(x / W * TAU * 6 - t * .4)), rough: (v, x) => { const q = clamp(x / W, 0, .999) * (v.length - 1), i = Math.floor(q); return lerp(v[i], v[i + 1], q - i); },
      wave: (x, t) => { const k = ease(p * 1.1); return LEVELS[3].clean(x, t) * (.25 + .75 * k) + A * 1.5 * LEVELS[3].rough(S.v, x) * (1 - .85 * k); },
      draw(t) { if (S.g > 0 && S.ghost) { trace(x => LEVELS[3].clean(x, t) * .8 + A * 1.1 * LEVELS[3].rough(S.ghost, x)); pen('#3a0a1f', 2.5, S.g * .55); } }, sound: () => [[164.8, p * 1.1], undefined, 1.5 * (1 - p)] },
    { step: 6, ask: 'Tap each time the light comes back to the ring.', /* an oscillator: feedback in step grows, out of step dies */
      start() { S = { f: .35, a: .1, hit: 0, miss: 0, done: false }; }, tap() { const e = Math.min(S.f, 1 - S.f); if (S.done && S.f < .5) return; if (e < .14) { S.a = Math.min(1, S.a + (e < .06 ? .19 : .14)); S.hit = 1; note(220 + 220 * S.a, 0, .2, .5); burst(LEVELS[4].at()[0], 6); } else { S.a = Math.max(.06, S.a - .1); S.miss = 1; } if (e < .14) S.done = true; },
      at() { const s = W < 640 ? 38 : 54, x = W * (W < 640 ? .38 : .34); return [x - s * 1.5, x, s]; },
      tick(dt) { const b = S.f; S.f = (S.f + dt / lerp(1.5, 1.12, S.a)) % 1; if (b < .5 && S.f >= .5) S.done = false; if (b < .15 && S.f >= .15 && !S.done) S.a = Math.max(.06, S.a - .05); if (b > .9 && S.f < .1) note(147, 0, .09, .2); S.hit = Math.max(0, S.hit - dt * 3); S.miss = Math.max(0, S.miss - dt * 3); return (S.a - .1) / .88 - p; },
      wave: (x, t) => { const [i, c, s] = LEVELS[4].at(), d = clamp((x - c - s) / (s * 2), 0, 1); return A * S.a * 1.05 * ease(d) * sin((x - c) * TAU / (W < 640 ? 150 : 210) - t * 5); },
      draw() { const [i, c, s] = LEVELS[4].at(), r = c + s * 1.6, top = mid - s * 2.3, P = [[c + s, mid], [r, mid], [r, top], [i, top], [i, mid]]; g.strokeStyle = '#ffeccb'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); P.forEach(q => g.lineTo(...q)); g.stroke();
        const L = P.slice(1).map((q, k) => Math.hypot(q[0] - P[k][0], q[1] - P[k][1])), sum = L.reduce((a, b) => a + b); let d = S.f * sum, k = 0; while (k < 3 && d > L[k]) d -= L[k++]; const q = d / L[k];
        g.strokeStyle = S.miss > 0 ? '#ff5a3c' : GOLD; g.lineWidth = 5; g.beginPath(); g.arc(i, mid, 20 + 16 * S.hit, 0, TAU); g.stroke();
        g.fillStyle = '#ff5a3c'; g.strokeStyle = '#ffeccb'; g.lineWidth = 5; g.beginPath(); g.moveTo(c - s * .7, mid - s * .85); g.lineTo(c - s * .7, mid + s * .85); g.lineTo(c + s, mid); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(i, mid); g.lineTo(c - s * .7, mid); g.stroke();
        ball(lerp(P[k][0], P[k + 1][0], q), lerp(P[k][1], P[k + 1][1], q), 11, '#fffbe6'); },
      sound: () => [[220, S.a * .5]], from: () => LEVELS[4].at()[1] + LEVELS[4].at()[2] * .9 },
    { step: 10, ask: 'Nothing is drawn here yet. Draw the wave you want.', free: true,
      start() { S = { y: new Float32Array(121), x: 60, used: 0 }; }, brush(x, y) { const k = x / W * 120; for (let i = 0; i <= 120; i++) { const w = Math.exp(-(((i - k) / 4.2) ** 2)); S.y[i] = lerp(S.y[i], clamp((mid - y) / A, -1.7, 1.7), w * .55); } S.used += 1; },
      key(d, dt) { S.x = clamp(S.x + d.x * dt * 45, 0, 120); if (d.y) { for (let i = 0; i <= 120; i++) S.y[i] = clamp(S.y[i] - d.y * dt * 2.4 * Math.exp(-(((i - S.x) / 5) ** 2)), -1.7, 1.7); S.used += .3; } },
      tick() { $('[data-mine]').hidden = S.used < 12; return 0; }, wave: (x, t) => { const q = clamp(x / W, 0, .9999) * 120, i = Math.floor(q); return A * (lerp(S.y[i], S.y[i + 1], q - i) + .03 * sin(x * .02 + t * 2)); }, draw() { if (keys.used) ball(S.x / 120 * W, mid - LEVELS[5].wave(S.x / 120 * W, 0) - 20, 6, '#04282f'); }, sound: () => [] },
  ];

  /* ---------- running it ---------- */
  function burst(x, k = 16) { for (let i = 0; i < k; i++) { const a = i / k * TAU + 1; sparks.push({ x, y: mid, vx: cos(a) * (120 + 90 * ((i * 37) % 10) / 10), vy: sin(a) * 190 - 120, t: 0 }); } }
  function words(title, text) { $('.name').textContent = title; $('.ask').textContent = text; }
  function level(i) { n = i; p = 0; won = -1; boatX = -160; keys = {}; const L = LEVELS[n], q = places[L.step]; L.start(); hud.classList.remove('won'); $('[data-mine]').hidden = true; $('[data-skip]').hidden = !!L.free; $('[data-skip]').textContent = 'Skip'; words((q.year ? q.year + ', ' : '') + q.name, L.ask); [...$('.dots').children].forEach((d, k) => d.classList.toggle('on', k <= n)); }
  function win() { won = 0; $('[data-skip]').hidden = false; $('[data-skip]').textContent = 'Next'; $('[data-mine]').hidden = true; mix(); p = 1; burst(W * .5, 26); note(NOTES[n]); note(NOTES[n] * 1.5, .12); hud.classList.add('won'); words(places[LEVELS[n].step].name, places[LEVELS[n].step].meaning); if (LEVELS[n].free) mine = Float32Array.from(S.y); }
  const next = () => n + 1 < LEVELS.length ? level(n + 1) : finish();

  function frame(ms) {
    if (!open) return false; const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; clock += dt; const t = clock, L = LEVELS[n];
    W = document.documentElement.clientWidth; H = innerHeight; mid = H * .64; A = Math.min(H * .145, 135);
    if (going && won < 0) {
      const d = { x: (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), y: (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0) }; if (L.key && (d.x || d.y)) L.key(d, dt);
      p = clamp(p + L.tick(dt), 0, 1); mix(...L.sound(t)); if (p >= 1) win();
    } else if (going) { won += dt; if (won > 3.4) next(); }
    shade += (LEVELS[n].step - shade) * (1 - Math.exp(-dt * 4)); if (Math.abs(LEVELS[n].step - shade) < .01) shade = LEVELS[n].step;
    draw(t, dt); return true;
  }
  function draw(t, dt) {
    const L = LEVELS[n], dpr = Math.min(2, devicePixelRatio || 1), c = k => mixed(k, shade), sky = c('sky'), sea = c('sea'), ink = c('ink'), boat = c('boat'); box.style.setProperty('--sky', sky); box.style.setProperty('--ink', ink);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (!L.wave || !S) return; const w = x => L.wave(x, t);
    /* the sun fills as the wave comes right */
    const R = Math.min(W, H) * (W < 640 ? .1 : .11), sx = W * (W < 640 ? .82 : .85), sy = W < 640 ? H * .36 : H * .3; if (!L.free) { g.globalAlpha = .22; ball(sx, sy, R, boat); g.globalAlpha = 1; g.fillStyle = boat; g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy, R, -PI / 2, -PI / 2 + TAU * p); g.fill(); } else ball(sx, sy, R, boat);
    if (!going && !end.hidden) { g.fillStyle = sea; g.fillRect(0, mid, W, H); return; }
    trace(w); g.lineTo(W + 8, H); g.lineTo(-8, H); g.closePath(); g.fillStyle = sea; g.fill();
    if (n === 1 || n === 2 || n === 3) L.draw(t); const from = L.from ? L.from() : -8; gold(w, from); if (n === 0 || n > 3) L.draw(t);
    const home = W * (n === 4 ? .8 : W < 640 ? .24 : .2); boatX += ((won > .5 ? W + 260 : home) - boatX) * (1 - Math.exp(-dt * (won > .5 ? 1.5 : 1.9))); stroke += dt * (won > .5 ? 8 : 1.6);
    const k = clamp(W / 1250, .6, 1.05), hw = 44 * k, avg = x => { let q = 0; for (let i = -4; i <= 4; i++) q += w(x + i * hw / 6); return mid - q / 9; }, yl = avg(boatX - hw), yr = avg(boatX + hw); kayak(boatX, (yl + yr) / 2 - 3, clamp(Math.atan2(yr - yl, hw * 2) * .8, -.6, .6), boat === sky ? ink : boat, ink, k, stroke);
    sparks = sparks.filter(s => (s.t += dt) < .9); for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt; g.globalAlpha = 1 - s.t / .9; ball(s.x, s.y, 5, GOLD); } g.globalAlpha = 1;
  }

  /* ---------- the end: five waves of mine, and the visitor's own ---------- */
  function picture(c, w, h, label) {
    const q = c.getContext('2d'), cw = w / 6, m = h * (label ? .48 : .55), a = h * (label ? .2 : .26); c.width = w; c.height = h; q.lineJoin = q.lineCap = 'round';
    const F = [() => 0, x => .8 * sin(x * TAU * 1.5), x => .75 * sin(x * TAU * 2.2), x => lerp(.6 * sin(x * 91) * sin(x * 57), .7 * sin(x * TAU * 2), ease(x * 1.6 - .2)), x => .95 * ease(x * 1.3) * sin(x * TAU * 3.5), x => { const k = clamp(x, 0, .9999) * 120, i = Math.floor(k); return lerp(mine[i], mine[i + 1], k - i) / 1.35; }];
    LEVELS.forEach((L, i) => { const x0 = i * cw, y = x => m - a * F[i](x); q.fillStyle = mixed('sky', L.step); q.fillRect(x0, 0, cw + 1, h); q.fillStyle = mixed('sea', L.step); q.beginPath(); q.moveTo(x0, h); for (let k = 0; k <= 60; k++) q.lineTo(x0 + k / 60 * cw, y(k / 60)); q.lineTo(x0 + cw + 1, h); q.fill(); q.strokeStyle = i === 5 ? GOLD : mixed('line', L.step); q.lineWidth = h / (i === 5 ? 38 : 60); q.beginPath(); for (let k = 0; k <= 60; k++) q.lineTo(x0 + 6 + k / 60 * (cw - 12), y(k / 60)); q.stroke(); });
    if (label) { q.fillStyle = '#fff4e2'; q.font = `400 ${h * .075}px "Rozha One", serif`; q.fillText('Six waves. The last one is mine.', w * .03, h * .86); q.font = `500 ${h * .034}px Hind, sans-serif`; q.fillText('ramann696.github.io/the-analog-way', w * .03, h * .93); }
  }
  function hear() { /* the drawing itself, repeated 110 times a second, is the sound */
    wake(); const len = Math.round(ac.sampleRate / 110), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let sum = 0, top = .001; for (let i = 0; i < len; i++) { const k = i / len * 120, j = Math.floor(k), f = i / len, fade = Math.min(1, f * 12, (1 - f) * 12); d[i] = lerp(mine[j], mine[j + 1], k - j) * fade; sum += d[i]; } for (let i = 0; i < len; i++) { d[i] -= sum / len; top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < len; i++) d[i] /= top;
    const s = ac.createBufferSource(), v = ac.createGain(), t = ac.currentTime; s.buffer = buf; s.loop = true; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.16, t + .08); v.gain.setValueAtTime(.16, t + 1.9); v.gain.linearRampToValueAtTime(0, t + 2.6); s.connect(v).connect(out); s.start(t); s.stop(t + 2.7);
  }
  function finish() { going = false; mix(); mine ??= Float32Array.from({ length: 121 }, () => 0); picture($('.finish canvas'), 1200, 380, false); hud.hidden = true; end.hidden = false; NOTES.forEach((f, i) => note(f, .1 + i * .13, .16, 1.2)); $('[data-hear]').focus(); }
  function begin(sound) { if (sound) wake(); mine = null; card.hidden = end.hidden = true; hud.hidden = false; going = true; shade = 2; level(0); box.focus(); }

  /* ---------- input ---------- */
  let hand = null, over = null;
  const down = e => { if (e.target.closest('button') || !going) return; e.preventDefault(); if (won > 1) return next(); if (won >= 0) return; hand = [e.clientX, e.clientY]; LEVELS[n].tap?.(); LEVELS[n].brush?.(e.clientX, e.clientY); };
  const move = e => { if (!going || won >= 0) return; const L = LEVELS[n]; if (n === 0) { if (over) L.move(e.clientX - over[0], e.clientY - over[1]); over = [e.clientX, e.clientY]; return; } if (!hand) return; if (L.brush) { const k = Math.ceil(Math.abs(e.clientX - hand[0]) / (W / 90)) || 1; for (let i = 1; i <= k; i++) L.brush(lerp(hand[0], e.clientX, i / k), lerp(hand[1], e.clientY, i / k)); } else L.move?.(e.clientX - hand[0], e.clientY - hand[1]); hand = [e.clientX, e.clientY]; };
  const up = () => { hand = null; over = null; };
  const kd = e => { if (!going || e.target.closest?.('button')) return; if (e.code.startsWith('Arrow')) { keys[e.code] = keys.used = true; e.preventDefault(); if (n === 0) LEVELS[0].key(); } if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (e.repeat) return; if (won > 1) next(); else if (won < 0) LEVELS[n].tap?.(); } };
  const ku = e => { keys[e.code] = false; };
  const clicks = e => {
    const b = e.target.closest('button'); if (!b) return; const is = q => b.matches(`[data-${q}]`);
    if (is('start')) begin(true); else if (is('quiet')) { if (ac) ac.suspend(); ac = null; begin(false); } else if (is('again')) begin(!!ac); else if (is('quit')) leave(); else if (is('skip')) { won < 0 ? win() : next(); box.focus(); } else if (is('mine')) win(); else if (is('hear')) hear();
    else if (is('save')) { const c = document.createElement('canvas'); picture(c, 1800, 800, true); c.toBlob(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = 'my-wave.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }); }
  };
  const on = [[box, 'pointerdown', down], [window, 'pointermove', move], [window, 'pointerup', up], [window, 'pointercancel', up], [window, 'keydown', kd], [window, 'keyup', ku], [box, 'click', clicks], [box, 'contextmenu', e => e.preventDefault()], [box, 'cancel', e => { e.preventDefault(); leave(); }], [box, 'close', leave]];
  on.forEach(([t, k, f]) => t.addEventListener(k, f));
  function leave() { if (!open) return; open = going = false; on.forEach(([t, k, f]) => t.removeEventListener(k, f)); if (ac) ac.close(); ac = null; const back = () => { if (box.open) box.close(); onClose(); }; if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(back); else back(); }
  $('.dots').replaceChildren(...LEVELS.map(() => document.createElement('i'))); card.hidden = false; end.hidden = hud.hidden = true; LEVELS[0].start(); box.showModal();
  return frame;
}
