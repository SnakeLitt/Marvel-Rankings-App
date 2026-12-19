const CACHE_NAME = 'marvel-ranks-shell-v3';

const APP_SHELL = [

  './',

  './index.html',

  './manifest.json',

  './icon-192.png',

  './icon-512.png'

];



self.addEventListener('install', (event) => {

  event.waitUntil(

    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))

  );

  self.skipWaiting();

});



self.addEventListener('activate', (event) => {

  event.waitUntil(

    caches.keys().then((keys) =>

      Promise.all(

        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))

      )

    )

  );

  self.clients.claim();

});



self.addEventListener('fetch', (event) => {

  const req = event.request;

  if (req.method !== 'GET') return;



  const url = new URL(req.url);



  // Always hit network first for live Apps Script rankings API

  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {

    event.respondWith(

      fetch(req).catch(() => new Response(JSON.stringify({ ok: false, error: 'Offline' }), {

        headers: { 'Content-Type': 'application/json' }

      }))

    );

    return;

  }



  // Same-origin app shell: cache-first with background refresh

  if (url.origin === self.location.origin) {

    event.respondWith(

      caches.match(req).then((cached) => {

        const networkFetch = fetch(req)

          .then((res) => {

            if (res && res.ok) {

              const copy = res.clone();

              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));

            }

            return res;

          })

          .catch(() => cached);

        return cached || networkFetch;

      })

    );

  }

});

