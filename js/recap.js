// =========================================================
// 🏅 สรุปสนาม + Badge / Streak
// - ข้อมูล: getSeasonRecap (ผลจริง + โพยทุกคน + คะแนน ของทุกสนามที่ตัดคะแนนแล้ว)
// - เหรียญ/สตรีคคำนวณในเครื่องทั้งหมด ไม่ต้องเพิ่มชีต
// - การ์ดสรุปสนาม: วาดลง canvas 1080×1920 แล้วแชร์ผ่านเมนูแชร์ของมือถือ (LINE ฯลฯ)
// =========================================================

// เหรียญทั้งหมด (need = ต้องทำกี่ครั้งถึงได้ 1 เหรียญ)
const RC_BADGES = [
  { key: 'grand_slam', icon: '🏆', name: 'Grand Slam', desc: 'P1–P4 เป๊ะทั้ง 4', color: '#ffcc00', need: 1 },
  { key: 'king', icon: '👑', name: 'King of the Weekend', desc: 'คะแนนสูงสุดประจำสนาม', color: '#ffcc00', need: 1 },
  { key: 'sniper', icon: '🎯', name: 'Sniper', desc: 'ทาย P1 ถูก 5 ครั้ง', color: '#e10600', need: 5 },
  { key: 'fastest', icon: '⚡', name: 'Fastest Finger', desc: 'ทาย Fastest Lap ถูก 3 ครั้ง', color: '#a855f7', need: 3 },
  { key: 'lone_wolf', icon: '🐺', name: 'Lone Wolf', desc: 'คนเดียวที่ทายถูก', color: '#38bdf8', need: 1 },
  { key: 'on_fire', icon: '🔥', name: 'On Fire', desc: 'ได้คะแนน 5 สนามติด', color: '#ff6a00', need: 5 },
  { key: 'comeback', icon: '🚀', name: 'Comeback', desc: 'ขึ้น 3 อันดับในสนามเดียว', color: '#22c55e', need: 1 },
  { key: 'sprint_master', icon: '🏁', name: 'Sprint Master', desc: 'สปรินต์ได้เต็ม', color: '#f472b6', need: 1 }
];
const RC_BADGE_MAP = {};
RC_BADGES.forEach(function(b) { RC_BADGE_MAP[b.key] = b; });

let rcState = { data: null, stats: null, promise: null };

function rcKey(name) {
  return typeof scoreDriverKey === 'function' ? scoreDriverKey(name) : String(name || '').trim().toLowerCase().split(/\s+/).pop();
}
function rcIsSprint(race) { return /sprint/i.test(race.type || '') || /-SPRINT$/i.test(race.id); }
function rcEsc(v) { return typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v); }

// ชื่อนักแข่งในแอปจากชื่อในชีต (เทียบด้วยนามสกุล)
function rcAppDriver(name) {
  if (!name) return '';
  if (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[name]) return name;
  const k = rcKey(name);
  const hit = typeof DRIVER_INFO !== 'undefined' ? Object.keys(DRIVER_INFO).find(function(n) { return rcKey(n) === k; }) : null;
  return hit || name;
}
function rcCode(name) {
  const last = String(rcAppDriver(name) || '').trim().split(/\s+/).pop() || '';
  return last.normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 3).toUpperCase();
}

// อันดับแบบคะแนนเท่ากันได้อันดับเดียวกัน
function rcRanks(totals) {
  const out = {};
  Object.keys(totals).forEach(function(n) {
    out[n] = 1 + Object.keys(totals).filter(function(o) { return totals[o] > totals[n]; }).length;
  });
  return out;
}

