/* Service worker JusTunes: interfaccia e catalogo restano disponibili offline.
 * Rete prima, cache come riserva. L'audio e i video (richieste "range"/cross-origin)
 * passano sempre dalla rete: per ascoltare serve una connessione. */
const VERSION = "justunes-v16";
const SHELL = ["./", "index.html", "manifest.json",
  "css/base.css", "css/layout.css", "css/components.css", "css/player.css", "css/buttons.css",
  "css/responsive.css", "css/auth.css", "css/forms.css", "css/import.css",
  "js/main.js", "js/config.js", "js/utils.js", "js/icons.js", "js/state.js", "js/data.js",
  "js/components.js", "js/views.js", "js/player.js", "js/covers.js", "js/store.js",
  "js/supabase.js", "js/auth.js", "js/auth-ui.js", "js/add-track.js", "js/local-audio.js",
  "js/import-audio.js", "js/vendor/supabase.min.js",
  "data/artisti.json", "data/artisti_solisti.json", "data/artisti_gruppi.json",
  "data/generi.json", "data/etichette.json", "data/album.json", "data/brani.json",
  "data/featuring.json", "data/contratti.json", "data/piani.json", "data/utenti.json",
  "data/dispositivi.json", "data/playlist.json", "data/playlist_brani.json",
  "data/preferiti.json", "data/segue.json", "data/ascolti.json", "data/recensioni.json",
  "img/icon-192.png", "img/icon-512.png", "img/icon-maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.headers.has("range") || req.destination === "audio" || /\/audio\//.test(new URL(req.url).pathname)) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match("index.html")))
  );
});
