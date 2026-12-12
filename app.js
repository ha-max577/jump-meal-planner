// ルーティング
(function () {
  App.VERSION = '2026-12-13b'; // 更新したら変える（設定画面に表示）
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

  window.addEventListener('hashchange', App.render);
  App.render();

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