// ---------- คำนวณเหรียญ / สตรีค / สรุปทุกสนาม ----------
function rcCompute(data) {
  const races = (data && data.races) || [];
  const board = Array.isArray(globalLeaderboard) ? globalLeaderboard : [];
  const players = {};
  (Array.isArray(globalPlayers) ? globalPlayers : []).forEach(function(p) { players[p] = true; });
  board.forEach(function(r) { players[String(r[1])] = true; });
  races.forEach(function(rc) { rc.picks.forEach(function(p) { players[p.player] = true; }); });
  const names = Object.keys(players);

  // คะแนนตั้งต้น (ยกมาจากชีต Players) = คะแนนรวมในตาราง - คะแนนทุกสนาม
  const sumRecap = {};
  races.forEach(function(rc) { rc.picks.forEach(function(p) { sumRecap[p.player] = (sumRecap[p.player] || 0) + (Number(p.score) || 0); }); });
  const totals = {};
  names.forEach(function(n) {
    const row = board.find(function(r) { return String(r[1]) === n; });
    totals[n] = row ? (Number(row[2]) || 0) - (sumRecap[n] || 0) : 0;
  });

  const st = {};
  names.forEach(function(n) {
    st[n] = { badges: {}, gains: [], counts: { p1: 0, fl: 0 }, fire: 0, p1Streak: 0, p1Best: 0, fireBest: 0 };
  });
  const give = function(n, key, raceId) {
    st[n].badges[key] = (st[n].badges[key] || 0) + 1;
    st[n].gains.push({ key: key, raceId: raceId });
  };

  const summaries = [];
  races.forEach(function(rc) {
    const sprint = rcIsSprint(rc);
    const act = [rc.p1, rc.p2, rc.p3, rc.p4].map(rcKey);
    const actFl = rcKey(rc.fl);
    const byPlayer = {};
    rc.picks.forEach(function(p) { byPlayer[p.player] = p; });
    const before = rcRanks(totals);
    const scores = {};
    names.forEach(function(n) { scores[n] = byPlayer[n] ? Number(byPlayer[n].score) || 0 : null; });
    names.forEach(function(n) { totals[n] += scores[n] || 0; });
    const after = rcRanks(totals);
    const events = [];

    // ตำแหน่งที่ทายถูก
    const exactBy = {};
    rc.picks.forEach(function(p) {
      exactBy[p.player] = [p.p1, p.p2, p.p3, p.p4].map(function(d, i) { return !!act[i] && rcKey(d) === act[i]; });
    });

    names.forEach(function(n) {
      const s = st[n];
      const p = byPlayer[n];
      const ex = exactBy[n] || [false, false, false, false];
      const exact = ex.filter(Boolean).length;
      if (p && exact === 4) {
        give(n, sprint ? 'sprint_master' : 'grand_slam', rc.id);
        events.push({ type: sprint ? 'sprint_master' : 'grand_slam', player: n });
      }
      if (p && ex[0]) {
        s.counts.p1++;
        if (s.counts.p1 % 5 === 0) give(n, 'sniper', rc.id);
      }
      if (!sprint) s.p1Streak = (p && ex[0]) ? s.p1Streak + 1 : 0;
      s.p1Best = Math.max(s.p1Best, s.p1Streak);
      if (p && !sprint && actFl && rcKey(p.fl) === actFl) {
        s.counts.fl++;
        if (s.counts.fl % 3 === 0) give(n, 'fastest', rc.id);
      }
      s.fire = (scores[n] || 0) > 0 ? s.fire + 1 : 0;
      s.fireBest = Math.max(s.fireBest, s.fire);
      if (s.fire > 0 && s.fire % 5 === 0) give(n, 'on_fire', rc.id);
      if (p && before[n] - after[n] >= 3) { give(n, 'comeback', rc.id); events.push({ type: 'comeback', player: n, up: before[n] - after[n] }); }
    });

    // Lone Wolf: คนเดียวในกลุ่ม (อย่างน้อย 3 คนส่ง) ที่ทายตำแหน่งนั้นถูก
    if (rc.picks.length >= 3) {
      const wolves = {};
      [0, 1, 2, 3].forEach(function(i) {
        const right = rc.picks.filter(function(p) { return exactBy[p.player][i]; });
        if (right.length === 1) wolves[right[0].player] = wolves[right[0].player] || { pos: i + 1, driver: [rc.p1, rc.p2, rc.p3, rc.p4][i] };
      });
      Object.keys(wolves).forEach(function(n) {
        give(n, 'lone_wolf', rc.id);
        events.push({ type: 'lone_wolf', player: n, pos: wolves[n].pos, driver: wolves[n].driver });
      });
    }

    // King of the Weekend: คะแนนสูงสุดของสนาม (เฉพาะสนามหลัก)
    const best = Math.max.apply(null, [0].concat(rc.picks.map(function(p) { return Number(p.score) || 0; })));
    const kings = best > 0 ? rc.picks.filter(function(p) { return (Number(p.score) || 0) === best; }).map(function(p) { return p.player; }) : [];
    if (!sprint) kings.forEach(function(n) { give(n, 'king', rc.id); });

    // สตรีคน่าสนใจหลังสนามนี้
    names.forEach(function(n) { if (st[n].fire >= 3) events.push({ type: 'fire', player: n, n: st[n].fire }); });

    // ตารางคะแนนรวมหลังสนามนี้ (ทุกคน รวมคนที่ไม่ได้ส่ง/ไม่ได้คะแนน)
    const standings = names.map(function(n) {
      const pk = rc.picks.find(function(p) { return p.player === n; });
      return { player: n, score: scores[n], total: totals[n], rank: after[n], move: before[n] - after[n], drs: !!(pk && pk.drs) };
    }).sort(function(a, b) { return b.total - a.total || a.player.localeCompare(b.player); });

    summaries.push({
      race: rc, sprint: sprint, kings: kings, best: best, events: events, standings: standings,
      rows: rc.picks.map(function(p) {
        return { player: p.player, score: Number(p.score) || 0, total: totals[p.player], move: before[p.player] - after[p.player] };
      }).sort(function(a, b) { return b.score - a.score || b.total - a.total; })
    });
  });

  return { players: st, summaries: summaries };
}

function loadSeasonRecap(force) {
  if (rcState.promise && !force) return rcState.promise;
  rcState.promise = callGAS('getSeasonRecap', {}, { useCache: true, ttl: 300000 }).then(function(res) {
    if (!res || !Array.isArray(res.races)) throw new Error('no recap');
    rcState.data = res;
    rcState.stats = rcCompute(res);
    return rcState.stats;
  }).catch(function(e) { rcState.promise = null; throw e; });
  return rcState.promise;
}

// เรียกหลังโหลดข้อมูลแอปเสร็จ (renderUI): ใส่สตรีคในตาราง + เช็กเหรียญใหม่
function refreshSeasonRecap() {
  rcState.promise = null;
  loadSeasonRecap(true).then(function() {
    const lb = document.getElementById('lbListContainer'), pod = document.getElementById('podiumContainer');
    if (typeof renderLeagueStandings === 'function') renderLeagueStandings(lb, pod);
    rcCheckNewBadges();
    if (typeof loadCommunityPredictions === 'function') rcUpdateShareBtn();
  }).catch(function() {});
}

// ---------- ตารางคะแนน: 🔥สตรีค + เหรียญล่าสุดต่อท้ายชื่อ ----------
function recapNameExtras(name) {
  const s = rcState.stats && rcState.stats.players[name];
  if (!s) return '';
  let html = '';
  if (s.fire >= 3) html += '<span class="rc-fire">🔥' + s.fire + '</span>';
  const lastRace = rcState.stats.summaries.length ? rcState.stats.summaries[rcState.stats.summaries.length - 1].race.id : null;
  const recent = s.gains.filter(function(g) { return g.raceId === lastRace; }).pop();
  if (recent) html += '<span class="rc-mini" title="' + rcEsc(RC_BADGE_MAP[recent.key].name) + '">' + RC_BADGE_MAP[recent.key].icon + '</span>';
  return html;
}

