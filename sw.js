/* Service worker: l'app si apre anche offline; con la rete prende sempre la versione più nuova.
   Tocca solo le cache che iniziano con "turni-": non disturba altre app sullo stesso sito. */
const CACHE = 'turni-v10';
const SHELL = [
  './', './index.html', './app.js', './parse.js', './known.js', './style.css', './manifest.webmanifest',
  './vendor/pdf.min.js', './vendor/pdf.worker.min.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('turni-v') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // PDF condiviso da un'altra app (Android): lo tengo da parte e apro l'app
  if (req.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      try {
        const f = (await req.formData()).get('pdf');
        if (f) await (await caches.open('turni-share')).put('shared.pdf', new Response(f));
      } catch (err) {}
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;

  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(
    fetch(req, {cache: 'no-cache'}).then(res => {
      if (!res.ok) return caches.match(key).then(hit => hit || res);
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
      return res;
    }).catch(() => caches.match(key).then(hit => hit || caches.match(req, {ignoreSearch: true})))
  );
});
