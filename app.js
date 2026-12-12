// ルーティング
(function () {
  App.VERSION = '2026-12-13d'; // 更新したら変える（設定画面に表示）
  const TABS = ['today', 'consult', 'record', 'shop', 'settings', 'recipes', 'add'];
  const TAB_OF = { recipes: 'consult', add: 'consult' }; // タブバーで光らせるタブ
  App.my.init(); // マイレシピをレシピ一覧に合流

  function current() {
    const h = location.hash.replace('#', '');
    return TABS.includes(h) ? h : 'today';
  }
  App.curDate = App.util.today();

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
    document.querySelectorAll('#tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === (TAB_OF[tab] || tab)));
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

  // ===== 左右スワイプでタブを移動 =====
  const ORDER = ['today', 'consult', 'record', 'shop', 'settings'];
  let sx = 0, sy = 0, st = 0, tracking = false;
  const ignore = el => el.closest('input, textarea, select, .tbl-wrap, .chart, .no-swipe');
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || ignore(e.target)) { tracking = false; return; }
    tracking = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    // 横に60px以上・縦の動きより十分大きい・素早い操作だけをスワイプとみなす
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - st > 600) return;
    const cur = TAB_OF[current()] || current();
    const i = ORDER.indexOf(cur);
    // 指を右に動かす → 右隣のタブへ（下のタブの選択も指と同じ向きに動く）
    const next = dx > 0 ? i + 1 : i - 1;
    if (next < 0 || next >= ORDER.length) return;
    App._slide = dx > 0 ? 'slide-r' : 'slide-l'; // 画面も指と同じ向きに流れる
    location.hash = '#' + ORDER[next];
  }, { passive: true });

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