// ---------- โปรไฟล์ผู้เล่น: สตรีค + เหรียญ (แท็บใต้กราฟใน PLAYER CAREER STATS) ----------
function rcPlayerOf(name) {
  return (rcState.stats && rcState.stats.players[name]) || { badges: {}, counts: { p1: 0, fl: 0 }, fire: 0, p1Streak: 0, p1Best: 0 };
}
function rcBadgeProgress(s, b) {
  const cur = b.key === 'sniper' ? s.counts.p1 : b.key === 'fastest' ? s.counts.fl : b.key === 'on_fire' ? s.fire : 0;
  return { cur: Math.min(cur, b.need), pct: Math.min(100, Math.round(cur / b.need * 100)) };
}
// เหรียญ 8 ใบแบบไอคอน: ที่ยังไม่ได้เป็นสีเทา + แถบความคืบหน้า แตะแล้วขึ้นคำอธิบาย
function rcBadgesHtml(name) {
  const s = rcPlayerOf(name);
  const cells = RC_BADGES.map(function(b) {
    const n = s.badges[b.key] || 0;
    const pg = rcBadgeProgress(s, b);
    return '<button type="button" class="rc-bd ps-bd' + (n ? '' : ' lk') + '" data-bd="' + b.key + '">' +
      '<span class="rc-m" style="--bc:' + b.color + '">' + b.icon + (n > 1 ? '<span class="rc-x">×' + n + '</span>' : '') + '</span>' +
      '<b>' + rcEsc(b.name) + '</b>' +
      (!n && pg.pct > 0 ? '<span class="rc-pg"><i style="width:' + pg.pct + '%"></i></span>' : '') + '</button>';
  }).join('');
  return '<div class="ps-badges">' + cells + '</div><div class="ps-bd-desc">แตะเหรียญเพื่อดูรายละเอียด</div>';
}
function rcBadgeDescHtml(name, key) {
  const b = RC_BADGE_MAP[key];
  if (!b) return '';
  const s = rcPlayerOf(name);
  const n = s.badges[key] || 0;
  let st;
  if (n) st = '<span class="ok">ได้แล้ว' + (n > 1 ? ' ' + n + ' ครั้ง' : '') + '</span>';
  else if (b.need > 1) st = '<span>ยังไม่ได้ · ' + rcBadgeProgress(s, b).cur + '/' + b.need + '</span>';
  else st = '<span>ยังไม่ได้</span>';
  return b.icon + ' <b>' + rcEsc(b.name) + '</b> · ' + rcEsc(b.desc) + ' · ' + st;
}
function rcStreakHtml(name) {
  const s = rcPlayerOf(name);
  const dots = '<div class="rc-dots">' + [0, 1, 2, 3, 4].map(function(i) { return '<i class="' + (i < Math.min(5, s.fire) ? '' : 'o') + '"></i>'; }).join('') + '</div>';
  return '<div class="rc-sk">' +
    '<div class="' + (s.fire >= 3 ? 'hot' : '') + '"><div class="e">🔥</div><b>' + s.fire + '</b><small>ได้คะแนนติดกัน</small>' + dots + '</div>' +
    '<div><div class="e">🎯</div><b>' + s.p1Streak + '</b><small>P1 ถูกติดกัน<br>(สถิติ ' + s.p1Best + ')</small></div>' +
  '</div>';
}
// เติมแท็บเหรียญ/สตรีค และป้าย 🔥/🏅 ในหัวโปรไฟล์ เมื่อโหลดสรุปฤดูกาลเสร็จ
function recapFillProfile(name, root) {
  if (!root) return;
  const bdPane = root.querySelector('[data-ps="badges"]');
  const skPane = root.querySelector('[data-ps="streak"]');
  loadSeasonRecap().then(function() {
    if (!root.isConnected) return;
    const s = rcPlayerOf(name);
    const got = RC_BADGES.filter(function(b) { return s.badges[b.key]; }).length;
    if (bdPane) bdPane.innerHTML = rcBadgesHtml(name);
    if (skPane) skPane.innerHTML = rcStreakHtml(name);
    const fire = root.querySelector('.ps-chip-fire b'), bdc = root.querySelector('.ps-chip-bd b');
    if (fire) fire.textContent = s.fire;
    if (bdc) bdc.textContent = got + '/' + RC_BADGES.length;
    if (bdPane) bdPane.addEventListener('click', function(e) {
      const btn = e.target.closest('.ps-bd');
      if (!btn) return;
      if (typeof triggerHaptic === 'function') triggerHaptic();
      bdPane.querySelectorAll('.ps-bd.is-sel').forEach(function(x) { x.classList.remove('is-sel'); });
      btn.classList.add('is-sel');
      const d = bdPane.querySelector('.ps-bd-desc');
      if (d) d.innerHTML = rcBadgeDescHtml(name, btn.getAttribute('data-bd'));
    });
  }).catch(function() {
    [bdPane, skPane].forEach(function(el) { if (el && el.isConnected) el.innerHTML = '<div class="ps-empty">โหลดข้อมูลไม่สำเร็จ</div>'; });
  });
}

// ---------- ป๊อปอัปเมื่อได้เหรียญใหม่ ----------
function rcCheckNewBadges() {
  const me = localStorage.getItem('f1_player_name');
  const s = me && rcState.stats && rcState.stats.players[me];
  if (!s) return;
  const key = 'f1_badges_seen_' + me;
  const seenRaw = localStorage.getItem(key);
  localStorage.setItem(key, JSON.stringify(s.badges));
  if (seenRaw === null) return; // ครั้งแรก: จำไว้เฉยๆ ไม่เด้งเหรียญเก่าทั้งหมด
  let seen = {};
  try { seen = JSON.parse(seenRaw) || {}; } catch (e) {}
  const fresh = RC_BADGES.filter(function(b) { return (s.badges[b.key] || 0) > (seen[b.key] || 0); });
  if (!fresh.length) return;
  const b = fresh[0];
  const gain = s.gains.filter(function(g) { return g.key === b.key; }).pop();
  rcShowUnlock(b, gain ? gain.raceId : null, fresh.length - 1);
}

function rcShowUnlock(b, raceId, more) {
  const sum = raceId && rcState.stats.summaries.find(function(x) { return x.race.id === raceId; });
  const holders = Object.keys(rcState.stats.players).filter(function(n) { return rcState.stats.players[n].badges[b.key]; }).length;
  const el = document.createElement('div');
  el.className = 'rc-ov';
  el.innerHTML = '<div class="rc-pop"><div class="rc-pop-k">BADGE UNLOCKED</div><div class="rc-pop-big" style="--bc:' + b.color + '">' + b.icon + '</div>' +
    '<div class="rc-pop-t">' + rcEsc(b.name.toUpperCase()) + '</div><div class="rc-pop-d">' + rcEsc(b.desc) + (sum ? ' · ' + rcEsc(rcRaceTitle(sum.race)) : '') + '</div>' +
    '<div class="rc-pop-s">' + (holders <= 1 ? 'มีแค่คุณคนเดียวในกลุ่มที่ได้เหรียญนี้' : 'มี ' + holders + ' คนในกลุ่มที่ได้เหรียญนี้') + (more > 0 ? ' · และอีก ' + more + ' เหรียญ' : '') + '</div>' +
    (sum ? '<button type="button" class="rc-btn rc-btn-y" data-act="share">เยี่ยม! แชร์ให้เพื่อนดู</button>' : '') +
    '<button type="button" class="rc-btn rc-btn-g" data-act="close">ปิด</button></div>';
  el.addEventListener('click', function(e) {
    const act = e.target.getAttribute && e.target.getAttribute('data-act');
    if (e.target === el || act === 'close') el.remove();
    if (act === 'share') { el.remove(); openRaceShare(raceId); }
  });
  document.body.appendChild(el);
}

