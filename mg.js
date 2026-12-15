// Мини тоглоомын дизайн дэлгэцүүдийг серверийн төлөвтэй холбох адаптерууд.
// MGA[тоглоом] = { d: дизайны нэр, vals(s, R, c) } — R: 's' (хардаг) | 'd' (хийдэг); c.act(a, v) серверт илгээнэ.
const MGA = {};
const qt = t => `«${t}»`;
const bold = t => `<b style="color: #C42F55">${t}</b>`;

// Нууц код — дизайны тэмдгийн дараалал → серверийн SYM индекс
const CODE_N = ['Шагай', 'Морь', 'Өлзий', 'Тэмээ', 'Нар', 'Сар', 'Гал', 'Ус', 'Уул'];
const CODE_MAP = CODE_N.map(n => SYM.findIndex(x => x[0] === n));
MGA.code = { d: 'MGCode', vals(s, R, c) {
  const k = Math.min(s.lv, 2), code = s.codes[k], nmOf = i => SYM[i][0], v = {};
  CODE_MAP.forEach((si, i) => { v['go' + i] = () => c.act('p', si); });
  const err = s.err !== c.mem.err; c.mem.err = s.err;
  return { ...v, prog: `Код ${k + 1}/3`, slots: code.map((x, j) => ({ k: 's' + j, sym: j < s.inp.length ? nmOf(s.inp[j]) : (R === 's' ? nmOf(x) : ''), b: j < s.inp.length ? '2px solid #2E9E6B' : '2px dashed #D9BCC3' })),
    msg: s.err ? `Алдаа ${s.err}` : '', msgC: '#B3263F', slotCls: err ? 'bad1' : '',
    bub: R === 's' ? qt('Код: ' + bold(code.map(nmOf).join(', '))) : qt(`${c.partner} кодыг хэлнэ. Дарааллаар нь дараарай`),
    role: R === 's' ? `Та: кодыг харна · ${c.partner}: дарна` : `Та: дарна · ${c.partner}: кодыг хардаг` };
} };

// Бууз
const BUUZ_C = ['#8E3B2E', '#B5652F', '#E8C27A', '#9CC46A', '#D9B36A', '#E6D9F2', '#F4F1EA', '#FFFFFF'];
MGA.buuz = { d: 'MGBuuz', vals(s, R, c) {
  const v = {}, ord = s.ord[Math.min(s.i, 7)] || [];
  BUUZ.forEach((n, i) => { v['a' + i] = () => c.act('a', i); v['o' + i] = s.bowl.includes(i) ? '2px solid #2B1A22' : '1px solid #E4CBD0'; });
  return { ...v, bowl: s.bowl.map(i => ({ k: 'w' + i, n: BUUZ[i], c: BUUZ_C[i] })), empty: !s.bowl.length, has: !!s.bowl.length,
    pinch: () => c.act('p'), clear: () => c.act('c'), prog: `Захиалга ${Math.min(s.i + 1, 8)}/8`, sc: s.ok % 2 ? 't1' : 't2',
    slots: [0, 1, 2, 3].map(i => ({ k: 's' + i, on: i < s.ok % 5, off: i >= s.ok % 5 })),
    bub: R === 's' ? qt('Дараагийнх нь: ' + bold(ord.map(i => BUUZ[i].toLowerCase()).join(', '))) : qt(s.msg ? s.msg + '. ' + c.partner + ' захиалгыг хэлнэ' : c.partner + ' захиалгыг хэлнэ. Орцыг аяганд хийгээд чимх'),
    role: R === 's' ? `Та: захиалга харна · ${c.partner}: тогооч` : `Та: тогооч · ${c.partner}: захиалгыг хардаг` };
} };

// Гэр
MGA.ger = { d: 'MGGer', vals(s, R, c) {
  const D = ['#C8323C', '#3F6FC9', '#2E8B6A'], W = ['#F7F1E6', '#E9DCC4'], T = ['#B5652F', '#E0A100'], B = ['#C8323C', '#3F6FC9'];
  const t = s.t[Math.min(s.i, 3)] || [0, 0, 0, 0, 0], cur = R === 's' ? t : s.cur, keys = ['door', 'side', 'wall', 'toono', 'belt'], v = {};
  keys.forEach((k, ki) => { for (let i = 0; i < GERK[ki][1].length; i++) { v[k + i] = () => c.act('set', ki * 10 + i); v[k + 'b' + i] = cur[ki] === i ? '3px solid #2B1A22' : '1px solid #E4CBD0'; } });
  return { ...v, door: D[cur[0]], dx: cur[1] ? '118' : '64', wall: W[cur[2]], pat: cur[2] === 1 ? '1' : '0', toono: T[cur[3]], belt: B[cur[4]],
    check: () => c.act('chk'), checked: !!s.res, res: s.res === 'ok' ? 'Яг таарлаа! Дараагийн гэр' : 'Таарахгүй байна. ' + c.partner + '-аас дахин асуу', resC: s.res === 'ok' ? '#2E7D5B' : '#B3263F',
    prog: `Гэр ${Math.min(s.i + 1, 4)}/4`,
    bub: R === 's' ? qt(t.map((x, k) => GERK[k][0] + ' ' + bold(GERK[k][1][x].toLowerCase())).join(', ')) : qt(c.partner + ' ямар гэр барихыг хэлнэ'),
    role: R === 's' ? `Та: захиалга харна · ${c.partner}: барина` : `Та: барина · ${c.partner}: захиалга хардаг` };
} };

