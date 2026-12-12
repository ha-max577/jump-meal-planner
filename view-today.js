// 今日の画面：練習・疲労・気温の入力と、その日の目標栄養
App.views = App.views || {};
App.views.today = (function () {
  const { el, chips, seg, card } = App.ui;

  function render(root) {
    const st = App.store;
    if (!App.curDate) App.curDate = App.util.today();
    const dk = App.curDate;
    const day = st.getDay(dk);
    const T = App.nutrition.dayTargets(st.state, dk);
    const rerender = () => App.render();

    // 日付切替
    root.appendChild(el('div', { class: 'datebar' },
      el('button', { onclick: () => { App.curDate = App.util.addDays(dk, -1); rerender(); } }, '◀'),
      el('div', { class: 'center' },
        el('div', { class: 'd' }, App.util.fmtDate(dk)),
        dk !== App.util.today()
          ? el('button', { class: 'link small', onclick: () => { App.curDate = App.util.today(); rerender(); } }, '今日に戻る')
          : el('div', { class: 'small muted' }, '今日')
      ),
      el('button', { onclick: () => { App.curDate = App.util.addDays(dk, 1); rerender(); } }, '▶')
    ));

    // 練習入力
    root.appendChild(card('練習と体調',
      el('h3', { style: 'margin-top:0' }, '練習内容（複数選択可）'),
      chips(App.PRACTICE_TYPES, day.types, ids => { st.setDay(dk, { types: ids }); rerender(); },
        { multi: true, exclusive: 'off', fallback: 'off' }),
      day.types.length ? null : el('div', { class: 'small', style: 'color:var(--ng); margin-top:4px' },
        '練習内容が未設定のため、オフとして計算しています。上から選ぶか、', el('a', { href: '#settings' }, '設定でいつもの練習スケジュール'), 'を入れてください。'),
      el('div', { class: 'grid2', style: 'margin-top:10px' },
        App.ui.field('練習開始', App.util.timeInput(day.start, day.types.length === 1 && day.types[0] === 'off',
          t => { st.setDay(dk, { start: t }); rerender(); })),
        App.ui.field('最高気温（℃）', el('div', { class: 'row', style: 'flex-wrap:nowrap' },
          el('input', {
            type: 'number', step: 1, value: day.temp == null ? '' : day.temp, placeholder: '--',
            onchange: e => { st.setDay(dk, { temp: App.util.num(e.target.value) }); rerender(); },
          }),
          el('button', { title: '現在地の予報を取得', onclick: () => fetchWeather(dk) }, '📍')
        ))
      ),
      el('h3', null, '疲労感：' + App.FATIGUE_LABELS[day.fatigue]),
      seg([1, 2, 3, 4, 5].map(v => ({ v, label: String(v) })), day.fatigue, v => { st.setDay(dk, { fatigue: v }); rerender(); }),
      el('div', { class: 'small muted', style: 'margin-top:4px' }, '1：とても元気 〜 5：かなり疲れた')
    ));

    // 目標
    if (T.missing.length) {
      root.appendChild(card('今日の目標',
        el('div', { class: 'notice' },
          '目標を計算するには次のデータが必要です：', el('br'),
          T.missing.join('、'), el('br'),
          el('a', { href: '#record' }, '→ 体組成タブで入力'), '　',
          el('a', { href: '#settings' }, '→ 設定タブで身長・生年月日を入力')
        )
      ));
      return;
    }

    root.appendChild(card('今日の目標',
      el('div', { class: 'row between' },
        el('div', { class: 'big' }, T.kcal.toLocaleString(), el('small', null, 'kcal')),
        el('div', { class: 'small muted', style: 'text-align:right' },
          T.phase.label + '・' + T.policy.label, el('br'),
          '活動係数 ' + T.act.pal.toFixed(2)
        )
      ),
      el('div', { class: 'macros' },
        macro('p', 'たんぱく質', T.p, T.proteinPerKg),
        macro('f', '脂質', T.f, null, Math.round(T.f * 9 / T.kcal * 100)),
        macro('c', '炭水化物', T.c, T.carbPerKg)
      ),
      el('details', { style: 'margin-top:10px' },
        el('summary', { class: 'small muted' }, '計算の内訳'),
        el('div', { style: 'margin-top:6px' },
          kv('基礎代謝（' + T.bmr.source + '）', T.bmr.used + ' kcal'),
          T.bmr.lbm ? kv('除脂肪体重', T.bmr.lbm.toFixed(1) + ' kg') : null,
          kv('× 活動係数', T.act.pal.toFixed(2)),
          kv('＋ 時期の調整（' + T.policy.label + '）', (T.adj >= 0 ? '+' : '') + T.adj + ' kcal'),
          kv('体重（' + T.dates.weight + '）', T.vals.weight + ' kg'),
          T.bmr.jiss && T.bmr.scale ? kv('参考：JISS式 / 体組成計', T.bmr.jiss + ' / ' + T.bmr.scale + ' kcal') : null
        )
      )
    ));

    root.appendChild(card('食事ごとの目安',
      el('div', { class: 'tbl-wrap' },
        el('table', { class: 'tbl' },
          el('thead', null, el('tr', null, el('th', null, ''), el('th', null, 'kcal'), el('th', null, 'P'), el('th', null, 'F'), el('th', null, 'C'))),
          el('tbody', null, T.meals.map(m => el('tr', null,
            el('td', null, m.label), el('td', null, m.kcal), el('td', null, m.p + 'g'), el('td', null, m.f + 'g'), el('td', null, m.c + 'g')
          )))
        )
      ),
      el('div', { style: 'margin-top:8px' }, el('a', { href: '#consult' }, '🍚 献立タブで食事ごとに相談する →'))
    ));

    root.appendChild(card('今日のポイント',
      el('ul', { class: 'points' }, T.points.map(p => el('li', null, p)))
    ));
  }

  function macro(cls, label, g, perKg, pct) {
    return el('div', { class: 'macro ' + cls },
      el('div', { class: 'k' }, label),
      el('div', { class: 'v' }, g, el('span', { class: 'small' }, ' g')),
      el('div', { class: 's' }, perKg ? perKg.toFixed(1) + ' g/kg' : pct + '% (エネルギー比)')
    );
  }

  function kv(k, v) {
    return el('div', { class: 'kv' }, el('span', { class: 'k' }, k), el('span', null, v));
  }

  function fetchWeather(dk) {
    if (!navigator.geolocation) { alert('この端末では位置情報が使えません。気温を手入力してください。'); return; }
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude, longitude } = pos.coords;
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + latitude.toFixed(2) +
        '&longitude=' + longitude.toFixed(2) +
        '&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo&start_date=' + dk + '&end_date=' + dk;
      fetch(url).then(r => r.json()).then(j => {
        if (!j.daily) throw new Error(j.reason || '予報が取得できませんでした');
        App.store.setDay(dk, {
          temp: Math.round(j.daily.temperature_2m_max[0]),
          tempMin: Math.round(j.daily.temperature_2m_min[0]),
        });
        App.render();
      }).catch(e => alert('気温の取得に失敗しました：' + e.message));
    }, err => alert('位置情報を取得できませんでした（' + err.message + '）。気温を手入力してください。'),
    { timeout: 10000, maximumAge: 3600000 });
  }

  return { render, title: 'ホーム' };
})();
