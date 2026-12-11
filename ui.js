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

  // points: [{x: ms, y}]
  function lineChart(points, opt) {
    opt = opt || {};
    if (!points.length) return el('div', { class: 'empty' }, 'まだ記録がありません');
    const W = 600, H = 230, pl = 46, pr = 14, pt = 14, pb = 28;
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x0 === x1) { x0 -= 86400000; x1 += 86400000; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pad = (y1 - y0) * 0.15 || Math.max(0.5, Math.abs(y1) * 0.02);
    y0 -= pad; y1 += pad;
    const sx = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr);
    const sy = y => pt + (1 - (y - y0) / (y1 - y0)) * (H - pt - pb);
    const dec = (y1 - y0) < 5 ? 1 : 0;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    for (let i = 0; i <= 4; i++) {
      const v = y0 + (y1 - y0) * i / 4, y = sy(v);
      svg += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/>';
      svg += '<text class="axis" x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + v.toFixed(dec) + '</text>';
    }
    const md = ms => { const d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate(); };
    svg += '<text class="axis" x="' + pl + '" y="' + (H - 8) + '">' + md(Math.min(...xs)) + '</text>';
    svg += '<text class="axis" x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + md(Math.max(...xs)) + '</text>';
    const pts = points.map(p => sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1)).join(' ');
    svg += '<polyline class="lineP" points="' + pts + '"/>';
    for (const p of points) {
      svg += '<circle class="dot" cx="' + sx(p.x).toFixed(1) + '" cy="' + sy(p.y).toFixed(1) + '" r="3.5"><title>' + md(p.x) + ' ' + p.y + (opt.unit || '') + '</title></circle>';
    }
    svg += '</svg>';
    return el('div', { class: 'chart', html: svg });
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  return { el, chips, seg, card, field, lineChart, download };
})();
