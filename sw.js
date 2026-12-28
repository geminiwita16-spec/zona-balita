/* Zona Balita V1 - service worker */
var CACHE = "zona-balita-v1";
var FILE_AWAL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function(cache) { return cache.addAll(FILE_AWAL); })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(nama) {
      return Promise.all(nama.map(function(n) {
        return n === CACHE ? null : caches.delete(n);
      }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function(res) {
        var salinan = res.clone();
        caches.open(CACHE).then(function(cache) { cache.put("./index.html", salinan); });
        return res;
      }).catch(function() {
        return caches.match("./index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function(cached) {
      var jaringan = fetch(req).then(function(res) {
        if (res && res.ok) {
          var salinan = res.clone();
          caches.open(CACHE).then(function(cache) { cache.put(req, salinan); });
        }
        return res;
      }).catch(function() { return cached; });
      return cached || jaringan;
    })
  );
});
