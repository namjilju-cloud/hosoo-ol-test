{
const $ = s => document.querySelector(s);
const esc = DC.escH;
const store = { get(k) { try { return JSON.parse(localStorage.getItem('hos.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hos.' + k, JSON.stringify(v)); } catch {} } };
let uid = store.get('uid');
if (!uid || !/^[a-z0-9]{8,32}$/.test(uid)) { uid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('') + 'x'; store.set('uid', uid); }
let S = null, recvAt = 0, conn = false, es = null;

const ui = { flow: null, page: 'Main', pin: '', pinErr: '', phone: '', reg: { g: null }, toast: '', toastT: 0, tab: 'hearts', adminSel: new Set(), lastScreen: '' };
const srvNow = () => S ? S.now + (Date.now() - recvAt) : Date.now();
const secs = t => Math.max(0, Math.ceil((t - srvNow()) / 1000));
const mmss = ms => { ms = Math.max(0, ms); return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0'); };
const fmt = n => Number(n || 0).toLocaleString('en-US');
const post = x => fetch('/a?id=' + uid, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) }).catch(() => {});
const ini = s => (s || '?').trim()[0] || '?';
const GBG = { m: ['#D5E3FA', '#1D4BB0'], f: ['#FAD4DC', '#9E2244'] };
function toast(t) { ui.toast = t; ui.toastT = Date.now(); const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2200); }
const soon = () => toast('Энэ хэсэг удахгүй нэмэгдэнэ');

// ---------- connection ----------
try { const rf = new URLSearchParams(location.search).get('ref'); if (rf && /^[A-Za-z0-9]{4,8}$/.test(rf) && !store.get('ref')) store.set('ref', rf.toUpperCase()); } catch {}
const devName = () => { const u = navigator.userAgent; return (/iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Төхөөрөмж') + ' · ' + (/Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : /Firefox/.test(u) ? 'Firefox' : 'хөтөч'); };
function notify(title, body) { try { if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification(title, { body, icon: '/icon-192.png' }); } catch {} }
function hello() { const sv = store.get('save'); post({ t: 'hello', save: sv || undefined, key: store.get('akey') || undefined, ref: store.get('ref') || undefined, dev: devName() }); }
function connect() {
  if (es) es.close();
  es = new EventSource('/s?id=' + uid);
  es.onopen = () => { conn = true; ui.offSince = 0; hello(); if (!ui.preloaded) { ui.preloaded = 1; ['Offline', 'Maintenance', 'ServerFull', 'LoginDevice'].forEach(n => DC.load(n).catch(() => {})); } };
  es.onerror = () => { conn = false; if (!ui.offSince) ui.offSince = Date.now(); };
  es.onmessage = ev => {
    try { S = JSON.parse(ev.data); recvAt = Date.now(); } catch { return; }
    if (ui.prevScene === 'queue' && S.scene === 'room') { notify('Өрөө бүрдлээ!', 'Тоглолт эхэлж байна'); }
    if (S.kicked) { store.set('save', null); store.set('uid', null); toast('Таны бүртгэл өөр төхөөрөмжөөс нээгдлээ'); es.close(); setTimeout(() => location.reload(), 2500); return; }
    { const pop = (S.invIn || []).find(i => i.pop); if (pop && ui.notInv !== pop.id) { ui.notInv = pop.id; notify('Болзооны урилга', `${pop.nm} таныг болзоонд урьж байна! 30 секунд`); } }
    { const un = (S.friends || []).reduce((n, f) => n + (f.unread || 0), 0); if (un > (ui.lastUn || 0)) notify('Шинэ мессеж', 'Найзаас тань мессеж ирлээ'); ui.lastUn = un; }
    if (S.room && S.room.phase === 'reveal' && S.room.match && ui.notMatch !== S.room.id) { maybeAskNotify(S.room.match.nm); ui.notMatch = S.room.id; notify('Match!', `${S.room.match.nm} та хоёр бие биеэ сонголоо`); }
    if (S.speed && S.speed.ph === 'match' && ui.notSp !== (S.speed.last || {}).t) { ui.notSp = (S.speed.last || {}).t; notify('Match!', `Хурдан танилцад ${(S.speed.last || {}).with} та хоёр зүрх дарлаа`); }
    { const g = S.me && S.me.giftIn; if (g && g.id !== store.get('giftSeen') && !ui.gpOn) showGift(g); }
    ui.prevScene = S.scene;
    if (S.flash && S.flash.t !== ui.flashT) { ui.flashT = S.flash.t; toast(S.flash.m); }
    const m = S.me; if (m && m.nm) { const old = store.get('save') || {}; store.set('save', { ...old, nm: m.nm, g: m.g, hearts: m.hearts, keys: m.keys, freeDates: m.freeDates, stats: m.stats, lastDaily: m.lastDaily, profile: m.profile, keep: m.keep }); }
    render();
  };
}

// ---------- scaling the 390×844 phone frame ----------
let baseH = window.innerHeight;
const typing = () => { const h = document.activeElement, e = h && h.shadowRoot ? h.shadowRoot.activeElement : h; return !!e && /^(INPUT|TEXTAREA)$/.test(e.tagName) && !['checkbox', 'radio', 'range'].includes(e.type) ? e : null; };
function fit() {
  const w = document.body.classList.contains('wide'), vv = window.visualViewport, kb = !w && typing();
  if (!kb) baseH = window.innerHeight;
  const H = kb ? baseH : window.innerHeight;
  const k = Math.min(w ? Math.min(window.innerWidth / 1280, H / 800) : Math.min(window.innerWidth / 390, H / 844), 1.4);
  let ty = 0;
  if (kb) {
    const visTop = vv ? vv.offsetTop : 0, visH = vv ? vv.height : window.innerHeight, st = document.getElementById('stage');
    const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ty')) || 0, r = kb.getBoundingClientRect(), base = st.getBoundingClientRect().top - cur;
    const top = (r.top - st.getBoundingClientRect().top) / k * k, bot = top + r.height;
    ty = Math.min(0, visTop + visH - 844 * k);
    if (base + ty + top < visTop + 8) ty = Math.min(0, Math.max(visTop + visH - (base + bot) - 12, visTop + 8 - (base + top)));
    window.scrollTo(0, 0);
  }
  document.documentElement.style.setProperty('--k', k); document.documentElement.style.setProperty('--ty', ty + 'px');
}
window.addEventListener('resize', fit); fit();
if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
document.addEventListener('focusin', () => setTimeout(fit, 50)); document.addEventListener('focusout', () => setTimeout(fit, 120));

// ---------- screens ----------
const mount = new DC.Mount($('#screen'));
const charCss = `${CHAR_CSS}`;
function chooseScreen() {
  if (!S) return null;
  if (S.scene !== 'queue') ui.lobby = false;
  const me = S.me;
  if (S.maint) return { name: 'Maintenance', live: () => { const d = new Date(S.maint.until); return { at: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), left: (ms => `${Math.floor(ms / 3600000)}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`)(Math.max(0, S.maint.until - srvNow())) }; } };
  if (S.full) return { name: 'ServerFull', live: () => ({ n: S.full, w: Math.max(5, 100 - S.full * 5) + '%', done: false, wait: true }) };
  if (ui.devBusy) return { name: 'LoginDevice', live: () => ui.devBusy };
  if (location.hash === '#admin' && !ui.adminSeen && me.nm && !ui.flow) { ui.adminSeen = true; ui.page = 'Admin'; if (ui.adminSimple == null) ui.adminSimple = window.innerWidth < 900; }
  if (ui.u18) return { name: 'Under18' };
  if (!me.nm || !me.g || ui.flow) {
    const f = ui.flow || 'welcome';
    if (f === 'welcome') return { name: 'Welcome' };
    if (f === 'phone') return { name: 'LoginPhone' };
    if (f === 'pin') return { name: 'LoginOTP', logic: false, live: pinVals };
    if (f === 'reg1') return { name: 'Register1', live: reg1Vals };
    if (f === 'reg2') return { name: 'Register2' };
    if (f === 'reg3') return { name: 'Register3', live: reg3Vals };
    if (f === 'done') return { name: 'RegisterDone', live: v => ({ nm: me.nm, shown: '1,000' }) };
  }
  if (S.scene === 'queue' && S.queue) { if (S.queue.party) return { name: 'Lobby', live: lobbyVals };
  return S.queue.mode === 'turbo' ? { name: 'TurboQueue', logic: false, live: tqVals } : ui.lobby ? { name: 'Lobby', live: lobbyVals } : S.queue.waited + (Date.now() - recvAt) > 180000 ? { name: 'QueueLong', live: qLongVals } : { name: 'Queue', live: queueVals }; }
  if (S.scene === 'room' && S.room) return roomScreen(S.room);
  if (S.scene === 'speed' && S.speed) return speedScreen(S.speed);
  if (S.scene === 'date' && S.date) { if (S.dateVia === 'invite' && ui.accSeen !== S.date.start) return { name: 'DateAccepted', live: accVals }; return { name: 'DateRoom', live: dateVals }; }
  if (S.lastDate) return { name: 'DateEnded', live: endedVals };
  if (ui.page === 'PrivateRoom') return { name: 'PrivateRoom', live: () => { const c = ui.pcode || ''; const v = { typed: (e, el) => { ui.pcode = el.value.replace(/\D/g, '').slice(0, 6); render(true); } }; for (let i = 0; i < 6; i++) v['d' + i] = c[i] || ''; return v; } };
  if (S.me.ageCheck && S.scene === 'home') { if (ui.page === 'VerifySelfie') return { name: 'VerifySelfie', live: selfieVals }; return { name: 'AgeCheck' }; }
  if (ui.page === 'Admin' && me.admin && !ui.adminSimple) { const tab = ui.adminTab || 'AdminDash'; return { name: tab, key: tab, logic: false, live: tab === 'AdminDash' ? admDashVals : tab === 'AdminReports' ? admRepVals : admUserVals }; }
  if (ui.page === 'Blocked') return { legacy: 'Blocked' };
  if (ui.page === 'SkinShop') return { name: 'SkinShop', live: skinVals };
  if (ui.page === 'Prime') return { name: 'Prime' };
  if (ui.page === 'VerifyIntro') return { name: 'VerifyIntro' };
  if (ui.page === 'VerifySelfie') return { name: 'VerifySelfie', live: selfieVals };
  if (ui.page === 'PlayModes' && S.me.banUntil > srvNow()) return { name: 'Banned', live: bannedVals };
  if (ui.page === 'PlayModes') return { name: 'PlayModes', live: () => ({ online: S.online, rooms: S.rooms }) };
  if (ui.page === 'Main') { const dk = store.get('dark'), m = S.me.g === 'm'; return { name: m ? (dk ? 'MainBlueDark' : 'MainBlue') : (dk ? 'MainDark' : 'Main'), live: mainVals, extraCss: charCss }; }
  if (ui.page === 'Friends') return { name: 'Friends', logic: false, live: friendsVals };
  if (ui.page === 'FriendsInvites') return { name: 'FriendsInvites', logic: false, live: invitesVals };
  if (ui.page === 'ChatList') return { name: 'ChatList', logic: false, live: chatListVals };
  if (ui.page === 'Chat') { if (!fr(ui.chatWith)) { ui.page = 'ChatList'; return chooseScreen(); } return { name: 'Chat', key: 'c' + ui.chatWith, logic: false, live: chatVals }; }
  if (ui.page === 'DateHub') return { name: 'DateHub', logic: false, live: dateHubVals };
  if (ui.page === 'Hearts' || ui.page === 'Profile') { ui.sheet = ui.page; ui.page = 'Main'; return chooseScreen(); }
  if (ui.page === 'TxHistory') return { name: 'TxHistory', logic: false, live: txVals };
  if (ui.page === 'DailyReward') return { name: 'DailyReward', logic: false, live: dailyVals };
  if (ui.page === 'Settings') return { name: 'Settings', logic: false, live: settingsVals };
  if (ui.page === 'Achievements') return { name: 'Achievements', logic: false, live: achVals };
  if (ui.page === 'InviteFriends') return { name: 'InviteFriends', logic: false, live: inviteFVals };
  if (ui.page === 'Legal') return { name: 'Legal' };
  if (ui.page === 'DeleteAccount') return { name: 'DeleteAccount', live: () => ({ hearts: fmt(S.me.hearts) }) };
  return { legacy: ui.page };
}
function roomScreen(r) {
  const p = r.phase;
  if (p === 'start') return { name: 'GameStart', live: startVals };
  if (p === 'pick') { const side = r.pick.side; return { name: side === 'f' ? (S.me.g === 'f' ? 'Round2PickHer' : 'Round2Pick') : 'Round3Pick', logic: false, live: pickVals, key: 'pick' + r.round }; }
  const tb = r.mode !== 'main', cx = charCss;
  if (tb && p === 'intro') return { name: 'TurboPair', logic: false, live: tPairVals, key: 'tp' + r.round, extraCss: cx };
  if (tb && p === 'result') return { name: 'TurboBetween', live: tBetweenVals, key: 'tb' + r.round, extraCss: cx };
  if (tb && p === 'final') return { name: 'TurboFinal', live: tFinalVals, extraCss: cx };
  if (p === 'intro' && r.mode === 'main' && r.round === 4) { const mu = r.game && r.game.pair && r.game.pair.why === 'mutual'; return { name: mu ? 'Round4Intro' : 'Round4IntroRandom', live: r4Vals, key: 'intro' + r.round }; }
  if (p === 'intro' && r.mode === 'main' && r.round === 5) return { name: 'Round5Intro', live: introVals, key: 'intro' + r.round };
  if (p === 'intro') return { name: 'RoundIntro', live: introVals, key: 'intro' + r.round };
  if (p === 'play') { const gid = r.game && r.game.id, A = MGA[gid], pr = r.game && r.game.pair;
    if (A && pr) { const R = (G[gid].both ? 'd' : (pr.see === S.me.uid ? 's' : 'd')); const lock = !G[gid].both && R === 's';
      return { name: A.d, key: 'mg' + r.round, logic: false, live: () => mgVals(gid, A, R), extraCss: (lock ? 'button{pointer-events:none;opacity:.55}' : '') + (A.css || '') }; }
    return { legacy: 'play' }; }
  if (p === 'result') return { name: 'RoundResult', live: resultVals, key: 'res' + r.round };
  if (p === 'secret') return { name: 'SecretPick', logic: false, live: secretVals };
  if (p === 'final') return { name: 'FinalStandings', live: finalVals };
  if (p === 'pickfinal') return { name: 'FinalSecret', logic: false, live: finalPickVals };
  if (p === 'reveal') { const m = r.match; if (!m) return { name: 'FinalNoMatch', live: noMatchVals }; return { name: m.ok ? 'FinalResult' : 'FinalMatchNoKey', live: matchVals }; }
  return { legacy: 'wait' };
}

// ----- registration -----
function pinVals() {
  const v = {}; const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'];
  keys.forEach((k, i) => { v['k' + i] = k === '<' ? '⌫' : k; v['p' + i] = () => { if (!k) return; ui.pin = k === '<' ? ui.pin.slice(0, -1) : (ui.pin + k).slice(0, 4); ui.pinErr = ''; render(true); }; });
  for (let i = 0; i < 6; i++) { v['d' + i] = ui.pin[i] ? '•' : ''; v['b' + i] = i === ui.pin.length ? '2px solid #D63A5E' : '1px solid #E4CBD0'; }
  return { ...v, title: 'PIN кодоо оруул', sub: `+976 ${ui.phone.slice(0, 4)} ${ui.phone.slice(4)} · 4 оронтой PIN`, done: ui.pin.length === 4, btn: 'Нэвтрэх / Бүртгүүлэх', err: ui.pinErr || 'Шинэ дугаар бол энэ PIN-ээр бүртгэл үүснэ', errC: ui.pinErr ? '#B3263F' : '#7A5C66' };
}
async function doLogin(force) {
  const res = await fetch('/login?id=' + uid, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: ui.phone, pin: ui.pin, force: !!force }) }).then(r => r.json()).catch(() => ({ ok: false, err: 'Холболт тасарлаа' }));
  if (res.busy) { ui.devBusy = { dev: res.dev, ago: res.ago }; render(true); return; }
  if (!res.ok) { ui.pinErr = res.err; ui.pin = ''; render(true); return; }
  const sv = store.get('save') || {}; store.set('save', { ...sv, phone: ui.phone, pin: res.pin });
  if (res.uid !== uid) { uid = res.uid; store.set('uid', uid); ui.flow = null; connect(); return; }
  ui.flow = res.isNew || !S.me.nm ? 'reg1' : null; render(true);
}
function reg1Vals(v) {
  const g = ui.reg.g; const y = new Date().getFullYear();
  const opt = (a, b, sel, f = x => x) => Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => `<option value="${n}"${n === sel ? ' selected' : ''}>${f(n)}</option>`).join('');
  return { sub: 'Нэр, нас, хүйсээ оруулна. 3 богино алхам.',
    pickM: () => { ui.reg.g = 'm'; render(true); }, pickF: () => { ui.reg.g = 'f'; render(true); },
    mB: g === 'm' ? '2px solid #2B63E0' : '1px solid #E4CBD0', mBg: g === 'm' ? '#E4ECF7' : '#FFFFFF', mC: g === 'm' ? '#1D4BB0' : '#2B1A22',
    fB: g === 'f' ? '2px solid #D63A5E' : '1px solid #E4CBD0', fBg: g === 'f' ? '#FFE3EA' : '#FFFFFF', fC: g === 'f' ? '#9E2244' : '#2B1A22',
    yearOpts: opt(y - 60, y - 18, ui.reg.y || 2000).split('').join(''), monthOpts: opt(1, 12, ui.reg.mo || 1, n => n + ' сар'), dayOpts: opt(1, 31, ui.reg.d || 1) };
}
function reg3Vals() {
  const L = ['INTJ', 'INFP', 'ENFP', 'ESTJ', 'ISFJ', 'ENTP', 'Мэдэхгүй'];
  return { mbtis: L.map(l => { const on = ui.reg.mbti === l; return { l, pick: () => { ui.reg.mbti = on ? '' : l; render(true); }, bg: on ? '#2B1A22' : '#FFFFFF', color: on ? '#FFFFFF' : '#2B1A22', border: on ? '1px solid #2B1A22' : '1px solid #E4CBD0' }; }) };
}

