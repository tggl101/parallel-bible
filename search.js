{
// Offline search: English words, Hebrew words (with or without vowels), Strong's numbers, verse
// references; OR, -word, * and ?; the whole Bible, a testament, a section or one book.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const form = $('sf'), q = $('q'), scope = $('in'), res = $('res');
const PAGE = 100;

const load = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.append(s); });
let ready = null;
const loadData = () => ready || (ready = load('search-data.js?v=53').catch(e => { ready = null; throw e; }));
const dicts = {};
const loadDict = k => dicts[k] || (dicts[k] = load(k === 'H' ? 'dict-he.js?v=53' : 'dict-gr.js?v=53').catch(() => {}));

const {heKey, parse, heRanges, enRanges} = self.PBMatch;   // match.js
let HE = null;                  // cached letter keys of every row

// ---- where to search: the whole Bible, a testament, a section or one book ----
const idx = id => BOOKS.findIndex(b => b.id === id);
// the Hebrew Bible's three parts (Torah, Prophets, Writings), and the New Testament's four
const span = (a, b) => BOOKS.slice(idx(a), idx(b) + 1).map(x => x.id);
const SECTIONS = [
  ['torah', 'Torah', span('Gen', 'Deut')],
  ['prophets', 'Prophets', [...span('Josh', 'Judg'), ...span('1Sam', '2Kgs'), 'Isa', 'Jer', 'Ezek', ...span('Hos', 'Mal')]],
  ['writings', 'Writings', ['Ps', 'Prov', 'Job', 'Song', 'Ruth', 'Lam', 'Eccl', 'Esth', 'Dan', 'Ezra', 'Neh', '1Chr', '2Chr']],
  ['gosp', 'Gospels', span('Matt', 'John')],
  ['apostles', 'Apostles', ['Acts']],
  ['epistles', 'Epistles', span('Rom', 'Jude')],
  ['prophetic', 'Prophetic', ['Rev']]
].map(([v, label, ids]) => ({v, label, books: new Set(ids.map(idx))}));
scope.innerHTML = '<option value="all">Whole Bible</option><option value="ot">Old Testament</option><option value="nt">New Testament</option>' +
  '<optgroup label="Sections">' + SECTIONS.map(x => `<option value="${x.v}">${x.label}</option>`).join('') + '</optgroup>' +
  ['ot', 'nt'].map(t => `<optgroup label="${t === 'ot' ? 'Old Testament' : 'New Testament'} books">` +
    BOOKS.map((b, i) => b.t === t ? `<option value="${esc(b.id)}">${esc(b.en)}</option>` : '').join('') + '</optgroup>').join('');
const inScope = (bi, where) => {
  if (where === 'all') return true;
  if (where === 'ot' || where === 'nt') return BOOKS[bi].t === where;
  const sec = SECTIONS.find(x => x.v === where); if (sec) return sec.books.has(bi);
  return BOOKS[bi].id === where;
};
const scopeName = where => scope.querySelector(`option[value="${CSS.escape(where)}"]`)?.textContent || 'Whole Bible';

// ---- verse references: John 3:16, Ps 23, 1 Cor 13:4-7, Gen 1-3, John 3:16, 18; Rom 5:8 ----
const norm = s => s.toLowerCase().replace(/^(iii|ii|i|first|second|third)(?=\s)/, m => ({i: '1', ii: '2', iii: '3', first: '1', second: '2', third: '3'})[m]).replace(/[\s.]/g, '');
const ALIAS = {jn: 'John', jhn: 'John', mt: 'Matt', mk: 'Mark', mrk: 'Mark', lk: 'Luke', psalm: 'Ps', pss: 'Ps', canticles: 'Song', songofsongs: 'Song', sos: 'Song',
  qoheleth: 'Eccl', jdg: 'Judg', jg: 'Judg', jb: 'Job', dt: 'Deut', gn: 'Gen', lv: 'Lev', nm: 'Num', nb: 'Num', ezk: 'Ezek', jl: 'Joel', php: 'Phil', phm: 'Phlm',
  rv: 'Rev', revelations: 'Rev', '1jn': '1John', '2jn': '2John', '3jn': '3John', jud: 'Jude'};
