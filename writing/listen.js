/* Listen to a post. The reader's own device reads it aloud, one sentence at a time, and the page follows the voice.
   Photo captions are left out. Nothing is downloaded or recorded. */
const RATES = [.75, 1, 1.25, 1.5, 1.75, 2];
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (tag === 'button') n.type = 'button'; return n; };

/* every sentence of a block, as a range of the page, so it can be marked and followed */
function sentences(block) {
  const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), parts = []; let all = '', n;
  while ((n = walk.nextNode())) { parts.push([n, all.length]); all += n.data; }
  const place = (range, end, at) => { for (let i = parts.length - 1; i >= 0; i--) if (at > parts[i][1] || (at === parts[i][1] && !end) || !i) return range[end ? 'setEnd' : 'setStart'](parts[i][0], at - parts[i][1]); };
  return [...all.matchAll(/\S.*?[.!?]+["”’)]*(?=\s|$)|\S.*$/gs)].map(m => { const range = document.createRange(); place(range, false, m.index); place(range, true, m.index + m[0].length); return { text: m[0], range }; });
}

/* an Indian English voice if the device has one, and the most natural of those */
function choose(localOnly) {
  const score = v => (/^en[-_]IN/i.test(v.lang) ? 3 : /^en[-_]GB/i.test(v.lang) ? 1 : 0) + (/natural|neural/i.test(v.name) ? 4 : /enhanced|premium/i.test(v.name) ? 2 : /google/i.test(v.name) ? 1 : 0) + (v.default ? .5 : 0);
  return speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang) && (!localOnly || v.localService)).sort((a, b) => score(b) - score(a))[0] || null;
}

export function listen(button, blocks) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  const say = speechSynthesis, list = blocks.flatMap(sentences), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!list.length) return;
  const words = list.map(s => s.text.split(/\s+/).length), left = i => Math.max(1, Math.round(words.slice(i).reduce((a, b) => a + b, 0) / 150 / RATES[rate]));
  let at = 0, rate = RATES.indexOf(1), playing = false, turn = 0, utter = null, offline = false, glide = 0, following = true, empty = 0;
  say.getVoices(); /* some browsers only start loading their voices when first asked */

  const bar = make('div', 'player'), play = make('button', 'main', 'Pause'), speed = make('select'), stop = make('button', '', 'Stop'), note = make('p');
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Listening'); speed.setAttribute('aria-label', 'Speed'); speed.append(...RATES.map((r, i) => new Option(`${r}×`, i, r === 1, r === 1))); bar.append(play, speed, stop, note); bar.hidden = true; document.body.append(bar);
  button.hidden = false; button.textContent = `Listen, about ${left(0)} min`;

  const box = s => s.range.getBoundingClientRect(), seen = s => { const r = box(s); return r.bottom > 0 && r.top < innerHeight; };
  function follow(now, before) {
    if (window.CSS && CSS.highlights) CSS.highlights.set('spoken', new Highlight(now.range));
    if ((before && seen(before)) || seen(now)) following = true; if (!following) return; /* the reader has wandered off: leave them there until they come back */
    const r = box(now); if (r.top > innerHeight * .2 && r.bottom < innerHeight * .62) return;
    const from = scrollY, to = Math.max(0, Math.min(from + r.top - innerHeight * .3, document.documentElement.scrollHeight - innerHeight)); cancelAnimationFrame(glide); glide = 0;
    if (still) return scrollTo(0, to);
    const secs = Math.min(4, Math.max(1.1, Math.abs(to - from) / 420)), t0 = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 1000 / secs)); scrollTo(0, from + (to - from) * (k * k * (3 - 2 * k))); glide = k < 1 ? requestAnimationFrame(step) : 0; }; glide = requestAnimationFrame(step);
  }
  const hold = () => { cancelAnimationFrame(glide); glide = 0; };
  const wander = () => { hold(); following = false; };
  for (const e of ['wheel', 'touchmove']) addEventListener(e, wander, { passive: true });
  addEventListener('keydown', e => { if (e.target.closest('select')) return; if (/^(Arrow(Up|Down)|Page|Home|End)/.test(e.key) || (e.key === ' ' && !e.target.closest('button'))) wander(); });
  addEventListener('resize', () => { hold(); if (playing && following) setTimeout(() => playing && following && follow(list[at]), 150); }); /* a turned phone: find the sentence again */

  function show() { play.textContent = playing ? 'Pause' : 'Play'; note.textContent = `${left(at)} min left. Read by your device’s voice.`; }
  function speak(before) {
    if (at >= list.length) return finish();
    const mine = ++turn, now = list[at], t0 = performance.now(); utter = new SpeechSynthesisUtterance(now.text); /* kept, or some browsers forget to say when it ends */
    const voice = choose(offline); if (voice) { utter.voice = voice; utter.lang = voice.lang; } else utter.lang = 'en-IN'; utter.rate = RATES[rate] * .95;
    utter.onend = () => { if (mine !== turn || !playing) return; if (now.text.length > 12 && performance.now() - t0 < 120) { if (++empty > 2) { at = Math.max(0, at - 2); return mute(); } } else empty = 0; const last = list[at++]; speak(last); };
    utter.onerror = e => { if (mine !== turn || /cancel|interrupt/.test(e.error)) return; if (!offline && voice && !voice.localService) { offline = true; return speak(); } mute(); };
    show(); follow(now, before); say.speak(utter);
  }
  function mute() { pause(); empty = 0; note.textContent = 'This browser has no working voice. Try another one, such as Chrome, Edge or Safari.'; }
  /* pausing stops the voice and starts the sentence again later: the built-in pause does not work on Android */
  function pause() { playing = false; turn++; say.cancel(); hold(); show(); }
  function go() { playing = following = true; bar.hidden = false; button.hidden = true; if (say.speaking || say.pending) say.cancel(); speak(); }
  function finish() { pause(); at = 0; bar.hidden = true; button.hidden = false; if (window.CSS && CSS.highlights) CSS.highlights.delete('spoken'); }

  button.addEventListener('click', () => { go(); play.focus({ preventScroll: true }); });
  play.addEventListener('click', () => playing ? pause() : go());
  stop.addEventListener('click', () => { finish(); button.focus({ preventScroll: true }); });
  speed.addEventListener('change', () => { rate = +speed.value; if (playing) { turn++; say.cancel(); setTimeout(() => playing && speak(), 80); } else show(); });
  addEventListener('pagehide', () => { if (playing) pause(); });
}
