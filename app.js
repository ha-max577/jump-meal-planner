// ルーティング
(function () {
  App.VERSION = '2026-12-13j'; // 更新したら変える（設定画面に表示）
  const TABS = ['today', 'consult', 'record', 'shop', 'settings', 'recipes', 'add'];
  const TAB_OF = { recipes: 'consult', add: 'consult' }; // タブバーで光らせるタブ
  const ORDER = ['today', 'consult', 'record', 'shop', 'settings'];
  const TITLES = { today: 'ホーム', consult: '献立', record: '体組成', shop: '買い物', settings: '設定' };
  App.my.init(); // マイレシピをレシピ一覧に合流

  function current() {
    const h = location.hash.replace('#', '');
    return TABS.includes(h) ? h : 'today';
  }
  const curIndex = () => ORDER.indexOf(TAB_OF[current()] || current());
  App.curDate = App.util.today();

  // ===== タブの囲み（水色の四角） =====
  const bar = document.getElementById('tabbar');
  const links = Array.from(bar.querySelectorAll('a'));
  const ind = document.createElement('span');
  ind.className = 'tab-ind';
  bar.insertBefore(ind, bar.firstChild);

  // pos は 0〜4 の小数（タブとタブの間も滑らかに）
  function placeIndicator(pos, animate) {
    const p = Math.max(-0.2, Math.min(ORDER.length - 0.8, pos));
    const i = Math.max(0, Math.min(ORDER.length - 2, Math.floor(p)));
    const f = p - i;
    const a = links[i], b = links[i + 1];
    const left = a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f;
    ind.style.transition = animate ? 'transform .22s ease-out' : 'none';
    ind.style.width = a.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + left + 'px)';
    // 囲みに一番近いタブの文字を青く
    const near = Math.round(Math.max(0, Math.min(ORDER.length - 1, pos)));
    links.forEach((l, k) => l.classList.toggle('active', k === near));
    return near;
  }
  window.addEventListener('resize', () => placeIndicator(curIndex(), false));

  App.render = function () {
    const tab = current();
    const view = App.views[tab];
    const root = document.getElementById('view');
    const scroll = window.scrollY;
    App.my.init(); // バックアップ復元などで増えたマイレシピも合流
    root.innerHTML = '';
    try {
      view.render(root);
    } catch (e) {
      console.error(e);
      root.appendChild(App.ui.el('div', { class: 'notice' }, 'エラー：' + e.message));
    }
    document.getElementById('page-title').textContent = view.title;
    placeIndicator(curIndex(), App._lastTab !== undefined);
    if (App._lastTab === tab) window.scrollTo(0, scroll);
    else window.scrollTo(0, 0);
    App._lastTab = tab;
  };

  window.addEventListener('hashchange', () => {
    const v = document.getElementById('view');
    if (App._slide) { v.classList.remove('slide-l', 'slide-r'); void v.offsetWidth; v.classList.add(App._slide); App._slide = null; }
    App.render();
  });
  App.render();

  // ===== 指の動きに合わせて四角を動かす =====
  // 画面の上：指を右へタブ1つ分動かすと1つ右へ（端から端まで動かすと端のタブまで）
  // タブバーの上：四角が指の真下についてくる
  // 指を離すと一番近いタブに止まって切り替わる
  const view = document.getElementById('view');
  const title = document.getElementById('page-title');
  let mode = null, sx = 0, sy = 0, lock = null, startIdx = 0, pos = 0, lastX = 0, lastT = 0, vx = 0;
  const ignore = el => el.closest('input, textarea, select, .tbl-wrap, .chart, .no-swipe');
  const step = () => bar.clientWidth / ORDER.length; // タブ1つ分の幅

  function preview(p) {
    const near = placeIndicator(p, false);
    title.textContent = TITLES[ORDER[near]];
    if (mode === 'view') {
      const shift = (p - startIdx) * step() * 0.35;
      view.style.transition = 'none';
      view.style.transform = 'translateX(' + shift + 'px)';
      view.style.opacity = String(Math.max(0.5, 1 - Math.abs(p - startIdx) * 0.25));
    }
  }
  function resetView(animate) {
    view.style.transition = animate ? 'transform .2s ease-out, opacity .2s ease-out' : 'none';
    view.style.transform = '';
    view.style.opacity = '';
  }
  function finish(target) {
    const dir = target > startIdx ? 'slide-r' : 'slide-l';
    if (target !== startIdx) {
      resetView(false);
      App._slide = dir; // 指と同じ向きに流れ込む
      location.hash = '#' + ORDER[target];
    } else {
      resetView(true);
      placeIndicator(startIdx, true);
      title.textContent = App.views[current()].title;
    }
  }

  document.addEventListener('touchstart', e => {
    mode = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (bar.contains(e.target)) mode = 'bar';
    else if (!ignore(e.target)) mode = 'view';
    else return;
    sx = lastX = t.clientX; sy = t.clientY; lastT = Date.now(); vx = 0; lock = null;
    startIdx = curIndex(); pos = startIdx;
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!mode) return;
    const t = e.touches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (!lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lock = (mode === 'bar' || Math.abs(dx) > Math.abs(dy) * 1.2) ? 'h' : 'v';
    }
    if (lock !== 'h') return;
    e.preventDefault(); // 横に動かしている間は縦スクロールを止める
    const now = Date.now();
    vx = (t.clientX - lastX) / Math.max(1, now - lastT);
    lastX = t.clientX; lastT = now;
    if (mode === 'bar') {
      const r = bar.getBoundingClientRect();
      pos = (t.clientX - r.left) / step() - 0.5;
    } else {
      pos = startIdx + dx / step();
    }
    // 端より外は少しだけ（引っ張る感じ）
    if (pos < 0) pos = pos * 0.25;
    if (pos > ORDER.length - 1) pos = ORDER.length - 1 + (pos - (ORDER.length - 1)) * 0.25;
    preview(pos);
  }, { passive: false });

  const end = e => {
    if (!mode) return;
    const wasMode = mode;
    mode = null;
    if (lock !== 'h') return;
    if (wasMode === 'bar' && e.cancelable) e.preventDefault(); // ドラッグ後にリンクのタップが起きないように
    let target = Math.round(Math.max(0, Math.min(ORDER.length - 1, pos)));
    // 画面の上で素早くはじいたときは、動かした量が少なくても1つ移動
    if (wasMode === 'view' && target === startIdx && Math.abs(lastX - sx) > 40 && Math.abs(vx) > 0.5) {
      target = Math.max(0, Math.min(ORDER.length - 1, startIdx + Math.sign(vx)));
    }
    finish(target);
  };
  document.addEventListener('touchend', end, { passive: false });
  document.addEventListener('touchcancel', end, { passive: false });

  // スマホでホーム画面に追加・オフライン利用するための登録（https のときだけ）
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    // 新しい版に切り替わったら1回だけ読み込み直す
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      reg.update();
      // アプリに戻ってきたときも更新を確認
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
    }).catch(e => console.warn('SW登録失敗', e));
  }
})();
