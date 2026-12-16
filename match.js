// How a search finds words, shared by the search page and the book pages (which mark the
// searched words in the verse a result opens): English words, Hebrew words (with or without
// vowels), Strong's numbers, with OR, -word to leave out, * and ? wildcards.
self.PBMatch = (() => {
// Hebrew: compare letters only (no vowels, marks or final forms); maqaf counts as a space
const FIN = {'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
const isMark = c => (c >= '֑' && c <= 'ׇ' && c !== '־') || c === '׃';
function heKey(s) {            // -> [letters, index of each letter in s]
  let out = '', map = [];
  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    if (isMark(c)) continue;
    if (c === '־') c = ' ';
    out += FIN[c] || c; map.push(i);
  }
  return [out, map];
}
const hasHe = s => /[א-ת]/.test(s);

// One search term: a Strong's number, Hebrew letters or English words.
// k: 's' Strong's, 'h' Hebrew, 'e' English, 'w' wildcards only (would match every word)
function term(t, quoted) {
  if (/^[HG]0*\d+$/i.test(t)) return {k: 's', code: t[0].toUpperCase() + String(parseInt(t.slice(1), 10)), raw: t};
  if (hasHe(t)) {
    const k = heKey(t)[0].trim().replace(/\s+/g, ' ');
    if (!k) return null;
    // in longer words, vav and yod (written or not, as spelling varies) are optional
    let body = [...k].map((c, j) => (j > 0 && k.length >= 5 && (c === 'ו' || c === 'י')) ? c + '?' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
    // in quotation marks: whole words only, though they may carry the one-letter prefixes ו ה ב כ ל מ ש
    if (quoted) body = `(?<![א-ת])[והבכלמש]{0,3}${body}(?![א-ת])`;
    return {k: 'h', re: new RegExp(body, 'g'), raw: t};
  }
  const w = t.toLowerCase().replace(/[^a-z0-9*?' ]/g, ' ').trim().replace(/\s+/g, ' ');
  if (!w) return null;
  if (!/[a-z0-9]/.test(w)) return {k: 'w', raw: t};
  // * any letters, ? one letter; an apostrophe may be left out (lords finds Lord's)
  const body = w.split(' ').map(x => [...x].map(c => c === '*' ? '[a-z]*' : c === '?' ? '[a-z]' : c === "'" ? "'?" : c).join('')).join("[^a-z]+");
  return {k: 'e', re: new RegExp(`(?<![a-z])${body}(?![a-z])`, 'gi'), raw: t};
}

// The search text, as terms. Words side by side must all be in the verse; OR (or |) between two
// words accepts either; a minus sign in front (-word, -"a phrase") leaves out verses that have it.
// Each term gets grp, the clause it belongs to, and neg, true for a word to leave out.
function parse(text) {
  const terms = [];
  const re = /(-?)"([^"]*)"|(\S+)/g; let m, grp = -1, or = false;
  text = text.replace(/\|/g, ' OR ');
  while ((m = re.exec(text))) {
    const quoted = m[2] !== undefined;
    let t = quoted ? m[2].trim() : m[3], neg = !!m[1];
    if (!quoted && t === 'OR') { or = true; continue; }
    if (!quoted && t.length > 1 && t[0] === '-') { neg = true; t = t.slice(1); }
    const x = t && term(t, quoted);
    if (!x) { or = false; continue; }
    x.neg = neg;
    const prev = terms[terms.length - 1];
    x.grp = (or && !neg && prev && !prev.neg) ? grp : ++grp;
    or = false;
    terms.push(x);
  }
  return terms;
}

// the stretches of text the terms match, as [start, end] positions
function heRanges(text, terms) {
  const [key, map] = heKey(text), r = [];
  for (const t of terms) if (t.k === 'h' && !t.neg) {
    t.re.lastIndex = 0; let m;
    while ((m = t.re.exec(key))) {
      if (!m[0]) { t.re.lastIndex++; continue; }
      let a = map[m.index], b = map[m.index + m[0].length - 1] + 1;
      while (b < text.length && isMark(text[b])) b++;     // keep the vowels of the last letter
      r.push([a, b]);
    }
  }
  return r;
}
function enRanges(text, terms) {
  const r = [];
  for (const t of terms) if (t.k === 'e' && !t.neg) { t.re.lastIndex = 0; let m; while ((m = t.re.exec(text))) { if (!m[0]) { t.re.lastIndex++; continue; } r.push([m.index, m.index + m[0].length]); } }
  return r;
}

return {isMark, heKey, hasHe, parse, heRanges, enRanges};
})();
