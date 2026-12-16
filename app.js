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
{
// Back button for the installed app: its window has no browser toolbar, so there is no back
// arrow. Shown only there (not in a browser tab, which has its own, and not on Android, whose
// phones have a system back button), and only when there is a page to go back to.
const top = document.querySelector('.top');
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const android = /Android/i.test(navigator.userAgent);
if (top && installed && !android) {
  const btn = document.createElement('button');
  btn.id = 'back'; btn.type = 'button';
  btn.setAttribute('aria-label', 'Back'); btn.title = 'Back (Alt + ←)';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M19 12H5M11.5 5.5 5 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Back</span>';
  // Chrome and Edge know exactly whether there is a page behind this one; others: any history at all
  const canGoBack = () => self.navigation && 'canGoBack' in navigation ? navigation.canGoBack : history.length > 1;
  const sync = () => { btn.hidden = !canGoBack(); };
  btn.addEventListener('click', () => history.back());
  top.prepend(btn); sync();
  addEventListener('hashchange', sync); addEventListener('popstate', sync); addEventListener('pageshow', sync);
}
}