// ---------- การ์ดสรุปสนาม ----------
function rcRaceTitle(race) {
  const n = String(race.name || race.id).replace(/\s*\(.*?\)\s*/g, '').trim();
  return /grand prix|gp$/i.test(n) ? n : n + ' GP';
}
function rcRoundOf(race) {
  const mainId = String(race.id).replace(/-SPRINT$/i, '-MAIN');
  const mains = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  const idx = mains.findIndex(function(r) { return r.id === mainId; });
  return idx >= 0 ? idx + 1 : (parseInt((mainId.match(/R(\d+)/i) || [])[1], 10) || '');
}
function rcNextRace() {
  const list = Array.isArray(globalRaces) ? globalRaces : [];
  return list.find(function(r) { return String(r.status).toUpperCase() === 'OPEN'; }) ||
    list.find(function(r) { return !/CALCULATED|CLOSED/i.test(String(r.status)); }) || null;
}
function rcThaiDeadline(race) {
  const d = race && race.deadline && typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : null;
  if (!d || isNaN(d.getTime())) return '';
  const days = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const mons = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return 'ปิดรับ ' + days[d.getDay()] + ' ' + d.getDate() + ' ' + mons[d.getMonth()] + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// ไฮไลต์สูงสุด 3 อย่าง
// ชื่อผู้เล่นบนการ์ด: ตัดอิโมจิ/สัญลักษณ์ที่ใส่ไว้ในชื่อออก (ถ้าตัดแล้วว่างใช้ชื่อเดิม)
function rcCleanName(n) {
  const t = String(n || '').replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3]/gu, '').replace(/\s+/g, ' ').trim();
  return t || String(n || '');
}

function rcHighlights(sum) {
  const out = [];
  const seen = {};
  const add = function(t, who) { if (out.length < 3 && !seen[who + t]) { seen[who + t] = 1; out.push(t); } };
  sum.events.filter(function(e) { return e.type === 'grand_slam' || e.type === 'sprint_master'; }).forEach(function(e) { add('🎯 ' + rcCleanName(e.player) + ' P1–P4 เป๊ะ', e.player); });
  sum.events.filter(function(e) { return e.type === 'lone_wolf'; }).forEach(function(e) { add('🐺 ' + rcCleanName(e.player) + ' คนเดียวทาย ' + rcCode(e.driver) + ' P' + e.pos, e.player); });
  sum.events.filter(function(e) { return e.type === 'comeback'; }).forEach(function(e) { add('🚀 ' + rcCleanName(e.player) + ' ขึ้น ' + e.up + ' อันดับ', e.player); });
  sum.events.filter(function(e) { return e.type === 'fire'; }).sort(function(a, b) { return b.n - a.n; }).slice(0, 1).forEach(function(e) { add('🔥 ' + rcCleanName(e.player) + ' ' + e.n + ' สนามติด', e.player); });
  return out;
}

function rcLoadImg(src) {
  return new Promise(function(res) {
    if (!src) return res(null);
    const im = new Image();
    im.onload = function() { res(im); };
    im.onerror = function() { res(null); };
    im.src = src;
  });
}
function rcRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function rcTeamOf(player) {
  const row = (Array.isArray(globalLeaderboard) ? globalLeaderboard : []).find(function(r) { return String(r[1]) === player; });
  return row ? (row[4] || '') : '';
}
function rcLoadCors(src) {
  return new Promise(function(res) {
    if (!src) return res(null);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function() { res(im); };
    im.onerror = function() { res(null); };
    im.src = src;
  });
}
function rcHexA(hex, a) {
  const h = String(hex || '#555555').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(function(c) { return c + c; }).join('') : h.slice(0, 6), 16) || 0x555555;
  return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
}
// สีการ์ดนักขับตามทีม: [ไล่สีบน, ไล่สีล่าง, ขอบเรือง, แถบชื่อ]
const RC_TEAM_CARD = {
  'McLaren': ['#ff8a00', '#e06a00', '#ffb03a', '#ff9a1a'],
  'Red Bull Racing': ['#5b2bd6', '#d0103a', '#7a5cff', '#2a2ea8'],
  'Ferrari': ['#e8102a', '#8a0010', '#ff5a5a', '#c8001e'],
  'Mercedes': ['#00a19b', '#0b3b3a', '#4ff0dc', '#00857f'],
  'Aston Martin': ['#0f7a5a', '#053d2d', '#3fd6a0', '#0b6b4e'],
  'Alpine': ['#b02a8a', '#e0408f', '#e78bd8', '#c9a6f2'],
  'Williams': ['#1a5cff', '#0a1f6b', '#64a0ff', '#1446c8'],
  'VCARB': ['#3b5bd6', '#1b2a6b', '#8aa6ff', '#2e45b0'],
  'Audi': ['#d4102e', '#3a0a10', '#ff5a70', '#a00a22'],
  'Sauber': ['#d4102e', '#3a0a10', '#ff5a70', '#a00a22'],
  'Haas': ['#9a9ea6', '#2a2d33', '#e0e3e8', '#6a6e76'],
  'Cadillac': ['#c9a227', '#3a2f0a', '#ffe17a', '#a8861a'],
  'Cadilac': ['#c9a227', '#3a2f0a', '#ffe17a', '#a8861a']
};
function rcCardStyle(team, fallback) {
  if (RC_TEAM_CARD[team]) return RC_TEAM_CARD[team];
  const c = fallback || (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[team]) || '#555555';
  return [c, rcHexA(c, 0.55), c, c];
}
// แถบแดงเฉียงหัว/ท้ายภาพ (dir > 0 = ปลายขวาตัดเฉียง)
function rcSlantBar(ctx, x1, x2, y, h, dir) {
  ctx.beginPath();
  if (dir > 0) { ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2 - h, y + h); ctx.lineTo(x1, y + h); }
  else { ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y + h); ctx.lineTo(x1 + h, y + h); }
  ctx.closePath(); ctx.fillStyle = '#e10600'; ctx.fill();
}
// ลูกศรบั้งคู่ ขึ้น (dir < 0) / ลง (dir > 0)
function rcChevrons(ctx, cx, cy, s, dir, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = s * 0.19; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  [0, 1].forEach(function(k) {
    const yy = cy + (k - 0.5) * s * 0.36;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.42, yy - dir * s * 0.17); ctx.lineTo(cx, yy + dir * s * 0.17); ctx.lineTo(cx + s * 0.42, yy - dir * s * 0.17);
    ctx.stroke();
  });
  ctx.restore();
}
// เส้นทางกรอบการ์ดตัดมุมซ้ายบน
function rcChamfer(ctx, x, y, w, h, k) {
  ctx.beginPath();
  ctx.moveTo(x + k, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + k);
  ctx.closePath();
}
// การ์ดนักขับ: พื้นไล่สีทีม + กรอบเรือง + เลขอันดับ + รูปนักขับล้นขอบบน + แถบชื่อ
function rcDriverCard(ctx, o) {
  const st = o.style;
  ctx.save();
  ctx.shadowColor = st[2]; ctx.shadowBlur = 22;
  rcChamfer(ctx, o.x, o.y, o.w, o.h, o.k); ctx.fillStyle = st[2]; ctx.fill();
  ctx.restore();
  const ix = o.x + 3, iy = o.y + 3, iw = o.w - 6, ih = o.h - 6, ik = o.k - 1;
  let g = ctx.createLinearGradient(0, iy, 0, iy + ih);
  g.addColorStop(0, st[0]); g.addColorStop(1, st[1]);
  rcChamfer(ctx, ix, iy, iw, ih, ik); ctx.fillStyle = g; ctx.fill();
  // เรืองด้านในขอบ + ขอบมืดลงเล็กน้อย
  ctx.save();
  rcChamfer(ctx, ix, iy, iw, ih, ik); ctx.clip();
  ctx.shadowColor = st[2]; ctx.shadowBlur = 26; ctx.lineWidth = 8; ctx.strokeStyle = rcHexA(st[2], 0.55);
  rcChamfer(ctx, ix - 4, iy - 4, iw + 8, ih + 8, ik + 2); ctx.stroke();
  ctx.restore();
  // เลขอันดับหลังรูปนักขับ
  ctx.font = '400 ' + o.numSize + 'px "Russo One", sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textBaseline = 'top'; ctx.fillText(o.num, o.x + o.numX, o.y + o.numY); ctx.textBaseline = 'alphabetic';
  // รูปนักขับ: ล้นขอบบนได้ ซ้าย/ขวา/ล่างตัดตามกรอบ
  if (o.img) {
    const w = o.w * o.imgScale, h = o.img.height / o.img.width * w;
    ctx.save();
    ctx.beginPath(); ctx.rect(o.x, o.y - 500, o.w, o.h + 500 - o.barH); ctx.clip();
    ctx.drawImage(o.img, o.x + o.w * o.imgCx - w / 2, o.y + o.h - o.imgBottom - h, w, h);
    ctx.restore();
  }
  // แถบชื่อ
  const by = o.y + o.h - o.barH;
  ctx.fillStyle = st[3]; ctx.fillRect(o.x, by, o.w, o.barH);
  ctx.save(); ctx.shadowColor = st[2]; ctx.shadowBlur = 10; ctx.lineWidth = 2; ctx.strokeStyle = st[2];
  ctx.strokeRect(o.x + 1, by + 1, o.w - 2, o.barH - 2); ctx.restore();
  return by;
}

