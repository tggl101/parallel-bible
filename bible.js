{
const $ = id => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const book = document.body.dataset.book;
const idx = BOOKS.findIndex(b => b.id === book);
const bk = $('bk'), cp = $('cp');

bk.innerHTML = BOOKS.map((b, i) => `<option value="${i}"${i === idx ? ' selected' : ''}>${b.en}</option>`).join('');
bk.addEventListener('change', () => { location.href = BOOKS[bk.value].file; });
cp.innerHTML = Array.from({length: BOOKS[idx].ch}, (_, i) => `<option value="${i + 1}">Chapter ${i + 1}</option>`).join('');
cp.addEventListener('change', () => { location.hash = 'c' + cp.value; });
const remember = () => store('pb-last', book + ' ' + cp.value);   // the search page opens its menus here
const syncCh = () => { const m = /^#c(\d+)/.exec(location.hash) || /^#v(\d+)-/.exec(location.hash); if (m) cp.value = m[1]; remember(); };
addEventListener('hashchange', syncCh); syncCh();

const pn = $('pn'), prev = BOOKS[idx - 1], next = BOOKS[idx + 1];
const arrow = d => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const link = (b, dir) => `<a class="${dir}" href="${b.file}" aria-label="${dir === 'prev' ? 'Previous book' : 'Next book'}: ${b.en}">${dir === 'prev' ? arrow('M19 12H5M11.5 5.5 5 12l6.5 6.5') : ''}<span>${b.en}</span>${dir === 'next' ? arrow('M5 12h14M12.5 5.5 19 12l-6.5 6.5') : ''}</a>`;
pn.innerHTML = (prev ? link(prev, 'prev') : '<span></span>') + (next ? link(next, 'next') : '');

// keep the chapter menu in step with the chapter on screen
const heads = [...document.querySelectorAll('[id^="c"]')].filter(el => /^c\d+$/.test(el.id));
let tick = 0;
const onScroll = () => {
  if (tick) return;
  tick = requestAnimationFrame(() => {
    tick = 0;
    const y = document.querySelector('.top').offsetHeight + 24;
    let cur = heads[0];
    for (const h of heads) { if (h.getBoundingClientRect().top <= y) cur = h; else break; }
    if (cur && cp.value !== cur.id.slice(1)) { cp.value = cur.id.slice(1); remember(); }
  });
};
addEventListener('scroll', onScroll, {passive: true});

// jumps to a verse or chapter land below the sticky bar, whatever its height
const top = document.querySelector('.top');
const setTop = () => document.documentElement.style.setProperty('--toph', top.offsetHeight + 'px');
setTop(); new ResizeObserver(setTop).observe(top);
if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) requestAnimationFrame(() => t.scrollIntoView()); }

$('opt').addEventListener('click', e => { const p = $('panel'); p.hidden = !p.hidden; e.currentTarget.setAttribute('aria-expanded', !p.hidden); });

// Hebrew mark filtering: keep originals, re-derive on change
const heb = [...document.querySelectorAll('.he')];
const orig = heb.map(el => el.innerHTML);
const strip = {
  full: s => s,
  vowels: s => s.replace(/[֑-ֽ֯׀͏‍]/g, ''),
  bare: s => s.replace(/[֑-ֽֿׁׂׄ-ׇ׀͏‍]/g, '')
};
const marks = $('marks');
const applyMarks = () => { const f = strip[marks.value] || strip.full; heb.forEach((el, i) => { el.innerHTML = f(orig[i]); }); store('pb-marks', marks.value); };
marks.value = store('pb-marks') || 'full';
if (marks.value !== 'full') applyMarks();
marks.addEventListener('change', applyMarks);


