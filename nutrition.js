// 栄養目標の計算
App.nutrition = (function () {
  const typeById = id => App.PRACTICE_TYPES.find(t => t.id === id);

  function age(birth, dateKey) {
    if (!birth) return null;
    const b = App.util.parseDate(birth), d = App.util.parseDate(dateKey);
    let a = d.getFullYear() - b.getFullYear();
    if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) a--;
    return a;
  }

  // dateKey 以前の記録から、項目ごとに最新の値を集める
  function latestBody(body, dateKey) {
    const vals = {}, dates = {};
    for (const r of body) {
      if (r.date > dateKey) continue;
      for (const m of App.BODY_METRICS) {
        if (r[m.id] !== null && r[m.id] !== undefined) { vals[m.id] = r[m.id]; dates[m.id] = r.date; }
      }
    }
    return { vals, dates };
  }

  function leanMass(v) {
    if (!v.weight) return null;
    if (v.fatMass) return v.weight - v.fatMass;
    if (v.fatPct) return v.weight * (1 - v.fatPct / 100);
    return null;
  }

  // 基礎代謝: JISS式 / 体組成計 / 国立健康・栄養研究所の式
  function bmr(settings, v, dateKey) {
    const lbm = leanMass(v);
    const jiss = lbm ? Math.round(lbm * 28.5) : null;
    const scale = v.bmr || null;
    let formula = null;
    const a = age(settings.birth, dateKey), h = App.util.num(settings.height);
    if (v.weight && a && h) {
      const k = settings.sex === 'female' ? 0.9708 : 0.4235;
      formula = Math.round((0.0481 * v.weight + 0.0234 * h - 0.0138 * a - k) * 1000 / 4.186);
    }
    let used = null, source = null;
    if (settings.bmrSource === 'scale' && scale) { used = scale; source = '体組成計'; }
    else if (jiss) { used = jiss; source = 'JISS式'; }
    else if (scale) { used = scale; source = '体組成計'; }
    else if (formula) { used = formula; source = '推定式'; }
    return { lbm, jiss, scale, formula, used, source };
  }

  function activity(types) {
    const list = (types && types.length ? types : ['off']).map(typeById).filter(Boolean);
    const maxPal = Math.max(...list.map(t => t.pal));
    const maxCarb = Math.max(...list.map(t => t.carb));
    const extra = list.length - 1;
    return {
      pal: Math.min(2.4, maxPal + 0.05 * extra),
      carb: Math.min(9, maxCarb + 0.5 * extra),
      isOff: list.every(t => t.id === 'off'),
    };
  }

  // 食事の配分（練習の時間帯で変える）
  function mealPlan(day, isOff) {
    if (isOff || !day.start) {
      return [
        { id: 'breakfast', label: '朝食', ratio: 0.30 },
        { id: 'lunch',     label: '昼食', ratio: 0.30 },
        { id: 'snack',     label: '間食', ratio: 0.05 },
        { id: 'dinner',    label: '夕食', ratio: 0.35 },
      ];
    }
    const hour = Number(day.start.split(':')[0]);
    if (hour < 12) {
      return [
        { id: 'breakfast', label: '朝食（練習前）',  ratio: 0.20 },
        { id: 'post',      label: '補食（練習後）',  ratio: 0.15 },
        { id: 'lunch',     label: '昼食',           ratio: 0.30 },
        { id: 'dinner',    label: '夕食',           ratio: 0.35 },
      ];
    }
    return [
      { id: 'breakfast', label: '朝食',             ratio: 0.25 },
      { id: 'lunch',     label: '昼食',             ratio: 0.25 },
      { id: 'pre',       label: '補食（練習前）',   ratio: 0.15 },
      { id: 'dinner',    label: '夕食（練習後）',   ratio: 0.35 },
    ];
  }

  function dayTargets(state, dateKey) {
    const s = state.settings;
    const day = App.store.getDay(dateKey);
    const { vals, dates } = latestBody(state.body, dateKey);
    const b = bmr(s, vals, dateKey);
    const act = activity(day.types);
    const policyId = s.phasePolicy[s.phase] || 'keep';
    const policy = App.POLICIES.find(p => p.id === policyId);
    const adj = Number(s.adjKcal[policyId]) || 0;
    const missing = [];
    if (!vals.weight) missing.push('体重');
    if (!b.used) missing.push('基礎代謝の計算に必要なデータ（体脂肪量・体脂肪率、または身長と生年月日）');

    const res = {
      day, vals, dates, bmr: b, act, policy, adj, missing,
      phase: App.PHASES.find(p => p.id === s.phase),
      kcal: null, p: null, f: null, c: null, meals: [], points: [],
    };
    if (missing.length) return res;

    const w = vals.weight;
    const kcal = Math.round(b.used * act.pal + adj);
    let carbPerKg = act.carb + (day.fatigue >= 4 ? 0.5 : 0);
    const p = Math.round(w * policy.protein);
    let c = Math.round(w * carbPerKg);
    let f = Math.round((kcal - p * 4 - c * 4) / 9);
    // 脂質はエネルギーの20〜30%に収める
    const fMin = Math.round(kcal * 0.20 / 9), fMax = Math.round(kcal * 0.30 / 9);
    if (f < fMin) { f = fMin; c = Math.round((kcal - p * 4 - f * 9) / 4); }
    if (f > fMax) { f = fMax; c = Math.round((kcal - p * 4 - f * 9) / 4); }
    carbPerKg = c / w;
    Object.assign(res, { kcal, p, f, c, carbPerKg, proteinPerKg: p / w });

    res.meals = mealPlan(day, act.isOff).map(m => ({
      ...m,
      kcal: Math.round(kcal * m.ratio),
      p: Math.round(p * m.ratio),
      f: Math.round(f * m.ratio),
      c: Math.round(c * m.ratio),
    }));
    res.points = points(day, act, policyId, s);
    return res;
  }

  function points(day, act, policyId, s) {
    const t = day.types || [];
    const pts = [];
    if (t.some(x => ['jump', 'sprint', 'meet'].includes(x))) {
      const ev = App.event();
      pts.push((ev ? ev.label + '：' + ev.focus + 'を意識。' : '踏切・着地の衝撃に備えて、骨・腱のケアを意識。') +
        '食材の例：カルシウム（乳製品・小魚）、ビタミンD（鮭・きのこ）、ビタミンC＋コラーゲン（鶏手羽・ゼラチン＋果物）。');
    }
    if (t.includes('weight')) pts.push('ウエイトの日は筋肉の合成を優先。毎食たんぱく質20〜30g、練習後はなるべく早く糖質＋たんぱく質。');
    if (t.includes('endurance')) pts.push('持久系の日はグリコーゲンを多く使うので、主食をしっかり。');
    if (t.includes('meet')) pts.push('試合の日は消化の良い糖質中心。脂っこいもの・食物繊維の多いもの・生ものは控えめに。');
    if (act.isOff) pts.push('オフの日は量を少し控えめにして回復を優先。たんぱく質は普段どおり確保。');
    if (day.start && !act.isOff) {
      pts.push('練習開始（' + day.start + '）の3〜4時間前までに食事、1時間前ならおにぎり・バナナなど消化の良い補食。');
    }
    if (day.fatigue >= 4) pts.push('疲れている日は糖質を多めに。ビタミンB1（豚肉・玄米）で回復を助け、消化の良い・手間の少ない料理を選ぶ。');
    if (day.temp !== null && day.temp !== undefined) {
      if (day.temp >= 28) pts.push('暑い日：冷たい麺・さっぱり系がおすすめ。こまめな水分と塩分（味噌汁・梅干し）も。');
      else if (day.temp <= 10) pts.push('寒い日：鍋・スープなど温かい料理で体を冷やさない。汁物に野菜を入れると食べやすい。');
    }
    if (policyId === 'cut') pts.push('減量中：主食を極端に減らさず、脂質（揚げ物・脂身）を減らして調整。');
    if (policyId === 'gain') pts.push('増量中：1回の量を増やしにくければ補食を1回増やす。');
    if (s.vegNg.length && s.vegChallenge >= 2) pts.push('苦手な野菜は、ハンバーグ・カレー・餃子などに刻んで混ぜ込むと食べやすい。');
    return pts;
  }

  return { age, latestBody, leanMass, bmr, activity, dayTargets };
})();
