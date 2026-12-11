/*
 * FreeQR service worker: makes the app work offline and installable.
 * Every file the app needs is cached on install. Requests are answered from the cache
 * straight away and refreshed from the network in the background, so a new version
 * shows up on the next launch. Bump VERSION when the list of files changes
 * (npm test checks that FILES covers everything index.html loads).
 */
'use strict';

var PREFIX = 'freeqr-';
var VERSION = PREFIX + 'v10';
var FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/payloads.js',
  'js/design.js',
  'js/render.js',
  'js/export.js',
  'js/output.js',
  'js/logo.js',
  'js/app.js',
  'js/pwa.js',
  'vendor/qrcode-generator.js',
  'vendor/jsQR.js',
  'assets/favicon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-512.png',
  'assets/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION)
      // 'reload' skips the browser's HTTP cache, so an update never re-caches an old file
      .then(function (cache) { return cache.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf(PREFIX) === 0 && k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var scope = new URL(self.registration.scope);
  var isPage = req.mode === 'navigate';
  // Only the app's own page is served from the cache. Other pages under the scope
  // (README.md, for example) go straight to the network and are never stored.
  if (isPage && url.pathname !== scope.pathname && url.pathname !== scope.pathname + 'index.html') return;
  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      // the app page (including share links with #s=...) is always the cached './'
      var key = isPage ? new Request(scope.href) : req;
      return cache.match(key, { ignoreSearch: isPage }).then(function (cached) {
        // 'no-cache' revalidates with the server instead of trusting the HTTP cache
        var fresh = fetch(isPage ? scope.href : req, { cache: 'no-cache' }).then(function (res) {
          var html = /text\/html/.test(res.headers.get('content-type') || '');
          if (res && res.ok && res.type === 'basic' && (!isPage || html)) cache.put(key, res.clone());
          return res;
        }).catch(function () { return cached; });
        if (cached) {
          event.waitUntil(fresh.catch(function () {}));
          return cached;
        }
        return fresh.then(function (res) {
          return res || new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      });
    })
  );
});
