// Хос олох — тест сервер (бүтэн урсгал). Нэмэлт багц шаардахгүй: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PORT = process.env.PORT || 3000;
const BOT_WAIT = Number(process.env.BOT_WAIT || 20000); // хүн дутвал хэдэн мс-ийн дараа бот нэмэх
const SPEED = Number(process.env.SPEED || 1);  // зөвхөн туршилтад: 0.1 = 10 дахин хурдан
const T = ms => Math.round(ms * SPEED);
const START_HEARTS = 1000;            // тест: шинэ хүн бүр 1,000 зүрх
const ADMIN_KEY = process.env.ADMIN_KEY || '';  // Render дээр Environment-д тохируулна
const PRICE = { date: 1000, extend: 500, daily: 100, finish: 50 };
const MODES = {
  main: { name: 'Хосоо ол', per: 5, rounds: 5, lobby: 30000, pool: 'MAIN' },
  turbo: { name: 'Турбо', per: 4, min: 2, rounds: 3, lobby: 12000, pool: 'TURBO' }
};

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
const BOT_M = ['Тэмүүлэн', 'Ганаа', 'Билгүүн', 'Мөнх', 'Энхээ', 'Тулга', 'Хүслэн', 'Батаа'];
const BOT_F = ['Номин', 'Ану', 'Солонго', 'Сараа', 'Үүрээ', 'Хулан', 'Марал', 'Оюука'];
const BOT_LINES = ['Сайн байцгаана уу!', 'Амжилт хүсье', 'Хаха хөгжилтэй юм', 'Сайн тогллоо!', 'Дараагийнх хэцүү юм болов уу', 'Хэн хаанаас вэ?'];

const users = new Map();   // uid -> user
const queues = { main: [], turbo: [] };
const rooms = new Map();
const dates = new Map();
let botN = 0, roomN = 0, dateN = 0;

function user(uid) { let u = users.get(uid); if (!u) { u = { uid, nm: '', g: '', res: null, online: false, scene: 'home', room: null, date: null, mode: null, qAt: 0, lastOn: now(), hearts: START_HEARTS, keys: 0, freeDates: 3, stats: { games: 0, wins: 0, matches: 0, dates: 0 }, lastDaily: '', loaded: false }; users.set(uid, u); } return u; }
const ubDay = () => new Date(now() + 8 * 3600000).toISOString().slice(0, 10);
function pay(u, amt) { if (u.hearts < amt) return false; u.hearts -= amt; return true; }
function mkBot(g, taken) { const pool = (g === 'm' ? BOT_M : BOT_F).filter(n => !taken.has(n)); const nm = pool.length ? pool[rnd(0, pool.length - 1)] : (g === 'm' ? 'Бот' : 'Ботаа') + rnd(10, 99); taken.add(nm); const u = user('bot' + (++botN)); Object.assign(u, { nm, g, bot: true, online: true }); return u; }
const namesOf = ids => new Set(ids.map(id => users.get(id).nm));

// ---------- push state ----------
const dirty = new Set();
function touch(...uids) { for (const id of uids.flat()) if (id) dirty.add(id); }
setInterval(() => { for (const id of dirty) { const u = users.get(id); if (u && u.res) u.res.write(`data: ${JSON.stringify(viewFor(u))}\n\n`); } dirty.clear(); }, 80);
const online = () => { let n = 0; for (const u of users.values()) if (!u.bot && u.online) n++; return n; };

