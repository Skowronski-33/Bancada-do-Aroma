// Service worker basico (RNF01/RNF03): cacheia assets estaticos (JS/CSS/icones)
// para a PWA funcionar como app instalado; chamadas /api/ NUNCA sao cacheadas,
// pois dados de estoque/vendas tem que vir sempre atualizados do servidor.
// Nao implementa modo offline completo - apenas resiliencia a instabilidade de rede.

const CACHE_NAME = 'bancada-do-aroma-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return; // deixa passar direto para a rede, sem interceptar
  }

  event.respondWith(
    fetch(event.request)
      .then((resposta) => {
        const copia = resposta.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
        return resposta;
      })
      .catch(() => caches.match(event.request))
  );
});
