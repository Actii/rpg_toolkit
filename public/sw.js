const CACHE = 'rpg-toolkit-v4';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const root = new URL('./', self.registration.scope);
    const index = new URL('cards/index.json', root);
    const [page, artwork] = await Promise.all([
      fetch(root, { cache: 'reload' }),
      fetch(index, { cache: 'reload' }),
    ]);
    if (!page.ok || !artwork.ok) throw new Error('App shell or card artwork unavailable');

    const html = await page.clone().text();
    const shell = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map(match => new URL(match[1], root))
      .filter(url => url.href.startsWith(root.href))
      .map(url => url.href);
    const images = (await artwork.clone().json()).map(path => new URL(path, index).href);
    const dice = [4, 6, 8, 10, 12, 20, 100].map(sides => new URL(`dice/d${sides}.webp`, root).href);
    const installIcon = new URL('icon-512.png', root).href;
    await cache.addAll([...new Set([...shell, ...images, ...dice, installIcon])]);
    await Promise.all([cache.put(root, page), cache.put(index, artwork)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('rpg-toolkit-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request);
        return response.ok ? response : await cache.match(self.registration.scope) || response;
      } catch {
        return await cache.match(self.registration.scope) || Response.error();
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