function viewFor(u) {
  const v = { now: now(), me: { uid: u.uid, nm: u.nm, g: u.g, hearts: u.hearts, keys: u.keys, freeDates: u.freeDates, stats: u.stats, daily: u.lastDaily !== ubDay(), lastDaily: u.lastDaily, admin: !!u.admin }, scene: u.scene, online: online() };
  if (u.admin) v.admin = adminView();
  if (u.scene === 'queue') {
    const q = queues[u.mode]; const M = MODES[u.mode];
    const m = q.filter(id => users.get(id).g === 'm').length, f = q.length - m;
    v.queue = { mode: u.mode, name: M.name, m, f, per: M.per, min: M.min || M.per, waited: now() - u.qAt, botIn: Math.max(0, BOT_WAIT - (now() - u.qAt)) };
  }
  if (u.scene === 'room' && rooms.get(u.room)) v.room = roomView(rooms.get(u.room), u);
  if (u.scene === 'date' && dates.get(u.date)) { const d = dates.get(u.date); const o = users.get(d.a === u.uid ? d.b : d.a); v.date = { with: o.nm, withId: o.uid, wg: o.g, end: d.end, chat: d.chat.slice(-40).map(c => ({ ...c, me: c.uid === u.uid })), gone: d.gone }; }
  return v;
}
function roomView(r, u) {
  const M = MODES[r.mode];
  const v = { mode: r.mode, name: M.name, phase: r.phase, end: r.end, round: r.round, rounds: r.rounds,
    players: r.players.map(id => { const p = users.get(id); return { uid: id, nm: p.nm, g: p.g, bot: !!p.bot, sc: r.scores[id] || 0, ready: !!r.ready[id], gone: !r.live.has(id) }; }),
    chat: r.chat.slice(-30).map(c => ({ ...c, me: c.uid === u.uid })) };
  if (r.game) {
    v.game = { id: r.game };
    const pr = r.pairs.find(p => p.m === u.uid || p.f === u.uid);
    if (pr) { v.game.pair = { s: pr.s, see: pr.see, doo: pr.doo, solo: pr.solo, partner: users.get(pr.m === u.uid ? pr.f : pr.m).nm, score: pr.score, left: pr.left }; }
    v.game.board = r.pairs.map(p => ({ m: users.get(p.m).nm, f: users.get(p.f).nm, score: p.score, done: p.fin }));
  }
  if (r.phase === 'pick' || r.phase === 'reveal') { v.myPick = r.picks[u.uid] ?? null; v.options = r.players.filter(id => users.get(id).g !== u.g).map(id => ({ uid: id, nm: users.get(id).nm, bot: !!users.get(id).bot })); }
  if (r.phase === 'reveal') { const mm = r.matches.find(x => x.includes(u.uid)); v.match = mm ? users.get(mm[0] === u.uid ? mm[1] : mm[0]).nm : null; v.matchBot = mm ? !!users.get(mm[0] === u.uid ? mm[1] : mm[0]).bot : false; v.matchCount = r.matches.length; v.dateInfo = mm ? (r.dateNote[mm.join()] || '') : ''; }
  return v;
}

