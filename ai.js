// AI（Google Gemini API）との通信
// APIキーは設定データとは別に保存（バックアップファイルに入らないように）
App.ai = (function () {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/';
  const KEY_STORE = 'jmp.aikey';
  // 無料枠で使える軽いモデルを優先（一覧にあるものから選ぶ）
  const PREFERRED = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite'];

  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) { /* 保存できない環境 */ } }
  function hasKey() { return !!getKey(); }

  function friendlyError(status, msg) {
    if (status === 400 && /api key|API_KEY/i.test(msg)) return 'APIキーが正しくありません。設定画面で確認してください。';
    if (status === 403) return 'このAPIキーでは使えません（権限がありません）。設定画面でキーを確認してください。';
    if (status === 429) return '無料枠の回数の上限に達しました。少し時間をおいてから試してください（1日の上限はアメリカ太平洋時間の0時＝日本時間の17時ごろにリセット）。';
    if (status >= 500) return 'AIのサービスが混み合っています。少し待ってからもう一度試してください。';
    return 'AIの呼び出しに失敗しました：' + msg;
  }

  async function call(path, opts) {
    let res;
    try {
      res = await fetch(BASE + path, Object.assign({}, opts, {
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() },
      }));
    } catch (e) {
      throw Object.assign(new Error('通信できませんでした。ネット接続を確認してください。'), { status: 0 });
    }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      const raw = (j.error && j.error.message) || ('HTTP ' + res.status);
      throw Object.assign(new Error(friendlyError(res.status, raw)), { status: res.status, raw });
    }
    return j;
  }

  async function listModels() {
    let out = [], token = '';
    for (let i = 0; i < 5; i++) {
      const j = await call('models?pageSize=100' + (token ? '&pageToken=' + encodeURIComponent(token) : ''), { method: 'GET' });
      out = out.concat(j.models || []);
      token = j.nextPageToken;
      if (!token) break;
    }
    return out
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => ({ id: String(m.name).replace(/^models\//, ''), label: m.displayName || m.name }));
  }

  function pickModel(list) {
    for (const p of PREFERRED) if (list.some(m => m.id === p)) return p;
    const f = list.find(m => /flash/.test(m.id) && !/preview|exp|image|tts|live|audio|embed/.test(m.id));
    return f ? f.id : (list[0] && list[0].id);
  }

  async function ensureModel() {
    const s = App.store.state.settings;
    if (s.aiModel) return s.aiModel;
    const list = await listModels();
    s.aiModel = pickModel(list);
    App.store.save();
    if (!s.aiModel) throw new Error('使えるモデルが見つかりませんでした。');
    return s.aiModel;
  }

  function parseJson(text) {
    const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(t); } catch (e) {
      const a = t.indexOf('{'), b = t.lastIndexOf('}');
      if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
      throw new Error('AIの回答を読み取れませんでした。もう一度試してください。');
    }
  }

  // system: 指示文 / contents: 会話履歴 [{role:'user'|'model', parts:[{text}]}] / schema: 返してほしいJSONの形
  async function generateJson(system, contents, schema) {
    let model = await ensureModel();
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
    };
    const run = () => call('models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', body: JSON.stringify(body) });
    let j;
    try { j = await run(); } catch (e) {
      if (e.status === 404) { // モデルが廃止された → 選び直す
        App.store.state.settings.aiModel = ''; model = await ensureModel(); j = await run();
      } else if (e.status === 400 && /schema|responseJsonSchema|Unknown name/i.test(e.raw || '')) { // 形式の指定が通らない → 指定なしで再試行
        delete body.generationConfig.responseJsonSchema; j = await run();
      } else throw e;
    }
    const cand = j.candidates && j.candidates[0];
    const text = cand && cand.content && (cand.content.parts || []).map(p => p.text || '').join('');
    if (!text) throw new Error('AIから回答がありませんでした（' + ((cand && cand.finishReason) || '理由不明') + '）。言い方を変えて試してください。');
    return { data: parseJson(text), raw: text, model };
  }

  return { getKey, setKey, hasKey, listModels, pickModel, generateJson };
})();
