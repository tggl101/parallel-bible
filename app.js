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