// วาดการ์ดสรุปสนาม 1080×1920 (วางแบบในพิกัด 1125×2000 แล้วย่อ 0.96)
async function rcDrawCard(sum) {
  const S = 0.96, W = 1125, H = 2000;
  const cv = document.createElement('canvas');
  cv.width = 1080; cv.height = 1920;
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);
  try {
    await Promise.all([
      document.fonts.load('400 60px "Russo One"'), document.fonts.load('700 30px "Titillium Web"'), document.fonts.load('900 30px "Titillium Web"')
    ]);
  } catch (e) {}
  const race = sum.race;
  const meta = (Array.isArray(globalRaces) ? globalRaces : []).find(function(r) { return r.id === race.id; }) || race;
  const D = function(px) { return '400 ' + px + 'px "Russo One", "Titillium Web", sans-serif'; };
  const T = function(w, px) { return w + ' ' + px + 'px "Titillium Web", sans-serif'; };
  const GREEN = '#39e75f', RED = '#ef3b3b';
  const drvInfo = function(n) { return typeof DRIVER_INFO !== 'undefined' ? DRIVER_INFO[rcAppDriver(n)] || null : null; };
  const drvStyle = function(info) { return rcCardStyle(info ? (info.standingsTeam || info.team) : '', info ? info.color : ''); };
  const scoreTxt = function(v) { return v ? String(v) : '–'; };

  // พื้นหลังดำ + แสงแดงจางมุมขวาบน
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  let g = ctx.createRadialGradient(W, 160, 0, W, 160, 900);
  g.addColorStop(0, 'rgba(160,40,20,0.38)'); g.addColorStop(1, 'rgba(160,40,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(450, 1000, 0, 450, 1000, 560);
  g.addColorStop(0, 'rgba(90,30,10,0.22)'); g.addColorStop(1, 'rgba(90,30,10,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // หัว: ชื่อลีก / วันที่ / แถบแดง + โลโก้ F1
  ctx.font = T(700, 22); ctx.fillStyle = '#e10600'; ctx.fillText('F1', 46, 44);
  ctx.fillStyle = '#fff'; ctx.fillText('PREDICT LEAGUE', 46 + ctx.measureText('F1 ').width, 44);
  const rd = meta.deadline && typeof parseThaiDeadline === 'function' ? parseThaiDeadline(meta.deadline) : null;
  if (rd && !isNaN(rd.getTime())) {
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const sun = new Date(rd.getTime() + (rd.getDay() === 6 ? 1 : rd.getDay() === 5 ? 2 : 0) * 864e5);
    ctx.textAlign = 'right'; ctx.fillText(sun.getDate() + ' ' + m[sun.getMonth()] + ' ' + sun.getFullYear(), W - 44, 44); ctx.textAlign = 'left';
  }
  rcSlantBar(ctx, 0, 442, 62, 22, 1); rcSlantBar(ctx, 0, 420, 92, 22, 1);
  rcSlantBar(ctx, W - 440, W, 62, 22, -1); rcSlantBar(ctx, W - 418, W, 92, 22, -1);
  const logo = await rcLoadImg('assets/f1-logo.png');
  if (logo) {
    const lh = 54, lw = logo.width / logo.height * lh;
    const off = document.createElement('canvas'); off.width = Math.ceil(lw); off.height = lh;
    const oc = off.getContext('2d');
    oc.drawImage(logo, 0, 0, lw, lh); oc.globalCompositeOperation = 'source-in'; oc.fillStyle = '#fff'; oc.fillRect(0, 0, lw, lh);
    ctx.drawImage(off, W / 2 - lw / 2, 60);
  }

  // รอบ + ธง (+ ป้าย SPRINT) และชื่อสนาม จัดกึ่งกลางเป็นก้อนเดียว
  const title = rcRaceTitle(race).toUpperCase().replace(/ GP$/, ' GRAND PRIX');
  let fs = 60;
  ctx.font = D(fs);
  while (fs > 34 && ctx.measureText(title).width * 1.04 > W - 120) { fs -= 2; ctx.font = D(fs); }
  const tw = ctx.measureText(title).width * 1.04;
  const tx = Math.max(60, (W - tw) / 2);
  ctx.save(); ctx.translate(tx, 240); ctx.scale(1.04, 1); ctx.fillStyle = '#fff'; ctx.fillText(title, 0, 0); ctx.restore();
  ctx.font = D(28); ctx.fillStyle = '#fff';
  const roundTxt = 'ROUND ' + rcRoundOf(race);
  ctx.fillText(roundTxt, tx, 172);
  let rx = tx + ctx.measureText(roundTxt).width + 16;
  const flagCode = typeof getRaceFlagCode === 'function' ? getRaceFlagCode(meta) : '';
  const flag = flagCode ? await rcLoadCors('https://flagcdn.com/w160/' + flagCode + '.png') : null;
  if (flag) {
    ctx.save(); ctx.translate(rx, 146); ctx.transform(1, 0, -0.1, 1, 0, 0); ctx.drawImage(flag, 0, 0, 52, 34); ctx.restore();
    rx += 52 + 16;
  }
  if (sum.sprint) {
    ctx.font = D(20);
    const sw = ctx.measureText('SPRINT').width + 30;
    ctx.beginPath(); ctx.moveTo(rx + 6, 146); ctx.lineTo(rx + sw + 6, 146); ctx.lineTo(rx + sw, 178); ctx.lineTo(rx, 178); ctx.closePath();
    ctx.fillStyle = '#e10600'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('SPRINT', rx + 17, 170);
  }

  // โพเดียม: คะแนนรวมอันดับ 1–3 (รูปนักขับ P1–P3 ของสนามนี้)
  const rows = sum.standings || [];
  const podRace = [race.p1, race.p2, race.p3];
  const podInfo = podRace.map(drvInfo);
  const podImgs = await Promise.all(podInfo.map(function(i) { return rcLoadImg(i ? (i.pickImg || i.headshot) : ''); }));
  const podLay = [{ i: 1, x: 40, y: 365, w: 325 }, { i: 0, x: 390, y: 265, w: 345 }, { i: 2, x: 760, y: 390, w: 325 }];
  podLay.forEach(function(L) {
    const r = rows[L.i];
    if (!r) return;
    const p1 = L.i === 0;
    const by = rcDriverCard(ctx, {
      x: L.x, y: L.y, w: L.w, h: 915 - L.y, k: 44, style: drvStyle(podInfo[L.i]), num: String(r.rank || L.i + 1), numSize: 190, numX: 30, numY: 24,
      img: podImgs[L.i], imgScale: p1 ? 1.72 : 1.5, imgCx: p1 ? 0.55 : 0.58, imgBottom: p1 ? 14 : 30, barH: 64
    });
    // คะแนนรวม
    ctx.font = D(48); ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
    ctx.fillText(String(Math.round(r.total * 10) / 10), L.x + L.w - 16, by - 18);
    ctx.shadowBlur = 0;
    // แถบชื่อ: ขยับอันดับ / ชื่อ / คะแนนสนามนี้
    const cy = by + 32;
    if (r.move) {
      rcChevrons(ctx, L.x + 30, cy, 26, r.move > 0 ? -1 : 1, r.move > 0 ? GREEN : RED);
      if (r.move > 0) { ctx.font = D(22); ctx.fillStyle = GREEN; ctx.textAlign = 'left'; ctx.fillText(String(r.move), L.x + 46, cy + 9); }
    }
    ctx.font = D(46); ctx.fillStyle = r.score ? GREEN : '#fff'; ctx.textAlign = 'right';
    ctx.fillText(scoreTxt(r.score), L.x + L.w - 14, cy + 17);
    let nfs = 44;
    const nm = rcCleanName(r.player).toUpperCase();
    ctx.font = D(nfs);
    while (nfs > 22 && ctx.measureText(nm).width * 1.1 > L.w - 150) { nfs -= 2; ctx.font = D(nfs); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    const nw = ctx.measureText(nm).width * 1.1;
    ctx.save(); ctx.translate(L.x + L.w / 2 - nw / 2, cy + nfs * 0.36); ctx.scale(1.1, 1);
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 6; ctx.fillText(nm, 0, 0); ctx.restore();
    if (r.drs) rcDrsPill(ctx, L.x + 12, by - 34);
    ctx.textAlign = 'left';
  });

  // อันดับ 4 ลงไป: ย่อแถวให้พอดีพื้นที่
  const rest = rows.slice(3);
  const TOP = 938, AREA = 664; // จบที่ ~1602 เว้นระยะก่อนการ์ดผลจริง (บนสุด 1650)
  const pitch = rest.length ? Math.min(98, (AREA + 10) / rest.length) : 98;
  const RH = pitch - Math.max(4, Math.round(pitch * 0.1));
  const f = RH / 88;
  const teams = rest.map(function(r) { return rcTeamOf(r.player); });
  const cars = await Promise.all(teams.map(function(t) { return rcLoadImg(typeof TEAM_CARS !== 'undefined' ? TEAM_CARS[t] : ''); }));
  const logos = await Promise.all(teams.map(function(t) { return rcLoadImg(typeof TEAM_LOGOS !== 'undefined' ? TEAM_LOGOS[t] : ''); }));
  const RL = 38, RR = W - 44, BW = 700;
  rest.forEach(function(r, i) {
    const y = TOP + i * pitch, cy = y + RH / 2;
    const color = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teams[i]]) || '#555555';
    ctx.save();
    rcRound(ctx, RL, y, BW, RH, 14 * Math.min(1, f + 0.2)); ctx.clip();
    g = ctx.createLinearGradient(RL, 0, RL + BW, 0);
    g.addColorStop(0, color); g.addColorStop(0.22, rcHexA(color, 0.82)); g.addColorStop(0.6, rcHexA(color, 0.33)); g.addColorStop(1, rcHexA(color, 0));
    ctx.fillStyle = g; ctx.fillRect(RL, y, BW, RH);
    // ลายน้ำโลโก้ทีม
    if (logos[i]) {
      let lh = 64 * f, lw = logos[i].width / logos[i].height * lh;
      if (lw > 140 * f) { lw = 140 * f; lh = lw / logos[i].width * logos[i].height; }
      ctx.globalAlpha = 0.16; ctx.drawImage(logos[i], RL + BW - 70 - lw, cy - lh / 2, lw, lh); ctx.globalAlpha = 1;
    }
    if (cars[i]) {
      let ch = 92 * f, cw = cars[i].width / cars[i].height * ch;
      if (cw > 380 * f) { cw = 380 * f; ch = cw / cars[i].width * cars[i].height; }
      ctx.drawImage(cars[i], RL + 190 * Math.max(f, 0.8), cy - ch / 2, cw, ch);
    }
    ctx.restore();
    // ชื่อ (+ ป้าย DRS เล็ก)
    let nfs = Math.round(46 * Math.max(f, 0.6));
    const nm = rcCleanName(r.player).toUpperCase();
    ctx.font = D(nfs);
    while (nfs > 18 && ctx.measureText(nm).width > 330) { nfs -= 2; ctx.font = D(nfs); }
    // ทีมสีอ่อน (เช่น Haas): ใช้ชื่อสีเข้มให้อ่านออก
    const hx = parseInt(String(color).replace('#', '').slice(0, 6), 16) || 0;
    const light = 0.299 * (hx >> 16 & 255) + 0.587 * (hx >> 8 & 255) + 0.114 * (hx & 255) > 170;
    ctx.fillStyle = light ? '#111' : '#fff'; ctx.textAlign = 'left';
    ctx.shadowColor = light ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8;
    ctx.fillText(nm, RL + 26, cy + nfs * 0.36);
    ctx.shadowBlur = 0;
    if (r.drs) rcDrsPill(ctx, RL + 26 + ctx.measureText(nm).width + 10, cy - 10);
    // ขยับ / คะแนนสนามนี้ / คะแนนรวม
    const sz = Math.max(f, 0.6);
    if (r.move) {
      const up = r.move > 0;
      rcChevrons(ctx, up ? 728 : 740, cy, 26 * sz, up ? -1 : 1, up ? GREEN : RED);
      if (up) { ctx.font = D(24 * sz); ctx.fillStyle = GREEN; ctx.fillText(String(r.move), 746, cy + 9 * sz); }
    }
    ctx.textAlign = 'center';
    ctx.font = D(46 * sz); ctx.fillStyle = r.score ? GREEN : '#fff';
    ctx.fillText(scoreTxt(r.score), 835, cy + 16 * sz);
    rcRound(ctx, RR - 144, y, 144, RH, 14 * Math.min(1, f + 0.2)); ctx.fillStyle = '#0d0d0f'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(String(Math.round(r.total * 10) / 10), RR - 72, cy + 16 * sz);
    ctx.textAlign = 'left';
  });

  // ผลจริงด้านล่าง: P1–P4 (+ FL สนามหลัก)
  // ผลจริง เรียงแบบโพเดียม: 4 · 2 · 1 · 3 · FL (สนามหลัก) / 4 · 2 · 1 · 3 (Sprint)
  const slots = [['4', race.p4], ['2', race.p2], ['1', race.p1], ['3', race.p3]];
  if (!sum.sprint && race.fl) slots.push(['FL', race.fl]);
  const lay = slots.length === 5
    ? [[118, 1740, 146], [282, 1695, 168], [468, 1650, 188], [674, 1710, 168], [860, 1745, 146]]
    : [[160, 1740, 170], [350, 1695, 185], [555, 1650, 205], [780, 1710, 185]];
  const sInfo = slots.map(function(s) { return drvInfo(s[1]); });
  const sImgs = await Promise.all(sInfo.map(function(i) { return rcLoadImg(i ? (i.pickImg || i.headshot) : ''); }));
  slots.forEach(function(s, i) {
    const L = lay[i], p1 = s[0] === '1';
    const by = rcDriverCard(ctx, {
      x: L[0], y: L[1], w: L[2], h: 1950 - L[1], k: 24, style: drvStyle(sInfo[i]), num: s[0], numSize: 78, numX: 14, numY: 14,
      img: sImgs[i], imgScale: p1 ? 1.72 : 1.5, imgCx: p1 ? 0.56 : 0.6, imgBottom: p1 ? 0 : 10, barH: 36
    });
    if (s[0] === 'FL') rcFastestLapTag(ctx, L[0] + 8, by - 24, Math.round(L[2] * 0.58));
    if (s[1]) {
      ctx.font = D(24); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 4;
      ctx.fillText(rcCode(s[1]), L[0] + L[2] / 2, by + 27);
      ctx.shadowBlur = 0; ctx.textAlign = 'left';
    }
  });

  // ท้าย: แถบแดง + สนามถัดไป
  rcSlantBar(ctx, 0, 330, H - 12, 12, 1);
  rcSlantBar(ctx, W - 330, W, H - 12, 12, -1);
  const nx = rcNextRace();
  const nxt = nx ? rcRaceTitle(nx).toUpperCase().replace(/ GP$/, ' GRAND PRIX') : 'SEASON COMPLETE';
  ctx.font = D(19); ctx.textAlign = 'left';
  const pre = nx ? 'NEXT ' : '', arrow = nx ? '› ' : '';
  const total = ctx.measureText(pre + arrow + nxt).width;
  let fx = W / 2 - total / 2;
  ctx.fillStyle = '#fff'; ctx.fillText(pre, fx, H - 8); fx += ctx.measureText(pre).width;
  ctx.fillStyle = '#e10600'; ctx.fillText(arrow, fx, H - 8); fx += ctx.measureText(arrow).width;
  ctx.fillStyle = '#fff'; ctx.fillText(nxt, fx, H - 8);
  return cv;
}
// ป้าย FASTEST LAP เล็ก (ช่องม่วง + นาฬิกาจับเวลา | ช่องดำ + ตัวหนังสือม่วง, ขอบขาว)
function rcFastestLapTag(ctx, x, y, w) {
  const h = Math.round(w * 0.2), PURPLE = '#a63bd9';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8;
  rcRound(ctx, x - 2, y - 2, w + 4, h + 4, 5); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PURPLE; ctx.fillRect(x, y, h, h);
  // นาฬิกาจับเวลา
  const cx = x + h / 2, cy = y + h * 0.56, r = h * 0.27;
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = Math.max(1.4, h * 0.07); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillRect(cx - h * 0.07, cy - r - h * 0.17, h * 0.14, h * 0.08);
  ctx.beginPath(); ctx.moveTo(cx + r * 0.75, cy - r * 0.75); ctx.lineTo(cx + r * 1.0, cy - r * 1.0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.55, cy - r * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, h * 0.06, 0, Math.PI * 2); ctx.fill();
  // ตัวหนังสือ
  let fs = Math.round(h * 0.52);
  ctx.font = '400 ' + fs + 'px "Russo One", sans-serif';
  while (fs > 6 && ctx.measureText('FASTEST LAP').width > w - h - 10) { fs--; ctx.font = '400 ' + fs + 'px "Russo One", sans-serif'; }
  ctx.fillStyle = PURPLE; ctx.textAlign = 'center';
  ctx.fillText('FASTEST LAP', x + h + (w - h) / 2, y + h / 2 + fs * 0.36);
  ctx.restore();
}
// ป้าย DRS×2 ขนาดเล็ก
function rcDrsPill(ctx, x, y) {
  ctx.save();
  ctx.font = '900 14px "Titillium Web", sans-serif';
  const w = ctx.measureText('DRS×2').width + 14, h = 20;
  rcRound(ctx, x, y, w, h, 5); ctx.fillStyle = '#00e676'; ctx.fill();
  ctx.fillStyle = '#002a10'; ctx.textAlign = 'left'; ctx.fillText('DRS×2', x + 7, y + 15);
  ctx.restore();
}

