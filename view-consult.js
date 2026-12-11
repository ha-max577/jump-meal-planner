// 献立タブ：毎食の相談と記録
App.views = App.views || {};
App.views.consult = (function () {
  const { el, chips, seg, card } = App.ui;
  const P = App.planner;
  const ui = {
    active: null, panel: null,           // active: slotId / panel: 'consult' | 'log'
    text: '', addText: '', mode: 'any', terms: [], excl: [], unknown: '',
    light: false, hearty: false, quick: false,
    seed: 1, avoid: [], cands: null, ctx: null, shown: [], open: null,
    logItems: [], logQuery: '', logText: '', logMsg: '',
  };

  function resetConsult() {
    Object.assign(ui, { text: '', addText: '', mode: 'any', terms: [], excl: [], unknown: '', light: false, hearty: false, quick: false, seed: 1, avoid: [], cands: null, ctx: null, shown: [], open: null });
  }

  function render(root) {
    const dk = App.curDate;
    const status = P.dayStatus(dk);
    if (ui.active) {
      const slot = ui.active === 'extra'
        ? { id: 'extra', label: 'その他（間食など）', logged: status.extra, target: null }
        : status.slots.find(s => s.id === ui.active);
      if (slot) return ui.panel === 'log' ? renderLog(root, dk, slot) : renderConsult(root, dk, slot, status);
      ui.active = null;
    }
    renderDay(root, dk, status);
  }

  // ================= 1日の一覧 =================
  function renderDay(root, dk, S) {
    root.appendChild(el('div', { class: 'datebar' },
      el('button', { onclick: () => { App.curDate = App.util.addDays(dk, -1); App.render(); } }, '◀'),
      el('div', { class: 'center' },
        el('div', { class: 'd' }, App.util.fmtDate(dk)),
        dk !== App.util.today()
          ? el('button', { class: 'link small', onclick: () => { App.curDate = App.util.today(); App.render(); } }, '今日に戻る')
          : el('div', { class: 'small muted' }, '今日')
      ),
      el('button', { onclick: () => { App.curDate = App.util.addDays(dk, 1); App.render(); } }, '▶')
    ));

    if (S.T.missing.length) {
      root.appendChild(card(null, el('div', { class: 'notice' },
        '献立を考えるには、先に目標の計算に必要なデータを入れてください：', el('br'), S.T.missing.join('、'), el('br'),
        el('a', { href: '#record' }, '→ 体組成タブ'), '　', el('a', { href: '#settings' }, '→ 設定タブ'))));
      return;
    }

    const practice = S.T.day.types.map(id => App.PRACTICE_TYPES.find(t => t.id === id).label).join('・');
    root.appendChild(card('今日の進み具合',
      el('div', { class: 'small muted', style: 'margin-bottom:8px' },
        practice + (S.T.day.start ? '（' + S.T.day.start + '〜）' : '') + '・疲労感' + S.T.day.fatigue +
        (S.T.day.temp !== null && S.T.day.temp !== undefined ? '・' + S.T.day.temp + '℃' : '') + '　', el('a', { href: '#today' }, '変更')),
      bar('エネルギー', S.consumed[0], S.target[0], 'kcal', ''),
      bar('たんぱく質', S.consumed[1], S.target[1], 'g', 'p'),
      bar('脂質', S.consumed[2], S.target[2], 'g', 'f'),
      bar('炭水化物', S.consumed[3], S.target[3], 'g', 'c'),
      bar('野菜', S.veg, S.vegTarget, 'pt', 'v'),
      S.vegDeficit > 0.5 ? el('div', { class: 'small', style: 'color:var(--ng); margin-top:4px' }, 'ここまで野菜が少なめ。次の食事で野菜を多めに提案します。') : null
    ));

    for (const s of S.slots) root.appendChild(slotCard(dk, s));
    root.appendChild(slotCard(dk, { id: 'extra', label: 'その他（間食など）', logged: S.extra, target: null }));

    root.appendChild(el('div', { class: 'center', style: 'margin:8px 0 16px' },
      el('a', { href: '#recipes' }, '📖 レシピ一覧を見る')));
  }

  function bar(label, v, t, unit, cls) {
    const pct = t ? Math.min(100, v / t * 100) : 0;
    const over = t && v > t * 1.05;
    return el('div', { class: 'pbar' },
      el('div', { class: 'row between small' }, el('span', null, label),
        el('span', { class: over ? 'over' : 'muted' }, (Math.round(v * 10) / 10) + ' / ' + t + ' ' + unit)),
      el('div', { class: 'track' }, el('span', { class: 'fill ' + cls, style: 'width:' + pct + '%' }))
    );
  }

  function slotCard(dk, s) {
    const open = (panel) => () => {
      resetConsult();
      ui.active = s.id; ui.panel = panel;
      ui.logItems = s.logged ? s.logged.items.map(x => Object.assign({}, x)) : [];
      ui.logMsg = ''; ui.logQuery = ''; ui.logText = '';
      App.render();
    };
    if (s.logged) {
      const tot = P.sumN(s.logged.items);
      return el('section', { class: 'card slot done' },
        el('div', { class: 'row between' }, el('h2', { style: 'margin:0' }, '✅ ' + s.label), el('span', { class: 'small muted' }, tot[0] + ' kcal')),
        el('ul', { class: 'eaten' }, s.logged.items.map(it => el('li', null,
          el('span', null, it.name + (it.qty !== 1 ? ' ×' + it.qty : '')),
          el('span', { class: 'muted' }, Math.round(it.n[0] * it.qty))))),
        el('div', { class: 'small muted' }, 'P' + tot[1] + ' F' + tot[2] + ' C' + tot[3]),
        el('div', { class: 'row', style: 'margin-top:8px' },
          el('button', { onclick: open('log') }, '編集'),
          el('button', { class: 'danger', onclick: () => { if (confirm(s.label + 'の記録を取り消しますか？')) { P.unlogMeal(dk, s.id); App.render(); } } }, '取り消し'))
      );
    }
    return el('section', { class: 'card slot' },
      el('div', { class: 'row between' },
        el('h2', { style: 'margin:0' }, s.label),
        s.target ? el('span', { class: 'small muted' }, '目安 ' + s.target[0] + ' kcal') : null),
      s.target ? el('div', { class: 'small muted' }, 'P' + s.target[1] + ' F' + s.target[2] + ' C' + s.target[3] +
        (Math.abs(s.target[0] - s.base[0]) >= 50 ? '（それまでの食事を反映して ' + signed(s.target[0] - s.base[0]) + 'kcal）' : '')) : null,
      el('div', { class: 'row', style: 'margin-top:8px' },
        s.target ? el('button', { class: 'primary', onclick: open('consult') }, '🍚 相談') : null,
        el('button', { onclick: open('log') }, '✏️ 記録'))
    );
  }

  // ================= 相談 =================
  function renderConsult(root, dk, slot, S) {
    const back = () => { ui.active = null; App.render(); };
    root.appendChild(el('div', { class: 'row between', style: 'margin-bottom:8px' },
      el('button', { class: 'link', onclick: back }, '← 戻る'),
      el('span', { class: 'small muted' }, App.util.fmtDate(dk))));

    root.appendChild(card(slot.label + 'の相談',
      el('div', { class: 'small muted', style: 'margin-bottom:10px' }, '目安 ' + slot.target[0] + ' kcal　P' + slot.target[1] + ' F' + slot.target[2] + ' C' + slot.target[3]),
      reqInput(),
      el('div', { style: 'margin-top:10px' },
        seg([{ v: 'any', label: 'おまかせ' }, { v: 'home', label: '自炊' }, { v: 'out', label: '外食・コンビニ' }], ui.mode, v => { ui.mode = v; if (ui.cands) run(dk, slot, true); App.render(); })),
      el('button', { class: 'primary', style: 'width:100%; margin-top:10px', onclick: () => { applyText(ui.text, true); run(dk, slot, true); App.render(); } }, '献立を考える'),
      condChips(dk, slot)
    ));

    if (!ui.cands) return;

    if (!ui.cands.length) {
      root.appendChild(card(null, el('div', { class: 'empty' }, '条件に合う組み合わせが見つかりませんでした。除外や「時短」を外してみてください。')));
    }
    ui.cands.forEach((c, ci) => root.appendChild(candCard(dk, slot, c, ci)));

    // 手直し
    const addInput = el('input', { type: 'text', value: ui.addText, placeholder: '例：ピーマン抜きで / 豚肉以外 / 魚がいい' });
    root.appendChild(card('手直し',
      el('div', { class: 'row' },
        toggleBtn('🥗 もっと軽く', ui.light, () => { ui.light = !ui.light; if (ui.light) ui.hearty = false; run(dk, slot, false); }),
        toggleBtn('🍖 がっつり', ui.hearty, () => { ui.hearty = !ui.hearty; if (ui.hearty) ui.light = false; run(dk, slot, false); }),
        toggleBtn('⏱ 時短', ui.quick, () => { ui.quick = !ui.quick; run(dk, slot, false); }),
        el('button', { onclick: () => { ui.avoid = ui.avoid.concat(ui.cands.map(core)); ui.seed++; run(dk, slot, false); App.render(); } }, '🔄 別の案')
      ),
      el('div', { class: 'row', style: 'margin-top:10px; flex-wrap:nowrap' }, addInput,
        el('button', { onclick: () => { applyText(addInput.value, false); ui.addText = ''; run(dk, slot, false); App.render(); } }, '反映'))
    ));
  }

  function reqInput() {
    return el('input', {
      type: 'text', value: ui.text, placeholder: '食べたいもの・要望（例：中華でさっぱり、ピーマン抜き）',
      oninput: e => { ui.text = e.target.value; },
      onkeydown: e => { if (e.key === 'Enter') e.target.closest('.card').querySelector('button.primary').click(); },
    });
  }

  function toggleBtn(label, on, fn) {
    return el('button', { class: on ? 'on-btn' : '', onclick: () => { fn(); App.render(); } }, label);
  }

  function condChips(dk, slot) {
    const items = [];
    ui.terms.forEach(t => items.push(el('span', { class: 'chip on' }, t, el('b', { class: 'x', onclick: () => { ui.terms = ui.terms.filter(x => x !== t); run(dk, slot, false); App.render(); } }, ' ×'))));
    ui.excl.forEach(t => items.push(el('span', { class: 'chip ng' }, t + 'なし', el('b', { class: 'x', onclick: () => { ui.excl = ui.excl.filter(x => x !== t); run(dk, slot, false); App.render(); } }, ' ×'))));
    if (ui.light) items.push(el('span', { class: 'chip ok' }, '軽め'));
    if (ui.hearty) items.push(el('span', { class: 'chip ok' }, 'がっつり'));
    if (ui.quick) items.push(el('span', { class: 'chip ok' }, '時短'));
    if (!items.length && !ui.unknown) return null;
    return el('div', { style: 'margin-top:10px' },
      el('div', { class: 'small muted', style: 'margin-bottom:4px' }, '読み取った条件'),
      el('div', { class: 'chips' }, items),
      ui.unknown ? el('div', { class: 'small muted', style: 'margin-top:4px' }, '（「' + ui.unknown + '」は読み取れませんでした）') : null
    );
  }

  function applyText(text, replace) {
    const r = P.parseRequest(text);
    if (replace) { ui.terms = r.terms; ui.excl = r.excl; ui.avoid = []; ui.light = r.light; ui.hearty = r.hearty; ui.quick = r.quick; }
    else {
      r.terms.forEach(t => { if (!ui.terms.includes(t)) ui.terms.push(t); });
      r.excl.forEach(t => { if (!ui.excl.includes(t)) ui.excl.push(t); });
      if (r.light) { ui.light = true; ui.hearty = false; }
      if (r.hearty) { ui.hearty = true; ui.light = false; }
      if (r.quick) ui.quick = true;
    }
    if (r.mode) ui.mode = r.mode;
    ui.unknown = r.unknown;
  }

  function run(dk, slot, fresh) {
    if (fresh) ui.seed = Math.floor(Math.random() * 100000) + 1;
    const res = P.generate(dk, slot, { terms: ui.terms, excl: ui.excl },
      { mode: ui.mode, light: ui.light, hearty: ui.hearty, quick: ui.quick, seed: ui.seed, avoid: ui.avoid });
    ui.cands = res.candidates;
    ui.ctx = res.ctx;
    ui.shown = ui.cands.map(c => new Set(c.items.map(i => i.id)));
    ui.open = null;
  }

  function core(c) {
    return (c.items.find(i => ['一品', '主菜'].includes(i.c)) || c.items[0]).id;
  }

  function candCard(dk, slot, c, ci) {
    const s = App.store.state.settings;
    const diff = c.total[0] - slot.target[0];
    return el('section', { class: 'card cand' },
      el('div', { class: 'row between' },
        el('h2', { style: 'margin:0' }, '案' + (ci + 1) + (c.isOut ? '　' + (c.items[0].shop || '') : '')),
        el('div', { class: 'small muted' }, [c.time ? '約' + c.time + '分' : null, c.cost ? '約' + c.cost + '円' : null].filter(Boolean).join('・'))),
      el('ul', { class: 'citems' }, c.items.map((it, ii) => {
        const key = ci + '-' + ii;
        const r = P.findById(it.src, it.id);
        const veg = it.src === 'r' ? App.recipeUtil.vegInfo(r, s) : { ng: [] };
        return el('li', null,
          el('div', { class: 'row', style: 'flex-wrap:nowrap; align-items:flex-start' },
            el('span', { class: 'ctag' }, it.c),
            el('div', { class: 'grow', onclick: () => { ui.open = ui.open === key ? null : key; App.render(); }, style: 'cursor:pointer' },
              el('div', null, it.name, it.src === 'r' && r.steps.length ? el('span', { class: 'small muted' }, ' ▾') : null),
              veg.ng.length ? el('div', { class: 'small', style: 'color:var(--ng)' }, '苦手：' + veg.ng.join('・') + '（' + App.recipeUtil.styleLabel[r.style || 'plain'] + '）') : null),
            el('span', { class: 'small muted', style: 'white-space:nowrap' }, it.n[0] + 'kcal'),
            el('button', { class: 'swap', title: 'この1品だけ変える', onclick: () => {
              const nc = P.swapItem(c, ii, ui.ctx, ui.shown[ci]);
              if (!nc) { alert('ほかに合う料理がありません'); return; }
              nc.items.forEach(x => ui.shown[ci].add(x.id));
              ui.cands[ci] = nc; ui.open = null; App.render();
            } }, '🔄')
          ),
          ui.open === key && it.src === 'r' ? App.recipeUtil.detail(r, s) : null
        );
      })),
      el('div', { class: 'ctotal' },
        el('span', null, el('b', null, c.total[0] + ' kcal'), el('span', { class: 'small ' + (Math.abs(diff) > slot.target[0] * 0.15 ? 'over' : 'muted') }, '（目安' + signed(diff) + '）')),
        el('span', { class: 'small muted' }, 'P' + c.total[1] + ' F' + c.total[2] + ' C' + c.total[3])),
      c.reasons.length ? el('div', { class: 'chips', style: 'margin-top:6px' }, c.reasons.map(r => el('span', { class: 'tag' }, r))) : null,
      el('button', { class: 'primary', style: 'width:100%; margin-top:10px', onclick: () => {
        P.logMeal(dk, slot.id, c.items);
        ui.active = null; App.render(); window.scrollTo(0, 0);
      } }, 'これにする')
    );
  }

  // ================= 記録 =================
  function renderLog(root, dk, slot) {
    root.appendChild(el('div', { class: 'row between', style: 'margin-bottom:8px' },
      el('button', { class: 'link', onclick: () => { ui.active = null; App.render(); } }, '← 戻る'),
      el('span', { class: 'small muted' }, App.util.fmtDate(dk))));

    const textIn = el('input', { type: 'text', value: ui.logText, placeholder: '例：おにぎり2個、サラダチキン、牛乳' });
    const qIn = el('input', { type: 'text', value: ui.logQuery, placeholder: '料理名で探す（例：牛丼、唐揚げ）' });

    root.appendChild(card(slot.label + 'に食べたもの',
      el('h3', { style: 'margin-top:0' }, '文章で入力'),
      el('div', { class: 'row', style: 'flex-wrap:nowrap' }, textIn,
        el('button', { onclick: () => {
          ui.logText = textIn.value;
          const r = P.parseEaten(textIn.value);
          ui.logItems = ui.logItems.concat(r.found);
          ui.logMsg = r.missed.length ? '見つからなかったもの：' + r.missed.join('、') + '（下の「一覧にないもの」で入力できます）' : '';
          ui.logText = '';
          App.render();
        } }, '読み取る')),
      ui.logMsg ? el('div', { class: 'small', style: 'color:var(--ng); margin-top:4px' }, ui.logMsg) : null,
      el('h3', null, '一覧から探す'),
      el('div', { class: 'row', style: 'flex-wrap:nowrap' }, qIn,
        el('button', { onclick: () => { ui.logQuery = qIn.value; App.render(); } }, '検索')),
      ui.logQuery ? el('ul', { class: 'eaten pick' }, P.searchFoods(ui.logQuery, 20).map(r => el('li', null,
        el('span', null, r.name, el('span', { class: 'small muted' }, '　' + (r.shop || '自炊') + '・' + r.n[0] + 'kcal')),
        el('button', { class: 'link', onclick: () => { ui.logItems.push(P.snapshot(r, 1)); App.render(); } }, '＋追加')))) : null,
      el('details', { style: 'margin-top:10px' },
        el('summary', { class: 'small' }, '一覧にないものを入力'),
        customForm())
    ));

    const tot = P.sumN(ui.logItems);
    root.appendChild(card('記録する内容',
      ui.logItems.length ? el('ul', { class: 'eaten' }, ui.logItems.map((it, i) => el('li', null,
        el('span', { class: 'grow' }, it.name),
        el('span', { class: 'qty' },
          el('button', { onclick: () => { it.qty = Math.max(0.5, Math.round((it.qty - 0.5) * 10) / 10); App.render(); } }, '−'),
          el('span', null, '×' + it.qty),
          el('button', { onclick: () => { it.qty = Math.round((it.qty + 0.5) * 10) / 10; App.render(); } }, '＋')),
        el('span', { class: 'muted small', style: 'width:64px; text-align:right' }, Math.round(it.n[0] * it.qty) + 'kcal'),
        el('button', { class: 'link danger', onclick: () => { ui.logItems.splice(i, 1); App.render(); } }, '×')
      ))) : el('div', { class: 'empty' }, 'まだ何もありません'),
      ui.logItems.length ? el('div', { class: 'ctotal' }, el('b', null, '合計 ' + tot[0] + ' kcal'), el('span', { class: 'small muted' }, 'P' + tot[1] + ' F' + tot[2] + ' C' + tot[3])) : null,
      el('button', {
        class: 'primary', style: 'width:100%; margin-top:10px', disabled: !ui.logItems.length,
        onclick: () => { P.logMeal(dk, slot.id, ui.logItems); ui.active = null; App.render(); window.scrollTo(0, 0); },
      }, '記録する')
    ));
  }

  function customForm() {
    const f = {
      name: el('input', { type: 'text', placeholder: '料理名' }),
      k: el('input', { type: 'number', placeholder: 'kcal' }),
      p: el('input', { type: 'number', placeholder: 'P(g)' }),
      fat: el('input', { type: 'number', placeholder: 'F(g)' }),
      c: el('input', { type: 'number', placeholder: 'C(g)' }),
    };
    return el('div', { style: 'margin-top:8px' },
      f.name,
      el('div', { class: 'row', style: 'margin-top:6px; flex-wrap:nowrap' }, f.k, f.p, f.fat, f.c),
      el('div', { class: 'small muted', style: 'margin-top:4px' }, 'kcal以外は分からなければ空欄でOK（カロリーから大まかに計算します）'),
      el('button', { style: 'margin-top:6px', onclick: () => {
        const name = f.name.value.trim(), k = App.util.num(f.k.value);
        if (!name || !k) { alert('料理名とkcalを入れてください'); return; }
        let p = App.util.num(f.p.value), fat = App.util.num(f.fat.value), c = App.util.num(f.c.value);
        if (p === null) p = Math.round(k * 0.15 / 4);
        if (fat === null) fat = Math.round(k * 0.30 / 9);
        if (c === null) c = Math.round(k * 0.55 / 4);
        ui.logItems.push({ src: 'c', id: 'c' + Date.now(), name, c: 'その他', n: [k, p, fat, c], qty: 1, cost: 0, t: 0, veg: 0 });
        App.render();
      } }, '追加'));
  }

  function signed(n) { return (n > 0 ? '+' : '') + n; }

  return { render, title: '献立' };
})();
