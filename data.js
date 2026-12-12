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

// 設定画面に並べる野菜（初期状態はすべて「食べられる」。苦手なものを各自で選ぶ）
App.VEG_ALL = App.VEG_OK_DEFAULT.concat(App.VEG_NG_DEFAULT);

// 野菜以外の苦手なもの（選ぶと、その食材を使う料理は献立に出さない）
// words: 料理名・材料名に含まれていたら該当 / pr: レシピの主なたんぱく源と一致したら該当
App.DISLIKE_GROUPS = [
  { group: '肉', items: [
    { label: '牛肉', pr: '牛', words: ['牛こま', '牛薄切り', '牛もも', '牛バラ', '牛ひき', '牛肉', '合いびき', '牛丼', '牛皿', '牛カルビ', '牛すき', 'ステーキ', 'ビーフ'] },
    { label: '豚肉', pr: '豚', words: ['豚', 'ポーク', 'とんかつ', 'カツ丼', 'ベーコン', 'ハム', 'ウインナー', '焼豚', '合いびき', 'フランクフルト'] },
    { label: '鶏肉', pr: '鶏', words: ['鶏もも', '鶏むね', '鶏ひき', 'ささみ', '手羽', '唐揚げ', 'チキン', '親子', '焼き鳥', 'とり天', 'サラダチキン'] },
    { label: 'ひき肉', words: ['ひき肉', 'ハンバーグ', 'ミートボール', 'そぼろ', 'つくね', '餃子', 'ミートソース', 'ボロネーゼ', 'キーマ'] },
    { label: 'レバー', words: ['レバー'] },
  ] },
  { group: '魚介', items: [
    { label: '魚全般', pr: '魚', words: ['魚', '鮭', 'サーモン', 'サバ', 'ぶり', 'タラ', 'アジ', 'イワシ', 'カジキ', 'マグロ', 'ツナ', 'しらす', '刺身', '寿司', '海鮮'] },
    { label: '青魚（サバ・イワシ・アジ）', words: ['サバ', 'イワシ', 'アジ', 'ぶり'] },
    { label: '鮭', words: ['鮭', 'サーモン'] },
    { label: 'ツナ', words: ['ツナ'] },
    { label: '刺身・生の魚', words: ['刺身', '寿司', '海鮮丼', '鉄火丼', '漬け丼'] },
    { label: 'エビ', words: ['エビ', 'シーフード'] },
    { label: 'イカ・タコ', words: ['イカ', 'タコ', 'シーフード'] },
    { label: '貝（あさり・しじみ）', words: ['あさり', 'しじみ', 'クラムチャウダー', 'シーフード'] },
    { label: '明太子・たらこ', words: ['明太子', 'たらこ'] },
    { label: 'しらす・小魚', words: ['しらす', 'ちりめん'] },
    { label: 'ちくわ・かまぼこ', words: ['ちくわ', 'かまぼこ', 'カニカマ', 'おでん'] },
  ] },
  { group: '卵・乳製品・大豆', items: [
    { label: '卵', pr: '卵', words: ['卵', 'うずら', 'オムレツ', 'オムライス', 'オムそば', 'オムハヤシ', '天津', 'たまご', '親子丼', 'カルボナーラ', '茶碗蒸し'] },
    { label: '牛乳', words: ['牛乳', 'ミルク', 'クリーム', 'ポタージュ', 'チャウダー', 'ドリア', 'グラタン'] },
    { label: 'チーズ', words: ['チーズ'] },
    { label: 'ヨーグルト', words: ['ヨーグルト'] },
    { label: '豆腐・厚揚げ', words: ['豆腐', '厚揚げ', '麻婆'] },
    { label: '納豆', words: ['納豆'] },
    { label: '豆乳', words: ['豆乳'] },
  ] },
  { group: 'その他', items: [
    { label: '辛いもの', words: ['ピリ辛', '豆板醤', 'ラー油', 'コチュジャン', 'キムチ', '担々', '麻婆', 'チリ', 'カレー粉', 'ヤンニョム', 'よだれ'] },
    { label: 'キムチ', words: ['キムチ'] },
    { label: '梅干し', words: ['梅'] },
    { label: 'マヨネーズ', words: ['マヨ', 'タルタル'] },
    { label: '海藻（わかめ・ひじき・のり）', words: ['わかめ', 'ひじき', 'もずく', '海苔', '青のり'] },
    { label: 'こんにゃく・しらたき', words: ['こんにゃく', 'しらたき'] },
    { label: '揚げ物', words: ['揚げ焼き', '揚げ出し', '揚げびたし', 'フライ', 'とんかつ', 'カツ', '唐揚げ', '天ぷら', 'とり天', 'ちくわ天', 'かき揚げ', 'ナゲット', '南蛮', '竜田', 'コロッケ'] },
    { label: 'パクチー・香草', words: ['パクチー', 'ナンプラー'] },
  ] },
];
App.DISLIKE_ITEMS = App.DISLIKE_GROUPS.flatMap(g => g.items);

