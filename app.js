{
const btn = document.getElementById('inst');
const note = document.getElementById('instnote');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

if (btn && !standalone) {
  let deferred = null;
  if (location.protocol === 'file:') {
    // Opened straight from the folder: browsers can't install from here, so explain how.
    btn.hidden = false;
    btn.addEventListener('click', () => { note.hidden = !note.hidden; });
  } else {
    addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferred = e;
      btn.hidden = false;
    });
    btn.addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      btn.hidden = true;
    });
    addEventListener('appinstalled', () => { btn.hidden = true; note.hidden = true; });
  }
}
}
{
// The focus outline shows only while moving with the Tab key; a click or tap hides it again
// (browsers otherwise keep it on a menu after it was clicked)
const root = document.documentElement;
document.addEventListener('keydown', e => { if (e.key === 'Tab') root.classList.add('kbd'); }, true);
document.addEventListener('pointerdown', () => root.classList.remove('kbd'), true);
}
{
// Back to top: a round button that appears once the page has been scrolled down a screen or more
const btn = document.createElement('button');
btn.id = 'totop'; btn.type = 'button'; btn.hidden = true;
btn.setAttribute('aria-label', 'Back to top'); btn.title = 'Back to top';
btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
document.body.appendChild(btn);
let tick = 0;
const update = () => { tick = 0; btn.hidden = scrollY < innerHeight; };
addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(update); }, {passive: true});
update();
btn.addEventListener('click', () => {
  scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  // a chapter link (#c5) in the address bar would bring the page back down on reload
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  document.querySelector('.home')?.focus({preventScroll: true});
});
}
