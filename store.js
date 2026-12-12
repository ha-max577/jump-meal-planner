// データ保存（端末内 localStorage）
App.store = (function () {
  const KEY = 'jmp.v1';

  function defaults() {
    return {
      version: 1,
      settings: {
        sex: 'male',
        birth: '',
        height: '',
        phase: 'build',
        phasePolicy: { build: 'gain', pre: 'keep', comp: 'cut', trans: 'keep' },
        adjKcal: { gain: 400, keep: 0, cut: -300 },
        bmrSource: 'jiss', // jiss | scale
        event: '',                       // 種目（App.EVENTS の id）
        tools: ['pan', 'micro', 'rice'], // 使える調理器具
        budget: 600,                     // 自炊1食の予算（円）
        // 練習スケジュール（新しく使う人は全曜日「未設定」から）
        weekly: {
          0: { types: [], start: '' }, 1: { types: [], start: '' }, 2: { types: [], start: '' }, 3: { types: [], start: '' },
          4: { types: [], start: '' }, 5: { types: [], start: '' }, 6: { types: [], start: '' },
        },
        vegOk: App.VEG_ALL.slice(), // 初期状態はすべて食べられる
        vegNg: [],
        dislikes: [], // 野菜以外の苦手なもの（App.DISLIKE_ITEMS の label、または自分で追加した言葉）
        vegChallenge: 2,
        aiModel: '',
      },
      myRecipes: [], // マイレシピ（AI案・SNS・手入力・AI作成）
      body: [],   // [{date, weight, muscle, skeletal, fatMass, fatPct, bmr}]
      days: {},   // {'YYYY-MM-DD': {types, start, fatigue, temp, tempMin}}
    };
  }

  function merge(base, saved) {
    if (saved === undefined || saved === null) return base;
    if (Array.isArray(base) || typeof base !== 'object' || base === null) return saved;
    const out = Object.assign({}, base);
    for (const k of Object.keys(saved)) out[k] = merge(base[k], saved[k]);
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const saved = JSON.parse(raw);
      // 種目の設定ができる前から使っている人（このアプリの最初の利用者）は三段跳
      if (saved && saved.settings && saved.settings.event === undefined) saved.settings.event = 'triple';
      return merge(defaults(), saved);
    } catch (e) {
      console.error(e);
      return defaults();
    }
  }

  const store = {
    state: load(),
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.state));
      } catch (e) {
        alert('保存に失敗しました: ' + e.message);
      }
    },
    // その日の練習情報（未編集なら週間スケジュールから）
    getDay(dateKey) {
      const saved = this.state.days[dateKey];
      const wd = App.util.parseDate(dateKey).getDay();
      const w = this.state.settings.weekly[wd] || { types: ['off'], start: '' };
      const base = { types: w.types.slice(), start: w.start, fatigue: 3, temp: null, tempMin: null };
      return Object.assign(base, saved || {});
    },
    setDay(dateKey, patch) {
      const cur = this.getDay(dateKey);
      this.state.days[dateKey] = Object.assign(cur, patch);
      this.save();
    },
    upsertBody(rec) {
      const list = this.state.body.filter(r => r.date !== rec.date);
      list.push(rec);
      list.sort((a, b) => a.date.localeCompare(b.date));
      this.state.body = list;
      this.save();
    },
    deleteBody(date) {
      this.state.body = this.state.body.filter(r => r.date !== date);
      this.save();
    },
    exportJSON() {
      return JSON.stringify(this.state, null, 2);
    },
    importJSON(text) {
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || !obj.settings) throw new Error('形式が違います');
      if (obj.settings.event === undefined) obj.settings.event = 'triple'; // 種目設定より前のバックアップ
      this.state = merge(defaults(), obj);
      this.save();
    },
    reset() {
      this.state = defaults();
      this.save();
    },
  };
  return store;
})();

App.util = {
  pad: n => String(n).padStart(2, '0'),
  dateKey(d) {
    return d.getFullYear() + '-' + this.pad(d.getMonth() + 1) + '-' + this.pad(d.getDate());
  },
  today() { return this.dateKey(new Date()); },
  parseDate(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  },
  addDays(key, n) {
    const d = this.parseDate(key);
    d.setDate(d.getDate() + n);
    return this.dateKey(d);
  },
  fmtDate(key) {
    const d = this.parseDate(key);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + App.WEEKDAYS[d.getDay()] + '）';
  },
  // 「1600」「16」「9:30」「９時半」などを "HH:MM" に。空なら ''、読めなければ null
  normTime(s) {
    if (s == null) return '';
    s = String(s).replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0)).replace(/[：時]/g, ':').replace(/半/, '30').replace(/分/, '').trim();
    if (!s) return '';
    let h, m;
    let mt = s.match(/^(\d{1,2}):(\d{1,2})$/);
    if (mt) { h = +mt[1]; m = +mt[2]; }
    else if ((mt = s.match(/^(\d{1,2}):?$/))) { h = +mt[1]; m = 0; }
    else if ((mt = s.match(/^(\d{3,4})$/))) { h = +mt[1].slice(0, -2); m = +mt[1].slice(-2); }
    else return null;
    if (h > 23 || m > 59) return null;
    return this.pad(h) + ':' + this.pad(m);
  },
  // キーボードで入力できる時刻欄（数字キーボード）
  timeInput(value, disabled, onSet) {
    return App.ui.el('input', {
      type: 'text', inputmode: 'numeric', placeholder: '例 16:00', value: value || '', disabled,
      onchange: e => {
        const t = App.util.normTime(e.target.value);
        if (t === null) { alert('時刻は「16:00」や「1600」のように入力してください'); e.target.value = value || ''; return; }
        onSet(t);
      },
    });
  },
  num(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  },
};
