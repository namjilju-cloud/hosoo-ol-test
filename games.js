// Хос олох — мини тоглоомууд (сервер, хөтөч хоёуланд ажиллана)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
// ---------- symbols ----------
const SYM = [
  ['Морь', '<path d="M6 20l3-9 5-3 3-5 2 4 3 1-2 3-3 0-2 4 1 5z" fill="#8A5A36"/>'],
  ['Тэмээ', '<path d="M3 20v-6q2-6 5-2 2-5 5 0 2-4 4 0l3-4 2 1-2 4v7z" fill="#C9A46A"/>'],
  ['Шагай', '<ellipse cx="13" cy="13" rx="8" ry="6" fill="#F1E6D2" stroke="#B8A27A" stroke-width="1.5"/><circle cx="13" cy="13" r="2.4" fill="#B8A27A"/>'],
  ['Нар', '<circle cx="13" cy="13" r="6" fill="#F2C14E"/><path d="M13 2v4M13 20v4M2 13h4M20 13h4" stroke="#F2C14E" stroke-width="2"/>'],
  ['Сар', '<path d="M17 4a9 9 0 1 0 4 15A8 8 0 0 1 17 4z" fill="#7C8BC9"/>'],
  ['Гал', '<path d="M13 3q7 7 5 13-2 6-5 6t-5-6q-2-5 5-13z" fill="#F28C28"/>'],
  ['Ус', '<path d="M13 3q8 10 6 15a6 6 0 0 1-12 0q-2-5 6-15z" fill="#3F8FD9"/>'],
  ['Уул', '<path d="M2 22l8-14 4 6 3-4 7 12z" fill="#2E8B6A"/>'],
  ['Өлзий', '<path d="M13 3l3 5 5 0-3 5 3 5h-5l-3 5-3-5H5l3-5-3-5h5z" fill="#D63A5E"/>']
];
const sym = (i, s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 26 26" aria-hidden="true">${SYM[i][1]}</svg>`;
const symChip = (i, cls = '') => `<span class="chip ${cls}">${sym(i)}<span>${SYM[i][0]}</span></span>`;

// ---------- games (host-authoritative, pure state) ----------
const G = {};
G.code = {
  name: 'Нууц код', sub: 'Хардаг нь кодыг хэлнэ, хийдэг нь оруулна', dur: 90000,
  see: 'Кодыг харж, дуу/чатаар хэлнэ', doo: 'Тэмдгийг дарааллаар нь дарна',
  init() { return { lv: 0, codes: [4, 5, 6].map(n => Array.from({length: n}, () => rnd(0, 8))), inp: [], err: 0 }; },
  total: s => 15, got: s => s.codes.slice(0, s.lv).reduce((a, c) => a + c.length, 0) + (s.lv < 3 ? s.inp.length : 0),
  done: s => s.lv >= 3,
  act(s, a, v) { if (a !== 'p' || s.lv >= 3) return; const c = s.codes[s.lv]; if (c[s.inp.length] === v) { s.inp.push(v); if (s.inp.length === c.length) { s.lv++; s.inp = []; } } else { s.inp = []; s.err++; } },
  viewSee(s) { const c = s.codes[Math.min(s.lv, 2)]; return `<div class="lbl" style="text-align:center">Код ${Math.min(s.lv + 1, 3)}/3 · зөвхөн та харна</div><div class="chips">${c.map((x, i) => symChip(x, i < s.inp.length ? 'hit' : '')).join('')}</div>`; },
  viewDo(s) { const c = s.codes[Math.min(s.lv, 2)]; return `<div class="lbl" style="text-align:center">Код ${Math.min(s.lv + 1, 3)}/3 · ${c.length} тэмдэг</div><div class="chips ${s.err ? '' : ''}" data-err="${s.err}">${c.map((x, i) => i < s.inp.length ? symChip(s.inp[i], 'hit') : '<span class="chip empty"></span>').join('')}</div><div class="pad">${SYM.map((_, i) => `<button class="chip" data-a="p" data-v="${i}" aria-label="${SYM[i][0]}">${sym(i, 30)}<span>${SYM[i][0]}</span></button>`).join('')}</div>`; }
};
const ING = ['Сүү', 'Давс', 'Цай', 'Самраа'];
G.tea = {
  name: 'Сүүтэй цай', sub: 'Жорыг хэлээд, ороцыг хийнэ', dur: 60000,
  see: 'Жорыг харж хэлнэ', doo: 'Орц хийгээд «Хутгах» дарна',
  init() { return { cup: 0, rec: Array.from({length: 4}, () => [rnd(1, 3), rnd(0, 2), rnd(1, 2), rnd(0, 2)]), cur: [0, 0, 0, 0], err: 0 }; },
  total: () => 4, got: s => s.cup, done: s => s.cup >= 4,
  act(s, a, v) { if (s.cup >= 4) return; if (a === 'i') s.cur[v] = Math.min(9, s.cur[v] + 1); if (a === 'r') s.cur = [0, 0, 0, 0]; if (a === 'ok') { if (s.cur.join() === s.rec[s.cup].join()) s.cup++; else s.err++; s.cur = [0, 0, 0, 0]; } },
  viewSee(s) { const r = s.rec[Math.min(s.cup, 3)]; return `<div class="lbl" style="text-align:center">Аяга ${Math.min(s.cup + 1, 4)}/4 · жор</div><div class="chips">${ING.map((n, i) => `<span class="chip" style="width:72px"><b style="font-size:24px">${r[i]}</b><span>${n}</span></span>`).join('')}</div>`; },
  viewDo(s) { return `<div class="lbl" style="text-align:center">Аяга ${Math.min(s.cup + 1, 4)}/4 · таны хийсэн</div><div class="chips" data-err="${s.err}">${ING.map((n, i) => `<button class="chip" style="width:72px;height:80px" data-a="i" data-v="${i}"><b style="font-size:24px">${s.cur[i]}</b><span>+ ${n}</span></button>`).join('')}</div><div class="row"><button class="btn" data-a="r">Асгах</button><button class="btn p" data-a="ok">Хутгах</button></div>`; }
};
G.gate = {
  name: 'Хаалга сахих', sub: 'Найз уу, чоно уу?', dur: 60000,
  see: 'Хол ирж яваа хүнийг харж хэлнэ', doo: 'Хаалгаа нээх эсвэл хаах',
  init(now) { return { q: Array.from({length: 12}, () => Math.random() < .6 ? 'f' : 'w'), i: 0, ok: 0, bad: 0, due: now + 5000, last: '' }; },
  total: () => 12, got: s => s.ok, done: s => s.i >= 12,
  judge(s, open, now) { const k = s.q[s.i]; const good = (k === 'f' && open) || (k === 'w' && !open); good ? s.ok++ : s.bad++; s.last = good ? 'ok' : 'bad'; s.i++; s.due = now + Math.max(2300, 5000 - s.i * 230); },
  act(s, a, v, now) { if (s.i >= 12) return; if (a === 'o') this.judge(s, true, now); if (a === 'c') this.judge(s, false, now); },
  tick(s, now) { if (s.i < 12 && now > s.due) { s.bad++; s.last = 'late'; s.i++; s.due = now + Math.max(2300, 5000 - s.i * 230); return true; } },
  viewSee(s, left) { return `<div class="lbl" style="text-align:center">Ирж яваа хүмүүс (эхнийх нь хамгийн ойр)</div><div class="chips">${s.q.slice(s.i, s.i + 3).map((k, j) => `<span class="chip" style="width:84px;height:86px;${j ? 'opacity:.55' : 'border-color:' + (k === 'f' ? '#2E9E6B' : '#D63A5E')}"><b style="font-size:28px">${k === 'f' ? '☺' : '▲'}</b><span>${k === 'f' ? 'Найз' : 'Чоно'}</span></span>`).join('') || '<span class="note">Бүгд ирлээ</span>'}</div><div class="note" style="text-align:center">Зөв: ${s.ok} · Буруу: ${s.bad}</div>`; },
  viewDo(s, left, now) { const p = s.i < 12 ? Math.max(0, Math.min(1, 1 - (s.due - now) / 5000)) : 1; return `<div class="lbl" style="text-align:center">${s.i + 1 > 12 ? 12 : s.i + 1}/12 · хэн нь болохыг та харахгүй</div><div style="position:relative;height:110px;border-radius:16px;background:linear-gradient(#FCE1DC,#CFE3B0)"><span style="position:absolute;left:12px;bottom:10px;width:46px;height:70px;background:#C8323C;border:5px solid #8A5A36;border-radius:4px"></span><span style="position:absolute;bottom:14px;left:${Math.round(85 - p * 55)}%;font-size:40px;font-weight:900;color:#2B1A22;transition:left .25s linear">?</span></div><div class="note" style="text-align:center">${s.last === 'ok' ? 'Зөв!' : s.last === 'bad' ? 'Буруу…' : s.last === 'late' ? 'Хоцорлоо' : '&nbsp;'}</div><div class="row"><button class="btn" data-a="c">Хаах</button><button class="btn p" data-a="o">Нээх</button></div>`; }
};
G.camel = {
  name: 'Тэмээ ачих', sub: 'Тэнцвэрээ бүү алд', dur: 60000,
  see: 'Ачааны жин, тэнцвэрийг хэлнэ', doo: 'Ачааг зүүн/баруун тал руу ачна',
  init() { return { w: Array.from({length: 9}, () => rnd(1, 5)), i: 0, L: 0, R: 0, placed: 0, fell: 0 }; },
  total: () => 9, got: s => s.placed, done: s => s.i >= 9,
  act(s, a) { if (s.i >= 9 || (a !== 'l' && a !== 'r')) return; const w = s.w[s.i]; const L = s.L + (a === 'l' ? w : 0), R = s.R + (a === 'r' ? w : 0); if (Math.abs(L - R) > 5) { s.fell++; } else { s.L = L; s.R = R; s.placed++; } s.i++; },
  bal(s) { const d = Math.max(-6, Math.min(6, s.R - s.L)); return `<div class="lbl" style="text-align:center">Тэнцвэр (5-аас илүү зөрвөл унана)</div><div style="position:relative;height:16px;border-radius:999px;background:linear-gradient(90deg,#D63A5E,#F2C14E 30%,#2E9E6B 45%,#2E9E6B 55%,#F2C14E 70%,#D63A5E)"><span style="position:absolute;top:-5px;left:calc(${50 + d * 8}% - 4px);width:8px;height:26px;border-radius:4px;background:#2B1A22;transition:left .3s"></span></div>`; },
  viewSee(s) { return this.bal(s) + `<div class="row" style="justify-content:space-between;font-weight:900"><span>Зүүн: ${s.L}</span><span>Баруун: ${s.R}</span></div>` + (s.i < 9 ? `<div class="big pop" style="font-size:56px">${s.w[s.i]}<div class="lbl">дараагийн ачааны жин</div></div>` : '') + `<div class="note" style="text-align:center">Унасан: ${s.fell}</div>`; },
  viewDo(s) { return `<div style="display:flex;justify-content:center;align-items:flex-end;gap:10px;height:110px"><span style="width:${30 + s.L * 4}px;height:${20 + s.L * 4}px;max-width:110px;max-height:90px;background:#8A5A36;border-radius:8px"></span>${sym(1, 70)}<span style="width:${30 + s.R * 4}px;height:${20 + s.R * 4}px;max-width:110px;max-height:90px;background:#C9A46A;border-radius:8px"></span></div><div class="note" style="text-align:center">Ачаа ${Math.min(s.i + 1, 9)}/9 · жинг та харахгүй · унасан ${s.fell}</div><div class="row"><button class="btn" data-a="l">◀ Зүүн тал</button><button class="btn p" data-a="r">Баруун тал ▶</button></div>`; }
};
G.sheep = {
  name: 'Хонь тоолох', sub: 'Хагас хагасаа нийлүүлж тоол', dur: 75000,
  see: 'Сүргийн баруун хагасыг тоолж хэлнэ', doo: 'Зүүн хагасыг тоолоод нийтийг хариулна',
  init() { return { h: Array.from({length: 5}, () => [rnd(3, 9), rnd(3, 9)]), i: 0, ans: 10, ok: 0, last: '' }; },
  total: () => 5, got: s => s.ok, done: s => s.i >= 5,
  act(s, a) { if (s.i >= 5) return; if (a === '+') s.ans = Math.min(30, s.ans + 1); if (a === '-') s.ans = Math.max(0, s.ans - 1); if (a === 'ok') { const good = s.ans === s.h[s.i][0] + s.h[s.i][1]; if (good) s.ok++; s.last = good ? 'ok' : 'bad'; s.i++; s.ans = 10; } },
  flock(n, seed) { let out = ''; const cells = Array.from({length: 12}, (_, i) => i).sort((p, q) => ((p * 7 + seed * 11) % 13) - ((q * 7 + seed * 11) % 13)); for (let k = 0; k < n; k++) { const c = cells[k], x = (c % 4) * 24 + 4 + ((c * 5 + seed) % 7), y = Math.floor(c / 4) * 30 + 8 + ((c * 3 + seed) % 9); out += `<span style="position:absolute;left:${x}%;top:${y}%;width:24px;height:16px;border-radius:50%;background:#fff;border:1px solid #D9CDBB"><i style="position:absolute;right:-6px;top:-2px;width:9px;height:9px;border-radius:50%;background:#2B1A22"></i></span>`; } return out; },
  half(s, side) { if (s.i >= 5) return '<div class="note">Сүрэг бүгд өнгөрлөө</div>'; return `<div class="lbl" style="text-align:center">Сүрэг ${s.i + 1}/5 · ${side ? 'баруун' : 'зүүн'} хагас</div><div style="position:relative;height:130px;border-radius:16px;background:#BFD9A0">${this.flock(s.h[s.i][side], s.i * 7 + side * 3)}</div>`; },
  viewSee(s) { return this.half(s, 1) + `<div class="note" style="text-align:center">Зөв: ${s.ok}</div>`; },
  viewDo(s) { return this.half(s, 0) + `<div style="display:flex;align-items:center;gap:8px"><button class="btn" data-a="-" style="width:56px">−</button><span class="big" style="flex:1">${s.ans}</span><button class="btn" data-a="+" style="width:56px">+</button></div><div class="note" style="text-align:center">${s.last === 'ok' ? 'Зөв!' : s.last === 'bad' ? 'Буруу…' : 'Нийт хэдэн хонь вэ?'}</div><button class="btn p" data-a="ok" style="width:100%">Хариулах</button>`; }
};
const PTS = [[30,270],[60,250],[95,240],[130,225],[160,200],[175,170],[190,140],[215,120],[245,110],[275,95],[290,70],[270,45],[240,30],[205,25],[170,35],[140,50],[110,45],[80,30],[55,20]];
G.dark = {
  name: 'Харанхуй тал', sub: 'Чоноос зайлж гэртээ хүр', dur: 80000,
  see: 'Чоныг харж «Яв!/Зогс!» гэнэ', doo: 'Яв/Зогс дарна, юу ч бараг харахгүй',
  init(now) { return { pos: 0, go: false, nx: now, caught: 0, w: [3, 6, 9, 12, 15].map(k => [k, rnd(3800, 6200), Math.random()]) }; },
  total: () => PTS.length - 1, got: s => s.pos, done: s => s.pos >= PTS.length - 1,
  act(s, a, v, now) { if (a === 'g') { s.go = true; s.nx = Math.max(s.nx, now + 300); } if (a === 's') s.go = false; },
  wolfOn(s, now) { return s.w.map(([k, per, ph]) => { const f = ((now / per) + ph) % 1; return { k, f, on: f > .42 && f < .62 }; }); },
  tick(s, now) { let ch = false; if (s.go && now >= s.nx && s.pos < PTS.length - 1) { s.pos++; s.nx = now + 550; ch = true; } const hit = this.wolfOn(s, now).find(w => w.on && Math.abs(w.k - s.pos) === 0); if (hit && s.pos > 0) { s.caught++; s.pos = Math.max(0, s.pos - 3); s.go = false; ch = true; } return ch; },
  map(s, now, full) { const path = 'M' + PTS.map(p => p.join(' ')).join(' L'); const me = PTS[s.pos]; const wolves = full ? this.wolfOn(s, now).map(w => { const p = PTS[w.k]; const dx = (w.f - .52) * 260; return `<g transform="translate(${p[0] + dx - 14} ${p[1] - 10})"><path d="M2 16l6-8 4 1 4-5 2 5h6l4 7-5 4H6z" fill="${w.on ? '#FF5A5A' : '#9AA0AA'}"/></g>`; }).join('') : ''; return `<svg viewBox="0 0 320 300" style="width:100%;display:block;border-radius:16px;background:${full ? '#2A3B2A' : '#0E120E'}"><path d="${path}" fill="none" stroke="#FFD98A" stroke-width="${full ? 3 : 0}" stroke-dasharray="6 7" opacity=".8"/><g transform="translate(36 6)"><path d="M4 22q18-22 36 0z" fill="#F7F1E6"/><rect x="6" y="22" width="32" height="14" fill="#F1E6D2"/></g>${wolves}${full ? '' : `<circle cx="${me[0]}" cy="${me[1]}" r="34" fill="rgba(255,255,255,.12)"/>`}<circle cx="${me[0]}" cy="${me[1]}" r="9" fill="#C8323C" stroke="#fff" stroke-width="2"/></svg>`; },
  viewSee(s, left, now) { return this.map(s, now, true) + `<div class="note" style="text-align:center">Улаан чоно замыг хааж байна. Барьвал 3 алхам ухарна · барьсан ${s.caught}</div>`; },
  viewDo(s, left, now) { return this.map(s, now, false) + `<div class="note" style="text-align:center">${s.go ? 'Алхаж байна…' : 'Зогсож байна'} · ${Math.round(s.pos / (PTS.length - 1) * 100)}% · барьсан ${s.caught}</div><div class="row"><button class="btn" data-a="s">Зогс!</button><button class="btn p" data-a="g">Яв!</button></div>`; }
};
// ---------- helpers for more games ----------
const B = (label, a, v, p) => `<button class="btn ${p ? 'p' : ''}" data-a="${a}"${v !== undefined ? ` data-v="${v}"` : ''}>${label}</button>`;
const ROW = (...b) => `<div class="row">${b.join('')}</div>`;
const LBL = t => `<div class="lbl" style="text-align:center">${t}</div>`;
const NOTE = t => `<div class="note" style="text-align:center">${t}</div>`;
const meter = (p, c = 'var(--acc)') => `<div class="bar"><span style="width:${Math.max(0, Math.min(100, p))}%;background:${c}"></span></div>`;
const tile = (inner, sub, cls = '', st = '') => `<span class="chip ${cls}" style="${st}">${inner}<span>${sub}</span></span>`;
const tbtn = (inner, sub, a, v, st = '') => `<button class="chip" data-a="${a}" data-v="${v}" style="${st}">${inner}<span>${sub}</span></button>`;
const dot = c => `<span style="width:26px;height:26px;border-radius:50%;background:${c};border:2px solid rgba(0,0,0,.2)"></span>`;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// sequence games (one says the order, the other taps it)
function seqGame(o) {
  return {
    name: o.name, sub: o.sub, dur: o.dur, see: o.see, doo: o.doo,
    init() { return { lv: 0, codes: o.lens.map(n => o.perm ? shuffle([...Array(o.opts.length).keys()]).slice(0, n) : Array.from({length: n}, () => rnd(0, o.opts.length - 1))), inp: [], err: 0 }; },
    total: s => s.codes.reduce((a, c) => a + c.length, 0),
    got: s => s.codes.slice(0, s.lv).reduce((a, c) => a + c.length, 0) + (s.lv < s.codes.length ? s.inp.length : 0),
    done: s => s.lv >= s.codes.length,
    act(s, a, v) { if (a !== 'p' || s.lv >= s.codes.length) return; const c = s.codes[s.lv]; if (c[s.inp.length] === v) { s.inp.push(v); if (s.inp.length === c.length) { s.lv++; s.inp = []; } } else { s.err++; if (!o.keep) s.inp = []; } },
    viewSee(s) { const k = Math.min(s.lv, s.codes.length - 1), c = s.codes[k]; return LBL(`${o.unit} ${k + 1}/${s.codes.length} · зөвхөн та харна`) + `<div class="chips">${c.map((x, i) => tile(o.icon(x), o.opts[x], i < s.inp.length ? 'hit' : '')).join('')}</div>` + NOTE(`Алдаа: ${s.err}`); },
    viewDo(s) { const k = Math.min(s.lv, s.codes.length - 1), c = s.codes[k]; return LBL(`${o.unit} ${k + 1}/${s.codes.length} · ${c.length} алхам`) + `<div class="chips">${c.map((x, i) => i < s.inp.length ? tile(o.icon(s.inp[i]), o.opts[s.inp[i]], 'hit') : '<span class="chip empty"></span>').join('')}</div><div class="pad" style="grid-template-columns:repeat(${o.cols || 3},1fr)">${o.opts.map((n, i) => tbtn(o.icon(i), n, 'p', i)).join('')}</div>`; }
  };
}
// both players press together
function syncGame(o) {
  return {
    name: o.name, sub: o.sub, dur: o.dur, see: o.see, doo: o.doo, both: true,
    init() { return { ls: -1e12, ld: -1e12, used: 0, prog: 0, x: 0, miss: 0, req: o.road ? Array.from({length: o.goal + 1}, (_, i) => Math.max(-2, Math.min(2, Math.round(Math.sin(i / 3 + Math.random()) * 2)))) : null, msg: '' }; },
    total: () => o.goal, got: s => s.prog, done: s => s.prog >= o.goal,
    act(s, a, v, now, r) { if (a !== 'p' || s.prog >= o.goal) return; if (r === 's') s.ls = now; else s.ld = now; if (Math.abs(s.ls - s.ld) <= o.win && Math.min(s.ls, s.ld) > s.used) { s.used = Math.max(s.ls, s.ld); if (o.road && s.x !== s.req[s.prog + 1]) { s.miss++; s.msg = 'Замаас гарлаа'; return; } s.prog++; s.msg = 'Зэрэг!'; } },
    tick(s, now) { if (!o.road) return; for (const [t, d] of [['ls', 1], ['ld', -1]]) { if (s[t] > s.used && now - s[t] > o.win && now - s[t] < o.win + 150) { s.x = Math.max(-2, Math.min(2, s.x + d)); s.used = s[t]; s.msg = d > 0 ? 'Баруун тийш эргэлээ' : 'Зүүн тийш эргэлээ'; return true; } } },
    lane(s, show) { if (!o.road) return ''; const nxt = s.req[Math.min(s.prog + 1, o.goal)]; return `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px">${[-2, -1, 0, 1, 2].map(x => `<span style="height:34px;border-radius:8px;background:${show && x === nxt ? '#2E9E6B' : 'var(--line)'};display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff">${x === s.x ? '●' : ''}</span>`).join('')}</div>` + (show ? NOTE('Ногоон нь дараагийн зам') : NOTE('Зам хаашаа эргэхийг та харахгүй')); },
    view(s, r) { return LBL(`${o.unit} ${s.prog}/${o.goal}`) + meter(s.prog / o.goal * 100) + this.lane(s, r === 's') + NOTE(s.msg || o.hint) + B(o.btn(r), 'p', undefined, true); },
    viewSee(s) { return this.view(s, 's'); }, viewDo(s) { return this.view(s, 'd'); }
  };
}
// aim and shoot
function shotGame(o) {
  return {
    name: o.name, sub: o.sub, dur: o.dur, see: o.see, doo: o.doo,
    init() { return { ta: rnd(1, 9), tp: rnd(1, 9), wind: o.wind ? rnd(-2, 2) : 0, a: 5, p: 5, hits: 0, last: null, shots: 0 }; },
    total: () => o.goal, got: s => s.hits, done: s => s.hits >= o.goal,
    act(s, a) { if (s.hits >= o.goal) return; if (a === 'a+') s.a = Math.min(10, s.a + 1); if (a === 'a-') s.a = Math.max(0, s.a - 1); if (a === 'p+') s.p = Math.min(10, s.p + 1); if (a === 'p-') s.p = Math.max(0, s.p - 1); if (a === 'f') { s.shots++; const la = s.a + s.wind, lp = s.p; s.last = [la, lp]; if (Math.abs(la - s.ta) <= 1 && Math.abs(lp - s.tp) <= 1) { s.hits++; s.ta = rnd(1, 9); s.tp = rnd(1, 9); s.wind = o.wind ? rnd(-2, 2) : 0; s.last = null; } } },
    board(s, show) { const P = (a, p) => `left:${a * 9 + 3}%;bottom:${p * 8 + 6}%`; return `<div style="position:relative;height:170px;border-radius:16px;background:${o.bg}">${show ? `<span style="position:absolute;${P(s.ta, s.tp)};width:40px;height:40px;margin:-20px;border-radius:50%;border:4px dashed #D63A5E"></span>` : ''}${s.last ? `<span style="position:absolute;${P(s.last[0], s.last[1])};width:14px;height:14px;margin:-7px;border-radius:50%;background:#2B1A22"></span>` : ''}<span style="position:absolute;left:8px;top:6px;font-size:12px;font-weight:900;color:#fff">${o.wind && show ? `Салхи ${s.wind > 0 ? '→' : s.wind < 0 ? '←' : '·'} ${Math.abs(s.wind)}` : ''}</span></div>`; },
    viewSee(s) { return LBL(`Оносон ${s.hits}/${o.goal} · бай болон сүүлийн бууснаа харна`) + this.board(s, true) + NOTE('Хэвтээ = чиглэл, босоо = хүч'); },
    viewDo(s) { return LBL(`Оносон ${s.hits}/${o.goal} · байг та харахгүй`) + this.board(s, false) + `<div class="seg"><div class="card" style="text-align:center"><div class="lbl">Чиглэл</div><b style="font-size:26px">${s.a}</b>${ROW(B('−', 'a-'), B('+', 'a+'))}</div><div class="card" style="text-align:center"><div class="lbl">Хүч</div><b style="font-size:26px">${s.p}</b>${ROW(B('−', 'p-'), B('+', 'p+'))}</div></div>` + B(o.fire, 'f', undefined, true); }
  };
}
// ---- the rest of the games ----
const FOLD = ['Дугуй', 'Хавтгай', 'Сэвсгэр'];
G.buuz = seqGame({ name: 'Бууз чимхэх', sub: 'Захиалгыг хурдан чимх', dur: 90000, see: 'Захиалгыг харж хэлнэ', doo: 'Хэлбэрийг дарааллаар чимхэнэ', unit: 'Захиалга', lens: [4, 5, 6], opts: FOLD, icon: i => `<svg width="30" height="24" viewBox="0 0 30 24"><path d="${['M3 18q12-22 24 0z', 'M2 18q13-10 26 0z', 'M4 19q4-16 11-16t11 16z'][i]}" fill="#F1E6D2" stroke="#B8A27A" stroke-width="2"/></svg>` });
const GER = ['Хана', 'Хаалга', 'Багана', 'Тооно', 'Унь', 'Бүрээс', 'Бүслүүр'];
G.ger = seqGame({ name: 'Гэр барих', sub: 'Зөв дарааллаар бос', dur: 90000, see: 'Барих дарааллыг хэлнэ', doo: 'Хэсгүүдийг дарааллаар тавина', unit: 'Гэр', lens: [7], perm: true, keep: true, opts: GER, icon: i => `<b style="font-size:20px">${i + 1}</b>` });
const BEAD = ['#C8323C', '#3F6FC9', '#F2C14E', '#2E8B6A', '#FFFFFF', '#E7A6C0'], BEADN = ['Улаан', 'Хөх', 'Шар', 'Ногоон', 'Цагаан', 'Ягаан'];
G.beads = seqGame({ name: 'Сувс хэлхэх', sub: 'Хээг яг давт', dur: 90000, see: 'Хээг өнгөөр нь хэлнэ', doo: 'Сувсыг дарааллаар хэлхэнэ', unit: 'Зүүлт', lens: [6, 8], keep: true, opts: BEADN, icon: i => dot(BEAD[i]) });
const SHF = ['Морь', 'Тэмээ', 'Шагай', 'Уул'];
G.qshagai = seqGame({ name: 'Хурдан шагай', sub: 'Турбо · хослолыг хурдан дар', dur: 60000, see: 'Шагайн хослолыг хэлнэ', doo: '4 талаас зөвийг дарна', unit: 'Хослол', lens: [3, 3, 4, 4, 5], cols: 2, opts: SHF, icon: i => `<b style="font-size:22px">${['М', 'Т', 'Х', 'Я'][i]}</b>` });
G.horse = syncGame({ name: 'Хос морь', sub: 'Хоёулаа нэг хэмнэлээр', dur: 70000, see: 'Хамт дарна: «Одоо!»', doo: 'Хамт дарна', unit: 'Давхисан', goal: 25, win: 500, hint: 'Хоёулаа хагас секундын дотор дарвал морь давхина', btn: r => r === 's' ? 'Сараагийн морь — дар' : 'Миний морь — дар' });
G.eagle = syncGame({ name: 'Бөхийн дэвээ', sub: 'Турбо · яг зэрэг дэв', dur: 60000, see: 'Хамт дарна', doo: 'Хамт дарна', unit: 'Дэвсэн', goal: 18, win: 300, hint: '0.3 секундын дотор зэрэг дарвал дэвнэ', btn: () => 'Дэвэх' });
G.cart = syncGame({ name: 'Үхэр тэрэг', sub: 'Турбо · хоёр дугуй', dur: 70000, see: 'Зүүн дугуйг эргүүлж, замыг хардаг', doo: 'Баруун дугуйг эргүүлнэ', unit: 'Явсан', goal: 15, win: 450, road: true, hint: 'Зэрэг дарвал урагшилна, ганцаараа дарвал эргэнэ', btn: r => r === 's' ? 'Зүүн дугуй' : 'Баруун дугуй' });
G.raft = syncGame({ name: 'Сал гатлах', sub: 'Зэрэг сэлүүрд, чулуунаас зайл', dur: 75000, see: 'Зүүн сэлүүр, чулууг хардаг', doo: 'Баруун сэлүүр', unit: 'Гатласан', goal: 15, win: 450, road: true, hint: 'Зэрэг сэлүүрдвэл урагшилна, ганцаараа бол эргэнэ', btn: r => r === 's' ? 'Зүүн сэлүүр' : 'Баруун сэлүүр' });
G.flick = shotGame({ name: 'Шагай няслах', sub: 'Чиглэл, хүчээ тааруул', dur: 80000, see: 'Байг харж зааж өгнө', doo: 'Чиглэл, хүч тохируулж няслана', goal: 5, fire: 'Нясла', bg: '#A8714E' });
G.arrow = shotGame({ name: 'Сур харваа', sub: 'Турбо · салхийг тооц', dur: 60000, see: 'Салхи, байг хэлнэ', doo: 'Онилж харвана', goal: 3, wind: true, fire: 'Харвах', bg: 'linear-gradient(#9FD0F5,#CFE3B0)' });
G.airag = {
  name: 'Айраг бүлэх', sub: 'Ээлжлэн, хэмнэлээр', dur: 60000, see: 'Ээлжлэн бүлнэ', doo: 'Ээлжлэн бүлнэ', both: true,
  init() { return { n: 0, lr: '', lt: 0, bad: 0, msg: '' }; }, total: () => 30, got: s => s.n, done: s => s.n >= 30,
  act(s, a, v, now, r) { if (a !== 'p' || s.n >= 30) return; const gap = now - s.lt; if (r === s.lr) { s.bad++; s.msg = 'Ээлжээ хүлээ!'; } else if (s.lr && (gap < 200 || gap > 1600)) { s.bad++; s.msg = gap < 200 ? 'Хэт хурдан' : 'Хэт удаан'; } else { s.n++; s.msg = 'Сайн!'; } s.lr = r; s.lt = now; },
  view(s, r) { return LBL(`Бүлсэн ${s.n}/30 · асгасан ${s.bad}`) + meter(s.n / 30 * 100, '#C9A46A') + NOTE(s.msg || 'Нэг нь, дараа нь нөгөө нь. 0.2–1.6 секундын зайтай') + `<div class="big" style="font-size:22px">${s.lr === r ? 'Хамтрагчийн ээлж' : 'Таны ээлж байж магадгүй'}</div>` + B('Бүл!', 'p', undefined, true); },
  viewSee(s) { return this.view(s, 's'); }, viewDo(s) { return this.view(s, 'd'); }
};
G.fiddle = {
  name: 'Морин хуур дуэт', sub: 'Нот бүрийг цагт нь', dur: 40000, see: 'Нарийн утсаа тоглоно', doo: 'Бүдүүн утсаа тоглоно', both: true,
  init() { return { t0: 0, notes: Array.from({length: 18}, (_, i) => [2500 + i * 1700 + rnd(-200, 200), Math.random() < .5 ? 's' : 'd', 0]), miss: 0 }; },
  total: () => 18, got: s => s.notes.filter(n => n[2]).length, done: s => s.t0 && s.notes.every(n => n[2] || false) ,
  tick(s, now) { if (!s.t0) { s.t0 = now; return true; } },
  act(s, a, v, now, r) { if (a !== 'p' || !s.t0) return; const t = now - s.t0; const n = s.notes.find(n => !n[2] && n[1] === r && Math.abs(n[0] - t) <= 450); if (n) n[2] = 1; else s.miss++; },
  view(s, r, now) { const t = s.t0 ? now - s.t0 : 0; const col = x => x === 's' ? 30 : 70; return LBL(`Тоглосон ${this.got(s)}/18 · алдсан ${s.miss}`) + `<div style="position:relative;height:220px;border-radius:16px;background:#2E1F3D;overflow:hidden"><span style="position:absolute;left:0;right:0;top:180px;height:4px;background:#FFD98A"></span>${s.notes.filter(n => !n[2] && n[0] - t < 2200 && n[0] - t > -500).map(n => `<span style="position:absolute;left:${col(n[1])}%;top:${180 - (n[0] - t) / 2200 * 180}px;width:60px;margin-left:-30px;height:16px;border-radius:8px;background:${n[1] === 's' ? '#FAD4DC' : '#D5E3FA'};${n[1] === r ? 'outline:3px solid #fff' : 'opacity:.6'}"></span>`).join('')}<span style="position:absolute;left:${col(r)}%;bottom:6px;transform:translateX(-50%);font-size:12px;font-weight:900;color:#fff">таны утас</span></div>` + B('Утас татах', 'p', undefined, true); },
  viewSee(s, l, now) { return this.view(s, 's', now); }, viewDo(s, l, now) { return this.view(s, 'd', now); }
};
const TRIPQ = [['Уул', 'Нуур'], ['Зун', 'Өвөл'], ['Морь', 'Машин'], ['Гэрт хонох', 'Майханд'], ['Хорхог', 'Бууз'], ['Өглөө эрт', 'Орой оройтож']];
G.trip = {
  name: 'Нэг аялал', sub: 'Хамтдаа шийд', dur: 70000, see: 'Хоёулаа сонгоно', doo: 'Хоёулаа сонгоно', both: true,
  init() { return { i: 0, ps: -1, pd: -1, ok: 0, log: [] }; }, total: () => 6, got: s => s.ok, done: s => s.i >= 6,
  act(s, a, v, now, r) { if (a !== 'c' || s.i >= 6) return; if (r === 's') s.ps = v; else s.pd = v; if (s.ps >= 0 && s.pd >= 0) { const ag = s.ps === s.pd; if (ag) s.ok++; s.log.push(ag ? TRIPQ[s.i][s.ps] : '≠'); s.i++; s.ps = -1; s.pd = -1; } },
  view(s, r) { if (s.i >= 6) return NOTE('Аялал төлөвлөгдлөө'); const q = TRIPQ[s.i], mine = r === 's' ? s.ps : s.pd, his = r === 's' ? s.pd : s.ps; return LBL(`Асуулт ${s.i + 1}/6 · хоёулаа ижил сонговол оноо`) + `<div class="seg">${q.map((t, k) => `<button class="btn ${mine === k ? 'p' : ''}" data-a="c" data-v="${k}" style="height:80px;font-size:18px">${t}</button>`).join('')}</div>` + NOTE(his >= 0 ? 'Хамтрагч сонгосон, та ярилцаад сонго' : 'Ярилцаад сонгоорой') + (s.log.length ? NOTE('Та хоёрын аялал: ' + s.log.map(esc).join(' · ')) : ''); },
  viewSee(s) { return this.view(s, 's'); }, viewDo(s) { return this.view(s, 'd'); }
};
G.caravan = {
  name: 'Тэмээн жин', sub: 'Шуургаас зайл', dur: 60000, see: 'Ирэх шуургыг хэлнэ', doo: 'Жинг зүүн/баруун тийш хөтөлнө',
  init(now) { return { q: Array.from({length: 14}, () => rnd(0, 2)), i: 0, x: 1, ok: 0, due: now + 4000, msg: '' }; }, total: () => 14, got: s => s.ok, done: s => s.i >= 14,
  act(s, a) { if (a === 'l') s.x = Math.max(0, s.x - 1); if (a === 'r') s.x = Math.min(2, s.x + 1); },
  tick(s, now) { if (s.i < 14 && now > s.due) { const hit = s.q[s.i] === s.x; if (!hit) s.ok++; s.msg = hit ? 'Шуурганд орлоо!' : 'Аюулгүй'; s.i++; s.due = now + Math.max(1800, 3200 - s.i * 90); return true; } },
  lanes(s, show) { return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${[0, 1, 2].map(x => `<div style="height:120px;border-radius:12px;background:#E8B96F;position:relative">${show ? s.q.slice(s.i, s.i + 3).map((l, j) => l === x ? `<span style="position:absolute;left:50%;top:${10 + (2 - j) * 30}px;transform:translateX(-50%);width:${40 - j * 8}px;height:${22 - j * 4}px;border-radius:50%;background:rgba(90,60,30,${.85 - j * .25})"></span>` : '').join('') : ''}${s.x === x ? `<span style="position:absolute;left:50%;bottom:6px;transform:translateX(-50%)">${sym(1, 34)}</span>` : ''}</div>`).join('')}</div>`; },
  viewSee(s) { return LBL(`Шуурга ${Math.min(s.i + 1, 14)}/14 · доод нь хамгийн ойр`) + this.lanes(s, true) + NOTE(s.msg); },
  viewDo(s) { return LBL(`Шуурга ${Math.min(s.i + 1, 14)}/14 · шуургыг та харахгүй`) + this.lanes(s, false) + NOTE(s.msg) + ROW(B('◀ Зүүн', 'l'), B('Баруун ▶', 'r', undefined, true)); }
};
G.kite = {
  name: 'Цаасан шувуу', sub: 'Салхиа даган тат, сулла', dur: 60000, see: 'Салхины хүчийг хэлнэ', doo: 'Тат эсвэл сулла',
  init(now) { return { w: 3, h: 10, mode: 'pull', nx: now + 2500, nt: now + 500 }; }, total: () => 100, got: s => s.h, done: s => s.h >= 100,
  act(s, a) { if (a === 'pull' || a === 'let') s.mode = a; },
  tick(s, now) { let ch = false; if (now > s.nx) { s.w = rnd(1, 5); s.nx = now + rnd(1800, 3200); ch = true; } if (now > s.nt) { const good = (s.w >= 3 && s.mode === 'let') || (s.w <= 2 && s.mode === 'pull'); s.h = Math.max(0, Math.min(100, s.h + (good ? 3 : -2))); s.nt = now + 500; ch = true; } return ch; },
  viewSee(s) { return LBL('Салхи (3+ бол сулла, 2- бол тат)') + `<div class="big">${'≋'.repeat(s.w)}<div class="lbl">хүч ${s.w}</div></div>` + meter(s.h, '#3F8FD9') + NOTE(`Өндөр ${s.h}`); },
  viewDo(s) { return LBL('Салхийг та мэдэхгүй') + `<div style="position:relative;height:140px;border-radius:16px;background:linear-gradient(#9FD0F5,#EAF5FC)"><span style="position:absolute;left:50%;bottom:${s.h * 1.1}px;transform:translateX(-50%) rotate(45deg);width:30px;height:30px;background:#D63A5E"></span></div>` + NOTE(`Одоо: ${s.mode === 'pull' ? 'Татаж байна' : 'Сулалж байна'}`) + ROW(B('Сулла', 'let', undefined, s.mode === 'let'), B('Тат', 'pull', undefined, s.mode === 'pull')); }
};
G.aaruul = {
  name: 'Ааруул хатаах', sub: 'Турбо · бороонд бүү норго', dur: 60000, see: 'Тэнгэрийг харж хэлнэ', doo: 'Гаргах эсвэл оруулах',
  init(now) { return { wx: Array.from({length: 30}, () => Math.random() < .6 ? 'sun' : 'rain'), i: 0, out: false, dry: 0, nx: now + 3000, nt: now + 500 }; }, total: () => 100, got: s => s.dry, done: s => s.dry >= 100,
  act(s, a) { if (a === 'in') s.out = false; if (a === 'out') s.out = true; },
  tick(s, now) { let ch = false; if (now > s.nx) { s.i = Math.min(29, s.i + 1); s.nx = now + rnd(2200, 3500); ch = true; } if (now > s.nt) { if (s.out) s.dry = Math.max(0, Math.min(100, s.dry + (s.wx[s.i] === 'sun' ? 3 : -6))); s.nt = now + 500; ch = true; } return ch; },
  viewSee(s) { return LBL('Одоо → дараа нь') + `<div class="chips">${s.wx.slice(s.i, s.i + 3).map((w, j) => tile(`<b style="font-size:26px">${w === 'sun' ? '☀' : '☂'}</b>`, w === 'sun' ? 'Нар' : 'Бороо', '', j ? 'opacity:.55' : '')).join('')}</div>` + meter(s.dry, '#C9A46A') + NOTE(`Хатсан ${s.dry}% · ааруул ${s.out ? 'гадаа' : 'гэрт'}`); },
  viewDo(s) { return LBL('Тэнгэрийг та харахгүй') + `<div class="big">${s.out ? 'Гадаа' : 'Гэрт'}</div>` + meter(s.dry, '#C9A46A') + ROW(B('Гэрт оруулах', 'in', undefined, !s.out), B('Гадаа гаргах', 'out', undefined, s.out)); }
};
G.fire = {
  name: 'Гал түлэх', sub: 'Турбо · галаа тааруул', dur: 60000, see: 'Галын хэмжээг хэлнэ', doo: 'Аргал нэмнэ',
  init(now) { return { L: 50, zone: 0, nt: now + 500 }; }, total: () => 60, got: s => s.zone, done: s => s.zone >= 60,
  act(s, a) { if (a === 'add') s.L = Math.min(100, s.L + 11); },
  tick(s, now) { if (now > s.nt) { s.L = Math.max(0, s.L - rnd(2, 6)); if (s.L >= 40 && s.L <= 65) s.zone++; s.nt = now + 500; return true; } },
  viewSee(s) { return LBL('Гал (40–65 бол яг таарсан)') + `<div style="position:relative;height:18px;border-radius:999px;background:linear-gradient(90deg,#4A4E58,#2E9E6B 40%,#2E9E6B 65%,#D63A5E)"><span style="position:absolute;top:-5px;left:calc(${s.L}% - 4px);width:8px;height:28px;border-radius:4px;background:#fff;border:2px solid #2B1A22"></span></div>` + NOTE(`Таарсан хугацаа ${Math.round(s.zone / 2)}/30 сек`); },
  viewDo(s) { return LBL('Галыг та харахгүй, утаа л харна') + `<div class="big" style="opacity:${.3 + s.L / 140}">≈≈≈</div>` + NOTE(`Таарсан ${Math.round(s.zone / 2)}/30 сек`) + B('Аргал нэмэх', 'add', undefined, true); }
};
G.herd = {
  name: 'Хонь хашаалах', sub: 'Тамгатай хонио ав', dur: 70000, see: 'Тамгатай хонийг заана', doo: 'Хонийг хашаанд оруулна',
  init() { return { r: 0, marks: [shuffle([...Array(16).keys()]).slice(0, 6), shuffle([...Array(16).keys()]).slice(0, 7)], got: [], err: 0 }; },
  total: () => 13, got: s => (s.r ? 6 : 0) + s.got.length, done: s => s.r >= 2,
  act(s, a, v) { if (a !== 'p' || s.r >= 2) return; const m = s.marks[s.r]; if (s.got.includes(v)) return; if (m.includes(v)) { s.got.push(v); if (s.got.length === m.length) { s.r++; s.got = []; } } else s.err++; },
  grid(s, show, btn) { const m = s.marks[Math.min(s.r, 1)]; return `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${[...Array(16).keys()].map(i => { const got = s.got.includes(i), mk = show && m.includes(i); const inner = `<b style="font-size:20px">${got ? '✓' : i + 1}</b><span>${mk ? 'тамгатай' : 'хонь'}</span>`; const st = `width:auto;height:58px;${mk ? 'border-color:#D63A5E;background:#FFF0F3' : ''}${got ? ';background:#E3F3EA;border-color:#2E9E6B' : ''}`; return btn ? `<button class="chip" data-a="p" data-v="${i}" style="${st}">${inner}</button>` : `<span class="chip" style="${st}">${inner}</span>`; }).join('')}</div>`; },
  viewSee(s) { return LBL(`Сүрэг ${Math.min(s.r + 1, 2)}/2 · тамгатайг та л харна`) + this.grid(s, true, false) + NOTE(`Буруу: ${s.err}`); },
  viewDo(s) { return LBL(`Сүрэг ${Math.min(s.r + 1, 2)}/2 · бүгд адилхан харагдана`) + this.grid(s, false, true); }
};
G.diff = {
  name: 'Ялгааг ол', sub: 'Хоёр зураг арай өөр', dur: 80000, see: 'Өөрийн зургийг тайлбарлана', doo: 'Ялгаатай нүдийг дарна', both: false,
  init() { const a = Array.from({length: 16}, () => rnd(0, 8)); const d = shuffle([...Array(16).keys()]).slice(0, 5); const b = a.map((x, i) => d.includes(i) ? (x + rnd(1, 8)) % 9 : x); return { a, b, d, f: [], err: 0 }; },
  total: () => 5, got: s => s.f.length, done: s => s.f.length >= 5,
  act(s, a, v) { if (a !== 'p' || s.f.includes(v)) return; if (s.d.includes(v)) s.f.push(v); else s.err++; },
  grid(s, arr, btn) { return `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${arr.map((x, i) => { const f = s.f.includes(i); const st = `width:auto;height:58px;${f ? 'background:#E3F3EA;border-color:#2E9E6B' : ''}`; return btn ? `<button class="chip" data-a="p" data-v="${i}" style="${st}">${sym(x, 24)}<span>${i + 1}</span></button>` : `<span class="chip" style="${st}">${sym(x, 24)}<span>${i + 1}</span></span>`; }).join('')}</div>`; },
  viewSee(s) { return LBL(`Таны зураг · олсон ${s.f.length}/5`) + this.grid(s, s.a, false); },
  viewDo(s) { return LBL(`Таны зураг · ялгаатайг дар · буруу ${s.err}`) + this.grid(s, s.b, true); }
};
const SHP = ['Дугуй', 'Гурвалжин', 'Дөрвөлжин', 'Од'];
const shp = (i, c = '#D63A5E') => `<svg width="26" height="26" viewBox="0 0 26 26">${['<circle cx="13" cy="13" r="10"', '<path d="M13 3l11 20H2z"', '<rect x="4" y="4" width="18" height="18" rx="3"', '<path d="M13 2l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"'][i]} fill="${c}"/></svg>`;
G.draw = {
  name: 'Хос зураач', sub: 'Зургийг яг давт', dur: 90000, see: 'Зургийг тайлбарлана', doo: 'Дүрсийг байрлуулна',
  mk() { const cells = shuffle([...Array(9).keys()]).slice(0, 4); const t = Array(9).fill(-1); cells.forEach(c => t[c] = rnd(0, 3)); return t; },
  init() { return { r: 0, t: [this.mk(), this.mk(), this.mk()], g: Array(9).fill(-1), tool: 0 }; },
  total: () => 3, got: s => s.r, done: s => s.r >= 3,
  act(s, a, v) { if (s.r >= 3) return; if (a === 't') s.tool = v; if (a === 'c') { s.g[v] = s.g[v] === s.tool ? -1 : s.tool; if (s.g.join() === s.t[s.r].join()) { s.r++; s.g = Array(9).fill(-1); } } },
  board(arr, btn) { return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${arr.map((x, i) => btn ? `<button class="chip" data-a="c" data-v="${i}" style="width:auto;height:70px">${x >= 0 ? shp(x) : ''}<span>${i + 1}</span></button>` : `<span class="chip" style="width:auto;height:70px">${x >= 0 ? shp(x) : ''}<span>${i + 1}</span></span>`).join('')}</div>`; },
  viewSee(s) { return LBL(`Зураг ${Math.min(s.r + 1, 3)}/3 · зөвхөн та харна`) + this.board(s.t[Math.min(s.r, 2)], false); },
  viewDo(s) { return LBL(`Зураг ${Math.min(s.r + 1, 3)}/3 · дүрсээ сонгоод нүдээ дар`) + `<div class="chips">${SHP.map((n, i) => `<button class="chip" data-a="t" data-v="${i}" style="${s.tool === i ? 'border-color:#D63A5E;border-width:3px' : ''}">${shp(i)}<span>${n}</span></button>`).join('')}</div>` + this.board(s.g, true); }
};
G.stars = {
  name: 'Од холбох', sub: 'Од эрхсийг холбо', dur: 90000, see: 'Аль одыг холбохыг хэлнэ', doo: 'Хоёр одыг дарж холбоно',
  mk() { const o = shuffle([...Array(8).keys()]).slice(0, 6); return o.slice(1).map((x, i) => [o[i], x].sort().join('-')); },
  init() { return { pos: Array.from({length: 8}, (_, i) => [10 + (i % 4) * 26 + rnd(-6, 6), 18 + Math.floor(i / 4) * 50 + rnd(-8, 8)]), r: 0, t: [this.mk(), this.mk()], f: [], sel: -1, err: 0 }; },
  total: () => 10, got: s => s.r * 5 + s.f.length, done: s => s.r >= 2,
  act(s, a, v) { if (a !== 'k' || s.r >= 2) return; if (s.sel < 0 || s.sel === v) { s.sel = s.sel === v ? -1 : v; return; } const e = [s.sel, v].sort().join('-'); s.sel = -1; if (s.t[s.r].includes(e) && !s.f.includes(e)) { s.f.push(e); if (s.f.length === 5) { s.r++; s.f = []; } } else s.err++; },
  sky(s, show, btn) { const T = s.t[Math.min(s.r, 1)]; const line = (e, c, w) => { const [p, q] = e.split('-').map(Number); return `<line x1="${s.pos[p][0]}" y1="${s.pos[p][1]}" x2="${s.pos[q][0]}" y2="${s.pos[q][1]}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${c === '#FFD98A' ? '' : '3 3'}"/>`; }; return `<div style="position:relative"><svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:230px;display:block;background:#1A2340;border-radius:16px">${show ? T.map(e => line(e, '#8A93B8', .8)).join('') : ''}${s.f.map(e => line(e, '#FFD98A', 1.2)).join('')}</svg>${s.pos.map((p, i) => btn ? `<button data-a="k" data-v="${i}" style="position:absolute;left:${p[0]}%;top:${p[1] * 2.3}px;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;border:${s.sel === i ? '3px solid #D63A5E' : '0'};background:#fff;font-weight:900;color:#1A2340">${i + 1}</button>` : `<span style="position:absolute;left:${p[0]}%;top:${p[1] * 2.3}px;transform:translate(-50%,-50%);width:28px;height:28px;border-radius:50%;background:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;color:#1A2340">${i + 1}</span>`).join('')}</div>`; },
  viewSee(s) { return LBL(`Од эрхэс ${Math.min(s.r + 1, 2)}/2 · саарал зураасыг та л харна`) + this.sky(s, true, false) + NOTE(`Холбосон ${s.f.length}/5 · буруу ${s.err}`); },
  viewDo(s) { return LBL(`Од эрхэс ${Math.min(s.r + 1, 2)}/2 · хоёр одыг дараалан дар`) + this.sky(s, false, true); }
};
G.mirror = {
  name: 'Толин төөрдөг', sub: 'Хоёр дүр толин тусгал', dur: 90000, see: 'Ханыг харж чиглүүлнэ', doo: 'Нэг товчоор хоёр дүрийг хөдөлгөнө',
  init() { for (;;) { const w = shuffle([...Array(25).keys()].filter(i => ![20, 24, 4, 0].includes(i))).slice(0, 6); const s = { w, a: 20, b: 24, ga: 4, gb: 0 }; if (this.solv(s)) return { ...s, d0: this.dist(s) }; } },
  mv(s, p, dx, dy) { const x = p % 5 + dx, y = Math.floor(p / 5) + dy; if (x < 0 || x > 4 || y < 0 || y > 4) return p; const n = y * 5 + x; return s.w.includes(n) ? p : n; },
  solv(s) { const seen = new Set([s.a + ',' + s.b]); const q = [[s.a, s.b]]; while (q.length) { const [a, b] = q.shift(); if (a === s.ga && b === s.gb) return true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [this.mv(s, a, dx, dy), this.mv(s, b, -dx, dy)]; if (!seen.has(k.join())) { seen.add(k.join()); q.push(k); } } } return false; },
  dist(s) { const d = (p, g) => Math.abs(p % 5 - g % 5) + Math.abs(Math.floor(p / 5) - Math.floor(g / 5)); return d(s.a, s.ga) + d(s.b, s.gb); },
  total: s => s.d0, got: s => Math.max(0, s.d0 - G.mirror.dist(s)), done: s => s.a === s.ga && s.b === s.gb,
  act(s, a) { const D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[a]; if (!D) return; s.a = this.mv(s, s.a, D[0], D[1]); s.b = this.mv(s, s.b, -D[0], D[1]); },
  board(s, walls) { return `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px">${[...Array(25).keys()].map(i => `<span style="height:44px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:${walls && s.w.includes(i) ? '#2B1A22' : 'var(--card)'};border:2px solid ${i === s.ga ? '#3F6FC9' : i === s.gb ? '#C8323C' : 'var(--line)'}">${i === s.a ? dot('#3F6FC9') : ''}${i === s.b ? dot('#C8323C') : ''}</span>`).join('')}</div>`; },
  viewSee(s) { return LBL('Хар нь хана · хүрээ нь гарц') + this.board(s, true); },
  viewDo(s) { return LBL('Ханыг та харахгүй · улаан дүр зүүн/баруунаараа эсрэг явна') + this.board(s, false) + `<div class="row">${B('◀', 'l')}${B('▲', 'u')}${B('▼', 'd')}${B('▶', 'r')}</div>`; }
};
const DEEL = ['#C8323C', '#3F6FC9', '#2E8B6A', '#F2C14E'], DEELN = ['Улаан', 'Хөх', 'Ногоон', 'Шар'], HAT = ['Лоовууз', 'Тоорцог', 'Малгайгүй'], BELT = ['Цэнхэр', 'Шар', 'Улаан', 'Ногоон'], BOOT = ['Гутал', 'Шаахай', 'Монгол гутал'];
const SLOTS = [['Дээл', DEELN], ['Малгай', HAT], ['Бүс', BELT], ['Гутал', BOOT]];
G.dress = {
  name: 'Хувцаслах', sub: 'Зурагтай яг адил', dur: 90000, see: 'Хувцасны зургийг тайлбарлана', doo: 'Хувцсыг солино',
  mk() { return SLOTS.map(([, o]) => rnd(0, o.length - 1)); },
  init() { return { r: 0, t: [this.mk(), this.mk(), this.mk()], c: [0, 0, 0, 0], err: 0 }; },
  total: () => 3, got: s => s.r, done: s => s.r >= 3,
  act(s, a, v) { if (s.r >= 3) return; if (a === 'n') s.c[v] = (s.c[v] + 1) % SLOTS[v][1].length; if (a === 'ok') { if (s.c.join() === s.t[s.r].join()) { s.r++; s.c = [0, 0, 0, 0]; } else s.err++; } },
  look(c) { return `<div class="chips">${SLOTS.map(([n, o], i) => tile(i === 0 ? dot(DEEL[c[0]]) : `<b style="font-size:13px">${o[c[i]]}</b>`, n, '', 'width:76px')).join('')}</div>`; },
  viewSee(s) { const t = s.t[Math.min(s.r, 2)]; return LBL(`Дүр ${Math.min(s.r + 1, 3)}/3 · зураг`) + this.look(t) + NOTE(SLOTS.map(([n, o], i) => `${n}: ${o[t[i]]}`).join(' · ')); },
  viewDo(s) { return LBL(`Дүр ${Math.min(s.r + 1, 3)}/3 · дарж солино · буруу ${s.err}`) + `<div class="chips">${SLOTS.map(([n, o], i) => tbtn(i === 0 ? dot(DEEL[s.c[0]]) : `<b style="font-size:13px">${o[s.c[i]]}</b>`, n, 'n', i, 'width:76px;height:80px')).join('')}</div>` + B('Шалгах', 'ok', undefined, true); }
};