// Сувс
const BEADC = ['#C8323C', '#3F6FC9', '#F2C14E', '#2E8B6A', '#FFFFFF', '#E7A6C0'];
MGA.beads = { d: 'MGBeads', vals(s, R, c) {
  const k = Math.min(s.lv, s.codes.length - 1), code = s.codes[k], show = R === 's' ? code : s.inp, n = code.length;
  const pts = Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : .5, x = 20 + 318 * t, y = 60 + 4 * 70 * t * (1 - t) * 1.0 + 0; return [x, 60 + (y - 60)]; });
  const svg = show.map((ci, i) => `<circle cx="${pts[i][0].toFixed(0)}" cy="${pts[i][1].toFixed(0)}" r="11" fill="${BEADC[ci]}" stroke="#2B1A22" stroke-width="1"/>`).join('')
    + (R === 'd' ? pts.slice(show.length).map(p => `<circle cx="${p[0].toFixed(0)}" cy="${p[1].toFixed(0)}" r="10" fill="none" stroke="#D9BCC3" stroke-width="2" stroke-dasharray="3 3"/>`).join('') : '');
  const v = {}; BEADC.forEach((x, i) => { v['b' + i] = () => c.act('p', i); });
  return { ...v, beadSvg: svg, beadCnt: `${s.inp.length}/${n} сувс · Зүүлт ${k + 1}/${s.codes.length}`, prog: `Зүүлт ${k + 1}/${s.codes.length}`,
    bub: R === 's' ? qt('Хээ: ' + bold(code.map(i => BEADN[i].toLowerCase()).join(', '))) : qt(c.partner + ' хээг өнгөөр нь хэлнэ' + (s.err ? ` · алдаа ${s.err}` : '')),
    role: R === 's' ? `Та: хээ харна · ${c.partner}: хэлхэнэ` : `Та: хэлхэнэ · ${c.partner}: хээ хардаг` };
} };

// Харанхуй тал — чоно сервертэй ижил цагаар явна (CSS анимацийн delay)
MGA.dark = { d: 'MGDark', vals(s, R, c) {
  const p = DARKP[s.pos], t = c.now - s.t0, v = {};
  DARKW.forEach(([, T], j) => { v['wd' + j] = -((t % T) / 1000).toFixed(2) + 's'; });
  const caught = c.now - s.hit < 1500;
  return { ...v, wv: R === 's' ? 'visible' : 'hidden', pathOp: R === 's' ? 1 : .25, x: (p[0] - 20) + 'px', y: (p[1] - 52) + 'px', cls: s.go ? 'ch a-walk' : 'ch a-idle',
    go: () => c.act('g'), stop: () => c.act('s'), st: caught ? 'Чоно барилаа! 3 алхам ухарлаа' : s.go ? 'Яв!' : 'Зогс!', stC: s.go ? '#2E9E6B' : '#D63A5E', pc: caught ? 'bad1' : '',
    pctT: `${c.partner === 'Та' ? '' : ''}${Math.round(s.pos / 12 * 100)}%`, home: s.pos >= 12, prog: `${s.caught} удаа баригдсан`,
    bub: R === 's' ? qt(`Чоно замыг гатлах үед ${bold('«Зогс!»')}, өнгөрмөгц ${bold('«Яв!»')} гэж хэлээрэй`) : qt(`${c.partner} чоныг харж байна. «Яв» гэвэл яв, «Зогс» гэвэл зогс`),
    role: R === 's' ? `Та: чоно харна · ${c.partner}: алхана` : `Та: алхана · ${c.partner}: чоно харна` };
} };

// ---- ерөнхий туслахууд ----
const cellOf = (o) => ({ h: 58, bd: '1px solid #E4CBD0', bg: '#FFFFFF', tc: '#7A5C66', t: '', html: '', go: () => {}, ...o });
const btnOf = (o) => ({ bd: '1px solid #E4CBD0', bg: '#FFFFFF', c: '#2B1A22', html: '', go: () => {}, ...o });
const PRI = { bd: '0', bg: '#D63A5E', c: '#FFFFFF' };
const errMsg = (c, s, key, txt) => { const e = s[key] !== c.mem[key] && c.mem[key] !== undefined; c.mem[key] = s[key]; if (e) c.mem.errAt = Date.now(); return Date.now() - (c.mem.errAt || 0) < 1500 ? txt : ''; };