const size = $('size');
size.value = Math.min(30, Math.max(18, +store('pb-size') || 18));
const applySize = () => { document.documentElement.style.setProperty('--fs', size.value + 'px'); $('sizev').textContent = size.value + 'px'; store('pb-size', size.value); };
applySize(); size.addEventListener('input', applySize);
}
{
// KJV margin notes: hover a marker (or tap / Enter on it) to show the note
const pop = document.createElement('div');
pop.id = 'fnpop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true;
document.body.appendChild(pop);
let cur = null, pinned = false, hideT = 0;
const show = (fn, pin) => {
  clearTimeout(hideT);
  if (cur && cur !== fn) cur.classList.remove('on');
  if (cur) cur.removeAttribute('aria-describedby');
  cur = fn; pinned = pin; fn.classList.add('on'); fn.setAttribute('aria-describedby', 'fnpop');
  pop.innerHTML = fn.dataset.note; pop.hidden = false;
  const r = fn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12));
  // room between the top bar and the bottom of the window (or the top of the open dictionary panel)
  const dict = document.getElementById('dict');
  const ceil = document.querySelector('.top').offsetHeight + 4;
  const floor = dict && !dict.hidden ? dict.getBoundingClientRect().top - 4 : innerHeight;
  const below = r.bottom + 6 + h <= floor || r.top - 6 - h < ceil;
  pop.style.left = (left + scrollX) + 'px';
  pop.style.top = (below ? r.bottom + 6 : r.top - 6 - h) + scrollY + 'px';
};
const hide = () => { pop.hidden = true; pinned = false; if (cur) { cur.classList.remove('on'); cur.removeAttribute('aria-describedby'); } cur = null; };
const later = () => { clearTimeout(hideT); hideT = setTimeout(() => { if (!pinned) hide(); }, 200); };
document.addEventListener('mouseover', e => {
  const fn = e.target.closest('sup.fn');
  if (fn) { if (!pinned || cur !== fn) show(fn, pinned && cur === fn); }
  else if (e.target.closest('#fnpop')) clearTimeout(hideT);
});
document.addEventListener('mouseout', e => { if (e.target.closest('sup.fn, #fnpop') && !pinned) later(); });
document.addEventListener('click', e => {
  const fn = e.target.closest('sup.fn');
  if (fn) { e.stopPropagation(); if (pinned && cur === fn) hide(); else show(fn, true); return; }
  if (!e.composedPath().includes(pop)) hide();
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') hide();
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('sup.fn')) { e.preventDefault(); e.target.click(); }
});
addEventListener('resize', hide);
}
{
// Copy a verse: tap its English number (1) for Copy English, or its Hebrew number (א) for Copy Hebrew.
// The copy is the verse as shown, with its reference first, in the same language as the text;
// verse numbers and note letters are left out.
const menu = document.createElement('div');
menu.id = 'copypop'; menu.setAttribute('role', 'menu'); menu.hidden = true;
menu.innerHTML = '<button type="button" role="menuitem" data-col="en">Copy English</button><button type="button" role="menuitem" data-col="he">Copy Hebrew</button>';
document.body.appendChild(menu);
const num = '.v > .en > sup:not(.fn), .v > .he > sup:not(.fn)';
let verse = null, opener = null;
const tag = () => document.querySelectorAll(num).forEach(n => { n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-haspopup', 'menu'); n.setAttribute('aria-label', 'Copy verse'); });
setTimeout(tag); document.getElementById('marks')?.addEventListener('change', () => setTimeout(tag));
const close = () => { menu.hidden = true; opener?.classList.remove('on'); verse = opener = null; };
const open = n => {
  close(); verse = n.closest('.v'); opener = n; n.classList.add('on');
  // the English number offers Copy English only, the Hebrew number Copy Hebrew only
  const side = n.parentElement.classList.contains('he') ? 'he' : 'en';
  for (const b of menu.children) { b.textContent = b.dataset.col === 'en' ? 'Copy English' : 'Copy Hebrew'; b.hidden = b.dataset.col !== side; }
  menu.hidden = false;
  const r = n.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12));
  const below = r.bottom + 6 + h <= innerHeight;
  menu.style.left = (left + scrollX) + 'px';
  menu.style.top = (below ? r.bottom + 6 : r.top - 6 - h) + scrollY + 'px';
  menu.querySelector('button:not([hidden])').focus({preventScroll: true});
};
const textOf = el => { const c = el.cloneNode(true); c.querySelectorAll('sup').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
// English: "Genesis 1:4"; Hebrew: "בְּרֵאשִׁית א:ד", the book's Hebrew name and Hebrew numerals
const refOf = (v, col) => {
  const m = /^v(\d+)-(\d+)$/.exec(v.id), b = BOOKS.find(x => x.id === document.body.dataset.book);
  if (!m || !b) return '';
  return col === 'he' ? `${b.he} ${self.heNum(+m[1])}:${self.heNum(+m[2])}` : `${b.en} ${m[1]}:${m[2]}`;
};
const copy = async t => {
  try { await navigator.clipboard.writeText(t); return true; }
  catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); return ok;
  }
};
document.addEventListener('click', async e => {
  const n = e.target.closest(num);
  if (n) { e.preventDefault(); if (opener === n) close(); else open(n); return; }
  const b = e.target.closest('#copypop button');
  if (b && verse) {
    const col = verse.querySelector('.' + b.dataset.col);
    const ok = col && await copy(refOf(verse, b.dataset.col) + '\n' + textOf(col));
    b.textContent = ok ? 'Copied' : 'Could not copy';
    setTimeout(close, 900); return;
  }
  if (!e.target.closest('#copypop')) close();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !menu.hidden) { const o = opener; close(); o?.focus(); }
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches(num)) { e.preventDefault(); e.target.click(); }
});
addEventListener('resize', close);
}
{
// Opened from a search result (?hl=…#v29-20): mark the searched words in that verse, in both
// columns, by the same rules the search used. Verse numbers and note markers are left out.
const hl = new URLSearchParams(location.search).get('hl');
const row = hl && self.PBMatch && document.getElementById(location.hash.slice(1));
if (row && row.classList.contains('v')) {
  const terms = PBMatch.parse(hl);
  const mark = (root, find) => {
    if (!root) return;
    const nodes = []; let text = '';
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement.closest('sup') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    for (let n; (n = walk.nextNode());) { nodes.push([n, text.length]); text += n.data; }
    // merge overlaps, then wrap from the end so the earlier positions stay valid
    const rs = find(text).sort((x, y) => x[0] - y[0]).reduce((acc, r) => {
      const last = acc[acc.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else acc.push([...r]);
      return acc;
    }, []);
    for (const [a, b] of rs.reverse()) {
      for (let k = nodes.length - 1; k >= 0; k--) {
        const [n, start] = nodes[k], end = start + n.length;
        if (end <= a || start >= b) continue;
        const r = document.createRange();
        r.setStart(n, Math.max(a, start) - start); r.setEnd(n, Math.min(b, end) - start);
        r.surroundContents(document.createElement('mark'));
      }
    }
  };
  mark(row.querySelector('.en'), t => PBMatch.enRanges(t, terms));
  mark(row.querySelector('.he'), t => PBMatch.heRanges(t, terms));
  // Strong's numbers: every word tagged with that number
  const codes = terms.filter(t => t.k === 's' && !t.neg).map(t => t.code);
  if (codes.length) row.querySelectorAll('w[s]').forEach(w => {
    if (w.getAttribute('s').split(' ').some(c => codes.includes(c))) w.classList.add('hit');
  });
  // the matching word in the other column: a found word inside a tagged word lights up every
  // word with the same Strong's number, so 'love' also shows its Hebrew word
  const found = new Set();
  row.querySelectorAll('mark').forEach(m => { const w = m.closest('w[s]'); if (w) w.getAttribute('s').split(' ').forEach(c => c && found.add(c)); });
  // (after the Hebrew numbering below, which redraws the Hebrew column)
  if (found.size) setTimeout(() => row.querySelectorAll('w[s]').forEach(w => {
    if (!w.querySelector('mark') && w.getAttribute('s').split(' ').some(c => found.has(c))) w.classList.add('hit');
  }));
  // the words alone show where to look (no verse shading), and fade after three seconds
  row.classList.add('found');
  // counted from when the page has finished loading and is on screen
  const fade = () => setTimeout(() => row.classList.add('faded'), 3000);
  if (document.readyState === 'complete') fade(); else addEventListener('load', fade);
}
}
{
// Hebrew numerals, as a printed Tanakh numbers its chapters and verses. Done here rather than in
// the built pages, which keep plain numbers for search and the Org export.
const heNum = n => {
  let s = '';
  for (const [v, c] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']])
    while (n >= v) { s += c; n -= v; }
  return s.replace(/יה$/, 'טו').replace(/יו$/, 'טז');
};
self.heNum = heNum;
document.querySelectorAll('.ch h2 span[lang=he]').forEach(el => { el.textContent = el.textContent.replace(/\d+/, d => heNum(+d)); });
const heSups = () => document.querySelectorAll('.he > sup:not(.fn)').forEach(el => {
  el.textContent = el.textContent.replace(/\d+/g, d => heNum(+d));
});
heSups();
// changing the Hebrew marks redraws the Hebrew text from its original copy, so number it again
document.getElementById('marks')?.addEventListener('change', heSups);
document.querySelectorAll('.chs a').forEach(a => a.setAttribute('aria-label', 'Chapter ' + a.textContent));
document.querySelectorAll('#cp option').forEach(o => { o.textContent = `Chapter ${o.value}`; });

}
