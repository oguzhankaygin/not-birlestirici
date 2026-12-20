const ad = 'not-birlestirici-v2';
const dosyalar = [
  './', './index.html', './app.js', './stil.css', './lib/birlestir.js',
  './lib/claude.js', './lib/not-dosya.js', './manifest.webmanifest',
  './ikon.svg', './ikon-192.png', './ikon-512.png'
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(ad).then(c => c.addAll(dosyalar)).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const eski of await caches.keys()) {
    if (eski.startsWith('not-birlestirici-') && eski !== ad) await caches.delete(eski);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Vendor yanıtlarını (HTML hata sayfaları dahil) hiçbir zaman saklama.
  if (e.request.method !== 'GET' || url.pathname.includes('/lib/vendor/')) return;
  url.search = '';
  if (!dosyalar.some(d => new URL(d, self.registration.scope).href === url.href)) return;
  e.respondWith(caches.match(url.href, { cacheName: ad }).then(r => r || fetch(e.request)));
});
