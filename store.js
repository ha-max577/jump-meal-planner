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
        weekly: {
          0: { types: ['off'], start: '' },
          1: { types: ['jump'], start: '16:00' },
          2: { types: ['sprint'], start: '16:00' },
          3: { types: ['weight'], start: '09:30' },
          4: { types: ['off'], start: '' },
          5: { types: ['jump'], start: '16:00' },
          6: { types: ['technique'], start: '09:30' },
        },
        vegOk: App.VEG_OK_DEFAULT.slice(),
        vegNg: App.VEG_NG_DEFAULT.slice(),
        vegChallenge: 2,
      },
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
      return merge(defaults(), JSON.parse(raw));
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
  num(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  },
};
