// マイレシピ：AIの案・SNS・手入力・AI作成で増やせるレシピ（この端末に保存、バックアップにも含まれる）
App.my = (function () {
  const COURSES = ['主食', '主菜', '一品', '副菜', '汁物', '補食'];
  const GENRES = ['和', '洋', '中', '他'];

  // AIに返してもらうレシピ1品の形
  const RECIPE_SCHEMA = {
    type: 'object',
    properties: {
      name: { type: 'string', description: '料理名' },
      course: { type: 'string', enum: COURSES, description: '主食／主菜／一品（丼・麺・カレーなど主食と主菜を兼ねる）／副菜／汁物／補食' },
      genre: { type: 'string', enum: GENRES, description: '和・洋・中・他' },
      time_min: { type: 'integer', description: '調理時間（分）' },
      cost_yen: { type: 'integer', description: '1人前の材料費の目安（円）' },
      tools: { type: 'array', items: { type: 'string', enum: ['pan', 'micro', 'rice', 'oven', 'grill'] }, description: 'pan=フライパン・鍋, micro=電子レンジ, rice=炊飯器, oven=オーブン・トースター, grill=魚焼きグリル' },
      tags: { type: 'array', items: { type: 'string' }, description: '例：がっつり、さっぱり、時短、作り置き、温かい、冷たい、消化良い、ピリ辛、こってり、骨・腱、疲労回復、減量向き、朝食、練習前、練習後' },
      protein_source: { type: 'string', description: '主なたんぱく源：豚／鶏／牛／魚／卵／大豆／なし' },
      veg_style: { type: 'string', enum: ['plain', 'hidden', 'strong'], description: '野菜の入れ方：plain=そのまま、hidden=刻んで混ぜ込み、strong=濃い味で食べやすく' },
      ingredients: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '材料名（一般的な名前。例：豚こま切れ肉、鶏むね肉、キャベツ、玉ねぎ、醤油、ご飯）' },
            qty: { type: 'number' },
            unit: { type: 'string', description: 'g、ml、個、本、枚、束、切れ、缶、大さじ、小さじ など' },
          },
          required: ['name', 'qty', 'unit'],
        },
      },
      steps: { type: 'array', items: { type: 'string' }, description: '作り方（短い文で2〜5手順）' },
      kcal: { type: 'integer', description: '1人前のエネルギー' },
      protein_g: { type: 'number' }, fat_g: { type: 'number' }, carbs_g: { type: 'number' },
    },
    required: ['name', 'course', 'genre', 'ingredients', 'steps', 'kcal', 'protein_g', 'fat_g', 'carbs_g'],
  };

  const rules = () => {
    const s = App.store.state.settings;
    return '量は陸上競技の選手がしっかり食べる1人前。調理器具は' + App.toolLabels(s.tools) + 'のみ。材料費は1人前' + s.budget + '円程度まで。' +
      '材料名は「豚こま切れ肉」「キャベツ」「玉ねぎ」「醤油」「ご飯」のような一般的な名前にし、量は数値と単位に分けて書く。' +
      '栄養は日本食品標準成分表をもとにした1人前の目安。';
  };

  function state() {
    const st = App.store.state;
    if (!Array.isArray(st.myRecipes)) st.myRecipes = [];
    return st;
  }

  // 起動時：保存しているマイレシピをレシピ一覧に合流
  function init() {
    for (const r of state().myRecipes) if (!App.RECIPES.some(x => x.id === r.id)) App.RECIPES.push(r);
  }

  function findByName(name) {
    const n = String(name).replace(/\s|（.*?）|\(.*?\)/g, '');
    return App.RECIPES.find(r => r.name.replace(/\s|（.*?）|\(.*?\)/g, '') === n);
  }

  // AIなどが返した形 → アプリのレシピの形
  function fromAi(o, source, url) {
    const ing = (o.ingredients || []).filter(i => i && i.name).map(i => [String(i.name).trim(), Number(i.qty) || 1, String(i.unit || '').trim() || '個']);
    return {
      id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(o.name || '名前なし').trim(),
      g: GENRES.includes(o.genre) ? o.genre : '他',
      c: COURSES.includes(o.course) ? o.course : '主菜',
      t: Math.max(0, Math.round(+o.time_min || 0)),
      tools: (o.tools || []).filter(t => App.TOOLS.some(x => x.id === t)),
      cost: Math.max(0, Math.round(+o.cost_yen || 0)),
      tags: (o.tags || []).map(String).slice(0, 8),
      pr: o.protein_source && o.protein_source !== 'なし' ? String(o.protein_source) : undefined,
      style: ['plain', 'hidden', 'strong'].includes(o.veg_style) ? o.veg_style : 'plain',
      ing,
      steps: (o.steps || []).map(String),
      n: [Math.round(+o.kcal || 0), round1(+o.protein_g), round1(+o.fat_g), round1(+o.carbs_g)],
      mine: true, source: source || '手入力', url: url || '', createdAt: new Date().toISOString(),
    };
  }
  function round1(x) { return isFinite(x) ? Math.round(x * 10) / 10 : 0; }

  // 追加（同じ名前のマイレシピがあれば上書き）。追加したレシピを返す
  function add(r) {
    const st = state();
    const dup = st.myRecipes.find(x => x.name === r.name);
    if (dup) { r.id = dup.id; st.myRecipes = st.myRecipes.filter(x => x !== dup); }
    st.myRecipes.push(r);
    const i = App.RECIPES.findIndex(x => x.id === r.id);
    if (i >= 0) App.RECIPES[i] = r; else App.RECIPES.push(r);
    if (App.planner.resetKeywords) App.planner.resetKeywords();
    App.store.save();
    return r;
  }

  function remove(id) {
    const st = state();
    st.myRecipes = st.myRecipes.filter(x => x.id !== id);
    const i = App.RECIPES.findIndex(x => x.id === id);
    if (i >= 0) App.RECIPES.splice(i, 1);
    App.store.save();
  }

  // ---------- AIに頼む ----------
  const system = () => 'あなたはスポーツ栄養に詳しい料理研究家です。陸上競技の選手が自分で作れる、現実的なレシピを日本語で書きます。' + rules();

  async function structure(url, text) {
    const prompt = '次は、SNS（InstagramやTikTokなど）で見つけたレシピの説明文です。この料理を1人前のレシピとして整理してください。' +
      '説明文に書かれていない量や栄養は、一般的な作り方から推定してください。\n' +
      (url ? '元の投稿：' + url + '\n' : '') + '---\n' + text + '\n---';
    const r = await App.ai.generateJson(system(), [{ role: 'user', parts: [{ text: prompt }] }], RECIPE_SCHEMA);
    return fromAi(r.data, 'SNS', url);
  }

  async function invent(theme, count, course) {
    const s = App.store.state.settings;
    const names = App.RECIPES.map(r => r.name.replace(/（.*?）/g, '')).join('、');
    const prompt = 'まだ無い新しいレシピを' + count + '品考えてください。' +
      (course && course !== 'all' ? '区分は「' + course + '」にしてください。' : '主菜・一品・副菜・汁物・補食をバランスよく。') +
      (theme ? 'テーマ・要望：' + theme + '。' : '最近SNSで人気のような、手軽でおいしそうなものを中心に。') +
      (s.vegNg.length
        ? '\n食べられる野菜：' + s.vegOk.join('、') + '\n苦手な野菜：' + s.vegNg.join('、') + '（苦手な野菜を使う場合は刻んで混ぜ込むか濃い味にする）'
        : '\n苦手な野菜：なし') +
      ((s.dislikes || []).length ? '\n苦手なもの（使わない）：' + s.dislikes.join('、') : '') +
      '\n次の料理はすでにあるので、それ以外にしてください：' + names;
    const schema = { type: 'object', properties: { recipes: { type: 'array', items: RECIPE_SCHEMA } }, required: ['recipes'] };
    const r = await App.ai.generateJson(system(), [{ role: 'user', parts: [{ text: prompt }] }], schema);
    return (r.data.recipes || []).filter(x => x && x.name && !findByName(x.name)).map(x => fromAi(x, 'AI作成'))
      .filter(r2 => !App.dislikeHits(r2, s.dislikes).length);
  }

  // ---------- 手入力 ----------
  // 「豚こま切れ肉 150g」「卵 2個」「醤油 大さじ1」のような行を読み取る
  function parseIngredients(text) {
    const out = [];
    for (let line of String(text).split(/\r?\n|、/)) {
      line = line.replace(/^[・\-*\s]+/, '').trim();
      if (!line) continue;
      line = line.replace(/[０-９．]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0));
      let m = line.match(/^(.+?)\s*(大さじ|小さじ)\s*([\d.\/]+)$/);
      if (m) { out.push([m[1].trim(), frac(m[3]), m[2]]); continue; }
      m = line.match(/^(.+?)\s*([\d.\/]+)\s*([^\d\s]*)$/);
      if (m) { out.push([m[1].trim(), frac(m[2]), m[3] || '個']); continue; }
      out.push([line, 1, '少々']);
    }
    return out;
  }
  function frac(s) { if (s.includes('/')) { const [a, b] = s.split('/').map(Number); return b ? a / b : 1; } return Number(s) || 1; }

  return { init, add, remove, fromAi, structure, invent, parseIngredients, findByName, RECIPE_SCHEMA, COURSES, GENRES };
})();

