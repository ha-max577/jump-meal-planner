// ルーティング
(function () {
  App.VERSION = '2026-12-13e'; // 更新したら変える（設定画面に表示）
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

  // ===== 左右スワイプでタブを移動（画面が指にリアルタイムでついてくる） =====
  // 指を右に動かす → 右隣のタブへ。画面は指と同じ向きに動く
  const ORDER = ['today', 'consult', 'record', 'shop', 'settings'];
  const view = document.getElementById('view');
  let sx = 0, sy = 0, lastX = 0, lastT = 0, vx = 0, lock = null, active = false, animating = false;
  const ignore = el => el.closest('input, textarea, select, .tbl-wrap, .chart, .no-swipe');
  const targetIndex = dx => {
    const i = ORDER.indexOf(TAB_OF[current()] || current());
    const n = dx > 0 ? i + 1 : i - 1;
    return n >= 0 && n < ORDER.length ? n : -1;
  };
  const setPos = (x, withAnim) => {
    view.style.transition = withAnim ? 'transform .22s ease-out, opacity .22s ease-out' : 'none';
    view.style.transform = x ? 'translateX(' + x + 'px)' : '';
    view.style.opacity = x ? String(Math.max(0.4, 1 - Math.abs(x) / window.innerWidth * 0.6)) : '';
  };
  const afterTransition = fn => {
    let done = false;
    const go = () => { if (done) return; done = true; view.removeEventListener('transitionend', go); fn(); };
    view.addEventListener('transitionend', go);
    setTimeout(go, 300); // transitionend が来ない場合の保険
  };

  document.addEventListener('touchstart', e => {
    if (animating || e.touches.length !== 1 || ignore(e.target)) { active = false; return; }
    active = true; lock = null;
    sx = lastX = e.touches[0].clientX; sy = e.touches[0].clientY; lastT = Date.now(); vx = 0;
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!active) return;
    const t = e.touches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (!lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v';
    }
    if (lock !== 'h') return;
    e.preventDefault(); // 横に動かしている間は縦スクロールを止める
    const now = Date.now();
    vx = (t.clientX - lastX) / Math.max(1, now - lastT);
    lastX = t.clientX; lastT = now;
    // 先にタブが無い方向は重く（引っ張る感じ）
    setPos(targetIndex(dx) < 0 ? dx * 0.25 : dx, false);
  }, { passive: false });

  const end = e => {
    if (!active) return;
    active = false;
    if (lock !== 'h') { setPos(0, false); return; }
    const dx = (e.changedTouches[0] || {}).clientX - sx || 0;
    const n = targetIndex(dx);
    const w = window.innerWidth;
    // 画面幅の1/4以上動かした、または50px以上を素早くはじいた
    const go = n >= 0 && (Math.abs(dx) > w * 0.25 || (Math.abs(dx) > 50 && Math.abs(vx) > 0.5 && Math.sign(vx) === Math.sign(dx)));
    if (!go) { setPos(0, true); return; }
    const dir = Math.sign(dx);
    animating = true;
    setPos(dir * w, true); // 指の向きに流れ出る
    afterTransition(() => {
      App._slide = null;
      location.hash = '#' + ORDER[n]; // 画面を切り替え（hashchange で描画）
      setPos(-dir * w * 0.6, false);  // 反対側から
      void view.offsetWidth;
      setPos(0, true);                // 同じ向きに流れ込む
      afterTransition(() => { view.style.transition = ''; animating = false; });
    });
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });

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
