/* Keeps a copy of the application, so that it opens and reloads without a connection. */
'use strict';

const CACHE = 'casomira';
const FILES = [
    './',
    'index.html',
    'css/style.css',
    'js/core.js',
    'js/store.js',
    'js/sound.js',
    'js/report.js',
    'js/app.js',
];
const TIMEOUT_MS = 2000;

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

/* A fresh version when the network answers quickly, otherwise the stored one. */
async function respond(request) {
    const cache = await caches.open(CACHE);
    try {
        /* Always ask the server, otherwise a new script could meet an old page from the browser's HTTP cache. */
        const response = await fetch(request.url, { cache: 'no-cache', signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (response.ok) {
            await cache.put(request, response.clone());
            return response;
        }
        return (await cache.match(request, { ignoreSearch: true })) || response;
    } catch (error) {
        const stored = await cache.match(request, { ignoreSearch: true });
        if (stored) {
            return stored;
        }
        throw error;
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method === 'GET' && new URL(request.url).origin === self.location.origin) {
        event.respondWith(respond(request));
    }
});