const BKEYS = BOOKS.map(b => ({id: norm(b.id), en: norm(b.en), he: heKey(b.he)[0].replace(/\s/g, '')}));
function findBook(name) {
  const n = norm(name); if (!n) return -1;
  const he = heKey(name)[0].replace(/\s/g, '');
  let i = BKEYS.findIndex(k => k.id === n || k.en === n || (he && k.he === he));
  if (i < 0 && ALIAS[n]) i = idx(ALIAS[n]);
  if (i < 0 && n.length >= 2 && !/^\d$/.test(n)) i = BKEYS.findIndex(k => k.en.startsWith(n));
  return i;
}
let CH = null;                  // 'book:chapter' -> [first row, last row]; 'book:chapter:verse' -> row
function chIndex() {
  if (CH) return CH;
  CH = new Map();
  SX.forEach((r, i) => {
    const m = /^(\d+)(?::(\d+))?/.exec(r[2]); if (!m) return;
    const k = r[0] + ':' + m[1], c = CH.get(k);
    if (c) c[1] = i; else CH.set(k, [i, i]);
    if (m[2]) CH.set(k + ':' + m[2], i);
  });
  return CH;
}
const REF = /^(.*?[^\d\s:.,;–-].*?)?\s*(\d+)(?:\s*[:.]\s*(\d+))?(?:\s*[-–]\s*(\d+)(?:\s*[:.]\s*(\d+))?)?$/;
// -> null (not a reference), {err} or {rows, label}
function refs(text, where) {
  const parts = text.split(/\s*([;,])\s*/); let bi = idx(where), ch = 0, rows = [], labels = [], afterComma = false;
  if (!/\d/.test(text)) return null;
  for (let k = 0; k < parts.length; k += 2) {
    const part = parts[k]; if (!part) return null;
    const m = REF.exec(part); if (!m) return null;
    let [, name, n1, n2, n3, n4] = m; n1 = +n1; n2 = n2 && +n2; n3 = n3 && +n3; n4 = n4 && +n4;
    if (name) { bi = findBook(name.trim()); if (bi < 0) return null; ch = 0; }
    else if (bi < 0) return null;
    const b = BOOKS[bi];
    // a number on its own after a comma is another verse of the same chapter
    let c1, v1, c2, v2;
    if (!name && afterComma && ch && n2 === undefined) { c1 = ch; v1 = n1; c2 = ch; v2 = n3 || n1; }
    else if (n2 !== undefined) { c1 = n1; v1 = n2; if (n4 !== undefined) { c2 = n3; v2 = n4; } else { c2 = n1; v2 = n3 || n2; } }
    else { c1 = n1; c2 = n3 || n1; }
    if (c1 > b.ch || c2 > b.ch || c1 < 1) return {err: `${b.en} has ${b.ch} chapter${b.ch === 1 ? '' : 's'}.`};
    const I = chIndex();
    const first = v1 ? I.get(`${bi}:${c1}:${v1}`) : I.get(`${bi}:${c1}`)?.[0];
    const last = v2 ? I.get(`${bi}:${c2}:${v2}`) : I.get(`${bi}:${c2}`)?.[1];
    if (first === undefined || last === undefined) {
      const c = v1 && first === undefined ? c1 : c2, nv = [...I.keys()].filter(x => x.startsWith(`${bi}:${c}:`)).length;
      return {err: `${b.en} ${c} has ${nv} verse${nv === 1 ? '' : 's'}.`};
    }
    if (last < first) return {err: `${part}: the second place comes before the first.`};
    for (let i = first; i <= last; i++) rows.push(i);
    labels.push((name || !labels.length ? b.en + ' ' : '') + part.slice(name ? name.length : 0).trim().replace(/\s+/g, '').replace('.', ':').replace('-', '–'));
    ch = c2; afterComma = parts[k + 1] === ',';
    labels.push(parts[k + 1] ? parts[k + 1] + ' ' : '');
  }
  return {rows: [...new Set(rows)], label: labels.join('').trim()};
}

