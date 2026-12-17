// Parallel Bible service worker: keeps the whole Bible available offline.
const CACHE = 'pb-2eb72d432672';
const FILES = ["./", "01-Gen.html", "02-Exod.html", "03-Lev.html", "04-Num.html", "05-Deut.html", "06-Josh.html", "07-Judg.html", "08-Ruth.html", "09-1Sam.html", "10-2Sam.html", "11-1Kgs.html", "12-2Kgs.html", "13-1Chr.html", "14-2Chr.html", "15-Ezra.html", "16-Neh.html", "17-Esth.html", "18-Job.html", "19-Ps.html", "20-Prov.html", "21-Eccl.html", "22-Song.html", "23-Isa.html", "24-Jer.html", "25-Lam.html", "26-Ezek.html", "27-Dan.html", "28-Hos.html", "29-Joel.html", "30-Amos.html", "31-Obad.html", "32-Jonah.html", "33-Mic.html", "34-Nah.html", "35-Hab.html", "36-Zeph.html", "37-Hag.html", "38-Zech.html", "39-Mal.html", "40-Matt.html", "41-Mark.html", "42-Luke.html", "43-John.html", "44-Acts.html", "45-Rom.html", "46-1Cor.html", "47-2Cor.html", "48-Gal.html", "49-Eph.html", "50-Phil.html", "51-Col.html", "52-1Thess.html", "53-2Thess.html", "54-1Tim.html", "55-2Tim.html", "56-Titus.html", "57-Phlm.html", "58-Heb.html", "59-Jas.html", "60-1Pet.html", "61-2Pet.html", "62-1John.html", "63-2John.html", "64-3John.html", "65-Jude.html", "66-Rev.html", "about.html", "app.js", "bible.css", "bible.js", "books.js", "dict-gr.js", "dict-he.js", "dict.js", "fonts/FrankRuhlLibre.ttf", "fonts/LICENSES.txt", "fonts/STIXTwoText-Italic.ttf", "fonts/STIXTwoText.ttf", "fonts/TaameyD.ttf", "forms.js", "help.html", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/logo.png", "index.html", "lex-gr.js", "lex-he.js", "manifest.webmanifest", "match.js", "search-data.js", "search.html", "search.js"];

self.addEventListener('install', e => {
  // cache: 'reload' fetches every file fresh from disk: without it the browser may hand over
  // copies it kept from before the update, and the app would go on running old code
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pb-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Bible files: from this version's cache first (works with no server running).
  // Only this version's cache is searched, so an update never serves an older copy.
  e.respondWith(caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
    if (res.ok) c.put(req, res.clone());
    return res;
  }))));
});
