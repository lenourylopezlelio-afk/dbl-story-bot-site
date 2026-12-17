// Service worker du site DBL Story Bot : page consultable hors connexion sur téléphone, tablette et PC.
// Le ZIP (39 Mo) n'est jamais mis en cache : le téléchargement reste toujours en direct.
// Les fichiers (CSS, JS, images) sont servis depuis le cache puis actualisés en arrière-plan
// (stale-while-revalidate) : la visite suivante profite des mises à jour, même sans changer la version.
// IMPORTANT : quand tu modifies la liste SHELL ou que tu veux forcer un rafraîchissement complet,
// change le numéro de version ci-dessous (v5 -> v6).
const CACHE_PREFIX = "dbl-story-bot-site-";
const CACHE = CACHE_PREFIX + "v6";
const SHELL = [
  "./index.html",
  "./style.css",
  "./script.js",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/fonts/inter-var.woff2",
  "./assets/fonts/jetbrains-mono-var.woff2",
  "./assets/fonts/instrument-serif-400-italic.woff2",
  "./assets/apercu.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      // Ne supprime que les anciennes versions du cache DBL Story Bot : le cache du site Loadout
      // (même origine, à la racine) ne doit jamais être effacé par ce service worker.
      return Promise.all(
        keys
          .filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith(".zip")) return; // archive : toujours en direct, jamais en cache

  if (req.mode === "navigate") {
    // Page : réseau d'abord (pour avoir les mises à jour), cache hors connexion.
    event.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.open(CACHE).then(function (cache) { return cache.match("./index.html"); });
      })
    );
    return;
  }

  // Fichiers du site : cache d'abord (rapide et hors connexion), puis mise à jour en arrière-plan.
  event.respondWith(
    caches.match(req).then(function (hit) {
      const net = fetch(req).then(function (res) {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
      if (hit) {
        event.waitUntil(net.catch(function () { /* hors connexion : le cache reste la reference */ }));
        return hit;
      }
      return net;
    })
  );
});
