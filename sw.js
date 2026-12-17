// Service worker : copie hors connexion de l'application et mises à jour avec accord. Aucune donnée personnelle ici.
// À chaque livraison : changer VERSION ici ET dans app.js, et ajouter tout nouveau fichier à FILES.
const VERSION = '3.2';
const CACHE = 'agenda-v' + VERSION;
const FILES = ['./', 'index.html', 'app.js', 'lib.js', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'dmsans.woff', 'icon-512.png'];
const FACULTATIFS = ['icon-192.png', 'dmsans.woff', 'icon-512.png']; // absents, ils ne bloquent pas l'installation
const abs = (f) => new URL(f, self.registration.scope).href;

// Télécharge toute la version sans passer par les copies intermédiaires. Si un fichier manque ou date d'avant, rien n'est installé : nouvel essai plus tard.
async function telecharger() {
  const res = await Promise.all(FILES.map(async (f) => {
    const r = await fetch(abs(f) + '?v=' + VERSION, { cache: 'reload' });
    if (!r.ok && FACULTATIFS.includes(f)) { await r.blob(); return null; }
    if (!r.ok) throw new Error(f + ' : ' + r.status);
    const corps = await r.blob(); // lu tout de suite : sinon les téléchargements ouverts bloquent les suivants
    if (f === 'app.js' && !(await corps.text()).includes("VERSION = '" + VERSION + "'")) throw new Error('app.js pas encore à jour');
    return [f, new Response(corps, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } })];
  }));
  const c = await caches.open(CACHE);
  await Promise.all(res.filter(Boolean).map(([f, r]) => c.put(abs(f), r)));
}
self.addEventListener('install', (e) => e.waitUntil(telecharger()));
// La nouvelle version attend le clic de l'utilisateur : jamais de rechargement pendant une saisie.
self.addEventListener('message', (e) => {
  if (e.data === 'appliquer') self.skipWaiting();
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('agenda-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Google : jamais en cache
  e.respondWith((async () => {
    const c = await caches.open(CACHE), nav = e.request.mode === 'navigate';
    const hit = await c.match(nav ? abs('./') : url.origin + url.pathname);
    if (hit) return hit;
    const res = await fetch(e.request); // photos d'accueil : gardées à leur premier affichage
    if (res.ok) c.put(url.origin + url.pathname, res.clone());
    return res;
  })());
});
