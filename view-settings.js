// 設定画面
App.views = App.views || {};
App.views.settings = (function () {
  const { el, chips, seg, card, field } = App.ui;

  function render(root) {
    const st = App.store;
    const s = st.state.settings;
    const save = () => { st.save(); App.render(); };

    // プロフィール
    root.appendChild(card('プロフィール',
      field('性別', seg([{ v: 'male', label: '男性' }, { v: 'female', label: '女性' }], s.sex, v => { s.sex = v; save(); })),
      el('div', { class: 'grid2' },
        field('生年月日', el('input', { type: 'date', value: s.birth, onchange: e => { s.birth = e.target.value; save(); } })),
        field('身長（cm）', el('input', { type: 'number', step: 0.1, value: s.height, onchange: e => { s.height = e.target.value; save(); } }))
      ),
      el('div', { class: 'small muted' }, '体重などは「体組成」タブで入力します。')
    ));

    // 時期と体重方針
    root.appendChild(card('時期と体重の方針',
      field('今の時期', chips(App.PHASES, [s.phase], ids => { s.phase = ids[0]; save(); })),
      el('h3', null, '時期ごとの方針'),
      App.PHASES.map(ph => el('div', { class: 'row', style: 'margin-bottom:6px' },
        el('span', { style: 'width:56px' }, ph.label),
        el('div', { class: 'grow' }, seg(App.POLICIES.map(p => ({ v: p.id, label: p.label })), s.phasePolicy[ph.id],
          v => { s.phasePolicy[ph.id] = v; save(); }))
      )),
      el('h3', null, '方針ごとのカロリー調整（kcal/日）'),
      el('div', { class: 'row', style: 'flex-wrap:nowrap' }, App.POLICIES.map(p =>
        el('div', { class: 'grow' }, field(p.label, el('input', {
          type: 'number', step: 50, value: s.adjKcal[p.id],
          onchange: e => { s.adjKcal[p.id] = App.util.num(e.target.value) || 0; save(); },
        })))
      ))
    ));

    // 基礎代謝
    root.appendChild(card('基礎代謝の計算方法',
      seg([{ v: 'jiss', label: 'JISS式（推奨）' }, { v: 'scale', label: '体組成計の値' }], s.bmrSource, v => { s.bmrSource = v; save(); }),
      el('div', { class: 'small muted', style: 'margin-top:6px' },
        'JISS式＝除脂肪体重×28.5。体組成計の基礎代謝は一般の人向けの推定式のことが多く、アスリートでは低めに出がちです。')
    ));

    // 週間スケジュール
    root.appendChild(card('いつもの練習スケジュール',
      el('div', { class: 'small muted' }, '「ホーム」の初期値になります。当日の変更は「ホーム」で。'),
      [1, 2, 3, 4, 5, 6, 0].map(wd => {
        const w = s.weekly[wd];
        const isOff = w.types.length === 1 && w.types[0] === 'off';
        return el('div', { class: 'weekday' },
          el('div', { class: 'row', style: 'margin-bottom:6px' },
            el('span', { class: 'wd' }, App.WEEKDAYS[wd]),
            App.util.timeInput(w.start, isOff, t => { w.start = t; save(); })
          ),
          chips(App.PRACTICE_TYPES, w.types, ids => {
            w.types = ids;
            if (ids.length === 1 && ids[0] === 'off') w.start = '';
            save();
          }, { multi: true, exclusive: 'off', fallback: 'off' })
        );
      })
    ));

    // 野菜
    const vegInput = el('input', { type: 'text', placeholder: '野菜の名前を追加' });
    root.appendChild(card('野菜',
      el('div', { class: 'small muted' }, 'タップで「食べられる」⇔「苦手」を切り替え'),
      el('h3', null, '食べられる（' + s.vegOk.length + '）'),
      el('div', { class: 'chips' }, s.vegOk.map(v =>
        el('span', { class: 'chip ok', onclick: () => { s.vegOk = s.vegOk.filter(x => x !== v); s.vegNg.push(v); save(); } }, v))),
      el('h3', null, '苦手（' + s.vegNg.length + '）'),
      el('div', { class: 'chips' }, s.vegNg.map(v =>
        el('span', { class: 'chip ng', onclick: () => { s.vegNg = s.vegNg.filter(x => x !== v); s.vegOk.push(v); save(); } }, v))),
      el('div', { class: 'row', style: 'margin-top:10px; flex-wrap:nowrap' },
        vegInput,
        el('button', {
          onclick: () => {
            const v = vegInput.value.trim();
            if (!v) return;
            if (s.vegOk.includes(v) || s.vegNg.includes(v)) { alert('登録済みです'); return; }
            s.vegNg.push(v); save();
          },
        }, '苦手に追加')
      ),
      el('h3', null, '野菜チャレンジ度'),
      seg(App.VEG_CHALLENGE.map(c => ({ v: c.v, label: c.label })), s.vegChallenge, v => { s.vegChallenge = v; save(); }),
      el('div', { class: 'small muted', style: 'margin-top:4px' }, App.VEG_CHALLENGE.find(c => c.v === s.vegChallenge).desc)
    ));

    root.appendChild(aiCard(s, save));

    // データ
    const fileInput = el('input', {
      type: 'file', accept: 'application/json,.json', style: 'display:none',
      onchange: e => {
        const f = e.target.files[0];
        if (!f) return;
        f.text().then(t => {
          if (!confirm('今のデータをバックアップの内容で置き換えます。よろしいですか？')) return;
          st.importJSON(t); App.render(); alert('読み込みました');
        }).catch(err => alert('読み込みに失敗しました：' + err.message));
      },
    });
    root.appendChild(card('データ',
      el('div', { class: 'small muted', style: 'margin-bottom:8px' },
        'データはこの端末（ブラウザ）の中だけに保存されています。機種変更やPC⇔スマホの移行はバックアップで。'),
      el('div', { class: 'row' },
        el('button', { onclick: () => App.ui.download('jump-meal-backup-' + App.util.today() + '.json', st.exportJSON()) }, 'バックアップを保存'),
        el('button', { onclick: () => fileInput.click() }, 'バックアップから復元'),
        fileInput
      ),
      el('div', { style: 'margin-top:12px' },
        el('button', {
          class: 'danger', onclick: () => {
            if (confirm('すべてのデータを削除して初期状態に戻します。よろしいですか？')) { st.reset(); App.render(); }
          },
        }, 'すべて初期化')
      )
    ));

    root.appendChild(el('div', { class: 'small muted center', style: 'margin:4px 0 16px' },
      'アプリの版：' + App.VERSION + '　',
      el('button', { class: 'link small', onclick: () => location.reload() }, '最新版を読み込む')));
  }

  // AI（Gemini）の設定
  const aiUi = { models: null, msg: '', busy: false };
  function aiCard(s, save) {
    const has = App.ai.hasKey();
    const keyIn = el('input', { type: 'password', placeholder: has ? '保存済み（変更する場合は入力）' : 'APIキーを貼り付け', autocomplete: 'off' });
    const test = async () => {
      aiUi.busy = true; aiUi.msg = '接続を確認しています…'; App.render();
      try {
        aiUi.models = await App.ai.listModels();
        if (!s.aiModel || !aiUi.models.some(m => m.id === s.aiModel)) s.aiModel = App.ai.pickModel(aiUi.models);
        App.store.save();
        aiUi.msg = '✅ 接続できました（使うモデル：' + s.aiModel + '）';
      } catch (e) { aiUi.msg = '❌ ' + e.message; }
      aiUi.busy = false; App.render();
    };
    return card('AI（Google Gemini・無料枠）',
      el('div', { class: 'small muted' },
        '献立タブの「AIに相談」で使います。Googleの無料枠を使うので料金はかかりません（回数に上限あり）。'),
      el('ol', { class: 'small', style: 'padding-left:18px; margin:6px 0' },
        el('li', null, 'Googleアカウントで ', el('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Google AI Studio'), ' を開く'),
        el('li', null, '「APIキーを作成」を押して、できたキーをコピー'),
        el('li', null, '下に貼り付けて「保存して接続テスト」')),
      el('div', { class: 'notice' },
        '無料枠では、送った内容がGoogleのサービス改善に使われ、人が読むこともあります。このアプリからは、食事の目安カロリー・練習内容・疲労感・気温・好み・要望だけを送り、体重や体組成・年齢などは送りません。'),
      el('div', { class: 'row', style: 'flex-wrap:nowrap' }, keyIn,
        el('button', { class: 'primary', disabled: aiUi.busy, onclick: () => {
          const k = keyIn.value.trim();
          if (k) { App.ai.setKey(k); s.aiModel = ''; App.store.save(); }
          if (!App.ai.hasKey()) { alert('APIキーを入力してください'); return; }
          test();
        } }, '保存して接続テスト')),
      aiUi.msg ? el('div', { class: 'small', style: 'margin-top:6px' }, aiUi.msg) : null,
      has && aiUi.models && aiUi.models.length ? App.ui.field('使うモデル（ふつうは変更不要）', el('select', {
        value: s.aiModel, onchange: e => { s.aiModel = e.target.value; save(); },
      }, aiUi.models.map(m => el('option', { value: m.id }, m.id)))) : null,
      has ? el('div', { class: 'row', style: 'margin-top:8px' },
        el('span', { class: 'small muted grow' }, 'キー：保存済み' + (s.aiModel ? '／モデル：' + s.aiModel : '')),
        el('button', { class: 'danger', onclick: () => { if (confirm('APIキーを削除しますか？')) { App.ai.setKey(''); s.aiModel = ''; aiUi.models = null; aiUi.msg = ''; save(); } } }, 'キーを削除')) : null
    );
  }

  return { render, title: '設定' };
})();