// Ялгааг ол
MGA.diff = { d: 'MGDiff', vals(s, R, c) {
  const arr = R === 's' ? s.a : s.b, m = errMsg(c, s, 'err', 'Энэ ялгаа биш');
  return { prog: `Олсон ${s.f.length}/5`, msg: m, msgC: '#B3263F',
    cells: arr.map((x, i) => { const f = s.f.includes(i); return cellOf({ h: 60, html: sym(x, 26), t: String(i + 1), bd: f ? '2px solid #2E9E6B' : '1px solid #E4CBD0', bg: f ? '#E3F3EA' : '#FFFFFF', go: () => c.act('p', i) }); }),
    btns: [btnOf({ t: `Буруу: ${s.err}`, go: () => {} }), btnOf({ ...PRI, t: `Олсон ${s.f.length}/5` })],
    bub: R === 's' ? qt('Өөрийнхөө зургийг нүд нүдээр нь хэлээрэй. ' + c.partner + '-ын зураг 5 газар өөр') : qt(c.partner + ' зургаа тайлбарлана. Өөр байгаа нүдийг дараарай'),
    role: R === 's' ? `Та: зургаа тайлбарлана · ${c.partner}: ялгааг олно` : `Та: ялгааг олно · ${c.partner}: тайлбарлана` };
} };
// Хос зураач
MGA.draw = { d: 'MGDraw', vals(s, R, c) {
  const k = Math.min(s.r, 2), arr = R === 's' ? s.t[k] : s.g;
  return { prog: `Зураг ${k + 1}/3`, msg: '', cells: arr.map((x, i) => cellOf({ h: 76, html: x >= 0 ? shp(x) : '', t: String(i + 1), go: () => c.act('c', i) })),
    btns: SHP.map((n, i) => btnOf({ t: '', html: shp(i, s.tool === i ? '#FFFFFF' : '#D63A5E'), bg: s.tool === i ? '#D63A5E' : '#FFFFFF', bd: s.tool === i ? '0' : '1px solid #E4CBD0', go: () => c.act('t', i) })),
    bub: R === 's' ? qt('Зургаа нүд бүрээр нь хэлээрэй: ' + bold(arr.map((x, i) => x >= 0 ? (i + 1) + '-' + SHP[x].toLowerCase() : '').filter(Boolean).join(', '))) : qt(c.partner + ' зургаа тайлбарлана. Дүрсээ сонгоод нүдээ дар'),
    role: R === 's' ? `Та: зураг харна · ${c.partner}: зурна` : `Та: зурна · ${c.partner}: зураг хардаг` };
} };
// Хонь хашаалах (MGSheep)
MGA.herd = { d: 'MGSheep', vals(s, R, c) {
  const k = Math.min(s.r, 1), m = s.marks[k], e = errMsg(c, s, 'err', 'Тамгагүй хонь байна!');
  const sheep = '<svg width="34" height="26" viewBox="0 0 34 26" aria-hidden="true"><ellipse cx="17" cy="13" rx="12" ry="9" fill="#FFFFFF" stroke="#C9B9A6" stroke-width="1.5"/><circle cx="28" cy="10" r="5" fill="#3B2A2A"/></svg>';
  return { prog: `Сүрэг ${k + 1}/2`, msg: e, msgC: '#B3263F',
    cells: [...Array(16).keys()].map(i => { const got = s.got.includes(i), mk = R === 's' && m.includes(i);
      return cellOf({ h: 58, html: got ? '<b style="font-size: 20px; color: #2E7D5B">✓</b>' : sheep, t: mk ? 'тамгатай' : String(i + 1), tc: mk ? '#C42F55' : '#7A5C66', bd: got ? '2px solid #2E9E6B' : mk ? '2px solid #D63A5E' : '1px solid #E4CBD0', bg: got ? '#E3F3EA' : mk ? '#FFF0F3' : '#FFFFFF', go: () => c.act('p', i) }); }),
    btns: [btnOf({ t: `Хашаанд ${s.got.length}/${m.length}`, ...PRI })],
    bub: R === 's' ? qt('Тамгатай хонинуудыг дугаараар нь хэлээрэй: ' + bold(m.filter(i => !s.got.includes(i)).map(i => i + 1).join(', '))) : qt(c.partner + ' тамгатай хонийг заана. Бүгд адилхан харагдана'),
    role: R === 's' ? `Та: тамга харна · ${c.partner}: хашаална` : `Та: хашаална · ${c.partner}: тамга хардаг` };
} };
// Толин төөрдөг
MGA.mirror = { d: 'MGMirror', vals(s, R, c) {
  const dotc = col => `<span style="width: 22px; height: 22px; border-radius: 50%; background: ${col}; border: 2px solid #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,.25)"></span>`;
  return { prog: `${Math.round(G.mirror.got(s) / Math.max(1, s.d0) * 100)}%`, msg: '',
    cells: [...Array(25).keys()].map(i => { const wall = R === 's' && s.w.includes(i);
      return cellOf({ h: 46, html: (i === s.a ? dotc('#3F6FC9') : '') + (i === s.b ? dotc('#C8323C') : ''), bg: wall ? '#2B1A22' : '#FFFFFF', bd: i === s.ga ? '3px solid #3F6FC9' : i === s.gb ? '3px solid #C8323C' : '1px solid #E4CBD0' }); }),
    btns: [['◀', 'l'], ['▲', 'u'], ['▼', 'd'], ['▶', 'r']].map(([t, a]) => btnOf({ t, go: () => c.act(a) })),
    bub: R === 's' ? qt('Хар нүд бол хана. Хөх дүрийг хөх хүрээ, улааныг улаан хүрээ рүү чиглүүл. Улаан нь зүүн/баруунаараа эсрэг явна') : qt(c.partner + ' ханыг харж чиглүүлнэ. Нэг товчоор хоёр дүр хөдөлнө'),
    role: R === 's' ? `Та: хана харна · ${c.partner}: хөдөлгөнө` : `Та: хөдөлгөнө · ${c.partner}: хана хардаг` };
} };
// Од холбох
MGA.stars = { d: 'MGStars', vals(s, R, c) {
  const k = Math.min(s.r, 1), T = s.t[k], X = p => 24 + p[0] * 3.1, Y = p => 26 + p[1] * 3.2;
  const ln = (e, col, w, da) => { const [p, q] = e.split('-').map(Number); return `<line x1="${X(s.pos[p])}" y1="${Y(s.pos[p])}" x2="${X(s.pos[q])}" y2="${Y(s.pos[q])}" stroke="${col}" stroke-width="${w}" ${da ? 'stroke-dasharray="5 5"' : ''} stroke-linecap="round"/>`; };
  const er = errMsg(c, s, 'err', 'Энэ хоёр од холбогдохгүй');
  return { prog: `Од эрхэс ${k + 1}/2`, msg: er, msgC: '#B3263F', lines: (R === 's' ? T.map(e => ln(e, '#8A93B8', 2, 1)).join('') : '') + s.f.map(e => ln(e, '#FFD98A', 3)).join(''),
    cells: s.pos.map((p, i) => cellOf({ l: X(p), tp: Y(p), t: String(i + 1), html: `<span style="font-weight: 900; font-size: 14px; color: #1A2340">${i + 1}</span>`, bd: s.sel === i ? '3px solid #D63A5E' : '0', bg: '#FFF6DA', go: () => c.act('k', i) })),
    btns: [btnOf({ t: 'Сонголт цуцлах', go: () => s.sel >= 0 && c.act('k', s.sel) }), btnOf({ ...PRI, t: `Холбосон ${s.f.length}/5` })],
    bub: R === 's' ? qt('Холбох одод: ' + bold(T.filter(e => !s.f.includes(e)).map(e => e.split('-').map(n => +n + 1).join('–')).join(', '))) : qt(c.partner + ' аль одыг холбохыг хэлнэ. Хоёр одыг дараалан дар'),
    role: R === 's' ? `Та: зураас харна · ${c.partner}: холбоно` : `Та: холбоно · ${c.partner}: зураас хардаг` };
} };
// Хувцаслах
MGA.dress = { d: 'MGDress', vals(s, R, c) {
  const k = Math.min(s.r, 2), cur = R === 's' ? s.t[k] : s.c, e = errMsg(c, s, 'err', 'Таарахгүй байна. Дахин асуу');
  const fit = cur.filter((x, i) => x === s.t[k][i]).length;
  return { prog: `Дүр ${k + 1}/3`, fit: R === 's' ? 'Зураг' : `Дүр ${k + 1}/3`, charS: charSvg(c.myG || 'm', DEEL[cur[0]]), msg: e, msgC: '#B3263F',
    slots: SLOTS.map(([n, o], i) => ({ n, v: o[cur[i]], c: i === 0 ? DEEL[cur[0]] : '#2B1A22', go: () => c.act('n', i) })), check: () => c.act('ok'),
    bub: R === 's' ? qt(SLOTS.map(([n, o], i) => n + ': ' + bold(o[cur[i]].toLowerCase())).join(', ')) : qt(c.partner + ' зургийг тайлбарлана. Товч дарж хувцсаа солиорой'),
    role: R === 's' ? `Та: зураг харна · ${c.partner}: хувцаслана` : `Та: хувцаслана · ${c.partner}: зураг хардаг` };
} };