// ----- home -----
function mainVals() {
  const me = S.me, fr = S.friends || [];
  const st = f => !f.on ? ['Офлайн', '#7A5C66'] : f.scene === 'room' ? ['Тоглож байна', '#9C5B12'] : f.scene === 'date' ? ['Болзоонд байна', '#C42F55'] : ['Онлайн', '#2E7D5B'];
  return { ini: ini(me.nm), nm: me.nm, sid: me.sid, hearts: fmt(me.hearts), online: S.online, fcount: fr.length, dateSub: (S.invIn || []).length ? `${S.invIn.length} шинэ урилга` : me.keys ? 'Түлхүүртэй' : `${me.freeDates} үнэгүй болзоо`,
    fon: fr.filter(f => f.on).length, noFriendsTxt: '', noFriends: !fr.length, charSvg: mySvg(),
    unread: fr.reduce((n, f) => n + (f.unread || 0), 0) || 0,
    friends: fr.slice().sort((a, b) => b.on - a.on || a.nm.localeCompare(b.nm)).map(f => ({ ...frRow(f), bg: f.on ? palOf(f.uid)[0] : '#EDE6E8', fg: f.on ? palOf(f.uid)[1] : '#6B5A60' })) };
}
function queueVals() {
  const q = S.queue, wait = Math.max(0, q.botIn - (Date.now() - recvAt));
  const dots = (n) => Array.from({ length: q.per }, (_, i) => ({ on: i < n }));
  const need = (n) => n >= q.per ? 'Бүрдсэн' : `${q.per - n} хүн хүлээж байна`;
  return { mname: q.name, cnt: `${q.m + q.f}/${q.per * 2}`, m: q.m, f: q.f, per: q.per, mst: need(q.m), fst: need(q.f), ms: dots(q.m), fs: dots(q.f),
    hint: wait > 0 ? `Хүн дутвал ${Math.ceil(wait / 1000)} секундын дараа бот нэмэгдэнэ (тест)` : 'Өрөө бүрдүүлж байна…' };
}
// ----- lobby park -----
const SHIRT = ['#2B63E0', '#8E7CC3', '#2E9E6B', '#D63A5E', '#E0A100', '#3F6FC9', '#C8323C', '#1F8A9E'];
const hsh = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
function parkChar(p, me) {
  const k = me ? 1.15 : 1, skc = me ? S.me.sc : p.sc, col = skc && skc.deel ? skc.deel : SHIRT[hsh(p.uid) % SHIRT.length], hair = p.g === 'f' ? ['#5A3A2E', '#7A4E35', '#3B2A44'][hsh(p.uid) % 3] : '#2B1A22';
  const ring = me ? `<ellipse class="gr" cx="0" cy="2" rx="${24 * k}" ry="${7 * k}" fill="none" stroke="${p.g === 'f' ? '#FF8FAD' : '#7DB2FF'}" stroke-width="3"/>` : '';
  const back = p.g === 'f' ? `<rect x="${-13 * k}" y="${-50 * k}" width="${26 * k}" height="${30 * k}" rx="${12 * k}" fill="${hair}"/>` : '';
  return `<g data-k="${esc(p.uid)}" style="transform: translate(${p.x}px, ${p.y}px); transition: transform .5s ease-out"><g class="bob">${ring}<ellipse cx="0" cy="2" rx="${18 * k}" ry="${5 * k}" fill="rgba(0,0,0,0.18)"/>${back}<rect x="${-7 * k}" y="${-18 * k}" width="${6 * k}" height="${18 * k}" rx="${3 * k}" fill="#3B2A44"/><rect x="${1 * k}" y="${-18 * k}" width="${6 * k}" height="${18 * k}" rx="${3 * k}" fill="#3B2A44"/><rect x="${-12 * k}" y="${-40 * k}" width="${24 * k}" height="${26 * k}" rx="${9 * k}" fill="${col}"/><circle cx="0" cy="${-50 * k}" r="${12 * k}" fill="#F5D0B5"/><path d="M${-12 * k} ${-52 * k} Q${-11 * k} ${-64 * k} 0 ${-64 * k} Q${11 * k} ${-64 * k} ${12 * k} ${-52 * k} Q${5 * k} ${-58 * k} 0 ${-57 * k} Q${-6 * k} ${-58 * k} ${-12 * k} ${-52 * k}Z" fill="${hair}"/></g></g>`;
}
function walkTo(x, y) { post({ t: 'move', x: Math.round(x), y: Math.round(y) }); }
function qLongVals(v, inst) {
  const q = S.queue, dot = (n, g) => Array.from({ length: q.per }, (_, i) => ({ bg: i < n ? (g === 'm' ? '#D5E3FA' : '#FAD4DC') : '#FFFFFF', bd: i < n ? '0' : '2px dashed #DDBFC6' }));
  const st = n => n >= q.per ? ['Бүрдсэн', '#2E9E6B'] : [`${q.per - n} хүн дутуу`, '#C42F55'];
  const w = Math.floor((q.waited + Date.now() - recvAt) / 60000), few = q.m < q.f ? 'эрэгтэй' : 'эмэгтэй';
  if (inst && inst.state.n && !ui.notifyAsked) { ui.notifyAsked = true; try { Notification.requestPermission(); } catch {} } ui.notifyOn = !!(inst && inst.state.n);
  return { m: q.m, f: q.f, per: q.per, mst: st(q.m)[0], mc: st(q.m)[1], fst: st(q.f)[0], fc: st(q.f)[1], ms: dot(q.m, 'm'), fs: dot(q.f, 'f'), waitT: `${w} минут хүлээлээ`,
    fewT: `Одоо ${few} тоглогч цөөн байна.`, tb: (S.tbWait || 0) + ' хүн' };
}
const EMO = ['👋 Даллаж байна', '😂 Инээж байна', '👏 Алга ташиж байна', '❤️ Зүрх', '💃 Бүжиглэж байна', '🎤 Дуулж байна', '🕺 Бүжиг 2', '🌀 Эргэлдэж байна'];
const EMOC = [0, 0, 0, 0, 0, 300, 300, 500];
const lead = (pl, t) => { const b = (pl || []).slice().sort((x, y) => y.sc - x.sc)[0]; return b && b.sc ? `${t}: ${b.me ? 'Та' : b.nm} · ${b.sc}` : `${t}: —`; };
function lgPlayers(pl, extra) { return pl.slice().sort((x, y) => y.sc - x.sc).map((p, i, A) => ({ rank: String(i + 1), name: (i === 0 && p.sc ? extra + ' · ' : '') + (p.me ? 'Та' : p.nm), score: p.sc, line: i < A.length - 1 ? '1px solid #EAD8DB' : 'none', ...p })); }
const FACES = [['Морь', 'М', '#F7C9A9'], ['Тэмээ', 'Т', '#F1E3C8'], ['Хонь', 'Х', '#DCE6F2'], ['Ямаа', 'Я', '#E3F3EA']];
function luckVals() {
  const L = S.queue.lg.luck, ph = L.ph, mine = L.mine, show = mine !== null || ph !== 'guess', face = ph === 'roll' ? Math.floor(Date.now() / 90) % 4 : (L.res ?? (mine ?? 0));
  const players = lgPlayers(L.players, 'Хамгийн азтай').map(p => { const g = p.g, hit = ph === 'result' && g === L.res, miss = ph === 'result' && g !== null && g !== L.res, lab = g === null ? 'Бодож байна' : (show || p.me ? FACES[g][0] : 'Сонгосон');
    return { ...p, score: p.sc, guess: hit ? lab + ' +1' : lab, guessColor: hit ? '#FFFFFF' : miss ? '#7A5C66' : '#2B1A22', guessBg: hit ? '#2E9E6B' : g === null ? '#F4E6E6' : '#EDD8DA' }; });
  return { opts: FACES.map((f, i) => ({ name: f[0], short: f[1], color: f[2], on: mine === i ? 'true' : 'false', s0: i === 0, s1: i === 1, s2: i === 2, s3: i === 3, pick: () => ph === 'guess' && post({ t: 'luck', v: i }), bg: mine === i ? '#FFE3EA' : '#FFFFFF', border: mine === i ? '2px solid #D63A5E' : '1px solid #E4CBD0' })),
    players, count: players.length, secs: ph === 'roll' ? '' : secs(L.end), headline: ph === 'guess' ? (mine === null ? 'Юу буух вэ?' : 'Таны таамаг: ' + FACES[mine][0]) : ph === 'roll' ? 'Шагай хаяж байна…' : FACES[L.res][0] + ' буулаа!',
    subline: ph === 'guess' ? 'Шагай хаяхад' : ph === 'roll' ? 'Аз хэнд тусах бол' : (mine === L.res ? 'Та таалаа! +1 аз' : 'Дараагийн удаа'), faceShort: FACES[face][1], faceBg: FACES[face][2], f0: face === 0, f1: face === 1, f2: face === 2, f3: face === 3, shagaiCls: ph === 'roll' ? 'shake' : 'pop' };
}
function quizVals() {
  const Q = S.queue.lg.quiz, Lt = ['А', 'Б', 'В'], s = secs(Q.end);
  const opts = Q.a.map((t, k) => { const on = Q.mine === k, right = Q.rv && k === Q.c, wrong = Q.rv && on && k !== Q.c;
    return { text: t, letter: Lt[k], on: on ? 'true' : 'false', pick: () => !Q.rv && Q.mine === null && post({ t: 'quiz', v: k }), bg: right ? '#E3F3EA' : wrong ? '#FBE3E6' : on ? '#FFE3EA' : '#FFFFFF',
      border: right ? '2px solid #2E9E6B' : wrong ? '2px solid #B3263F' : on ? '2px solid #D63A5E' : '1px solid #E4CBD0', letterBg: right ? '#2E9E6B' : on ? '#D63A5E' : '#EDD8DA', letterColor: right || on ? '#FFFFFF' : '#9E2244', tag: right ? 'Зөв' : wrong ? 'Буруу' : '', tagColor: right ? '#2E7D5B' : '#B3263F' }; });
  return { qn: '', secs: s, question: Q.q, pct: Q.rv ? 0 : Math.round(s / 8 * 100), opts, players: lgPlayers(Q.players, 'Хамгийн ухаантай'),
    status: Q.rv ? (Q.mine === Q.c ? 'Зөв! +1 оноо' : Q.mine === null ? 'Хариулж амжсангүй' : 'Дараагийн асуултад амжилт') : Q.mine === null ? `${Q.players.length} хүнээс ${Q.answered} нь хариулсан` : 'Хариулт илгээгдлээ · бусдыг хүлээж байна' };
}
function lprofVals() {
  const p = (S.queue.people || []).find(x => x.uid === ui.lprof) || { nm: '—' }, [bg, fg] = GBG[p.g] || GBG.f, y = p.p && p.p.birth ? new Date().getFullYear() - +p.p.birth.slice(0, 4) : 0;
  const sent = (S.reqOut || []).includes(p.uid);
  return { l: ini(p.nm), fg, title: p.nm + (y > 0 && y < 100 ? ', ' + y : ''), games: p.games || 0, dates: p.dates || 0, tags: (p.p && p.p.interests) || [], frT: p.fr ? 'Найз ✓' : sent ? 'Хүсэлт илгээсэн' : 'Найзын хүсэлт',
    freq: () => !p.fr && !sent && post({ t: 'freq', to: p.uid, src: 'Хүлээлгийн өрөөнөөс' }) };
}
function hgiftVals() {
  const cf = ui.hgChat && fr(ui.hgift), p = cf ? { uid: cf.uid, nm: cf.nm, g: cf.g } : (S.queue && (S.queue.people || []).find(x => x.uid === ui.hgift)) || (S.date && S.date.withId === ui.hgift ? { uid: ui.hgift, nm: S.date.with, g: S.date.wg } : { nm: '—' });
  const [bg, fg] = GBG[p.g] || GBG.f, A = cf ? [100, 500, 1000] : [100, 500, 1000, 5000], amt = Math.min(ui.hgAmt || (cf ? 100 : 1000), cf ? 1000 : 5000), ok = amt <= S.me.hearts;
  return { l: ini(p.nm), fg, nm: p.nm, chips: A.map(x => ({ t: fmt(x), on: x === amt ? 'true' : 'false', bg: x === amt ? '#D63A5E' : '#FFFFFF', c: x === amt ? '#FFFFFF' : '#2B1A22', b: x === amt ? '0' : '1px solid #E4CBD0', pick: () => { ui.hgAmt = x; render(true); } })),
    amt: fmt(amt), fee: fmt(Math.round(amt * .2)), gets: fmt(Math.round(amt * .8)), bal: fmt(S.me.hearts), balCls: '', btn: ok ? fmt(amt) + ' зүрх илгээх' : 'Зүрх хүрэлцэхгүй', btnBg: ok ? '#D63A5E' : '#C9B3BA',
    send: () => { if (!ok) return; post({ t: cf ? 'cgift' : 'hgift', to: p.uid, amt }); ui.hgSent = { n: Math.round(amt * .8), t: Date.now() }; render(true); },
    sub: cf ? 'Чатаар · найздаа' : S.date ? 'Болзооны үеэр' : 'Хүлээлгийн өрөөнд', showSent: !!(ui.hgSent && Date.now() - ui.hgSent.t < 2500), sentT: `${p.nm}-д ${fmt(ui.hgSent ? ui.hgSent.n : 0)} зүрх очлоо!`, flyCls: 'fly1' };
}
function emotesVals() {
  const me = S.me, own = me.emotesOwned || [], v = { me: me.nm, active: ui.emoteAt && Date.now() - ui.emoteAt < 3000 };
  EMOC.forEach((c, i) => { const on = v.active && ui.emoteI === i; v['play' + i] = () => { if (c && !own.includes(i) && me.hearts < c) return toast('Зүрх хүрэлцэхгүй'); post({ t: 'emote', v: i }); ui.emoteI = i; ui.emoteAt = Date.now(); render(true); };
    v['ring' + i] = on ? 'r1' : ''; v['bg' + i] = on ? '#FFE3EA' : '#FFFFFF'; v['show' + i] = on; });
  return v;
}
function lobbyVals() {
  const n2 = (S.queue.people || []).length;
  const q = S.queue, ppl = (q.people || []).slice().sort((a, b) => a.y - b.y), me = ppl.find(p => p.uid === S.me.uid) || { x: 195, y: 520 };
  const wait = Math.max(0, q.botIn - (Date.now() - recvAt));
  const needM = Math.max(0, q.per - q.m), needF = Math.max(0, q.per - q.f);
  const need = !needM && !needF ? 'Бүрдлээ! Эхэлж байна…' : [needM ? needM + ' эр' : '', needF ? needF + ' эм' : ''].filter(Boolean).join(', ') + ' ирэхэд эхэлнэ';
  return { people: ppl.map(p => parkChar(p, p.uid === S.me.uid)).join(''),
    tags: ppl.map(p => ({ go: () => { if (p.uid !== S.me.uid) { ui.lprof = p.uid; render(true); } }, x: p.x, y: p.y + 8, nm: p.uid === S.me.uid ? p.nm + ' (Та)' : p.nm, bg: p.uid === S.me.uid ? 'rgba(214,58,94,0.92)' : 'rgba(0,0,0,0.38)', dot: p.g === 'f' ? '#FF8FAD' : '#7DB2FF' })),
    bubbles: ppl.filter(p => p.bubble || p.emote >= 0).map(p => ({ k: p.uid + ':' + (p.emote >= 0 ? 'e' + p.emote : p.bubble), x: Math.min(250, Math.max(8, p.x - 20)), y: p.y - 112, m: p.emote >= 0 ? EMO[p.emote] : p.bubble })),
    cnt: `${q.m + q.f}/${q.per * 2}`, m: q.m, f: q.f, c1: lead(q.lg && q.lg.luck.players, 'Азтай'), c2: lead(q.lg && q.lg.quiz.players, 'Ухаантай'),
    need: wait > 0 && (needM || needF) ? `${need} · бот ${Math.ceil(wait / 1000)}с` : need, rangeLabel: 'Газар дээр дарж алхаарай',
    ...(q.party ? { need: q.host ? (n2 >= 2 ? `Код ${q.code} · ${n2} хүн · Эхлүүлэх ›` : `Код ${q.code} · найзуудаа урь`) : `Код ${q.code} · ${n2} хүн · эзэн эхлүүлнэ`, cnt: `${n2}/10`, c1: lead(q.lg && q.lg.luck.players, 'Азтай'), c2: lead(q.lg && q.lg.quiz.players, 'Ухаантай') } : {}),
    walk: (e, el) => { if (Date.now() - (ui.joyT || 0) < 1500 || ui.joy) return; const r = el.getBoundingClientRect(); walkTo((e.clientX - r.left) / r.width * 390, (e.clientY - r.top) / r.height * 844); },
    joy: (e, el) => { ui.joyT = Date.now(); if (e.preventDefault) e.preventDefault(); const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dir = ev => { const dx = ev.clientX - cx, dy = ev.clientY - cy, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
      let d = dir(e), pos = [me.x, me.y]; ui.joy = [d[0] * 14, d[1] * 14]; render(true);
      const step = () => { pos = [Math.max(20, Math.min(370, pos[0] + d[0] * 34)), Math.max(345, Math.min(600, pos[1] + d[1] * 34))]; walkTo(pos[0], pos[1]); };
      step(); clearInterval(ui.joyIv); ui.joyIv = setInterval(step, 220);
      const mv = ev => { d = dir(ev); ui.joy = [d[0] * 14, d[1] * 14]; };
      const up = () => { clearInterval(ui.joyIv); ui.joyT = Date.now(); setTimeout(() => { ui.joy = null; render(true); }, 0); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); render(true); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); },
    jx: ui.joy ? ui.joy[0] : 0, jy: ui.joy ? ui.joy[1] : 0, send: () => sendMsg() };
}
// ----- мини тоглоом (дизайн) -----
function mgVals(gid, A, R) {
  const r = S.room, g = G[gid], pr = r.game.pair; if (!pr) return {};
  const left = Math.max(0, pr.left - (pr.fin ? 0 : Date.now() - recvAt)), partner = pr.partner, [pbg, pfg] = GBG[pr.pg] || GBG.f;
  ui.mgMem = ui.mgMem && ui.mgMem.k === r.round ? ui.mgMem : { k: r.round };
  const c = { partner, myG: S.me.g, now: srvNow(), left, mem: ui.mgMem, act: (a, v, rr) => window.__mgAct ? window.__mgAct(a, v === undefined ? null : v, rr) : post({ t: 'act', a, v: v === undefined ? null : v, r: rr || R }) };
  c.solo = !!pr.solo; c.side = pr.see === S.me.uid ? 's' : 'd';
  let v = {}; try { v = A.vals(pr.s, R, c) || {}; if (c.solo && !g.both) v = { ...v, bub: (A.vals(pr.s, 's', c) || {}).bub }; } catch (e) { console.warn(e); }
  const pct = Math.round(Math.min(1, g.got(pr.s) / g.total(pr.s)) * 100);
  const head = r.mode !== 'main' ? `${r.mode === 'turbo' ? 'ТУРБО' : 'ӨРӨӨ'} · РАУНД ${r.round}/${r.rounds}` : `РАУНД ${r.round} · ТА + ${String(partner).toUpperCase()}`;
  return { ...v, hRound: head, hProg: v.prog || pct + '%', hScore: fmt(pr.fin ? pr.score : score(gid, pr.s, left)), hTime: mmss(left),
    hRole: v.role || (g.both ? 'Хоёулаа зэрэг тоглоно' : R === 's' ? `Та: харна · ${partner}: хийнэ` : `Та: хийнэ · ${partner}: харна`),
    pL: ini(partner), pBg: pbg, pFg: pfg, pLine: g.both ? `${partner} · хамт тоглож байна` : R === 's' ? `Та харж байна → ${partner}-д хэлээрэй` : `${partner} · зааж байна`,
    bub: v.bub || '«' + esc(g.sub) + '»', fin: !!pr.fin, finT: pct >= 100 ? 'Дууслаа! 🎉' : 'Хугацаа дууслаа', finScore: fmt(pr.score) + ' оноо' };
}
// ----- turbo -----
function tqVals() {
  const q = S.queue, ppl = q.people || [], v = {};
  const ms = ppl.filter(p => p.g === 'm'), fs = ppl.filter(p => p.g === 'f');
  for (let i = 0; i < 4; i++) { v['m' + i] = ms[i] ? 1 : 0.15; v['f' + i] = fs[i] ? 1 : 0.15; v['mn' + i] = ms[i] ? (ms[i].uid === S.me.uid ? 'Та' : ms[i].nm) : 'Хоосон'; v['fn' + i] = fs[i] ? (fs[i].uid === S.me.uid ? 'Та' : fs[i].nm) : 'Хоосон'; }
  const wait = Math.max(0, q.botIn - (Date.now() - recvAt)), ready = Math.min(q.m, q.f) >= 2;
  return { ...v, cnt: `${ppl.length}/8`, go: false, mc: ready ? '#2E7D5B' : '#7A5C66',
    msg: ready ? 'Хүрэлцээтэй! Удахгүй эхэлнэ…' : wait > 0 ? `Хүн дутвал ${Math.ceil(wait / 1000)} сек дараа бот нэмэгдэнэ (тест)` : 'Өрөө бүрдүүлж байна…' };
}
function tPairVals() {
  const r = R(), gm = r.game && G[r.game.id], p = r.game && r.game.pair; if (!gm || !p) return {};
  const el = Date.now() - (ui.tpAt && ui.tpKey === r.round ? ui.tpAt : (ui.tpKey = r.round, ui.tpAt = Date.now()));
  const opp = r.players.filter(x => x.g !== S.me.g), spinning = el < 2000;
  const nm = spinning ? (opp[Math.floor(el / 140) % opp.length] || {}).nm : p.partner;
  return { round: r.round, rounds: r.rounds, spin: spinning ? 'Сугалж байна…' : 'Таны хос', nm, done: !spinning, op: spinning ? 0.25 : 1, hop: spinning ? 'ch a-idle' : 'ch a-hearts',
    lsvg: mySvg(), rsvg: svgOf(r.players.find(x => x.uid === p.partnerId) || { g: p.pg || (S.me.g === 'm' ? 'f' : 'm') }), gname: gm.name, gdesc: (gm.both ? 'Хамтдаа · ' : '') + Math.round(gm.dur / 1000) + ' сек · ' + gm.sub,
    others: (r.game.board || []).filter(b => b.mid !== S.me.uid && b.fid !== S.me.uid).map(b => ({ m: b.m, f: b.f })), cd: secs(r.end) };
}
function tLists(r) {
  const mk = g => r.players.filter(p => p.g === g).sort((a, b) => b.sc - a.sc).map((p, i) => ({ rank: i + 1, nm: p.uid === S.me.uid ? 'Та' : p.nm, sc: p.sc, bg: p.uid === S.me.uid ? '#FFF6DA' : '#FFFFFF' }));
  return { men: mk('m'), women: mk('f') };
}
function tBetweenVals() {
  const r = R(), h = r.history[r.history.length - 1]; if (!h) return {};
  const my = h.pairs.find(x => x.mid === S.me.uid || x.fid === S.me.uid) || {}; const pid = my.mid === S.me.uid ? my.fid : my.mid;
  const pnm = my.mid === S.me.uid ? my.f : my.m; const pp = r.players.find(x => x.uid === pid) || {};
  const say = m => post({ t: 'chat', m });
  const said = (r.chat || []).filter(c => c.uid === S.me.uid || c.uid === pid).slice(-3).map(c => ({ nm: c.me ? 'Та' : c.nm, m: c.m, col: c.me ? '#1D4BB0' : '#C42F55' }));
  const last = r.round >= r.rounds;
  return { round: r.round, rounds: r.rounds, title: (my.pct || 0) >= 100 ? 'Сайн тогллоо!' : 'Раунд дууслаа', msvg: mySvg(), psvg: svgOf(pp.uid ? pp : { g: S.me.g === 'm' ? 'f' : 'm' }),
    who: `Та + ${pnm || '—'} · ${h.gname}`, pts: '+' + fmt(my.score || 0), det: (my.pct || 0) >= 100 ? `100% · ${((my.left || 0) / 1000).toFixed(1)} сек үлдсэн` : `${my.pct || 0}% · хугацаа дууссан`,
    talk: `${pnm || 'Хостойгоо'} ярилцах · ${mmss(r.end - srvNow())}`, q0: () => say('Хаха, сайн байлаа'), q1: () => say('Чи их хурдан юм'), q2: () => say('Дахиад тоглоё'), said,
    ...tLists(r), next: last ? `Эцсийн дүн · ${mmss(r.end - srvNow())}` : `Раунд ${r.round + 1} · шинэ хос сугална ${mmss(r.end - srvNow())}`, foot: last ? 'Дараа нь таалагдсан хүнээ нууцаар сонгоно' : `${r.rounds}-р раундын дараа эцсийн дүн гарна` };
}
function tFinalVals() {
  const r = R(), all = r.players.slice().sort((a, b) => b.sc - a.sc), nmOf = p => p ? (p.uid === S.me.uid ? 'Та' : p.nm) : '';
  return { ...tLists(r), p1: nmOf(all[0]), p2: nmOf(all[1]), p3: nmOf(all[2]), p1svg: svgOf(all[0]), p2svg: svgOf(all[1]), p3svg: svgOf(all[2]), cd: secs(r.end) };
}
// ----- room -----
const R = () => S.room;
const meIn = () => R().players.find(p => p.uid === S.me.uid);
function startVals() {
  const r = R(); const L = g => r.players.filter(p => p.g === g).map(p => ({ l: ini(p.nm), nm: p.uid === S.me.uid ? 'Та' : p.nm }));
  return { cnt: `${r.players.length} / ${r.players.length}`, men: L('m'), women: L('f'), rounds: r.rounds, mins: r.mode === 'main' ? 15 : 5 };
}
const KIND = { rand: 'САНАМСАРГҮЙ ХОС', pickf: 'ЭМЭГТЭЙ СОНГОСОН', pickm: 'ЭРЭГТЭЙ СОНГОСОН', mutual: 'ХАРИЛЦАН + САНАМСАРГҮЙ', new: 'ШИНЭ ХҮНТЭЙ' };
function introVals() {
  const r = R(), gm = r.game && G[r.game.id], p = r.game && r.game.pair; if (!gm) return {};
  const mine = S.me.g === 'm'; const other = p ? p.partner : '—';
  const common = p && p.common.length ? `Та хоёр хоёулаа ${p.common.slice(0, 2).join(', ').toLowerCase()} дуртай` : (p && p.why === 'mutual' ? 'Та хоёр бие биеэ сонгосон!' : 'Шинэ хүнтэй танилцах боломж');
  const tip = r.mode === 'turbo' ? ['Турбо:', 'шагналгүй, хөгжилдөх горим. Хамт тоглож, ярилцаарай.'] : r.round === 1 ? ['Ялсан хос давуу эрх авна.', 'Эмэгтэй нь Раунд 2-т, эрэгтэй нь Раунд 3-т хамгийн түрүүнд хосоо сонгоно.'] : r.round === 5 ? ['Сүүлийн раунд', '— финалын өмнөх боломж!'] : ['Хамтдаа', 'ярилцаж байж оноо авна.'];
  const solo = p && p.solo;
  return { round: r.round, rounds: r.rounds, kind: r.mode === 'turbo' ? 'ТУРБО' : KIND[r.plan] || '', al: mine ? ini(S.me.nm) : ini(other), an: mine ? 'Та' : other, bl: mine ? ini(other) : ini(S.me.nm), bn: mine ? other : 'Та',
    common, tipB: tip[0], tip: tip[1], gkind: gm.both ? 'ХАМТДАА' : 'ЯРИЛЦАХ', gname: gm.name, gdur: Math.round(gm.dur / 60000 * 10) / 10 + ' мин',
    s1: solo ? 'Хос тань бот тул хоёр талыг нь та тоглоно.' : (p && p.see === S.me.uid ? 'Та: ' + gm.see : 'Хос тань: ' + gm.see), s2: solo ? gm.sub : (p && p.doo === S.me.uid ? 'Та: ' + gm.doo : 'Хос тань: ' + gm.doo), s3: gm.sub, cd: secs(r.end) };
}
function bannedVals() {
  const me = S.me, n = Math.max(1, me.leaves), ms = Math.max(0, me.banUntil - srvNow()), hh = Math.floor(ms / 3600000), mm = Math.floor(ms / 60000) % 60, ss = Math.floor(ms / 1000) % 60;
  const cost = [5000, 10000, 20000][Math.min(2, n - 1)];
  return { locked: ms > 0, free: ms <= 0, bal: fmt(me.hearts), balCls: '', banH: [24, 48, 72][Math.min(2, n - 1)], nth: n, left: `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, cost: fmt(cost), why: me.banWhy || `Тоглолтын дундаас гарсан · ${n} дэх удаа.`,
    pay: () => me.hearts >= cost ? post({ t: 'unban' }) : toast('Зүрх хүрэлцэхгүй байна') };
}
function truthVals() {
  const d = S.date, T = d.truth, mineW = T.from === 'me', w = ui.tw || (ui.tw = { s: ['', '', ''], lie: -1 });
  const TPL = ['Би ___ -д ажилладаг', 'Би өөрийн бизнестэй', 'Би өөрийн байртай', 'Би ___ машинтай', 'Би ___ улсад очсон', 'Би ___ хэлээр ярьдаг', 'Би ___ тоглож чадна', 'Би хоол маш сайн хийдэг'];
  const guess = (!mineW && T.ph !== 'write') || (mineW && T.ph === 'done'), write = mineW && T.ph === 'write', sent = mineW && T.ph === 'guess', done = T.ph === 'done', right = T.guess === T.lie;
  const ready = w.s.every(x => x.trim().length > 2) && w.lie >= 0, v = { nm: d.with, l: ini(d.with) };
  [0, 1, 2].forEach(i => { v['m' + i] = w.s[i]; v['on' + i] = (e, el) => { w.s[i] = el.value; }; v['lb' + i] = w.lie === i ? '#2B1A22' : '#FFFFFF'; v['lc' + i] = w.lie === i ? '#FFFFFF' : '#7A5C66'; v['l' + i] = () => { w.lie = i; render(true); }; });
  return { ...v, guess: guess || (!mineW && T.ph === 'write'), write, sent, done, notDone: !done,
    cards: (T.s.length ? T.s : ['…', '…', '…']).map((t, i) => { const isLie = i === T.lie, mine = T.guess === i;
      return { k: 'c' + i, t: !mineW && T.ph === 'write' ? d.with + ' бичиж байна…' : t, n: String(i + 1), pick: () => !mineW && T.ph === 'guess' && post({ t: 'truth', op: 'guess', v: i }), bg: !done ? '#FFFFFF' : isLie ? '#FDE3E8' : '#E3F3EA', b: mine ? '2px solid #2B1A22' : '1px solid #E4CBD0', tag: !done ? '' : isLie ? 'ХУДАЛ' : 'Үнэн', tagC: isLie ? '#B3263F' : '#2E7D5B', cls: '' }; }),
    res: mineW ? (right ? d.with + ' зөв таалаа!' : d.with + ' хуурууллаа!') : (right ? 'Зөв таалаа!' : 'Хуурууллаа! Асууж үзээрэй'), resC: right ? '#2E7D5B' : '#B3263F', right,
    toWrite: () => { ui.tw = null; post({ t: 'truth', op: 'swap' }); },
    tpls: TPL.map((t, j) => ({ k: 't' + j, t, use: () => { const e = w.s.findIndex(x => !x.trim()); w.s[e < 0 ? 2 : e] = t; ui.twPaint = (ui.twPaint || 0) + 1; render(true); fillTW(); } })),
    sendBg: ready ? '#D63A5E' : '#E4CBD0', send: () => ready && post({ t: 'truth', op: 'send', s: w.s, lie: w.lie }) };
}
function fillTW() { setTimeout(() => { const ins = ov.root.querySelectorAll('input, textarea'); ins.forEach((el, i) => { if (ui.tw && ui.tw.s[i] !== undefined && el.value !== ui.tw.s[i]) el.value = ui.tw.s[i]; }); }, 30); }
function whoVals() {
  const d = S.date, W = d.who, ans = W.mine >= 0, both = ans && W.theirs >= 0, me = S.me;
  const same = both && ((W.mine === 0 && W.theirs === 1) || (W.mine === 1 && W.theirs === 0));
  const N = i => i === 0 ? 'Та' : d.with;
  return { nm: d.with, l: ini(d.with), playing: !W.end, end: W.end, q: W.q, flex: false, step: Math.min(W.i + 1, 5) + '/5', herWhy: W.why ? '«' + W.why + '»' : '…', why: ui.whyTxt || '', onWhy: (e, el) => { ui.whyTxt = el.value; },
    sayWhy: () => { post({ t: 'who', op: 'why', m: ui.whyTxt || '…' }); }, said: W.myWhy, hasSaid: !!W.myWhy, next: () => post({ t: 'who', op: 'next' }), nextT: W.i >= 4 ? 'Дүн харах' : 'Дараагийн асуулт',
    bMe: () => !ans && post({ t: 'who', op: 'ans', v: 0 }), bHer: () => !ans && post({ t: 'who', op: 'ans', v: 1 }),
    meBg: W.mine === 0 ? '#3F6FC9' : '#FFFFFF', meC: W.mine === 0 ? '#FFFFFF' : '#1D4BB0', herBg: W.mine === 1 ? '#D63A5E' : '#FFFFFF', herC: W.mine === 1 ? '#FFFFFF' : '#9E2244',
    ans: both, res: !both ? '' : same ? 'Санал нэг!' : `${d.with} «${W.theirs === 0 ? d.with : 'Та'}» гэж сонгосон`, resC: same ? '#2E7D5B' : '#B3263F', same,
    dots: [0, 1, 2, 3, 4].map(k => ({ k: 'd' + k, c: k < W.i ? '#D63A5E' : k === W.i ? '#2B1A22' : '#E4CBD0' })), score: W.score + '/5',
    verdict: W.score >= 4 ? 'Та хоёр бие биеэ гайхалтай ойлгож байна!' : W.score >= 2 ? 'Сайхан эхлэл! Илүү ярилцаарай' : 'Та хоёрт танилцах зүйл их байна', meter: W.score * 20 + '%', again: () => post({ t: 'who', op: 'again' }) };
}
// ----- Хурдан танилц -----
function speedScreen(v) {
  const s = v.s;
  if (v.ph === 'limit') return { name: 'SpeedLimit', live: () => { const t = new Date(Date.now() + 8 * 3600000), ms = 86400000 - (t.getUTCHours() * 3600 + t.getUTCMinutes() * 60 + t.getUTCSeconds()) * 1000; return { left: mmss(ms).replace(/^(\d+):/, (m, x) => String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0') + ':') }; } };
  if (v.ph === 'result') return { name: 'SpeedResult', live: spResultVals };
  if (v.ph === 'match') return { name: 'SpeedMatch', live: () => ({ nm: v.last ? v.last.with : '' }) };
  if (v.ph === 'left') { if (v.last && v.last.skipper) { if (!ui.spAuto) { ui.spAuto = 1; setTimeout(() => { ui.spAuto = 0; post({ t: 'spNext' }); }, 200); } } else if (!ui.spAuto) { ui.spAuto = 1; setTimeout(() => { ui.spAuto = 0; post({ t: 'spNext' }); }, 3500); }
    return { name: 'SpeedLeft', live: () => ({ nm: v.last ? v.last.with : '' }) }; }
  if (v.ph === 'next') { if (!ui.spAuto) { ui.spAuto = 1; setTimeout(() => { ui.spAuto = 0; post({ t: 'spNext' }); }, 300); } }
  if (s && s.ph === 'ride') return { name: 'SpeedRide', key: 'sr' + s.withId, logic: false, live: spRideVals };
  if (s && s.ph === 'vote') return { name: 'SpeedVote', key: 'sv' + s.withId, live: spVoteVals };
  return { name: 'SpeedSolo', logic: false, live: spSoloVals };
}
const spHdr = v => `Давхилт: ${v.n}/3 хүн · Match ${v.matches.length}`;
function spSoloVals() {
  const v = S.speed, s = v.s, found = !!s, cd = s ? Math.max(1, Math.ceil((s.end - srvNow()) / 1000)) : 0, y = s && s.p && s.p.birth ? new Date().getFullYear() - +s.p.birth.slice(0, 4) : 0;
  return { hdr: spHdr(v), searching: !found, found, coming: false, counting: found, cd: String(cd), cdCls: cd % 2 ? 'cd1' : 'cd2', started: false, pcls: 'catch',
    searchSub: v.waited > 15000 ? 'Одоогоор хүн цөөн байна · олдмогц нийлнэ' : 'Тал нутгаар давхисаар байна', fl: s ? ini(s.with) : '', fnm: s ? s.with : '', ftitle: s ? s.with + (y > 0 && y < 100 ? ', ' + y : '') : '',
    foundSub: s ? ((s.common || []).slice(0, 2).join(', ') || (s.p && (s.p.interests || []).slice(0, 2).join(', ')) || 'Шинэ хүн') + (s.bot ? ' · бот (тест)' : '') : '', comingT: '' };
}
function spRideVals() {
  const v = S.speed, s = v.s, left = Math.max(0, s.end - srvNow()), sec = Math.ceil(left / 1000), tot = 60 + (s.ext && s.ext.ok ? 30 : 0);
  const his = s.chat.filter(m => !m.me).slice(-1)[0], mine = s.chat.filter(m => m.me).slice(-1)[0], y = s.p && s.p.birth ? new Date().getFullYear() - +s.p.birth.slice(0, 4) : 0;
  const recent = m => m && Date.now() - (m.t + (Date.now() - srvNow())) < 6000;
  return { nm: s.with, l: ini(s.with), title: s.with + (y > 0 && y < 100 ? ', ' + y : ''), sub: ((s.p && s.p.interests) || []).slice(0, 2).join(', ') + ' · профайл ›',
    commonT: s.common && s.common.length ? `ХОЁУЛАА ${s.common[0].toUpperCase()} ДУРТАЙ` : 'АСУУЛТ', q: s.q, nextQ: () => post({ t: 'spQ' }),
    time: mmss(left), off: (151 * (1 - Math.min(1, left / (tot * 1000)))).toFixed(1), tcol: sec <= 10 ? '#D63A5E' : '#2B1A22',
    text: '', onText: () => {}, send: () => { const el = mount.root.querySelector('#sptxt'); const m = (el && el.value || '').trim(); if (!m) return; post({ t: 'spSay', m }); el.value = ''; },
    hasMine: recent(mine), mine: mine ? mine.m : '', hasHis: recent(his), his: his ? his.m : '',
    extNone: !s.ext, extAsk: !!(s.ext && !s.ext.ok), extOk: !!(s.ext && s.ext.ok), extend: () => post({ t: 'spExt' }),
    skip: () => post({ t: 'spSkip' }), riding: true, skipped: false, pcls: 'drift', ph: 'Бичих…', mic: false, noMic: true, done: false, going: true };
}
function spVoteVals() {
  const v = S.speed, s = v.s, mv = s.myVote;
  return { nm: s.with, vs: secs(s.end), choosing: !mv, chosen: !!mv, superFrom: s.superFrom, like: () => post({ t: 'spVote', v: 'like' }), pass: () => post({ t: 'spVote', v: 'pass' }), sup: () => post({ t: 'spVote', v: 'super' }),
    ext: () => toast('Санал өгсний дараа сунгах боломжгүй'), extT: `Санал өгөх: ${secs(s.end)} сек`, extBg: '#FFFFFF',
    msg: mv === 'pass' ? `Ойлголоо. ${s.with} үүнийг мэдэхгүй.` : mv === 'super' ? `Супер зүрх илгээлээ! ${s.with}-д 240 зүрх бэлэг очлоо.` : 'Зүрх нууцаар илгээгдлээ. Хоёулаа зүрх дарвал шууд Match!', mcol: mv === 'pass' ? '#7A5C66' : '#C42F55', big: mv === 'pass' ? 'pass' : 'like' };
}
function spResultVals(lv, inst) {
  const v = S.speed, p = inst && inst.state.prime;
  return { met: v.met.length, mn: v.matches.length, km: v.km, likedN: v.likedBy,
    matches: v.matches.map(m => { const [bg, fg] = GBG[m.g] || GBG.f; return { l: ini(m.nm), nm: m.nm, bg, fg, go: () => { ui.page = 'Main'; post({ t: 'spLeave' }); setTimeout(() => { const f = fr(m.uid); if (f) inviteF(m.uid); else toast('Найзын жагсаалтаас урина уу'); }, 500); } }; }),
    who: (v.likedNames || []).map((n, i) => ({ k: 'w' + i, l: p ? ini(n) : '?', n: p ? n : '', blur: p ? 'none' : 'blur(2px)', cls: p ? 'pop' : '' })) };
}
function r4Vals() {
  const r = R(), v = introVals(), p = r.game.pair, mu = p && p.why === 'mutual';
  const pairs = (r.game.board || []).map(b => { const me = b.mid === S.me.uid || b.fid === S.me.uid, m = b.why === 'mutual';
    return { names: (b.mid === S.me.uid ? 'Та' : b.m) + ' · ' + (b.fid === S.me.uid ? 'Та' : b.f), w: me ? 900 : 700, kind: m ? '♥ Харилцан' : 'Санамсаргүй', c: m ? '#C42F55' : '#7A5C66', bg: m ? '#FFE3EA' : '#EFE7E9' }; });
  return { ...v, title: mu ? 'Та хоёр бие биеэ сонгосон!' : 'Санамсаргүй тааралдлаа!', pairs, note: mu ? 'Харилцан сонгоогүй хүмүүс урьд хамт тоглоогүй хүнтэйгээ санамсаргүй хос болно' : 'Шинэ хүнтэй танилцах боломж. Финалд хэнийг ч сонгож болно!' };
}
function resultVals() {
  const r = R(), h = r.history[r.history.length - 1]; if (!h) return {};
  const rows = h.pairs.slice().sort((a, b) => b.score - a.score);
  const myI = rows.findIndex(x => x.mid === S.me.uid || x.fid === S.me.uid), my = rows[myI];
  const order = rows.map(x => x.f);
  const n1 = r.mode === 'turbo' ? ['Турбо:', `${r.round}/${r.rounds} раунд дууслаа.`] : r.round === 1 ? ['Раунд 2:', `эмэгтэйчүүд энэ дарааллаар сонгоно — ${order[0]} хамгийн түрүүнд.`] : r.round === 3 ? ['Дараа нь:', 'нууц сонголт. Харилцан сонговол Раунд 4-т хамт.'] : r.round === 5 ? ['Финал:', 'нийт оноо ба нууц сонголт.'] : ['Дараагийн раунд', 'удахгүй эхэлнэ.'];
  const n2 = r.mode === 'main' && r.round === 1 ? ['Раунд 3:', `эрэгтэйчүүд сонгоно — ${rows[0].mid === S.me.uid ? 'та' : rows[0].m} хамгийн түрүүнд.`] : ['', ''];
  return { round: r.round, title: myI === 0 ? 'Та хоёр яллаа!' : my ? `Та хоёр ${myI + 1}-р байр` : 'Раунд дууслаа', sub: my ? `${h.gname} · ${my.m} · ${my.f} — ${fmt(my.score)} оноо` : h.gname,
    rows: rows.map((x, i) => ({ rank: i + 1, names: `${x.m} · ${x.f}`, me: x.mid === S.me.uid || x.fid === S.me.uid, det: x.pct >= 100 ? `100% · ${(x.left / 1000).toFixed(1)} сек үлдсэн` : `${x.pct}% · хугацаа дууссан`, sc: fmt(x.score), bg: i === 0 ? '#FFF6DA' : '#FFFFFF', rc: i === 0 ? '#B8860B' : '#7A5C66' })),
    n1b: n1[0], n1: n1[1], n2b: n2[0], n2: n2[1], btn: `${r.round >= r.rounds ? 'Финал' : 'Дараагийнх'} · ${secs(r.end)} сек` };
}
function pickVals() {
  const r = R(), P = r.pick; const side = P.side, mine = S.me.uid;
  const turnUid = P.order[P.turn] ? P.order[P.turn].uid : null, myTurn = turnUid === mine;
  const taken = P.order.filter(o => o.choice).map(o => o.choice);
  const others = r.players.filter(p => p.g !== side);
  const rows = P.order.map((o, i) => {
    const done = !!o.choice, now = i === P.turn, me = o.uid === mine, picked = o.choice === mine;
    return { w: me ? 'Та' : o.nm, wl: ini(o.nm), ml: done ? ini(o.cnm) : '', filled: done, burst: done && i === P.turn - 1, ticking: now, secs: secs(P.turnEnd),
      status: done ? (picked ? o.nm + ' — ТАНЫГ сонголоо!' : o.cnm + '-г сонголоо') : now ? (me ? 'Таны ээлж — дээрээс сонго' : 'Сонгож байна…') : (i + 1) + '-т сонгоно',
      statusColor: picked ? '#D63A5E' : done ? '#2E7D5B' : now ? '#C42F55' : '#7A5C66', heartOp: done ? '1' : '0.15', heartCls: done && i === P.turn - 1 ? 'beat' : '',
      mbg: picked ? '#FFE3EA' : (side === 'f' ? '#D5E3FA' : '#FAD4DC'), mring: picked ? '#D63A5E' : (side === 'f' ? '#4C9BFF' : '#FF8FAD'),
      bg: me || picked ? '#FFE3EA' : now ? '#FFFFFF' : '#FBF3F2', border: now || picked ? '2px solid #D63A5E' : '1px solid #E4CBD0', rowCls: now ? 'turn' : '' };
  });
  const pool = others.map(p => { const t = taken.includes(p.uid), can = myTurn && !t;
    return { n: p.uid === mine ? 'Та' : p.nm, l: ini(p.nm), op: t ? '0.25' : '1', ring: can ? '#D63A5E' : (side === 'f' ? '#4C9BFF' : '#FF8FAD'), disabled: !can, cursor: can ? 'pointer' : 'default', bg: can ? '#FFFFFF' : 'transparent', pick: () => { if (can) post({ t: 'choose', who: p.uid }); } }; });
  const myRow = P.order.find(o => o.uid === mine), chosenMe = P.order.find(o => o.choice === mine);
  const partner = myRow && myRow.choice ? myRow.cnm : chosenMe ? chosenMe.nm : '';
  const sideTxt = side === 'f' ? 'Эмэгтэйчүүд' : 'Эрэгтэйчүүд';
  return { rows, pool, done: P.done, poolBg: myTurn ? '#FFE3EA' : '#FBF3F2', poolBorder: myTurn ? '2px solid #D63A5E' : '1px solid #E4CBD0',
    poolHint: myTurn ? 'Таны ээлж! Нэг хүн дээр дар · ' + secs(P.turnEnd) : partner ? 'Таны хос: ' + partner : `${sideTxt} сонгож байна`,
    headline: myTurn ? 'Хэнийг сонгох вэ?' : partner ? (chosenMe && !myRow ? partner + ' таныг сонголоо!' : partner + ' таны хос боллоо!') : (myRow ? 'Ээлжээ хүлээж байна…' : 'Таныг хэн сонгох бол…'),
    headColor: myTurn || partner ? '#D63A5E' : '#2B1A22', doneText: partner ? partner + '-тай тоглох' : 'Үргэлжлүүлэх' };
}
function cardsFor(opts, sel, onPick) {
  return opts.map(o => { const on = sel === o.uid;
    return { name: o.nm + (o.bot ? ' (бот)' : ''), l: ini(o.nm), note: o.rounds.length ? 'Раунд ' + o.rounds.join(', ') + '-т хамт' : 'Хамт тоглоогүй', on: on ? 'true' : 'false', pick: () => onPick(o.uid),
      bg: on ? 'rgba(255,92,138,0.18)' : 'rgba(255,255,255,0.06)', border: on ? '2px solid #FF5C8A' : '1px solid rgba(255,255,255,0.16)', hop: on ? '1' : '0.2', hcls: on ? 'sealed' : '' }; });
}
function secretVals() {
  const r = R(); const sel = r.myMid;
  // light theme screen: reuse colors from design
  return { cards: cardsFor(r.options, sel, who => post({ t: 'mid', who })).map(c => ({ ...c, bg: c.on === 'true' ? '#FFE3EA' : '#FFFFFF', border: c.on === 'true' ? '2px solid #D63A5E' : '1px solid #E4CBD0' })),
    status: sel ? (r.options.find(o => o.uid === sel) || {}).nm + ' сонгогдлоо · хэн ч мэдэхгүй' : mmss(r.end - srvNow()) + ' үлдлээ', btn: sel ? 'Илгээгдсэн ✓' : 'Нэг хүн сонго', btnBg: sel ? '#D63A5E' : '#C9AEB5' };
}
function finalVals() {
  const r = R(), w = r.winners || {}; const me = S.me.uid;
  const list = g => r.players.filter(p => p.g === g).sort((a, b) => b.sc - a.sc).map((p, i) => ({ top: i === 0, rank: i + 1, l: ini(p.nm), nm: p.uid === me ? 'Та' : p.nm, sc: fmt(p.sc) }));
  const iWon = w.m === me || w.f === me;
  return { headline: iWon ? `Та ${S.me.g === 'm' ? 'эрэгтэйчүүдээс' : 'эмэгтэйчүүдээс'} түрүүллээ!` : `${w.mnm}, ${w.fnm} түрүүллээ!`, keyText: r.mode === 'turbo' ? 'Турбод шагнал байхгүй' : iWon ? 'Болзооны гэрийн түлхүүр авлаа' : 'Түрүүлэгчид түлхүүр авна',
    subline: r.mode === 'main' ? 'Тоглолт дуусгасан +50 зүрх' : '', wml: ini(w.mnm), wm: (w.m === me ? 'Та' : w.mnm) + ' · ' + fmt((r.players.find(p => p.uid === w.m) || {}).sc), wmNote: 'Түрүүлэв',
    wfl: ini(w.fnm), wf: (w.f === me ? 'Та' : w.fnm) + ' · ' + fmt((r.players.find(p => p.uid === w.f) || {}).sc), wfNote: 'Түрүүлэв', men: list('m'), women: list('f'), cnt: r.players.length, btn: 'Нууц сонголт · ' + secs(r.end) + ' сек' };
}
function finalPickVals() {
  const r = R(); const sel = r.myPick;
  const kn = S.me.keys ? 'Та түлхүүртэй тул болзоо үнэгүй.' : S.me.freeDates ? `Танд ${S.me.freeDates} үнэгүй болзоо бий.` : 'Болзоо 1,000 зүрх.';
  return { keyNote: kn, cards: cardsFor(r.options, sel, who => post({ t: 'pick', who })), status: sel ? (r.options.find(o => o.uid === sel) || {}).nm + ' сонгогдлоо · хэн ч мэдэхгүй' : mmss(r.end - srvNow()) + ' үлдлээ', btnBg: sel ? '#FF5C8A' : '#6E5A78' };
}
function matchVals() {
  const r = R(), m = r.match, mine = S.me.g === 'm';
  const how = { key: 'Түлхүүрээр үнэгүй', free: 'Шинэ хэрэглэгчийн үнэгүй болзоо', hearts: '1,000 зүрхээр' }[m.how] || '';
  return { al: mine ? ini(S.me.nm) : ini(m.nm), bl: mine ? ini(m.nm) : ini(S.me.nm), title: `Та ${m.nm} хоёр бие биеэ сонголоо!`, cnt: r.matchCount,
    keyTitle: m.ok ? 'Болзоо нээгдлээ!' : '', keySub: how ? how + ' · 5 минут' : m.note, btn: 'Болзооны гэрт орох · ' + secs(r.end),
    payTitle: m.bot ? 'Хос тань бот байлаа' : 'Зүрх хүрэлцээгүй', price: '1,000', mine: fmt(S.me.hearts), payNote: m.note, };
}
function noMatchVals() {
  const r = R(), n = r.chosenBy || 0, names = r.chosenNames;
  return { cnt: r.matchCount, locked: n > 0 && !names, open: !!names, reveal: () => post({ t: 'revealWho' }),
    who: (names || Array.from({ length: n }, () => null)).map(w => ({ l: w ? ini(w.nm) : '?', cls: w ? 'pop' : '', blur: w ? 'none' : 'blur(1.5px)' })),
    whoHead: n ? `Таныг ${n} хүн сонгосон!` : 'Дараагийн удаа!', whoText: names ? names.map(w => w.nm + (w.bot ? ' (бот)' : '')).join(', ') + ' таныг сонгосон' : n ? 'Та тэднийг сонгоогүй тул match болсонгүй' : 'Энэ удаа таныг хэн ч сонгоогүй',
    ppl: (r.ppl || []).map(p => ({ n: p.nm, l: ini(p.nm), on: p.fr ? 'true' : 'false', fill: GBG[p.g][0], fg: GBG[p.g][1], bg: p.fr ? 'rgba(255,92,138,0.25)' : 'transparent', t: p.fr ? 'Найз ✓' : '+ Найз', tc: p.fr ? '#7CE0A8' : '#FFB3C6', tog: () => { if (!p.fr) post({ t: 'friend', to: p.uid }); } })), noPpl: !(r.ppl || []).length };
}
function dateVals() {
  const d = S.date, me = S.me, mMe = me.g === 'm';
  const last = uidX => { const x = d.chat.slice().reverse().find(c => c.me === (uidX === 'me')); return x ? x.m.slice(0, 60) : ''; };
  const myLast = last('me'), hisLast = last('him');
  const gm = d.gifts || {};
  return { with: d.with, st: d.gone ? 'гарсан' : 'онлайн', tl: mmss(d.end - srvNow()), bl: mMe ? myLast : hisLast, br: mMe ? hisLast : myLast,
    mn: mMe ? me.nm : d.with, fn: mMe ? d.with : me.nm, mr: '', md: '', fr: '', fd: '',
    log: d.chat.slice(-20).map(c => ({ nm: c.uid === '' ? '' : (c.me ? me.nm : d.with) + ':', m: c.m, c: c.me ? '#2B1A22' : '#C42F55' })), topic: d.topic,
    nextTopic: () => post({ t: 'topic' }), mic: soon, send: () => sendMsg() };
}
function endedVals() { const l = S.lastDate, mMe = S.me.g === 'm'; return { sub: `${l.with}-тай · ${l.mins} минут`, al: ini(mMe ? S.me.nm : l.with), bl: ini(mMe ? l.with : S.me.nm), roses: (l.got || {}).roses || 0, crowns: (l.got || {}).diamonds || 0, rosesAdd: (l.got || {}).roses || 0, crownsAdd: (l.got || {}).diamonds || 0 }; }

function sendMsg() { const inp = mount.root.querySelector('#msg, #lm, input[type=text]'); if (!inp) return; const m = inp.value.trim(); if (!m) return; post({ t: 'chat', m }); inp.value = ''; }
mount.onEnter = el => { if (el.id === 'msg' || el.id === 'lm') sendMsg(); else if (el.id === 'cmsg') { const v = chatVals(); v.send && v.send(); } else if (el.id === 'fid') friendsVals().find(); };

function accVals() { const d = S.date, me = S.me, [a1, a2] = GBG[me.g] || GBG.m, [b1, b2] = GBG[d.wg] || GBG.f;
  return { al: ini(me.nm), abg: a1, afg: a2, bl: ini(d.with), bbg: b1, bfg: b2, who: `${me.nm} ба ${d.with}` }; }
// ---------- Профайл, Зүрх, тохиргоо, амжилт ----------
function profileVals() {
  const me = S.me, p = me.profile || {}, [bg, fg] = GBG[me.g] || GBG.m, y = p.birth ? new Date().getFullYear() - +p.birth.slice(0, 4) : 0;
  return { l: ini(me.nm), bg, fg, key: me.keys > 0, nm: me.nm, sub: [y > 0 && y < 100 ? y + ' нас' : '', p.job || '', p.mbti || ''].filter(Boolean).join(' · ') || 'Профайл', sid: me.sid,
    bio: p.bio || 'Өөрийнхөө тухай бичээгүй байна. «Засах» дарж нэмээрэй.', tags: p.interests || [], games: me.stats.games, dates: me.stats.dates, gifts: me.stats.gifts,
    phone: me.registered ? 'Утас холбогдсон · ' + me.phone : 'Утас холбоогүй', copy: () => { try { navigator.clipboard.writeText('#' + me.sid); toast('ID хуулагдлаа'); } catch { toast('#' + me.sid); } },
    edit: () => { ui.sheet = null; ui.editing = true; ui.preset = false; ui.reg = { g: me.g, nm: me.nm, mbti: p.mbti || '', interests: p.interests || [] }; ui.flow = 'reg2'; render(true); },
    skin: () => { ui.sheet = null; ui.page = 'SkinShop'; render(true); }, logout: () => logout() };
}
function logout() { store.set('save', null); store.set('uid', null); store.set('akey', null); location.reload(); }
function heartsVals() {
  const me = S.me, day = me.daily ? ((me.lastDaily && me.streak && isYesterday(me.lastDaily) ? me.streak : 0) % 7) + 1 : ((me.streak - 1) % 7) + 1;
  return { hearts: fmt(me.hearts), buy: () => toast('QPay тестийн дараа холбогдоно. Одоохондоо үнэгүй зүрх ашиглаарай'), adSub: 'Удахгүй',
    dailySub: me.daily ? `Өнөөдрийн бэлэг бэлэн · ${day}-р өдөр` : '+100 · 7 дахь өдөр +500', dailyLink: me.daily ? 'Авах ›' : `${((me.streak - 1) % 7) + 1}/7 ›` };
}
const isYesterday = d => d === new Date(Date.now() + 8 * 3600000 - 86400000).toISOString().slice(0, 10);
function txVals() {
  const tx = S.me.tx || [];
  return { hearts: fmt(S.me.hearts), n: tx.length, none: !tx.length, rows: tx.map(t => ({ l: t.l, t: dayLbl(t.t) + ' ' + hhmm(t.t), a: (t.a > 0 ? '+' : '−') + fmt(Math.abs(t.a)), c: t.a > 0 ? '#2E7D5B' : '#2B1A22' })) };
}
function dailyVals() {
  const me = S.me, cont = me.daily ? (isYesterday(me.lastDaily) ? me.streak : 0) : me.streak;
  const doneN = me.daily ? cont % 7 : ((cont - 1) % 7) + 1, today = me.daily ? doneN : -1;
  return { sub: cont ? `${cont} өдөр дараалан орлоо` : 'Өнөөдрөөс эхлээрэй',
    days: [0, 1, 2, 3, 4, 5].map(i => ({ lbl: i + 1 + '-р өдөр', done: i < doneN, cls: i === today ? 'glow' : '', bg: i < doneN ? '#E3F3EA' : i === today ? '#D63A5E' : '#FFFFFF', c: i < doneN ? '#2E7D5B' : i === today ? '#FFFFFF' : '#2B1A22' })),
    d7cls: today === 6 ? 'glow' : '', btn: me.daily ? (today === 6 ? '+500 авах' : '+100 авах') : 'Маргааш дахин ирээрэй', btnBg: me.daily ? '#D63A5E' : '#C9AEB5' };
}
function settingsVals() {
  const st = S.me.set || {}, v = {}, map = { inv: 'inv', msg: 'msg', fr: 'msg', online: 'online', rank: 'rank' };
  for (const [k, sk] of Object.entries(map)) { const on = st[sk] !== false; Object.assign(v, { ['a_' + k]: on ? 'true' : 'false', ['b_' + k]: on ? '#D63A5E' : '#D9C6CB', ['j_' + k]: on ? 'flex-end' : 'flex-start', ['t_' + k]: () => post({ t: 'set', k: sk, v: !on }) }); }
  return { ...v, blocked: S.me.blockedN ? S.me.blockedN + ' хүн' : 'Алга', phone: S.me.registered ? S.me.phone + ' · холбогдсон' : 'Холбоогүй' };
}
function achVals() {
  const v = {};
  (S.me.ach || []).forEach((a, k) => { const w = Math.round(a.v / a.goal * 100);
    Object.assign(v, { [`a${k}bg`]: a.got ? '#E3F3EA' : '#FFFFFF', [`a${k}bd`]: a.got ? '#BFE3CC' : '#E4CBD0', [`a${k}ib`]: a.got ? '#2E9E6B' : '#FFF6DA', [`a${k}w`]: w, [`a${k}bar`]: a.got ? '#2E9E6B' : '#D63A5E', [`a${k}c`]: a.got ? '#2E7D5B' : '#7A5C66', [`a${k}t`]: a.got ? 'Авсан' : `${a.v}/${a.goal}` }); });
  return v;
}
function inviteFVals() {
  const me = S.me, refs = me.refs || [], url = location.origin + '/?ref=' + me.sid;
  const copy = t => { try { navigator.clipboard.writeText(t); toast('Хуулагдлаа'); } catch { toast(t); } };
  return { code: me.sid, copy: () => copy(me.sid), link: () => copy(url), share: () => { if (navigator.share) navigator.share({ title: 'Хос олох', text: 'Хамт тоглоё! Миний урилгын код: ' + me.sid, url }).catch(() => {}); else copy(url); },
    month: refs.filter(r => r.st === 'done' && Date.now() - r.t < 30 * 86400000).length, none: !refs.length,
    refs: refs.map(r => ({ l: ini(r.nm), nm: r.nm, st: r.st === 'done' ? 'Эхний тоглолтоо дуусгасан' : 'Бүртгүүлсэн · тоглоогүй', r: r.st === 'done' ? '+1,000' : 'хүлээж байна', c: r.st === 'done' ? '#2E7D5B' : '#B8860B' })) };
}
function boardVals() {
  const b = S.board || { m: [], f: [], left: 7, mine: { wins: 0, sc: 0 } }, st = (ov.inst && ov.inst.state) || { m: 0, g: 0 };
  const list = st.m === 0 ? (st.g === 0 ? b.m : b.f) : st.m === 1 ? b.f.slice().sort((x, y) => y.sc - x.sc) : b.m.slice().sort((x, y) => y.sc - x.sc);
  const fem = st.m === 1 || (st.m === 0 && st.g === 1);
  const unit = st.m === 0 ? 'титэм' : 'оноо';
  return { left: `${b.left} өдөр үлдлээ`, sub: st.m === 0 ? 'Хосоо ол-д түрүүлсэн тоо' : st.m === 1 ? 'Эмэгтэйчүүд · 7 хоногийн нийт оноо' : 'Эрэгтэйчүүд · 7 хоногийн нийт оноо',
    me: `Та · ${b.mine.wins} титэм · ${fmt(b.mine.sc)} оноо`,
    rw: [['Тоглолт бүр', 'Түрүүлбэл 🔑'], ['7 хоног', 'Даваа гаригт шинэчлэгдэнэ'], ['Шагнал', 'QPay-ийн дараа']].map((r, i) => ({ k: 'r' + i, a: r[0], b: r[1], bg: i === 0 ? '#2B1A22' : '#FBF3F2', c: i === 0 ? '#FFD98A' : '#7A5C66', c2: i === 0 ? '#FFFFFF' : '#2B1A22' })),
    rows: list.map((r, i) => ({ k: st.m + '-' + st.g + '-' + i, n: r.n || i + 1, name: r.nm + (r.me ? ' (Та)' : ''), v: fmt(st.m === 0 ? r.wins : r.sc), u: unit, l: ini(r.nm), bg: i < 3 ? '#FFF6DA' : '#FFFFFF', fill: fem ? '#FAD4DC' : '#D5E3FA', fg: fem ? '#9E2244' : '#1D4BB0', d: (i * 0.05).toFixed(2) + 's', crown: st.m === 0, heart: st.m !== 0 })) };
}

// ---------- social: найз, чат, болзооны урилга ----------
const ov = new DC.Mount($('#ov'));
const ago = t => { const d = Date.now() - t; if (d < 60000) return 'Дөнгөж сая'; if (d < 3600000) return Math.floor(d / 60000) + ' мин өмнө'; if (d < 86400000) return Math.floor(d / 3600000) + ' цагийн өмнө'; if (d < 172800000) return 'Өчигдөр'; return Math.floor(d / 86400000) + ' өдрийн өмнө'; };
const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dayLbl = t => { const d = new Date(t), n = new Date(); const k = x => x.toDateString(); if (k(d) === k(n)) return 'Өнөөдөр'; const y = new Date(n - 86400000); if (k(d) === k(y)) return 'Өчигдөр'; return d.getMonth() + 1 + '/' + d.getDate(); };
const chatTime = t => dayLbl(t) === 'Өнөөдөр' ? hhmm(t) : dayLbl(t);
const left24 = at => { const h = Math.max(0, Math.ceil((at + 86400000 - srvNow()) / 3600000)); return h + ' цаг үлдсэн'; };
const PAL = [['#DCD3F5', '#4A3A8C'], ['#D3EDE6', '#24675A'], ['#F1E3C8', '#7A5414'], ['#FAD4DC', '#9E2244'], ['#D5E3FA', '#1D4BB0']];
const palOf = uid => PAL[[...String(uid)].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
const fr = id => (S.friends || []).find(f => f.uid === id);
const fstat = f => !f.on ? [f.seen ? ago(f.seen) : 'Офлайн', '#7A5C66'] : f.scene === 'room' || f.scene === 'queue' ? ['Тоглож байна', '#9C5B12'] : f.scene === 'date' ? ['Болзоонд байна', '#C42F55'] : ['Онлайн', '#2E7D5B'];
const canPay = () => S.me.keys > 0 || S.me.freeDates > 0 || S.me.hearts >= 1000;
function openChat(id, from) { ui.chatWith = id; ui.chatFrom = from || ui.page; ui.page = 'Chat'; ui.other = null; post({ t: 'open', with: id }); render(true); }
function openProf(id) { ui.other = id; render(true); }
function inviteF(id) {
  const f = fr(id); if (!f) return;
  if (!canPay()) { ui.noHearts = id; return render(true); }
  if (f.cool) return toast('Урилга хариу хүлээж байна');
  ui.other = null; post({ t: 'dinv', to: id }); ui.sentFor = id; render(true);
}
function friendAction(f) {
  const busy = f.on && f.scene !== 'home';
  if (f.on && !busy) {
    if (f.cool) { const s = Math.max(0, 30 - Math.floor((srvNow() - f.cool) / 1000)); return { btn: s ? 'Хүлээж байна · 0:' + String(s).padStart(2, '0') : 'Хариу хүлээж байна', bbg: '#EFE7E9', bc: '#6B5A60', go: () => toast('Урилга хариу хүлээж байна') }; }
    return { btn: 'Болзоонд урих', bbg: '#EDD8DA', bc: '#9E2244', go: () => inviteF(f.uid) };
  }
  return { btn: f.unread ? `Чат · ${f.unread}` : 'Чат', bbg: f.unread ? '#D63A5E' : '#EDD8DA', bc: f.unread ? '#FFFFFF' : '#9E2244', go: () => openChat(f.uid) };
}
function frRow(f) {
  const [st, sc] = fstat(f), [bg, fg] = f.on ? palOf(f.uid) : ['#EDE6E8', '#6B5A60'];
  return { l: ini(f.nm), nm: f.nm, st, sc, bg, fg, prof: () => openProf(f.uid), ...friendAction(f) };
}
function friendsVals() {
  const fs = (S.friends || []).slice().sort((a, b) => a.nm.localeCompare(b.nm)), on = fs.filter(f => f.on), off = fs.filter(f => !f.on);
  return { sid: S.me.sid, fn: fs.length, rq: (S.reqIn || []).length, rqn: (S.reqIn || []).length, onN: on.length, offN: off.length, noOn: !on.length && fs.length, none: !fs.length,
    on: on.map(frRow), off: off.map(frRow),
    find: () => { const el = mount.root.querySelector('#fid'); const v = (el && el.value || '').replace('#', '').trim().toUpperCase(); if (v.length < 4) return toast('Найзынхаа ID-г бичнэ үү'); if (v === S.me.sid) return toast('Энэ таны өөрийн ID байна'); post({ t: 'freq', sid: v }); el.value = ''; },
    copy: () => { try { navigator.clipboard.writeText('#' + S.me.sid); toast('ID хуулагдлаа'); } catch { toast('#' + S.me.sid); } },
    tabAll: () => {}, tabReq: () => { ui.page = 'FriendsInvites'; render(true); } };
}
function invitesVals() {
  const rq = S.reqIn || [], out = (S.reqOut || []);
  return { fn: (S.friends || []).length, rq: rq.length, rqn: rq.length, noReq: !rq.length, outN: out.length,
    reqs: rq.map(r => { const [bg, fg] = palOf(r.uid); return { l: ini(r.nm), nm: r.nm, st: r.src + ' · ' + ago(r.t), sc: '#7A5C66', bg, fg, prof: () => {}, yes: () => post({ t: 'facc', uid: r.uid }), no: () => post({ t: 'fdec', uid: r.uid }) }; }),
    outs: out.map(id => ({ l: '?', nm: 'Хүсэлт илгээсэн', st: 'Хариу хүлээж байна', sc: '#7A5C66', bg: '#EDE6E8', fg: '#6B5A60', prof: () => {} })),
    tabAll: () => { ui.page = 'Friends'; render(true); }, tabReq: () => {} };
}
function chatListVals() {
  const q = (ui.cq || '').toLowerCase(), fs = (S.friends || []).filter(f => !q || f.nm.toLowerCase().includes(q));
  const withMsg = fs.filter(f => f.last).sort((a, b) => b.last.t - a.last.t), noMsg = q ? fs.filter(f => !f.last) : [];
  const invs = (S.invIn || []).filter(i => !(ui.hiddenInv || {})[i.id]);
  const row = f => { const [bg, fg] = f.on ? palOf(f.uid) : ['#EDE6E8', '#6B5A60']; const busy = f.on && f.scene !== 'home';
    return { l: ini(f.nm), nm: f.nm, bg, fg, on: f.on, tag: busy ? '· ' + fstat(f)[0] : '', m: f.last ? (f.last.me ? 'Та: ' : '') + f.last.m : 'Чат эхлүүлэх', w: f.unread ? 800 : 600, mc: f.unread ? '#2B1A22' : '#7A5C66',
      t: f.last ? chatTime(f.last.t) : '', tc: f.unread ? '#C42F55' : '#7A5C66', un: f.unread || 0, open: () => openChat(f.uid, 'ChatList') }; };
  const chats = [...withMsg, ...noMsg].map(row);
  return { invN: invs.length, invs: invs.map(i => { const [bg, fg] = palOf(i.uid); return { l: ini(i.nm), nm: i.nm, bg, fg, left: left24(i.at), open: () => fr(i.uid) ? openChat(i.uid, 'ChatList') : (ui.page = 'DateHub', render(true)), hide: () => { ui.hiddenInv = { ...(ui.hiddenInv || {}), [i.id]: 1 }; render(true); } }; }),
    chatN: chats.length, chats, noChat: !chats.length, search: (e, el) => { ui.cq = el.value; render(true); } };
}
function chatVals() {
  const f = fr(ui.chatWith); if (!f) return { nm: '—', msgs: [], noMsg: true, hello: 'Найз олдсонгүй' };
  const [st, sc] = fstat(f), [bg, fg] = palOf(f.uid), th = S.chat && S.chat.with === f.uid ? S.chat.msgs : [];
  let lastDay = '';
  const msgs = th.map(m => { const d = dayLbl(m.t), day = d !== lastDay ? d : ''; lastDay = d;
    return m.me ? { day, m: m.m, al: 'flex-end', bg: '#D63A5E', c: '#FFFFFF', bd: 'none', rad: '18px 18px 4px 18px' } : { day, m: m.m, al: 'flex-start', bg: '#FBF3F2', c: '#2B1A22', bd: '1px solid #E4CBD0', rad: '18px 18px 18px 4px' }; });
  const inv = (S.invIn || []).filter(i => i.uid === f.uid).pop();
  const send = () => { const el = mount.root.querySelector('#cmsg'); const m = (el && el.value || '').trim(); if (!m) return; post({ t: 'dm', to: f.uid, m }); el.value = ''; };
  return { l: ini(f.nm), nm: f.nm, st, sc, bg, fg, prof: () => openProf(f.uid), warn: !store.get('noWarn'), hideWarn: () => { store.set('noWarn', 1); render(true); },
    msgs, noMsg: !msgs.length, hello: `${f.nm}-тэй чатлаж эхлээрэй 👋`, inv: !!inv, invT: inv ? `${f.nm} таныг болзоонд урьсан` : '', invS: inv ? `${hhmm(inv.at)} · ${left24(inv.at)}` : '',
    accept: () => inv && post({ t: 'dacc', id: inv.id }), heart: () => post({ t: 'dm', to: f.uid, m: '❤️' }), gift: () => { ui.hgift = f.uid; ui.hgChat = true; ui.hgSent = null; ui.hgAmt = 100; render(true); }, send };
}
function dateHubVals() {
  const me = S.me, ins = (S.invIn || []).filter(i => !(ui.hiddenInv || {})[i.id]), outs = (S.invOut || []);
  const outRow = i => { const [bg, fg] = palOf(i.uid), age = srvNow() - i.at, f = fr(i.uid);
    const st = i.st === 'wait' ? (age < 30000 ? 'Хариу хүлээж байна' : 'Хүлээгдэж байна · ' + left24(i.at)) : i.st === 'cancel' ? 'Цуцалсан' : 'Хариу ирсэнгүй';
    return { l: ini(i.nm), nm: i.nm, bg, fg, st, sc: '#7A5C66', prof: () => f && openProf(i.uid), cd: i.st === 'wait' && age < 30000 ? '0:' + String(Math.max(0, 30 - Math.floor(age / 1000))).padStart(2, '0') : '',
      btn: i.st === 'wait' ? (age < 30000 ? '' : 'Цуцлах') : (f ? 'Чат' : ''), bbg: '#EDD8DA', bc: '#9E2244', go: () => i.st === 'wait' ? post({ t: 'dcancel', id: i.id }) : openChat(i.uid, 'DateHub') }; };
  const hist = (S.dateHist || []).map(h => { const [bg, fg] = palOf(h.withId), f = fr(h.withId);
    return { l: ini(h.with), nm: h.with, bg, fg, st: `${dayLbl(h.at)} · ${h.mins} мин${h.gifts ? ' · ' + h.gifts + ' бэлэг' : ''}`, sc: '#7A5C66', prof: () => f && openProf(h.withId),
      btn: f ? (f.on && f.scene === 'home' ? 'Дахин урих' : 'Чат') : '', bbg: '#EDD8DA', bc: '#9E2244', go: () => f && f.on && f.scene === 'home' ? inviteF(h.withId) : openChat(h.withId, 'DateHub') }; });
  return { bal: me.keys ? '🔑 Түлхүүртэй: дараагийн болзоо үнэгүй' : me.freeDates ? `🎁 ${me.freeDates} үнэгүй болзоо үлдсэн · дараа нь 1,000 зүрх` : `Болзоо 1,000 зүрх · Танд ${fmt(me.hearts)} зүрх`,
    inN: ins.length, ins: ins.map(i => { const [bg, fg] = palOf(i.uid); return { l: ini(i.nm), nm: i.nm, bg, fg, st: left24(i.at), sc: '#9C5B12', prof: () => fr(i.uid) && openProf(i.uid), hide: () => { ui.hiddenInv = { ...(ui.hiddenInv || {}), [i.id]: 1 }; render(true); }, go: () => post({ t: 'dacc', id: i.id }) }; }),
    outN: outs.length, outs: outs.map(outRow), histN: hist.length, hist, noHist: !hist.length };
}
// ---- overlays ----
function chooseOverlay() {
  if (S && ui.offSince && Date.now() - ui.offSince > 2500) return { name: 'Offline', live: () => ({ t: mmss(Date.now() - ui.offSince) }) };
  if (!S || !S.me || !S.me.nm || ui.flow) return null;
  if (ui.ad) return { name: 'AdReward', live: () => { const t = Math.max(0, 15 - Math.floor((Date.now() - ui.ad) / 1000)); if (!t && !ui.adSent) { ui.adSent = true; setTimeout(() => post({ t: 'adDone' }), 300); } return { n: (S.me.ads || 0) + (t ? 1 : 0), done: !t, tt: t + ' сек', w: ((15 - t) / 15 * 100) + '%' }; } };
  if (ui.hgChat && ui.hgift && S.scene === 'home') return { name: 'HeartGift', live: hgiftVals };
  if (ui.askNotify) return { name: 'NotifyAsk', live: () => ({ nm: ui.askNotify }) };
  if (S.scene === 'home' && !S.lastDate && ui.page === 'Main' && !ui.sheet && wantInstall()) return { name: 'InstallPrompt' };
  const home = S.scene === 'home' && !S.lastDate;
  if (ui.board) return { name: 'CrownBoard', logicOn: true, live: boardVals };
  if (S.scene === 'queue' && S.queue && (ui.lobby || S.queue.party)) {
    if (ui.lobbyLeave) { const q = S.queue, n = q.m + q.f; return { name: 'LobbyLeave', live: () => ({ a: `${n}/${q.per * 2}`, b: `${n - 1}/${q.per * 2}` }) }; }
    if (ui.lpanel && S.queue.idleAt && srvNow() > S.queue.idleAt - 30000 && Date.now() - (ui.hereAt || 0) > 20000) { ui.hereAt = Date.now(); post({ t: 'here' }); }
    if (!ui.lpanel && S.queue.idleAt && srvNow() > S.queue.idleAt) return { name: 'LobbyIdle', live: () => ({ secs: String(Math.max(0, 15 - Math.floor((srvNow() - S.queue.idleAt) / 1000))).padStart(2, '0') }) };
    if (!store.get('lobbyHint')) return { name: 'LobbyHint', logicOn: true };
    if (ui.hgift) return { name: 'HeartGift', live: hgiftVals };
    if (ui.lprof && (S.queue.people || []).some(p => p.uid === ui.lprof)) return { name: 'LobbyProfile', live: lprofVals };
    if (ui.lpanel === 'Luck') return { name: 'LobbyLuck', live: luckVals };
    if (ui.lpanel === 'Quiz') return { name: 'LobbyQuiz', live: quizVals };
    if (ui.lpanel === 'Emotes') return { name: 'LobbyEmotes', live: emotesVals };
  }
  if (S.scene === 'speed' && S.speed && S.speed.s && ui.spPeek) { const s = S.speed.s, p = s.p || {}, y = p.birth ? new Date().getFullYear() - +p.birth.slice(0, 4) : 0; return { name: 'SpeedPeek', live: () => ({ nm: s.with, title: s.with + (y > 0 && y < 100 ? ', ' + y : '') }) }; }
  if (S.scene === 'date' && S.date && !(S.dateVia === 'invite' && ui.accSeen !== S.date.start)) {
    const d = S.date, nmv = { nm: d.with, l: ini(d.with) };
    if (d.away) return { name: 'DateDisconnect', live: () => ({ ...nmv, left: mmss(60000 - (srvNow() - d.away)) }) };
    if (d.game === 'truth' && d.truth) return { name: 'DateTruth', live: truthVals };
    if (d.game === 'who' && d.who) return { name: 'DateWho', live: whoVals };
    if (ui.hgift) return { name: 'HeartGift', live: hgiftVals };
    if (ui.dpanel === 'TopUp') return { name: 'DateTopUp', live: () => ({ bal: fmt(S.me.hearts) }) };
    if (ui.dpanel === 'Gifts') return { name: 'DateGifts', live: () => ({ nm: d.with, balance: fmt(S.me.hearts), r: (d.given || {}).r || 0, d: (d.given || {}).d || 0, toast: ui.dgToast && Date.now() - ui.dgToast.t < 1800 ? ui.dgToast.m : '', showRose: ui.dgToast && ui.dgToast.k === 'r' && Date.now() - ui.dgToast.t < 1800, showCrown: ui.dgToast && ui.dgToast.k === 'd' && Date.now() - ui.dgToast.t < 1800, tickCls: '',
      sendRose: () => { if (S.me.hearts < 100) { ui.dgToast = { m: 'Зүрх хүрэлцэхгүй байна', t: Date.now() }; return render(true); } post({ t: 'gift', to: d.withId, amt: 100 }); ui.dgToast = { m: d.with + '-д цэцэг илгээлээ!', k: 'r', t: Date.now() }; render(true); },
      sendCrown: () => { if (S.me.hearts < 5000) { ui.dgToast = { m: 'Зүрх хүрэлцэхгүй байна', t: Date.now() }; return render(true); } post({ t: 'gift', to: d.withId, amt: 5000 }); ui.dgToast = { m: d.with + '-д алмаз илгээлээ!', k: 'd', t: Date.now() }; render(true); } }) };
    if (ui.dpanel === 'Emotes') return { name: 'DateEmotes', live: () => { const v = { bal: fmt(S.me.hearts) }; [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => { v['e' + i] = () => { post({ t: 'demote', v: i }); ui.dpanel = null; render(true); }; }); return v; } };
    if (ui.dpanel === 'Games') return { name: 'DateGames', live: () => nmv };
    const left = d.end - srvNow();
    if (ui.dpanel === 'Extend' || (left < 60000 && left > 0 && ui.extAsked !== d.start)) { if (ui.dpanel !== 'Extend') { ui.extAsked = d.start; ui.dpanel = 'Extend'; } return { name: 'DateExtend', live: () => ({ left: mmss(d.end - srvNow()) }) }; }
  }
  if (S.scene === 'room' && S.room) {
    const r = S.room, pr = r.game && r.game.pair, me = S.me;
    if (ui.leaveAsk) return { name: 'GameLeaveConfirm', live: () => { const n = me.leaves || 0, h = [24, 48, 72][Math.min(2, n)];
      return { others: Math.max(0, (r.players || []).length - 1), score: fmt((r.players.find(p => p.uid === me.uid) || {}).sc || 0), banH: h, banTxt: `${n + 1} дэх удаа · дахин гарвал ${[48, 72, 72][Math.min(2, n)]} цаг` }; } };
    const pid = pr && pr.partnerId, aw = (r.away || []).find(x => x.uid === pid), gn = (r.gone || []).find(x => x.uid === pid && !(ui.goneSeen || {})[x.uid + x.t]);
    if (aw) return { name: 'GameDisconnect', logicOn: true, key: 'aw' + aw.t, live: () => ({ wait: true, gone: false, l: ini(aw.nm), nm: aw.nm, secs: Math.max(0, 30 - Math.floor((srvNow() - aw.t) / 1000)), rd: -Math.floor((srvNow() - aw.t) / 1000) + 's', left: r.humans || '' }) };
    if (gn) return { name: 'GameDisconnect', logicOn: true, key: 'gn' + gn.t, live: () => ({ wait: false, gone: true, l: ini(gn.nm), nm: gn.nm, left: (r.players || []).length - 1, rd: '0s' }) };
  }

  if (ui.report) return ui.reportDone ? { name: 'ReportDone', live: () => ({ no: ui.reportDone, txt: ui.reportBlocked ? 'Манай баг шалгана. Тэр хүн блоклогдсон тул тантай холбогдох боломжгүй.' : 'Манай баг шалгана. Баярлалаа.' }) } : { name: 'Report', live: reportVals };
  if (ui.blocking) return { name: 'BlockConfirm', live: () => ({ nm: (fr(ui.blocking) || { nm: '' }).nm }) };
  if (ui.declining) { const i = (S.invIn || []).find(x => x.id === ui.declining); if (i) return { name: 'DeclineConfirm', live: () => ({ txt: `${i.nm}-ын урилгыг татгалзвал тэр 24 цаг таныг дахин урьж чадахгүй. ${i.nm} юу дарснийг мэдэхгүй.` }) }; ui.declining = null; }
  const pop = home && (S.invIn || []).find(i => i.pop);
  if (pop) return { name: 'InviteReceived', key: pop.id, live: () => { const [bg, fg] = palOf(pop.uid), f = fr(pop.uid), s = Math.max(0, 30 - Math.floor((srvNow() - pop.at) / 1000));
    return { l: ini(pop.nm), bg, fg, title: `${pop.nm} таныг болзоонд урьж байна`, sub: f ? `Найз · ${f.games} тоглолт · ${f.dates} болзоо` : 'Найз', secs: s, pct: Math.round(s / 30 * 100) }; } };
  const sent = home && (S.invOut || []).find(i => i.st === 'wait' && srvNow() - i.at < 30000 && !(ui.closedSent || {})[i.id]);
  if (sent) return { name: 'InviteSent', key: sent.id, live: () => { const [bg, fg] = palOf(sent.uid), me = S.me;
    return { l: ini(sent.nm), bg, fg, title: `${sent.nm}-г болзоонд урьж байна…`, secs: Math.max(0, 30 - Math.floor((srvNow() - sent.at) / 1000)),
      cost: me.keys ? 'Зөвшөөрвөл <b style="color: #2B1A22">түлхүүрээр үнэгүй</b> болзоно.' : me.freeDates ? `Зөвшөөрвөл <b style="color: #2B1A22">үнэгүй болзоо</b> ашиглана (${me.freeDates} үлдсэн).` : 'Зөвшөөрвөл <b style="color: #2B1A22">1,000 зүрх</b> хасагдана. Хариу ирэхгүй бол зүрх хасагдахгүй.' }; } };
  if (ui.noHearts) { const f = fr(ui.noHearts); return { name: 'InviteNoHearts', live: () => ({ nm: f ? f.nm : 'Найз', have: fmt(S.me.hearts), need: fmt(Math.max(0, 1000 - S.me.hearts)), pct: Math.min(100, Math.round(S.me.hearts / 10)) }) }; }
  if (ui.sheet && home && ui.page === 'Main') return { name: ui.sheet, live: ui.sheet === 'Hearts' ? heartsVals : profileVals };
  if (ui.other && home) { const f = fr(ui.other); if (!f) { ui.other = null; return null; } return { name: 'OtherProfile', live: () => otherVals(f) }; }
  return null;
}
function otherVals(f) {
  const [bg, fg] = palOf(f.uid), p = f.p || {}, y = p.birth ? new Date().getFullYear() - +p.birth.slice(0, 4) : 0;
  return { l: ini(f.nm), bg, fg, on: f.on, title: f.nm + (y > 0 && y < 100 ? ', ' + y : ''), games: f.games || 0, dates: f.dates || 0, bio: p.bio || (p.job ? p.job : 'Өөрийнхөө тухай бичээгүй байна.'),
    tags: [...(p.interests || []), ...(p.mbti ? [p.mbti] : [])], chatBtn: f.unread ? `Чат · ${f.unread}` : 'Чат' };
}
function reportVals() {
  const any = id => fr(id) || (S.speed && S.speed.s && S.speed.s.withId === id && { uid: id, nm: S.speed.s.with }) || (S.queue && (S.queue.people || []).find(p => p.uid === id)) || (S.date && S.date.withId === id && { uid: id, nm: S.date.with });
  const f = any(ui.report) || { nm: '—', uid: ui.report }, [bg, fg] = palOf(f.uid);
  const R = ['Доромжилсон, заналхийлсэн', 'Хувийн мэдээлэл нэхсэн', 'Мөнгө, зүрх нэхсэн', 'Насанд хүрээгүй бололтой', 'Хуурамч профайл', 'Бусад'];
  return { l: ini(f.nm), bg, fg, nm: f.nm, sid: String(f.uid).slice(0, 5).toUpperCase(), blockOn: ui.repBlock ? 'true' : 'false', boxBg: ui.repBlock ? '#D63A5E' : '#FFFFFF', boxBorder: ui.repBlock ? 'none' : '2px solid #DDBFC6',
    toggleBlock: () => { ui.repBlock = !ui.repBlock; render(true); }, btnBg: ui.repWhy != null ? '#D63A5E' : '#DDBFC6',
    reasons: R.map((t, i) => ({ label: t, on: ui.repWhy === i ? 'true' : 'false', ring: ui.repWhy === i ? '2px solid #D63A5E' : '2px solid #DDBFC6', dot: ui.repWhy === i ? '#D63A5E' : 'transparent', line: i < R.length - 1 ? '1px solid #EAD8DB' : 'none', pick: () => { ui.repWhy = i; render(true); } })) };
}
function navOv(t) {
  const sc = ov.name;
  if (sc === 'InviteSent') { const i = (S.invOut || []).find(x => x.st === 'wait' && srvNow() - x.at < 30000); if (t === 'Cancel' && i) post({ t: 'dcancel', id: i.id }); if (i) ui.closedSent = { ...(ui.closedSent || {}), [i.id]: 1 }; if (t === 'Close') toast('Урилга «Болзоо» хэсэгт хүлээгдэж байна'); }
  else if (sc === 'InviteReceived') { const i = (S.invIn || []).find(x => x.pop); if (i) { if (t === 'Accept') post({ t: 'dacc', id: i.id }); else if (t === 'Busy') post({ t: 'dbusy', id: i.id }); else if (t === 'Decline') ui.declining = i.id; } }
  else if (sc === 'DeclineConfirm') { if (t === 'Yes') post({ t: 'ddec', id: ui.declining }); ui.declining = null; }
  else if (sc === 'InviteNoHearts') { ui.noHearts = null; if (t === 'Hearts') { ui.page = 'Hearts'; ui.other = null; } }
  else if (sc === 'OtherProfile') { const id = ui.other; if (t === 'Close') ui.other = null; else if (t === 'Invite') inviteF(id); else if (t === 'Chat') openChat(id); else if (t === 'Block') ui.blocking = id; else if (t === 'Report') { ui.report = id; ui.repWhy = null; ui.repBlock = false; ui.reportDone = null; } }
  else if (sc === 'BlockConfirm') { if (t === 'Yes') { post({ t: 'block', uid: ui.blocking }); ui.other = null; if (ui.chatWith === ui.blocking && ui.page === 'Chat') ui.page = 'ChatList'; } ui.blocking = null; }
  else if (sc === 'Report') { if (t === 'Back') ui.report = null; else if (t === 'Send') { if (ui.repWhy == null) return toast('Шалтгаанаа сонгоно уу'); const note = (ov.root.querySelector('#rd') || {}).value || '';
      const R = ['Доромжилсон, заналхийлсэн', 'Хувийн мэдээлэл нэхсэн', 'Мөнгө, зүрх нэхсэн', 'Насанд хүрээгүй бололтой', 'Хуурамч профайл', 'Бусад'];
      post({ t: 'report', uid: ui.report, why: R[ui.repWhy], note }); if (ui.repBlock) post({ t: 'block', uid: ui.report }); ui.reportBlocked = ui.repBlock; ui.reportDone = 'G-' + String(Date.now()).slice(-5); ui.other = null; } }
  else if (sc === 'CrownBoard') { ui.board = false; }
  else if (sc === 'AdReward') { ui.ad = null; }
  else if (sc === 'Offline') { if (t === 'Retry') { connect(); toast('Холбогдож байна…'); } }
  else if (sc === 'NotifyAsk') { ui.askNotify = null; store.set('notifyAsked', 1); if (t === 'On') { try { Notification.requestPermission(); } catch {} } }
  else if (sc === 'InstallPrompt') { store.set('installAt', t === 'Ok' ? 9e15 : Date.now() + 3 * 86400000); }
  else if (sc === 'LobbyLeave') { ui.lobbyLeave = false; if (t === 'Leave') { ui.lobby = false; post({ t: 'leave' }); ui.page = 'PlayModes'; } }
  else if (sc === 'LobbyIdle') post({ t: 'here' });
  else if (sc === 'LobbyHint') store.set('lobbyHint', 1);
  else if (sc === 'LobbyProfile') { const id = ui.lprof; if (t === 'Close') ui.lprof = null; else if (t === 'Wave') { post({ t: 'emote', v: 0 }); ui.lprof = null; } else if (t === 'Gift') { ui.hgift = id; ui.hgSent = null; } else if (t === 'Report') { ui.report = id; ui.repWhy = null; ui.repBlock = false; ui.reportDone = null; ui.lprof = null; } }
  else if (sc === 'HeartGift') { ui.hgift = null; ui.hgChat = false; }
  else if (sc === 'LobbyLuck' || sc === 'LobbyQuiz' || sc === 'LobbyEmotes') { ui.lpanel = null; }
  else if (sc === 'DateExtend') { ui.dpanel = null; if (t === 'Extend') { if (S.me.hearts >= 500) post({ t: 'extend' }); else ui.dpanel = 'TopUp'; } }
  else if (sc === 'DateTopUp') { if (t === 'Pay') toast('QPay тестийн дараа холбогдоно'); ui.dpanel = null; }
  else if (sc === 'DateGifts') { if (t === 'Close') ui.dpanel = null; else if (t === 'TopUp') ui.dpanel = 'TopUp'; else if (t === 'Heart') { ui.dpanel = null; ui.hgift = S.date.withId; ui.hgSent = null; } }
  else if (sc === 'DateEmotes') { if (t === 'TopUp') ui.dpanel = 'TopUp'; else ui.dpanel = null; }
  else if (sc === 'DateGames') { ui.dpanel = null; if (t === 'Truth' || t === 'Who') { ui.dgClosed = false; ui.tw = null; post({ t: 'dgame', g: t.toLowerCase() }); } }
  else if (sc === 'DateTruth' || sc === 'DateWho') { ui.dgClosed = true; post({ t: 'dgame', g: 'close' }); }
  else if (sc === 'SpeedPeek') { ui.spPeek = false; const s = S.speed && S.speed.s; if (s && t === 'Block') { post({ t: 'block', uid: s.withId }); post({ t: 'spSkip' }); } else if (s && t === 'Report') { ui.report = s.withId; ui.repWhy = null; ui.repBlock = false; ui.reportDone = null; } }
  else if (sc === 'GameLeaveConfirm') { ui.leaveAsk = false; if (t === 'Leave') { post({ t: 'leave', force: true }); ui.page = 'Main'; } }
  else if (sc === 'GameDisconnect') { const r = S.room, g = r && (r.gone || [])[0]; if (g) ui.goneSeen = { ...(ui.goneSeen || {}), [g.uid + g.t]: 1 }; }
  else if (sc === 'Hearts') { if (t === 'Close') ui.sheet = null; else if (['DailyReward', 'InviteFriends', 'Achievements', 'TxHistory', 'Prime'].includes(t)) { ui.sheet = null; ui.page = t; ui.backTo = 'Hearts'; } else if (t === 'AdReward') { if ((S.me.ads || 0) >= 5) toast('Өнөөдрийн 5 зар дууссан. Маргааш дахиад'); else { ui.ad = Date.now(); ui.adSent = false; post({ t: 'adStart' }); } } else if (t === 'Buy') toast('QPay тестийн дараа холбогдоно. Одоохондоо үнэгүй зүрх ашиглаарай'); else soon(); }
  else if (sc === 'Profile') { if (t === 'Close') ui.sheet = null; else if (t === 'Settings') { ui.sheet = null; ui.page = 'Settings'; ui.backTo = 'Profile'; } else soon(); }
  else if (sc === 'ReportDone') { ui.report = null; ui.reportDone = null; if (ui.reportBlocked && ui.page === 'Chat') ui.page = 'ChatList'; }
  render(true);
}
ov.onNav = navOv;
function renderOv() {
  const o = chooseOverlay(), host = $('#ov');
  if (!o) { if (ov.name) { ov.root.innerHTML = ''; ov.name = null; ov.painted = null; ov.inst = null; ov.last = null; } host.style.pointerEvents = 'none'; return; }
  host.style.pointerEvents = 'auto';
  if (o.key && o.key !== ui.ovKey) { ov.name = null; ui.ovKey = o.key; }
  ov.show(o.name, { live: o.live, logic: o.logicOn ? undefined : false, extraCss: EXTRA_CSS });
}

// Утасны «буцах» товч: тоглолтын үеэр гарах эсэхийг асууна
let histArmed = false;
function armBack() { if (S && S.scene === 'room' && !histArmed) { history.pushState({ g: 1 }, ''); histArmed = true; } if (S && S.scene !== 'room') histArmed = false; }
addEventListener('popstate', () => { if (S && S.scene === 'room') { histArmed = false; if (S.room && /^p\d/.test(S.room.mode)) { if (confirm('Хаалттай өрөөнөөс гарах уу? Торгууль байхгүй, гэхдээ таны оноо 0 болно.')) { post({ t: 'leave', force: true }); ui.page = 'Main'; } render(true); return; } ui.leaveAsk = true; render(true); } });
function svgOf(p) { if (!p) return ''; const c = (p.uid === S.me.uid ? S.me.sc : p.skc) || {}; return charSvg(p.g, c.deel, c.trim); }
function mySvg() { const c = S.me.sc || {}; return charSvg(S.me.g, c.deel, c.trim); }
function takeSelfie() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'user');
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const W = 360, k = W / img.width, c = document.createElement('canvas'); c.width = W; c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let q = 0.75, d = c.toDataURL('image/jpeg', q); while (d.length > 140000 && q > 0.3) { q -= 0.15; d = c.toDataURL('image/jpeg', q); }
      toast('Илгээж байна…'); fetch('/selfie?id=' + uid, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ img: d }) }).then(r => r.json()).then(r => toast(r.ok ? 'Илгээлээ. Админ шалгаад баталгаажуулна' : 'Илгээж чадсангүй, дахин оролдоно уу')).catch(() => toast('Сүлжээний алдаа')); };
    img.onerror = () => toast('Зургийг уншиж чадсангүй'); img.src = url; };
  inp.click();
}
function selfieVals() { const v = S.me.verified || 0; return { cam: !v, sent: v === 1, ok: v === 2, shoot: takeSelfie }; }
function skinVals(v, inst) {
  if (!inst) return {}; const sk = S.me.skin || { owned: {}, eq: {} }, st = inst.state;
  st.bal = S.me.hearts; st.owned = { ...sk.owned }; st.eq = { ...st.eq, ...sk.eq }; if (!inst.__init) { inst.__init = 1; st.sel = { ...st.sel, ...sk.eq }; }
  const vals = inst.renderVals(), cur = inst.get(st.cat, st.sel[st.cat]), id = cur[0], kind = cur[2];
  const has = kind === 'basic' || sk.owned[id], worn = sk.eq[st.cat] === id;
  let act = () => {};
  if (worn) act = () => {}; else if (has) act = () => post({ t: 'skinWear', id });
  else if (kind === 'prime') act = () => { ui.page = 'Prime'; render(true); };
  else if (kind === 'rare') act = () => toast('Ховор зүйл: ' + cur[3]);
  else if (cur[3] > S.me.hearts) act = () => { toast('Зүрх хүрэлцэхгүй'); ui.page = 'Main'; ui.sheet = 'Hearts'; render(true); };
  else act = () => { inst.setState({ k: st.k + 1 }); post({ t: 'skinBuy', id }); };
  if (kind === 'prime' && !has && st.prime) return { ...vals, btn: 'Prime-д нээгдэнэ', btnBg: '#D63A5E', act: () => { ui.page = 'Prime'; render(true); } };
  return { ...vals, act };
}
// ---------- Админ (дизайн) ----------
const A_ = () => S.admin || { users: [], rooms: [], reports: [], verifyQ: [], day: {} };
function admOp(op, uid, amt, extra) { post({ t: 'admin', op, uid, amt, ...(extra || {}) }); }
function admSelU() { return A_().users.find(x => x.uid === ui.admU) || null; }
const admPend = () => A_().reports.filter(r => !r.done).length;
const agoT = t => { const m = Math.floor((srvNow() - t) / 60000); return m < 1 ? 'дөнгөж сая' : m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ц ' + (m % 60) + ' мин'; };
const dmy = t => { const d = new Date(t); return String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function admBase() { return { repN: admPend() || '', repNum: admPend(), me: S.me.nm }; }
function admDashVals() {
  const A = A_(), U = A.users, on = U.filter(x => x.on), D = A.day || {}, f = on.filter(x => x.g === 'f').length, m = on.length - f;
  const alerts = [];
  U.filter(x => x.reports >= 3).forEach(x => alerts.push({ c: '#C42F55', t: 'Гомдол 3+ авсан', s: x.nm + ' · ' + x.reports + ' гомдол' }));
  (A.verifyQ || []).forEach(v => alerts.push({ c: '#E0A100', t: 'Баталгаажуулалт хүлээж байна', s: v.nm + ' · ' + agoT(v.t) + ' өмнө' }));
  U.filter(x => x.banned).forEach(x => alerts.push({ c: '#7A5C66', t: 'Хоригтой', s: x.nm + ' · ' + dmy(x.banned) + ' хүртэл' }));
  if (A.maint) alerts.push({ c: '#3F6FC9', t: 'Засвар явагдаж байна', s: dmy(A.maint) + ' хүртэл' });
  if (!alerts.length) alerts.push({ c: '#2E9E6B', t: 'Бүх зүйл хэвийн', s: 'Анхаарах зүйл алга' });
  const PH = { intro: 'Танилцуулга', play: 'Тоглож байна', result: 'Дүн', vote: 'Сонголт', final: 'Финал', reveal: 'Илрүүлэлт' };
  const rooms = A.rooms.map(r => ({ a: (r.mode === 'main' ? 'Хосоо ол' : r.mode === 'turbo' ? 'Турбо' : 'Хаалттай') + ' #' + String(r.id).slice(-4), b: 'Раунд ' + r.round + '/' + r.rounds + ' · ' + (PH[r.phase] || r.phase), c: r.players.split(', ').length + ' хүн', d: r.game || '—' }));
  rooms.push({ a: 'Дараалал', b: 'Хосоо ол ' + A.queues.main + ' · Турбо ' + A.queues.turbo, c: (A.queues.main + A.queues.turbo) + ' хүн', d: '—' });
  rooms.push({ a: 'Хурдан танилц', b: (A.speeds || 0) + ' хос давхиж байна', c: (A.speeds || 0) * 2 + ' хүн', d: '—' });
  rooms.push({ a: 'Болзооны гэр', b: A.dates + ' болзоо', c: A.dates * 2 + ' хүн', d: '—' });
  const H = (A.hours || Array(24).fill(0)).slice(); const hr = new Date(srvNow() + 8 * 3600000).getUTCHours(); H[hr] = Math.max(H[hr], on.length); const mx = Math.max(1, ...H), pk = H.indexOf(Math.max(...H));
  const bars = H.map((v, i) => { const h = Math.max(2, v / mx * 170); return { k: 'h' + i, x: 12 + i * 27, y: 200 - h, h, f: i === hr ? '#D63A5E' : '#F2B8C6' }; });
  const now = new Date(), WD = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
  return { ...admBase(), now: WD[now.getDay()] + ', ' + dmy(now), on: fmt(on.length), onSub: 'Нийт бүртгэл ' + U.length, games: fmt((D.games || 0) + (D.turbo || 0) + (D.party || 0) + (D.speed || 0)),
    gamesSub: `Хосоо ол ${D.games || 0} · Турбо ${D.turbo || 0} · Хурдан ${D.speed || 0}`, dates: fmt(D.dates || 0), datesSub: 'Урилгаар ' + (D.inv || 0), spent: fmt(D.spent || 0), spentSub: 'Өнөөдөр · QPay тестийн дараа',
    repSub: A.reports.length + ' нийт', ratio: on.length ? `Онлайн: эмэгтэй ${f} / эрэгтэй ${m} (${Math.round(f / on.length * 100)}% / ${Math.round(m / on.length * 100)}%)` : 'Одоо онлайн хүн алга' + (Math.max(...H) ? ` · Өнөөдрийн оргил ${pk}:00 (${Math.max(...H)} хүн)` : ''), alerts, rooms, bars,
    maintT: A.maint ? 'Засвар дуусгах' : 'Засвар эхлүүлэх (30 мин)', maintGo: () => { if (!A.maint && !confirm('30 минутын засвар эхлүүлэх үү? Бүх хүнд засварын дэлгэц гарна.')) return; admOp('maint', null, A.maint ? 0 : 30); } };
}
function admRepVals() {
  const A = A_(), R = A.reports; if (ui.admRep == null || !R[ui.admRep]) ui.admRep = 0; const r = R[ui.admRep];
  const cnt = id => R.filter(x => x.whoId === id).length;
  const doIt = (lbl, f) => () => { f(); post({ t: 'admin', op: 'repDone', i: ui.admRep, res: lbl }); };
  const base = { ...admBase(), left: admPend(), list: R.map((x, i) => ({ k: 'r' + i + x.t, who: x.who, why: x.why, ago: agoT(x.t), id: 'G-' + String(x.t).slice(-4), bg: i === ui.admRep ? '#FFF0F3' : '#FFFFFF', b: i === ui.admRep ? '2px solid #D63A5E' : '1px solid #EAD8DB',
    tag: x.done || (cnt(x.whoId) >= 3 ? cnt(x.whoId) + ' гомдол' : 'Шинэ'), tagBg: x.done ? '#E3F3EA' : cnt(x.whoId) >= 3 ? '#FDE3E8' : '#F4E6E6', tagC: x.done ? '#2E7D5B' : cnt(x.whoId) >= 3 ? '#B3263F' : '#7A5C66', go: () => { ui.admRep = i; render(true); } })) };
  if (!r) return { ...base, id: '', who: 'Гомдол алга', by: '—', why: '—', where: '—', ago: '—', n: '', hasChat: false, noChat: true, chat: [], open: false, closed: true, result: 'Шинэ гомдол ирэхэд энд гарна', warn() {}, b24() {}, b7() {}, perm() {}, dismiss() {} };
  const chat = (r.chat || []).map((c, i) => ({ k: 'c' + i, n: c[0], t: c[1], c: c[0] === r.who ? '#B3263F' : '#1D4BB0' }));
  return { ...base, id: 'G-' + String(r.t).slice(-4), who: r.who, by: r.from, why: r.why + (r.note ? ' — ' + r.note : ''), where: r.where || '—', ago: agoT(r.t), n: cnt(r.whoId) + ' удаа гомдол авсан',
    hasChat: chat.length > 0, noChat: !chat.length, chat, open: !r.done, closed: !!r.done, result: r.done ? 'Шийдвэрлэсэн: ' + r.done : '',
    warn: doIt('Анхааруулга', () => admOp('warn', r.whoId, 0, { why: r.why })), b24: doIt('24 цаг хориг', () => admOp('ban', r.whoId, 24, { why: r.why })), b7: doIt('7 хоног хориг', () => admOp('ban', r.whoId, 168, { why: r.why })),
    perm: doIt('Бүрмөсөн хаасан', () => admOp('ban', r.whoId, 24 * 3650, { why: r.why })), dismiss: doIt('Үндэслэлгүй', () => {}) };
}
function admUserVals() {
  const A = A_(), U = A.users, q = (ui.admQ || '').toLowerCase();
  if (!ui.admU && U.length) { ui.admU = U[0].uid; admOp('look', ui.admU); }
  const u = admSelU() || {}; const hits = U.filter(x => !q || x.nm.toLowerCase().includes(q) || (x.sid || '').toLowerCase().includes(q)).slice(0, 8);
  const amt = parseInt(ui.admAmt || '', 10), ok = !isNaN(amt) && amt !== 0 && (ui.admWhy || '').trim().length >= 4;
  return { ...admBase(), q: ui.admQ || '', onQ: (e, el) => { ui.admQ = el.value; render(true); },
    hits: hits.map(x => ({ k: x.uid, nm: (x.on ? '● ' : '') + x.nm, bg: x.uid === ui.admU ? '#FFE3EA' : '#FFFFFF', go: () => { ui.admU = x.uid; admOp('look', x.uid); render(true); } })),
    ini: (u.nm || '?')[0], nm: u.nm || '—', sub: `ID ${u.sid || '—'} · ${u.g === 'f' ? 'эмэгтэй' : 'эрэгтэй'} · ${u.on ? 'онлайн' : 'офлайн'}${u.phone ? ' · утастай' : ''}`,
    tag1: (u.reports || 0) + ' гомдол', tag2: u.verified === 2 ? 'Баталгаажсан' : u.verified === 1 ? 'Баталгаажуулалт хүлээж байна' : 'Баталгаажаагүй', tag3: u.banned ? 'Хориг: ' + dmy(u.banned) + ' хүртэл' : 'Хориггүй',
    s1: u.games || 0, s2: u.dates || 0, s3: u.matches || 0, s4: u.wins || 0, s5: u.reports || 0, s6: (A.actsOf || []).filter(x => /хориг/.test(x.m)).length,
    bal: fmt(u.hearts || 0), amt: ui.admAmt || '', why: ui.admWhy || '', onAmt: (e, el) => { ui.admAmt = el.value.replace(/[^0-9-]/g, ''); render(true); }, onWhy: (e, el) => { ui.admWhy = el.value; render(true); },
    okBg: ok ? '#D63A5E' : '#E4CBD0', hint: ok ? '' : 'Дүн ба 4+ тэмдэгт шалтгаан заавал',
    apply: () => { if (!ok) return; admOp('give', u.uid, amt, { why: ui.admWhy }); ui.admAmt = ''; ui.admWhy = ''; render(true); }, log: [], hasLog: false,
    vT: u.verified === 1 ? 'Баталгаажуулах ✓' : u.verified === 2 ? 'Баталгаажуулалт цуцлах' : 'Нас шалгуулах',
    tx: (A.txOf || []).map(x => ({ d: dmy(x.t), r: x.l, a: (x.a > 0 ? '+' : '−') + fmt(Math.abs(x.a)), c: x.a > 0 ? '#2E9E6B' : '#B3263F' })),
    img: A.selfieOf || '', acts: (A.actsOf || []).map(x => ({ d: dmy(x.t), t: x.m })), next: u.banned ? 'Хориг тавигдсан · «Хориг тавих» дахин дарвал цуцална' : 'Хориг тавих = 24 цаг' };
}
setInterval(() => { if (S && ui.offSince && Date.now() - ui.offSince > 2500) renderOv(); else if (S && !ui.offSince && ov.name === 'Offline') renderOv(); }, 1000);
function showGift(g) {
  const el = $('#gpop'); ui.gpOn = true; store.set('giftSeen', g.id);
  el.querySelector('.gi').textContent = g.kind === 'Цэцэг' ? '🌹' : g.kind === 'Хадаг' ? '🎗️' : g.kind === 'Алмаз' ? '💎' : '💝';
  el.querySelector('.t').textContent = `${g.from} танд бэлэг илгээлээ!`;
  el.querySelector('.s').textContent = g.kind ? g.kind + ' бэлэг' : 'Зүрхний бэлэг';
  el.querySelector('.n').textContent = '+' + fmt(g.n) + ' ♥';
  el.querySelectorAll('i').forEach(x => x.remove());
  const C = ['#D63A5E', '#F2C14E', '#3F6FC9', '#2E9E6B', '#FF8FAD', '#9B59D0'];
  for (let i = 0; i < 46; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = C[i % C.length]; c.style.animationDuration = (1.6 + Math.random() * 1.8) + 's'; c.style.animationDelay = (Math.random() * .6) + 's'; el.appendChild(c); }
  el.classList.add('on'); try { navigator.vibrate && navigator.vibrate(60); } catch {}
  el.querySelector('button').onclick = () => { el.classList.remove('on'); ui.gpOn = false; };
}
function wantInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone, mobile = /iPhone|iPad|Android/.test(navigator.userAgent);
  return mobile && !standalone && (S.me.stats.games || 0) >= 1 && Date.now() > (store.get('installAt') || 0);
}
function maybeAskNotify(nm) { try { if (window.Notification && Notification.permission === 'default' && !store.get('notifyAsked')) ui.askNotify = nm; } catch {} }
// ---------- navigation from design links ----------
let navAs = null;
function nav(t) {
  const sc = navAs || mount.name; navAs = null;
  if (sc === 'Welcome') { if (t === 'LoginPhone') ui.flow = 'phone'; else if (t === 'Register1') { ui.flow = 'phone'; ui.newUser = true; } return render(true); }
  if (sc === 'LoginPhone') { if (t === 'Back') ui.flow = 'welcome'; else { const d = (mount.inst && mount.inst.state.d) || ''; if (d.length !== 8) return toast('8 оронтой дугаар оруулна уу'); ui.phone = d; ui.pin = ''; ui.flow = 'pin'; } return render(true); }
  if (sc === 'LoginDevice') { if (t === 'Here') { ui.devBusy = null; doLogin(true); return; } ui.devBusy = null; if (t === 'NotMe') { ui.flow = 'welcome'; toast('PIN-ээ солихын тулд админд хандана уу'); } else ui.flow = 'pin'; return render(true); }
  if (sc === 'LoginOTP') { if (t === 'Back') { ui.flow = 'phone'; return render(true); } if (t === 'Go') doLogin(); return; }
  if (sc === 'Register1') { if (t !== 'Register2') return; const nm = (mount.inst && mount.inst.state.name || '').trim(); if (!ui.reg.g) return toast('Хүйсээ сонгоно уу');
    const q = s => mount.root.querySelector(s); const y = +q('#by').value, mo = +q('#bm').value, d = +q('#bd').value; ui.reg = { ...ui.reg, nm, y, mo, d };
    if (!nm) return toast('Нэрээ оруулна уу');
    fetch('/name?id=' + uid + '&n=' + encodeURIComponent(nm)).then(r => r.json()).then(r => { if (!r.ok) { toast(`«${nm}» нэрийг өөр хүн авсан байна. Өөр нэр сонгоно уу`); return; } ui.flow = 'reg2'; render(true); }).catch(() => { ui.flow = 'reg2'; render(true); }); return; }
  if (sc === 'Register2') { if (t === 'Register1') { if (ui.editing) { ui.flow = null; ui.editing = false; ui.sheet = 'Profile'; } else ui.flow = 'reg1'; return render(true); } const on = (mount.inst && mount.inst.state.on) || []; if (on.length < 2) return toast('Дор хаяж 2 сонгоно уу'); ui.reg.interests = on; ui.flow = 'reg3'; return render(true); }
  if (sc === 'Register3') { if (t === 'Register2') { ui.flow = 'reg2'; return render(true); } const q = s => mount.root.querySelector(s); const R0 = ui.reg;
    if (ui.editing) { post({ t: 'profile', interests: R0.interests || [], mbti: R0.mbti || '', job: q('#job') ? q('#job').value : '', bio: q('#bio') ? q('#bio').value : '' }); ui.flow = null; ui.editing = false; ui.page = 'Main'; ui.sheet = 'Profile'; toast('Профайл хадгалагдлаа'); return render(true); }
    post({ t: 'register', nm: R0.nm, g: R0.g, birth: `${R0.y}-${String(R0.mo).padStart(2, '0')}-${String(R0.d).padStart(2, '0')}`, interests: R0.interests || [], mbti: R0.mbti || '', job: q('#job') ? q('#job').value : '', bio: q('#bio') ? q('#bio').value : '' });
    ui.flow = 'done'; return render(true); }
  if (sc === 'RegisterDone') { ui.flow = null; ui.page = 'Main'; return render(true); }
  if (sc === 'AgeCheck') { if (t === 'VerifySelfie') ui.page = 'VerifySelfie'; else if (t === 'Under18') { post({ t: 'under18' }); store.set('save', null); ui.u18 = true; } else toast('Насаа баталгаажуулсны дараа тоглоно'); return render(true); }
  if (sc === 'Under18') { ui.u18 = false; store.set('uid', null); location.reload(); return; }
  if (/^Admin/.test(sc)) { if (sc === 'AdminReports' && t === 'AdminUser') { const r = A_().reports[ui.admRep || 0]; if (r) { ui.admU = r.whoId; admOp('look', r.whoId); } } if (['AdminDash', 'AdminReports', 'AdminUser'].includes(t)) ui.adminTab = t; else if (t === 'Simple' || t === 'Rooms' || t === 'Conf') ui.adminSimple = true; else if (t === 'Bans') { ui.adminTab = 'AdminReports'; } else if (t === 'Tx') { ui.adminTab = 'AdminUser'; } else if (t === 'Ban') { const u = admSelU(); if (u) { if (u.banned) admOp('unban', u.uid); else admOp('ban', u.uid, 24); } } else if (t === 'Verify') { const u = admSelU(); if (u) admOp(u.verified === 2 ? 'unverify' : u.verified === 1 ? 'verify' : 'age', u.uid); } return render(true); }
  if (['SkinShop', 'Prime', 'VerifyIntro', 'VerifySelfie'].includes(sc)) { if (t === 'Back') { ui.page = sc === 'VerifySelfie' && !S.me.ageCheck ? 'VerifyIntro' : sc === 'VerifyIntro' ? 'Settings' : 'Main'; if (sc === 'VerifySelfie' && S.me.verified) ui.page = 'Main'; } else if (t === 'Prime') ui.page = 'Prime'; else if (t === 'Selfie') ui.page = 'VerifySelfie'; else if (t === 'Soon') toast('Prime QPay холбогдсоны дараа нээгдэнэ'); else soon(); return render(true); }
  if (/^Main/.test(sc) && t === 'Dark') { store.set('dark', store.get('dark') ? 0 : 1); return render(true); }
  if (/^Main/.test(sc) && sc !== 'Main') { navAs = 'Main'; return nav(t); }
  if (sc === 'Main' && t === 'SkinShop') { ui.page = 'SkinShop'; return render(true); }
  if (sc === 'Main') { if (t === 'Hearts' || t === 'Profile') ui.sheet = t; else if (['PlayModes', 'Friends', 'ChatList', 'DateHub'].includes(t)) ui.page = t; else return soon(); return render(true); }
  if (sc === 'Friends' || sc === 'FriendsInvites' || sc === 'ChatList') { if (t === 'Back') ui.page = 'Main'; return render(true); }
  if (sc === 'DateHub') { if (t === 'Back') ui.page = 'Main'; else if (t === 'Friends') ui.page = 'Friends'; return render(true); }
  if (sc === 'Chat') { if (t === 'Back') ui.page = ui.chatFrom && ui.chatFrom !== 'Chat' ? ui.chatFrom : 'ChatList'; else if (t === 'Invite') return inviteF(ui.chatWith); return render(true); }
  if (['TxHistory', 'DailyReward', 'Achievements', 'InviteFriends'].includes(sc)) {
    if (t === 'Back') { if (sc === 'TxHistory' && ui.backTo === 'Settings') ui.page = 'Settings'; else { ui.page = 'Main'; ui.sheet = ui.backTo === 'Settings' ? null : 'Hearts'; } }
    else if (t === 'Claim') { if (S.me.daily) post({ t: 'daily' }); else toast('Өнөөдрийн бэлгээ авсан. Маргааш дахин ирээрэй'); }
    return render(true); }
  if (sc === 'Settings') { if (t === 'Back') { ui.page = 'Main'; ui.sheet = 'Profile'; } else if (t === 'TxHistory') { ui.page = 'TxHistory'; ui.backTo = 'Settings'; } else if (t === 'Legal' || t === 'DeleteAccount' || t === 'Prime' || t === 'VerifyIntro') ui.page = t;
    else if (t === 'Logout') logout(); else if (t === 'Blocked') { if ((S.me.blockedL || []).length) ui.page = 'Blocked'; else toast('Блоклосон хүн алга'); } else soon(); return render(true); }
  if (sc === 'Legal') { ui.page = 'Settings'; return render(true); }
  if (sc === 'DeleteAccount') { if (t === 'Back') { ui.page = 'Settings'; return render(true); } if (t === 'Welcome') { post({ t: 'deleteMe' }).then(() => logout()); } return; }
  if (sc === 'DateAccepted') { if (t === 'Go') ui.accSeen = S.date.start; return render(true); }
  if (sc === 'Banned') { if (t === 'Appeal') { ui.report = null; toast('Гомдлоо админд бичнэ үү: Профайл › Тохиргоо'); } else ui.page = 'Main'; return render(true); }
  if (sc === 'PrivateRoom') { if (t === 'Back') ui.page = 'PlayModes'; else if (t === 'Join') { if ((ui.pcode || '').length !== 6) return toast('6 оронтой код оруулна уу'); post({ t: 'pjoin', code: ui.pcode }); ui.lobby = true; } else if (t === 'Create') { const n = (mount.root.querySelector('#rn') || {}).value || ''; post({ t: 'pcreate', name: n }); ui.lobby = true; } return render(true); }
  if (/^Speed/.test(sc)) { if (t === 'Exit' || t === 'Home' || t === 'Back' || t === 'Main2') { post({ t: 'spLeave' }); ui.page = t === 'Back' || t === 'Main2' ? 'PlayModes' : 'Main'; }
    else if (t === 'Next') post({ t: 'spNext' }); else if (t === 'Again') post({ t: 'spGo', fresh: true }); else if (t === 'Buy') { if (S.me.hearts < 500) return toast('Зүрх хүрэлцэхгүй'); post({ t: 'spGo', buy: true, fresh: true }); }
    else if (t === 'Date') post({ t: 'spDate' }); else if (t === 'Peek') { ui.spPeek = true; } else if (t === 'AddAll') toast('Match болсон хүмүүс аль хэдийн найз болсон'); else if (t === 'Prime') toast('Prime QPay-ийн дараа нээгдэнэ'); else soon(); return render(true); }
  if (sc === 'PlayModes') { if (t === 'SpeedSolo' || t === 'Speed') { post({ t: 'spGo' }); return; } if (t === 'PrivateRoom') { ui.page = 'PrivateRoom'; return render(true); } if (t === 'Main') ui.page = 'Main'; else if (t === 'Queue') post({ t: 'queue', mode: 'main' }); else if (t === 'TurboQueue') post({ t: 'queue', mode: 'turbo' }); else return soon(); return render(true); }
  if (sc === 'TurboQueue') { if (t === 'Leave') post({ t: 'leave' }); return; }
  if (sc === 'Queue') { if (t === 'Leave') post({ t: 'leave' }); else if (t === 'Lobby') { ui.lobby = true; render(true); } else soon(); return; }
  if (sc === 'Lobby') { if (t === 'Nop' && S.queue && S.queue.party && S.queue.host) { post({ t: 'pstart' }); return; } if (t === 'Leave') { ui.lobbyLeave = true; render(true); } else if (['Luck', 'Quiz', 'Emotes'].includes(t)) { ui.lpanel = t; render(true); } else if (t !== 'Nop') soon(); return; }
  if (sc === 'QueueLong') { if (t === 'Leave') post({ t: 'leave' }); else if (t === 'Lobby') { ui.lobby = true; render(true); } else if (t === 'Turbo') { post({ t: 'leave' }); setTimeout(() => post({ t: 'queue', mode: 'turbo' }), 300); } return; }
  if (sc === 'FinalResult' || sc === 'FinalMatchNoKey') { if (t === 'Home') { post({ t: 'leave' }); ui.page = 'Main'; } else if (t === 'Go' && sc === 'FinalMatchNoKey') toast('Тестэд зүрх худалдаж авах боломжгүй'); return; }
  if (sc === 'FinalNoMatch') { post({ t: 'leave' }); ui.page = t === 'Again' ? 'PlayModes' : 'Main'; return render(true); }
  if (sc === 'DateRoom') { if (t === 'Leave') post({ t: 'leave' }); else if (t === 'ExtendAsk' || t === 'Extend') { ui.dpanel = 'Extend'; render(true); } else if (t === 'Gifts' || t === 'Gift') { ui.dpanel = 'Gifts'; render(true); } else if (t === 'Games') { ui.dpanel = 'Games'; render(true); } else if (t === 'Emotes') { ui.dpanel = 'Emotes'; render(true); } else soon(); return; }
  if (sc === 'DateEnded') { if (t === 'Home') { post({ t: 'clearLast' }); ui.page = 'Main'; } else { const L = S.lastDate || {}; if (L.withId && fr(L.withId)) { post({ t: 'clearLast' }); openChat(L.withId, 'Main'); } else if (L.withId) { post({ t: 'friend', uid: L.withId }); toast('Найзын хүсэлт илгээлээ. Зөвшөөрвөл чатлах боломжтой'); } } return render(true); }
  if (t === 'CrownBoard') { ui.board = true; return render(true); }
  if (t === 'Nop') return;
  soon();
}
mount.onNav = nav;

// ---------- legacy (simple) panels: hearts, profile, admin, game play ----------
const av = (nm, g, extra = '') => `<span class="av" style="background:${g === 'f' ? '#C8323C' : '#3F6FC9'};${extra}">${esc(ini(nm))}</span>`;
function vPanel(which) {
  const m = S.me, back = `<button class="btn" data-l="home" style="height:44px">← Нүүр</button>`;
  if (which === 'Blocked') { const L = m.blockedL || []; return `<button class="btn" data-l="Settings" style="height:44px">← Тохиргоо</button><div class="card"><b>Блоклосон хүмүүс</b><div class="note">Блокоо гаргавал тэр хүн тантай дахин тоглолтод таарч, хүсэлт илгээх боломжтой болно.</div></div>` + (L.length ? L.map(x => `<div class="pp" style="cursor:default"><span style="flex:1"><b>${esc(x.nm)}</b></span><button class="btn" data-unb="${esc(x.uid)}" style="height:38px;padding:0 14px">Блок гаргах</button></div>`).join('') : '<div class="card note">Блоклосон хүн алга</div>'); }
  const tabs = `<div class="tabs">${[['Hearts', 'Зүрх'], ['Profile', 'Профайл'], ...(m.admin ? [['Admin', 'Админ']] : [])].map(([k, t]) => `<button class="tb ${ui.page === k ? 'on' : ''}" data-l="${k}">${t}</button>`).join('')}</div>`;
  if (which === 'Hearts') { const row = (a, b) => `<div class="pp" style="cursor:default"><span style="flex:1">${a}</span><b>${b}</b></div>`;
    return back + tabs + `<div class="card" style="text-align:center;display:flex;flex-direction:column;gap:8px"><div class="lbl">Таны зүрх</div><div class="big" style="color:var(--acc)">♡ ${fmt(m.hearts)}</div><div class="note">Түлхүүр: ${m.keys} · Үнэгүй болзоо: ${m.freeDates}</div><button class="btn p" data-l="daily" ${m.daily ? '' : 'disabled'}>${m.daily ? 'Өдрийн бэлэг авах +100' : 'Өнөөдрийн бэлгээ авсан'}</button><button class="btn" disabled>Зүрх авах (QPay удахгүй)</button></div>
    <div class="card"><div class="lbl">Үнэ</div>${row('Болзоо 5 мин', '♡ 1,000')}${row('Болзоо сунгах +5 мин', '♡ 500')}${row('Цэцэг бэлэг', '♡ 100')}${row('Хосоо ол дуусгах', '+50')}${row('Түрүүлэх', 'түлхүүр')}${row('Шинэ хүн', '3 үнэгүй болзоо')}</div><p class="note">Тест: шинэ хүн 1,000 зүрхтэй. QPay холбогдоход тэглэнэ.</p>`; }
  if (which === 'Profile') { const st = m.stats || {}, p = m.profile || {};
    return back + tabs + `<div class="card" style="display:flex;align-items:center;gap:12px">${av(m.nm, m.g, 'width:56px;height:56px;font-size:24px')}<span style="flex:1"><b style="font-size:20px">${esc(m.nm)}</b><br><span class="note">${m.g === 'f' ? 'Эмэгтэй' : 'Эрэгтэй'} · ID #${esc(m.sid)}${m.phone ? ' · ' + esc(m.phone) : ''}</span></span></div>
    <div class="games">${[['Тоглолт', st.games], ['Түрүүлсэн', st.wins], ['Match', st.matches], ['Болзоо', st.dates]].map(([a, b]) => `<div class="gm" style="text-align:center"><b style="font-size:26px">${b || 0}</b><span>${a}</span></div>`).join('')}</div>
    <div class="card"><div class="lbl">Сонирхол</div><div class="note">${esc((p.interests || []).join(', ') || '—')}</div>${p.mbti ? `<div class="lbl">MBTI</div><div class="note">${esc(p.mbti)}</div>` : ''}${p.job ? `<div class="lbl">Мэргэжил</div><div class="note">${esc(p.job)}</div>` : ''}${p.bio ? `<div class="lbl">Тухай</div><div class="note">${esc(p.bio)}</div>` : ''}</div>
    ${m.registered ? '' : '<button class="btn p" data-l="register">Утсаа холбож бүртгүүлэх</button>'}
    <details class="card"><summary class="lbl" style="cursor:pointer">Админ</summary><div class="row" style="margin-top:8px"><input id="akey" type="password" placeholder="Админ түлхүүр" autocomplete="off" style="flex:2"><button class="btn" data-l="akey" style="flex:1">Нэвтрэх</button></div></details>`; }
  if (which === 'Admin' && m.admin) return back + vAdmin();
  if (which === 'Admin') return back + `<div class="card" style="display:flex;flex-direction:column;gap:8px"><b>Админ</b><div class="row"><input id="akey" type="password" placeholder="Админ түлхүүр" autocomplete="off" style="flex:2"><button class="btn" data-l="akey" style="flex:1">Нэвтрэх</button></div></div>`;
  return back;
}
function vAdmin() {
  const A = S.admin; if (!A) return '<div class="card">Ачааллаж байна…</div>'; const u = A.users, sel = ui.adminSel;
  return `<button class="btn p" data-l="admDesign">Том самбар руу (компьютерт)</button><div class="card"><b>Тойм</b><div class="note">Онлайн ${u.filter(x => x.on).length} / нийт ${u.length} · өрөө ${A.rooms.length} · болзоо ${A.dates} · дараалал: ${A.queues.main} + ${A.queues.turbo}</div></div>
  <div class="card" style="display:flex;flex-direction:column;gap:8px"><b>Тест өрөө эхлүүлэх</b><div class="note">Хүмүүсээ сонгоод эхлүүлнэ, дутууг бот дүүргэнэ.</div><div class="row"><button class="btn p" data-aop="start" data-m="main" ${sel.size ? '' : 'disabled'}>Хосоо ол (${sel.size})</button><button class="btn p" data-aop="start" data-m="turbo" ${sel.size ? '' : 'disabled'}>Турбо (${sel.size})</button></div></div>
  <div class="card" style="display:flex;flex-direction:column;gap:6px"><b>Хэрэглэгчид</b>${u.map(x => `<div class="pp" style="cursor:default;flex-wrap:wrap;${x.on ? '' : 'opacity:.5'}"><button class="chk ${sel.has(x.uid) ? 'on' : ''}" data-asel="${esc(x.uid)}">${sel.has(x.uid) ? '✓' : ''}</button>${av(x.nm, x.g)}<span style="flex:1;min-width:120px">${esc(x.nm)}${x.admin ? ' <span class="pill">админ</span>' : ''}<br><span class="note">${x.on ? esc(x.scene) : 'офлайн'} · ♡ ${fmt(x.hearts)} · ${x.games} тоглолт</span></span><span class="row" style="gap:4px"><button class="mini" data-aop="give" data-uid="${esc(x.uid)}" data-amt="1000">+1k</button><button class="mini" data-aop="key" data-uid="${esc(x.uid)}">Түлхүүр</button><button class="mini" data-aop="kick" data-uid="${esc(x.uid)}">Гаргах</button></span></div>`).join('')}</div>
  <div class="card" style="display:flex;flex-direction:column;gap:6px"><b>Гомдлууд</b>${(A.reports || []).length ? A.reports.map(r => `<div class="pp" style="cursor:default;flex-direction:column;align-items:flex-start"><span><b>${esc(r.who)}</b> ← ${esc(r.from)} · ${esc(r.why)}</span>${r.note ? `<span class="note">${esc(r.note)}</span>` : ''}</div>`).join('') : '<div class="note">Гомдол алга</div>'}</div>
  <div class="card" style="display:flex;flex-direction:column;gap:6px"><b>Өрөөнүүд</b>${A.rooms.map(r => `<div class="pp" style="cursor:default"><span style="flex:1">${r.mode === 'main' ? 'Хосоо ол' : 'Турбо'} · ${esc(r.phase)} · ${r.round}/${r.rounds} ${esc(r.game)}<br><span class="note">${esc(r.players)}</span></span><button class="mini" data-aop="end" data-id="${esc(r.id)}">Хаах</button></div>`).join('') || '<span class="note">Өрөө алга</span>'}</div>`;
}
function vPlay() {
  const r = S.room, g = G[r.game.id], p = r.game.pair;
  if (!p) return `<div class="card note">Та энэ раундад оролцохгүй байна.</div>`;
  const left = Math.max(0, p.left - (p.fin ? 0 : Date.now() - recvAt)); const nowH = srvNow();
  const pct = Math.round(Math.min(1, g.got(p.s) / g.total(p.s)) * 100);
  const seeV = `<div class="area" data-r="s">${g.viewSee(p.s, left, nowH)}</div>`, doV = `<div class="area" data-r="d">${g.viewDo(p.s, left, nowH)}</div>`;
  const mine = p.solo ? `<div class="panel"><h3>ХАРДАГ ТАЛ</h3>${seeV}</div><div class="panel"><h3>ХИЙДЭГ ТАЛ</h3>${doV}</div>` : (p.see === S.me.uid ? `<span class="role">${g.both ? 'Хоёулаа зэрэг тоглоно' : 'Та харна → ' + esc(p.partner) + '-д хэлээрэй'}</span>${seeV}` : `<span class="role">${g.both ? 'Хоёулаа зэрэг тоглоно' : 'Та хийнэ · ' + esc(p.partner) + ' зааж өгнө'}</span>${doV}`);
  return `<div class="hud"><span style="flex:1"><span style="font-size:11px;color:#FFD98A;font-weight:800">РАУНД ${r.round}/${r.rounds} · ${esc(p.partner)}-тай</span><br><b>${esc(g.name)}</b></span><span style="text-align:right;font-size:12px;color:#CDB9D6">${pct}%<br><b style="color:#fff">${fmt(score(r.game.id, p.s, left))}</b></span><span class="t">${mmss(left)}</span></div>` +
    (p.fin ? `<div class="card pop" style="text-align:center"><b>Дууслаа! ${fmt(p.score)} оноо</b><div class="note">Бусад хосыг хүлээж байна…</div></div>` : mine);
}

// ---------- render ----------
let lastPanel = '';
function render(force) {
  const sc = chooseScreen(); if (!sc) return;
  const panel = $('#panel'), screen = $('#screen');
  if (sc.legacy) {
    renderOv();
    screen.style.display = 'none'; panel.style.display = 'flex';
    const html = sc.legacy === 'play' ? vPlay() : sc.legacy === 'wait' ? '<div class="card">Түр хүлээнэ үү…</div>' : vPanel(sc.legacy);
    if (html !== lastPanel) { const ip = panel.querySelector('input'); const keep = ip ? ip.value : null; panel.innerHTML = html; lastPanel = html; if (keep !== null && panel.querySelector('input')) panel.querySelector('input').value = keep; }
    mount.name = null; if (document.body.classList.contains('wide')) { document.body.classList.remove('wide'); fit(); } return;
  }
  panel.style.display = 'none'; screen.style.display = 'block'; lastPanel = '';
  { const w = /^Admin/.test(sc.name); if (w !== document.body.classList.contains('wide')) { document.body.classList.toggle('wide', w); fit(); } }
  if (sc.key && sc.key !== ui.lastKey) { mount.name = null; ui.lastKey = sc.key; }
  mount.show(sc.name, { live: sc.live, logic: sc.logic, extraCss: (sc.extraCss || '') + EXTRA_CSS });
  if (ui.editing && !ui.preset && mount.inst && mount.name === 'Register2') { ui.preset = true; mount.inst.setState({ on: (S.me.profile.interests || []).slice() }); }
  if (ui.editing && mount.name === 'Register3' && ui.preset !== 3) { ui.preset = 3; const p = S.me.profile, j = mount.root.querySelector('#job'), b = mount.root.querySelector('#bio'); if (j) j.value = p.job || ''; if (b) b.value = p.bio || ''; }
  const want = ui.page === 'Chat' && sc.name === 'Chat' ? ui.chatWith : null;
  if (want !== ui.openSent) { ui.openSent = want; post({ t: 'open', with: want }); }
  renderOv(); armBack();
}
const EXTRA_CSS = `:host{display:block} a,button{-webkit-tap-highlight-color:transparent}`;
setInterval(() => { if (S) render(); }, 250);

// legacy panel input
document.addEventListener('pointerdown', e => { const t = e.target.closest('#panel [data-a]'); if (!t) return; e.preventDefault(); const rr = t.closest('[data-r]'); post({ t: 'act', a: t.dataset.a, v: t.dataset.v === undefined ? null : Number(t.dataset.v), r: rr ? rr.dataset.r : 'd' }); });
document.addEventListener('click', e => {
  const t = e.target.closest('#panel button'); if (!t || t.dataset.a) return;
  const l = t.dataset.l;
  if (l === 'home') ui.page = 'Main';
  else if (l === 'admDesign') { ui.adminSimple = false; ui.page = 'Admin'; }
  else if (l === 'Hearts' || l === 'Profile' || l === 'Admin' || l === 'Settings') ui.page = l;
  else if (t.dataset.unb) { if (confirm('Блокийг гаргах уу?')) post({ t: 'unblock', uid: t.dataset.unb }); }
  else if (l === 'daily') post({ t: 'daily' });
  else if (l === 'register') { ui.flow = 'phone'; }
  else if (l === 'akey') { store.set('akey', ($('#akey').value || '').trim()); hello(); toast('Шалгаж байна…'); }
  else if (t.dataset.asel) { const id = t.dataset.asel; ui.adminSel.has(id) ? ui.adminSel.delete(id) : ui.adminSel.add(id); }
  else if (t.dataset.aop) { const x = { t: 'admin', op: t.dataset.aop, uid: t.dataset.uid, id: t.dataset.id, amt: Number(t.dataset.amt), mode: t.dataset.m }; if (x.op === 'start') { x.uids = [...ui.adminSel]; ui.adminSel.clear(); } post(x); }
  lastPanel = ''; render(true);
});

// Хөгжүүлэлтийн туршилт: #mg=тоглоом,s|d — сервергүйгээр мини тоглоомын дэлгэцийг шалгана
if (/^#mg=/.test(location.hash)) {
  const [gid, R] = location.hash.slice(4).split(','), g = G[gid], t0 = Date.now(), st = g.init(t0);
  const pair = { s: st, see: R === 's' ? 'me' : 'p', doo: R === 's' ? 'p' : 'me', partner: 'Сараа', pg: 'f', score: 0, left: g.dur, fin: false };
  const tick = () => { S = { now: Date.now(), me: { uid: 'me', nm: 'Болд', g: 'm', hearts: 1000, keys: 0, freeDates: 3, stats: {}, profile: {} }, scene: 'room', friends: [],
    room: { mode: 'main', phase: 'play', round: 2, rounds: 5, players: [], history: [], chat: [], game: { id: gid, pair } } }; recvAt = Date.now();
    if (g.tick) g.tick(st, Date.now()); pair.left = Math.max(0, g.dur - (Date.now() - t0)); if (g.done(st)) { pair.fin = true; pair.score = score(gid, st, pair.left); } render(); };
  window.__mgAct = (a, v, rr) => { g.act(st, a, v === null ? undefined : v, Date.now(), rr || (R === 's' ? 's' : 'd')); tick(); };
  window.__mgState = st; setInterval(tick, 200); tick();
} else connect();
// Компьютерээс гараар тоо бичих (утас, PIN дэлгэц)
addEventListener('keydown', e => {
  if (!mount || !['LoginPhone', 'LoginOTP'].includes(mount.name) || !mount.root) return;
  const bs = [...mount.root.querySelectorAll('button')];
  let el = null;
  if (/^[0-9]$/.test(e.key)) el = bs.find(b => b.textContent.trim() === e.key);
  else if (e.key === 'Backspace') el = bs.find(b => b.textContent.trim() === '⌫') || bs[bs.length - 1];
  else if (e.key === 'Enter') el = [...mount.root.querySelectorAll('a[href]')].find(a => !/Back|Welcome/.test(a.getAttribute('href')) && a.textContent.trim().length > 3);
  if (el) { e.preventDefault(); el.click(); }
});
if (location.hostname === 'localhost') window.__t = { get ui() { return ui; }, get S() { return S; }, get mount() { return mount; }, render, navOv, nav, post, store, hello };
}
