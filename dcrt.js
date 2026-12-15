// Мини DC runtime: дизайны .dc.html файлыг шууд ачаалж, {{нүх}}, sc-if, sc-for, dc-import, onClick-ийг ажиллуулна.
class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(p) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; if (this.__r) this.__r(); }
  renderVals() { return {}; }
}
const DC = (() => {
  const cache = {};
  const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function load(name, patch) {
    if (cache[name]) return cache[name];
    const txt = await fetch('/d/' + name + '.dc.html').then(r => { if (!r.ok) throw new Error(name); return r.text(); });
    const helmet = (txt.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1].replace(/<link[^>]*>/g, '');
    let body = txt.split('</helmet>')[1].split('</x-dc>')[0];
    const scr = (txt.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/) || [, ''])[1];
    let Logic = null;
    try { Logic = new Function('DCLogic', scr + '\n;return typeof Component !== "undefined" ? Component : null;')(DCLogic); } catch (e) { console.warn('script', name, e); }
    if (patch) for (const [a, b] of patch) { if (a instanceof RegExp) body = body.replace(a, b); else { if (!body.includes(a)) console.warn('patch miss', name, a.slice(0, 60)); body = body.split(a).join(b); } }
    const imports = [...body.matchAll(/<dc-import name="([A-Za-z0-9]+)"/g)].map(m => m[1]);
    return (cache[name] = { name, css: helmet, body, Logic, imports });
  }
  // find matching close tag with nesting
  function block(src, start, tag) {
    const open = new RegExp('<' + tag + '\\b|</' + tag + '>', 'g'); open.lastIndex = start + 1; let depth = 1, m;
    while ((m = open.exec(src))) { if (m[0][1] === '/') { if (--depth === 0) return { inner: src.slice(src.indexOf('>', start) + 1, m.index), end: m.index + m[0].length }; } else depth++; }
    return { inner: '', end: src.length };
  }
  function get(path, scope) {
    let neg = false; path = path.trim(); if (path[0] === '!') { neg = true; path = path.slice(1); }
    let v = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
    return neg ? !v : v;
  }
  function render(src, scope, reg) {
    let out = '', i = 0;
    for (;;) {
      const a = src.indexOf('<sc-', i);
      if (a < 0) { out += holes(src.slice(i), scope, reg); break; }
      out += holes(src.slice(i, a), scope, reg);
      const isFor = src.startsWith('<sc-for', a); const tag = isFor ? 'sc-for' : 'sc-if';
      const head = src.slice(a, src.indexOf('>', a) + 1); const { inner, end } = block(src, a, tag);
      if (isFor) {
        const list = get((head.match(/list="\{\{([^}]+)\}\}"/) || [, ''])[1], scope) || [];
        const as = (head.match(/as="([^"]+)"/) || [, 'it'])[1];
        out += list.map((it, ix) => render(inner, Object.assign(Object.create(scope), { [as]: it, $i: ix }), reg)).join('');
      } else {
        const v = get((head.match(/value="\{\{([^}]+)\}\}"/) || [, ''])[1], scope);
        if (v && v !== 'false') out += render(inner, scope, reg);
      }
      i = end;
    }
    return out;
  }
  function holes(s, scope, reg) {
    s = s.replace(/\bon(Click|Change|Input|Submit|KeyDown|PointerDown)="\{\{([^}]+)\}\}"/g, (m, ev, p) => { const fn = get(p, scope); if (typeof fn !== 'function') return ''; reg.push(fn); return `data-ev-${ev.toLowerCase()}="${reg.length - 1}"`; });
    s = s.replace(/\s(disabled|checked|selected|hidden|readonly)="\{\{([^}]+)\}\}"/g, (m, at, p) => { const v = get(p, scope); return v && v !== 'false' ? ' ' + at : ''; });
    s = s.replace(/\{\{\{([^}]+)\}\}\}/g, (m, p) => { const v = get(p, scope); return v == null ? '' : String(v); });
    return s.replace(/\{\{([^}]+)\}\}/g, (m, p) => { const v = get(p, scope); return v == null || v === false ? '' : escH(v); });
  }

  function morph(a, b) {
    let ac = [...a.childNodes]; const bc = [...b.childNodes];
    for (let i = 0; i < bc.length; i++) {
      const yk = bc[i].nodeType === 1 && bc[i].getAttribute('data-k');
      if (yk && !(ac[i] && ac[i].nodeType === 1 && ac[i].getAttribute('data-k') === yk)) { const f = ac.find((n, j) => j > i && n.nodeType === 1 && n.getAttribute('data-k') === yk); if (f) { a.insertBefore(f, ac[i] || null); ac = [...a.childNodes]; } }
      const x = ac[i], y = bc[i];
      if (!x) { a.appendChild(y.cloneNode(true)); continue; }
      if (x.nodeType !== y.nodeType || (x.nodeType === 1 && x.tagName !== y.tagName)) { a.replaceChild(y.cloneNode(true), x); continue; }
      if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
      if (x.nodeType !== 1) continue;
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      if (x.tagName === 'STYLE') { if (x.textContent !== y.textContent) x.textContent = y.textContent; continue; }
      if ((x.tagName === 'INPUT' || x.tagName === 'TEXTAREA')) continue;
      if (x.tagName === 'SELECT') { if (x.innerHTML !== y.innerHTML && document.activeElement !== x) x.innerHTML = y.innerHTML; continue; }
      morph(x, y);
    }
    for (let i = ac.length - 1; i >= bc.length; i--) a.removeChild(ac[i]);
  }
  // a mounted screen inside a shadow root
  class Mount {
    constructor(host) { this.host = host; this.root = host.attachShadow({ mode: 'open' }); this.reg = []; this.inst = null; this.name = null;
      for (const ev of ['click', 'change', 'input', 'submit', 'keydown', 'pointerdown']) this.root.addEventListener(ev, e => this.dispatch(ev, e), true); }
    dispatch(ev, e) {
      const el = e.target.closest && e.target.closest(`[data-ev-${ev}]`);
      if (el) { const fn = this.reg[+el.getAttribute('data-ev-' + ev)]; if (fn) { if (ev === 'submit') e.preventDefault(); fn(e, el); } }
      if (ev === 'click') { const a = e.target.closest && e.target.closest('a[href]'); if (a) { e.preventDefault(); const h = a.getAttribute('href'); const m = h.match(/^([A-Za-z0-9]+)\.dc\.html/); if (this.onNav) this.onNav(m ? m[1] : h, a); } }
      if (ev === 'keydown' && e.key === 'Enter' && e.target.tagName === 'INPUT' && this.onEnter) this.onEnter(e.target);
    }
    async show(name, opts) {
      const scr = await load(name, opts.patch);
      const imps = {}; for (const n of scr.imports) imps[n] = await load(n, (opts.patches || {})[n]);
      if (this.name !== name) {
        if (this.inst && this.inst.componentWillUnmount) this.inst.componentWillUnmount();
        this.inst = scr.Logic && opts.logic !== false ? new scr.Logic(opts.props || {}) : null; this.name = name; this.firstPaint = true;
        if (this.inst) { this.inst.__r = () => this.paint(); }
        this.scr = scr; this.imps = imps;
      }
      this.opts = opts; this.paint();
      if (this.firstPaint) { this.firstPaint = false; if (this.inst && this.inst.componentDidMount) this.inst.componentDidMount(); }
    }
    paint() {
      const scr = this.scr, o = this.opts; if (!scr) return;
      let vals = {}; try { vals = this.inst ? this.inst.renderVals() || {} : {}; } catch (e) { console.warn(e); }
      vals = { ...vals, ...(o.live ? o.live(vals, this.inst) : {}) };
      this.reg = [];
      let body = scr.body.replace(/<dc-import name="([A-Za-z0-9]+)"[^>]*>(<\/dc-import>)?/g, (m, n) => { const im = this.imps[n]; return im ? `<div style="position:absolute;inset:0">${render(im.body, (o.importVals || {})[n] || {}, [])}</div>` : ''; });
      const html = `${scr.css}${Object.values(this.imps).map(i => i.css).join('')}<style>${o.extraCss || ''}</style>` + render(body, vals, this.reg);
      if (html === this.last) return; this.last = html;
      // morph the DOM in place so clicks, focus and caret survive repaints
      const tpl = document.createElement('template'); tpl.innerHTML = html;
      if (this.painted !== this.name) { this.root.innerHTML = ''; this.root.appendChild(tpl.content); this.painted = this.name; } else morph(this.root, tpl.content);
      [...this.root.querySelectorAll('[data-stick]')].forEach(e => { if (e.__n !== e.childElementCount) { e.scrollTop = e.scrollHeight; e.__n = e.childElementCount; } });
      if (o.after) o.after(this.root);
    }
  }
  return { load, render, Mount, escH };
})();
