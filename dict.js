{
// Tap any word: show its Strong's dictionary entry (and, for the Hebrew Old Testament, its grammar).
const panel = document.getElementById('dict');
const main = document.querySelector('main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const loading = {};
const have = k => k === 'F' ? !!self.SF : k[0] === 'L' ? !!(self.LX && LX[k[1]]) : !!(self.SD && SD[k]);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const LEX = {H: 'Brown-Driver-Briggs', G: 'Abbott-Smith'};
const loadDict = k => loading[k] || (loading[k] = new Promise((ok, fail) => {
  if (have(k)) return ok();
  const s = document.createElement('script');
  s.src = {H: 'dict-he.js', G: 'dict-gr.js', F: 'forms.js', LH: 'lex-he.js', LG: 'lex-gr.js'}[k];
  s.onload = ok; s.onerror = fail;
  document.head.appendChild(s);
}));

// ---- Hebrew grammar (Open Scriptures Hebrew morphology codes)
const STEM_H = {q:'Qal',N:'Niphal',p:'Piel',P:'Pual',h:'Hiphil',H:'Hophal',t:'Hithpael',o:'Polel',O:'Polal',r:'Hithpolel',m:'Poel',M:'Poal',k:'Palel',K:'Pulal',Q:'Qal passive',l:'Pilpel',L:'Polpal',f:'Hithpalpel',D:'Nithpael',j:'Pealal',i:'Pilel',u:'Hothpaal',c:'Tiphil',v:'Hishtaphel',w:'Nithpalel',y:'Nithpoel',z:'Hithpoel'};
const STEM_A = {q:'Peal',Q:'Peil',u:'Hithpeel',N:'Niphal',p:'Pael',P:'Ithpaal',M:'Hithpaal',a:'Aphel',h:'Haphel',s:'Saphel',e:'Shaphel',H:'Hophal',i:'Ithpeel',t:'Hishtaphel',v:'Ishtaphel',w:'Hithaphel',o:'Polel',z:'Ithpoel',r:'Hithpolel',f:'Hithpalpel',b:'Hephal',c:'Tiphel',m:'Poel',l:'Palpel',L:'Ithpalpel',O:'Ithpolel',G:'Ittaphal'};
const CONJ = {p:'perfect',q:'sequential perfect',i:'imperfect',w:'sequential imperfect',h:'cohortative',j:'jussive',v:'imperative',r:'participle',s:'passive participle',a:'infinitive absolute',c:'infinitive construct'};
const PER = {1:'1st person',2:'2nd person',3:'3rd person'};
const GEN = {m:'masculine',f:'feminine',c:'common',b:'both genders'};
const NUM = {s:'singular',p:'plural',d:'dual'};
const STATE = {a:'absolute',c:'construct',d:'determined'};
const PART = {a:'affirmation',d:'article',e:'exhortation',i:'interrogative',j:'interjection',m:'demonstrative',n:'negative',o:'direct object marker',r:'relative'};
const PRON = {d:'demonstrative',f:'indefinite',i:'interrogative',p:'personal',r:'relative'};
const SUFF = {'1cs':'my / me','2ms':'your (m.)','2fs':'your (f.)','3ms':'his / him','3fs':'her','1cp':'our / us','2mp':'your (m. pl.)','2fp':'your (f. pl.)','3mp':'their / them (m.)','3fp':'their / them (f.)'};
const PREP = {'ב':'in, with, by','ל':'to, for','כ':'like, as','מ':'from'};
const list = (...a) => a.filter(Boolean).join(', ');
const pgn = (s, i) => list(PER[s[i]], GEN[s[i+1]], NUM[s[i+2]]);
const gns = (s, i) => list(GEN[s[i]], NUM[s[i+1]], STATE[s[i+2]]);

function grammar(code, word) {
  if (!code) return '';
  const aram = code[0] === 'A';
  const bare = word.replace(/[^א-ת]/g, '');
  return code.slice(1).split('/').map((p, i, all) => {
    const t = p[0], s = p.slice(1);
    const last = i === all.length - 1;
    switch (t) {
      case 'C': return 'and (וְ prefix)';
      case 'R': {
        const ltr = i < all.length - 1 ? bare[i] : '';
        const base = !last && PREP[ltr] ? `${PREP[ltr]} (${ltr} prefix)` : 'preposition';
        return s === 'd' ? base + ' + the' : base;
      }
      case 'T': return !last && s === 'd' ? 'the (הַ prefix)' : (!last && s === 'i' ? 'question (הֲ prefix)' : 'particle: ' + (PART[s[0]] || ''));
      case 'D': return 'adverb';
      case 'N': {
        if (s[0] === 'p') return 'proper noun' + (s[1] === 'l' ? ' (place)' : s[1] === 'm' ? ' (man’s name)' : s[1] === 'f' ? ' (woman’s name)' : '');
        return 'noun' + (s[0] === 'g' ? ' (gentilic)' : '') + ', ' + gns(s, 1);
      }
      case 'A': return ({a:'adjective',c:'number',g:'gentilic adjective',o:'ordinal number'}[s[0]] || 'adjective') + ', ' + gns(s, 1);
      case 'P': return 'pronoun' + (PRON[s[0]] ? ' (' + PRON[s[0]] + ')' : '') + (s.length > 1 ? ', ' + pgn(s, 1) : '');
      case 'S': {
        if (s[0] === 'p') return 'suffix: ' + (SUFF[s.slice(1, 4)] || pgn(s, 1));
        return {d:'directional ה suffix (toward)',h:'paragogic ה suffix',n:'paragogic נ suffix'}[s[0]] || 'suffix';
      }
      case 'V': {
        const stem = (aram ? STEM_A : STEM_H)[s[0]] || '';
        const cj = s[1];
        const rest = 'rs'.includes(cj) ? gns(s, 2) : 'ac'.includes(cj) ? '' : pgn(s, 2);
        return list('verb', stem, CONJ[cj], rest);
      }
      default: return p;
    }
  }).join(' + ') + (aram ? ' · Aramaic' : '');
}

// ---- Spelling lookup for the (untagged) Delitzsch New Testament
const cons = w => w.normalize('NFC').replace(/[^\u05D0-\u05EA]/g, '');
const FIN = {'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ'};
const norm = c => c.replace(/[ךםןףץ]/g, x => FIN[x]);              // final letters -> ordinary
const defect = c => c[0] + c.slice(1).replace(/[וי]/g, '');         // drop vowel letters (full vs. defective spelling)
let EX = null, DF = null;
// consonants, keeping sin (שׂ) apart from shin (שׁ)
function consSin(w) {
  let out = '';
  const t = w.normalize('NFC');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch < '\u05D0' || ch > '\u05EA') continue;
    let sin = false;
    if (ch === 'ש') for (let j = i + 1; j < t.length && t[j] >= '\u0591' && t[j] <= '\u05C7' && !(t[j] >= '\u05D0'); j++) if (t[j] === '\u05C2') sin = true;
    out += sin ? 'ś' : ch;
  }
  return out;
}
function buildIndex() {
  EX = new Map(); DF = new Map();
  const add = (k, codes) => {
    for (const [m, key] of [[EX, norm(k)], [DF, defect(norm(k))]]) {
      if (!key) continue;
      let set = m.get(key); if (!set) m.set(key, set = new Set());
      codes.forEach(c => set.add(c));
    }
  };
  for (const [k, v] of Object.entries(SF.p)) add(consSin(k), v.split(' ').map(n => 'H' + n));
  for (const [n, e] of Object.entries(SD.H)) add(consSin(e[0]), ['H' + n]);
}
const freq = c => (SF.n && SF.n[c.slice(1)]) || 0;
const PREFIX = ['ו', 'ה', 'ב', 'ל', 'מ', 'כ', 'ש'];
const VERB = ['י', 'ת', 'א', 'נ'];   // the person letters of verb forms (he, you/she, I, we) and the Niphal נ
const SUFFIX = ['נני', 'ני', 'נה', 'תמ', 'תנ', 'ותיהמ', 'ותיכמ', 'ותינו', 'ותיו', 'ותיה', 'ותיכ', 'יהמ', 'יכמ', 'ינו', 'ותי', 'יו', 'יה', 'הו', 'המ', 'כמ', 'נו', 'תי', 'ימ', 'ות', 'ה', 'ו', 'י', 'כ', 'מ', 'נ', 'ת'];
function bySpelling(word) {
  if (!EX) buildIndex();
  // 1. the same word form as tagged in the Hebrew Old Testament (with vowels)
  const pointed = word.normalize('NFC').replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3\u05BE\u034F\u200D\s]/g, '');
  const raw = cons(word);
  if (!SF.p[pointed] && SF.r[raw]) return {gram: SF.r[raw]};
  if (SF.p[pointed]) return SF.p[pointed].split(' ').map(n => 'H' + n);
  // 2. score every near match: fewer changes and more common words rank higher
  const c = norm(consSin(word));
  const stems = [[c, 0]];
  for (const p1 of PREFIX) if (c.startsWith(p1) && c.length > 2) {
    stems.push([c.slice(1), 1]);
    for (const p2 of ['ה', 'ב', 'ל', 'מ', 'כ', 'ש']) if (c[1] === p2 && c.length > 3) stems.push([c.slice(2), 2]);
  }
  for (const [st, pc] of [...stems]) if (VERB.includes(st[0]) && st.length > 3) stems.push([st.slice(1), pc + 1.5]);
  // Hithpael (reflexive) verbs: הִתְ־ / יִתְ־ / מִתְ־ …, where ת trades places with a first ש ס צ ז (הִשְׁתַּדֵּל, הִצְטַדֵּק)
  for (const [st, pc] of [...stems]) {
    if (st.length < 5) continue;
    const p = st[0], t = st[1], x = st[2];
    if (!'היתנאמ'.includes(p)) continue;
    if (t === 'ת') stems.push([st.slice(2), pc + 1.5]);
    else if ('שסז'.includes(t) && x === 'ת' || t === 'צ' && x === 'ט' || t === 'ז' && x === 'ד') stems.push([t + st.slice(3), pc + 1.5]);
  }
  const tries = [];
  for (const [s, pc] of stems) {
    // costs: a prefix 1, a construct or suffix ending 0.5–1.5, a spelling change (vowel letters) 2
    tries.push([EX, s, pc], [DF, defect(s), pc + 2]);
    const ends = [];
    if (s.endsWith('ת')) ends.push([s.slice(0, -1) + 'ה', 0.5]);    // construct ending: בְּשׂוֹרַת -> בְּשׂוֹרָה
    for (const suf of SUFFIX) if (s.endsWith(suf) && s.length - suf.length >= 2) {
      const b = s.slice(0, -suf.length); ends.push([b, 1.5], [b + 'ה', 1.5]);
    }
    for (const [e, ec] of ends) tries.push([EX, e, pc + ec], [DF, defect(e), pc + ec + 2]);
  }
  const score = new Map();
  for (const [m, k, cost] of tries) if (k.length >= 2 && m.has(k))
    for (const code of m.get(k)) {
      const name = /^[A-Z]/.test((SD.H[code.slice(1)] || [])[4] || '');   // proper names rank lower
      const sc = cost + (name ? 1 : 0) - 0.3 * Math.log10(freq(code) + 1);
      if (!score.has(code) || sc < score.get(code)) score.set(code, sc);
    }
  const ranked = [...score].sort((a, b) => a[1] - b[1]);
  if (ranked.length) return ranked.filter(([, sc]) => sc <= ranked[0][1] + 0.5).slice(0, 3).map(([code]) => code);
  // 3. no Hebrew Old Testament word: a Greek name or a word the Old Testament does not use (Peter, Caesar,
  //    the cross). The build paired these with the Greek word of the same KJV verses.
  const g = byGreek(c);
  return g ? Object.assign([g], {greek: g[0] === 'G'}) : [];
}
function byGreek(c) {
  if (!SF.g) return null;
  const keys = [];
  const add = k => { if (k.length >= 3) keys.push(k); };
  const strip = k => {
    add(k);
    for (const suf of ['תכמ', 'כמ', 'המ', 'תמ', 'ימ', 'ות', 'נה', 'הו', 'ני', 'ו', 'ה', 'י', 'נו', 'ת']) if (k.endsWith(suf) && k.length - suf.length >= 3) add(k.slice(0, -suf.length));
  };
  strip(c);
  if ('והבלמכש'.includes(c[0]) && c.length > 3) { strip(c.slice(1)); if ('הבלמכש'.includes(c[1]) && c.length > 4) strip(c.slice(2)); }
  for (const k of [...keys]) if ((VERB.includes(k[0]) || k[0] === 'מ') && k.length > 3) strip(k.slice(1));   // and מ of participles
  for (const k of [...keys]) if (k.length > 4 && 'היתנאמ'.includes(k[0])) {   // Hithpael, as above
    if (k[1] === 'ת') strip(k.slice(2));
    else if ('שסז'.includes(k[1]) && k[2] === 'ת' || k[1] === 'צ' && k[2] === 'ט') strip(k[1] + k.slice(3));
  }
  for (const k of keys) if (SF.g[k]) return SF.g[k];
  return null;
}

