// Service worker: deixa instalar o Board como app e abre as telas mais rápido.
// Ao publicar uma versão nova, aumente o número abaixo.
// O cache "board-paginas" (imagens das páginas dos Boards) NUNCA é apagado aqui:
// ele é cuidado por materiais-api.js (até 15 Boards, renovado quando o material muda).
const CACHE = "board-site-v11";
const SHELL = [
  "./", "index.html", "material.html", "f.html", "manifest.webmanifest",
  "assets/css/brand.css", "assets/css/app.css", "assets/css/board.css",
  "assets/icons/sprite.svg", "assets/icons/icon.svg", "assets/icons/icon-192.png",
  "assets/js/config.js",
  "assets/js/lib/apresentacao.js", "assets/js/lib/core.js", "assets/js/lib/firebase.js", "assets/js/lib/folhas-api.js",
  "assets/js/lib/lousa.js", "assets/js/lib/materiais-api.js", "assets/js/lib/partilha.js", "assets/js/lib/video-board.js",
  "assets/js/pages/folha.js", "assets/js/pages/material.js",
];
const MANTER = new Set([CACHE, "board-paginas"]);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !MANTER.has(k) && k.startsWith("board")).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// telas e scripts do próprio site: tenta a rede primeiro (sempre a versão nova), e usa o cache sem internet
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/__board-paginas/")) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
