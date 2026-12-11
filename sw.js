/*
 * FreeQR service worker: makes the app work offline and installable.
 * Every file the app needs is cached on install. Requests are answered from the cache
 * straight away and refreshed from the network in the background, so a new version
 * shows up on the next launch. Bump VERSION when the list of files changes.
 */
'use strict';

var VERSION = 'freeqr-v2';
var FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/payloads.js',
  'js/design.js',
  'js/render.js',
  'js/export.js',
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
      .then(function (cache) { return cache.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('freeqr-') === 0 && k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var isPage = req.mode === 'navigate';
  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      // pages (including share links with #s=...) all use the cached index.html
      var key = isPage ? new Request(new URL('./', self.registration.scope).href) : req;
      return cache.match(key, { ignoreSearch: isPage }).then(function (cached) {
        var fresh = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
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