function rcShareText(sum) {
  const lines = ['🏁 สรุปผล ' + rcRaceTitle(sum.race) + (sum.sprint ? ' (Sprint)' : '')];
  if (sum.kings.length) lines.push('👑 ' + sum.kings.join(', ') + ' +' + sum.best + ' PTS');
  lines.push('ผลจริง: ' + [sum.race.p1, sum.race.p2, sum.race.p3, sum.race.p4].map(rcCode).join(' · ') + (!sum.sprint && sum.race.fl ? ' · FL ' + rcCode(sum.race.fl) : ''));
  sum.rows.slice(0, 5).forEach(function(r, i) { lines.push((i + 1) + '. ' + r.player + ' +' + r.score + ' (รวม ' + r.total + ')'); });
  rcHighlights(sum).forEach(function(t) { lines.push(t); });
  const nx = rcNextRace();
  if (nx) lines.push('➡️ สนามหน้า ' + rcRaceTitle(nx) + ' ' + rcThaiDeadline(nx));
  return lines.join('\n');
}

let rcShareCtx = null;
async function openRaceShare(raceId) {
  if (typeof triggerHaptic === 'function') triggerHaptic();
  const el = document.createElement('div');
  el.className = 'rc-ov rc-ov-sheet';
  el.innerHTML = '<div class="rc-sheet"><div class="rc-grab"></div><button type="button" class="rc-sheet-x" data-act="close" aria-label="ปิด"><i class="fa-solid fa-xmark"></i></button><div class="rc-sheet-t">แชร์สรุปสนามลงกลุ่ม</div><div class="rc-sheet-s">สร้างเป็นรูปพร้อมส่ง (คะแนนรวมทุกคน)</div>' +
    '<div class="rc-prev"><div class="text-secondary small py-5 text-center">กำลังสร้างการ์ด...</div></div>' +
    '<div class="rc-acts">' +
    '<button type="button" class="rc-ac" data-act="save" disabled><b><i class="fa-solid fa-download"></i></b>Save</button>' +
    '<button type="button" class="rc-ac rc-ac-p" data-act="share" disabled><b><i class="fa-solid fa-share-nodes"></i></b>Share</button>' +
    '<button type="button" class="rc-ac" data-act="copy" disabled><b><i class="fa-regular fa-copy"></i></b>Copy</button>' +
    '</div></div>';
  document.body.appendChild(el);
  requestAnimationFrame(function() { el.classList.add('is-open'); });
  const close = function() { el.classList.remove('is-open'); setTimeout(function() { el.remove(); }, 250); };
  el.addEventListener('click', function(e) {
    if (e.target === el) return close();
    const act = e.target.closest && e.target.closest('[data-act]') && e.target.closest('[data-act]').getAttribute('data-act');
    if (act === 'close') return close();
    if (act) rcShareAction(act);
  });
  try {
    const stats = await loadSeasonRecap();
    const sum = stats.summaries.find(function(s) { return s.race.id === raceId; });
    if (!sum) throw new Error('no race');
    const cv = await rcDrawCard(sum);
    const blob = await new Promise(function(r) { cv.toBlob(r, 'image/png'); });
    rcShareCtx = { blob: blob, text: rcShareText(sum), file: 'f1-recap-' + raceId.toLowerCase() + '.png' };
    const prev = el.querySelector('.rc-prev');
    prev.innerHTML = '';
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    img.alt = 'การ์ดสรุปสนาม';
    prev.appendChild(img);
    el.querySelectorAll('[data-act]').forEach(function(b) { b.disabled = false; });
  } catch (e) {
    el.querySelector('.rc-prev').innerHTML = '<div class="text-danger small py-5 text-center">สร้างการ์ดไม่สำเร็จ ลองใหม่อีกครั้ง</div>';
  }
}

