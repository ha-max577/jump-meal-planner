// 固定データ（練習種別・時期・体組成項目・野菜など）
window.App = window.App || {};

// pal: 身体活動レベル係数（JISS 瞬発系の目安: 通常練習期 2.00 を基準）
// carb: 炭水化物 g/kg体重/日
App.PRACTICE_TYPES = [
  { id: 'jump',      label: '跳躍',           pal: 2.0,  carb: 6.0 },
  { id: 'sprint',    label: 'スプリント',     pal: 2.0,  carb: 6.0 },
  { id: 'weight',    label: 'ウエイト',       pal: 1.9,  carb: 5.5 },
  { id: 'endurance', label: '持久系',         pal: 2.1,  carb: 6.5 },
  { id: 'technique', label: '技術系',         pal: 1.8,  carb: 5.0 },
  { id: 'active',    label: 'アクティブレスト', pal: 1.65, carb: 4.0 },
  { id: 'meet',      label: '試合',           pal: 1.9,  carb: 7.0 },
  { id: 'off',       label: 'オフ',           pal: 1.5,  carb: 3.5 },
];

App.PHASES = [
  { id: 'build', label: '鍛錬期' },
  { id: 'pre',   label: '準備期' },
  { id: 'comp',  label: '試合期' },
  { id: 'trans', label: '移行期' },
];

// protein: たんぱく質 g/kg体重/日
App.POLICIES = [
  { id: 'gain', label: '増量', protein: 2.0 },
  { id: 'keep', label: '維持', protein: 1.8 },
  { id: 'cut',  label: '減量', protein: 2.0 },
];

App.WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

App.BODY_METRICS = [
  { id: 'weight',   label: '体重',       unit: 'kg',   step: 0.1 },
  { id: 'muscle',   label: '筋肉量',     unit: 'kg',   step: 0.1 },
  { id: 'skeletal', label: '骨格筋量',   unit: 'kg',   step: 0.1 },
  { id: 'fatMass',  label: '体脂肪量',   unit: 'kg',   step: 0.1 },
  { id: 'fatPct',   label: '体脂肪率',   unit: '%',    step: 0.1 },
  { id: 'bmr',      label: '基礎代謝量', unit: 'kcal', step: 1 },
];

App.VEG_OK_DEFAULT = [
  'キャベツ', 'レタス', '大葉', 'トマト', 'カボチャ', 'レンコン', 'ジャガイモ', '里芋',
  '長芋', '山芋', 'トウモロコシ', 'しめじ', 'しいたけ', 'えのき', 'きくらげ', 'タケノコ', 'もやし',
];
App.VEG_NG_DEFAULT = [
  '玉ねぎ', 'にんじん', 'ピーマン', 'パプリカ', 'ほうれん草', '小松菜', 'ブロッコリー', 'カリフラワー',
  'なす', 'きゅうり', '大根', 'かぶ', '白菜', '長ねぎ', 'ニラ', 'ごぼう', 'アスパラガス', 'オクラ',
  'いんげん', '枝豆', 'グリーンピース', 'セロリ', 'ゴーヤ', 'ズッキーニ', '春菊', '水菜', 'チンゲン菜',
  'エリンギ', 'まいたけ', 'さつまいも',
];

App.VEG_CHALLENGE = [
  { v: 1, label: '低', desc: '食べられる野菜だけ使う' },
  { v: 2, label: '中', desc: '苦手な野菜も、混ぜ込んで形が分からない料理なら使う' },
  { v: 3, label: '高', desc: '苦手な野菜もそのままの形で使う' },
];

App.FATIGUE_LABELS = ['', 'とても元気', '元気', 'ふつう', '疲れ気味', 'かなり疲れた'];
