/* 말씀 암송 카드 — 오프라인용 서비스 워커
   앱 파일을 고치면 VERSION 숫자를 올려 주세요. */
const VERSION = 'v10';
const SHELL = 'shell-' + VERSION;
const DATA = 'fonts-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== SHELL && k !== DATA).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 글꼴: 저장해 둔 것을 먼저 쓰고, 뒤에서 새로 받아 둠
  if (url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(DATA).then(async c => {
      const hit = await c.match(req.url);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  if (url.origin !== location.origin) return;

  // 앱 화면: 인터넷이 되면 새 버전, 안 되면 저장해 둔 것
  if (req.mode === 'navigate') {
    // 브라우저에 저장된 예전 화면 대신 항상 서버에 새 버전을 물어봄
    e.respondWith(fetch(req.url, {cache:'no-cache', credentials:'same-origin'}).then(r => {
      caches.open(SHELL).then(c => c.put('./index.html', r.clone()));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
