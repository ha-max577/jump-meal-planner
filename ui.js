// UI ヘルパー
App.ui = (function () {
  function el(tag, props, ...children) {
    const e = document.createElement(tag);
    let value;
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'style') e.style.cssText = v;
        else if (k === 'value') value = v;
        else if (k === 'checked') e.checked = !!v;
        else if (k === 'html') e.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      e.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    }
    if (value !== undefined) e.value = value;
    return e;
  }

  // options: [{id,label}] / selected: id[] / onChange(newIds)
  function chips(options, selected, onChange, opt) {
    opt = opt || {};
    return el('div', { class: 'chips' }, options.map(o =>
      el('span', {
        class: 'chip' + (selected.includes(o.id) ? ' on' : ''),
        onclick: () => {
          let next;
          if (opt.multi) {
            next = selected.includes(o.id) ? selected.filter(x => x !== o.id) : selected.concat(o.id);
            if (opt.exclusive) {
              if (o.id === opt.exclusive && next.includes(o.id)) next = [o.id];
              else if (o.id !== opt.exclusive) next = next.filter(x => x !== opt.exclusive);
            }
            if (!next.length && opt.fallback) next = [opt.fallback];
          } else {
            next = [o.id];
          }
          onChange(next);
        },
      }, o.label)
    ));
  }

  function seg(options, value, onChange) {
    return el('div', { class: 'seg' }, options.map(o =>
      el('button', { type: 'button', class: o.v === value ? 'on' : '', onclick: () => onChange(o.v) }, o.label)
    ));
  }

  function card(title, ...children) {
    return el('section', { class: 'card' }, title ? el('h2', null, title) : null, ...children);
  }

  function field(label, input) {
    return el('label', { class: 'field' }, el('span', null, label), input);
  }

  // 折れ線グラフ（点をタップすると詳しい数値を表示）
  // opt: { series: [{ name, slot(1-5), points: [{ x, y, info }] }], xMode: 'time' | 'month', unit }
  function chart(opt) {
    const series = opt.series.filter(s => s.points.length);
    if (!series.length) return el('div', { class: 'empty' }, 'まだ記録がありません');
    const W = 600, H = 240, pl = 46, pr = 16, pt = 16, pb = 30;
    const all = series.flatMap(s => s.points);
    let x0, x1;
    if (opt.xMode === 'month') { x0 = 1; x1 = 12; }
    else {
      x0 = Math.min(...all.map(p => p.x)); x1 = Math.max(...all.map(p => p.x));
      if (x0 === x1) { x0 -= 86400000; x1 += 86400000; }
    }
    let y0 = Math.min(...all.map(p => p.y)), y1 = Math.max(...all.map(p => p.y));
    const pad = (y1 - y0) * 0.15 || Math.max(0.5, Math.abs(y1) * 0.02);
    y0 -= pad; y1 += pad;
    const sx = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr);
    const sy = y => pt + (1 - (y - y0) / (y1 - y0)) * (H - pt - pb);
    const dec = (y1 - y0) < 5 ? 1 : 0;
    const f1 = n => n.toFixed(1);

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (opt.label || 'グラフ') + '">';
    for (let i = 0; i <= 4; i++) {
      const v = y0 + (y1 - y0) * i / 4, y = sy(v);
      svg += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + f1(y) + '" y2="' + f1(y) + '"/>';
      svg += '<text class="axis" x="' + (pl - 6) + '" y="' + f1(y + 4) + '" text-anchor="end">' + v.toFixed(dec) + '</text>';
    }
    if (opt.xMode === 'month') {
      for (let m = 1; m <= 12; m++) {
        svg += '<text class="axis" x="' + f1(sx(m)) + '" y="' + (H - 8) + '" text-anchor="middle">' + m + '月</text>';
      }
    } else {
      const md = ms => { const d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate(); };
      svg += '<text class="axis" x="' + pl + '" y="' + (H - 8) + '">' + md(x0) + '</text>';
      svg += '<text class="axis" x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + md(x1) + '</text>';
    }
    series.forEach((s, si) => {
      const pts = s.points.map(p => f1(sx(p.x)) + ',' + f1(sy(p.y))).join(' ');
      svg += '<polyline class="line s' + s.slot + '" points="' + pts + '"/>';
      s.points.forEach((p, pi) => {
        svg += '<circle class="dot s' + s.slot + '" cx="' + f1(sx(p.x)) + '" cy="' + f1(sy(p.y)) + '" r="4.5"/>';
      });
    });
    // タップ用の大きめの当たり判定（見えない）
    series.forEach((s, si) => s.points.forEach((p, pi) => {
      svg += '<circle class="hit" data-k="' + si + '-' + pi + '" cx="' + f1(sx(p.x)) + '" cy="' + f1(sy(p.y)) + '" r="16"/>';
    }));
    svg += '<circle class="sel" r="8" cx="-100" cy="-100"/>';
    svg += '</svg>';

    // 吹き出し（選んだ点の日付と値だけ）
    const tip = el('div', { class: 'chart-tip' });
    const box = el('div', { class: 'chart', html: svg }, tip);
    let current = null;
    const hide = () => {
      tip.style.display = 'none'; current = null;
      const sel = box.querySelector('.sel'); sel.setAttribute('cx', -100); sel.setAttribute('cy', -100);
    };
    box.addEventListener('click', e => {
      const t = e.target.closest ? e.target.closest('.hit') : null;
      if (!t || t.getAttribute('data-k') === current) { hide(); return; }
      current = t.getAttribute('data-k');
      const [si, pi] = current.split('-').map(Number);
      const s = series[si], p = s.points[pi];
      const sel = box.querySelector('.sel');
      sel.setAttribute('cx', t.getAttribute('cx'));
      sel.setAttribute('cy', t.getAttribute('cy'));
      sel.setAttribute('class', 'sel s' + s.slot);
      tip.innerHTML = '';
      (p.tip || [String(p.y)]).forEach((line, i) => tip.appendChild(el('div', { class: i === 0 ? 'tt-d' : 'tt-v' }, line)));
      // 位置：点の上に出す。上に余裕がなければ下に。左右ははみ出さないように
      const svgEl = box.querySelector('svg');
      const scale = svgEl.clientWidth / W;
      const px = Number(t.getAttribute('cx')) * scale, py = Number(t.getAttribute('cy')) * scale;
      tip.style.display = 'block';
      const tw = tip.offsetWidth, th = tip.offsetHeight, bw = box.clientWidth;
      const left = Math.max(2, Math.min(bw - tw - 2, px - tw / 2));
      const below = py - th - 14 < 0;
      tip.style.left = left + 'px';
      tip.style.top = (below ? py + 14 : py - th - 14) + 'px';
      tip.classList.toggle('below', below);
      tip.style.setProperty('--ax', (px - left) + 'px');
    });
    const legend = series.length >= 2 ? el('div', { class: 'legend' }, series.map(s =>
      el('span', { class: 'lg' }, el('i', { class: 'sw s' + s.slot }), s.name))) : null;
    return el('div', null, legend, box, el('div', { class: 'small muted center', style: 'margin-top:2px' }, '点をタップすると数値が出ます'));
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  return { el, chips, seg, card, field, chart, download };
})();
