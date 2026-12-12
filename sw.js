// サービスワーカー：オンライン時は最新のファイルを取得し、オフライン時は保存しておいたファイルで動かす
const CACHE = 'jump-meal-v15';
const FILES = [
  './', './index.html', './manifest.json', './style.css',
  './data.js', './store.js', './nutrition.js',
  './recipes.js', './recipes2.js', './recipes3.js', './recipes4.js', './recipes5.js',
  './outside.js', './outside2.js', './ui.js', './planner.js', './ai.js', './myrecipes.js', './app.js',
  './view-today.js', './view-record.js', './view-settings.js', './view-placeholder.js',
  './view-recipes.js', './view-consult.js', './view-shop.js',
  './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ネットワーク優先（スマホ内の古いファイルを使わず毎回サーバーに確認）→ 失敗したらキャッシュ
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