// ---- хамт дардаг тоглоомууд ----
const syncBtns = (c, label, label2) => c.solo ? [btnOf({ ...PRI, t: label2 || 'Хамтрагчийн тал', go: () => c.act('p', undefined, 's') }), btnOf({ ...PRI, t: label, go: () => c.act('p', undefined, 'd') })] : [btnOf({ ...PRI, t: label, go: () => c.act('p') })];
MGA.horse = { d: 'MGHorse', vals(s, R, c) {
  const pct = Math.round(s.prog / 25 * 100);
  return { h1: 40 + pct * 1.4, h2: 170 + pct * .9, pct, st: s.msg || (pct ? 'Хэмнэл таарвал морь давхина' : 'Хоёулаа зэрэг дар!'), prog: `Давхисан ${s.prog}/25`,
    btns: syncBtns(c, 'Миний морь — дар', c.partner + '-ын морь'), msg: '', bub: qt('Хоёулаа хагас секундын дотор дарвал морь давхина. «Одоо!» гэж тоол'), role: 'Тус бүр өөрийн морийг давхиулна' };
} };
MGA.raft = { d: 'MGRaft', vals(s, R, c) {
  const nxt = s.req ? s.req[Math.min(s.prog + 1, 15)] : 0;
  return { rx: s.x * 30, stTxt: `Гатласан ${s.prog}/15`, prog: `Гатласан ${s.prog}/15`, msg: s.msg || '', msgC: '#2B1A22',
    btns: c.solo ? [btnOf({ ...PRI, t: 'Зүүн сэлүүр', go: () => c.act('p', undefined, 's') }), btnOf({ ...PRI, t: 'Баруун сэлүүр', go: () => c.act('p', undefined, 'd') })] : [btnOf({ ...PRI, t: c.side === 's' ? 'Зүүн сэлүүр' : 'Баруун сэлүүр', go: () => c.act('p') })],
    bub: qt(c.side === 's' || c.solo ? `Дараагийн гарц: ${bold(nxt < 0 ? 'зүүн тийш' : nxt > 0 ? 'баруун тийш' : 'шулуун')}. Зэрэг сэлүүрдвэл урагшилна` : `${c.partner} чулууг харж байна. Зэрэг сэлүүрдээрэй`),
    role: c.side === 's' ? `Та: зүүн сэлүүр · ${c.partner}: баруун` : `Та: баруун сэлүүр · ${c.partner}: зүүн` };
} };
MGA.airag = { d: 'MGAirag', vals(s, R, c) {
  const mine = c.solo ? null : c.side, myTurn = !s.lr || s.lr !== mine;
  return { t1: c.solo ? 'Ээлжлэн дар' : myTurn ? 'Та · одоо' : 'Та · дараа нь', t2: c.solo ? '' : myTurn ? c.partner + ' · дараа нь' : c.partner + ' · одоо', t1bg: myTurn ? '#D5E3FA' : '#FFFFFF', t2bg: myTurn ? '#FFFFFF' : '#FAD4DC',
    lbl: `Хувин ${Math.round(s.n / 30 * 100)}%`, pct: Math.round(s.n / 30 * 100), prog: `Бүлсэн ${s.n}/30`, msg: s.msg || '', msgC: '#B3263F',
    btns: c.solo ? [btnOf({ ...PRI, t: 'Бүл! (1)', go: () => c.act('p', undefined, 's') }), btnOf({ ...PRI, t: 'Бүл! (2)', go: () => c.act('p', undefined, 'd') })] : [btnOf({ ...PRI, t: 'Бүл!', go: () => c.act('p') })],
    bub: qt('Ээлжлэн бүлнэ. 0.2–1.6 секундын зайтай, нэг нь дараа нь нөгөө нь'), role: 'Хоёулаа ээлжлэн бүлнэ' };
} };
MGA.fiddle = { d: 'MGFiddle', vals(s, R, c) {
  const t = s.t0 ? c.now - s.t0 : 0, mine = c.solo ? 's' : c.side;
  const notes = s.notes.filter(n => !n[2] && n[0] - t < 2600 && n[0] - t > -400).map(n => ({ l: n[1] === mine ? 80 : 230, t: Math.round(250 - (n[0] - t) / 10), c: n[1] === mine ? '#3F6FC9' : '#C8323C', o: 1 }));
  const got = G.fiddle.got(s);
  return { notes, lane1: c.solo ? 'Утас 1' : 'Таны утас', lane2: c.solo ? 'Утас 2' : c.partner + 'гийн утас', stTxt: `Тоглосон ${got}/18 · алдсан ${s.miss}`, prog: `${got}/18 нот`, msg: '',
    btns: c.solo ? [btnOf({ ...PRI, t: 'Утас 1', go: () => c.act('p', undefined, 's') }), btnOf({ ...PRI, t: 'Утас 2', go: () => c.act('p', undefined, 'd') })] : [btnOf({ ...PRI, t: 'Утас татах', go: () => c.act('p') })],
    bub: qt('Нот шар зураас дээр ирэхэд дар. Хөх нь таных, улаан нь ' + (c.solo ? 'хоёр дахь утас' : c.partner + '-ынх')), role: 'Хоёулаа өөр өөрийн утсаа тоглоно' };
} };
const TRIPC = ['linear-gradient(#7CC8FF,#2E8B6A)', 'linear-gradient(#7CC8FF,#3F6FC9)'];
MGA.trip = { d: 'MGTrip', vals(s, R, c) {
  if (s.i >= 6) return { cards: [], msg: 'Аялал төлөвлөгдлөө!', msgC: '#2E7D5B', log: s.log.map(l => ({ t: l === '≠' ? '✗ зөрсөн' : '✓ ' + l, bg: l === '≠' ? '#FFE3EA' : '#E3F3EA', c: l === '≠' ? '#B3263F' : '#2E7D5B' })), prog: '6/6' };
  const q = TRIPQ[s.i], side = c.solo ? 'd' : c.side, mine = side === 's' ? s.ps : s.pd, his = side === 's' ? s.pd : s.ps;
  return { prog: `Асуулт ${s.i + 1}/6`, cards: q.map((t, k) => ({ t, bg: TRIPC[k], me: mine === k, him: !c.solo && his >= 0 && mine >= 0 && his === k, pn: c.partner, bd: mine === k ? '3px solid #2B1A22' : '1px solid #E4CBD0',
      go: () => { if (c.solo) { c.act('c', k, 's'); c.act('c', k, 'd'); } else c.act('c', k); } })),
    msg: mine >= 0 && his < 0 ? c.partner + '-г хүлээж байна…' : '', msgC: '#7A5C66',
    log: s.log.map(l => ({ t: l === '≠' ? '✗ зөрсөн' : '✓ ' + l, bg: l === '≠' ? '#FFE3EA' : '#E3F3EA', c: l === '≠' ? '#B3263F' : '#2E7D5B' })),
    bub: qt('Хоёулаа ижил сонговол оноо. Ярилцаад нэгийг сонгоорой'), role: 'Хоёулаа сонгоно' };
} };
MGA.kite = { d: 'MGKite', vals(s, R, c) {
  return { ky: Math.round(200 - s.h * 1.8), hTxt: `Өндөр ${s.h} м`, stTxt: R === 's' ? `Салхи: ${'≋'.repeat(s.w)} (${s.w})` : (s.mode === 'pull' ? 'Татаж байна' : 'Сулалж байна'), prog: `${s.h}/100 м`, msg: '',
    btns: [btnOf({ t: 'Сулла', bg: s.mode === 'let' ? '#2B1A22' : '#FFFFFF', c: s.mode === 'let' ? '#FFFFFF' : '#2B1A22', go: () => c.act('let') }), btnOf({ t: 'Тат', ...(s.mode === 'pull' ? PRI : {}), go: () => c.act('pull') })],
    bub: R === 's' ? qt(`Салхи ${bold(s.w)}. 3-аас их бол ${bold('«Сулла»')}, 2 ба түүнээс бага бол ${bold('«Тат»')} гэж хэл`) : qt(c.partner + ' салхийг хэлнэ. «Тат» эсвэл «Сулла»'),
    role: R === 's' ? `Та: салхи харна · ${c.partner}: утас барина` : `Та: утас барина · ${c.partner}: салхи хардаг` };
} };
MGA.caravan = { d: 'MGCaravan', vals(s, R, c) {
  const nxt = s.q[s.i], lanes = ['зүүн', 'дунд', 'баруун'];
  return { cx: (s.x - 1) * 90, sx: 40 + (nxt ?? 1) * 110, sy: 40, sv: R === 's' && s.i < 14 ? 'visible' : 'hidden', stTxt: R === 's' ? 'Шуурга ирж байна' : 'Та шуурга харахгүй', prog: `Худаг ${s.ok}/14`,
    msg: s.msg || '', msgC: s.msg === 'Аюулгүй' ? '#2E7D5B' : '#B3263F',
    btns: [btnOf({ t: '◀ Зүүн', go: () => c.act('l') }), btnOf({ ...PRI, t: ['Зүүн', 'Дунд', 'Баруун'][s.x] }), btnOf({ t: 'Баруун ▶', go: () => c.act('r') })],
    bub: R === 's' ? qt(`Шуурга ${bold(lanes[nxt] ?? '—')} талаас ирж байна! Жин одоо ${lanes[s.x]} талд`) : qt(c.partner + ' шуургыг харж хэлнэ. Жинг зайлуул'),
    role: R === 's' ? `Та: шуурга харна · ${c.partner}: хөтөлнө` : `Та: хөтөлнө · ${c.partner}: шуурга хардаг` };
} };
const shotV = (gid, d) => ({ d, vals(s, R, c) {
  const goal = G[gid].total(s);
  return { tx: 30 + s.ta * 30, ty: 220 - s.tp * 20, tv: R === 's' ? 'visible' : 'hidden', pw: s.p * 10, pwT: `Хүч ${s.p}`, stTxt: `Чиглэл ${s.a} · Хүч ${s.p}${s.wind ? ' · салхи ' + s.wind : ''}`, prog: `Оносон ${s.hits}/${goal}`,
    msg: (c.mem.hits !== undefined && c.mem.hits !== s.hits ? (c.mem.hitAt = Date.now(), '') : '', c.mem.hits = s.hits, Date.now() - (c.mem.hitAt || 0) < 1500 ? 'Онолоо!' : s.last ? `Алдлаа: чиглэл ${s.last[0]}, хүч ${s.last[1]}` : ''), msgC: Date.now() - (c.mem.hitAt || 0) < 1500 ? '#2E7D5B' : '#B3263F',
    btns: [btnOf({ t: '◀', go: () => c.act('a-') }), btnOf({ t: '▶', go: () => c.act('a+') }), btnOf({ t: '−', go: () => c.act('p-') }), btnOf({ t: '+', go: () => c.act('p+') }), btnOf({ ...PRI, t: G[gid] === G.arrow ? 'Харвах' : 'Нясла', go: () => c.act('f') })],
    bub: R === 's' ? qt(`Бай: чиглэл ${bold(s.ta)}, хүч ${bold(s.tp)}${s.wind ? ', салхи ' + bold(s.wind) : ''}. Тохируулж өгөөрэй`) : qt(c.partner + ' байг харж зааж өгнө. Чиглэл ◀▶, хүч −+'),
    role: R === 's' ? `Та: бай харна · ${c.partner}: няслана` : `Та: няслана · ${c.partner}: бай хардаг` };
} });
MGA.flick = shotV('flick', 'MGShagai');

