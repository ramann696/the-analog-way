/* Turns a post.md file into a page. Text is always inserted as text, never as HTML.
   Understands: ## headings, paragraphs, > quotes, - lists, *italic*, **bold**, [links](url),
   ![caption](photos/name.webp) for one photo, and several photo lines together for a group.
   Two private reminders show up only as coloured notes while you write: [write: ...] and [photo: ...]. */
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function inline(text) {
  const out = [], rule = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g; let last = 0, m;
  while ((m = rule.exec(text))) {
    out.push(text.slice(last, m.index)); last = rule.lastIndex;
    if (m[1]) out.push(el('strong', '', m[1]));
    else if (m[2]) out.push(el('em', '', m[2]));
    else if (/^(https?:\/\/|[./#\w-]+$)/.test(m[4]) && !/^(javascript|data):/i.test(m[4])) { const a = el('a', '', m[3]); a.href = m[4]; out.push(a); }
    else out.push(m[3]);
  }
  out.push(text.slice(last)); return out;
}

const PHOTO = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;
function photo(row, sizes) {
  const [, caption, src] = row.match(PHOTO), img = el('img'), open = el('button', 'zoom', img), size = sizes[src.split('/').pop()];
  if (size) { [img.width, img.height] = size; }
  img.loading = 'lazy'; img.decoding = 'async'; img.alt = caption; img.src = src;
  open.type = 'button'; open.setAttribute('aria-label', 'Enlarge photo: ' + caption);
  open.addEventListener('click', () => enlarge(src, caption));
  const f = el('figure', size && size[1] > size[0] ? 'tall' : 'wide', open, el('figcaption', '', ...inline(caption))); return f;
}

let box;
function enlarge(src, caption) {
  if (!box) { box = el('dialog', 'big'); box.addEventListener('click', () => box.close()); document.body.append(box); }
  const img = el('img'), shut = el('button', '', 'Close'); img.src = src; img.alt = caption; shut.type = 'button';
  box.replaceChildren(img, el('p', '', ...inline(caption)), shut); box.showModal();
}

export function parse(source, sizes = {}) {
  const meta = {}, nodes = []; let body = source.replace(/\r\n/g, '\n');
  const head = body.match(/^---\n([\s\S]*?)\n---\n/);
  if (head) { body = body.slice(head[0].length); for (const row of head[1].split('\n')) { const i = row.indexOf(':'); if (i > 0) meta[row.slice(0, i).trim()] = row.slice(i + 1).trim(); } }
  let words = 0, todo = 0;
  for (const raw of body.split(/\n\s*\n/)) {
    const b = raw.trim(), rows = b.split('\n').map(r => r.trim()); let m; if (!b) continue;
    if ((m = b.match(/^\[(write|photo):\s*([\s\S]+)\]$/))) { todo++; nodes.push(el('p', 'todo ' + m[1], el('b', '', m[1] === 'write' ? 'To write' : 'Photo'), m[2].replace(/\n/g, ' '))); continue; }
    if (rows.every(r => PHOTO.test(r))) { const all = rows.map(r => photo(r, sizes)); nodes.push(all.length > 1 ? el('div', 'photos', ...all) : all[0]);
      /* arrange by shape so that no group leaves a hole */
      const shape = all.map(f => f.className[0]).join('');
      const plan = { www: 'fhh', wtw: 'fhh', wwt: 'fhh', wtt: 'fhh', ttw: 'hhf', ttt: 'hhc', tww: 'rhh', wttw: 'fhhf' }[shape];
      if (plan) all.forEach((f, i) => f.classList.add({ f: 'full', c: 'crop', r: 'rows', h: 'half' }[plan[i]])); continue; }
    if ((m = b.match(/^(#{2,3})\s+(.+)$/))) { const h = el(m[1].length > 2 ? 'h3' : 'h2', '', ...inline(m[2])); h.id = slug(m[2]); nodes.push(h); continue; }
    words += b.split(/\s+/).length;
    if (/^>/.test(b)) nodes.push(el('blockquote', '', ...inline(b.replace(/^>\s?/gm, '').replace(/\n/g, ' '))));
    else if (/^- /.test(b)) nodes.push(el('ul', '', ...rows.map(r => el('li', '', ...inline(r.replace(/^- /, ''))))));
    else nodes.push(el('p', '', ...inline(rows.join(' '))));
  }
  return { meta, nodes, words, todo };
}

/* turning the phone reflows the text: stay on the paragraph the reader was on */
{
  let width = document.documentElement.clientWidth, el = null, top = 0; const turned = () => Math.abs(document.documentElement.clientWidth - width) > 40; /* a scrollbar coming or going is not a turn */
  addEventListener('scroll', () => { if (turned()) return; el = null; for (const n of document.querySelectorAll('#post > *')) { const t = n.getBoundingClientRect().top; if (t > innerHeight * .4) break; el = n; top = t / innerHeight; } }, { passive: true });
  addEventListener('resize', () => { if (!turned()) return; width = document.documentElement.clientWidth; if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY - top * innerHeight); });
}

export async function load(url, sizesUrl) {
  const [r, s] = await Promise.all([fetch(url, { cache: 'no-cache' }), sizesUrl ? fetch(sizesUrl).catch(() => null) : null]);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return parse(await r.text(), s && s.ok ? await s.json() : {});
}
