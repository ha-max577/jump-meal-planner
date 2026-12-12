// レシピ一覧・検索（ステップ3で「相談」に組み込む予定）
App.views = App.views || {};

App.recipeUtil = {
  // 区分の並び順
  COURSES: ['主食', '主菜', '一品', '副菜', '汁物', '補食'],

  // 自動タグ（時短・高たんぱく）を足したタグ一覧
  tags(r) {
    const t = (r.tags || []).slice();
    if (r.t !== undefined && r.t > 0 && r.t <= 15 && !t.includes('時短')) t.push('時短');
    if (r.n[1] >= 25 && !t.includes('高たんぱく')) t.push('高たんぱく');
    return t;
  },

  // 使っている野菜を 食べられる / 苦手 に分ける
  vegInfo(r, s) {
    const ok = [], ng = [];
    for (const [name] of (r.ing || [])) {
      const hitNg = s.vegNg.find(v => name.includes(v));
      const hitOk = s.vegOk.find(v => name.includes(v));
      if (hitNg && !ng.includes(hitNg)) ng.push(hitNg);
      else if (hitOk && !ok.includes(hitOk)) ok.push(hitOk);
    }
    return { ok, ng };
  },

  styleLabel: { hidden: '刻んで混ぜ込み', strong: '濃い味で食べやすく', plain: 'そのままの形' },

  // 文章のキーワードで検索（スペース・読点区切り、すべて含むものを残す）
  match(r, query) {
    const terms = query.split(/[\s、,，。]+/).filter(Boolean);
    if (!terms.length) return true;
    const hay = [r.name, r.g, r.c, r.shop, r.pr, ...(App.recipeUtil.tags(r)), ...((r.ing || []).map(i => i[0]))]
      .filter(Boolean).join(' ');
    return terms.every(t => hay.includes(t) || (App.recipeUtil.SYN[t] || []).some(x => hay.includes(x)));
  },

  // 簡単な言い換え（ステップ3で拡充）
  SYN: {
    '中華': ['中'], '和食': ['和'], '洋食': ['洋'],
    '肉': ['豚', '鶏', '牛'], '豚肉': ['豚'], '鶏肉': ['鶏'], '牛肉': ['牛'],
    '魚': ['魚', '鮭', 'サバ', 'ぶり', 'タラ', 'ツナ', 'エビ', 'アジ', 'イワシ', 'カジキ', 'マグロ', 'サーモン', 'しらす', 'シーフード', 'あさり', '明太子'],
    '鍋': ['鍋'], 'カレー': ['カレー'], '麺類': ['うどん', 'そば', 'そうめん', 'スパゲッティ', 'ラーメン', '焼きそば', '中華麺'],
    'うどん': ['うどん'], 'そば': ['そば'], 'ラーメン': ['ラーメン', '中華麺'],
    '丼': ['丼'], '麺': ['うどん', 'そば', 'パスタ', 'スパゲッティ', 'ラーメン', '焼きそば', '中華'],
    'パスタ': ['スパゲッティ', 'パスタ'],
    'あっさり': ['さっぱり'], 'ガッツリ': ['がっつり'], 'がっつり系': ['がっつり'], 'さっぱり系': ['さっぱり'],
    '辛い': ['ピリ辛'], '簡単': ['時短', 'レンジだけ'], 'レンジ': ['レンジだけ'],
    '温かい': ['温かい', '寒い日'], '冷たい': ['冷たい', '暑い日'],
  },
};

App.recipeUtil.equiv = function (kcal) {
  const refs = [
    [150, 'バナナ＋ヨーグルトくらい'], [250, 'おにぎり1個＋牛乳くらい'], [380, 'おにぎり2個くらい'],
    [500, 'おにぎり2個＋サラダチキンくらい'], [700, '牛丼並盛くらい'], [850, '生姜焼き定食くらい'],
    [950, '牛丼大盛くらい'], [1150, '牛丼特盛くらい'], [1350, '牛丼大盛＋おにぎり2個くらい'], [1600, '定食＋ご飯おかわり＋デザートくらい'],
  ];
  let best = refs[0];
  for (const r of refs) if (Math.abs(r[0] - kcal) < Math.abs(best[0] - kcal)) best = r;
  return '≒ ' + best[1];
};

