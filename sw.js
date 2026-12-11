// サービスワーカー：オンライン時は最新のファイルを取得し、オフライン時は保存しておいたファイルで動かす
const CACHE = 'jump-meal-v1';
const FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/data.js', './js/store.js', './js/nutrition.js',
  './js/recipes.js', './js/recipes2.js', './js/recipes3.js', './js/recipes4.js',
  './js/outside.js', './js/outside2.js', './js/ui.js', './js/planner.js', './js/app.js',
  './js/views/today.js', './js/views/record.js', './js/views/settings.js', './js/views/placeholder.js',
  './js/views/recipes.js', './js/views/consult.js', './js/views/shop.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ネットワーク優先（更新がすぐ反映される）→ 失敗したらキャッシュ
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
