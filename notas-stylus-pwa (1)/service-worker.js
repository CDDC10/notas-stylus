/* Notas Stylus: cache para uso 100% offline. Ao alterar qualquer arquivo do app, aumente a versão abaixo. */
const CACHE = 'notas-stylus-v2';
const LOCAL = ['./', 'index.html', 'manifest.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];
const cacheLibs = c => Promise.all(CDN.map(u => c.match(u).then(h => h || c.add(new Request(u, { mode: 'cors' })).catch(() => {}))));

/* Instala em segundo plano e FICA ESPERANDO: o app avisa o usuário e só então a nova versão assume (sem recarregar de surpresa). */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(LOCAL.map(u => c.add(new Request(u, { cache: 'reload' }))));   /* falha aqui = mantém a versão antiga */
    await cacheLibs(c);
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  const t = e.data && e.data.type;
  if (t === 'SKIP_WAITING') self.skipWaiting();
  if (t === 'PRECACHE') e.waitUntil(caches.open(CACHE).then(cacheLibs));   /* reforça pdf.js / jsPDF se faltarem */
});

/* Cache primeiro; atualiza em segundo plano quando há rede. Navegação sem rede cai no index.html. */
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (new URL(r.url).origin !== location.origin && !CDN.includes(r.url)) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => {
    const net = fetch(r).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
      return res;
    }).catch(() => hit || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    return hit || net;
  }));
});