// ---------- matchmaking ----------
setInterval(() => {
  for (const mode of Object.keys(queues)) {
    const q = queues[mode], M = MODES[mode];
    for (const id of q.slice()) { const u = users.get(id); if (!u.online && now() - u.lastOn > 15000) { q.splice(q.indexOf(id), 1); u.scene = 'home'; } }
    if (!q.length) continue;
    const ms = q.filter(id => users.get(id).g === 'm'), fs_ = q.filter(id => users.get(id).g === 'f');
    const oldest = Math.min(...q.map(id => users.get(id).qAt));
    let take = 0;
    if (ms.length >= M.per && fs_.length >= M.per) take = M.per;
    else if (M.min && Math.min(ms.length, fs_.length) >= M.min && now() - oldest > 15000) take = Math.min(ms.length, fs_.length, M.per);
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

function startRoom(mode, players) {
  const M = MODES[mode];
  const r = { id: 'r' + (++roomN), mode, players, live: new Set(players), phase: 'lobby', end: now() + T(M.lobby), round: 0, rounds: M.rounds, used: [], scores: {}, ready: {}, chat: [], game: null, pairs: [], met: {}, picks: {}, matches: [], dateNote: {} };
  rooms.set(r.id, r);
  for (const id of players) { const u = users.get(id); u.scene = 'room'; u.room = r.id; r.scores[id] = 0; if (u.bot) r.ready[id] = true; }
  setTimeout(() => { const b = players.map(id => users.get(id)).filter(u => u.bot); if (b.length) say(r, b[rnd(0, b.length - 1)].uid, BOT_LINES[rnd(0, BOT_LINES.length - 1)]); }, 3000);
  touch(players);
}
const humans = r => r.players.filter(id => !users.get(id).bot && r.live.has(id));
function say(r, uid, m) { r.chat.push({ uid, nm: users.get(uid).nm, m, t: now() }); if (r.chat.length > 80) r.chat.shift(); touch(r.players); }

function startRound(r) {
  r.round++; const pool = POOLS[MODES[r.mode].pool].filter(g => !r.used.includes(g));
  r.game = pool[rnd(0, pool.length - 1)]; r.used.push(r.game);
  const ms = r.players.filter(id => users.get(id).g === 'm'), fs_ = shuffle(r.players.filter(id => users.get(id).g === 'f'));
  // pair: prefer human-human and people who have not met yet
  const order = shuffle(ms).sort((a, b) => (users.get(a).bot ? 1 : 0) - (users.get(b).bot ? 1 : 0));
  const left = fs_.slice(); r.pairs = [];
  for (const m of order) {
    left.sort((a, b) => ((users.get(a).bot ? 2 : 0) + (r.met[m + a] ? 1 : 0)) - ((users.get(b).bot ? 2 : 0) + (r.met[m + b] ? 1 : 0)));
    const f = left.shift(); r.met[m + f] = 1;
    const hm = !users.get(m).bot && r.live.has(m), hf = !users.get(f).bot && r.live.has(f);
    const swap = (r.round % 2 === 0);
    r.pairs.push({ m, f, human: hm || hf, solo: hm !== hf, see: swap ? f : m, doo: swap ? m : f, s: null, score: 0, fin: false, left: 0 });
  }
  r.phase = 'intro'; r.end = now() + T(4000); touch(r.players);
}
function startPlay(r) {
  const t0 = now(); const D = T(G[r.game].dur);
  for (const p of r.pairs) { p.s = G[r.game].init(t0); p.t0 = t0; p.end = t0 + D; if (!p.human) { p.score = rnd(450, 1350); p.fin = true; } }
  r.phase = 'play'; r.end = t0 + D; touch(r.players);
}
function finishPair(r, p) {
  if (p.fin) return; const lft = Math.max(0, p.end - now());
  p.score = score(r.game, p.s, lft); p.left = lft; p.fin = true;
}
function endRound(r) {
  for (const p of r.pairs) { finishPair(r, p); r.scores[p.m] += p.score; r.scores[p.f] += p.score; }
  r.phase = 'result'; r.end = now() + T(8000); touch(r.players);
}
function toPick(r) {
  for (const id of humans(r)) { const u = users.get(id); u.stats.games++; if (r.mode === 'main') u.hearts += PRICE.finish; }
  if (r.mode === 'main') for (const g of ['m', 'f']) { const w = r.players.filter(id => users.get(id).g === g).sort((a, b) => r.scores[b] - r.scores[a])[0]; const u = users.get(w); if (w && !u.bot) { u.keys = 1; u.stats.wins++; } }
  r.game = null; r.phase = 'final'; r.end = now() + T(9000); touch(r.players);
}
function reveal(r) {
  for (const id of r.players) if (users.get(id).bot && r.picks[id] === undefined) { const opts = r.players.filter(x => users.get(x).g !== users.get(id).g); r.picks[id] = Math.random() < .7 ? opts[rnd(0, opts.length - 1)] : null; }
  r.matches = [];
  for (const a of r.players) { const b = r.picks[a]; if (b && r.picks[b] === a && a < b) r.matches.push([a, b]); }
  for (const [a, b] of r.matches) { const A = users.get(a), B = users.get(b); if (!A.bot) A.stats.matches++; if (!B.bot) B.stats.matches++;
    if (A.bot || B.bot) { r.dateNote[a + ',' + b] = 'Хамтрагч тань бот тул болзоо нээгдэхгүй (тест).'; continue; }
    const can = u => u.keys > 0 || u.freeDates > 0 || u.hearts >= PRICE.date; if (!can(A) || !can(B)) { r.dateNote[a + ',' + b] = 'Зүрх хүрэлцээгүй тул болзоо нээгдсэнгүй. Зүрх цуглуулаад дахин уулзаарай.'; continue; }
    const how = u => { if (u.keys > 0) { u.keys--; return 'түлхүүр'; } if (u.freeDates > 0) { u.freeDates--; return 'үнэгүй болзоо'; } u.hearts -= PRICE.date; return '1,000 зүрх'; };
    const ha = how(A), hb = how(B); r.dateOk = r.dateOk || {}; r.dateOk[a + ',' + b] = true; r.dateNote[a + ',' + b] = `Болзооны гэрт орж байна (${A.nm}: ${ha}, ${B.nm}: ${hb}).`; }
  r.phase = 'reveal'; r.end = now() + T(12000); touch(r.players);
}
function closeRoom(r) {
  for (const [a, b] of r.matches) if (r.dateOk && r.dateOk[a + ',' + b] && r.live.has(a) && r.live.has(b)) startDate(a, b);
  for (const id of r.players) { const u = users.get(id); if (u.room === r.id) { u.room = null; if (u.scene === 'room') u.scene = 'home'; } if (u.bot) users.delete(id); }
  touch(r.players); rooms.delete(r.id);
}
function startDate(a, b) {
  const d = { id: 'd' + (++dateN), a, b, end: now() + 5 * 60000, chat: [], gone: false };
  dates.set(d.id, d);
  for (const id of [a, b]) { const u = users.get(id); u.scene = 'date'; u.date = d.id; u.stats.dates++; }
  d.chat.push({ uid: '', nm: 'Гэр', m: 'Та хоёр Match боллоо! 5 минут ярилцаарай.', t: now() });
  touch(a, b);
}

// ---------- room clock ----------
setInterval(() => {
  const t = now();
  for (const r of rooms.values()) {
    if (!humans(r).length) { closeRoom(r); continue; }
    if (r.phase === 'lobby' && (t > r.end || humans(r).every(id => r.ready[id]))) startRound(r);
    else if (r.phase === 'intro' && t > r.end) startPlay(r);
    else if (r.phase === 'play') {
      let ch = false;
      for (const p of r.pairs) if (p.human && !p.fin) { if (G[r.game].tick && G[r.game].tick(p.s, t)) ch = true; p.left = Math.max(0, p.end - t); if (G[r.game].done(p.s) || t > p.end) { finishPair(r, p); ch = true; } else if (Math.floor(p.left / 1000) !== p.ls) { p.ls = Math.floor(p.left / 1000); ch = true; } }
      if (r.pairs.every(p => p.fin)) endRound(r); else if (ch) touch(r.players);
    }
    else if (r.phase === 'result' && t > r.end) { if (r.round >= r.rounds) toPick(r); else startRound(r); }
    else if (r.phase === 'final' && t > r.end) { r.phase = 'pick'; r.end = t + T(25000); touch(r.players); }
    else if (r.phase === 'pick' && (t > r.end || humans(r).every(id => r.picks[id] !== undefined))) reveal(r);
    else if (r.phase === 'reveal' && t > r.end) closeRoom(r);
  }
  for (const d of dates.values()) if (t > d.end) { for (const id of [d.a, d.b]) { const u = users.get(id); if (u.date === d.id) { u.date = null; u.scene = 'home'; } } touch(d.a, d.b); dates.delete(d.id); }
}, 100);

// ---------- actions ----------
function act(u, x) {
  const r = u.room && rooms.get(u.room);
  switch (x.t) {
    case 'hello': u.nm = clean(x.nm, 20) || u.nm; u.g = x.g === 'f' ? 'f' : 'm';
      if (!u.loaded && x.save && typeof x.save === 'object') { const sv = x.save; if (Number.isFinite(sv.hearts)) u.hearts = Math.max(0, Math.min(1e7, sv.hearts | 0)); if (Number.isFinite(sv.keys)) u.keys = Math.min(1, sv.keys | 0); if (Number.isFinite(sv.freeDates)) u.freeDates = Math.max(0, Math.min(3, sv.freeDates | 0)); if (sv.stats && typeof sv.stats === 'object') for (const k of Object.keys(u.stats)) if (Number.isFinite(sv.stats[k])) u.stats[k] = sv.stats[k] | 0; if (typeof sv.lastDaily === 'string') u.lastDaily = sv.lastDaily.slice(0, 10); }
      u.loaded = true; if (x.key && ADMIN_KEY && x.key === ADMIN_KEY) u.admin = true; break;
    case 'daily': if (u.lastDaily !== ubDay()) { u.lastDaily = ubDay(); u.hearts += PRICE.daily; } break;
    case 'gift': { const amt = [100, 1000, 5000].includes(x.amt) ? x.amt : 0; const to = users.get(x.to); if (!amt || !to || to === u) return; const here = (r && r.players.includes(to.uid)) || (u.scene === 'date' && dates.get(u.date) && [dates.get(u.date).a, dates.get(u.date).b].includes(to.uid)); if (!here || !pay(u, amt)) { touch(u.uid); return; } to.hearts += amt; const line = `${u.nm} → ${to.nm}: ♡ ${amt.toLocaleString('en-US')} бэлэглэлээ`; if (u.scene === 'date') { const d = dates.get(u.date); d.chat.push({ uid: '', nm: 'Гэр', m: line, t: now() }); touch(d.a, d.b); } else { r.chat.push({ uid: '', nm: '', m: line, t: now() }); touch(r.players); } break; }
    case 'extend': { const d = u.scene === 'date' && dates.get(u.date); if (!d || !pay(u, PRICE.extend)) { touch(u.uid); return; } d.end += 5 * 60000; d.chat.push({ uid: '', nm: 'Гэр', m: `${u.nm} болзоог 5 минутаар сунгалаа`, t: now() }); touch(d.a, d.b); break; }
    case 'admin': if (u.admin) adminAct(u, x); return;
    case 'queue': if (!u.nm || u.scene !== 'home' || !MODES[x.mode]) return; u.scene = 'queue'; u.mode = x.mode; u.qAt = now(); queues[x.mode].push(u.uid); touch(queues[x.mode]); break;
    case 'unqueue': if (u.scene === 'queue') { const q = queues[u.mode]; const i = q.indexOf(u.uid); if (i >= 0) q.splice(i, 1); u.scene = 'home'; touch(q); } break;
    case 'chat': { const m = clean(x.m, 140); if (!m) return; if (u.scene === 'date') { const d = dates.get(u.date); if (d) { d.chat.push({ uid: u.uid, nm: u.nm, m, t: now() }); touch(d.a, d.b); } } else if (r) say(r, u.uid, m); return; }
    case 'ready': if (r && r.phase === 'lobby') { r.ready[u.uid] = true; touch(r.players); } return;
    case 'act': {
      if (!r || r.phase !== 'play') return; const p = r.pairs.find(p => (p.m === u.uid || p.f === u.uid) && !p.fin); if (!p) return;
      const role = p.solo ? (x.r === 's' ? 's' : 'd') : (p.see === u.uid ? 's' : 'd');
      G[r.game].act(p.s, String(x.a).slice(0, 8), x.v === undefined || x.v === null ? undefined : Number(x.v), now(), role);
      if (G[r.game].done(p.s)) finishPair(r, p);
      touch(r.players); return;
    }
    case 'pick': if (r && r.phase === 'pick') { const ok = x.who === null || (r.players.includes(x.who) && users.get(x.who).g !== u.g); if (ok) { r.picks[u.uid] = x.who; touch(r.players); } } return;
    case 'leave':
      if (r) { r.live.delete(u.uid); u.room = null; touch(r.players); }
      if (u.scene === 'date') { const d = dates.get(u.date); if (d) { d.gone = true; d.chat.push({ uid: '', nm: 'Гэр', m: u.nm + ' гарлаа.', t: now() }); touch(d.a, d.b); } u.date = null; }
      if (u.scene === 'queue') return act(u, { t: 'unqueue' });
      u.scene = 'home'; break;
  }
  touch(u.uid);
}


// ---------- admin ----------
function adminView() {
  return {
    users: [...users.values()].filter(x => !x.bot && x.nm).map(x => ({ uid: x.uid, nm: x.nm, g: x.g, on: x.online, scene: x.scene, hearts: x.hearts, keys: x.keys, games: x.stats.games, admin: !!x.admin })).sort((a, b) => (b.on - a.on) || a.nm.localeCompare(b.nm)),
    rooms: [...rooms.values()].map(r => ({ id: r.id, mode: r.mode, phase: r.phase, round: r.round, rounds: r.rounds, game: r.game ? G[r.game].name : '', players: r.players.map(id => users.get(id).nm + (users.get(id).bot ? '*' : '')).join(', ') })),
    dates: dates.size, queues: { main: queues.main.length, turbo: queues.turbo.length }, botWait: BOT_WAIT
  };
}
function adminAct(a, x) {
  const t = users.get(x.uid);
  if (x.op === 'give' && t && Number.isFinite(x.amt)) t.hearts = Math.max(0, t.hearts + Math.max(-1e6, Math.min(1e6, x.amt | 0)));
  if (x.op === 'key' && t) t.keys = 1;
  if (x.op === 'kick' && t) { act(t, { t: 'leave' }); }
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
setInterval(() => { for (const u of users.values()) if (u.admin && u.online) touch(u.uid); }, 3000);

// ---------- http ----------
const valid = id => typeof id === 'string' && /^[a-z0-9]{8,32}$/.test(id);
const FILES = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/games.js': ['games.js', 'text/javascript; charset=utf-8'] };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); const id = url.searchParams.get('id');
  if (req.method === 'GET' && FILES[url.pathname]) {
    const [f, type] = FILES[url.pathname];
    return fs.readFile(path.join(__dirname, f), (e, b) => { if (e) { res.writeHead(500); return res.end(); } res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(b); });
  }
  if (req.method === 'GET' && url.pathname === '/s') {
    if (!valid(id)) { res.writeHead(400); return res.end(); }
    const u = user(id); if (u.res) u.res.end();
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n'); u.res = res; u.online = true; u.lastOn = now(); touch(u.uid);
    const ka = setInterval(() => res.write(': ka\n\n'), 20000);
    req.on('close', () => { clearInterval(ka); if (u.res === res) { u.res = null; u.online = false; u.lastOn = now(); } });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/a') {
    if (!valid(id)) { res.writeHead(400); return res.end(); }
    let body = ''; req.on('data', c => { body += c; if (body.length > 4000) req.destroy(); });
    req.on('end', () => { let x; try { x = JSON.parse(body); } catch { res.writeHead(400); return res.end(); } if (x && typeof x.t === 'string') act(user(id), x); res.writeHead(204); res.end(); });
    return;
  }
  if (url.pathname === '/health') { res.writeHead(200); return res.end(`ok online=${online()} rooms=${rooms.size} dates=${dates.size}`); }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log('Хос олох тест сервер: http://localhost:' + PORT));
