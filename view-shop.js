// 買い物リスト
App.views = App.views || {};
App.views.shop = (function () {
  const { el, chips, card } = App.ui;

  const SKIP = ['水', '熱湯', '冷水'];
  const PANTRY = ['醤油', 'みりん', '酒', '砂糖', '塩', 'こしょう', '味噌', '酢', 'サラダ油', 'ごま油', 'オリーブオイル', '片栗粉', '小麦粉', 'パン粉',
    'ケチャップ', 'マヨネーズ', 'ソース', 'オイスターソース', '鶏がらスープの素', 'コンソメ', '白だし', 'めんつゆ', 'だし汁', '豆板醤', '甜麺醤', 'コチュジャン',
    'ナンプラー', 'カレー粉', 'おろし生姜', 'おろしにんにく', 'はちみつ', 'ラー油', 'ポン酢', '焼肉のたれ', '白ごま', 'すりごま', '練りごま', 'バター', '塩麹',
    'ごまドレッシング', 'レモン汁', '粉ゼラチン', 'きな粉', 'かつお節', '天かす', '冷やし中華のたれ', 'ソース（付属）'];
  const CATS = [
    { id: 'meat', label: '🥩 肉・魚', kw: ['肉', '豚', '鶏', '牛', 'ひき肉', 'ハム', 'ベーコン', 'ウインナー', '焼豚', '鮭', 'サバ', 'ぶり', 'タラ', 'アジ', 'イワシ', 'カジキ', 'エビ', 'ツナ', 'しらす', 'マグロ', 'サーモン', 'シーフード', 'あさり', 'しじみ', '明太子', 'カニカマ', '手羽'] },
    { id: 'veg', label: '🥬 野菜・きのこ・果物', kw: ['バナナ', 'オレンジ', 'レモン', 'わかめ', 'ひじき', 'もずく', '海苔', '切り干し', 'なめこ', '梅干し', 'キムチ', '生姜', 'にんにく', 'しらたき', 'さつまいも', '干し芋'] },
    { id: 'dairy', label: '🥚 卵・乳製品・大豆', kw: ['卵', 'うずら', '牛乳', 'ヨーグルト', 'チーズ', '豆腐', '厚揚げ', '油揚げ', '納豆', '豆乳'] },
    { id: 'staple', label: '🍚 主食・麺・パン', kw: ['米', '玄米', 'ご飯', 'パン', 'うどん', 'そば', 'そうめん', '麺', 'スパゲッティ', 'もち', 'オートミール', 'グラノーラ', '餃子の皮', '雑穀', 'カステラ'] },
    { id: 'can', label: '🥫 缶詰・加工品・その他', kw: [] },
  ];
  const COUNT_UNITS = ['個', '本', '枚', '束', '切れ', '缶', 'パック', '玉', '袋', 'かけ', '丁', '皿分', '合'];

  function shopState() {
    const st = App.store.state;
    st.shop = Object.assign({ checked: {}, extra: [], planned: [], range: 3, showPantry: false }, st.shop || {});
    return st.shop;
  }

  // レシピ一覧から呼ばれる
  function addPlanned(id) {
    const sh = shopState();
    const cur = sh.planned.find(p => p.id === id);
    if (cur) cur.qty += 1; else sh.planned.push({ id, qty: 1 });
    App.store.save();
  }

  function isPantry(name) { return PANTRY.some(p => name === p || name.startsWith(p)); }
  function category(name) {
    const s = App.store.state.settings;
    if (s.vegOk.concat(s.vegNg).some(v => name.includes(v))) return 'veg';
    for (const c of CATS) if (c.kw.some(k => name.includes(k))) return c.id;
    return 'can';
  }

  function collect(sh) {
    const start = App.util.today();
    const end = App.util.addDays(start, sh.range - 1);
    const sources = []; // {recipe, qty, label}
    for (const dk of Object.keys(App.store.state.days).sort()) {
      if (dk < start || dk > end) continue;
      const meals = App.store.state.days[dk].meals || {};
      for (const k of Object.keys(meals)) {
        for (const it of meals[k].items) {
          if (it.src !== 'r') continue;
          const r = App.planner.findById('r', it.id);
          if (r) sources.push({ r, qty: it.qty || 1, label: App.util.fmtDate(dk).replace(/（.）/, '') });
        }
      }
    }
    for (const p of sh.planned) {
      const r = App.planner.findById('r', p.id);
      if (r) sources.push({ r, qty: p.qty, label: '追加分' });
    }
    // 食材を合算
    const map = new Map();
    for (const { r, qty } of sources) {
      for (let [name, amount, unit] of r.ing) {
        if (SKIP.includes(name)) continue;
        if (name === 'ご飯' && unit === 'g') { name = '米'; amount = amount / 330; unit = '合'; }
        const key = name + '|' + unit;
        const cur = map.get(key) || { name, unit, amount: 0, from: new Set() };
        cur.amount += amount * qty;
        cur.from.add(r.name.replace(/（.*?）/g, ''));
        map.set(key, cur);
      }
    }
    return { sources, items: Array.from(map.values()), start, end };
  }

  function fmtAmount(a, unit) {
    if (unit === '少々') return '少々';
    if (['大さじ', '小さじ'].includes(unit)) return unit + (Math.round(a * 10) / 10);
    if (unit === '合') return (Math.ceil(a * 10) / 10) + '合';
    if (COUNT_UNITS.includes(unit)) return (a < 1 ? Math.ceil(a * 10) / 10 : Math.ceil(a * 2) / 2) + unit;
    if (['g', 'ml'].includes(unit)) return (Math.ceil(a / 10) * 10) + unit;
    return (Math.round(a * 10) / 10) + unit;
  }

  function render(root) {
    const sh = shopState();
    const save = () => { App.store.save(); App.render(); };
    const { sources, items, start, end } = collect(sh);

    root.appendChild(card('期間',
      chips([{ id: 1, label: '今日' }, { id: 3, label: '3日分' }, { id: 7, label: '1週間' }], [sh.range], ids => { sh.range = ids[0]; save(); }),
      el('div', { class: 'small muted', style: 'margin-top:6px' },
        App.util.fmtDate(start) + (sh.range > 1 ? ' 〜 ' + App.util.fmtDate(end) : '') + 'に採用した自炊の献立' + (sh.planned.length ? '＋追加した料理' : ''))
    ));

    // 元になった料理
    const cost = sources.reduce((a, s) => a + (s.r.cost || 0) * s.qty, 0);
    root.appendChild(card('対象の料理（' + sources.length + '品）',
      sources.length ? el('ul', { class: 'eaten' }, sources.map(s => el('li', null,
        el('span', null, s.r.name + (s.qty !== 1 ? ' ×' + s.qty : '')),
        el('span', { class: 'small muted' }, s.label)))) :
        el('div', { class: 'empty' }, '対象の料理がありません。献立タブで先の日付の献立を相談して「これにする」を押すか、レシピ一覧から追加してください。'),
      sources.length ? el('div', { class: 'small muted' }, '材料費の目安 約' + cost.toLocaleString() + '円') : null,
      sh.planned.length ? el('div', { class: 'row', style: 'margin-top:8px' },
        el('button', { class: 'danger', onclick: () => { if (confirm('レシピ一覧から追加した料理をリストから外しますか？')) { sh.planned = []; save(); } } }, '追加分をクリア')) : null,
      el('div', { style: 'margin-top:6px' }, el('a', { href: '#recipes', class: 'small' }, '📖 レシピ一覧から追加する'))
    ));

    const buy = items.filter(i => !isPantry(i.name));
    const pantry = items.filter(i => isPantry(i.name));
    const keyOf = i => start + '|' + sh.range + '|' + i.name + '|' + i.unit;

    for (const c of CATS) {
      const list = buy.filter(i => category(i.name) === c.id).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
      if (!list.length) continue;
      root.appendChild(card(c.label, el('ul', { class: 'shoplist' }, list.map(i => itemRow(i, keyOf(i), sh, save)))));
    }

    // 手で追加したもの
    const addIn = el('input', { type: 'text', placeholder: '例：プロテイン、洗剤' });
    root.appendChild(card('✏️ 自分で追加',
      sh.extra.length ? el('ul', { class: 'shoplist' }, sh.extra.map((x, idx) => el('li', { class: x.done ? 'done' : '' },
        el('label', { class: 'row grow', style: 'flex-wrap:nowrap' },
          el('input', { type: 'checkbox', checked: x.done, onchange: () => { x.done = !x.done; save(); } }),
          el('span', { class: 'grow' }, x.name)),
        el('button', { class: 'link danger', onclick: () => { sh.extra.splice(idx, 1); save(); } }, '×')))) : null,
      el('div', { class: 'row', style: 'flex-wrap:nowrap; margin-top:6px' }, addIn,
        el('button', { onclick: () => { const v = addIn.value.trim(); if (v) { sh.extra.push({ name: v, done: false }); save(); } } }, '追加'))
    ));

    if (pantry.length) {
      root.appendChild(el('section', { class: 'card' },
        el('details', { open: sh.showPantry, ontoggle: e => { sh.showPantry = e.target.open; App.store.save(); } },
          el('summary', null, el('b', null, '🧂 家にあるか確認（調味料など ' + pantry.length + '品）')),
          el('ul', { class: 'shoplist', style: 'margin-top:8px' }, pantry.sort((a, b) => a.name.localeCompare(b.name, 'ja')).map(i => itemRow(i, keyOf(i), sh, save))))));
    }

    if (items.length || sh.extra.length) {
      root.appendChild(el('div', { class: 'row', style: 'margin-bottom:16px' },
        el('button', { class: 'primary', onclick: () => copyText(buy, pantry, sh, keyOf) }, '📋 テキストでコピー'),
        el('button', { onclick: () => { if (confirm('チェックをすべて外しますか？')) { sh.checked = {}; sh.extra.forEach(x => { x.done = false; }); save(); } } }, 'チェックを外す')));
    }
  }

  function itemRow(i, key, sh, save) {
    const done = !!sh.checked[key];
    return el('li', { class: done ? 'done' : '' },
      el('label', { class: 'row grow', style: 'flex-wrap:nowrap; align-items:flex-start' },
        el('input', { type: 'checkbox', checked: done, onchange: () => { if (done) delete sh.checked[key]; else sh.checked[key] = true; save(); } }),
        el('span', { class: 'grow' }, i.name, el('div', { class: 'small muted' }, Array.from(i.from).slice(0, 3).join('・') + (i.from.size > 3 ? ' ほか' : ''))),
        el('span', { class: 'amt' }, fmtAmount(i.amount, i.unit))));
  }

  function copyText(buy, pantry, sh, keyOf) {
    const lines = ['【買い物リスト】'];
    for (const c of CATS) {
      const list = buy.filter(i => category(i.name) === c.id && !sh.checked[keyOf(i)]);
      if (!list.length) continue;
      lines.push('', c.label.replace(/^\S+\s/, '■ '));
      list.forEach(i => lines.push('・' + i.name + ' ' + fmtAmount(i.amount, i.unit)));
    }
    const ex = sh.extra.filter(x => !x.done);
    if (ex.length) { lines.push('', '■ その他'); ex.forEach(x => lines.push('・' + x.name)); }
    const text = lines.join('\n');
    const done = () => alert('コピーしました');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text));
    else fallback(text);
    function fallback(t) {
      const ta = el('textarea', { style: 'position:fixed; left:-9999px' }, t);
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { prompt('コピーしてください', t); }
      ta.remove();
    }
  }

  App.shop = { addPlanned };
  return { render, title: '買い物' };
})();