// ---- Турбо ----
MGA.qshagai = { d: 'TBShagai', vals(s, R, c) {
  const k = Math.min(s.lv, s.codes.length - 1), code = s.codes[k], nxt = code[s.inp.length], v = {};
  SHF.forEach((n, i) => { v['g' + i] = () => c.act('p', i); v['p' + i] = R === 's' && i === nxt ? 'pl' : ''; });
  return { ...v, c1: `Хослол ${k + 1}/${s.codes.length}`, c2: `${s.inp.length}/${code.length} · алдаа ${s.err}`, prog: `Хослол ${k + 1}/${s.codes.length}`,
    bub: R === 's' ? qt('Хослол: ' + bold(code.map(i => SHF[i]).join(', '))) : qt(c.partner + ' хослолыг хэлмэгц тохирох шагайг дар'),
    role: R === 's' ? `Та: хослол харна · ${c.partner}: дарна` : `Та: дарна · ${c.partner}: хослол хардаг` };
} };
MGA.tea = { d: 'TBTea', vals(s, R, c) {
  const r = s.rec[Math.min(s.cup, 3)], e = errMsg(c, s, 'err', 'Жор таарсангүй, дахин хий');
  const rec = ING.map((n, i) => R === 's' ? `<span>${n}: ${r[i]}</span>` : `<span style="color: ${s.cur[i] ? '#2B1A22' : '#7A5C66'}">${n}: ${s.cur[i]}</span>`).join('');
  return { rec, stTxt: R === 's' ? 'Жор (зөвхөн та)' : `Жорыг ${c.partner} л харна`, prog: `Аяга ${Math.min(s.cup + 1, 4)}/4`, msg: e, msgC: '#B3263F',
    btns: [...ING.map((n, i) => btnOf({ t: n, go: () => c.act('i', i) })), btnOf({ t: '↺', go: () => c.act('r') }), btnOf({ ...PRI, t: 'Хутгах', go: () => c.act('ok') })],
    bub: R === 's' ? qt('Жор: ' + bold(ING.map((n, i) => n.toLowerCase() + ' ' + r[i]).join(', '))) : qt(c.partner + ' жорыг хэлнэ. Орц бүрийг хэдэн удаа хийхийг сонс'),
    role: R === 's' ? `Та: жор харна · ${c.partner}: цай чанана` : `Та: цай чанана · ${c.partner}: жор хардаг` };
} };
MGA.gate = { d: 'TBGate', vals(s, R, c) {
  const p = s.i < 12 ? Math.max(0, Math.min(1, 1 - (s.due - c.now) / 5000)) : 1, k = s.q[s.i];
  return { gx: Math.round(300 - p * 220), okT: `Зөв ${s.ok}`, badT: `Буруу ${s.bad}`, stTxt: R === 's' ? (k === 'f' ? 'Найз ирж байна' : k === 'w' ? 'Чоно ирж байна!' : '') : 'Та хол харахгүй',
    prog: `${Math.min(s.i + 1, 12)}/12`, msg: s.last === 'ok' ? 'Зөв!' : s.last === 'bad' ? 'Буруу…' : s.last === 'late' ? 'Хоцорлоо' : '', msgC: s.last === 'ok' ? '#2E7D5B' : '#B3263F',
    btns: [btnOf({ t: 'Хаах', go: () => c.act('c') }), btnOf({ ...PRI, t: 'Нээх', go: () => c.act('o') })],
    bub: R === 's' ? qt(k === 'w' ? bold('Чоно! Хаа!') : k === 'f' ? bold('Найз байна, нээ!') : 'Дууслаа') : qt(c.partner + ' хол харж хэлнэ. Найз бол нээ, чоно бол хаа'),
    role: R === 's' ? `Та: хол харна · ${c.partner}: хаалга` : `Та: хаалга · ${c.partner}: хол хардаг` };
} };
MGA.camel = { d: 'TBCamel', vals(s, R, c) {
  const d = s.R - s.L, w = s.w[s.i];
  return { bal: Math.max(4, Math.min(96, 50 + d * 7)), bv: R === 's' ? 'visible' : 'hidden', balT: R === 's' ? `Тэнцвэр: зүүн ${s.L} · баруун ${s.R}` : `Тэнцвэрийг ${c.partner} л харна`,
    stTxt: s.i < 9 ? `Дараагийн ачаа: ${R === 's' ? w : '?'}` : 'Ачиж дууслаа', prog: `Ачаа ${Math.min(s.i + 1, 9)}/9`, msg: s.fell ? `Унасан ачаа ${s.fell}` : '', msgC: '#B3263F',
    btns: [btnOf({ t: '◀ Зүүн тал', go: () => c.act('l') }), btnOf({ ...PRI, t: 'Баруун тал ▶', go: () => c.act('r') })],
    bub: R === 's' ? qt(`Ачаа ${bold(w ?? '—')}. Зүүн ${s.L}, баруун ${s.R}. 5-аас илүү зөрвөл унана`) : qt(c.partner + ' тэнцвэрийг хэлнэ. Ачааг аль талд ачихаа сонго'),
    role: R === 's' ? `Та: тэнцвэр харна · ${c.partner}: ачна` : `Та: ачна · ${c.partner}: тэнцвэр хардаг` };
} };
MGA.sheep = { d: 'TBCount', vals(s, R, c) {
  const h = s.h[Math.min(s.i, 4)] || [0, 0], pos = (n, x0, seed) => Array.from({ length: n }, (_, k) => ({ l: x0 + ((k * 37 + seed * 13) % 130), t: 30 + ((k * 53 + seed * 7) % 230) }));
  return { flock: [...pos(h[0], 10, s.i), ...(R === 's' ? pos(h[1], 190, s.i + 3) : [])], lt: R === 's' ? `Таны тал: ${h[1]}` : 'Таны тал', rt: R === 's' ? '' : `Энэ талыг ${c.partner} хардаг`,
    prog: `Сүрэг ${Math.min(s.i + 1, 5)}/5`, msg: s.last === 'ok' ? 'Зөв!' : s.last === 'bad' ? 'Буруу' : '', msgC: s.last === 'ok' ? '#2E7D5B' : '#B3263F',
    btns: [btnOf({ t: '−', go: () => c.act('-') }), btnOf({ t: String(s.ans), bg: '#FFF6DA' }), btnOf({ t: '+', go: () => c.act('+') }), btnOf({ ...PRI, t: 'Нийт хариулт', go: () => c.act('ok') })],
    bub: R === 's' ? qt(`Баруун талд ${bold(h[1])} хонь байна гэж хэл`) : qt(c.partner + ' баруун талыг тоолж хэлнэ. Зүүн талаа тоолоод нийлбэрийг хариул'),
    role: R === 's' ? `Та: баруун тал · ${c.partner}: зүүн тал, хариулна` : `Та: зүүн тал, хариулна · ${c.partner}: баруун тал` };
} };
MGA.eagle = { d: 'TBEagle', vals(s, R, c) {
  return { mt: s.prog ? `Зэрэг дэвсэн ×${s.prog}` : '', stTxt: `Дэвсэн ${s.prog}/18`, prog: `Дэвсэн ${s.prog}/18`, msg: s.msg || '', msgC: '#2B1A22', btns: syncBtns(c, 'Дэвэх', 'Дэвэх (2)'),
    bub: qt('0.3 секундын дотор зэрэг дарвал дэвнэ. «Нэг, хоёр, одоо!»'), role: 'Хоёулаа зэрэг дэвнэ' };
} };
MGA.cart = { d: 'TBCart', vals(s, R, c) {
  const nxt = s.req ? s.req[Math.min(s.prog + 1, 15)] : 0;
  return { stTxt: `Явсан ${s.prog}/15`, prog: `Явсан ${s.prog}/15`, msg: s.msg || '', msgC: '#2B1A22',
    btns: c.solo ? [btnOf({ ...PRI, t: 'Зүүн дугуй', go: () => c.act('p', undefined, 's') }), btnOf({ ...PRI, t: 'Баруун дугуй', go: () => c.act('p', undefined, 'd') })] : [btnOf({ ...PRI, t: c.side === 's' ? 'Зүүн дугуй' : 'Баруун дугуй', go: () => c.act('p') })],
    bub: qt(c.side === 's' || c.solo ? `Зам: ${bold(nxt < 0 ? 'зүүн тийш' : nxt > 0 ? 'баруун тийш' : 'шулуун')}. Зэрэг эргүүлбэл урагшилна` : `${c.partner} замыг харж байна. Зэрэг эргүүлээрэй`),
    role: c.side === 's' ? `Та: зүүн дугуй · ${c.partner}: баруун` : `Та: баруун дугуй · ${c.partner}: зүүн` };
} };
MGA.arrow = shotV('arrow', 'TBArrow');
MGA.aaruul = { d: 'TBAaruul', vals(s, R, c) {
  const W = w => w === 'sun' ? '☀ нар' : '🌧 бороо';
  return { dryT: `Хатсан ${s.dry}%`, nextT: R === 's' ? 'Дараа нь ' + W(s.wx[Math.min(s.i + 1, 29)]) : 'Тэнгэр харагдахгүй', stTxt: R === 's' ? `Одоо ${W(s.wx[s.i])} → ${W(s.wx[Math.min(s.i + 1, 29)])}` : (s.out ? 'Ааруул гадаа' : 'Ааруул гэрт'), prog: `Хатсан ${s.dry}%`, msg: '',
    btns: [btnOf({ t: 'Оруулах', bg: !s.out ? '#2B1A22' : '#FFFFFF', c: !s.out ? '#FFFFFF' : '#2B1A22', go: () => c.act('in') }), btnOf({ t: 'Гаргах', ...(s.out ? PRI : {}), go: () => c.act('out') })],
    bub: R === 's' ? qt(`Одоо ${bold(W(s.wx[s.i]))}, дараа нь ${W(s.wx[Math.min(s.i + 1, 29)])}`) : qt(c.partner + ' тэнгэрийг хэлнэ. Нартай бол гарга, бороо бол оруул'),
    role: R === 's' ? `Та: тэнгэр харна · ${c.partner}: ааруул` : `Та: ааруул · ${c.partner}: тэнгэр хардаг` };
} };
MGA.fire = { d: 'TBFire', vals(s, R, c) {
  const st = s.L < 40 ? 'бага' : s.L > 65 ? 'их' : 'яг таарсан';
  return { fl: s.L, fv: R === 's' ? 'visible' : 'hidden', stTxt: R === 's' ? `Гал ${s.L} · ${st}` : 'Галыг та харахгүй', prog: `${s.zone}/60`, msg: '',
    btns: [btnOf({ ...PRI, t: 'Аргал нэмэх', go: () => c.act('add') })],
    bub: R === 's' ? qt(`Гал ${bold(st)} (${s.L}). 40–65 бол яг таарсан`) : qt(c.partner + ' галын хэмжээг хэлнэ. Бага бол аргал нэм'),
    role: R === 's' ? `Та: гал харна · ${c.partner}: аргал нэмнэ` : `Та: аргал нэмнэ · ${c.partner}: гал хардаг` };
} };
