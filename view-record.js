// 記録画面：体組成の入力・グラフ・一覧
App.views = App.views || {};
App.views.record = (function () {
  const { el, chips, card, field } = App.ui;
  let metric = 'weight';
  let period = 90;
  let view = 'trend'; // trend: 推移 / year: 年ごとの比較

  // グラフの点をタップしたときに出す、その日の全項目
  function recordInfo(r) {
    const lines = [r.date.replace(/-/g, '/') + ' の記録'];
    for (const m of App.BODY_METRICS) if (r[m.id] != null) lines.push(m.label + '：' + r[m.id] + ' ' + m.unit);
    const lbm = App.nutrition.leanMass(r);
    if (lbm) lines.push('除脂肪体重：' + lbm.toFixed(1) + ' kg');
    return lines;
  }
  let formDate = null;

  function render(root) {
    const st = App.store;
    if (!formDate) formDate = App.util.today();
    const existing = st.state.body.find(r => r.date === formDate) || {};
    const latest = App.nutrition.latestBody(st.state.body, '9999-12-31').vals;
    const inputs = {};

    // 入力フォーム
    root.appendChild(card('体組成を記録',
      field('日付', el('input', {
        type: 'date', value: formDate,
        onchange: e => { formDate = e.target.value || App.util.today(); App.render(); },
      })),
      el('div', { class: 'grid2' }, App.BODY_METRICS.map(m => {
        inputs[m.id] = el('input', {
          type: 'number', step: m.step, inputmode: 'decimal',
          value: existing[m.id] == null ? '' : existing[m.id],
          placeholder: latest[m.id] !== undefined ? '前回 ' + latest[m.id] : '',
        });
        const f = field(m.label + '（' + m.unit + '）', inputs[m.id]);
        if (m.id === 'fatPct') f.appendChild(el('div', { class: 'field-note' }, '※体脂肪量と体脂肪率はどちらか一方の入力で大丈夫です（もう一方は体重から自動で計算します）'));
        return f;
      })),
      el('div', { class: 'row between' },
        el('span', { class: 'small muted' }, existing.date ? 'この日の記録を上書きします' : ''),
        el('button', {
          class: 'primary', onclick: () => {
            const rec = { date: formDate };
            let any = false;
            for (const m of App.BODY_METRICS) {
              rec[m.id] = App.util.num(inputs[m.id].value);
              if (rec[m.id] !== null) any = true;
            }
            if (!any) { alert('どれか1つ以上入力してください'); return; }
            // 体脂肪量と体脂肪率の片方だけなら、もう片方を補完
            if (rec.weight && rec.fatPct !== null && rec.fatMass === null) rec.fatMass = Math.round(rec.weight * rec.fatPct) / 100;
            if (rec.weight && rec.fatMass !== null && rec.fatPct === null) rec.fatPct = Math.round(rec.fatMass / rec.weight * 1000) / 10;
            st.upsertBody(rec);
            App.render();
          },
        }, '保存')
      )
    ));

    // 現在の値
    const v = latest;
    const lbm = App.nutrition.leanMass(v);
    if (v.weight) {
      root.appendChild(card('最新の値',
        App.BODY_METRICS.filter(m => v[m.id] !== undefined).map(m =>
          el('div', { class: 'kv' }, el('span', { class: 'k' }, m.label), el('span', null, v[m.id] + ' ' + m.unit))
        ),
        lbm ? el('div', { class: 'kv' }, el('span', { class: 'k' }, '除脂肪体重（計算）'), el('span', null, lbm.toFixed(1) + ' kg')) : null,
        lbm ? el('div', { class: 'kv' }, el('span', { class: 'k' }, '基礎代謝 JISS式（計算）'), el('span', null, Math.round(lbm * 28.5) + ' kcal')) : null
      ));
    }

    // グラフ
    const metricDef = App.BODY_METRICS.find(m => m.id === metric);
    const metricOptions = App.BODY_METRICS.concat([{ id: 'lbm', label: '除脂肪体重', unit: 'kg' }]);
    const def = metricOptions.find(m => m.id === metric) || metricDef;
    const valOf = r => metric === 'lbm' ? round1(App.nutrition.leanMass(r)) : r[metric];
    let chartEl, summary = null;

    if (view === 'trend') {
      const from = period ? App.util.addDays(App.util.today(), -period) : '0000-00-00';
      const pts = st.state.body
        .filter(r => r.date >= from)
        .map(r => ({ x: App.util.parseDate(r.date).getTime(), y: valOf(r), info: recordInfo(r) }))
        .filter(p => p.y !== null && p.y !== undefined);
      chartEl = App.ui.chart({ series: [{ name: def.label, slot: 1, points: pts }], xMode: 'time', unit: def.unit, label: def.label + 'の推移' });
      if (pts.length >= 2) summary = def.label + '：' + pts[0].y + ' → ' + pts[pts.length - 1].y + ' ' + def.unit +
        '（' + signed(round1(pts[pts.length - 1].y - pts[0].y)) + '）';
    } else {
      // 年ごとの比較：月ごとの平均を年別の線で重ねる（直近5年）
      const byYear = {};
      for (const r of st.state.body) {
        const y = valOf(r);
        if (y === null || y === undefined) continue;
        const [yy, mm] = r.date.split('-').map(Number);
        const ym = (byYear[yy] = byYear[yy] || {});
        (ym[mm] = ym[mm] || []).push(y);
      }
      const years = Object.keys(byYear).map(Number).sort().slice(-5);
      const series = years.map((yy, i) => ({
        name: yy + '年', slot: i + 1,
        points: Object.keys(byYear[yy]).map(Number).sort((a, b) => a - b).map(mm => {
          const vals = byYear[yy][mm];
          const avg = round1(vals.reduce((a, b) => a + b, 0) / vals.length);
          return {
            x: mm, y: avg,
            info: [yy + '年' + mm + '月の' + def.label, '平均 ' + avg + ' ' + def.unit + '（' + vals.length + '回測定）',
              vals.length > 1 ? '最小 ' + Math.min(...vals) + ' / 最大 ' + Math.max(...vals) + ' ' + def.unit : null].filter(Boolean),
          };
        }),
      }));
      chartEl = App.ui.chart({ series, xMode: 'month', unit: def.unit, label: def.label + 'の年ごとの比較' });
      if (years.length < 2) summary = '記録が2年分以上になると、同じ月どうしで比べられます。';
    }

    root.appendChild(card('グラフ',
      chips([{ id: 'trend', label: '推移' }, { id: 'year', label: '年ごとの比較（同じ月）' }], [view], ids => { view = ids[0]; App.render(); }),
      el('div', { style: 'margin:8px 0' }, chips(metricOptions, [metric], ids => { metric = ids[0]; App.render(); })),
      view === 'trend' ? el('div', { style: 'margin:8px 0' },
        chips([{ id: 30, label: '1か月' }, { id: 90, label: '3か月' }, { id: 365, label: '1年' }, { id: 0, label: '全部' }],
          [period], ids => { period = ids[0]; App.render(); })
      ) : null,
      chartEl,
      summary ? el('div', { class: 'small muted center', style: 'margin-top:6px' }, summary) : null
    ));

    // 一覧
    const list = st.state.body.slice().reverse();
    root.appendChild(card('記録一覧',
      list.length ? el('div', { class: 'tbl-wrap' },
        el('table', { class: 'tbl' },
          el('thead', null, el('tr', null, el('th', null, '日付'),
            App.BODY_METRICS.map(m => el('th', null, m.label)), el('th', null, ''))),
          el('tbody', null, list.map(r => el('tr', null,
            el('td', null, el('button', { class: 'link', onclick: () => { formDate = r.date; App.render(); window.scrollTo(0, 0); } }, r.date.slice(5).replace('-', '/'))),
            App.BODY_METRICS.map(m => el('td', null, r[m.id] == null ? '-' : r[m.id])),
            el('td', null, el('button', {
              class: 'link danger', onclick: () => {
                if (confirm(r.date + ' の記録を削除しますか？')) { st.deleteBody(r.date); App.render(); }
              },
            }, '削除'))
          )))
        )
      ) : el('div', { class: 'empty' }, 'まだ記録がありません')
    ));
  }

  function round1(n) { return n === null || n === undefined ? null : Math.round(n * 10) / 10; }
  function signed(n) { return (n > 0 ? '+' : '') + n; }

  return { render, title: '体組成' };
})();
