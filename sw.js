// Service worker: deixa instalar o site como app e abre as telas mais rápido.
// Ao publicar uma versão nova, aumente o número abaixo.
// Só mexe nos caches que começam com "sj-site" (o Board, no mesmo domínio, tem os dele).
const CACHE = "sj-site-v27";
const SHELL = [
  "./", "index.html", "manifest.webmanifest",
  "assets/css/tokens.css", "assets/css/site.css",
  "assets/icons/favicon.png", "assets/img/saulo-perfil.jpg", "assets/icons/icon-192.png",
  "assets/js/config.js", "assets/js/lib/firebase.js", "assets/js/lib/dados.js",
  "assets/js/lib/ui.js", "assets/js/lib/bcb.js", "assets/js/pages/inicio.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("sj-site") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// arquivos do próprio site: rede primeiro, sempre conferindo com o servidor (no-cache),
// para uma mudança publicada aparecer logo; sem internet, usa o cache
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (!u.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
