// 献立エンジン（AIなし）：要望の読み取り・1日の残り計算・候補の組み立て
App.planner = (function () {
  const U = () => App.recipeUtil;
  const VEG_DAY_TARGET = 5; // 1日の野菜ポイント目安（≒野菜350g）

  // ---------- 共通 ----------
  function itemN(it) { return it.n.map(v => v * (it.qty || 1)); }
  function sumN(items) {
    const t = [0, 0, 0, 0];
    for (const it of items) itemN(it).forEach((v, i) => { t[i] += v; });
    return t.map(v => Math.round(v));
  }

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 野菜ポイント（料理1品あたり）
  function vegPoints(r) {
    if (r.src === 'o' || r.shop) {
      if ((r.tags || []).includes('野菜多め')) return 1.5;
      if (r.c === '副菜' && /サラダ|ソテー|ひじき|切り干し/.test(r.name)) return 1;
      return 0;
    }
    const s = App.store.state.settings;
    const all = s.vegOk.concat(s.vegNg).filter(v => !['大葉'].includes(v));
    let cnt = 0;
    for (const [name] of r.ing || []) if (all.some(v => name.includes(v))) cnt++;
    const base = Math.min(2, cnt * 0.6);
    return (r.c === '副菜' || r.c === '汁物') && cnt ? Math.max(1, base) : base;
  }

  function snapshot(r, qty) {
    return {
      src: r.shop ? 'o' : 'r', id: r.id, name: r.name, c: r.c, n: r.n.slice(), qty: qty || 1,
      cost: r.cost != null ? r.cost : (r.price != null ? r.price : 0), t: r.t || 0, veg: Math.round(vegPoints(r) * 10) / 10, shop: r.shop || null,
    };
  }

  function findById(src, id) {
    return (src === 'o' ? App.OUTSIDE : App.RECIPES).find(r => r.id === id);
  }

  // ---------- 1日の状況 ----------
  function dayStatus(dk) {
    const st = App.store;
    const T = App.nutrition.dayTargets(st.state, dk);
    const meals = (st.state.days[dk] && st.state.days[dk].meals) || {};
    const consumed = [0, 0, 0, 0];
    let veg = 0;
    for (const k of Object.keys(meals)) {
      sumN(meals[k].items).forEach((v, i) => { consumed[i] += v; });
      veg += meals[k].items.reduce((a, it) => a + (it.veg || 0) * (it.qty || 1), 0);
    }
    let slots = [];
    let target = null;
    if (!T.missing.length) {
      target = [T.kcal, T.p, T.f, T.c];
      const remaining = target.map((v, i) => v - consumed[i]);
      const openRatio = T.meals.filter(m => !meals[m.id]).reduce((a, m) => a + m.ratio, 0) || 1;
      slots = T.meals.map(m => ({
        ...m,
        logged: meals[m.id] || null,
        base: [m.kcal, m.p, m.f, m.c],
        target: meals[m.id] ? null : remaining.map(v => Math.max(0, Math.round(v * m.ratio / openRatio))),
      }));
    }
    const loggedRatio = slots.filter(s => s.logged).reduce((a, s) => a + s.ratio, 0);
    return {
      T, meals, consumed, target, slots, extra: meals.extra || null,
      veg: Math.round(veg * 10) / 10, vegTarget: VEG_DAY_TARGET,
      vegDeficit: VEG_DAY_TARGET * loggedRatio - veg,
    };
  }

  function logMeal(dk, slotId, items) {
    const st = App.store;
    const day = st.getDay(dk);
    const meals = Object.assign({}, day.meals || {});
    meals[slotId] = { items, at: new Date().toISOString() };
    st.setDay(dk, { meals });
  }
  function unlogMeal(dk, slotId) {
    const st = App.store;
    const day = st.getDay(dk);
    const meals = Object.assign({}, day.meals || {});
    delete meals[slotId];
    st.setDay(dk, { meals });
  }

  function recentIds(dk, days) {
    const ids = new Set();
    for (let i = 1; i <= days; i++) {
      const d = App.store.state.days[App.util.addDays(dk, -i)];
      if (!d || !d.meals) continue;
      for (const k of Object.keys(d.meals)) d.meals[k].items.forEach(it => ids.add(it.id));
    }
    return ids;
  }

  // ---------- 要望の読み取り ----------
  const EXTRA_KEYWORDS = [
    '豚', '鶏', '牛', '鮭', 'サバ', 'ぶり', 'タラ', 'エビ', 'ツナ', '卵', '豆腐', '納豆', 'チーズ', 'ひき肉',
    'カレー', '丼', 'パスタ', 'スパゲッティ', 'うどん', 'そば', 'ラーメン', '焼きそば', 'チャーハン', 'ハンバーグ',
    '唐揚げ', '生姜焼き', '味噌', 'キムチ', '照り焼き', '鍋', 'スープ', '味噌汁', 'サラダ', 'おにぎり', 'パン', 'トースト',
    '麺', '揚げ物', '炒め', '煮物', '和食', '洋食', '中華', '肉', '魚', 'トマト煮', 'とんかつ', 'オムライス', 'うずら',
    'あっさり', 'ガッツリ', '辛い', '甘辛', '簡単', 'レンジ', '炊飯器', 'お弁当', '弁当', '定食', 'ファミレス',
  ];
  const KEYWORD_SYN = {
    'から揚げ': '唐揚げ', 'からあげ': '唐揚げ', '揚げもの': '揚げ物', 'スパゲティ': 'スパゲッティ',
    'ぶた': '豚', 'とり': '鶏', 'さかな': '魚', 'たまご': '卵', 'ご飯もの': '丼', 'めん': '麺',
  };
  const EXCL_MAP = { '豚肉': '豚', '鶏肉': '鶏', '牛肉': '牛', '肉': ['豚', '鶏', '牛', 'ひき肉'], '魚': ['魚', '鮭', 'サバ', 'ぶり', 'タラ', 'ツナ', 'エビ', 'しらす', 'アジ', 'イワシ', 'カジキ', 'マグロ', 'サーモン', 'シーフード', 'あさり', '明太子'], 'たまご': '卵', '揚げ物': ['揚げ', 'カツ', 'かつ', '唐揚げ', '南蛮', 'かき揚げ', 'とり天'] };
  const SYN_EXTRA = { '揚げ物': ['揚げ', 'カツ', 'かつ', '南蛮', 'とり天'], '煮物': ['煮'], '鍋': ['鍋', 'スープ', '汁'], '弁当': ['弁当'], 'お弁当': ['弁当'], '甘辛': ['照り焼き', '甘辛', '生姜焼き', '甘酢'] };

  let keywordCache = null;
  function keywords() {
    if (keywordCache) return keywordCache;
    const set = new Set(EXTRA_KEYWORDS);
    App.RECIPES.concat(App.OUTSIDE).forEach(r => (r.tags || []).forEach(t => set.add(t)));
    Object.keys(App.recipeUtil.SYN).forEach(k => set.add(k));
    App.OUTSIDE.forEach(r => set.add(r.shop));
    const s = App.store.state.settings;
    s.vegOk.concat(s.vegNg).forEach(v => set.add(v));
    Object.keys(KEYWORD_SYN).forEach(k => set.add(k));
    keywordCache = Array.from(set).sort((a, b) => b.length - a.length);
    return keywordCache;
  }

  function parseRequest(text) {
    const out = { terms: [], excl: [], light: false, hearty: false, quick: false, mode: null, unknown: '' };
    if (!text) return out;
    let t = text.replace(/\s+/g, ' ');
    // 除外：「○○抜き」「○○なし」「○○以外」「○○はいらない」「○○を避けて」
    t = t.replace(/([^\s、,。]+?)(?:は|を)?(?:抜き|ぬき|抜いて|なし|無し|以外|いらない|嫌|避けて|避け|やめて|NG)/g, (m, w) => {
      // 「中華でピーマン」→ 除外は末尾の「ピーマン」、前の部分は要望として残す
      const k = keywords().find(x => w.endsWith(x));
      let ex, prefix;
      if (k) { ex = k; prefix = w.slice(0, w.length - k.length); }
      else { const parts = w.split(/で|と|、|,/); ex = parts.pop(); prefix = parts.join(' '); }
      if (ex) out.excl.push(KEYWORD_SYN[ex] || ex);
      return ' ' + prefix + ' ';
    });
    if (/軽め|軽く|少なめ|控えめ|あっさり目/.test(t)) out.light = true;
    if (/がっつり|ガッツリ|多め|大盛|しっかり|たくさん/.test(t)) out.hearty = true;
    if (/時短|簡単|すぐ|手軽|楽に|疲れ|面倒|めんどう|レンジ/.test(t)) out.quick = true;
    if (/コンビニ|外食|買う|買って|学食|牛丼屋|ファミレス|惣菜|チェーン/.test(t)) out.mode = 'out';
    if (/自炊|作る|作りたい|家で/.test(t)) out.mode = out.mode || 'home';
    // キーワード抽出（長いものから）
    let rest = t;
    for (const k of keywords()) {
      if (rest.includes(k)) {
        const norm = KEYWORD_SYN[k] || k;
        if (!out.terms.includes(norm)) out.terms.push(norm);
        rest = rest.split(k).join(' ');
      }
    }
    // 修飾語は検索語から外す
    out.terms = out.terms.filter(x => !['がっつり', 'ガッツリ', '簡単', '時短'].includes(x));
    out.unknown = rest.replace(/軽め|軽く|少なめ|控えめ|多め|大盛|しっかり|たくさん|すぐ|手軽|楽に|疲れた|疲れ|面倒|めんどう|自炊|作りたい|作る|家で|買って|買う|外食|から|ので|ため|ちょっと|少し|すごく|とても/g, '')
      .replace(/[、,。\s]|が|を|で|の|に|は|系|食べたい|気分|がいい|したい|にして|お願い|かな|もの|今日|とか|っぽい|感じ|な|い$/g, '').trim();
    return out;
  }

  function matchTerm(r, term) {
    if (U().match(r, term)) return true;
    const ex = SYN_EXTRA[term];
    if (!ex) return false;
    const hay = [r.name, ...((r.ing || []).map(i => i[0]))].join(' ');
    return ex.some(x => hay.includes(x));
  }

  function isExcluded(r, excl) {
    if (!excl.length) return false;
    const hay = [r.name, r.pr, r.shop, ...((r.ing || []).map(i => i[0]))].filter(Boolean).join(' ');
    return excl.some(e => {
      const m = EXCL_MAP[e];
      const list = Array.isArray(m) ? m : [m || e, e];
      return list.some(x => hay.includes(x));
    });
  }

  // ---------- 候補づくり ----------
  const SNACK_SLOTS = ['pre', 'post', 'snack'];

  function buildCtx(dk, slot, req, opts) {
    const st = App.store;
    const day = st.getDay(dk);
    const status = dayStatus(dk);
    const factor = opts.light ? 0.85 : opts.hearty ? 1.15 : 1;
    return {
      dk, slot, day, req,
      target: slot.target.map(v => v * factor),
      mode: opts.mode || 'any',
      quick: !!opts.quick || day.fatigue >= 5,
      light: !!opts.light, hearty: !!opts.hearty,
      terms: req.terms, excl: req.excl,
      vegNeed: status.vegDeficit > 0.5 || slot.id === 'dinner',
      recent: recentIds(dk, 2),
      settings: st.state.settings,
      seed: opts.seed || 1,
      isSnack: SNACK_SLOTS.includes(slot.id),
      prePractice: slot.id === 'pre' || (slot.id === 'breakfast' && /練習前/.test(slot.label)),
    };
  }

  function allowed(r, ctx) {
    if (isExcluded(r, ctx.excl)) return false;
    // 野菜以外の苦手なものを使う料理は出さない
    if (App.dislikeHits(r, ctx.settings.dislikes).length) return false;
    // 補食の主食はおにぎり・パンなど手軽なものだけ
    if (ctx.isSnack && r.c === '主食' && !(r.tags || []).some(t => ['補食向き', '持ち運び', '朝食', '練習前'].includes(t))) return false;
    if (!r.shop) {
      const s = ctx.settings;
      const veg = U().vegInfo(r, s);
      if (veg.ng.length) {
        if (s.vegChallenge === 1) return false;
        if (s.vegChallenge === 2 && r.style === 'plain') return false;
      }
      if (ctx.quick && r.t > 15) return false;
      // 持っていない調理器具が必要な料理は出さない
      const have = s.tools || ['pan', 'micro', 'rice'];
      if ((r.tools || []).some(t => !have.includes(t))) return false;
    }
    return true;
  }

  function dishScore(r, ctx) {
    const tags = U().tags(r);
    const has = t => tags.includes(t);
    let s = 0;
    for (const term of ctx.terms) if (matchTerm(r, term)) s += 3;
    const temp = ctx.day.temp;
    if (temp !== null && temp !== undefined) {
      if (temp >= 28) { if (has('冷たい') || has('さっぱり') || has('暑い日')) s += 1.5; if (has('温かい') || has('寒い日')) s -= 1; }
      if (temp <= 10) { if (has('温かい') || has('寒い日')) s += 1.5; if (has('冷たい')) s -= 1.5; }
    }
    const types = ctx.day.types || [];
    if (types.some(x => ['jump', 'sprint', 'meet'].includes(x)) && has('骨・腱')) s += 0.7;
    if (types.includes('weight') && has('高たんぱく')) s += 0.7;
    if (types.includes('meet') && (has('こってり'))) s -= 2;
    if (ctx.day.fatigue >= 4) { if (has('疲労回復') || has('消化良い')) s += 1; if (!r.shop && r.t <= 15) s += 0.7; }
    if (ctx.hearty) { if (has('がっつり')) s += 3; if (has('減量向き') || has('さっぱり')) s -= 1; }
    if (ctx.light && (has('さっぱり') || has('減量向き') || has('消化良い'))) s += 1;
    if (ctx.slot.id === 'breakfast') { if (has('朝食')) s += 1; if (has('こってり')) s -= 1.5; if (!r.shop && r.t > 20) s -= 1; }
    if (ctx.prePractice) { if (has('練習前') || has('消化良い')) s += 1; if (has('こってり')) s -= 2; }
    if (ctx.slot.id === 'post') { if (has('練習後')) s += 1; if (has('高たんぱく')) s += 0.5; }
    if (ctx.vegNeed) s += vegPoints(r) * 0.8;
    if (ctx.recent.has(r.id)) s -= 1.5;
    return s;
  }

  function structures(ctx) {
    if (ctx.isSnack) return [[['補食']], [['補食'], ['補食']], [['主食'], ['補食']], [['主食']]];
    return [
      [['一品'], ['副菜', '汁物']],
      [['一品'], ['副菜'], ['汁物']],
      [['主食'], ['主菜'], ['副菜', '汁物']],
      [['主食'], ['主菜'], ['副菜'], ['汁物']],
    ];
  }

  function weightedPick(list, rand) {
    if (!list.length) return null;
    const top = list.slice(0, 10);
    const ws = top.map(x => Math.exp(x.score * 0.6));
    let r = rand() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < top.length; i++) { r -= ws[i]; if (r <= 0) return top[i].r; }
    return top[top.length - 1].r;
  }

  function fit(items, ctx, scores) {
    const n = sumN(items.map(r => ({ n: r.n, qty: 1 })));
    const [tk, tp, tf, tc] = ctx.target;
    let f = 0;
    f -= Math.abs(n[0] - tk) / Math.max(tk, 100) * 9;
    f -= Math.abs(n[1] - tp) / Math.max(tp, 10) * 3.5;
    f -= Math.max(0, n[2] - tf) / Math.max(tf, 10) * 2;
    f -= Math.max(0, tc - n[3]) / Math.max(tc, 20) * 1.5;
    f += scores.reduce((a, b) => a + b, 0) * 0.7;
    const cost = items.reduce((a, r) => a + (r.shop ? 0 : (r.cost || 0)), 0);
    const budget = ctx.settings.budget || 600;
    if (cost > budget) f -= (cost - budget) / 100;
    const ids = new Set(items.map(r => r.id));
    if (ids.size < items.length) f -= 20;
    const cnt = c => items.filter(r => r.c === c).length;
    if (cnt('主食') > 1) f -= 10;
    if (cnt('汁物') > 1) f -= 6;
    if (cnt('一品') > 1) f -= 10;
    if (cnt('一品') && cnt('主食')) f -= 2;
    if (!ctx.isSnack && items.length > 4) f -= 3;
    return { f, n, cost };
  }

  function generate(dk, slot, req, opts) {
    const ctx = buildCtx(dk, slot, req, opts);
    const rand = rng(ctx.seed * 7919 + 13);
    const homePool = App.RECIPES.filter(r => allowed(r, ctx));
    const outPool = App.OUTSIDE.filter(r => allowed(r, ctx));
    const scoreOf = new Map();
    const rank = list => list.map(r => {
      if (!scoreOf.has(r.id)) scoreOf.set(r.id, dishScore(r, ctx) + rand() * 1.8);
      return { r, score: scoreOf.get(r.id) };
    }).sort((a, b) => b.score - a.score);

    // 外食はお店ごとにまとめる
    const shops = {};
    outPool.forEach(r => { (shops[r.shop] = shops[r.shop] || []).push(r); });
    const shopNames = Object.keys(shops);
    const shopScore = name => {
      let s = rank(shops[name]).slice(0, 3).reduce((a, x) => a + x.score, 0) / 3;
      if (ctx.terms.some(t => name.includes(t))) s += 6;
      return s;
    };
    const shopRanked = shopNames.map(n => ({ r: n, score: shopScore(n) })).sort((a, b) => b.score - a.score);

    const results = [];
    const structs = structures(ctx);
    for (let i = 0; i < 500; i++) {
      const useOut = ctx.mode === 'out' || (ctx.mode === 'any' && rand() < 0.35);
      let pool = homePool;
      if (useOut) {
        const shop = weightedPick(shopRanked, rand);
        if (!shop) continue;
        pool = shops[shop];
      }
      const st = structs[Math.floor(rand() * structs.length)];
      const items = [];
      let ok = true;
      for (const courses of st) {
        const cands = rank(pool.filter(r => courses.includes(r.c) && !items.includes(r)));
        const pick = weightedPick(cands, rand);
        if (!pick) {
          // 一品が無い店などは主食＋主菜で代用
          if (courses.includes('一品')) { ok = false; break; }
          continue;
        }
        items.push(pick);
      }
      if (!ok || !items.length) continue;
      const sc = r => scoreOf.has(r.id) ? scoreOf.get(r.id) : dishScore(r, ctx);
      const fitOf = list => fit(list, ctx, list.map(sc)).f;
      // ご飯などの主食は量の違うものに入れ替えてカロリーを合わせる
      const si = items.findIndex(r => r.c === '主食');
      if (si >= 0) {
        let best = items[si], bestF = fitOf(items);
        for (const alt of pool.filter(r => r.c === '主食' && r !== items[si] && !items.includes(r))) {
          const trial = items.slice(); trial[si] = alt;
          const fx = fitOf(trial);
          if (fx > bestF) { bestF = fx; best = alt; }
        }
        items[si] = best;
      }
      // まだ大きく足りなければ1品追加（品数が多すぎない範囲で）
      const n0 = sumN(items.map(r => ({ n: r.n })))[0];
      const maxItems = ctx.isSnack ? 3 : 4;
      if (n0 < ctx.target[0] * 0.8 && items.length < maxItems) {
        const has = c => items.some(r => r.c === c);
        const addCourses = ctx.isSnack ? ['補食', '主食'] : ['副菜', '補食'].concat(has('主食') || has('一品') ? [] : ['主食']).concat(has('汁物') ? [] : ['汁物']);
        const adds = pool.filter(r => addCourses.includes(r.c) && !items.includes(r));
        let best = null, bestF = fitOf(items);
        for (const a of adds) {
          const fx = fitOf(items.concat(a));
          if (fx > bestF) { bestF = fx; best = a; }
        }
        if (best) items.push(best);
      }
      const fx = fit(items, ctx, items.map(sc));
      results.push({ items, ...fx });
    }
    results.sort((a, b) => b.f - a.f);
    // 中身が違う3案を選ぶ（食事は中心の料理も違うものに）
    const picked = [], cores = new Set(), sets = new Set();
    for (const res of results) {
      const key = res.items.map(r => r.id).sort().join(',');
      if (sets.has(key)) continue;
      const coreItem = res.items.find(r => ['一品', '主菜'].includes(r.c)) || res.items.find(r => r.c === '補食') || res.items[0];
      const core = coreItem.id;
      if (cores.has(core)) continue;
      if (opts.avoid && opts.avoid.includes(core)) continue;
      cores.add(core); sets.add(key);
      picked.push(res);
      if (picked.length >= 3) break;
    }
    return { ctx, candidates: picked.map(p => toCandidate(p.items, ctx)) };
  }

  function toCandidate(items, ctx) {
    const snaps = items.map(r => snapshot(r));
    const total = sumN(snaps);
    const cooked = items.filter(r => !r.shop && r.t > 0);
    const time = cooked.length ? Math.max(...cooked.map(r => r.t)) + (cooked.length - 1) * 5 : 0;
    const cost = snaps.reduce((a, it) => a + (it.cost || 0), 0);
    return { items: snaps, total, cost, time, reasons: reasons(items, ctx), isOut: items.some(r => r.shop) };
  }

  function reasons(items, ctx) {
    const out = [];
    const tags = new Set(items.flatMap(r => U().tags(r)));
    const matched = ctx.terms.filter(t => items.some(r => matchTerm(r, t)));
    if (matched.length) out.push('要望：' + matched.join('・'));
    const temp = ctx.day.temp;
    if (temp >= 28 && (tags.has('冷たい') || tags.has('さっぱり'))) out.push('暑い日向き');
    if (temp !== null && temp <= 10 && (tags.has('温かい') || tags.has('寒い日'))) out.push('寒い日向き');
    if (tags.has('骨・腱')) out.push('骨・腱ケア');
    if (ctx.day.fatigue >= 4 && (tags.has('疲労回復') || tags.has('消化良い'))) out.push('疲労回復');
    const veg = items.reduce((a, r) => a + vegPoints(r), 0);
    if (veg >= 2) out.push('野菜しっかり');
    return out;
  }

  // 1品だけ入れ替え
  function swapItem(cand, idx, ctx, shownIds) {
    const cur = cand.items[idx];
    const curR = findById(cur.src, cur.id);
    const others = cand.items.filter((_, i) => i !== idx).map(it => findById(it.src, it.id)).filter(Boolean);
    let pool = cur.src === 'o' ? App.OUTSIDE.filter(r => r.shop === curR.shop) : App.RECIPES;
    pool = pool.filter(r => r.c === cur.c && allowed(r, ctx) && !shownIds.has(r.id) && !others.includes(r));
    if (!pool.length) return null;
    let best = null, bestF = -Infinity;
    for (const r of pool) {
      const items = others.concat(r);
      const fx = fit(items, ctx, items.map(x => dishScore(x, ctx))).f;
      if (fx > bestF) { bestF = fx; best = r; }
    }
    const items = cand.items.map(it => findById(it.src, it.id));
    items[idx] = best;
    return toCandidate(items, ctx);
  }

  // ---------- 食べたものの読み取り（記録用） ----------
  function searchFoods(q, limit) {
    const all = App.OUTSIDE.concat(App.RECIPES);
    if (!q) return [];
    return all.filter(r => U().match(r, q)).slice(0, limit || 30);
  }

  function parseEaten(text) {
    const parts = text.split(/[、,，\n]|と(?=[^\s])/).map(x => x.trim()).filter(Boolean);
    const found = [], missed = [];
    const all = App.OUTSIDE.concat(App.RECIPES);
    for (const p of parts) {
      let qty = 1, name = p;
      const m = p.match(/(.+?)\s*([0-9０-９]+(?:\.[0-9]+)?)\s*(個|本|杯|枚|つ|皿|パック|切れ|人前)?$/);
      if (m) { name = m[1]; qty = Number(m[2].replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0))) || 1; }
      name = name.replace(/(を|の)$/, '').trim();
      const cands = all.filter(r => r.name.includes(name));
      // 「サラダチキン」→「サラダチキン（プレーン）」のように、名前の先頭が一致するものを優先
      const head = r => r.name === name || r.name.startsWith(name + '（') ? 0 : r.name.startsWith(name) ? 1 : 2;
      let best = cands.sort((a, b) => head(a) - head(b) || a.name.length - b.name.length)[0];
      if (!best) {
        // 部分一致：入力の2文字以上の断片を含むもの
        const scored = all.map(r => {
          let sc = 0;
          for (let len = Math.min(6, name.length); len >= 2; len--) {
            for (let i = 0; i + len <= name.length; i++) if (r.name.includes(name.substr(i, len))) { sc = Math.max(sc, len); }
          }
          return { r, sc };
        }).filter(x => x.sc >= 2).sort((a, b) => b.sc - a.sc || a.r.name.length - b.r.name.length);
        best = scored[0] && scored[0].r;
      }
      if (best) found.push(snapshot(best, qty));
      else missed.push(p);
    }
    return { found, missed };
  }

  function resetKeywords() { keywordCache = null; }

  return { resetKeywords, sumN, itemN, dayStatus, logMeal, unlogMeal, parseRequest, generate, swapItem, searchFoods, parseEaten, snapshot, findById, vegPoints, buildCtx };
})();
