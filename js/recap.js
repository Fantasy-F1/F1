// =========================================================
// 🏅 สรุปสนาม + Badge / Streak
// - ข้อมูล: getSeasonRecap (ผลจริง + โพยทุกคน + คะแนน ของทุกสนามที่ตัดคะแนนแล้ว)
// - เหรียญ/สตรีคคำนวณในเครื่องทั้งหมด ไม่ต้องเพิ่มชีต
// - การ์ดสรุปสนาม: วาดลง canvas 1080×1350 แล้วแชร์ผ่านเมนูแชร์ของมือถือ (LINE ฯลฯ)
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
function rcFit(ctx, text, maxW) {
  let t = String(text);
  while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
  return t === String(text) ? t : t.slice(0, -1) + '…';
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
// วาดลายแถบแดงเฉียง
function rcSlantBar(ctx, x1, x2, y, h, dir) {
  ctx.fillStyle = '#e10600';
  [0, 1].forEach(function(k) {
    const yy = y + k * (h + 6);
    ctx.beginPath();
    if (dir > 0) { ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.lineTo(x2 - h, yy + h); ctx.lineTo(x1, yy + h); }
    else { ctx.moveTo(x1 + h, yy); ctx.lineTo(x2, yy); ctx.lineTo(x2, yy + h); ctx.lineTo(x1, yy + h); }
    ctx.closePath(); ctx.fill();
  });
}

// วาดการ์ดกว้าง 1080 สูงตามจำนวนผู้เล่น (แสดงทุกคน เรียงตามคะแนนรวมหลังสนามนี้)
async function rcDrawCard(sum) {
  const W = 1080;
  const rows = sum.standings || [];
  const ROW_Y = 470, ROW_H = 84, ROW_GAP = 10;
  const highlights = rcHighlights(sum);
  const H = ROW_Y + 40 + rows.length * (ROW_H + ROW_GAP) + (highlights.length ? 70 : 10) + 110;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  try {
    await Promise.all([
      document.fonts.load('900 60px "Titillium Web"'), document.fonts.load('700 30px "Titillium Web"'), document.fonts.load('italic 700 30px "Titillium Web"'),
      document.fonts.load('600 30px Kanit'), document.fonts.load('400 30px Kanit'), document.fonts.load('300 30px Kanit')
    ]);
  } catch (e) {}
  const race = sum.race;
  const meta = (Array.isArray(globalRaces) ? globalRaces : []).find(function(r) { return r.id === race.id; }) || race;
  const T = function(w, px) { return w + ' ' + px + 'px "Titillium Web", Kanit, sans-serif'; };
  const K = function(w, px) { return w + ' ' + px + 'px Kanit, sans-serif'; };
  const L = 40, R = W - 40;

  // พื้นหลังดำสนิท + ไล่เฉดสีประจำสนามจางๆ ที่มุมบนขวา
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const mainId = String(race.id).replace(/-SPRINT$/i, '-MAIN');
  const trackColor = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[mainId] && CIRCUIT_INFO[mainId].color) || '#e10600';
  let g = ctx.createRadialGradient(W, 0, 0, W, 0, W * 0.95);
  g.addColorStop(0, rcHexA(trackColor, 0.32)); g.addColorStop(1, rcHexA(trackColor, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // หัว: ชื่อลีก + วันที่ + แถบแดง
  ctx.textBaseline = 'alphabetic';
  ctx.font = T(700, 22); ctx.fillStyle = '#e10600'; ctx.fillText('F1', L, 46);
  ctx.fillStyle = '#fff'; ctx.fillText('PREDICT LEAGUE', L + ctx.measureText('F1 ').width, 46);
  const rd = meta.deadline && typeof parseThaiDeadline === 'function' ? parseThaiDeadline(meta.deadline) : null;
  if (rd && !isNaN(rd.getTime())) {
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const sun = new Date(rd.getTime() + (rd.getDay() === 6 ? 1 : rd.getDay() === 5 ? 2 : 0) * 864e5);
    ctx.textAlign = 'right'; ctx.fillText(sun.getDate() + ' ' + m[sun.getMonth()] + ' ' + sun.getFullYear(), R, 46); ctx.textAlign = 'left';
  }
  rcSlantBar(ctx, L, 400, 66, 16, 1);
  rcSlantBar(ctx, 680, R, 66, 16, -1);
  ctx.font = 'italic ' + T(900, 64); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(sum.sprint ? 'SPRINT' : 'RESULTS', W / 2, 108); ctx.textAlign = 'left';

  // รอบ + ธง + ชื่อสนาม
  ctx.font = T(900, 30); ctx.fillStyle = '#fff';
  const roundTxt = 'ROUND ' + rcRoundOf(race);
  ctx.fillText(roundTxt, L, 166);
  const flagCode = typeof getRaceFlagCode === 'function' ? getRaceFlagCode(meta) : '';
  const flag = flagCode ? await rcLoadCors('https://flagcdn.com/w160/' + flagCode + '.png') : null;
  if (flag) ctx.drawImage(flag, L + ctx.measureText(roundTxt).width + 16, 140, 48, 32);
  let fs = 76;
  const title = rcRaceTitle(race).toUpperCase().replace(/ GP$/, ' GRAND PRIX');
  ctx.font = T(900, fs);
  while (fs > 40 && ctx.measureText(title).width > R - L) { fs -= 2; ctx.font = T(900, fs); }
  ctx.fillText(title, L, 166 + fs + 4);

  // ผู้ชนะสนาม
  let y = 268;
  g = ctx.createLinearGradient(L + 80, 0, R - 140, 0);
  g.addColorStop(0, 'rgba(255,204,0,0.16)'); g.addColorStop(1, 'rgba(255,204,0,0.02)');
  ctx.fillStyle = g; ctx.fillRect(L + 80, y, R - L - 200, 60);
  ctx.font = K(400, 40); ctx.fillText('👑', L + 96, y + 45);
  const loc = rcRaceTitle(race).replace(/\s*(grand prix|gp)$/i, '');
  ctx.font = K(300, 24); ctx.fillStyle = '#ffcc00';
  const kingLbl = sum.sprint ? 'Sprint Winner' : 'King of ' + loc;
  ctx.fillText(kingLbl, L + 152, y + 39);
  let kx = L + 152 + ctx.measureText(kingLbl).width + 22;
  sum.kings.forEach(function(n, i) {
    const icons = rcState.stats.players[n].gains.filter(function(x) { return x.raceId === race.id && x.key !== 'king'; }).map(function(x) { return RC_BADGE_MAP[x.key].icon; }).join('');
    const txt = (i ? ', ' : '') + rcCleanName(n).toUpperCase();
    ctx.font = T(900, 30); ctx.fillStyle = '#fff';
    if (kx + ctx.measureText(txt).width > R - 240) return;
    ctx.fillText(txt, kx, y + 41); kx += ctx.measureText(txt).width + 6;
    if (icons) { ctx.font = K(400, 26); ctx.fillText(icons, kx, y + 40); kx += ctx.measureText(icons).width + 4; }
  });
  if (!sum.kings.length) { ctx.font = T(900, 30); ctx.fillStyle = '#fff'; ctx.fillText('–', kx, y + 41); }
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffcc00';
  ctx.font = T(900, 20); const ptsW = ctx.measureText('PTS').width; ctx.fillText('PTS', R - 130, y + 42);
  ctx.font = T(900, 44); ctx.fillText('+' + sum.best, R - 136 - ptsW, y + 44); ctx.textAlign = 'left';

  // ผลจริง P1–P4 + FL: รูปบนพื้นสีทีม
  y = 340;
  const slots = [['P1', race.p1], ['P2', race.p2], ['P3', race.p3], ['P4', race.p4]];
  if (!sum.sprint && race.fl) slots.push(['FL', race.fl]);
  const cw = (R - L) / 5;
  const infos = slots.map(function(sl) { return typeof DRIVER_INFO !== 'undefined' ? DRIVER_INFO[rcAppDriver(sl[1])] : null; });
  const imgs = await Promise.all(infos.map(function(info) { return rcLoadImg(info ? (info.pickImg || info.headshot) : ''); }));
  slots.forEach(function(sl, i) {
    const x = L + i * cw;
    const color = infos[i] ? infos[i].color : '#555';
    const bx = x + 26, bw = cw - 26, by = y + 20, bh = 110;
    // พื้น: ดำด้านบน ค่อยๆ ไล่เป็นสีทีมเข้มด้านล่าง
    g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, rcHexA(color, 0)); g.addColorStop(0.45, rcHexA(color, 0.18)); g.addColorStop(1, rcHexA(color, 0.85));
    ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
    if (imgs[i]) {
      const ih = 124, iw = imgs[i].width / imgs[i].height * ih;
      ctx.drawImage(imgs[i], bx + bw / 2 - iw / 2, by + bh - ih, iw, ih);
    }
    // ทับส่วนล่างของรูปด้วยสีทีมให้กลืน แล้ววางชื่อย่อ 3 ตัว
    g = ctx.createLinearGradient(0, by + bh - 46, 0, by + bh);
    g.addColorStop(0, rcHexA(color, 0)); g.addColorStop(1, rcHexA(color, 0.95));
    ctx.fillStyle = g; ctx.fillRect(bx, by + bh - 46, bw, 46);
    if (sl[1]) {
      ctx.font = T(900, 20); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
      ctx.fillText(rcCode(sl[1]), bx + bw / 2, by + bh - 9);
      ctx.shadowBlur = 0; ctx.textAlign = 'left';
    }
    ctx.font = 'italic ' + T(700, 36); ctx.fillStyle = sl[0] === 'FL' ? '#c77dff' : 'rgba(255,255,255,0.75)';
    ctx.fillText(sl[0], x, y + 50);
  });

  // ตำแหน่งคอลัมน์: ขยับ / คะแนนสนามนี้ / คะแนนรวม (ไม่มีหัวคอลัมน์)
  const MX = 778, SX = 880, TX = 990;

  // แถวผู้เล่นทุกคน: รถทีม + พื้นสีทีม + ชื่อ / ขยับ / คะแนนสนามนี้ / คะแนนรวม
  const teams = rows.map(function(r) { return rcTeamOf(r.player); });
  const cars = await Promise.all(teams.map(function(t) { return rcLoadImg(typeof TEAM_CARS !== 'undefined' ? TEAM_CARS[t] : ''); }));
  const logos = await Promise.all(teams.map(function(t) { return rcLoadImg(typeof TEAM_LOGOS !== 'undefined' ? TEAM_LOGOS[t] : ''); }));
  rows.forEach(function(r, i) {
    const ry = ROW_Y + 34 + i * (ROW_H + ROW_GAP);
    const color = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teams[i]]) || '#555555';
    const rx = L, rw = 690;
    // พื้น: สีทีมเข้มด้านซ้าย ค่อยๆ จางเป็นสีดำทางขวา
    rcRound(ctx, rx, ry, rw, ROW_H, 16);
    ctx.fillStyle = '#0a0a0d'; ctx.fill();
    g = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    g.addColorStop(0, rcHexA(color, 0.95)); g.addColorStop(0.3, rcHexA(color, 0.6)); g.addColorStop(0.75, rcHexA(color, 0.12)); g.addColorStop(1, rcHexA(color, 0));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); rcRound(ctx, rx, ry, rw, ROW_H, 16); ctx.clip();
    // ลายน้ำโลโก้ทีม (ขวาสุด จางๆ)
    if (logos[i]) {
      // ย่อให้อยู่ในแถวทั้งหมด ไม่ล้นขอบ
      let lh = ROW_H - 20, lw = logos[i].width / logos[i].height * lh;
      if (lw > 150) { lw = 150; lh = lw / logos[i].width * logos[i].height; }
      ctx.globalAlpha = 0.16;
      ctx.drawImage(logos[i], rx + rw - lw - 16, ry + ROW_H / 2 - lh / 2, lw, lh);
      ctx.globalAlpha = 1;
    }
    // รถทีม ต่อจากชื่อ
    if (cars[i]) {
      const maxW = 380, ch0 = ROW_H - 10;
      let cw2 = cars[i].width / cars[i].height * ch0, ch2 = ch0;
      if (cw2 > maxW) { cw2 = maxW; ch2 = cw2 / cars[i].width * cars[i].height; }
      ctx.drawImage(cars[i], rx + 255, ry + ROW_H / 2 - ch2 / 2, cw2, ch2);
    }
    ctx.restore();
    // ชื่อผู้เล่นชิดซ้าย
    let nfs = 48;
    const nm = rcCleanName(r.player).toUpperCase();
    ctx.font = T(900, nfs);
    while (nfs > 24 && ctx.measureText(nm).width > 270) { nfs -= 2; ctx.font = T(900, nfs); }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
    ctx.fillText(nm, rx + 24, ry + ROW_H / 2 + nfs * 0.36);
    ctx.shadowBlur = 0;
    // ใช้การ์ด DRS BOOST สนามนี้: ป้ายเขียวต่อท้ายชื่อ
    if (r.drs) {
      const px = rx + 24 + ctx.measureText(nm).width + 12, pw = 66, ph = 30, py = ry + ROW_H / 2 - ph / 2;
      rcRound(ctx, px, py, pw, ph, 7); ctx.fillStyle = '#00e676'; ctx.fill();
      ctx.font = T(900, 20); ctx.fillStyle = '#002a10'; ctx.textAlign = 'center';
      ctx.fillText('DRS×2', px + pw / 2, py + ph / 2 + 7);
      ctx.textAlign = 'left';
    }
    ctx.textAlign = 'center';
    if (r.move) {
      ctx.font = T(900, 34); ctx.fillStyle = r.move > 0 ? '#22c55e' : '#ef4444';
      ctx.fillText((r.move > 0 ? '▲' : '▼') + Math.abs(r.move), MX, ry + ROW_H / 2 + 12);
    }
    ctx.font = T(900, 50);
    if (r.score) { ctx.fillStyle = '#39e75f'; ctx.fillText(String(r.score), SX, ry + ROW_H / 2 + 18); }
    else { ctx.fillStyle = '#fff'; ctx.fillText('–', SX, ry + ROW_H / 2 + 18); }
    rcRound(ctx, TX - 72, ry, 144, ROW_H, 16); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(String(Math.round(r.total * 10) / 10), TX, ry + ROW_H / 2 + 18);
    ctx.textAlign = 'left';
  });

  // ไฮไลต์
  y = ROW_Y + 34 + rows.length * (ROW_H + ROW_GAP) + 10;
  if (highlights.length) {
    let hx = L;
    ctx.font = K(400, 24);
    highlights.forEach(function(t) {
      const w = Math.min(R - hx, ctx.measureText(t).width + 40);
      if (w < 80) return;
      rcRound(ctx, hx, y, w, 46, 23); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(rcFit(ctx, t, w - 40), hx + 20, y + 32);
      hx += w + 10;
    });
    y += 70;
  }

  // ท้าย: สนามหน้า + แถบแดง
  const nx = rcNextRace();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = K(600, 28);
  ctx.fillText(nx ? 'สนามหน้า  ' + rcRaceTitle(nx) : 'จบฤดูกาลแล้ว · ขอบคุณที่ร่วมทายผล', W / 2, y + 30);
  if (nx) { ctx.font = K(300, 20); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(rcThaiDeadline(nx), W / 2, y + 60); }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e10600';
  rcRound(ctx, L, y + 20, 200, 8, 4); ctx.fill();
  rcRound(ctx, R - 200, y + 20, 200, 8, 4); ctx.fill();
  return cv;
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
  el.innerHTML = '<div class="rc-sheet"><div class="rc-grab"></div><div class="rc-sheet-t">แชร์สรุปสนามลงกลุ่ม</div><div class="rc-sheet-s">สร้างเป็นรูปพร้อมส่ง (คะแนนรวมทุกคน)</div>' +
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
