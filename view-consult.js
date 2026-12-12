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
    aiOpen: false, aiMsg: '', aiShow: false,
    aiLoading: false, aiErr: '', aiPlans: null, aiAdvice: '', aiHistory: [],
    logItems: [], logQuery: '', logText: '', logMsg: '',
  };

  function resetConsult() {
    Object.assign(ui, { text: '', addText: '', mode: 'any', terms: [], excl: [], unknown: '', light: false, hearty: false, quick: false, seed: 1, avoid: [], cands: null, ctx: null, shown: [], open: null, aiOpen: false, aiMsg: '', aiShow: false, aiLoading: false, aiErr: '', aiPlans: null, aiAdvice: '', aiHistory: [] });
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

    const practice = S.T.day.types.map(id => App.PRACTICE_TYPES.find(t => t.id === id).label).join('・') || '練習：未設定';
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

    root.appendChild(aiCard(dk, slot, S));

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

  // ================= AIに相談（無料版のチャットへ質問文を渡す） =================
  const AI_SITES = [
    { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
    { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app' },
    { id: 'claude', label: 'Claude', url: 'https://claude.ai/new' },
  ];

  function buildPrompt(dk, slot, S, inApp) {
    const s = App.store.state.settings;
    const T = S.T, day = T.day;
    const types = day.types.map(id => App.PRACTICE_TYPES.find(t => t.id === id).label).join('・') || '未設定';
    const eaten = S.slots.filter(x => x.logged).map(x => x.label + '：' + x.logged.items.map(i => i.name + (i.qty !== 1 ? '×' + i.qty : '')).join('、'));
    if (S.extra) eaten.push('間食：' + S.extra.items.map(i => i.name).join('、'));
    const mode = { any: '自炊・外食どちらでも', home: '自炊', out: '外食・コンビニ' }[ui.mode];
    const req = [ui.text, ui.excl.length ? ui.excl.join('・') + 'は使わない' : '', ui.light ? '軽め' : '', ui.hearty ? 'がっつり' : '', ui.quick ? '時短' : '']
      .filter(Boolean).join('／');
    const L = [];
    const ev = App.event();
    const focus = ev ? ev.focus : '骨・腱のケア（カルシウム、ビタミンD、ビタミンC＋コラーゲン）';
    L.push('あなたはスポーツ栄養に詳しい管理栄養士です。陸上競技' + (ev ? 'の' + ev.label : '') + 'の選手（自分）の「' + slot.label + '」の献立を相談させてください。');
    L.push('');
    L.push('【この食事の目安】' + slot.target[0] + 'kcal／たんぱく質' + slot.target[1] + 'g・脂質' + slot.target[2] + 'g・炭水化物' + slot.target[3] + 'g');
    L.push('【1日の目標】' + T.kcal + 'kcal（' + T.phase.label + '・' + T.policy.label + '）');
    L.push('【今日の練習】' + types + (day.start ? '（' + day.start + '開始）' : '') + '／疲労感 ' + day.fatigue + '（1元気〜5かなり疲れた）' +
      (day.temp != null ? '／最高気温 ' + day.temp + '℃' : ''));
    L.push('【今日ここまでに食べたもの】' + (eaten.length ? eaten.join('／') : 'まだなし') +
      (S.vegDeficit > 0.5 ? '（野菜が少なめなので補いたい）' : ''));
    L.push('【食事の形】' + mode + '。自炊の場合の調理器具は' + App.toolLabels(s.tools) + 'のみ。1食' + s.budget + '円程度まで。');
    if (s.vegNg.length) {
      L.push('【食べられる野菜】' + s.vegOk.join('、'));
      L.push('【苦手な野菜】' + s.vegNg.join('、') + '（' + App.VEG_CHALLENGE.find(c => c.v === s.vegChallenge).desc + '）');
    } else {
      L.push('【苦手な野菜】なし（どの野菜も食べられる）');
    }
    if ((s.dislikes || []).length) L.push('【苦手なもの（使わない）】' + s.dislikes.join('、'));
    L.push('【要望】' + (req || '特になし'));
    if (inApp) {
      L.push('');
      L.push('献立を3案考えてください。各案の料理ごとに、量・作り方（外食なら店の種類と買う物）・栄養の目安・野菜の量（g）を入れてください。');
      L.push('自炊の料理は、材料（1人前・一般的な材料名と数値の量）と作り方の手順も入れてください。材料名は「豚こま切れ肉」「キャベツ」「醤油」「ご飯」のように書いてください。');
      L.push('合計がこの食事の目安に近くなるようにし、' + focus + 'も意識してください。');
      return L.join('\n');
    }
    L.push('');
    L.push('お願い：');
    L.push('・献立を2〜3案、それぞれ料理の組み合わせ・おおよその量・簡単な作り方（または買う物）・選んだ理由を書いてください。');
    L.push('・' + focus + 'も意識してください。');
    L.push('・最後に、各案の料理を次の形式で1行ずつ書いてください（アプリに貼り付けて記録します）。');
    L.push('【記録用】');
    L.push('料理名 | kcal | たんぱく質g | 脂質g | 炭水化物g');
    return L.join('\n');
  }

  // ---- アプリ内でAI（Gemini）に相談 ----
  const AI_SYSTEM = 'あなたはスポーツ栄養に詳しい管理栄養士です。陸上競技の選手の食事を、実際に作れて・買える現実的な内容で提案します。' +
    '数値は日本食品標準成分表や一般的な商品の栄養表示をもとにした目安で、整数または小数1桁で答えます。日本語で答えます。';
  const AI_SCHEMA = {
    type: 'object',
    properties: {
      advice: { type: 'string', description: 'この食事全体についての短いアドバイス（2文以内）' },
      plans: {
        type: 'array', minItems: 1, maxItems: 3,
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '案の名前（例：豚の生姜焼き定食）' },
            reason: { type: 'string', description: 'この案を選んだ理由（1〜2文）' },
            time_min: { type: 'integer', description: '調理時間の目安（分）。外食・コンビニなら0' },
            cost_yen: { type: 'integer', description: '費用の目安（円）' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: Object.assign({}, App.my.RECIPE_SCHEMA.properties, {
                  amount: { type: 'string', description: '量（例：ご飯250g、1人前）' },
                  how: { type: 'string', description: '簡単な作り方、または買う物（1〜2文）' },
                  kind: { type: 'string', enum: ['自炊', '外食'], description: '自分で作るか、外食・コンビニ・惣菜で買うか' },
                  shop: { type: 'string', description: '外食の場合のお店の種類（例：コンビニ、牛丼チェーン）' },
                  vegetable_g: { type: 'integer', description: '含まれる野菜・きのこ・海藻の量（g）' },
                }),
                required: ['name', 'amount', 'kind', 'course', 'kcal', 'protein_g', 'fat_g', 'carbs_g'],
              },
            },
          },
          required: ['title', 'items'],
        },
      },
    },
    required: ['plans'],
  };

  async function askAi(dk, slot, S, followUp) {
    ui.aiLoading = true; ui.aiErr = ''; App.render();
    try {
      if (!followUp) ui.aiHistory = [{ role: 'user', parts: [{ text: buildPrompt(dk, slot, S, true) }] }];
      else ui.aiHistory.push({ role: 'user', parts: [{ text: followUp + '\n（上の条件はそのままで、3案を考え直してください）' }] });
      const r = await App.ai.generateJson(AI_SYSTEM, ui.aiHistory, AI_SCHEMA);
      ui.aiHistory.push({ role: 'model', parts: [{ text: r.raw }] });
      ui.aiPlans = (r.data.plans || []).filter(p => p && Array.isArray(p.items) && p.items.length);
      ui.aiAdvice = r.data.advice || '';
      if (!ui.aiPlans.length) ui.aiErr = 'AIの回答に献立が含まれていませんでした。もう一度試してください。';
    } catch (e) {
      if (followUp) ui.aiHistory.pop();
      ui.aiErr = e.message;
    }
    ui.aiLoading = false; App.render();
  }

  function aiItemsToLog(plan) {
    return plan.items.map((it, i) => ({
      src: 'c', id: 'ai' + Date.now() + '-' + i, name: it.name + (it.amount ? '（' + it.amount + '）' : ''), c: 'AI',
      n: [Math.round(+it.kcal || 0), Math.round(+it.protein_g || 0), Math.round(+it.fat_g || 0), Math.round(+it.carbs_g || 0)],
      qty: 1, cost: 0, t: 0, veg: Math.round(((+it.vegetable_g || 0) / 70) * 10) / 10,
    }));
  }

  // 「これにする」：自炊の料理はマイレシピに保存してから記録（次から候補・買い物リストに出る）
  function adoptAiPlan(plan) {
    const logs = aiItemsToLog(plan);
    let saved = 0;
    plan.items.forEach((it, i) => {
      if (it.kind === '外食' || !Array.isArray(it.ingredients) || !it.ingredients.length) return;
      let r = App.my.findByName(it.name);
      if (!r) {
        const steps = (it.steps && it.steps.length) ? it.steps : (it.how ? [it.how] : []);
        r = App.my.add(App.my.fromAi(Object.assign({}, it, { steps, cost_yen: it.cost_yen || 0 }), 'AI案'));
        saved++;
      }
      const snap = P.snapshot(r, 1);
      snap.veg = logs[i].veg || snap.veg;
      logs[i] = snap;
    });
    return { logs, saved };
  }

  function aiPlanCard(dk, slot, plan, pi) {
    const items = aiItemsToLog(plan);
    const tot = P.sumN(items);
    const diff = tot[0] - slot.target[0];
    return el('section', { class: 'card cand ai' },
      el('div', { class: 'row between' },
        el('h2', { style: 'margin:0' }, '🤖 AI案' + (pi + 1) + '　' + (plan.title || '')),
        el('div', { class: 'small muted' }, [plan.time_min ? '約' + plan.time_min + '分' : null, plan.cost_yen ? '約' + plan.cost_yen + '円' : null].filter(Boolean).join('・'))),
      el('ul', { class: 'citems' }, plan.items.map((it, ii) => {
        const key = 'ai' + pi + '-' + ii;
        const ingTxt = Array.isArray(it.ingredients) && it.ingredients.length ? '材料：' + it.ingredients.map(x => x.name + ' ' + x.qty + (x.unit || '')).join('、') : '';
        const stepTxt = Array.isArray(it.steps) && it.steps.length ? it.steps.map((x, k) => (k + 1) + '. ' + x).join('\n') : (it.how || '');
        const more = [it.kind === '外食' ? '🏪 ' + (it.shop || '外食・コンビニ') + (it.how ? '：' + it.how : '') : '', ingTxt, it.kind === '外食' ? '' : stepTxt].filter(Boolean).join('\n');
        return el('li', null,
          el('div', { class: 'row', style: 'flex-wrap:nowrap; align-items:flex-start', onclick: () => { ui.open = ui.open === key ? null : key; App.render(); } },
            el('div', { class: 'grow', style: 'cursor:pointer' }, it.name, el('span', { class: 'small muted' }, it.amount ? '　' + it.amount : ''), more ? el('span', { class: 'small muted' }, ' ▾') : null),
            el('span', { class: 'small muted', style: 'white-space:nowrap' }, Math.round(+it.kcal || 0) + 'kcal')),
          ui.open === key && more ? el('div', { class: 'small', style: 'margin-top:4px; white-space:pre-wrap' }, more) : null);
      })),
      el('div', { class: 'ctotal' },
        el('span', null, el('b', null, tot[0] + ' kcal'), el('span', { class: 'small ' + (Math.abs(diff) > slot.target[0] * 0.15 ? 'over' : 'muted') }, '（目安' + signed(diff) + '）')),
        el('span', { class: 'small muted' }, 'P' + tot[1] + ' F' + tot[2] + ' C' + tot[3])),
      plan.reason ? el('div', { class: 'small muted', style: 'margin-top:6px' }, plan.reason) : null,
      el('button', { class: 'primary', style: 'width:100%; margin-top:10px', onclick: () => {
        const r = adoptAiPlan(plan);
        P.logMeal(dk, slot.id, r.logs);
        ui.active = null; App.render(); window.scrollTo(0, 0);
        if (r.saved) setTimeout(() => alert(r.saved + '品をマイレシピに保存しました。次からは献立の候補にも出てきます。'), 50);
      } }, 'これにする')
    );
  }

  function aiCard(dk, slot, S) {
    if (!App.ai.hasKey()) {
      return el('section', { class: 'card' },
        el('h2', null, '🤖 AIに相談'),
        el('div', { class: 'small muted' }, 'アプリの中でAIに相談するには、設定画面でGoogle GeminiのAPIキー（無料）を登録してください。'),
        el('a', { href: '#settings', class: 'small' }, '→ 設定でAPIキーを登録'),
        externalAi(dk, slot, S));
    }
    const followIn = el('input', { type: 'text', placeholder: '例：もっと野菜を多く／魚にして／コンビニで買えるもので' });
    const wrap = el('div', null,
      el('section', { class: 'card' },
        el('h2', null, '🤖 AIに相談'),
        el('div', { class: 'small muted', style: 'margin-bottom:8px' }, '上の要望・自炊／外食の選択・今日の練習や食べた分をもとに、AIが献立を3案考えます。'),
        el('button', { class: 'primary', style: 'width:100%', disabled: ui.aiLoading, onclick: () => askAi(dk, slot, S) },
          ui.aiLoading ? '考え中…（10〜30秒ほど）' : (ui.aiPlans ? '🤖 もう一度AIに考えてもらう' : '🤖 AIに献立を考えてもらう')),
        ui.aiErr ? el('div', { class: 'small', style: 'color:var(--danger); margin-top:6px' }, ui.aiErr) : null,
        ui.aiAdvice ? el('div', { class: 'small', style: 'margin-top:8px' }, '💡 ' + ui.aiAdvice) : null),
      ui.aiPlans ? ui.aiPlans.map((p, i) => aiPlanCard(dk, slot, p, i)) : null,
      ui.aiPlans ? el('section', { class: 'card' },
        el('h2', null, 'AIへの追加の要望'),
        el('div', { class: 'row', style: 'flex-wrap:nowrap' }, followIn,
          el('button', { disabled: ui.aiLoading, onclick: () => { const v = followIn.value.trim(); if (v) askAi(dk, slot, S, v); } }, '送る'))) : null
    );
    return wrap;
  }

  // APIキーがないとき用：無料版のチャットへ質問文を渡す
  function externalAi(dk, slot, S) {
    const open = site => {
      const text = buildPrompt(dk, slot, S);
      // スマホではコピーを先に（タップ直後でないとコピーが許可されないため）
      copyText(text, () => {
        ui.aiMsg = '質問文をコピーしました。' + site.label + 'の入力欄に貼り付けて送信してください。';
        App.render();
      }, () => {
        ui.aiMsg = 'コピーできませんでした。下の質問文を長押しでコピーしてください。';
        ui.aiShow = true; App.render();
      });
      const win = window.open(site.url, '_blank');
      if (!win) ui.aiMsg = (ui.aiMsg || '') + '（' + site.label + 'が開かない場合は、ブラウザで ' + site.url + ' を開いてください）';
    };
    return el('details', { style: 'margin-top:10px', open: ui.aiOpen, ontoggle: e => { ui.aiOpen = e.target.open; } },
      el('summary', { class: 'small' }, 'キーなしで使う：AIのサイトに質問文を渡す'),
      el('div', { class: 'small muted', style: 'margin:8px 0' },
        '質問文をコピーしてAIの無料版を開きます。貼り付けて送信してください。回答の最後の【記録用】の行は、「✏️ 記録」の「AIの回答を貼り付け」で記録できます。'),
      el('div', { class: 'row' }, AI_SITES.map(site => el('button', { onclick: () => open(site) }, site.label + 'で相談'))),
      ui.aiMsg ? el('div', { class: 'small', style: 'color:var(--ok); margin-top:6px' }, ui.aiMsg) : null,
      el('details', { style: 'margin-top:8px', open: ui.aiShow },
        el('summary', { class: 'small' }, '質問文を見る'),
        el('textarea', { readonly: true, rows: 10, style: 'margin-top:6px; font-size:12px' }, buildPrompt(dk, slot, S))));
  }

  function copyText(text, ok, ng) {
    const fallback = () => {
      const ta = el('textarea', { style: 'position:fixed; left:-9999px' }, text);
      document.body.appendChild(ta); ta.select();
      let done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      ta.remove();
      done ? ok() : ng();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }

  // AIの回答から「料理名 | kcal | P | F | C」の行を読み取る
  function parseAiAnswer(text) {
    const items = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/^[\s・\-*>#]+/, '').replace(/[＿]/g, '');
      const cells = line.split(/[|｜]/).map(c => c.trim()).filter(c => c !== '');
      if (cells.length < 5) continue;
      const nums = cells.slice(1, 5).map(c => parseFloat(c.replace(/[^\d.]/g, '')));
      if (nums.some(n => isNaN(n)) || !cells[0] || /料理名/.test(cells[0])) continue;
      items.push({ src: 'c', id: 'ai' + Date.now() + items.length, name: cells[0], c: 'その他', n: nums.map(n => Math.round(n)), qty: 1, cost: 0, t: 0, veg: 0 });
    }
    return items;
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
        el('summary', { class: 'small' }, '🤖 AIの回答を貼り付け'),
        aiPasteForm()),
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

  function aiPasteForm() {
    const ta = el('textarea', { rows: 6, placeholder: 'AIの回答をそのまま貼り付け（【記録用】の「料理名 | kcal | たんぱく質 | 脂質 | 炭水化物」の行を読み取ります）。食べた案の行だけ残すと確実です。' });
    return el('div', { style: 'margin-top:8px' }, ta,
      el('button', { style: 'margin-top:6px', onclick: () => {
        const items = parseAiAnswer(ta.value);
        if (!items.length) { alert('「料理名 | kcal | たんぱく質 | 脂質 | 炭水化物」の形の行が見つかりませんでした'); return; }
        ui.logItems = ui.logItems.concat(items);
        ui.logMsg = items.length + '品を読み取りました。食べなかったものは×で外してください。';
        App.render();
      } }, '読み取る'));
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
