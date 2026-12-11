// 記録画面：体組成の入力・グラフ・一覧
App.views = App.views || {};
App.views.record = (function () {
  const { el, chips, card, field } = App.ui;
  let metric = 'weight';
  let period = 90;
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
        return field(m.label + '（' + m.unit + '）', inputs[m.id]);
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
    const from = period ? App.util.addDays(App.util.today(), -period) : '0000-00-00';
    const pts = st.state.body
      .filter(r => r.date >= from)
      .map(r => ({ x: App.util.parseDate(r.date).getTime(), y: metric === 'lbm' ? round1(App.nutrition.leanMass(r)) : r[metric] }))
      .filter(p => p.y !== null && p.y !== undefined);

    root.appendChild(card('推移',
      chips(metricOptions, [metric], ids => { metric = ids[0]; App.render(); }),
      el('div', { style: 'margin:8px 0' },
        chips([{ id: 30, label: '1か月' }, { id: 90, label: '3か月' }, { id: 365, label: '1年' }, { id: 0, label: '全部' }],
          [period], ids => { period = ids[0]; App.render(); })
      ),
      App.ui.lineChart(pts, { unit: def.unit }),
      pts.length >= 2 ? el('div', { class: 'small muted center' },
        def.label + '：' + pts[0].y + ' → ' + pts[pts.length - 1].y + ' ' + def.unit +
        '（' + signed(round1(pts[pts.length - 1].y - pts[0].y)) + '）') : null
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