// ---- Rendering
const refs = s => esc(s).replace(/\b([HG])(\d+)\b/g, '<a href="#" data-ref="$1$2">$1$2</a>');
function full(code) {
  // Lexicon HTML is generated at build time from the lexicon sources (escaped there); shown as-is.
  // Brown-Driver-Briggs treats הֵנָּה "they" (H2007) under הֵן (H2004)
  const ALIAS = {H2007: 'H2004'};
  const lc = ALIAS[code] || code;
  const x = self.LX && LX[lc[0]] && LX[lc[0]][lc.slice(1)];
  if (!x) return '';
  const body = Array.isArray(x) ? x.map((h, i) => (i ? '<hr>' : '') + h).join('') : x;
  return `<details class="lx"${store('pb-full') === '1' ? ' open' : ''}><summary>Full entry · ${LEX[code[0]]}</summary><div class="lxb">${body}</div></details>`;
}
function entry(code) {
  const d = SD[code[0]] && SD[code[0]][code.slice(1)];
  if (!d) return `<p>No dictionary entry exists for ${esc(code)}.</p>`;
  const [lemma, xlit, pron, der, def, kjv] = d;
  const lang = code[0] === 'H' ? 'he' : 'el';
  return `<section class="de">
    <div class="dl"><span class="lm" lang="${lang}"${lang === 'he' ? ' dir="rtl"' : ''}>${esc(lemma)}</span>
    <span class="tx">${esc(xlit)}${pron ? ' · <i>' + esc(pron) + '</i>' : ''}</span><span class="sn">Strong’s ${esc(code)}</span></div>
    ${def ? `<p><b>Meaning:</b> ${refs(def)}</p>` : ''}
    ${der ? `<p><b>Origin:</b> ${refs(der)}</p>` : ''}
    ${kjv ? `<p><b>Rendered in the KJV as:</b> ${refs(kjv)}</p>` : ''}
    ${full(code)}
  </section>`;
}