// ---- matching ----
function hit(t, row, i) {
  if (t.k === 's') return (' ' + row[5] + ' ').includes(' ' + t.code + ' ');
  t.re.lastIndex = 0;
  return t.k === 'h' ? t.re.test(HE[i]) : t.re.test(row[4]);
}
function matcher(terms) {
  const groups = [], neg = terms.filter(t => t.neg);
  for (const t of terms) if (!t.neg) (groups[t.grp] = groups[t.grp] || []).push(t);
  const all = groups.filter(Boolean);
  return (row, i) => all.every(g => g.some(t => hit(t, row, i))) && !neg.some(t => hit(t, row, i));
}

function marked(text, ranges) {   // ranges in text positions -> escaped html with <mark>
  if (!ranges.length) return esc(text);
  ranges.sort((a, b) => a[0] - b[0]);
  let out = '', at = 0;
  for (const [a, b] of ranges) { if (a < at) continue; out += esc(text.slice(at, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; at = b; }
  return out + esc(text.slice(at));
}
const heHtml = (text, terms) => marked(text, heRanges(text, terms));
const enHtml = (text, terms) => marked(text, enRanges(text, terms));

function strongHead(t) {
  const d = self.SD && SD[t.code[0]] && SD[t.code[0]][t.code.slice(1)];
  if (!d) return `<p class="sh"><b>${esc(t.code)}</b></p>`;
  const he = t.code[0] === 'H';
  return `<p class="sh"><span class="lm" lang="${he ? 'he' : 'el'}"${he ? ' dir="rtl"' : ''}>${esc(d[0])}</span> <span>${esc(d[1])}</span> <span class="sn">Strong’s ${esc(t.code)}</span><br>${esc(d[4] || d[5] || '')}</p>`;
}

// ---- results ----
let hits = [], shown = 0, cur = [], curText = '';
const refOf = i => BOOKS[SX[i][0]].en + ' ' + SX[i][2];
function rowHtml(i) {
  const row = SX[i], b = BOOKS[row[0]];
  const he = row[3] ? heHtml(row[3], cur) : '';
  const hl = curText ? `?hl=${encodeURIComponent(curText)}` : '';
  return `<div class="sr"><a class="ref" href="${esc(b.file)}${hl}#${esc(row[1])}">${esc(refOf(i))}</a>
<div class="v"><div class="he" lang="he" dir="rtl">${he}</div><div class="en">${enHtml(row[4], cur)}</div></div></div>`;
}
function more() {
  const end = Math.min(hits.length, shown + PAGE);
  const html = hits.slice(shown, end).map(rowHtml).join('');
  shown = end;
  const btn = $('more'); if (btn) btn.remove();
  $('list').insertAdjacentHTML('beforeend', html);
  if (shown < hits.length) $('list').insertAdjacentHTML('afterend', `<button id="more" type="button" class="more">Show more (${(hits.length - shown).toLocaleString('en')} left)</button>`);
  const b2 = $('more'); if (b2) b2.addEventListener('click', more);
}
const warn = html => { res.innerHTML = `<p class="msg warn">${html}</p>`; };
function show(head, extra) {
  const per = new Map();
  for (const i of hits) per.set(SX[i][0], (per.get(SX[i][0]) || 0) + 1);
  const books = [...per].map(([bi, n]) => `<a href="#b${bi}" data-b="${bi}">${esc(BOOKS[bi].en)} <span>${n.toLocaleString('en')}</span></a>`).join('');
  res.innerHTML = (extra || '') + `<div class="rhead"><p class="count">${head}</p><span class="rcopy"><button type="button" data-copy="en">Copy English</button><button type="button" data-copy="he">Copy Hebrew</button></span></div>` +
    (per.size > 1 ? `<nav class="perbook" aria-label="Results by book">${books}</nav>` : '') + '<div id="list"></div>';
  shown = 0; more();
}
const count = n => `${n.toLocaleString('en')} verse${n === 1 ? '' : 's'}`;

// ---- recent searches, kept on this device ----
const RKEY = 'pb-recent';
const recent = () => { try { return JSON.parse(localStorage.getItem(RKEY)) || []; } catch (e) { return []; } };
const remember = (text, where) => { try { localStorage.setItem(RKEY, JSON.stringify([[text, where], ...recent().filter(([t, w]) => t !== text || w !== where)].slice(0, 8))); } catch (e) {} };
function showRecent() {
  const r = recent();
  res.innerHTML = r.length ? `<div class="recent"><span>Recent searches:</span> ${r.map(([t, w], k) => `<button type="button" data-r="${k}">${esc(t)}${w !== 'all' ? ` <small>· ${esc(scopeName(w))}</small>` : ''}</button>`).join(' ')} <button type="button" class="rclear" data-clear>Clear</button></div>` : '';
}

async function run(text, where, push) {
  text = text.trim();
  if (push) { const u = new URL(location); if (text) { u.searchParams.set('q', text); u.searchParams.set('in', where); } else { u.searchParams.delete('q'); u.searchParams.delete('in'); } history.replaceState(null, '', u); }
  if (!text) { showRecent(); return; }
  res.innerHTML = '<p>Searching…</p>';
  try { await loadData(); } catch (e) { res.innerHTML = '<p class="msg err">The search data could not be loaded. Check your internet connection and try again.</p>'; return; }
  // a verse reference lists those verses
  const r = refs(text, where);
  if (r && r.err) return warn(esc(r.err));
  if (r) { remember(text, where); cur = []; curText = ''; hits = r.rows; return show(`${esc(r.label)} · ${count(hits.length)}`); }
  const terms = parse(text);
  if (!terms.length) return warn(`“${esc(text)}” has no letters or numbers to search for. Type a word, such as <i>light</i>.`);
  const wild = terms.find(t => t.k === 'w');
  if (wild) return warn(`“${esc(wild.raw)}” would match every word. Add at least one letter, such as <i>love*</i>.`);
  if (terms.every(t => t.neg)) return warn('A minus sign only leaves verses out. Add a word to find as well, such as <i>light -darkness</i>.');
  await Promise.all([...new Set(terms.filter(t => t.k === 's').map(t => t.code[0]))].map(loadDict));
  if (!HE) HE = SX.map(r => heKey(r[3])[0]);
  cur = terms; curText = text;
  const ok = matcher(terms);
  hits = [];
  for (let i = 0; i < SX.length; i++) if (inScope(SX[i][0], where) && ok(SX[i], i)) hits.push(i);
  if (hits.length) remember(text, where);   // only searches that found something
  const heads = terms.filter(t => t.k === 's' && !t.neg).map(strongHead).join('');
  // a book's name on its own: also offer the book itself
  const bi = /\d/.test(text) ? -1 : findBook(text);
  const open = bi >= 0 && norm(text).length >= 3 ? `<p class="goto"><a href="${esc(BOOKS[bi].file)}">Open the book of ${esc(BOOKS[bi].en)}</a></p>` : '';
  if (!hits.length) {
    // nothing found: say what was searched for, and what to try instead
    const tips = ['Check the spelling'];
    if (/^[A-Za-z]+$/.test(text)) tips.push(`try <i>${esc(text)}*</i> to find words that start with it`);
    if (where !== 'all') tips.push('search the Whole Bible');
    const say = tips.length > 2 ? tips.slice(0, -1).join(', ') + ', or ' + tips[tips.length - 1] : tips.join(', or ');
    res.innerHTML = heads + open + `<p class="count msg warn">No verses found for “${esc(text.replace(/^"(.*)"$/, '$1'))}”${where !== 'all' ? ` in ${esc(scopeName(where))}` : ''}. ${say}.</p>`;
    return;
  }
  const nb = new Set(hits.map(i => SX[i][0])).size;
  show(`${count(hits.length)}${nb > 1 ? ` in ${nb} books` : ''}${where !== 'all' ? ` · ${esc(scopeName(where))}` : ''}`, heads + open);
}

const heNum = n => { let s = ''; for (const [v, c] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']]) while (n >= v) { s += c; n -= v; } return s.replace(/יה$/, 'טו').replace(/יו$/, 'טז'); };
// copy every result, with its reference, as the verse Copy does
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0';
    document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {} a.remove(); return ok;
  }
}

res.addEventListener('click', async e => {
  // jump to a book's first result (rendering more results if needed)
  const a = e.target.closest('.perbook a');
  if (a) {
    e.preventDefault();
    const bi = +a.dataset.b, k = hits.findIndex(i => SX[i][0] === bi);
    while (shown <= k) more();
    const el = $('list').children[k]; if (el) el.scrollIntoView();
    return;
  }
  const c = e.target.closest('[data-copy]');
  if (c) {
    const he = c.dataset.copy === 'he';
    const text = hits.map(i => he ? (SX[i][3] ? `${BOOKS[SX[i][0]].he} ${SX[i][2].replace(/\d+/g, d => heNum(+d))}\n${SX[i][3]}` : '') : `${refOf(i)}\n${SX[i][4]}`).filter(Boolean).join('\n\n');
    const label = c.textContent, ok = text && await copyText(text);
    c.textContent = ok ? `Copied ${count(hits.length)}` : 'Could not copy';
    setTimeout(() => { c.textContent = label; }, 2500);
    return;
  }
  const r = e.target.closest('[data-r]');
  if (r) { const [t, w] = recent()[+r.dataset.r] || []; if (t) { q.value = t; scope.value = scope.querySelector(`option[value="${CSS.escape(w)}"]`) ? w : 'all'; run(t, scope.value, true); } return; }
  if (e.target.closest('[data-clear]')) { try { localStorage.removeItem(RKEY); } catch (e2) {} showRecent(); q.focus(); }
});

form.addEventListener('submit', e => { e.preventDefault(); q.blur(); run(q.value, scope.value, true); });
scope.addEventListener('change', () => { if (q.value.trim()) run(q.value, scope.value, true); });
q.addEventListener('search', () => { if (!q.value) run('', scope.value, true); });   // the ✕ in the box
// "/" puts the cursor in the search box
addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(input|select|textarea)$/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); q.select(); }
});
const p = new URLSearchParams(location.search);
// the tips stay folded on phones and when opened with a search, to leave room for the results
if (p.get('q') || matchMedia('(max-width: 640px)').matches) document.querySelector('.sfhelp').open = false;
if (p.get('in') && scope.querySelector(`option[value="${CSS.escape(p.get('in'))}"]`)) scope.value = p.get('in');
if (p.get('q')) { q.value = p.get('q'); run(q.value, scope.value, false); } else { showRecent(); q.focus(); }
}
{
// Book and Chapter menus, opened at the place last read; choosing one goes there
const bk = document.getElementById('bk'), cp = document.getElementById('cp');
let last = ''; try { last = localStorage.getItem('pb-last') || ''; } catch (e) {}
const [id, ch] = last.split(' ');
let i = Math.max(0, BOOKS.findIndex(b => b.id === id));
const heNum = n => { let s = ''; for (const [v, c] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']]) while (n >= v) { s += c; n -= v; } return s.replace(/יה$/, 'טו').replace(/יו$/, 'טז'); };
const fill = c => { cp.innerHTML = Array.from({length: BOOKS[i].ch}, (_, k) => `<option value="${k + 1}">Chapter ${k + 1}</option>`).join(''); cp.value = Math.min(+c || 1, BOOKS[i].ch); };
bk.innerHTML = BOOKS.map((b, k) => `<option value="${k}">${b.en}</option>`).join('');
bk.value = i; fill(ch);
bk.addEventListener('change', () => { location.href = BOOKS[bk.value].file; });
cp.addEventListener('change', () => { location.href = BOOKS[i].file + '#c' + cp.value; });
// results reached by a book link land just below the top bar, whatever its height
const top = document.querySelector('.top');
const setTop = () => document.documentElement.style.setProperty('--toph', top.offsetHeight + 'px');
setTop(); new ResizeObserver(setTop).observe(top);
}
