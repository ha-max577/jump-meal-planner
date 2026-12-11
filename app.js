// ルーティング
(function () {
  const TABS = ['today', 'consult', 'record', 'shop', 'settings', 'recipes'];
  const TAB_OF = { recipes: 'consult' }; // タブバーで光らせるタブ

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
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW登録失敗', e));
  }
})();