let history = [];
function show(html) {
  panel.innerHTML = `<div class="dh">${history.length > 1 ? '<button id="dback" type="button" aria-label="Back to the previous word" title="Back to the previous word"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M19 12H5M11 6 5 12l6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '<span></span>'}<button id="dclose" type="button" aria-label="Close dictionary"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><div class="db">${html}</div>`;
  panel.hidden = false;
  panel.querySelector('.db').scrollTop = 0;
  const sel = document.querySelector('w.sel');
  if (sel && history.length === 1) keepInView(sel);   // a word's own entry, not Back or a link
}
const render = view => {
  const heads = view.word ? `<div class="dw"><span class="${view.he ? 'he-w' : 'en-w'}"${view.he ? ' lang="he" dir="rtl"' : ''}>${esc(view.word)}</span>${view.gram ? `<span class="gm">${esc(view.gram)}</span>` : ''}${view.note ? `<span class="gm">${esc(view.note)}</span>` : ''}</div>` : '';
  show(heads + (view.codes.length ? view.codes.map(entry).join('') : `<p class="msg warn">${esc(view.none || 'No dictionary entry was found for this word.')}</p>`));
};
async function open(view) {
  history.push(view);
  const need = [...new Set(view.codes.map(c => c[0]).concat(view.spell ? ['H', 'F'] : []))];
  if (need.some(k => !have(k))) show('<p>Loading dictionary…</p>');
  try { await Promise.all(need.map(loadDict)); } catch (e) { show('<p class="msg err">The dictionary file could not be loaded.</p>'); return; }
  if (view.spell) {
    const r = bySpelling(view.word);
    if (r.gram) { view.codes = []; view.gram = grammar(r.gram, view.word); view.none = 'A preposition joined to a pronoun; it has no separate dictionary entry.'; }
    else view.codes = r;
    view.note = r.greek ? 'This word does not occur in the Hebrew Old Testament; the entry shown is the Greek word it translates in the same verse'
      : view.codes.length ? 'Matched by spelling, as this Hebrew New Testament has no word tags; the most probable meaning is listed first' : '';
    if (r.greek && !have('G')) { try { await loadDict('G'); } catch (e) { show('<p class="msg err">The dictionary file could not be loaded.</p>'); return; } }
    view.spell = false;
  }
  render(view);
  // then the full lexicon entries, which are larger
  const lex = [...new Set(view.codes.map(c => 'L' + c[0]))].filter(k => !have(k));
  if (lex.length) {
    try { await Promise.all(lex.map(loadDict)); } catch (e) { return; }
    if (history[history.length - 1] === view && !panel.hidden) render(view);
  }
}

