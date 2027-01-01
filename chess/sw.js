/*
 * 체스 — Service Worker
 * 범위: 이 스크립트가 있는 폴더(chess/) 안의 동일 출처 정적 파일만 다룬다.
 * 상위(co27-hub 루트, games/, billiards-3d/) 요청은 건드리지 않는다.
 * 전략: network-first + 오프라인 캐시 폴백. 버전 키: hanpan-chess-v1.1
 */
const CACHE = 'hanpan-chess-v2.0';
const SCOPE = new URL(self.registration.scope).pathname; // 예: /co27-hub/chess/
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/style.css',
  './assets/engine.js',
  './assets/ai.js',
  './assets/pieces.js',
  './assets/themes.js',
  './assets/audio.js',
  './assets/cutscene.js',
  './assets/app.js',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/favicon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('hanpan-chess-') === 0 && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE) !== 0) return; // 범위 밖은 관여하지 않는다

  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return Response.error();
    }))
  );
});
