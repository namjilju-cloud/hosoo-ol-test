// Хос олох — тест сервер (дизайны дүрмээр). Нэмэлт багц шаардахгүй: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const SPEED = Number(process.env.SPEED || 1);        // зөвхөн туршилтад: 0.1 = 10 дахин хурдан
const T = ms => Math.round(ms * SPEED);
const BOT_WAIT = Number(process.env.BOT_WAIT || 30000); // хүн дутвал бот нэмэх хүлээлт (мс)
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const START_HEARTS = 1000;
const PRICE = { date: 1000, extend: 500, daily: 100, finish: 50, reveal: 1000 };
const MODES = {
  main: { name: 'Хосоо ол', per: 5, rounds: 5, pool: 'MAIN' },
  turbo: { name: 'Турбо', per: 4, min: 2, rounds: 3, pool: 'TURBO' }
};
const PLAN = ['rand', 'pickf', 'pickm', 'mutual', 'new'];
const PARK = { w: 390, h: 844 };

// ---------- shared game logic ----------
const ctx = vm.createContext({ console, Math, Date, JSON, Array, Object, String, Number, Set });
vm.runInContext(fs.readFileSync(path.join(__dirname, 'games.js'), 'utf8') + '\n;this.__ = { G, score, MAIN, TURBO };', ctx);
const { G, score, MAIN, TURBO } = ctx.__;
const POOLS = { MAIN, TURBO };

// ---------- helpers ----------
const now = () => Date.now();
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
const ubDay = () => new Date(now() + 8 * 3600000).toISOString().slice(0, 10);
const hash = s => crypto.createHash('sha256').update('hosoo:' + s).digest('hex').slice(0, 32);
const sid = uid => uid.slice(0, 5).toUpperCase();
const BOT_M = ['Тэмүүлэн', 'Ганаа', 'Билгүүн', 'Мөнх', 'Энхээ', 'Тулга', 'Хүслэн', 'Батаа'];
const BOT_F = ['Номин', 'Ану', 'Солонго', 'Сараа', 'Үүрээ', 'Хулан', 'Марал', 'Оюука'];
const INTERESTS = ['Аялал', 'Хөгжим', 'Кофе', 'Кино', 'Спорт', 'Тоглоом', 'Ном', 'Хоол хийх', 'Байгаль', 'Бүжиг', 'Зураг', 'Амьтан'];
const BOT_LINES = ['Сайн байцгаана уу!', 'Амжилт хүсье', 'Хаха хөгжилтэй юм', 'Анх удаа тоглож байна', 'Хэн хаанаас вэ?', 'Хурдан эхлээсэй'];

const SKINS = JSON.parse(fs.readFileSync(path.join(__dirname, 'skins.json'), 'utf8'));
const SKIN_EQ0 = { deel: 'd1', pat: 'n0', hair: 's1', beard: 'z0', hat: 'h0', belt: 'b1', boot: 'g1', horse: 'm1' };
const RARE = { d5: u => u.stats.wins >= 10, n9: u => u.stats.wins >= 25, h3: u => u.stats.games >= 50, b3: u => u.streak >= 7, m4: u => u.stats.matches >= 20 };
let maint = null;
const hours = { d: '', h: Array(24).fill(0) };
const day = { d: '', games: 0, turbo: 0, speed: 0, party: 0, dates: 0, inv: 0, spent: 0, gifts: 0 };
setInterval(() => { const d = ubDay(); if (hours.d !== d) { hours.d = d; hours.h = Array(24).fill(0); } const h = new Date(now() + 8 * 3600000).getUTCHours(), n = [...users.values()].filter(x => x.online && !x.bot).length; hours.h[h] = Math.max(hours.h[h], n); }, 30000);
const dayTick = () => { const d = ubDay(); if (day.d !== d) Object.assign(day, { d, games: 0, turbo: 0, speed: 0, party: 0, dates: 0, inv: 0, spent: 0, gifts: 0 }); return day; };   // { until, seen:Set }
const MAX_ONLINE = +process.env.MAX_ONLINE || 500;
const users = new Map();        // uid -> user
const phones = new Map();       // phone -> { uid, pin }
const queues = { main: [], turbo: [] };
const qchat = { main: [], turbo: [] };
const rooms = new Map();
const dates = new Map();
let botN = 0, roomN = 0, dateN = 0;