const clearMarks = () => document.querySelectorAll('w.sel, w.pair').forEach(x => x.classList.remove('sel', 'pair'));
main.addEventListener('click', e => {
  const w = e.target.closest('.he w, .en w');
  if (!w) return;
  clearMarks();
  w.classList.add('sel');
  const he = !!w.closest('.he');
  const codes = (w.getAttribute('s') || '').split(' ').filter(Boolean);
  const row = w.closest('.v');
  if (row && codes.length) {
    const other = row.querySelector(he ? '.en' : '.he');
    other && other.querySelectorAll('w[s]').forEach(x => {
      if (x.getAttribute('s').split(' ').some(c => codes.includes(c))) x.classList.add('pair');
    });
  }
  const word = w.textContent;
  history = [];
  open({word, he, codes, gram: he ? grammar(w.getAttribute('m'), word) : '', spell: he && !codes.length && !w.hasAttribute('m')});
});

// the panel covers the lower part of the page: leave room to scroll past it, and keep the chosen word above it
new MutationObserver(() => { document.body.style.paddingBottom = panel.hidden ? '' : panel.offsetHeight + 'px'; })
  .observe(panel, {attributes: true, attributeFilter: ['hidden']});
function keepInView(w) {
  if (panel.hidden) return;
  document.body.style.paddingBottom = panel.offsetHeight + 'px';
  const r = w.getBoundingClientRect(), top = document.querySelector('.top').offsetHeight, floor = panel.getBoundingClientRect().top;
  if (r.top >= top + 8 && r.bottom <= floor - 8) return;
  scrollBy({top: r.top + r.height / 2 - (top + floor) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}

function goVerse(ref) {
  const [bk, c, v] = ref.split('.');
  const b = BOOKS.find(x => x.id === bk);
  if (!b || !c) return;
  const hash = v ? `#v${c}-${v}` : `#c${c}`;
  if (b.id === document.body.dataset.book) { location.hash = document.getElementById(hash.slice(1)) ? hash : `#c${c}`; }
  else location.href = b.file + hash;
}
// a verse numbered differently in Hebrew may not exist under that id: fall back to the chapter
{ const m = /^#v(\d+)-\d+$/.exec(location.hash); if (m && !document.getElementById(location.hash.slice(1))) location.hash = 'c' + m[1]; }

panel.addEventListener('toggle', e => { if (e.target.matches('details.lx')) store('pb-full', e.target.open ? '1' : '0'); }, true);
panel.addEventListener('click', e => {
  const vref = e.target.closest('[data-v]');
  if (vref) { e.preventDefault(); goVerse(vref.dataset.v); return; }
  const a = e.target.closest('[data-ref]');
  if (a) { e.preventDefault(); open({word: '', codes: [a.dataset.ref]}); return; }
  if (e.target.closest('#dback')) { history.pop(); render(history[history.length - 1]); return; }
  if (e.target.closest('#dclose')) { panel.hidden = true; clearMarks(); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; clearMarks(); } });
// a click or tap anywhere outside the panel closes it, like its × button (a word opens its own entry instead)
document.addEventListener('click', e => {
  // judge by the path the click took: a link inside the panel may already be gone (the panel redraws on click)
  if (panel.hidden || e.composedPath().some(el => el instanceof Element && el.matches('#dict, .he w, .en w, sup.fn, #fnpop'))) return;
  if (String(getSelection()).trim()) return;   // finishing a text selection is not a close
  panel.hidden = true; clearMarks();
});
}