// ================= 「レシピを追加」画面 =================
App.views = App.views || {};
App.views.add = (function () {
  const { el, chips, seg, card, field } = App.ui;
  const ui = { tab: 'sns', busy: false, msg: '', preview: null, invented: null, pick: {}, theme: '', count: 10, course: 'all', url: '', text: '' };

  function render(root) {
    root.appendChild(el('div', { style: 'margin-bottom:8px' }, el('a', { href: '#recipes', class: 'small' }, '← レシピ一覧に戻る')));
    root.appendChild(card(null, seg([{ v: 'sns', label: 'SNS・メモから' }, { v: 'manual', label: '手入力' }, { v: 'ai', label: 'AIに考えてもらう' }],
      ui.tab, v => { ui.tab = v; ui.msg = ''; App.render(); })));
    if (ui.tab === 'sns') renderSns(root);
    else if (ui.tab === 'manual') renderManual(root);
    else renderInvent(root);
    const mine = (App.store.state.myRecipes || []).length;
    root.appendChild(el('div', { class: 'small muted center', style: 'margin:8px 0 16px' }, 'マイレシピ：' + mine + '品（レシピ一覧の「マイレシピ」で見られます）'));
  }

  function needKey() {
    return App.ai.hasKey() ? null : el('div', { class: 'notice' }, 'この機能はAI（Gemini）を使います。', el('a', { href: '#settings' }, '設定でAPIキーを登録'), 'してください。');
  }

  function renderSns(root) {
    const urlIn = el('input', { type: 'text', value: ui.url, placeholder: 'https://www.instagram.com/... や https://www.tiktok.com/...（なくてもOK）', oninput: e => { ui.url = e.target.value; } });
    const txt = el('textarea', { rows: 8, placeholder: '投稿の説明文（材料・作り方）をそのまま貼り付け。説明文がない動画なら、料理名や分かったことをメモ（例：鶏むね肉のレンジチャーシュー。醤油・砂糖・酢で煮る）', oninput: e => { ui.text = e.target.value; } }, ui.text);
    root.appendChild(card('SNS・メモからレシピを作る',
      el('div', { class: 'small muted', style: 'margin-bottom:8px' }, 'Instagram・TikTokの「共有」→「リンクをコピー」でリンクを、投稿の説明文もコピーして貼り付けてください。AIが材料・作り方・栄養を整理します。'),
      needKey(),
      field('投稿のリンク', urlIn),
      field('説明文・メモ', txt),
      el('button', { class: 'primary', style: 'width:100%', disabled: ui.busy || !App.ai.hasKey(), onclick: async () => {
        if (!ui.text.trim()) { alert('説明文かメモを入れてください'); return; }
        ui.busy = true; ui.msg = 'AIが整理しています…（10〜30秒）'; ui.preview = null; App.render();
        try { ui.preview = await App.my.structure(ui.url.trim(), ui.text.trim()); ui.msg = ''; } catch (e) { ui.msg = '❌ ' + e.message; }
        ui.busy = false; App.render();
      } }, ui.busy ? '整理中…' : '🤖 AIで整理する'),
      ui.msg ? el('div', { class: 'small', style: 'margin-top:6px' }, ui.msg) : null
    ));
    if (ui.preview) {
      root.appendChild(previewCard(ui.preview, () => {
        App.my.add(ui.preview);
        ui.preview = null; ui.url = ''; ui.text = ''; ui.msg = '✅ マイレシピに保存しました';
        App.render();
      }));
    }
  }

  function previewCard(r, onSave) {
    const s = App.store.state.settings;
    return el('section', { class: 'card cand' },
      el('h2', null, r.name),
      el('div', { class: 'small muted' }, [r.g, r.c, r.t ? r.t + '分' : null, r.cost ? '約' + r.cost + '円' : null].filter(Boolean).join('・') +
        '　' + r.n[0] + 'kcal P' + r.n[1] + ' F' + r.n[2] + ' C' + r.n[3]),
      r.tags.length ? el('div', { class: 'chips', style: 'margin-top:6px' }, r.tags.map(t => el('span', { class: 'tag' }, t))) : null,
      App.recipeUtil.detail(r, s),
      el('div', { class: 'row', style: 'margin-top:10px' },
        el('button', { class: 'primary', onclick: onSave }, '保存する'),
        el('button', { onclick: () => { ui.preview = null; App.render(); } }, 'やめる'))
    );
  }

  function renderManual(root) {
    const f = {
      name: el('input', { type: 'text', placeholder: '料理名' }),
      url: el('input', { type: 'text', placeholder: '参考にした投稿などのリンク（任意）' }),
      ing: el('textarea', { rows: 6, placeholder: '材料を1行に1つ（例）\n豚こま切れ肉 150g\nキャベツ 100g\n卵 2個\n醤油 大さじ1' }),
      steps: el('textarea', { rows: 4, placeholder: '作り方を1行に1手順' }),
      t: el('input', { type: 'number', placeholder: '分' }), cost: el('input', { type: 'number', placeholder: '円' }),
      k: el('input', { type: 'number', placeholder: 'kcal' }), p: el('input', { type: 'number', placeholder: 'P(g)' }),
      fat: el('input', { type: 'number', placeholder: 'F(g)' }), c: el('input', { type: 'number', placeholder: 'C(g)' }),
      tags: el('input', { type: 'text', placeholder: '例：がっつり、時短' }),
    };
    let course = '主菜', genre = '和';
    const courseSel = el('select', { onchange: e => { course = e.target.value; } }, App.my.COURSES.map(c => el('option', { value: c }, c)));
    courseSel.value = course;
    const genreSel = el('select', { onchange: e => { genre = e.target.value; } }, App.my.GENRES.map(c => el('option', { value: c }, c)));
    genreSel.value = genre;
    root.appendChild(card('自分でレシピを追加',
      field('料理名', f.name),
      el('div', { class: 'grid2' }, field('区分', courseSel), field('ジャンル', genreSel)),
      field('材料（1人前）', f.ing),
      field('作り方', f.steps),
      el('div', { class: 'grid2' }, field('調理時間（分）', f.t), field('材料費（円）', f.cost)),
      el('div', { class: 'small muted' }, '栄養（分からなければ空欄でOK。APIキーがあればAIが推定します）'),
      el('div', { class: 'row', style: 'flex-wrap:nowrap; margin:4px 0 10px' }, f.k, f.p, f.fat, f.c),
      field('タグ（読点区切り）', f.tags),
      field('リンク', f.url),
      el('button', { class: 'primary', style: 'width:100%', disabled: ui.busy, onclick: async () => {
        const name = f.name.value.trim();
        if (!name) { alert('料理名を入れてください'); return; }
        const ing = App.my.parseIngredients(f.ing.value);
        let n = [f.k, f.p, f.fat, f.c].map(x => App.util.num(x.value));
        let o = {
          name, course, genre, time_min: App.util.num(f.t.value) || 0, cost_yen: App.util.num(f.cost.value) || 0,
          tags: f.tags.value.split(/[、,，\s]+/).filter(Boolean),
          ingredients: ing.map(([nm, q, u]) => ({ name: nm, qty: q, unit: u })),
          steps: f.steps.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean),
          kcal: n[0], protein_g: n[1], fat_g: n[2], carbs_g: n[3],
        };
        if (n[0] == null && App.ai.hasKey()) {
          ui.busy = true; ui.msg = 'AIが栄養を推定しています…'; App.render();
          try {
            const text = '料理名：' + name + '\n材料：\n' + f.ing.value + '\n作り方：\n' + f.steps.value;
            const r = await App.my.structure(f.url.value.trim(), text);
            o = Object.assign({}, o, { kcal: r.n[0], protein_g: r.n[1], fat_g: r.n[2], carbs_g: r.n[3], tools: r.tools, veg_style: r.style, protein_source: r.pr });
            if (!o.tags.length) o.tags = r.tags;
          } catch (e) { ui.busy = false; ui.msg = '❌ ' + e.message; App.render(); return; }
          ui.busy = false;
        } else if (n[0] == null) { alert('kcalを入れてください（APIキーがあればAIが推定します）'); return; }
        if (n[0] != null) {
          if (o.protein_g == null) o.protein_g = Math.round(n[0] * 0.2 / 4);
          if (o.fat_g == null) o.fat_g = Math.round(n[0] * 0.3 / 9);
          if (o.carbs_g == null) o.carbs_g = Math.round(n[0] * 0.5 / 4);
        }
        if (!o.tools) o.tools = ['pan'];
        App.my.add(App.my.fromAi(o, '手入力', f.url.value.trim()));
        ui.msg = '✅ 「' + name + '」をマイレシピに保存しました';
        App.render();
      } }, ui.busy ? '推定中…' : '保存する'),
      ui.msg ? el('div', { class: 'small', style: 'margin-top:6px' }, ui.msg) : null
    ));
  }

  function renderInvent(root) {
    const themeIn = el('input', { type: 'text', value: ui.theme, placeholder: '例：鶏むね肉で／レンジだけ／作り置き／流行りのバズレシピ（空欄でもOK）', oninput: e => { ui.theme = e.target.value; } });
    root.appendChild(card('AIに新しいレシピを考えてもらう',
      el('div', { class: 'small muted', style: 'margin-bottom:8px' }, 'まだアプリに無い料理をAIが考えます。気に入ったものを選んで保存してください。'),
      needKey(),
      field('テーマ・要望', themeIn),
      el('h3', null, '区分'),
      chips([{ id: 'all', label: 'おまかせ' }].concat(App.my.COURSES.map(c => ({ id: c, label: c }))), [ui.course], ids => { ui.course = ids[0]; App.render(); }),
      el('h3', null, '品数'),
      chips([{ id: 5, label: '5品' }, { id: 10, label: '10品' }], [ui.count], ids => { ui.count = ids[0]; App.render(); }),
      el('button', { class: 'primary', style: 'width:100%; margin-top:10px', disabled: ui.busy || !App.ai.hasKey(), onclick: async () => {
        ui.busy = true; ui.msg = 'AIが考えています…（20〜60秒）'; ui.invented = null; App.render();
        try {
          ui.invented = await App.my.invent(ui.theme.trim(), ui.count, ui.course);
          ui.pick = {}; ui.invented.forEach(r => { ui.pick[r.id] = true; });
          ui.msg = ui.invented.length ? '' : '新しい料理が出てきませんでした。テーマを変えて試してください。';
        } catch (e) { ui.msg = '❌ ' + e.message; }
        ui.busy = false; App.render();
      } }, ui.busy ? '考え中…' : '🤖 新しいレシピを考えてもらう'),
      ui.msg ? el('div', { class: 'small', style: 'margin-top:6px' }, ui.msg) : null
    ));
    if (ui.invented && ui.invented.length) {
      const s = App.store.state.settings;
      root.appendChild(card('AIが考えたレシピ（' + ui.invented.length + '品）',
        el('div', { class: 'small muted', style: 'margin-bottom:6px' }, '保存するものにチェック。料理名をタップすると材料と作り方が出ます。'),
        el('ul', { class: 'shoplist' }, ui.invented.map(r => el('li', { style: 'flex-direction:column; align-items:stretch' },
          el('label', { class: 'row', style: 'flex-wrap:nowrap' },
            el('input', { type: 'checkbox', checked: !!ui.pick[r.id], onchange: e => { ui.pick[r.id] = e.target.checked; } }),
            el('span', { class: 'grow' }, el('b', null, r.name), el('div', { class: 'small muted' }, r.c + '・' + r.g + '・' + r.n[0] + 'kcal P' + r.n[1] + (r.t ? '・' + r.t + '分' : '')))),
          el('details', null, el('summary', { class: 'small' }, '材料と作り方'), App.recipeUtil.detail(r, s))))),
        el('button', { class: 'primary', style: 'width:100%; margin-top:10px', onclick: () => {
          const sel = ui.invented.filter(r => ui.pick[r.id]);
          sel.forEach(r => App.my.add(r));
          ui.msg = '✅ ' + sel.length + '品をマイレシピに保存しました';
          ui.invented = null; App.render(); window.scrollTo(0, 0);
        } }, 'チェックしたものを保存')
      ));
    }
  }

  return { render, title: 'レシピを追加' };
})();