App.views.recipes = (function () {
  const { el, chips, seg, card } = App.ui;
  const U = App.recipeUtil;
  const ui = { mode: 'home', q: '', course: 'all', genre: 'all', open: null };

  function render(root) {
    const s = App.store.state.settings;
    const list = ui.mode === 'home' ? App.RECIPES : App.OUTSIDE;

    root.appendChild(el('div', { style: 'margin-bottom:8px' }, el('a', { href: '#consult', class: 'small' }, '← 献立に戻る')));

    const qInput = el('input', {
      type: 'text', value: ui.q, placeholder: '例：中華 がっつり / 鶏 レンジ / さっぱり',
      onkeydown: e => { if (e.key === 'Enter') { ui.q = e.target.value; App.render(); } },
      onchange: e => { ui.q = e.target.value; App.render(); },
    });

    const filters = card(null,
      seg([{ v: 'home', label: '自炊（' + App.RECIPES.length + '）' }, { v: 'out', label: '外食・コンビニ（' + App.OUTSIDE.length + '）' }],
        ui.mode, v => { ui.mode = v; ui.open = null; App.render(); }),
      el('div', { class: 'row', style: 'margin-top:10px; flex-wrap:nowrap' }, qInput,
        el('button', { onclick: () => { ui.q = qInput.value; App.render(); } }, '検索')),
      el('h3', null, '区分'),
      chips([{ id: 'all', label: 'すべて' }].concat(U.COURSES.map(c => ({ id: c, label: c }))), [ui.course], ids => { ui.course = ids[0]; App.render(); }),
      ui.mode === 'home' ? [
        el('h3', null, 'ジャンル'),
        chips([{ id: 'all', label: 'すべて' }, { id: '和', label: '和' }, { id: '洋', label: '洋' }, { id: '中', label: '中' }, { id: '他', label: 'その他' }], [ui.genre], ids => { ui.genre = ids[0]; App.render(); }),
        el('div', { style: 'margin-top:8px' },
          chips([{ id: 'mine', label: '⭐ マイレシピだけ（' + App.RECIPES.filter(r => r.mine).length + '）' }], ui.mineOnly ? ['mine'] : [], () => { ui.mineOnly = !ui.mineOnly; App.render(); })),
      ] : null
    );
    root.appendChild(el('a', { href: '#add', class: 'addbtn' }, '＋ レシピを追加（SNS・手入力・AI）'));
    root.appendChild(filters);

    const items = list.filter(r =>
      (ui.course === 'all' || r.c === ui.course) &&
      (ui.mode !== 'home' || ui.genre === 'all' || r.g === ui.genre) &&
      (ui.mode !== 'home' || !ui.mineOnly || r.mine) &&
      U.match(r, ui.q)
    );
    // マイレシピは新しいものを先頭に
    if (ui.mode === 'home') items.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (b.mine ? String(b.createdAt).localeCompare(String(a.createdAt)) : 0));

    root.appendChild(el('div', { class: 'small muted', style: 'margin:0 4px 6px' }, items.length + '件'));
    if (!items.length) root.appendChild(el('div', { class: 'empty' }, '該当なし'));

    for (const r of items) root.appendChild(itemCard(r, s));
  }

  function itemCard(r, s) {
    const isHome = ui.mode === 'home';
    const veg = isHome ? U.vegInfo(r, s) : { ok: [], ng: [] };
    const open = ui.open === r.id;
    const meta = isHome
      ? [r.g, r.c, r.t ? r.t + '分' : null, '約' + r.cost + '円'].filter(Boolean).join('・')
      : [r.shop, r.c, r.price ? '約' + r.price + '円' : null].filter(Boolean).join('・');

    return el('section', { class: 'card recipe' + (open ? ' open' : ''), onclick: () => { ui.open = open ? null : r.id; App.render(); } },
      el('div', { class: 'row between', style: 'flex-wrap:nowrap; align-items:flex-start' },
        el('div', { class: 'grow' },
          el('div', { class: 'rname' }, r.mine ? el('span', { class: 'mine' }, '⭐' + (r.source || 'マイ')) : null, r.name),
          el('div', { class: 'small muted' }, meta)
        ),
        el('div', { class: 'rkcal' }, r.n[0], el('span', { class: 'small muted' }, 'kcal'),
          el('div', { class: 'small muted' }, 'P' + r.n[1] + ' F' + r.n[2] + ' C' + r.n[3]))
      ),
      el('div', { class: 'chips', style: 'margin-top:6px' },
        U.tags(r).map(t => el('span', { class: 'tag' }, t)),
        veg.ng.length ? el('span', { class: 'tag ng' }, '苦手：' + veg.ng.join('・') + (r.style ? '（' + U.styleLabel[r.style] + '）' : '')) : null,
        (h => h.length ? el('span', { class: 'tag ng' }, '苦手：' + h.join('・') + '（献立には出ません）') : null)(App.dislikeHits(r, s.dislikes))
      ),
      open && isHome ? detail(r, s) : null
    );
  }

  function detail(r, s) {
    return el('div', { class: 'rdetail', onclick: e => e.stopPropagation() },
      el('h3', null, '材料（1人前）'),
      el('ul', { class: 'ing' }, r.ing.map(([name, qty, unit]) => {
        const ng = s.vegNg.some(v => name.includes(v));
        const ok = !ng && s.vegOk.some(v => name.includes(v));
        return el('li', { class: ng ? 'ng' : ok ? 'ok' : '' },
          el('span', null, name), el('span', { class: 'muted' }, fmtQty(qty, unit)));
      })),
      r.steps.length ? [
        el('h3', null, '作り方'),
        el('ol', { class: 'steps' }, r.steps.map(x => el('li', null, x))),
      ] : null,
      el('div', { class: 'small muted', style: 'margin-top:6px' },
        '道具：' + (r.tools.length ? App.toolLabels(r.tools) : 'なし')),
      r.url ? el('div', { class: 'small', style: 'margin-top:6px' }, el('a', { href: r.url, target: '_blank', rel: 'noopener' }, '📱 元の投稿を開く')) : null,
      el('div', { class: 'row', style: 'margin-top:8px' },
        el('button', { onclick: e => {
          e.stopPropagation();
          App.shop.addPlanned(r.id);
          e.target.textContent = '✅ 買い物リストに追加しました';
        } }, '🛒 買い物リストに追加'),
        r.mine && App.views.recipes.isListView ? el('button', { class: 'danger', onclick: e => {
          e.stopPropagation();
          if (confirm('「' + r.name + '」をマイレシピから削除しますか？')) { App.my.remove(r.id); App.render(); }
        } }, '削除') : null)
    );
  }

  function fmtQty(q, u) {
    if (['大さじ', '小さじ'].includes(u)) return u + q;
    if (u === '少々') return '少々';
    return q + u;
  }

  App.recipeUtil.detail = detail;
  // 削除ボタンはレシピ一覧の画面でだけ出す
  return { render: root => { App.views.recipes.isListView = true; try { render(root); } finally { App.views.recipes.isListView = false; } }, title: 'レシピ一覧' };
})();