function user(uid) {
  let u = users.get(uid);
  if (!u) {
    u = { uid, nm: '', g: '', res: null, online: false, scene: 'home', room: null, date: null, mode: null, qAt: 0, lastOn: now(),
      hearts: START_HEARTS, keys: 0, freeDates: 3, stats: { games: 0, wins: 0, matches: 0, dates: 0, gifts: 0 }, lastDaily: '',
      profile: { birth: '', interests: [], mbti: '', job: '', bio: '' }, phone: '', friends: [], loaded: false, x: 195, y: 520, bubble: null, lastDate: null,
      tx: [], reqIn: [], reqOut: [], blocked: [], set: { inv: true, msg: true, online: true, rank: true }, streak: 0, dateHist: [], ach: {}, unread: {}, noInv: {}, dismiss: {}, refBy: '', refs: [], wk: { k: '', wins: 0, sc: 0 }, openChat: null, big: 0 };
    users.set(uid, u);
  }
  return u;
}
function mkBot(g, taken) {
  const pool = (g === 'm' ? BOT_M : BOT_F).filter(n => !taken.has(n));
  const nm = pool.length ? pool[rnd(0, pool.length - 1)] : (g === 'm' ? 'Бот' : 'Ботаа') + rnd(10, 99); taken.add(nm);
  const u = user('bot' + (++botN));
  Object.assign(u, { nm, g, bot: true, online: true, profile: { birth: '', interests: shuffle(INTERESTS).slice(0, 3), mbti: '', job: '', bio: '' } });
  return u;
}
const namesOf = ids => new Set(ids.map(id => users.get(id).nm));
const nm = id => (users.get(id) || {}).nm || '—';
const isBot = id => !!(users.get(id) || {}).bot;
function tx(u, a, l) { if (u.bot) return; u.tx.unshift({ a, l, t: now() }); if (u.tx.length > 60) u.tx.length = 60; }
function gain(u, a, l) { u.hearts += a; tx(u, a, l); }
function spend(u, a, l) { if (u.hearts < a) return false; u.hearts -= a; tx(u, -a, l); if (!u.bot) dayTick().spent += a; return true; }
const DAY = 86400000;
const weekKey = () => { const d = new Date(now() + 8 * 3600000); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
const ACH = [
  { k: 'first', n: 'Анхны алхам', d: '1 тоглолт дуусгах', r: '+300 зүрх', h: 300, goal: 1, v: u => u.stats.games },
  { k: 'partner', n: 'Хамтрагч', d: '10 мини тоглоомд 1,000+ оноо', r: 'Цэцгэн хээ', h: 0, goal: 10, v: u => u.big },
  { k: 'match', n: 'Анхны Match', d: 'Хэн нэгэнтэй харилцан сонгогдох', r: '+500 зүрх', h: 500, goal: 1, v: u => u.stats.matches },
  { k: 'friendly', n: 'Найзсаг', d: '5 найз урих', r: 'Дуулга (ховор)', h: 0, goal: 5, v: u => u.refs.filter(x => x.st === 'done').length },
  { k: 'hero', n: 'Баатар', d: 'Титэм 10 удаа авах', r: 'Баатрын хуяг (ховор)', h: 0, goal: 10, v: u => u.stats.wins },
  { k: 'loyal', n: 'Тууштай', d: '30 өдөр дараалан орох', r: 'Баатрын гэзэг', h: 0, goal: 30, v: u => u.streak },
  { k: 'rider', n: 'Морьтон', d: 'Болзоонд 50 удаа орох', r: 'Хүрэн морь', h: 0, goal: 50, v: u => u.stats.dates }];
function checkAch(u) { if (!u || u.bot) return; for (const a of ACH) if (!u.ach[a.k] && a.v(u) >= a.goal) { u.ach[a.k] = now(); if (a.h) gain(u, a.h, 'Амжилт · ' + a.n); toastU(u, 'Амжилт: ' + a.n + (a.h ? ' · +' + a.h : '')); } }
const pairKey = (a, b) => [a, b].sort().join('|');
const dms = new Map();          // pairKey -> [{f, m, t}]
const invites = [];             // date invites
let invN = 0;
const reports = [];
const verifyQ = [];
const bySid = s => { s = String(s || '').replace('#', '').trim().toUpperCase(); for (const u of users.values()) if (!u.bot && u.nm && sid(u.uid) === s) return u; return null; };
const isBlocked = (a, b) => a.blocked.includes(b.uid) || b.blocked.includes(a.uid);
const shownOnline = f => f.online && f.set.online;
function removeFriend(a, b) { a.friends = a.friends.filter(x => x !== b.uid); b.friends = b.friends.filter(x => x !== a.uid); }
function dropReq(a, b) { a.reqIn = a.reqIn.filter(r => r.uid !== b.uid); a.reqOut = a.reqOut.filter(x => x !== b.uid); b.reqIn = b.reqIn.filter(r => r.uid !== a.uid); b.reqOut = b.reqOut.filter(x => x !== a.uid); }
function friendReq(u, o, src) {
  if (!o || o.bot || o.uid === u.uid) return toastU(u, 'Хэрэглэгч олдсонгүй');
  if (u.friends.includes(o.uid)) return toastU(u, 'Аль хэдийн найз');
  if (isBlocked(u, o)) return toastU(u, 'Хүсэлт илгээх боломжгүй');
  if (o.reqOut.includes(u.uid)) { dropReq(u, o); addFriend(u.uid, o.uid); toastU(u, o.nm + ' найз боллоо'); toastU(o, u.nm + ' найз боллоо'); return; }
  if (!o.reqIn.some(r => r.uid === u.uid)) { o.reqIn.unshift({ uid: u.uid, src: src || 'ID-аар хайсан', t: now() }); if (o.reqIn.length > 50) o.reqIn.length = 50; }
  if (!u.reqOut.includes(o.uid)) u.reqOut.push(o.uid);
  toastU(u, 'Найзын хүсэлт илгээлээ'); touch(o.uid);
}
function skinOf(u) { u.skin = u.skin || { owned: {}, eq: { ...SKIN_EQ0 } }; for (const [id, f] of Object.entries(RARE)) if (f(u)) u.skin.owned[id] = 1; return u.skin; }
const skinColors = u => { const sk = skinOf(u); if (!sk.set) return null; const d = SKINS[sk.eq.deel] || SKINS.d1; return { deel: d.c1, trim: d.c2 }; };
function keepOf(u) {
  return { friends: u.friends.map(id => { const f = users.get(id); return f ? { uid: id, nm: f.nm, g: f.g } : null; }).filter(Boolean),
    tx: u.tx.slice(0, 40), skin: skinOf(u), verified: u.verified || 0, vRew: u.vRew || 0, adDay: u.adDay || null, emotesOwned: u.emotesOwned || [], banUntil: u.banUntil || 0, leaves: u.leaves || 0, streak: u.streak, dateHist: u.dateHist, ach: u.ach, blocked: u.blocked, set: u.set, refBy: u.refBy, refs: u.refs, wk: u.wk, big: u.big };
}
function restoreKeep(u, k) {
  if (!k || typeof k !== 'object') return;
  if (Array.isArray(k.tx)) u.tx = k.tx.filter(t => t && Number.isFinite(t.a)).slice(0, 60).map(t => ({ a: t.a | 0, l: clean(t.l, 60), t: +t.t || 0 }));
  if (Number.isFinite(k.banUntil)) u.banUntil = Math.min(k.banUntil, now() + 72 * 3600000); if (Number.isFinite(k.leaves)) u.leaves = Math.min(10, k.leaves | 0);
  if (k.skin && typeof k.skin === 'object') { const sk = skinOf(u); if (k.skin.owned) for (const id of Object.keys(k.skin.owned)) if (SKINS[id] && SKINS[id].type !== 'prime') sk.owned[id] = 1; if (k.skin.set) sk.set = 1; if (k.skin.eq) for (const [c, id] of Object.entries(k.skin.eq)) if (SKINS[id] && SKINS[id].cat === c && (SKINS[id].type === 'basic' || sk.owned[id])) sk.eq[c] = id; }
  if (k.verified) u.verified = k.verified; if (k.vRew) u.vRew = 1; if (k.adDay && k.adDay.d === ubDay()) u.adDay = { d: k.adDay.d, n: Math.min(5, k.adDay.n | 0) };
  if (Array.isArray(k.emotesOwned)) u.emotesOwned = k.emotesOwned.filter(i => [5, 6, 7].includes(i));
  if (Number.isFinite(k.streak)) u.streak = k.streak | 0; if (Number.isFinite(k.big)) u.big = k.big | 0;
  if (Array.isArray(k.dateHist)) u.dateHist = k.dateHist.slice(0, 20).map(h => ({ with: clean(h.with, 20), withId: clean(h.withId, 40), g: h.g === 'f' ? 'f' : 'm', at: +h.at || 0, mins: h.mins | 0, gifts: h.gifts | 0 }));
  if (k.ach && typeof k.ach === 'object') for (const a of ACH) if (k.ach[a.k]) u.ach[a.k] = +k.ach[a.k] || 1;
  if (Array.isArray(k.blocked)) u.blocked = k.blocked.filter(valid).slice(0, 100);
  if (k.set && typeof k.set === 'object') for (const x of Object.keys(u.set)) if (typeof k.set[x] === 'boolean') u.set[x] = k.set[x];
  if (typeof k.refBy === 'string' && valid(k.refBy)) u.refBy = k.refBy;
  if (Array.isArray(k.refs)) u.refs = k.refs.filter(r => r && valid(r.uid)).slice(0, 30).map(r => ({ uid: r.uid, nm: clean(r.nm, 20), st: r.st === 'done' ? 'done' : 'reg', t: +r.t || 0 }));
  if (k.wk && k.wk.k === weekKey()) u.wk = { k: k.wk.k, wins: k.wk.wins | 0, sc: k.wk.sc | 0 };
  if (Array.isArray(k.friends)) for (const f of k.friends.slice(0, 200)) {
    if (!f || !valid(f.uid) || f.uid === u.uid || u.blocked.includes(f.uid)) continue;
    const o = user(f.uid); if (!o.nm && typeof f.nm === 'string') { o.nm = clean(f.nm, 20); o.g = f.g === 'f' ? 'f' : 'm'; o.ghost = true; }
    addFriend(u.uid, f.uid);
  }
}
function addFriend(a, b) { const A = users.get(a), B = users.get(b); if (!A || !B || A.bot || B.bot) return; if (!A.friends.includes(b)) A.friends.push(b); if (!B.friends.includes(a)) B.friends.push(a); }

// ---------- push state ----------
const dirty = new Set();
function toastU(u, m) { u.flash = { m, t: now() }; touch(u.uid); }
function touch(...ids) { for (const id of ids.flat()) if (id) dirty.add(id); }
setInterval(() => { for (const id of dirty) { const u = users.get(id); if (u && u.res) u.res.write(`data: ${JSON.stringify(viewFor(u))}\n\n`); } dirty.clear(); }, 80);
const online = () => { let n = 0; for (const u of users.values()) if (!u.bot && u.online) n++; return n; };

function meView(u) {
  return { uid: u.uid, sid: sid(u.uid), nm: u.nm, g: u.g, hearts: u.hearts, keys: u.keys, freeDates: u.freeDates, stats: u.stats, daily: u.lastDaily !== ubDay(),
    lastDaily: u.lastDaily, admin: !!u.admin, profile: u.profile, phone: u.phone ? u.phone.slice(0, 4) + '••••' : '', registered: !!u.phone,
    streak: u.streak, tx: u.tx.slice(0, 40), set: u.set, keep: keepOf(u), ach: ACH.map(a => ({ k: a.k, n: a.n, d: a.d, r: a.r, goal: a.goal, v: Math.min(a.goal, a.v(u)), got: !!u.ach[a.k] })),
    giftIn: u.giftIn && now() - u.giftIn.t < 60000 ? u.giftIn : null, refs: u.refs, blockedL: u.blocked.map(id => ({ uid: id, nm: (users.get(id) || {}).nm || 'Хэрэглэгч' })), skin: skinOf(u), sc: skinColors(u), verified: u.verified || 0, ageCheck: u.ageCheck || 0, banWhy: u.banWhy || '', ads: (u.adDay && u.adDay.d === ubDay()) ? u.adDay.n : 0, emotesOwned: u.emotesOwned || [], demOwned: u.demOwned || [], blockedN: u.blocked.length, set: u.set, banUntil: u.banUntil > now() ? u.banUntil : 0, leaves: u.leaves || 0 };
}
function viewFor(u) {
  const v = { now: now(), me: meView(u), scene: u.scene, online: online(), rooms: rooms.size, tbWait: queues.turbo.length,
    friends: u.friends.map(id => { const f = users.get(id); if (!f) return null; const th = dms.get(pairKey(u.uid, id)) || []; const l = th[th.length - 1];
      return { uid: id, nm: f.nm, g: f.g, on: shownOnline(f), scene: shownOnline(f) ? f.scene : 'off', seen: f.lastOn, unread: u.unread[id] || 0, last: l ? { m: l.m, t: l.t, me: l.f === u.uid } : null, p: f.profile, games: f.stats.games, dates: f.stats.dates,
        cool: (invites.find(i => i.from === u.uid && i.to === id && i.st === 'wait' && now() - i.at < DAY) || {}).at || 0, gh: !!f.ghost }; }).filter(Boolean).filter((f, i, L) => !(f.gh && L.some((o, j) => o !== f && nkey(o.nm) === nkey(f.nm) && (!o.gh || j < i)))).filter((f, i, L) => L.findIndex(o => o.uid === f.uid) === i),
    reqIn: u.reqIn.map(r => { const o = users.get(r.uid); return o ? { uid: r.uid, nm: o.nm, g: o.g, src: r.src, t: r.t } : null; }).filter(Boolean), reqOut: u.reqOut,
    invIn: invites.filter(i => i.to === u.uid && i.st === 'wait' && now() - i.at < DAY).map(i => ({ id: i.id, uid: i.from, nm: nm(i.from), g: (users.get(i.from) || {}).g, at: i.at, pop: now() - i.at < 30000 && !u.dismiss[i.id] })),
    invOut: invites.filter(i => i.from === u.uid && now() - i.at < DAY && i.st !== 'acc').map(i => ({ id: i.id, uid: i.to, nm: nm(i.to), g: (users.get(i.to) || {}).g, at: i.at, st: i.st })),
    dateHist: u.dateHist, board: boardView(u),
    chat: u.openChat && u.friends.includes(u.openChat) ? { with: u.openChat, msgs: (dms.get(pairKey(u.uid, u.openChat)) || []).slice(-80).map(m => ({ m: m.m, t: m.t, me: m.f === u.uid })) } : null,
    lastDate: u.lastDate, flash: u.flash && now() - u.flash.t < 3000 ? u.flash : null };
  if (u.admin) v.admin = adminView(u);
  if (maint && !u.admin) { if (maint.until > now()) { v.maint = { until: maint.until }; maint.seen.add(u.uid); } }
  if (u.kicked) v.kicked = 1;
  if (!u.admin && u.scene === 'home') { const on = [...users.values()].filter(x => !x.bot && x.online).sort((a, b) => (a.onAt || 0) - (b.onAt || 0)); const i = on.indexOf(u); if (i >= MAX_ONLINE) v.full = i - MAX_ONLINE + 1; }
  if (u.scene === 'speed') v.speed = spView(u);
  if (u.scene === 'date' && dates.get(u.date)) { const d = dates.get(u.date); v.dateVia = d.via || 'match'; }
  if (u.scene === 'queue') {
    const q = queues[u.mode], M = MODES[u.mode];
    const m = q.filter(id => users.get(id).g === 'm').length, f = q.length - m;
    v.queue = { party: !!M.party, code: M.code || '', host: M.host === u.uid, mode: u.mode, name: M.name, m, f, per: M.per, min: M.min || M.per, waited: now() - u.qAt, botIn: Math.max(0, BOT_WAIT - (now() - Math.min(...q.map(id => users.get(id).qAt)))),
      people: q.map(id => { const p = users.get(id); return { uid: id, nm: p.nm, g: p.g, x: p.x, y: p.y, bubble: p.bubble && now() - p.bubble.t < 6000 ? p.bubble.m : '', emote: p.emote && now() - p.emote.t < 3000 ? p.emote.i : -1, sc: p.bot ? null : skinColors(p), p: { birth: p.profile.birth, interests: p.profile.interests }, games: p.stats.games, dates: p.stats.dates, fr: u.friends.includes(id) }; }),
      chat: qchat[u.mode].slice(-30).map(c => ({ ...c, me: c.uid === u.uid })), lg: lgView(u.mode, u), idleAt: (u.qAct || u.qAt) + 120000 };
  }
  if (u.scene === 'room' && rooms.get(u.room)) v.room = roomView(rooms.get(u.room), u);
  if (u.scene === 'date' && dates.get(u.date)) {
    const d = dates.get(u.date), o = users.get(d.a === u.uid ? d.b : d.a);
    v.date = { with: o.nm, withId: o.uid, wg: o.g, end: d.end + (d.away ? Object.values(d.away).reduce((a, t) => a + (now() - t), 0) : 0), start: d.start, chat: d.chat.slice(-40).map(c => ({ ...c, me: c.uid === u.uid })), gone: d.gone, topic: d.topic, gifts: d.gifts,
      away: d.away && d.away[o.uid] ? d.away[o.uid] : 0, game: d.game || null, emote: d.emote && now() - d.emote.t < 3500 ? { ...d.emote, me: d.emote.uid === u.uid } : null, given: d.given ? d.given[o.uid] || {} : {},
      truth: d.truth ? { from: d.truth.from === u.uid ? 'me' : 'them', s: d.truth.s, lie: d.truth.guess >= 0 || d.truth.from === u.uid ? d.truth.lie : -1, guess: d.truth.guess, ph: d.truth.ph } : null,
      who: d.who ? { i: d.who.i, q: WHOQ[d.who.q[Math.min(d.who.i, 4)]][0], mine: d.who.ans[u.uid] ?? -1, theirs: d.who.ans[u.uid] !== undefined ? (d.who.ans[o.uid] ?? -1) : (d.who.ans[o.uid] !== undefined ? -2 : -1), why: d.who.why[o.uid] || '', myWhy: d.who.why[u.uid] || '', score: d.who.score, end: d.who.i >= 5 } : null };
  }
  return v;
}
function boardView(u) {
  const wk = weekKey(), all = [...users.values()].filter(x => !x.bot && x.nm && x.set.rank && x.wk.k === wk && (x.wk.wins || x.wk.sc));
  const mk = g => all.filter(x => x.g === g).sort((a, b) => b.wk.wins - a.wk.wins || b.wk.sc - a.wk.sc).slice(0, 20).map((x, i) => ({ n: i + 1, uid: x.uid, nm: x.nm, wins: x.wk.wins, sc: x.wk.sc, me: x.uid === u.uid }));
  const d = new Date(now() + 8 * 3600000), left = 7 - ((d.getUTCDay() + 6) % 7);
  return { m: mk('m'), f: mk('f'), left, mine: u.wk.k === wk ? u.wk : { wins: 0, sc: 0 } };
}
function roomView(r, u) {
  const M = MODES[r.mode];
  const v = { id: r.id, mode: r.mode, name: M.name, phase: r.phase, end: r.end, round: r.round, rounds: r.rounds, plan: r.mode === 'main' ? PLAN[r.round - 1] : 'rand',
    players: r.players.map(id => { const p = users.get(id); return { uid: id, nm: p.nm, g: p.g, bot: !!p.bot, sc: r.scores[id] || 0, gone: !r.live.has(id), skc: p.bot ? null : skinColors(p) }; }),
    chat: r.chat.slice(-30).map(c => ({ ...c, me: c.uid === u.uid })), history: r.history.map(h => ({ game: h.game, gname: G[h.game].name, pairs: h.pairs })) };
  if (r.pick) v.pick = { side: r.pick.side, order: r.pick.order.map(id => ({ uid: id, nm: nm(id), choice: r.pick.chosen[id] || null, cnm: r.pick.chosen[id] ? nm(r.pick.chosen[id]) : '' })), turn: r.pick.turn, turnEnd: r.pick.turnEnd, done: r.pick.turn >= r.pick.order.length };
  if (r.game) {
    v.game = { id: r.game };
    const pr = r.pairs.find(p => p.m === u.uid || p.f === u.uid);
    if (pr) {
      const pid = pr.m === u.uid ? pr.f : pr.m;
      v.game.pair = { s: pr.s, see: pr.see, doo: pr.doo, solo: pr.solo, partner: nm(pid), partnerId: pid, pg: users.get(pid).g, score: pr.score, left: pr.left, fin: pr.fin, why: pr.why, common: common(u.uid, pid) };
    }
    v.game.board = r.pairs.map(p => ({ m: nm(p.m), f: nm(p.f), mid: p.m, fid: p.f, score: p.score, done: p.fin, pct: p.pct, left: p.left, why: p.why }));
  }
  if (r.phase === 'secret') { v.myMid = r.mid[u.uid] ?? null; v.options = optionsFor(r, u); }
  if (r.phase === 'pickfinal' || r.phase === 'reveal') { v.myPick = r.picks[u.uid] ?? null; v.options = optionsFor(r, u); }
  if (r.phase === 'reveal') {
    const mm = r.matches.find(x => x.includes(u.uid)); const pid = mm ? (mm[0] === u.uid ? mm[1] : mm[0]) : null;
    v.match = pid ? { uid: pid, nm: nm(pid), g: users.get(pid).g, bot: isBot(pid), note: r.dateNote[mm.join()] || '', ok: !!(r.dateOk[mm.join()]), how: r.dateHow[u.uid] || '' } : null;
    v.matchCount = r.matches.length; v.chosenBy = Object.keys(r.picks).filter(k => r.picks[k] === u.uid).length; v.chosenNames = (r.seen && r.seen[u.uid]) ? Object.keys(r.picks).filter(k => r.picks[k] === u.uid).map(k => ({ uid: k, nm: nm(k), bot: isBot(k) })) : null;
    v.ppl = r.players.filter(id => id !== u.uid && !isBot(id)).map(id => ({ uid: id, nm: nm(id), g: users.get(id).g, fr: u.friends.includes(id) }));
    v.winners = r.winners;
  }
  if (r.phase === 'final' || r.phase === 'pickfinal' || r.phase === 'reveal') v.winners = r.winners;
  v.away = Object.entries(r.away || {}).map(([id, t]) => ({ uid: id, nm: nm(id), t }));
  v.gone = Object.entries(r.goneAt || {}).filter(([, t]) => now() - t < 8000).map(([id, t]) => ({ uid: id, nm: nm(id), t }));
  v.humans = humans(r).length;
  return v;
}
function optionsFor(r, u) {
  return r.players.filter(id => users.get(id).g !== u.g).map(id => {
    const rounds = r.history.map((h, i) => h.pairs.some(p => (p.mid === u.uid && p.fid === id) || (p.fid === u.uid && p.mid === id)) ? i + 1 : 0).filter(Boolean);
    return { uid: id, nm: nm(id), bot: isBot(id), rounds };
  });
}
function common(a, b) {
  const A = (users.get(a) || {}).profile || {}, B = (users.get(b) || {}).profile || {};
  return (A.interests || []).filter(x => (B.interests || []).includes(x));
}

// ---------- queue / waiting park ----------
function qSay(mode, uid, m) { qchat[mode].push({ uid, nm: nm(uid), m, t: now() }); if (qchat[mode].length > 60) qchat[mode].shift(); const u = users.get(uid); u.bubble = { m, t: now() }; touch(queues[mode]); }
setInterval(() => {
  for (const mode of Object.keys(queues)) {
    const q = queues[mode], M = MODES[mode];
    for (const id of q.slice()) { const u = users.get(id); if (!u.online && now() - u.lastOn > 15000) { q.splice(q.indexOf(id), 1); u.scene = 'home'; } }
    if (!q.length) { if (M && M.party && now() - M.at > 3600000) { delete queues[mode]; delete MODES[mode]; delete qchat[mode]; delete lobbyG[mode]; } continue; }
    if (M.party) { touch(q); continue; }
    const ms = q.filter(id => users.get(id).g === 'm'), fs_ = q.filter(id => users.get(id).g === 'f');
    const oldest = Math.min(...q.map(id => users.get(id).qAt));
    let take = 0;
    if (ms.length >= M.per && fs_.length >= M.per) take = M.per;
    else if (M.min && Math.min(ms.length, fs_.length) >= M.min && now() - oldest > 20000) take = Math.min(ms.length, fs_.length, M.per);
    else if (now() - oldest > BOT_WAIT) take = M.min ? Math.max(M.min, Math.min(M.per, Math.max(ms.length, fs_.length))) : M.per;
    if (take) {
      const pm = ms.slice(0, take), pf = fs_.slice(0, take);
      for (const id of [...pm, ...pf]) q.splice(q.indexOf(id), 1);
      const tk = namesOf([...pm, ...pf]);
      while (pm.length < take) pm.push(mkBot('m', tk).uid);
      while (pf.length < take) pf.push(mkBot('f', tk).uid);
      startRoom(mode, [...pm, ...pf]);
    }
    touch(q);
  }
}, 1000);

// ---------- rooms ----------
function startRoom(mode, players) {
  const r = { id: 'r' + (++roomN), mode, players, live: new Set(players), phase: 'start', end: now() + T(5000), round: 0, rounds: MODES[mode].rounds,
    used: [], scores: {}, chat: [], game: null, pairs: [], met: {}, picks: {}, mid: {}, matches: [], dateNote: {}, dateOk: {}, dateHow: {}, history: [], pick: null, winners: null };
  rooms.set(r.id, r); { const D = dayTick(); if (mode === 'main') D.games++; else if (mode === 'turbo') D.turbo++; else D.party++; }
  for (const id of players) { const u = users.get(id); u.scene = 'room'; u.room = r.id; r.scores[id] = 0; }
  touch(players);
}
const humans = r => r.players.filter(id => !isBot(id) && r.live.has(id));
const sexOf = (r, g) => r.players.filter(id => users.get(id).g === g);
const metKey = (m, f) => m + '|' + f;
function say(r, uid, m) { r.chat.push({ uid, nm: nm(uid), m, t: now() }); if (r.chat.length > 80) r.chat.shift(); touch(r.players); }

function makePairs(r, plan) {
  if (MODES[r.mode].party) { const p = shuffle(r.players), out = []; for (let i = 0; i + 1 < p.length; i += 2) out.push([p[i], p[i + 1], 'random']); return out; }
  const ms = sexOf(r, 'm'), fs_ = sexOf(r, 'f');
  const met = (m, f) => r.met[metKey(m, f)] || 0;
  let pairs = [];
  if (plan === 'mutual') {
    const used = new Set();
    for (const m of ms) { const f = r.mid[m]; if (f && r.mid[f] === m && !used.has(f)) { pairs.push([m, f, 'mutual']); used.add(m); used.add(f); } }
    const rm = ms.filter(x => !used.has(x)), rf = fs_.filter(x => !used.has(x));
    pairs.push(...greedy(rm, rf, met).map(([m, f]) => [m, f, 'random']));
  } else if (plan === 'new') {
    const best = assignNew(ms, fs_, met); pairs = best.map(([m, f]) => [m, f, 'new']);
  } else {
    pairs = greedy(shuffle(ms), shuffle(fs_), met).map(([m, f]) => [m, f, 'random']);
  }
  return pairs;
}
function greedy(ms, fs_, met) {
  // human-human first, then fewest meetings
  const left = fs_.slice(); const out = [];
  const order = ms.slice().sort((a, b) => isBot(a) - isBot(b));
  for (const m of order) { left.sort((a, b) => ((isBot(a) ? 2 : 0) + met(m, a)) - ((isBot(b) ? 2 : 0) + met(m, b))); out.push([m, left.shift()]); }
  return out;
}
function assignNew(ms, fs_, met) {
  let best = null, bestCost = 1e9;
  const tryIt = (i, usedF, acc, cost) => {
    if (cost >= bestCost) return;
    if (i === ms.length) { best = acc.slice(); bestCost = cost; return; }
    for (const f of fs_) if (!usedF.has(f)) { usedF.add(f); acc.push([ms[i], f]); tryIt(i + 1, usedF, acc, cost + met(ms[i], f) * 10 + (isBot(ms[i]) !== isBot(f) ? 1 : 0)); acc.pop(); usedF.delete(f); }
  };
  tryIt(0, new Set(), [], 0);
  return best || greedy(ms, fs_, met);
}
function beginRound(r) {
  r.round++;
  const plan = r.mode === 'main' ? PLAN[r.round - 1] : 'rand';
  if (plan === 'pickf' || plan === 'pickm') {
    const side = plan === 'pickf' ? 'f' : 'm';
    const rank = r.history[0] ? r.history[0].pairs.slice().sort((a, b) => b.score - a.score) : [];
    const order = rank.map(p => side === 'f' ? p.fid : p.mid).filter(id => r.players.includes(id));
    for (const id of sexOf(r, side)) if (!order.includes(id)) order.push(id);
    r.pick = { side, order, turn: 0, turnEnd: now() + T(6000), chosen: {}, doneAt: 0 };
    r.phase = 'pick'; r.end = now() + T(6000) * order.length + T(3000); r.game = null; touch(r.players); return;
  }
  setupPairs(r, makePairs(r, plan));
}
function setupPairs(r, pairs) {
  const pool = POOLS[MODES[r.mode].pool].filter(g => !r.used.includes(g));
  r.game = pool[rnd(0, pool.length - 1)]; r.used.push(r.game);
  r.pairs = pairs.map(([m, f, why], i) => {
    r.met[metKey(m, f)] = (r.met[metKey(m, f)] || 0) + 1;
    const hm = !isBot(m) && r.live.has(m), hf = !isBot(f) && r.live.has(f);
    const swap = (r.round + i) % 2 === 0;
    return { m, f, why, human: hm || hf, solo: hm !== hf, see: swap ? f : m, doo: swap ? m : f, s: null, score: 0, fin: false, left: 0, pct: 0 };
  });
  r.pick = null; r.phase = 'intro'; r.end = now() + T(6000); touch(r.players);
}
function pickTick(r, t) {
  const P = r.pick; if (!P) return;
  if (P.turn >= P.order.length) { if (!P.doneAt) P.doneAt = t; if (t - P.doneAt > T(2500)) setupPairs(r, P.order.map(id => P.side === 'f' ? [P.chosen[id], id, 'picked'] : [id, P.chosen[id], 'picked'])); return; }
  const picker = P.order[P.turn];
  const auto = (isBot(picker) || !r.live.has(picker)) ? t > P.turnEnd - T(6000) + T(1400) : t > P.turnEnd;
  if (auto) choose(r, picker, null);
}
function choose(r, picker, target) {
  const P = r.pick; if (!P || P.order[P.turn] !== picker) return false;
  const taken = new Set(Object.values(P.chosen));
  const avail = r.players.filter(id => users.get(id).g !== P.side && !taken.has(id));
  if (!target || !avail.includes(target)) {
    // prefer someone not met yet, humans for humans
    avail.sort((a, b) => ((r.met[P.side === 'f' ? metKey(a, picker) : metKey(picker, a)] || 0) - (r.met[P.side === 'f' ? metKey(b, picker) : metKey(picker, b)] || 0)) || ((isBot(a) - isBot(b)) * (isBot(picker) ? -1 : 1)) || (Math.random() - .5));
    target = avail[0];
  }
  P.chosen[picker] = target; P.turn++; P.turnEnd = now() + T(6000); touch(r.players); return true;
}
function startPlay(r) {
  const t0 = now(); const D = T(G[r.game].dur);
  for (const p of r.pairs) { p.s = G[r.game].init(t0); p.t0 = t0; p.end = t0 + D; if (!p.human) { p.pct = rnd(45, 100); p.score = p.pct * 10 + (p.pct === 100 ? rnd(50, 450) : 0); p.left = p.pct === 100 ? (p.score - 1000) * 100 : 0; p.fin = true; } }
  r.phase = 'play'; r.end = t0 + D; touch(r.players);
}
function finishPair(r, p) {
  if (p.fin) return; const lft = Math.max(0, p.end - now());
  p.score = score(r.game, p.s, lft); p.pct = Math.round(Math.min(1, G[r.game].got(p.s) / G[r.game].total(p.s)) * 100); p.left = G[r.game].done(p.s) ? lft : 0; p.fin = true;
}
function endRound(r) {
  for (const p of r.pairs) { finishPair(r, p); r.scores[p.m] += p.score; r.scores[p.f] += p.score; if (p.score >= 1000) for (const id of [p.m, p.f]) { const x = users.get(id); if (x && !x.bot) x.big++; } }
  r.history.push({ game: r.game, pairs: r.pairs.map(p => ({ mid: p.m, fid: p.f, m: nm(p.m), f: nm(p.f), score: p.score, pct: p.pct, left: p.left, why: p.why })) });
  r.phase = 'result'; r.end = now() + T(r.mode === 'turbo' ? 15000 : 8000); touch(r.players);
}
function afterResult(r) {
  if (r.round >= r.rounds) return toFinal(r);
  if (r.mode === 'main' && r.round === 3) { r.phase = 'secret'; r.game = null; r.end = now() + T(30000); touch(r.players); return; }
  beginRound(r);
}
function toFinal(r) {
  r.game = null;
  const win = g => sexOf(r, g).sort((a, b) => r.scores[b] - r.scores[a])[0];
  r.winners = { m: win('m'), f: win('f'), mnm: nm(win('m')), fnm: nm(win('f')) };
  const wk = weekKey();
  for (const id of humans(r)) { const u = users.get(id); u.stats.games++; if (r.mode === 'main') gain(u, PRICE.finish, 'Хосоо ол дуусгасан');
    if (u.wk.k !== wk) u.wk = { k: wk, wins: 0, sc: 0 }; u.wk.sc += r.scores[id] || 0;
    if (u.refBy && u.stats.games === 1) { const ref = users.get(u.refBy), e = ref && ref.refs.find(x => x.uid === u.uid);
      if (e && e.st !== 'done' && ref.refs.filter(x => x.st === 'done' && now() - x.t < 30 * DAY).length < 10) { e.st = 'done'; e.t = now(); gain(ref, 1000, 'Найз урьсан · ' + u.nm); gain(u, 1000, 'Урилгын бэлэг'); touch(ref.uid); checkAch(ref); } }
    checkAch(u); }
  if (r.mode === 'main') for (const w of [r.winners.m, r.winners.f]) { const u = users.get(w); if (u && !u.bot) { u.keys = 1; u.stats.wins++; u.wk.wins++; checkAch(u); } }
  r.phase = 'final'; r.end = now() + T(10000); touch(r.players);
}
function reveal(r) {
  for (const id of r.players) if (isBot(id) && r.picks[id] === undefined) { const opts = r.players.filter(x => users.get(x).g !== users.get(id).g); r.picks[id] = Math.random() < .7 ? opts[rnd(0, opts.length - 1)] : null; }
  r.matches = [];
  for (const a of r.players) { const b = r.picks[a]; if (b && r.picks[b] === a && a < b) r.matches.push([a, b]); }
  for (const [a, b] of r.matches) {
    const A = users.get(a), B = users.get(b), k = a + ',' + b;
    if (!A.bot) A.stats.matches++; if (!B.bot) B.stats.matches++; checkAch(A); checkAch(B);
    addFriend(a, b);
    if (A.bot || B.bot) { r.dateNote[k] = 'Хамтрагч тань бот тул болзоо нээгдэхгүй (тест).'; continue; }
    const can = u => u.keys > 0 || u.freeDates > 0 || u.hearts >= PRICE.date;
    if (!can(A) || !can(B)) { r.dateNote[k] = 'Зүрх хүрэлцээгүй тул найз боллоо. Зүрх цуглуулаад болзоонд урина уу.'; continue; }
    const how = u => { if (u.keys > 0) { u.keys--; return 'key'; } if (u.freeDates > 0) { u.freeDates--; return 'free'; } spend(u, PRICE.date, 'Болзоо · ' + nm(u.uid === a ? b : a)); return 'hearts'; };
    r.dateHow[a] = how(A); r.dateHow[b] = how(B); r.dateOk[k] = true; r.dateNote[k] = 'Болзооны гэрт орж байна';
  }
  r.phase = 'reveal'; r.end = now() + T(14000); touch(r.players);
}
function closeRoom(r) {
  for (const [a, b] of r.matches) if (r.dateOk[a + ',' + b] && r.live.has(a) && r.live.has(b)) startDate(a, b);
  for (const id of r.players) { const u = users.get(id); if (u.room === r.id) { u.room = null; if (u.scene === 'room') u.scene = 'home'; } if (u.bot) users.delete(id); }
  touch(r.players); rooms.delete(r.id);
}
const WHOQ = [['Хэн нь илүү их мөнгө олдог вэ?', 1], ['Хэн нь илүү хоол сайн хийдэг вэ?', 0], ['Хэн нь илүү хоцордог вэ?', 0], ['Хэн нь илүү олон улс орсон бэ?', 1], ['Хэн нь түрүүлж «Хайртай» гэх вэ?', 0],
  ['Хэн нь илүү атаархдаг вэ?', 0], ['Хэн нь өглөө эрт босдог вэ?', 0], ['Хэн нь илүү инээдтэй вэ?', 0], ['Хэн нь илүү зоригтой вэ?', 1], ['Хэн нь илүү романтик вэ?', 0], ['Хэн нь илүү спортлог вэ?', 1], ['Хэн нь утсаа их ухдаг вэ?', 0]];
const DEMO = ['Даллах', 'Инээх', 'Ичих', 'Нүд ирмэх', 'Үнсэлт', 'Тэврэх', 'Бүжиглэх', 'Цэцэг өргөх'], DEMOC = [0, 0, 0, 200, 300, 500, 300, 0];
const TOPICS = ['Хүүхэд байхдаа хэн болохыг мөрөөддөг байсан бэ?', 'Хамгийн дуртай аялал чинь хаана байсан бэ?', 'Амралтын өдрөө яаж өнгөрөөх дуртай вэ?', 'Хамгийн сүүлд юунд их инээсэн бэ?', 'Ямар хоол хамгийн сайн хийдэг вэ?', 'Нэг хүсэл биелдэг бол юу хүсэх вэ?'];
function startDate(a, b, via) {
  const d = { id: 'd' + (++dateN), a, b, via: via || 'match', start: now(), end: now() + 5 * 60000, chat: [], gone: false, topic: TOPICS[rnd(0, TOPICS.length - 1)], gifts: { [a]: { roses: 0, diamonds: 0 }, [b]: { roses: 0, diamonds: 0 } } };
  dates.set(d.id, d); { const D = dayTick(); D.dates++; if (via === 'invite') D.inv++; }
  for (const id of [a, b]) { const u = users.get(id); u.scene = 'date'; u.date = d.id; u.stats.dates++; }
  d.chat.push({ uid: '', nm: 'Гэр', m: via === 'invite' ? 'Болзоо эхэллээ! 5 минут ярилцаарай.' : 'Та хоёр Match боллоо! 5 минут ярилцаарай.', t: now() }); for (const id of [a, b]) checkAch(users.get(id));
  touch(a, b);
}
function endDate(d) {
  for (const id of [d.a, d.b]) { const u = users.get(id), o = users.get(id === d.a ? d.b : d.a); if (u.date === d.id) { u.date = null; u.scene = 'home'; u.lastDate = { with: o.nm, withId: o.uid, wg: o.g, mins: Math.max(1, Math.round((now() - d.start) / 60000)), got: d.gifts[id] };
      const gi = d.gifts[id] || {}; u.dateHist.unshift({ with: o.nm, withId: o.uid, g: o.g, at: d.start, mins: u.lastDate.mins, gifts: (gi.roses || 0) + (gi.diamonds || 0) + (gi.hadag || 0) }); if (u.dateHist.length > 20) u.dateHist.length = 20; } }
  touch(d.a, d.b); dates.delete(d.id);
}

// ---------- хүлээлгийн өрөөний тоглоомууд (Аз, Ухаан) ----------
const LQ = [['Монголын хамгийн өндөр оргил аль нь вэ?', ['Хүйтэн оргил', 'Отгонтэнгэр', 'Сутай хайрхан'], 0], ['Солонго хэдэн өнгөтэй вэ?', ['6', '7', '8'], 1],
  ['Хөвсгөл нуур аль аймагт байдаг вэ?', ['Завхан', 'Архангай', 'Хөвсгөл'], 2], ['Нэг жилд хэдэн долоо хоног байдаг вэ?', ['48', '50', '52'], 2], ['Аль гариг нарнаас хамгийн ойр вэ?', ['Буд', 'Сугар', 'Ангараг'], 0],
  ['Чингис хааны төрсөн нутаг аль нь вэ?', ['Дэлүүн болдог', 'Хархорум', 'Улиастай'], 0], ['Морин хуур хэдэн утастай вэ?', ['1', '2', '3'], 1], ['Улаанбаатар хотыг дайран урсдаг гол?', ['Туул', 'Орхон', 'Сэлэнгэ'], 0],
  ['Цагаан сар ихэвчлэн аль улиралд болдог вэ?', ['Өвөл/хаврын заагт', 'Зун', 'Намар'], 0], ['Монголын үндэсний баяр наадам хэдэн сард болдог вэ?', ['6', '7', '8'], 1],
  ['Говийн хамгийн том амьтан аль нь вэ?', ['Хавтгай', 'Мазаалай', 'Хулан'], 0], ['Хүний биед хэдэн шүд байдаг вэ (насанд хүрсэн)?', ['28', '32', '36'], 1],
  ['Монгол Улсын нийслэл аль нь вэ?', ['Дархан', 'Улаанбаатар', 'Эрдэнэт'], 1], ['Нэг цагт хэдэн минут байдаг вэ?', ['60', '100', '30'], 0],
  ['Монгол бичгийг хэрхэн бичдэг вэ?', ['Дээрээс доош', 'Зүүнээс баруун', 'Баруунаас зүүн'], 0], ['Таван хошуу малд аль нь ордоггүй вэ?', ['Тэмээ', 'Гахай', 'Ямаа'], 1],
  ['Наадмын эрийн гурван наадамд аль нь ордоггүй вэ?', ['Бөх', 'Сур харваа', 'Шатар'], 2], ['Долоо хоногт хэдэн өдөр байдаг вэ?', ['5', '7', '10'], 1],
  ['Нар аль зүгээс мандадаг вэ?', ['Баруун', 'Зүүн', 'Хойд'], 1], ['Ус хэдэн градуст буцалдаг вэ (далайн түвшинд)?', ['50°C', '100°C', '80°C'], 1],
  ['Аалз хэдэн хөлтэй вэ?', ['6', '8', '10'], 1], ['Дэлхийн хамгийн том далай аль нь вэ?', ['Атлантын', 'Номхон', 'Энэтхэгийн'], 1],
  ['Улаан, шар хоёрыг холивол ямар өнгө гарах вэ?', ['Улбар шар', 'Ногоон', 'Ягаан'], 0], ['Монголын төгрөгийн тэмдэг аль нь вэ?', ['$', '₮', '€'], 1],
  ['Шагайн дөрвөн талд аль нь ордоггүй вэ?', ['Морь', 'Хонь', 'Үнээ'], 2], ['Нэг жилд хэдэн сар байдаг вэ?', ['10', '12', '13'], 1],
  ['Хамгийн хурдан хуурай газрын амьтан аль нь вэ?', ['Ирвэс (гепард)', 'Морь', 'Буга'], 0], ['Зөгий юу үйлдвэрлэдэг вэ?', ['Сүү', 'Зөгийн бал', 'Ноос'], 1],
  ['Цагаан сарын гол хоол аль нь вэ?', ['Бууз', 'Пицца', 'Суши'], 0], ['Солонгос улсын нийслэл аль нь вэ?', ['Сөүл', 'Токио', 'Бээжин'], 0],
  ['Монгол гэрийн дээд талын дугуй хэсгийг юу гэдэг вэ?', ['Тооно', 'Хана', 'Унь'], 0], ['Дэлхий нарыг тойрох хугацаа хэд вэ?', ['1 сар', '1 жил', '1 өдөр'], 1],
  ['Шатрын хөлөг хэдэн нүдтэй вэ?', ['64', '100', '49'], 0], ['Айраг юунаас гаргадаг вэ?', ['Гүүний сүү', 'Үхрийн сүү', 'Ямааны сүү'], 0],
  ['Хамгийн жижиг гариг аль нь вэ?', ['Буд', 'Ангараг', 'Дэлхий'], 0], ['Хүн хэдэн мэдрэхүйтэй гэж ярьдаг вэ?', ['3', '5', '7'], 1]];
const mkLG = () => ({ luck: { ph: 'guess', end: now() + 5000, g: {}, res: null, face: 0, sc: {} }, quiz: { i: rnd(0, LQ.length - 1), end: now() + 8000, rv: false, p: {}, sc: {} } });
const lobbyG = { main: mkLG(), turbo: mkLG() };
setInterval(() => {
  const t = now();
  for (const mode of Object.keys(lobbyG)) {
    for (const id of queues[mode].slice()) { const qu = users.get(id); if (qu && !qu.bot && t - (qu.qAct || qu.qAt) > 135000) { act(qu, { t: 'unqueue' }); toastU(qu, 'Удаан хөдлөөгүй тул хүлээлгийн өрөөнөөс гарлаа'); } }
    const q = queues[mode]; if (!q.length) { lobbyG[mode] = mkLG(); continue; }
    const L = lobbyG[mode].luck, Q = lobbyG[mode].quiz; let ch = false;
    if (L.ph === 'guess' && t > L.end) { L.ph = 'roll'; L.end = t + 1300; ch = true; }
    else if (L.ph === 'roll' && t > L.end) { L.res = rnd(0, 3); for (const [id, k] of Object.entries(L.g)) if (k === L.res) L.sc[id] = (L.sc[id] || 0) + 1; L.ph = 'result'; L.end = t + 3000; ch = true; }
    else if (L.ph === 'result' && t > L.end) { L.ph = 'guess'; L.g = {}; L.res = null; L.end = t + 5000; ch = true; }
    if (!Q.rv && t > Q.end) { for (const [id, k] of Object.entries(Q.p)) if (k === LQ[Q.i][2]) Q.sc[id] = (Q.sc[id] || 0) + 1; Q.rv = true; Q.end = t + 3000; ch = true; }
    else if (Q.rv && t > Q.end) { Q.rv = false; Q.p = {}; Q.i = (Q.i + 1 + rnd(0, 3)) % LQ.length; Q.end = t + 8000; ch = true; }
    if (ch) touch(q);
  }
}, 250);
function lgView(mode, u) {
  const G0 = lobbyG[mode], L = G0.luck, Q = G0.quiz, q = queues[mode];
  const ppl = q.map(id => ({ uid: id, nm: nm(id), me: id === u.uid }));
  return { luck: { ph: L.ph, end: L.end, res: L.res, mine: L.g[u.uid] ?? null, players: ppl.map(p => ({ ...p, sc: L.sc[p.uid] || 0, g: L.g[p.uid] ?? null })) },
    quiz: { q: LQ[Q.i][0], a: LQ[Q.i][1], c: Q.rv ? LQ[Q.i][2] : null, rv: Q.rv, end: Q.end, mine: Q.p[u.uid] ?? null, answered: Object.keys(Q.p).length, players: ppl.map(p => ({ ...p, sc: Q.sc[p.uid] || 0 })) } };
}
// ---------- Хурдан танилц ----------
const speedQ = [], speeds = new Map(); let spN = 0;
const SPQ = ['Хамгийн сүүлд хаашаа аялсан бэ?', 'Дахин үзэх дуртай кино чинь?', 'Амралтын өдрөө хэрхэн өнгөрөөдөг вэ?', 'Хэзээ нэгэн цагт очих хүсэлтэй газар?', 'Хамгийн дуртай хоол чинь?', 'Хүүхэд байхдаа юу болохыг хүсдэг байсан бэ?'];
const SP_FREE = { m: 1, f: 5 };
function spDay(u) { const d = ubDay(); if (!u.sp || u.sp.day !== d) u.sp = { day: d, rides: 0, extra: 0, cur: null }; return u.sp; }
function spStartRide(u) { const sp = spDay(u); if (sp.rides >= SP_FREE[u.g] + sp.extra) return false; sp.rides++; sp.cur = { met: [], matches: [], likedBy: [], km: 0, n: 0 }; return true; }
function spSearch(u) { u.scene = 'speed'; u.spPh = 'search'; u.spAt = now(); u.spSid = null; if (!speedQ.includes(u.uid)) speedQ.push(u.uid); touch(u.uid); }
function spPair(a, b) {
  dayTick().speed++;
  const id = 'sp' + (++spN), t = now();
  const s = { id, a, b, ph: 'count', end: t + T(3000), chat: [], q: rnd(0, SPQ.length - 1), votes: {}, ext: null };
  speeds.set(id, s);
  for (const x of [a, b]) { const i = speedQ.indexOf(x); if (i >= 0) speedQ.splice(i, 1); const u = users.get(x); u.spSid = id; u.spPh = 'ride'; if (!u.bot) u.sp.cur.n++; }
  touch(a, b);
}
function spEnd(s, how) {
  speeds.delete(s.id);
  for (const x of [s.a, s.b]) { const u = users.get(x), o = users.get(x === s.a ? s.b : s.a); if (!u) continue;
    if (u.bot) { users.delete(x); continue; }
    const c = u.sp.cur; if (c && o) { c.met.push({ uid: o.uid, nm: o.nm, g: o.g }); c.km += 0.6 + Math.random() * .6; if (s.votes[o.uid] === 'like' || s.votes[o.uid] === 'super') c.likedBy.push({ uid: o.uid, nm: o.nm }); }
    u.spLast = { how, with: o ? o.nm : '—', withId: o ? o.uid : '', wg: o ? o.g : 'f', skipper: s.skipper === x, t: now(), match: how === 'match' };
    if (how === 'match' && c && o) c.matches.push({ uid: o.uid, nm: o.nm, g: o.g });
    u.spSid = null; u.spPh = how === 'match' ? 'match' : how === 'skip' ? 'left' : 'next'; u.spAt = now();
  }
  touch(s.a, s.b);
}
setInterval(() => {
  const t = now();
  // хос тааруулах
  for (const id of speedQ.slice()) { const u = users.get(id); if (!u || u.spPh !== 'search') continue; const seen = new Set((u.sp && u.sp.cur ? u.sp.cur.met : []).map(m => m.uid));
    const o = speedQ.map(x => users.get(x)).find(x => x && x.uid !== id && x.g !== u.g && x.spPh === 'search' && !seen.has(x.uid) && !isBlocked(u, x));
    if (o) { spPair(u.uid, o.uid); continue; }
    if (t - u.spAt > BOT_WAIT) { const bot = mkBot(u.g === 'm' ? 'f' : 'm', new Set(seen.size ? [...(u.sp.cur.met.map(m => m.nm))] : [])); bot.scene = 'speed'; bot.spPh = 'search'; bot.sp = { day: ubDay(), cur: { met: [], matches: [], likedBy: [], n: 0 } }; spPair(u.uid, bot.uid); } }
  for (const s of speeds.values()) {
    if (s.ph === 'count' && t > s.end) { s.ph = 'ride'; s.end = t + T(60000); touch(s.a, s.b); }
    else if (s.ph === 'ride' && t > s.end) { s.ph = 'vote'; s.end = t + T(15000); touch(s.a, s.b); }
    else if (s.ph === 'vote' && (t > s.end || (s.votes[s.a] && s.votes[s.b]))) { const ok = v => v === 'like' || v === 'super'; const m = ok(s.votes[s.a]) && ok(s.votes[s.b]); if (m) addFriend(s.a, s.b); spEnd(s, m ? 'match' : 'end'); continue; }
    if (s.ext && s.ext.ok === false && t - s.ext.t > 1500) { s.ext.ok = true; s.end += 30000; touch(s.a, s.b); }
    if (s.ext && s.ext.ok && t - s.ext.t > 4500) { s.ext = null; touch(s.a, s.b); }
    for (const x of [s.a, s.b]) { const b = users.get(x); if (b && b.bot) {
      if (s.ph === 'ride' && Math.random() < .015) { s.chat.push({ uid: x, m: BOT_LINES[rnd(0, BOT_LINES.length - 1)], t }); touch(s.a, s.b); }
      if (s.ph === 'vote' && !s.votes[x] && Math.random() < .1) { s.votes[x] = Math.random() < .6 ? 'like' : 'pass'; touch(s.a, s.b); } } }
  }
}, 250);
function spView(u) {
  const sp = spDay(u), s = u.spSid && speeds.get(u.spSid), c = sp.cur || { met: [], matches: [], likedBy: [], km: 0, n: 0 };
  const v = { ph: u.spPh, free: SP_FREE[u.g] + sp.extra - sp.rides, n: c.n, met: c.met, matches: c.matches, likedBy: c.likedBy.length, likedNames: c.likedBy.map(x => x.nm), km: Math.round(c.km * 10) / 10, last: u.spLast || null, waited: now() - (u.spAt || now()) };
  if (s) { const oid = s.a === u.uid ? s.b : s.a, o = users.get(oid);
    v.s = { ph: s.ph, end: s.end, with: o.nm, withId: oid, wg: o.g, bot: !!o.bot, p: o.profile, q: SPQ[s.q], chat: s.chat.slice(-12).map(m => ({ m: m.m, me: m.uid === u.uid, t: m.t })),
      myVote: s.votes[u.uid] || null, superFrom: s.votes[oid] === 'super', ext: s.ext ? { mine: s.ext.by === u.uid, ok: s.ext.ok } : null, common: common(u.uid, oid) }; }
  return v;
}
const EMOTE_COST = [0, 0, 0, 0, 0, 300, 300, 500];
// ---------- clock ----------
setInterval(() => {
  const t = now();
  for (const r of rooms.values()) {
    if (r.away) for (const [id, at] of Object.entries(r.away)) if (t - at > 30000) { delete r.away[id]; r.live.delete(id); r.scores[id] = 0; r.goneAt = r.goneAt || {}; r.goneAt[id] = t; const gu = users.get(id); if (gu) { gu.room = null; gu.scene = 'home'; } touch(r.players); }
    if (!humans(r).length) { closeRoom(r); continue; }
    if (r.phase === 'start' && t > r.end) beginRound(r);
    else if (r.phase === 'pick') pickTick(r, t);
    else if (r.phase === 'intro' && t > r.end) startPlay(r);
    else if (r.phase === 'play') {
      let ch = false;
      for (const p of r.pairs) if (p.human && !p.fin) { if (G[r.game].tick && G[r.game].tick(p.s, t)) ch = true; p.left = Math.max(0, p.end - t); if (G[r.game].done(p.s) || t > p.end) { finishPair(r, p); ch = true; } else if (Math.floor(p.left / 1000) !== p.ls) { p.ls = Math.floor(p.left / 1000); ch = true; } }
      if (r.pairs.every(p => p.fin)) endRound(r); else if (ch) touch(r.players);
    }
    else if (r.phase === 'result' && t > r.end) afterResult(r);
    else if (r.phase === 'secret' && (t > r.end || humans(r).every(id => r.mid[id] !== undefined))) {
      for (const id of r.players) if (isBot(id) && r.mid[id] === undefined) { const o = r.players.filter(x => users.get(x).g !== users.get(id).g); r.mid[id] = o[rnd(0, o.length - 1)]; }
      beginRound(r);
    }
    else if (r.phase === 'final' && t > r.end && MODES[r.mode].party) { r.matches = []; closeRoom(r); }
    else if (r.phase === 'final' && t > r.end) { r.phase = 'pickfinal'; r.end = t + T(30000); touch(r.players); }
    else if (r.phase === 'pickfinal' && (t > r.end || humans(r).every(id => r.picks[id] !== undefined))) reveal(r);
    else if (r.phase === 'reveal' && t > r.end) closeRoom(r);
  }
  for (const d of dates.values()) { if (d.away) for (const [id, at] of Object.entries(d.away)) if (t - at > 60000) { delete d.away[id]; d.gone = true; d.chat.push({ uid: '', nm: 'Гэр', m: nm(id) + ' буцаж ирсэнгүй.', t }); endDate(d); } if (dates.has(d.id) && !(d.away && Object.keys(d.away).length) && t > d.end) endDate(d); }
}, 100);
setInterval(() => { if (maint && maint.until <= now()) adminAct({}, { op: 'maint', amt: 0 }); }, 5000);
setInterval(() => { const t = now(); for (const [k, th] of dms) { while (th.length && t - th[0].t > 5 * DAY) th.shift(); if (!th.length) dms.delete(k); } for (const i of invites) if (i.st === 'wait' && t - i.at > DAY) i.st = 'exp'; }, 60000);
// invite popups expire after 30 s: refresh views
setInterval(() => { const t = now(); for (const i of invites) if (i.st === 'wait' && t - i.at > 30000 && t - i.at < 32000) touch(i.from, i.to); }, 1000);
// bots chat a little in the waiting park
setInterval(() => { for (const mode of Object.keys(queues)) { if (queues[mode].length && Math.random() < .08) { /* only humans are in queues; keep quiet */ } } }, 5000);

// ---------- actions ----------
function act(u, x) {
  const r = u.room && rooms.get(u.room);
  switch (x.t) {
    case 'hello':
      if (!u.loaded && x.save && typeof x.save === 'object') {
        const sv = x.save; if (Number.isFinite(sv.hearts)) u.hearts = Math.max(0, Math.min(1e7, sv.hearts | 0)); if (Number.isFinite(sv.keys)) u.keys = Math.min(1, sv.keys | 0);
        if (Number.isFinite(sv.freeDates)) u.freeDates = Math.max(0, Math.min(3, sv.freeDates | 0));
        if (sv.stats && typeof sv.stats === 'object') for (const k of Object.keys(u.stats)) if (Number.isFinite(sv.stats[k])) u.stats[k] = sv.stats[k] | 0;
        if (typeof sv.lastDaily === 'string') u.lastDaily = sv.lastDaily.slice(0, 10);
        if (sv.profile && typeof sv.profile === 'object') setProfile(u, sv.profile);
        if (typeof sv.phone === 'string' && /^\d{8}$/.test(sv.phone) && typeof sv.pin === 'string') { u.phone = sv.phone; if (!phones.has(sv.phone)) phones.set(sv.phone, { uid: u.uid, pin: sv.pin }); }
        if (typeof sv.nm === 'string') u.nm = clean(sv.nm, 20); if (sv.g === 'm' || sv.g === 'f') u.g = sv.g;
        restoreKeep(u, sv.keep);
      }
      if (x.ref && !u.refBy && !u.stats.games) { const ref = bySid(x.ref); if (ref && ref.uid !== u.uid && !ref.refs.some(r => r.uid === u.uid) && ref.refs.length < 30) { u.refBy = ref.uid; ref.refs.unshift({ uid: u.uid, nm: u.nm || 'Шинэ хүн', st: 'reg', t: now() }); touch(ref.uid); } }
      if (typeof x.dev === 'string') u.dev = clean(x.dev, 40);
      u.loaded = true; if (x.key && ADMIN_KEY && x.key === ADMIN_KEY) u.admin = true; break;
    case 'register': { const fresh = !u.nm, wn = clean(x.nm, 20); if (wn && nkey(wn) !== nkey(u.nm) && nameTaken(wn, u)) { u.nameErr = now(); toastU(u, `«${wn}» нэр аль хэдийн бүртгэлтэй байна. Өөр нэр сонгоно уу`); touch(u.uid); return; } u.nm = wn || u.nm; if (x.g === 'm' || x.g === 'f') u.g = x.g; setProfile(u, x); if (fresh && !u.tx.length) tx(u, START_HEARTS, 'Бүртгэлийн бэлэг');
      if (u.refBy) { const ref = users.get(u.refBy), e = ref && ref.refs.find(r => r.uid === u.uid); if (e) { e.nm = u.nm; touch(ref.uid); } } break; }
    case 'profile': setProfile(u, x); break;
    case 'daily': if (u.lastDaily !== ubDay()) {
      const y = new Date(now() + 8 * 3600000 - DAY).toISOString().slice(0, 10);
      u.streak = u.lastDaily === y ? u.streak + 1 : 1; u.lastDaily = ubDay(); const day = ((u.streak - 1) % 7) + 1;
      gain(u, day === 7 ? 500 : PRICE.daily, `Өдрийн бэлэг · ${day}-р өдөр`); checkAch(u); } break;
    case 'freq': friendReq(u, x.to ? users.get(String(x.to)) : bySid(x.sid), clean(x.src, 40)); return;
    case 'facc': { const o = users.get(String(x.uid)); if (!o || !u.reqIn.some(r => r.uid === o.uid)) return; dropReq(u, o); addFriend(u.uid, o.uid); toastU(o, u.nm + ' найзын хүсэлтийг зөвшөөрлөө'); touch(u.uid, o.uid); return; }
    case 'fdec': { const o = users.get(String(x.uid)); if (o) { dropReq(u, o); touch(u.uid, o.uid); } return; }
    case 'unfriend': { const o = users.get(String(x.uid)); if (o) { removeFriend(u, o); touch(u.uid, o.uid); } return; }
    case 'open': u.openChat = x.with && u.friends.includes(String(x.with)) ? String(x.with) : null; if (u.openChat) u.unread[u.openChat] = 0; break;
    case 'dm': {
      const o = users.get(String(x.to)), m = clean(x.m, 300); if (!o || !m || !u.friends.includes(o.uid) || isBlocked(u, o)) return;
      const k = pairKey(u.uid, o.uid), th = dms.get(k) || []; th.push({ f: u.uid, m, t: now() }); while (th.length > 200) th.shift(); dms.set(k, th);
      if (o.openChat !== u.uid) o.unread[u.uid] = (o.unread[u.uid] || 0) + 1; touch(u.uid, o.uid); return;
    }
    case 'dinv': {
      const o = users.get(String(x.to)); if (!o || !u.friends.includes(o.uid) || isBlocked(u, o)) return toastU(u, 'Урих боломжгүй');
      if (!o.set.inv) return toastU(u, o.nm + ' одоо урилга хүлээж авахгүй байна');
      if ((o.noInv[u.uid] || 0) > now()) return toastU(u, 'Одоогоор урих боломжгүй байна');
      if (invites.some(i => i.from === u.uid && i.to === o.uid && i.st === 'wait' && now() - i.at < DAY)) return toastU(u, 'Урилга хариу хүлээж байна');
      if (!(u.keys > 0 || u.freeDates > 0 || u.hearts >= PRICE.date)) return toastU(u, 'Зүрх хүрэлцэхгүй');
      invites.push({ id: 'i' + (++invN), from: u.uid, to: o.uid, at: now(), st: 'wait' }); if (invites.length > 500) invites.shift();
      touch(u.uid, o.uid); return;
    }
    case 'dcancel': { const i = invites.find(i => i.id === x.id && i.from === u.uid && i.st === 'wait'); if (i) { i.st = 'cancel'; touch(u.uid, i.to); } return; }
    case 'dbusy': { const i = invites.find(i => i.id === x.id && i.to === u.uid); if (i) { u.dismiss[i.id] = true; touch(u.uid); } return; }
    case 'ddec': { const i = invites.find(i => i.id === x.id && i.to === u.uid && i.st === 'wait'); if (i) { i.st = 'dec'; u.noInv[i.from] = now() + DAY; touch(u.uid, i.from); } return; }
    case 'dacc': {
      const i = invites.find(i => i.id === x.id && i.to === u.uid && i.st === 'wait' && now() - i.at < DAY); if (!i) return toastU(u, 'Урилгын хугацаа дууссан');
      const o = users.get(i.from); if (!o || !o.online) return toastU(u, nm(i.from) + ' одоо онлайн биш байна. Дараа нь дахин оролдоорой');
      if (o.scene !== 'home' || u.scene !== 'home') return toastU(u, o.scene !== 'home' ? nm(i.from) + ' одоо тоглож байна. Түр хүлээгээрэй' : 'Эхлээд тоглолтоо дуусгана уу');
      if (o.keys > 0) o.keys--; else if (o.freeDates > 0) o.freeDates--; else if (!spend(o, PRICE.date, 'Болзоо · ' + u.nm)) return toastU(u, 'Урьсан хүний зүрх хүрэлцэхгүй байна');
      i.st = 'acc'; startDate(o.uid, u.uid, 'invite'); return;
    }
    case 'block': { const o = users.get(String(x.uid)); if (!o || o.uid === u.uid) return; if (!u.blocked.includes(o.uid)) u.blocked.push(o.uid); removeFriend(u, o); dropReq(u, o); for (const i of invites) if (i.st === 'wait' && ((i.from === u.uid && i.to === o.uid) || (i.to === u.uid && i.from === o.uid))) i.st = 'cancel'; toastU(u, o.nm + ' блоклогдлоо'); touch(o.uid); return; }
    case 'unblock': u.blocked = u.blocked.filter(b => b !== String(x.uid)); break;
    case 'report': { const o = users.get(String(x.uid)); if (!o) return; const th = (dms.get(pairKey(u.uid, o.uid)) || []).slice(-6).map(m => [m.f === o.uid ? o.nm : u.nm, m.m]); reports.unshift({ from: u.nm, fromId: u.uid, who: o.nm, whoId: o.uid, why: clean(x.why, 60), note: clean(x.note, 300), where: clean(x.where, 30) || (u.scene === 'date' ? 'Болзооны гэр' : th.length ? 'Чат' : 'Профайл'), chat: th, t: now() }); if (reports.length > 100) reports.length = 100; toastU(u, 'Гомдол хүлээж авлаа. Баярлалаа'); return; }
    case 'deleteMe': {
      for (const id of u.friends.slice()) { const o = users.get(id); if (o) removeFriend(u, o); }
      if (u.phone) phones.delete(u.phone); u.phone = ''; u.nm = ''; u.g = ''; u.hearts = 0; u.tx = []; u.reqIn = []; u.reqOut = []; touch(u.uid); return;
    }
    case 'set': if (Object.prototype.hasOwnProperty.call(u.set, x.k) && typeof x.v === 'boolean') { u.set[x.k] = x.v; touch(u.friends); } break;
    case 'queue': if (!u.nm || !u.g || u.scene !== 'home' || !MODES[x.mode]) return; if (u.banUntil > now()) return toastU(u, 'Та хориглогдсон байна'); if (u.ageCheck) return; u.scene = 'queue'; u.mode = x.mode; u.qAt = now(); u.qAct = now(); u.x = rnd(60, 330); u.y = rnd(380, 580); queues[x.mode].push(u.uid); touch(queues[x.mode]); break;
    case 'unqueue': if (u.scene === 'queue') { const q = queues[u.mode]; const i = q.indexOf(u.uid); if (i >= 0) q.splice(i, 1); u.scene = 'home'; touch(q); } break;
    case 'here': u.qAct = now(); touch(u.uid); return;
    case 'move': if (u.scene === 'queue') u.qAct = now(); if (u.scene === 'queue' && Number.isFinite(x.x) && Number.isFinite(x.y)) { u.x = Math.max(20, Math.min(370, x.x)); u.y = Math.max(345, Math.min(600, x.y)); touch(queues[u.mode]); } return;
    case 'chat': {
      const m = clean(x.m, 140); if (!m) return;
      if (u.scene === 'date') { const d = dates.get(u.date); if (d) { d.chat.push({ uid: u.uid, nm: u.nm, m, t: now() }); touch(d.a, d.b); } }
      else if (u.scene === 'queue') { u.qAct = now(); qSay(u.mode, u.uid, m); }
      else if (r) say(r, u.uid, m);
      return;
    }
    case 'choose': if (r && r.phase === 'pick' && choose(r, u.uid, x.who)) touch(r.players); return;
    case 'mid': if (r && r.phase === 'secret') { const ok = x.who === null || (r.players.includes(x.who) && users.get(x.who).g !== u.g); if (ok) { r.mid[u.uid] = x.who; touch(u.uid); } } return;
    case 'pick': if (r && r.phase === 'pickfinal') { const ok = x.who === null || (r.players.includes(x.who) && users.get(x.who).g !== u.g); if (ok) { r.picks[u.uid] = x.who; touch(u.uid); } } return;
    case 'act': {
      if (!r || r.phase !== 'play') return; const p = r.pairs.find(p => (p.m === u.uid || p.f === u.uid) && !p.fin); if (!p) return;
      const role = p.solo ? (x.r === 's' ? 's' : 'd') : (p.see === u.uid ? 's' : 'd');
      G[r.game].act(p.s, String(x.a).slice(0, 8), x.v === undefined || x.v === null ? undefined : Number(x.v), now(), role);
      if (G[r.game].done(p.s)) finishPair(r, p);
      touch(r.players); return;
    }
    case 'gift': {
      const amt = [100, 1000, 5000].includes(x.amt) ? x.amt : 0; const to = users.get(x.to); if (!amt || !to || to === u) return;
      const d = u.scene === 'date' && dates.get(u.date);
      const here = (r && r.players.includes(to.uid)) || (d && [d.a, d.b].includes(to.uid)) || (u.scene === 'queue' && queues[u.mode].includes(to.uid));
      const kind = amt === 100 ? 'Цэцэг' : amt === 1000 ? 'Хадаг' : 'Алмаз';
      if (!here || !spend(u, amt, `Бэлэг · ${kind} → ${to.nm}`)) { touch(u.uid); return; }
      gain(to, amt, `Бэлэг авсан · ${kind} ← ${u.nm}`); to.stats.gifts++; to.giftIn = { from: u.nm, n: amt, kind, t: now(), id: now() + '' + Math.random() };
      const line = `${u.nm} → ${to.nm}: ${kind} бэлэглэлээ`;
      if (d) { d.given = d.given || {}; d.given[to.uid] = d.given[to.uid] || { r: 0, d: 0 }; d.given[to.uid][amt >= 5000 ? 'd' : 'r']++; d.gifts[to.uid][amt >= 5000 ? 'diamonds' : 'roses']++; d.chat.push({ uid: '', nm: 'Гэр', m: line, t: now() }); touch(d.a, d.b); }
      else if (r) { r.chat.push({ uid: '', nm: '', m: line, t: now() }); touch(r.players); }
      else { qchat[u.mode].push({ uid: '', nm: '', m: line, t: now() }); touch(queues[u.mode]); }
      break;
    }
    case 'dgame': { const d = u.scene === 'date' && dates.get(u.date); if (!d) return; const o = d.a === u.uid ? d.b : d.a;
      if (x.g === 'truth') { d.game = 'truth'; d.truth = { from: u.uid, ph: 'write', s: [], lie: -1, guess: -1 }; }
      else if (x.g === 'who') { d.game = 'who'; d.who = { i: 0, q: shuffle([...WHOQ.keys()]).slice(0, 5), ans: {}, why: {}, score: 0 }; }
      else if (x.g === 'close') d.game = null;
      if (x.g !== 'close') d.chat.push({ uid: '', nm: 'Гэр', m: `${u.nm}: «${x.g === 'truth' ? '2 үнэн, 1 худал' : 'Хэн нь илүү…?'}» тоглоё!`, t: now() }); touch(d.a, d.b); return; }
    case 'truth': { const d = u.scene === 'date' && dates.get(u.date), T = d && d.truth; if (!T) return;
      if (x.op === 'send' && T.from === u.uid && T.ph === 'write' && Array.isArray(x.s) && x.s.length === 3 && x.lie >= 0 && x.lie < 3) { T.s = x.s.map(v => clean(v, 80)); T.lie = x.lie | 0; T.ph = 'guess'; }
      else if (x.op === 'guess' && T.from !== u.uid && T.ph === 'guess' && x.v >= 0 && x.v < 3) { T.guess = x.v | 0; T.ph = 'done'; }
      else if (x.op === 'swap' && T.ph === 'done') { d.truth = { from: u.uid, ph: 'write', s: [], lie: -1, guess: -1 }; }
      touch(d.a, d.b); return; }
    case 'who': { const d = u.scene === 'date' && dates.get(u.date), W = d && d.who; if (!W) return; const o = d.a === u.uid ? d.b : d.a;
      if (x.op === 'ans' && W.ans[u.uid] === undefined && (x.v === 0 || x.v === 1)) { W.ans[u.uid] = x.v; if (W.ans[o] !== undefined) { const pa = W.ans[u.uid] === 0 ? u.uid : o, pb = W.ans[o] === 0 ? o : u.uid; if (pa === pb) W.score++; } }
      else if (x.op === 'why') W.why[u.uid] = clean(x.m, 80);
      else if (x.op === 'next' && Object.keys(W.ans).length === 2) { W.i++; W.ans = {}; W.why = {}; }
      else if (x.op === 'again') d.who = { i: 0, q: shuffle([...WHOQ.keys()]).slice(0, 5), ans: {}, why: {}, score: 0 };
      touch(d.a, d.b); return; }
    case 'demote': { const d = u.scene === 'date' && dates.get(u.date); const i = x.v | 0; if (!d || i < 0 || i > 7) return; u.demOwned = u.demOwned || [];
      if (DEMOC[i] && !u.demOwned.includes(i)) { if (!spend(u, DEMOC[i], 'Хөдөлгөөн · ' + DEMO[i])) return toastU(u, 'Зүрх хүрэлцэхгүй'); u.demOwned.push(i); }
      d.emote = { uid: u.uid, i, t: now() }; d.chat.push({ uid: '', nm: 'Гэр', m: `${u.nm}: ${DEMO[i].toLowerCase()} ✨`, t: now() }); touch(d.a, d.b); return; }
    case 'extend': { const d = u.scene === 'date' && dates.get(u.date); if (!d || !spend(u, PRICE.extend, 'Сунгалт +5 мин')) { touch(u.uid); return; } d.end += 5 * 60000; d.chat.push({ uid: '', nm: 'Гэр', m: `${u.nm} болзоог 5 минутаар сунгалаа`, t: now() }); touch(d.a, d.b); break; }
    case 'topic': { const d = u.scene === 'date' && dates.get(u.date); if (d) { d.topic = TOPICS[(TOPICS.indexOf(d.topic) + 1) % TOPICS.length]; touch(d.a, d.b); } return; }
    case 'clearLast': u.lastDate = null; break;
    case 'revealWho': {
      if (!r || r.phase !== 'reveal') return; r.seen = r.seen || {}; if (r.seen[u.uid]) return;
      if (u.hearts < PRICE.reveal) return toastU(u, 'Зүрх хүрэлцэхгүй');
      spend(u, PRICE.reveal, 'Хэн сонгосныг харсан'); r.seen[u.uid] = true; touch(u.uid); return;
    }
    case 'friend': {
      const o = users.get(x.to); if (!o || o.bot || o.uid === u.uid) return;
      const shared = (r && r.players.includes(o.uid)) || (u.lastDate && u.lastDate.withId === o.uid);
      if (!shared) return; friendReq(u, o, r ? (r.mode === 'turbo' ? 'Турбо тоглолтоос' : 'Өнөөдрийн тоглолтоос') : 'Болзооны гэрээс'); touch(u.uid); return;
    }
    case 'leave':
      if (r && r.live.has(u.uid) && !['reveal'].includes(r.phase) && x.force && !(MODES[r.mode] && MODES[r.mode].party)) {
        u.leaves = (u.leaves || 0) + 1; const h = [24, 48, 72][Math.min(2, u.leaves - 1)];
        u.banUntil = now() + h * 3600000; u.banWhy = ""; const fine = Math.min(500, u.hearts); u.hearts -= fine; if (fine) tx(u, -fine, 'Тоглолтоос гарсан'); r.scores[u.uid] = 0;
        r.goneAt = r.goneAt || {}; r.goneAt[u.uid] = now();
      }
      if (r) { r.live.delete(u.uid); u.room = null; touch(r.players); }
      if (u.scene === 'date') { const d = dates.get(u.date); if (d) { d.gone = true; d.chat.push({ uid: '', nm: 'Гэр', m: u.nm + ' гарлаа.', t: now() }); endDate(d); } }
      if (u.scene === 'queue') return act(u, { t: 'unqueue' });
      if (u.scene === 'speed') return act(u, { t: 'spLeave' });
      u.scene = 'home'; break;
    case 'luck': { if (u.scene === 'queue') u.qAct = now(); const L = u.scene === 'queue' && lobbyG[u.mode].luck; if (L && L.ph === 'guess' && x.v >= 0 && x.v < 4) { L.g[u.uid] = x.v | 0; touch(queues[u.mode]); } return; }
    case 'quiz': { if (u.scene === 'queue') u.qAct = now(); const Q = u.scene === 'queue' && lobbyG[u.mode].quiz; if (Q && !Q.rv && Q.p[u.uid] === undefined && x.v >= 0 && x.v < 3) { Q.p[u.uid] = x.v | 0; touch(queues[u.mode]); } return; }
    case 'emote': { const i = x.v | 0; if (i < 0 || i > 7) return; u.emotesOwned = u.emotesOwned || [];
      if (EMOTE_COST[i] && !u.emotesOwned.includes(i)) { if (!spend(u, EMOTE_COST[i], 'Хөдөлгөөн худалдаж авсан')) return toastU(u, 'Зүрх хүрэлцэхгүй'); u.emotesOwned.push(i); }
      u.emote = { i, t: now() }; if (u.scene === 'queue') touch(queues[u.mode]); else touch(u.uid); return; }
    case 'cgift': { const amt = [100, 500, 1000].includes(x.amt) ? x.amt : 0, to = users.get(String(x.to)); if (!amt || !to || to === u || !u.friends.includes(to.uid) || isBlocked(u, to)) return;
      if (!spend(u, amt, `Чатаар зүрх бэлэглэсэн → ${to.nm}`)) return toastU(u, 'Зүрх хүрэлцэхгүй'); const got = Math.round(amt * .8); gain(to, got, `Зүрх бэлэг ← ${u.nm}`); to.stats.gifts++;
      act(u, { t: 'dm', to: to.uid, m: `🎁 ${got} зүрх бэлэглэлээ` }); to.giftIn = { from: u.nm, n: got, t: now(), id: now() + '' + Math.random() }; toastU(u, `${to.nm}-д ${got} зүрх очлоо`); touch(u.uid, to.uid); return; }
    case 'hgift': { const amt = [100, 500, 1000, 5000].includes(x.amt) ? x.amt : 0, to = users.get(String(x.to)); if (!amt || !to || to === u || to.bot) return;
      const here = (u.scene === 'queue' && queues[u.mode].includes(to.uid)) || (u.scene === 'date' && dates.get(u.date) && [dates.get(u.date).a, dates.get(u.date).b].includes(to.uid));
      if (!here) return; if (!spend(u, amt, `Зүрх бэлэглэсэн → ${to.nm}`)) return toastU(u, 'Зүрх хүрэлцэхгүй'); gain(to, Math.round(amt * .8), `Зүрх бэлэг ← ${u.nm}`); to.stats.gifts++;
      to.giftIn = { from: u.nm, n: Math.round(amt * .8), t: now(), id: now() + '' + Math.random() }; touch(u.uid, to.uid); return; }
    case 'spGo': { if (u.scene !== 'home' && u.scene !== 'speed') return; if (u.ageCheck) return; if (u.banUntil > now()) return toastU(u, 'Та хориглогдсон байна'); const sp = spDay(u);
      if (x.buy) { if (!spend(u, 500, 'Хурдан танилц · нэмэлт давхилт')) return toastU(u, 'Зүрх хүрэлцэхгүй'); sp.extra++; }
      if (!sp.cur || sp.cur.n >= 3 || x.fresh) { if (!spStartRide(u)) { u.scene = 'speed'; u.spPh = 'limit'; touch(u.uid); return; } }
      spSearch(u); return; }
    case 'spNext': { if (u.scene !== 'speed') return; const sp = spDay(u); if (sp.cur && sp.cur.n >= 3) { u.spPh = 'result'; touch(u.uid); return; } spSearch(u); return; }
    case 'spSay': { const s = speeds.get(u.spSid); const m = clean(x.m, 60); if (!s || !m || s.ph === 'count') return; s.chat.push({ uid: u.uid, m, t: now() }); if (s.chat.length > 40) s.chat.shift(); touch(s.a, s.b); return; }
    case 'spQ': { const s = speeds.get(u.spSid); if (s) { s.q = (s.q + 1) % SPQ.length; touch(s.a, s.b); } return; }
    case 'spExt': { const s = speeds.get(u.spSid); if (!s || s.ph !== 'ride' || s.ext) return; if (!spend(u, 100, 'Хурдан танилц · +30 сек')) return toastU(u, 'Зүрх хүрэлцэхгүй'); s.ext = { by: u.uid, ok: false, t: now() }; touch(s.a, s.b); return; }
    case 'spSkip': { const s = speeds.get(u.spSid); if (!s) return; s.skipper = u.uid; spEnd(s, 'skip'); return; }
    case 'spVote': { const s = speeds.get(u.spSid); if (!s || s.ph === 'count' || s.votes[u.uid] || !['like', 'pass', 'super'].includes(x.v)) return; const o = users.get(s.a === u.uid ? s.b : s.a);
      if (x.v === 'super') { if (!spend(u, 300, 'Супер зүрх → ' + o.nm)) return toastU(u, 'Зүрх хүрэлцэхгүй'); gain(o, 240, 'Супер зүрх ← ' + u.nm); }
      s.votes[u.uid] = x.v; if (s.ph === 'ride') { s.ph = 'vote'; s.end = Math.min(s.end, now() + 15000); } touch(s.a, s.b); return; }
    case 'spDate': { const l = u.spLast; const o = l && users.get(l.withId); if (!o || !l.match || o.bot) return toastU(u, o && o.bot ? 'Бот тул болзоо нээгдэхгүй (тест)' : 'Боломжгүй');
      if (o.scene !== 'speed' && o.scene !== 'home') return toastU(u, o.nm + ' завгүй байна'); if (!(u.keys > 0 || u.freeDates > 0 || u.hearts >= PRICE.date)) return toastU(u, 'Зүрх хүрэлцэхгүй');
      invites.push({ id: 'i' + (++invN), from: u.uid, to: o.uid, at: now(), st: 'wait' }); u.scene = 'home'; touch(u.uid, o.uid); toastU(u, o.nm + '-д болзооны урилга илгээлээ'); return; }
    case 'spLeave': { const s = speeds.get(u.spSid); if (s) { s.skipper = u.uid; spEnd(s, 'skip'); } const i = speedQ.indexOf(u.uid); if (i >= 0) speedQ.splice(i, 1); u.scene = 'home'; u.spPh = null; touch(u.uid); return; }
    case 'pcreate': { if (u.scene !== 'home') return; let code; do { code = String(rnd(100000, 999999)); } while (MODES['p' + code]);
      const mode = 'p' + code; MODES[mode] = { name: clean(x.name, 24) || 'Хаалттай өрөө', per: 10, min: 4, rounds: 3, pool: 'MAIN', party: true, host: u.uid, code, at: now() };
      queues[mode] = []; qchat[mode] = []; lobbyG[mode] = mkLG(); return act(u, { t: 'queue', mode }); }
    case 'pjoin': { const mode = 'p' + String(x.code || '').replace(/\D/g, '').slice(0, 6); if (!MODES[mode] || !MODES[mode].party) return toastU(u, 'Ийм кодтой өрөө алга');
      if (queues[mode].length >= 10) return toastU(u, 'Өрөө дүүрсэн байна'); return act(u, { t: 'queue', mode }); }
    case 'pstart': { const M = MODES[u.mode]; if (!M || !M.party || M.host !== u.uid) return; const q = queues[u.mode]; if (q.length < 2) return toastU(u, 'Дор хаяж 2 хүн хэрэгтэй');
      const pl = q.slice(); q.length = 0; if (pl.length % 2) pl.push(mkBot(rnd(0, 1) ? 'm' : 'f', namesOf(pl)).uid); startRoom(u.mode, pl); return; }
    case 'skinBuy': { const it = SKINS[x.id], sk = skinOf(u); if (!it || sk.owned[x.id] || !['buy', 'season'].includes(it.type) || !it.price) return; if (!spend(u, it.price, 'Хувцас · ' + it.n)) return toastU(u, 'Зүрх хүрэлцэхгүй'); sk.owned[x.id] = 1; sk.eq[it.cat] = x.id; sk.set = 1; touch(u.uid); return; }
    case 'skinWear': { const it = SKINS[x.id], sk = skinOf(u); if (!it || !(it.type === 'basic' || sk.owned[x.id])) return; sk.eq[it.cat] = x.id; sk.set = 1; touch(u.uid); if (u.scene === 'queue') touch(queues[u.mode]); return; }
    case 'adDone': { const d = ubDay(); if (!u.adDay || u.adDay.d !== d) u.adDay = { d, n: 0 }; if (u.adDay.n >= 5) return toastU(u, 'Өнөөдрийн 5 зар дууссан'); if (now() - (u.adAt || 0) < 14000) return; u.adDay.n++; gain(u, 20, 'Зар үзсэн'); touch(u.uid); return; }
    case 'adStart': u.adAt = now(); return;
    case 'under18': { u.ageCheck = 0; u.under18 = 1; if (u.phone) phones.delete(u.phone); u.phone = ''; u.nm = ''; u.g = ''; u.hearts = 0; touch(u.uid); return; }
    case 'verifySendOld': { if (u.verified) return; u.verified = 1; u.verifyAt = now(); verifyQ.push({ uid: u.uid, nm: u.nm, t: now() }); touch(u.uid); return; }
    case 'unban': { if (!(u.banUntil > now())) return; const cost = [5000, 10000, 20000][Math.min(2, (u.leaves || 1) - 1)]; if (!spend(u, cost, 'Хориг гаргасан')) return toastU(u, 'Зүрх хүрэлцэхгүй'); u.banUntil = 0; break; }
    case 'admin': if (u.admin) adminAct(u, x); return;
  }
  touch(u.uid);
}
const nkey = n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
function nameTaken(n, self) { const k = nkey(n); if (!k) return false; for (const o of users.values()) if (o !== self && !o.bot && o.nm && nkey(o.nm) === k && (o.phone || o.online)) return true; return false; }
function setProfile(u, x) {
  const p = u.profile;
  if (typeof x.birth === 'string') p.birth = x.birth.slice(0, 10);
  if (Array.isArray(x.interests)) p.interests = x.interests.filter(i => INTERESTS.includes(i)).slice(0, 5);
  if (typeof x.mbti === 'string') p.mbti = clean(x.mbti, 8);
  if (typeof x.job === 'string') p.job = clean(x.job, 40);
  if (typeof x.bio === 'string') p.bio = clean(x.bio, 120);
}

// ---------- admin ----------
function adminView(x) {
  return {
    users: [...users.values()].filter(x => !x.bot && x.nm).map(x => ({ uid: x.uid, nm: x.nm, g: x.g, on: x.online, scene: x.scene, hearts: x.hearts, keys: x.keys, games: x.stats.games, admin: !!x.admin, phone: !!x.phone, banned: x.banUntil > now() ? x.banUntil : 0, verified: x.verified || 0, sid: sid(x.uid), hearts2: x.hearts, dates: x.stats.dates, matches: x.stats.matches, wins: x.stats.wins, reports: reports.filter(r => r.whoId === x.uid).length })).sort((a, b) => (b.on - a.on) || a.nm.localeCompare(b.nm)),
    rooms: [...rooms.values()].map(r => ({ id: r.id, mode: r.mode, phase: r.phase, round: r.round, rounds: r.rounds, game: r.game ? G[r.game].name : '', players: r.players.map(id => nm(id) + (isBot(id) ? '*' : '')).join(', ') })),
    dates: dates.size, queues: { main: queues.main.length, turbo: queues.turbo.length }, botWait: BOT_WAIT, maint: maint ? maint.until : 0, verifyQ, day: dayTick(), hours: hours.h, speeds: speeds.size, txOf: x.adminTx ? (users.get(x.adminTx) || { tx: [] }).tx.slice(0, 12) : [], actsOf: x.adminTx ? ((users.get(x.adminTx) || {}).acts || []) : [], selfieOf: x.adminTx ? ((users.get(x.adminTx) || {}).selfie || '') : '', reports: reports.slice(0, 50)
  };
}
function adminAct(a, x) {
  const t = users.get(x.uid);
  if (x.op === 'look') { a.adminTx = t ? t.uid : null; touch(a.uid); return; }
  const LBL = { give: () => (x.amt > 0 ? '+' : '') + (x.amt | 0) + ' зүрх' + (x.why ? ' · ' + clean(x.why, 60) : ''), key: () => 'Түлхүүр өгсөн', age: () => 'Нас шалгуулах', verify: () => 'Баталгаажуулсан', unverify: () => 'Баталгаажуулалт татгалзсан', ban: () => (x.amt || 24) + ' цаг хориг' + (x.why ? ' · ' + clean(x.why, 60) : ''), unban: () => 'Хориг цуцалсан', kick: () => 'Гаргасан', warn: () => 'Анхааруулга' + (x.why ? ' · ' + clean(x.why, 60) : '') };
  if (t && LBL[x.op]) { t.acts = t.acts || []; t.acts.unshift({ t: now(), m: LBL[x.op]() }); t.acts.length = Math.min(t.acts.length, 20); }
  if (x.op === 'warn' && t) toastU(t, 'Анхааруулга: дүрмээ баримтална уу');
  if (x.op === 'repDone' && Number.isFinite(x.i) && reports[x.i]) reports[x.i].done = clean(x.res, 40);
  if (x.op === 'give' && t && Number.isFinite(x.amt)) { x.amt = x.amt | 0;  const a = Math.max(-1e6, Math.min(1e6, x.amt | 0)); t.hearts = Math.max(0, t.hearts + a); tx(t, a, 'Админ' + (x.why ? ' · ' + clean(x.why, 40) : '')); }
  if (x.op === 'key' && t) t.keys = 1;
  if (x.op === 'age' && t) { t.ageCheck = 1; if (t.verified === 2) t.verified = 0; if (t.scene === 'queue') act(t, { t: 'leave' }); touch(t.uid); }
  if (x.op === 'verify' && t) { t.ageCheck = 0; t.verified = 2; t.selfie = ''; if (!t.vRew) { t.vRew = 1; gain(t, 500, 'Баталгаажуулалт'); } toastU(t, 'Баталгаажлаа!'); const i = verifyQ.findIndex(v => v.uid === t.uid); if (i >= 0) verifyQ.splice(i, 1); }
  if (x.op === 'unverify' && t) { t.verified = 0; t.selfie = ''; const i = verifyQ.findIndex(v => v.uid === t.uid); if (i >= 0) verifyQ.splice(i, 1); toastU(t, 'Баталгаажуулалт амжилтгүй. Дахин оролдоно уу'); }
  if (x.op === 'ban' && t) { t.banWhy = 'Админы шийдвэр' + (x.why ? ': ' + clean(x.why, 60) : ''); t.banUntil = now() + (x.amt | 0 || 24) * 3600000; t.leaves = Math.max(1, t.leaves || 0); act(t, { t: 'leave' }); }
  if (x.op === 'unban' && t) t.banUntil = 0;
  if (x.op === 'maint') { if (x.amt > 0) maint = { until: now() + Math.min(600, x.amt | 0) * 60000, seen: new Set() }; else if (maint) { for (const id of maint.seen) { const m = users.get(id); if (m) { gain(m, 100, 'Засварын дараах бэлэг'); toastU(m, 'Хүлээсний төлөө +100 зүрх'); } } maint = null; } for (const m of users.values()) if (m.online) touch(m.uid); }
  if (x.op === 'kick' && t) act(t, { t: 'leave' });
  if (x.op === 'end') { const r = rooms.get(x.id); if (r) { r.matches = []; closeRoom(r); } }
  if (x.op === 'start' && Array.isArray(x.uids) && MODES[x.mode]) {
    const list = x.uids.map(id => users.get(id)).filter(u => u && !u.bot && u.nm && (u.scene === 'home' || u.scene === 'queue'));
    if (!list.length) return;
    for (const u of list) if (u.scene === 'queue') { const q = queues[u.mode]; q.splice(q.indexOf(u.uid), 1); }
    const M = MODES[x.mode]; const pm = list.filter(u => u.g === 'm').map(u => u.uid), pf = list.filter(u => u.g === 'f').map(u => u.uid);
    const n = x.mode === 'main' ? M.per : Math.max(M.min, Math.min(M.per, Math.max(pm.length, pf.length)));
    while (pm.length > n) pm.pop(); while (pf.length > n) pf.pop();
    const tk = namesOf([...pm, ...pf]); while (pm.length < n) pm.push(mkBot('m', tk).uid); while (pf.length < n) pf.push(mkBot('f', tk).uid);
    startRoom(x.mode, [...pm, ...pf]);
  }
  for (const u of users.values()) if (u.admin) touch(u.uid);
  if (t) touch(t.uid);
}
setInterval(() => { for (const u of users.values()) if ((u.admin && u.online) || u.scene === 'queue') touch(u.uid); }, 2000);

// ---------- http ----------
const valid = id => typeof id === 'string' && /^[a-z0-9]{8,32}$/.test(id);
const TYPES = { '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };
function sendFile(res, file) { fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(b); }); }
function body(req, cb) { let b = ''; req.on('data', c => { b += c; if (b.length > 6000) req.destroy(); }); req.on('end', () => { let x; try { x = JSON.parse(b); } catch { x = null; } cb(x); }); }
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); const id = url.searchParams.get('id');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) return sendFile(res, path.join(__dirname, 'index.html'));
  if (req.method === 'GET' && /^\/(games|dcrt|app|charkit|mg)\.js$/.test(url.pathname)) return sendFile(res, path.join(__dirname, url.pathname.slice(1)));
  if (req.method === 'GET' && /^\/(manifest\.webmanifest|icon-192\.png|icon-512\.png)$/.test(url.pathname)) return sendFile(res, path.join(__dirname, url.pathname.slice(1)));
  if (req.method === 'GET' && /^\/d\/[A-Za-z0-9]+\.dc\.html$/.test(url.pathname)) return sendFile(res, path.join(__dirname, 'design', path.basename(url.pathname)));
  if (req.method === 'GET' && url.pathname === '/s') {
    if (!valid(id)) { res.writeHead(400); return res.end(); }
    const u = user(id); if (u.res) u.res.end();
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n'); if (!u.online) u.onAt = now(); u.kicked = 0; u.ghost = false; u.res = res; u.online = true; u.lastOn = now(); touch(u.uid);
    { const rr = u.room && rooms.get(u.room); if (rr && rr.away && rr.away[u.uid]) { delete rr.away[u.uid]; touch(rr.players); } const dd = u.date && dates.get(u.date); if (dd && dd.away && dd.away[u.uid]) { dd.end += now() - dd.away[u.uid]; delete dd.away[u.uid]; touch(dd.a, dd.b); } }
    const ka = setInterval(() => res.write(': ka\n\n'), 20000);
    req.on('close', () => { clearInterval(ka); if (u.res === res) { u.res = null; u.online = false; u.lastOn = now(); const rr = u.scene === 'room' && rooms.get(u.room); if (rr && rr.live.has(u.uid) && rr.phase !== 'reveal') { rr.away = rr.away || {}; rr.away[u.uid] = now(); touch(rr.players); } const dd = u.scene === 'date' && dates.get(u.date); if (dd) { dd.away = dd.away || {}; dd.away[u.uid] = now(); touch(dd.a, dd.b); } } });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/a') {
    if (!valid(id)) { res.writeHead(400); return res.end(); }
    return body(req, x => { if (x && typeof x.t === 'string') act(user(id), x); res.writeHead(204); res.end(); });
  }
  // phone + PIN login (test: no SMS)
  if (req.method === 'GET' && url.pathname === '/name') { const n = clean(url.searchParams.get('n'), 20), me = users.get(url.searchParams.get('id') || ''); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: !!n && !nameTaken(n, me) })); }
  if (req.method === 'POST' && url.pathname === '/selfie') {
    const u = users.get(url.searchParams.get('id') || ''); let b = '';
    req.on('data', c => { b += c; if (b.length > 160000) req.destroy(); });
    req.on('end', () => { let x; try { x = JSON.parse(b); } catch { x = null; }
      const ok = u && u.nm && x && typeof x.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.img) && x.img.length < 150000;
      if (ok && u.verified !== 2) { u.selfie = x.img; u.verified = 1; u.verifyAt = now(); const i = verifyQ.findIndex(v => v.uid === u.uid); if (i >= 0) verifyQ.splice(i, 1); verifyQ.push({ uid: u.uid, nm: u.nm, t: now() }); touch(u.uid); for (const a of users.values()) if (a.admin) touch(a.uid); }
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: !!ok })); });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/login') {
    if (!valid(id)) { res.writeHead(400); return res.end(); }
    return body(req, x => {
      const out = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (!x || !/^\d{8}$/.test(x.phone || '') || !/^\d{4}$/.test(x.pin || '')) return out({ ok: false, err: 'Дугаар 8, PIN 4 оронтой байна' });
      const ph = hash(x.pin); const acc = phones.get(x.phone);
      if (acc) { if (acc.pin !== ph) return out({ ok: false, err: 'PIN буруу байна' });
        const o = users.get(acc.uid);
        if (o && o.online && acc.uid !== id && !x.force) { const ago = Math.round((now() - (o.onAt || now())) / 60000); return out({ ok: false, busy: true, dev: o.dev || 'Өөр төхөөрөмж', ago: ago < 1 ? 'Одоо идэвхтэй байна' : `${ago} минутын өмнөөс идэвхтэй` }); }
        if (o && o.online && acc.uid !== id && x.force) { o.kicked = 1; touch(o.uid); setTimeout(() => { if (o.res) { o.res.end(); o.res = null; } }, 1500); }
        return out({ ok: true, uid: acc.uid, isNew: false, pin: acc.pin }); }
      phones.set(x.phone, { uid: id, pin: ph }); const u = user(id); u.phone = x.phone; touch(id);
      return out({ ok: true, uid: id, isNew: true, pin: ph });
    });
  }
  if (url.pathname === '/health') { res.writeHead(200); return res.end(`ok online=${online()} rooms=${rooms.size} dates=${dates.size}`); }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log('Хос олох тест сервер: http://localhost:' + PORT));
