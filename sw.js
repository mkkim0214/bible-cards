/* 말씀 암송 카드 — 오프라인용 서비스 워커
   앱 파일을 고치면 VERSION 숫자를 올려 주세요. */
const VERSION = 'v1';
const SHELL = 'shell-' + VERSION;
const DATA = 'data-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

const BIBLE_URL = 'https://krgpt.github.io/bible/data/kor.js';

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(FILES)),
    // 성경 본문도 미리 받아 둠 (실패해도 설치는 계속)
    caches.open(DATA).then(async c => { if (!(await c.match(BIBLE_URL))) await c.add(new Request(BIBLE_URL, {mode:'cors'})); }).catch(() => {})
  ]).then(() => self.skipWaiting()));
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

  // 성경 본문·글꼴: 저장해 둔 것을 먼저 쓰고, 뒤에서 새로 받아 둠
  if (url.hostname === 'krgpt.github.io' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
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
    e.respondWith(fetch(req).then(r => {
      caches.open(SHELL).then(c => c.put('./index.html', r.clone()));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
