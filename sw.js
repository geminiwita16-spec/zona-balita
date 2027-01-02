/* Zona Balita V12.23 - service worker
   V12.23: model huruf Tebalkan Yuk! seperti gambar, skala dan 9 animasi.
   V12.15: isi sama persis V10. Berkas disimpan satu-satu (satu gagal tidak menggagalkan semua) dan font Google ikut tersimpan buat offline.
   V2: rekaman bunyi Belajar Baca dari Supabase disimpan di tablet
   (cache zona-balita-suara-v1, tidak ikut terhapus pas aplikasi update),
   jadi bunyi yang sudah pernah diputar/diketahui pas online tetap
   bunyi pas offline, tidak balik ke suara otomatis. */
var CACHE = "zona-balita-v12-23";
var CACHE_SUARA = "zona-balita-suara-v1";
var BERKAS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE).then(function(cache) { return Promise.all(BERKAS.map(function(b){ return cache.add(b).catch(function(){}); })); })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) {
        if (k !== CACHE && k !== CACHE_SUARA) return caches.delete(k);
      }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  /* Rekaman bunyi dari Supabase: online ambil yang segar sekalian simpan
     salinannya di tablet; offline atau jaringan lambat, pakai simpanan */
  var jalur = url.pathname;
  try { jalur = decodeURIComponent(url.pathname); } catch (e) {}
  if (url.hostname.slice(-13) === ".supabase.co" &&
      jalur.indexOf("/storage/v1/object/public/materi/suara/") !== -1) {
    var kunci = url.origin + url.pathname;
    var tandaiSelesai = function() {};
    event.waitUntil(new Promise(function(resolve) { tandaiSelesai = resolve; }));
    event.respondWith(
      caches.open(CACHE_SUARA).then(function(cache) {
        return cache.match(kunci).then(function(cached) {
          var jaringan = fetch(req).then(function(res) {
            var simpan;
            if (res && res.ok && !req.headers.get("range")) {
              simpan = cache.put(kunci, res.clone());
            } else if (res && (res.ok || res.type === "opaque")) {
              /* permintaan audio biasanya sepotong (range) / opaque:
                 simpan file utuhnya di belakang layar */
              simpan = fetch(kunci).then(function(utuh) {
                if (utuh && utuh.ok) return cache.put(kunci, utuh);
              });
            } else {
              simpan = Promise.resolve();
            }
            Promise.resolve(simpan).catch(function() {}).then(function() { tandaiSelesai(); });
            return res;
          }, function(err) {
            tandaiSelesai();
            throw err;
          });
          if (!cached) return jaringan;
          var lambat = new Promise(function(resolve) {
            setTimeout(function() { resolve(cached); }, 350);
          });
          return Promise.race([jaringan, lambat]).catch(function() { return cached; });
        });
      })
    );
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(caches.open(CACHE).then(function(cache){
      return cache.match(req).then(function(cached){
        var jaringan = fetch(req).then(function(res){
          if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
          return res;
        }).catch(function(){ return cached; });
        return cached || jaringan;
      });
    }));
    return;
  }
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