const MAIN = ['code', 'dark', 'buuz', 'ger', 'draw', 'diff', 'herd', 'horse', 'flick', 'trip', 'caravan', 'airag', 'raft', 'kite', 'stars', 'mirror', 'beads', 'fiddle', 'dress'];
const TURBO = ['qshagai', 'aaruul', 'gate', 'fire', 'tea', 'sheep', 'camel', 'arrow', 'cart', 'eagle'];
const ORDER = [...MAIN, ...TURBO];
// ---- дизайнтай таарсан тоглоомууд (MG*/TB*) ----
const BUUZ = ['Үхэр', 'Хонь', 'Тахиа', 'Байцаа', 'Төмс', 'Сонгино', 'Сармис', 'Ногоогүй'];
G.buuz = {
  name: 'Бууз чимхэх', sub: 'Захиалгыг хурдан чимх', dur: 90000, see: 'Захиалгыг харж хэлнэ', doo: 'Орцыг аяганд хийж чимхэнэ',
  init() { return { i: 0, ok: 0, err: 0, bowl: [], msg: '', ord: Array.from({ length: 8 }, (_, k) => shuffle([...Array(8).keys()]).slice(0, k < 3 ? 2 : 3).sort((a, b) => a - b)) }; },
  total: () => 8, got: s => s.ok, done: s => s.i >= 8,
  act(s, a, v) { if (s.i >= 8) return; if (a === 'a' && v >= 0 && v < 8 && s.bowl.length < 3 && !s.bowl.includes(v)) { s.bowl.push(v); s.msg = ''; }
    if (a === 'c') s.bowl = [];
    if (a === 'p' && s.bowl.length) { const ok = s.bowl.slice().sort((x, y) => x - y).join() === s.ord[s.i].join(); if (ok) { s.ok++; s.i++; s.msg = 'Бууз бэлэн!'; } else { s.err++; s.msg = 'Захиалга таарсангүй'; } s.bowl = []; } },
  viewSee(s) { return LBL('Захиалга: ' + (s.ord[Math.min(s.i, 7)] || []).map(i => BUUZ[i]).join(', ')); }, viewDo(s) { return LBL('Аяга: ' + s.bowl.map(i => BUUZ[i]).join(', ')); }
};
const GERK = [['Хаалга', ['Улаан', 'Цэнхэр', 'Ногоон']], ['Тал', ['Зүүн', 'Баруун']], ['Туурга', ['Цагаан', 'Хээтэй']], ['Тооно', ['Модон', 'Алтан']], ['Бүс', ['Улаан', 'Цэнхэр']]];
G.ger = {
  name: 'Гэр барих', sub: 'Захиалгын дагуу гэр бос', dur: 90000, see: 'Ямар гэр барихыг хэлнэ', doo: 'Гэрийн хэсгүүдийг сонгоно',
  init() { return { i: 0, ok: 0, err: 0, cur: [0, 0, 0, 0, 0], res: '', t: Array.from({ length: 4 }, () => GERK.map(k => rnd(0, k[1].length - 1))) }; },
  total: () => 4, got: s => s.ok, done: s => s.i >= 4,
  act(s, a, v) { if (s.i >= 4) return; if (a === 'set') { const k = Math.floor(v / 10), x = v % 10; if (GERK[k] && x < GERK[k][1].length) { s.cur[k] = x; s.res = ''; } }
    if (a === 'chk') { if (s.cur.join() === s.t[s.i].join()) { s.ok++; s.i++; s.res = 'ok'; s.cur = [0, 0, 0, 0, 0]; } else { s.err++; s.res = 'bad'; } } },
  viewSee(s) { return LBL((s.t[Math.min(s.i, 3)] || []).map((x, k) => GERK[k][0] + ': ' + GERK[k][1][x]).join(' · ')); }, viewDo(s) { return LBL('Гэр ' + (s.i + 1) + '/4'); }
};
const DARKP = [[40, 330], [60, 300], [80, 270], [110, 250], [140, 240], [170, 228], [195, 205], [205, 180], [210, 150], [225, 125], [250, 105], [275, 85], [295, 62]];
const DARKW = [[312, 7000, 1], [252, 9000, -1], [202, 11000, 1], [142, 6000, -1], [92, 8500, 1]];
const darkWolfX = (j, t) => { const [, T, d] = DARKW[j], f = (t % T) / T; return (d > 0 ? -60 + 440 * f : 380 - 440 * f) + 17; };
G.dark = {
  name: 'Харанхуй тал', sub: 'Чоноос зайлж гэртээ хүр', dur: 80000, see: 'Чоныг харж «Яв!/Зогс!» гэнэ', doo: 'Яв/Зогс дарна, чоныг харахгүй',
  init(now) { return { t0: now, pos: 0, go: false, nx: now, caught: 0, hit: 0 }; },
  total: () => DARKP.length - 1, got: s => s.pos, done: s => s.pos >= DARKP.length - 1,
  act(s, a, v, now) { if (a === 'g' && !s.go) { s.go = true; s.nx = now + 700; } if (a === 's') s.go = false; },
  tick(s, now) { let ch = false; if (s.go && now >= s.nx && s.pos < DARKP.length - 1) { s.pos++; s.nx = now + 700; ch = true; }
    const p = DARKP[s.pos], t = now - s.t0;
    if (s.pos > 0 && s.pos < DARKP.length - 1 && now - s.hit > 1500 && DARKW.some(([y], j) => Math.abs(y - p[1]) < 24 && Math.abs(darkWolfX(j, t) - p[0]) < 26)) { s.caught++; s.pos = Math.max(0, s.pos - 3); s.go = false; s.hit = now; ch = true; }
    return ch; },
  viewSee(s) { return LBL('Алхсан ' + s.pos + '/12 · баригдсан ' + s.caught); }, viewDo(s) { return LBL('Алхсан ' + s.pos + '/12'); }
};
const score = (g, s, left) => { const pct = Math.min(1, G[g].got(s) / G[g].total(s)); return Math.round(pct * 1000) + (G[g].done(s) ? Math.floor(left / 100) : 0); };