async function rcShareAction(act) {
  const c = rcShareCtx;
  if (!c) return;
  if (act === 'share') {
    const file = new File([c.blob], c.file, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: c.text }); } catch (e) {}
      return;
    }
    act = 'save';
    if (typeof showToast === 'function') showToast('เครื่องนี้แชร์รูปตรงไม่ได้ บันทึกรูปให้แทน', 'success');
  }
  if (act === 'save') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(c.blob); a.download = c.file;
    document.body.appendChild(a); a.click(); a.remove();
  }
  if (act === 'copy') {
    try { await navigator.clipboard.writeText(c.text); if (typeof showToast === 'function') showToast('คัดลอกข้อความแล้ว', 'success'); }
    catch (e) { if (typeof showToast === 'function') showToast('คัดลอกไม่ได้', 'error'); }
  }
}

// ปุ่มแชร์ในหน้า COMMUNITY: แสดงเฉพาะสนามที่ประกาศผลแล้ว
function rcUpdateShareBtn() {
  const btn = document.getElementById('cmShareBtn');
  const sel = document.getElementById('selCommRace');
  if (!btn || !sel) return;
  const race = typeof getRaceById === 'function' ? getRaceById(sel.value) : null;
  btn.style.display = race && String(race.status).toUpperCase() === 'CALCULATED' ? '' : 'none';
}
function openRaceShareFromCommunity() {
  const sel = document.getElementById('selCommRace');
  if (sel && sel.value) openRaceShare(sel.value);
}
