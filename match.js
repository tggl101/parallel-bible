// How a search finds words, shared by the search page and the book pages (which mark the
// searched words in the verse a result opens): English words, Hebrew words (with or without
// vowels), Strong's numbers.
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

function parse(text) {
  const terms = [];
  const re = /"([^"]+)"|(\S+)/g; let m;
  while ((m = re.exec(text))) {
    const t = (m[1] || m[2]).trim(); if (!t) continue;
    if (/^[HG]0*\d+$/i.test(t)) terms.push({k: 's', code: t[0].toUpperCase() + String(parseInt(t.slice(1), 10)), raw: t});
    else if (hasHe(t)) {
      const k = heKey(t)[0].trim().replace(/\s+/g, ' ');
      if (!k) continue;
      // in longer words, vav and yod (written or not, as spelling varies) are optional
      const body = [...k].map((c, j) => (j > 0 && k.length >= 5 && (c === 'ו' || c === 'י')) ? c + '?' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
      terms.push({k: 'h', re: new RegExp(body, 'g'), raw: t});
    }
    else {
      const w = t.toLowerCase().replace(/[^a-z0-9*' ]/g, ' ').trim().replace(/\s+/g, ' ');
      if (!w) continue;
      const body = w.split(' ').map(x => x.replace(/'/g, "'?").replace(/\*/g, '[a-z]*')).join("[^a-z]+");
      terms.push({k: 'e', re: new RegExp(`(?<![a-z])${body}(?![a-z])`, 'gi'), raw: t});
    }
  }
  return terms;
}

// the stretches of text the terms match, as [start, end] positions
function heRanges(text, terms) {
  const [key, map] = heKey(text), r = [];
  for (const t of terms) if (t.k === 'h') {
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
  for (const t of terms) if (t.k === 'e') { t.re.lastIndex = 0; let m; while ((m = t.re.exec(text))) { if (!m[0]) { t.re.lastIndex++; continue; } r.push([m.index, m.index + m[0].length]); } }
  return r;
}

return {isMark, heKey, hasHe, parse, heRanges, enRanges};
})();
