{
// Offline search: English words, Hebrew words (with or without vowels), Strong's numbers.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const form = $('sf'), q = $('q'), scope = $('in'), res = $('res');
const PAGE = 100;

const load = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.append(s); });
let ready = null;
const loadData = () => ready || (ready = load('search-data.js?v=53'));
const dicts = {};
const loadDict = k => dicts[k] || (dicts[k] = load(k === 'H' ? 'dict-he.js?v=53' : 'dict-gr.js?v=53').catch(() => {}));

const {heKey, parse, heRanges, enRanges} = self.PBMatch;   // match.js
let HE = null;                  // cached letter keys of every row

function matchRow(row, i, terms) {
  for (const t of terms) {
    if (t.k === 's') { if (!(' ' + row[5] + ' ').includes(' ' + t.code + ' ')) return false; }
    else if (t.k === 'h') { t.re.lastIndex = 0; if (!t.re.test(HE[i])) return false; }
    else { t.re.lastIndex = 0; if (!t.re.test(row[4])) return false; }
  }
  return true;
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

let hits = [], shown = 0, cur = [], curText = '';
function rowHtml(i) {
  const row = SX[i], b = BOOKS[row[0]];
  const he = row[3] ? heHtml(row[3], cur) : '';
  return `<div class="sr"><a class="ref" href="${esc(b.file)}?hl=${encodeURIComponent(curText)}#${esc(row[1])}">${esc(b.en)} ${esc(row[2])}</a>
<div class="v"><div class="he" lang="he" dir="rtl">${he}</div><div class="en">${enHtml(row[4], cur)}</div></div></div>`;
}
function more() {
  const end = Math.min(hits.length, shown + PAGE);
  const html = hits.slice(shown, end).map(rowHtml).join('');
  shown = end;
  const btn = $('more'); if (btn) btn.remove();
  $('list').insertAdjacentHTML('beforeend', html);
  if (shown < hits.length) $('list').insertAdjacentHTML('afterend', `<button id="more" type="button" class="more">Show more (${hits.length - shown} left)</button>`);
  const b2 = $('more'); if (b2) b2.addEventListener('click', more);
}

async function run(text, where, push) {
  text = text.trim();
  if (push) { const u = new URL(location); u.searchParams.set('q', text); u.searchParams.set('in', where); history.replaceState(null, '', u); }
  if (!text) { res.innerHTML = ''; return; }
  const terms = parse(text);
  if (!terms.length) { res.innerHTML = `<p class="msg warn">“${esc(text)}” has no letters or numbers to search for. Type a word, such as <i>light</i>.</p>`; return; }
  res.innerHTML = '<p>Searching…</p>';
  try { await loadData(); } catch (e) { res.innerHTML = '<p class="msg err">The search data could not be loaded.</p>'; return; }
  await Promise.all([...new Set(terms.filter(t => t.k === 's').map(t => t.code[0]))].map(loadDict));
  if (!HE) HE = SX.map(r => heKey(r[3])[0]);
  cur = terms; curText = text;
  hits = [];
  for (let i = 0; i < SX.length; i++) {
    const t = BOOKS[SX[i][0]].t;
    if (where !== 'all' && t !== where) continue;
    if (matchRow(SX[i], i, terms)) hits.push(i);
  }
  // count per book, in Bible order
  const per = new Map();
  for (const i of hits) per.set(SX[i][0], (per.get(SX[i][0]) || 0) + 1);
  const heads = terms.filter(t => t.k === 's').map(strongHead).join('');
  const books = [...per].map(([bi, n]) => `<a href="#b${bi}" data-b="${bi}">${esc(BOOKS[bi].en)} <span>${n}</span></a>`).join('');
  // nothing found: say what was searched for, and what to try instead
  const tips = ['Check the spelling'];
  if (/^[A-Za-z]+$/.test(text)) tips.push(`try <i>${esc(text)}*</i> to find words that start with it`);
  if (where !== 'all') tips.push('search the Whole Bible');
  const none = `No verses found for “${esc(text.replace(/^"(.*)"$/, '$1'))}”. ${tips.join(tips.length > 2 ? ', ' : ', or ').replace(/, (?=[^,]*$)/, tips.length > 2 ? ', or ' : ', ')}.`;
  res.innerHTML = `${heads}<p class="count${hits.length ? '' : ' msg warn'}">${hits.length ? `${hits.length.toLocaleString('en')} verse${hits.length === 1 ? '' : 's'}` : none}</p>` +
    (per.size > 1 ? `<nav class="perbook">${books}</nav>` : '') + '<div id="list"></div>';
  shown = 0; more();
}

// jump to a book's first result (rendering more results if needed)
res.addEventListener('click', e => {
  const a = e.target.closest('.perbook a'); if (!a) return;
  e.preventDefault();
  const bi = +a.dataset.b, k = hits.findIndex(i => SX[i][0] === bi);
  while (shown <= k) more();
  const el = $('list').children[k]; if (el) el.scrollIntoView();
});

form.addEventListener('submit', e => { e.preventDefault(); q.blur(); run(q.value, scope.value, true); });
scope.addEventListener('change', () => { if (q.value.trim()) run(q.value, scope.value, true); });
const p = new URLSearchParams(location.search);
if (p.get('in')) scope.value = p.get('in');
if (p.get('q')) { q.value = p.get('q'); run(q.value, scope.value, false); } else q.focus();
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