// 料理が「苦手なもの」を含むか。含む項目名の配列を返す
App.dislikeHits = function (r, labels) {
  if (!labels || !labels.length) return [];
  // 調味料の「鶏がらスープの素」などで肉と判定しないように除く
  const ingNames = (r.ing || []).map(i => i[0]).filter(n => !/スープの素|がら|コンソメ|だし/.test(n));
  const hay = [r.name].concat(ingNames).join(' ').replace(/フライパン/g, ''); // 「フライ」と誤判定しないように
  return labels.filter(label => {
    const item = App.DISLIKE_ITEMS.find(x => x.label === label) || { words: [label] };
    if (item.pr && r.pr === item.pr) return true;
    return item.words.some(w => hay.includes(w));
  });
};

App.VEG_CHALLENGE = [
  { v: 1, label: '低', desc: '食べられる野菜だけ使う' },
  { v: 2, label: '中', desc: '苦手な野菜も、混ぜ込んで形が分からない料理なら使う' },
  { v: 3, label: '高', desc: '苦手な野菜もそのままの形で使う' },
];

// 種目（ホームのポイントやAIへの質問文に使う）
App.EVENTS = [
  { id: 'long', label: '走幅跳', focus: '踏切と着地の衝撃に備えた骨・腱のケア（カルシウム、ビタミンD、ビタミンC＋コラーゲン）と、助走スピードを落とさない体重管理' },
  { id: 'triple', label: '三段跳', focus: '着地衝撃に備えた骨・腱のケア（カルシウム、ビタミンD、ビタミンC＋コラーゲン）' },
  { id: 'high', label: '走高跳', focus: '踏切の衝撃に備えた骨・腱のケア（カルシウム、ビタミンD、ビタミンC＋コラーゲン）と、軽い体を保つ体重管理' },
  { id: 'pole', label: '棒高跳', focus: '上半身も使うための筋力維持（たんぱく質）と、骨・腱のケア（カルシウム、ビタミンD、ビタミンC＋コラーゲン）' },
  { id: 'sprint', label: '短距離', focus: '瞬発力のための筋グリコーゲン（炭水化物）とたんぱく質、肉離れ予防も含めた筋・腱の回復（ビタミンC＋コラーゲン）' },
  { id: 'multi', label: '混成競技', focus: '練習量が多いためのエネルギー・炭水化物の確保と、骨・腱・筋の回復（たんぱく質、カルシウム、ビタミンD、ビタミンC＋コラーゲン）' },
];
App.event = () => App.EVENTS.find(e => e.id === App.store.state.settings.event) || null;

// 調理器具
App.TOOLS = [
  { id: 'pan', label: 'フライパン・鍋' },
  { id: 'micro', label: '電子レンジ' },
  { id: 'rice', label: '炊飯器' },
  { id: 'oven', label: 'オーブン・トースター' },
  { id: 'grill', label: '魚焼きグリル' },
];
App.toolLabels = ids => ids.map(t => (App.TOOLS.find(x => x.id === t) || { label: t }).label).join('・');

App.FATIGUE_LABELS = ['', 'とても元気', '元気', 'ふつう', '疲れ気味', 'かなり疲れた'];
