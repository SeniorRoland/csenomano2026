/** Teljes képernyő, telepítés, offline működés. */
const $ = id => document.getElementById(id), doc = document.documentElement;
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const request = doc.requestFullscreen || doc.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen;
export const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export async function enterFull() { if (!request || installed || isFull()) return; try { await request.call(doc, { navigationUI: 'hide' }); } catch { /* a böngésző nem engedi: ablakban megy tovább */ } }
export function setupApp({ onExitFull }) {
  const btns = [...document.querySelectorAll('.fs')]; for (const b of btns) { b.hidden = !request || installed; b.onclick = () => isFull() ? exit.call(document) : enterFull(); }
  const change = () => { for (const b of btns) b.textContent = isFull() ? 'Kilépés a teljes képernyőből' : 'Teljes képernyő'; if (!isFull()) onExitFull(); };
  document.addEventListener('fullscreenchange', change); document.addEventListener('webkitfullscreenchange', change);
  // Telepítés: Androidon és asztali Chrome/Edge alatt saját gomb, iPhone-on és iPaden rövid útmutató
  let ask = null; const b = $('install'), web = /^https?:$/.test(location.protocol);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; }); addEventListener('appinstalled', () => { b.hidden = true; ask = null; });
  if (ios && web && !installed) b.hidden = false;
  b.onclick = async () => { if (ask) { const e = ask; ask = null; b.hidden = true; await e.prompt(); } else $('ioshelp').hidden = !$('ioshelp').hidden; };
  if (import.meta.env.PROD && web && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
