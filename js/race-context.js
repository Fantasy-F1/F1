// Race Context: ตัวเลือกสนามเดียวที่ทุกแท็บใช้ร่วมกัน
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

// =========================================================
// 🏁 GLOBAL RACE CONTEXT (ตัวเลือกสนามเดียวที่ทุกแท็บใช้ร่วมกัน)
// - เก็บสนามที่เลือกไว้ใน currentRaceContextId (จำใน sessionStorage)
// - select เดิมทั้ง 6 ตัวถูกซ่อนไว้เป็นตัวเก็บค่า ฟังก์ชันเดิมจึงทำงานได้เหมือนเดิม
// - โหลดข้อมูลเฉพาะแท็บที่เปิดอยู่ (lazy) เพื่อไม่ยิง API เกินจำเป็น
// =========================================================
const RACE_CTX_KEY = 'f1_race_context_v1';
let currentRaceContextId = null;
let predLockedByContext = false;
// จำว่าแต่ละแท็บโหลดสนามไหนไปแล้ว เพื่อไม่โหลดซ้ำ (และไม่ล้างโพยที่กำลังเลือกอยู่)
const raceCtxApplied = { pred: null, center: null, comm: null, results: null };

function getRaceById(id) {
  if (!id) return null;
  return (Array.isArray(globalRaces) ? globalRaces : []).find(function(r) { return r.id === id; }) || null;
}

function getRaceStatus(r) {
  return String((r && r.status) || '').trim().toUpperCase();
}

function isSprintRace(r) {
  return !!r && (r.type === 'Sprint' || /-SPRINT$/i.test(r.id));
}

function cleanRaceLabel(name) {
  return String(name || '')
    .replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '')
    .replace(/\s*\(\s*sprint\s*\)/gi, '')
    .trim();
}

// สัปดาห์ Sprint: ใช้รหัส Main ของสนามเดียวกันเป็นตัวแทน (รูปภาพ/ข้อมูลสนามผูกกับ Main)
function preferWeekendMain(id) {
  if (!id || !/-SPRINT$/i.test(id)) return id;
  const mainId = id.replace(/-SPRINT$/i, '-MAIN');
  return getRaceById(mainId) ? mainId : id;
}

function getRaceFlagCode(r) {
  const n = String((r && r.name) || '').toLowerCase();
  let code = '';
  if (typeof COUNTRY_FLAGS !== 'undefined') {
    Object.keys(COUNTRY_FLAGS).forEach(function(k) { if (n.includes(k)) code = COUNTRY_FLAGS[k]; });
  }
  return code;
}

// สถานะของสนาม: open = เปิดรับทาย, locked = หมดเวลา/รอผล, upcoming = ยังไม่เปิด, done = ตัดคะแนนแล้ว
function getRaceStatusMeta(r) {
  const st = getRaceStatus(r);
  const dl = (r && r.deadline) ? parseThaiDeadline(r.deadline) : null;
  const passed = !!(dl && !isNaN(dl.getTime()) && dl.getTime() <= Date.now());
  if (st === 'CALCULATED') return { key: 'done', cls: 'is-done', label: 'สรุปผลแล้ว' };
  if (passed) return { key: 'locked', cls: 'is-locked', label: 'Parc Fermé' };
  if (st === 'OPEN') return { key: 'open', cls: 'is-open', label: 'เปิดรับทาย' };
  return { key: 'upcoming', cls: 'is-upcoming', label: 'ยังไม่เปิด' };
}

// ค่าเริ่มต้น: สนามที่เปิดรับและปิดเร็วที่สุด -> สนามอนาคตที่ใกล้ที่สุด -> สนามที่ตัดคะแนนล่าสุด
function getDefaultRaceContextId() {
  const races = Array.isArray(globalRaces) ? globalRaces : [];
  const now = Date.now();
  const future = races
    .map(function(r) { return { r: r, dt: r.deadline ? parseThaiDeadline(r.deadline) : null }; })
    .filter(function(x) { return x.dt && !isNaN(x.dt.getTime()) && x.dt.getTime() > now; })
    .sort(function(a, b) { return a.dt.getTime() - b.dt.getTime(); });

  const open = future.find(function(x) { return getRaceStatus(x.r) === 'OPEN'; });
  if (open) return preferWeekendMain(open.r.id);
  const upcoming = future.find(function(x) { return getRaceStatus(x.r) !== 'CALCULATED'; });
  if (upcoming) return preferWeekendMain(upcoming.r.id);
  const calc = races.filter(function(r) { return getRaceStatus(r) === 'CALCULATED'; });
  if (calc.length > 0) return calc[calc.length - 1].id;
  return races.length > 0 ? races[0].id : null;
}

function initRaceContext() {
  let id = getRaceById(currentRaceContextId) ? currentRaceContextId : null;
  if (!id) {
    let saved = null;
    try { saved = sessionStorage.getItem(RACE_CTX_KEY); } catch (e) {}
    if (saved && getRaceById(saved)) id = saved;
  }
  if (!id) id = getDefaultRaceContextId();
  if (id) setRaceContext(id, { silent: true });
  else updateRaceContextChips();
}

// จุดเดียวที่เปลี่ยนสนามของทั้งแอป
function setRaceContext(raceId, opts) {
  opts = opts || {};
  if (!getRaceById(raceId)) return;
  const changed = raceId !== currentRaceContextId;
  currentRaceContextId = raceId;
  try { sessionStorage.setItem(RACE_CTX_KEY, raceId); } catch (e) {}
  updateRaceContextChips();
  if (changed || opts.force) {
    syncRaceContextForTab(getActiveTabId(), !!opts.force);
  }
}

function getActiveTabId() {
  const panes = Array.from(document.querySelectorAll('.tab-pane-custom'));
  const active = panes.find(function(p) { return p.style.display !== 'none'; });
  return active ? active.id : 'tab-lb';
}

// โหลดสนามใน Race Context เข้าแท็บที่ระบุ (เฉพาะเมื่อยังไม่เคยโหลด หรือ force)
function syncRaceContextForTab(tabId, force) {
  updateRaceContextChips(); // อัปเดตจุดสีในเมนู (สนามอาจเพิ่งหมดเวลาทาย)
  if (!currentRaceContextId) return;
  if (tabId === 'tab-pred') applyRaceContextToPredict(force);
  else if (tabId === 'tab-center') applyRaceContextToCenter(force);
  else if (tabId === 'tab-community') applyRaceContextToCommunity(force);
  else if (tabId === 'tab-lb') applyRaceContextToStandings(force);
}

// ---------- PREDICT ----------
// หา option ใน selRace ที่ตรงกับสนาม (รวมกรณี Sprint ที่ถูกผูกไว้ใน Main ของสัปดาห์เดียวกัน)
function findPredictOptionValue(raceId) {
  const sel = document.getElementById('selRace');
  if (!sel || !raceId) return null;
  const opts = Array.from(sel.options).filter(function(o) { return !!o.value; });
  const direct = opts.find(function(o) { return o.value === raceId; });
  if (direct) return direct.value;
  const paired = opts.find(function(o) { return o.dataset.sprintId === raceId; });
  if (paired) return paired.value;
  const prefix = raceId.replace(/-(MAIN|SPRINT)$/i, '');
  const sameWeekend = opts.find(function(o) { return o.value.replace(/-(MAIN|SPRINT)$/i, '') === prefix; });
  return sameWeekend ? sameWeekend.value : null;
}

function applyRaceContextToPredict(force) {
  const sel = document.getElementById('selRace');
  if (!sel) return;
  // ส่วนหัวสนามแสดงทุกสถานะ (เปิดรับ / ปิดรับ / ยังไม่เปิด)
  if (typeof fillPredictHero === 'function') fillPredictHero(preferWeekendMain(currentRaceContextId));
  if (typeof ixUpdatePredictPill === 'function') ixUpdatePredictPill(currentRaceContextId); // ปุ่ม "ข้อมูลช่วยทาย"
  const optVal = findPredictOptionValue(currentRaceContextId);

  if (!optVal) {
    raceCtxApplied.pred = null;
    sel.value = '';
    lockPredictForm(true, currentRaceContextId);
    return;
  }

  lockPredictForm(false);
  if (!force && raceCtxApplied.pred === optVal && sel.value === optVal) return; // สนามเดิม: ไม่ล้างโพยที่เลือกค้างไว้
  sel.value = optVal;
  raceCtxApplied.pred = optVal;
  onRaceChange();
}

function buildPredNoticeHtml(raceId) {
  const r = getRaceById(raceId);
  if (!r) return '<div class="rcx-notice-msg">ยังไม่มีสนามในระบบ</div>';
  const meta = getRaceStatusMeta(r);
  const msg = meta.key === 'done' ? 'สนามนี้ตัดคะแนนแล้ว ดูคะแนนของคุณได้ที่แท็บ STANDINGS'
    : meta.key === 'locked' ? 'PARC FERMÉ · สนามนี้ปิดรับคำทายแล้ว'
    : 'สนามนี้ยังไม่เปิดรับคำทาย';

  const nextId = getDefaultRaceContextId();
  const nextRace = getRaceById(nextId);
  const jumpBtn = (nextRace && nextId !== raceId && getRaceStatusMeta(nextRace).key === 'open')
    ? '<button type="button" class="rcx-notice-btn" onclick="setRaceContext(\'' + nextId.replace(/'/g, "\\'") + '\')">ไปทาย ' + escapeHtml(cleanRaceLabel(nextRace.name)) + ' →</button>'
    : '';

  return '<div class="rcx-notice-title">' + escapeHtml(cleanRaceLabel(r.name)) + '</div>' +
         '<div class="rcx-notice-msg">' + msg + '</div>' + jumpBtn;
}

// สนามที่ไม่ได้เปิดรับ: ซ่อนฟอร์ม แล้วแสดงสรุปผล (ปิดรับแล้ว) หรือกล่องแจ้ง (ยังไม่เปิด)
function lockPredictForm(lock, raceId) {
  const form = document.getElementById('predForm');
  const notice = document.getElementById('predRaceNotice');
  const countdown = document.getElementById('countdownBox');
  const savedTime = document.getElementById('pdSavedTime');

  if (lock) {
    predLockedByContext = true;
    if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
    if (form) form.style.display = 'none';
    if (savedTime) savedTime.style.display = 'none';

    const mainId = preferWeekendMain(raceId);
    const r = getRaceById(mainId) || getRaceById(raceId);
    const key = r ? getRaceStatusMeta(r).key : 'none';
    if (key === 'done' || key === 'locked') {
      if (typeof pdSetStatus === 'function') pdSetStatus('closed');
      if (countdown) {
        countdown.className = 'pd-countdown status-closed';
        countdown.style.display = '';
        countdown.innerHTML = '<div class="pd-cd-msg"><i class="fa-solid fa-lock me-1"></i>' + (key === 'done' ? 'ปิดรับคำทายแล้ว · ประกาศผลแล้ว' : 'PARC FERMÉ · ปิดรับคำทายแล้ว') + '</div>';
      }
      if (notice) notice.style.display = 'none';
    } else {
      if (typeof pdSetStatus === 'function') pdSetStatus(r ? 'upcoming' : '');
      if (countdown) countdown.style.display = 'none';
      if (notice) {
        notice.innerHTML = buildPredNoticeHtml(raceId);
        notice.style.display = 'block';
      }
    }
  } else {
    predLockedByContext = false;
    if (form) form.style.display = '';
    if (notice) notice.style.display = 'none';
  }
}

// ---------- TRACK (RACE INTEL + RACE ARCHIVE) ----------
function applyRaceContextToCenter(force) {
  const id = preferWeekendMain(currentRaceContextId);
  if (!force && raceCtxApplied.center === id) return;
  ['selCenterRace', 'sel2025Race'].forEach(function(sid) {
    const el = document.getElementById(sid);
    if (el) el.value = id || '';
  });
  raceCtxApplied.center = id;
  onCenterRaceChange();
  on2025RaceChange();
}

// ---------- COMMUNITY ----------
function applyRaceContextToCommunity(force) {
  const id = currentRaceContextId;
  const el = document.getElementById('selCommRace');
  if (!el || !id) return;
  if (!force && raceCtxApplied.comm === id) return;
  el.value = id;
  raceCtxApplied.comm = id;
  loadCommunityPredictions();
}

// ---------- STANDINGS (ปุ่มตรวจคะแนน + Results รายเซสชัน) ----------
function applyRaceContextToStandings(force) {
  const id = currentRaceContextId;
  const race = getRaceById(id);
  const isCalc = getRaceStatus(race) === 'CALCULATED';

  const finSel = document.getElementById('selFinishedRace');
  if (finSel) finSel.value = isCalc ? id : '';


  const resView = document.getElementById('results-standings-view');
  if (resView && !resView.classList.contains('d-none')) {
    applyRaceContextToResults(force);
  }
}

// จับคู่สนามใน Google Sheets กับ meeting_key ของ OpenF1 ด้วยชื่อสนาม
function findMeetingKeyForRace(raceId) {
  const sel = document.getElementById('selResultsRace');
  const race = getRaceById(raceId);
  if (!sel || !race) return null;

  const meetings = Array.from(sel.options)
    .filter(function(o) { return !!o.value; })
    .map(function(o) { return { meeting_key: o.value, meeting_name: o.dataset.name || o.textContent }; });

  const mains = globalRaces.filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  const prefix = raceId.replace(/-(MAIN|SPRINT)$/i, '');
  const roundIdx = mains.findIndex(function(r) { return r.id.replace(/-(MAIN|SPRINT)$/i, '') === prefix; });

  const match = matchRaceByNameOrRound(cleanRaceLabel(race.name), String(roundIdx + 1), meetings, function(m) { return m.meeting_name; });
  return match ? match.meeting_key : null;
}

function applyRaceContextToResults(force) {
  const sel = document.getElementById('selResultsRace');
  if (!sel || sel.options.length <= 1) return; // รายชื่อ meeting ยังโหลดไม่เสร็จ (loadOpenF1Meetings จะเรียกซ้ำเอง)

  const key = findMeetingKeyForRace(currentRaceContextId);
  if (!key) {
    raceCtxApplied.results = currentRaceContextId;
    sel.value = '';
    const btnGroup = document.getElementById('resultsSessionBtnGroup');
    const list = document.getElementById('resultsSessionDataList');
    if (btnGroup) btnGroup.innerHTML = '';
    if (list) list.innerHTML = '<div class="text-center text-secondary py-4">สนามนี้ยังไม่เริ่มแข่งขัน<br><span class="small">แตะชื่อสนามด้านบนเพื่อเลือกสนามอื่น</span></div>';
    return;
  }

  if (!force && raceCtxApplied.results === currentRaceContextId && sel.value === key) return;
  sel.value = key;
  raceCtxApplied.results = currentRaceContextId;
  onResultsRaceChange();
}

// ---------- ปุ่มชื่อสนาม + เมนูเลือกสนามของเครื่อง (native select) ----------
// ชื่อสนามเต็มไม่มี (Main)/(Sprint) เช่น "Qatar Grand Prix"
function getRaceFullName(r) {
  const base = cleanRaceLabel(r && r.name);
  return isSprintRace(r) ? base.replace(/\s*Grand Prix\s*$/i, '') + ' Sprint' : base;
}

// ชื่อสั้นสำหรับปุ่ม เช่น "Qatar GP"
function getRaceShortName(r) {
  return cleanRaceLabel(r && r.name).replace(/\s*Grand Prix\s*$/i, ' GP').trim();
}

// รหัสประเทศ (qa) -> อีโมจิธง (🇶🇦)
function getRaceFlagEmoji(r) {
  let code = getRaceFlagCode(r);
  if (!code) {
    const n = String((r && r.name) || '').toLowerCase();
    if (n.includes('barcelona') || n.includes('madrid')) code = 'es';
  }
  if (!/^[a-z]{2}$/i.test(code)) return '🏁';
  return code.toUpperCase().replace(/./g, function(c) {
    return String.fromCodePoint(127397 + c.charCodeAt(0));
  });
}

// จุดสถานะหลังชื่อสนาม: 🟢 กำลังเปิดทาย / 🔴 ปิดทายแล้ว รอผล / ไม่มีจุด = ยังไม่ถึงรอบ หรือประกาศผลแล้ว
function getRaceStatusDot(r) {
  const key = getRaceStatusMeta(r).key;
  if (key === 'open') return ' 🟢';
  if (key === 'locked') return ' 🔴';
  if (key === 'upcoming' && getRaceStatus(r) === 'CLOSED') return ' 🔴'; // แอดมินปิดรับก่อนเวลา
  return '';
}

function buildRaceContextOptionsHtml() {
  const races = Array.isArray(globalRaces) ? globalRaces : [];
  if (races.length === 0) return '<option value="">ยังไม่มีสนามในระบบ</option>';
  return races.map(function(r) {
    const label = getRaceFlagEmoji(r) + ' ' + getRaceFullName(r) + getRaceStatusDot(r);
    return '<option value="' + escapeHtml(r.id) + '"' + (r.id === currentRaceContextId ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
  }).join('');
}

function buildFlagImgHtml(r, cls) {
  const flag = getRaceFlagCode(r);
  return flag ? '<img src="https://flagcdn.com/w80/' + flag + '.png" class="' + cls + '" alt="">' : '';
}

// ชื่อสนามแบบสั้นตาม CIRCUIT_INFO เช่น "Azerbaijan GP" (ใช้กับเมนูหน้า TELEMETRY ที่ไม่แยก Sprint)
function getRaceGpLabel(r) {
  const mainId = String((r && r.id) || '').replace(/-SPRINT$/i, '-MAIN');
  const info = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[mainId]) || null;
  return (info && info.gp) || getRaceShortName(r);
}

function buildWeekendOptionsHtml(selectedId) {
  const races = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  if (races.length === 0) return '<option value="">ยังไม่มีสนามในระบบ</option>';
  return races.map(function(r) {
    const label = getRaceFlagEmoji(r) + ' ' + getRaceGpLabel(r);
    return '<option value="' + escapeHtml(r.id) + '"' + (r.id === selectedId ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
  }).join('');
}

// ตัวเลือกสนามของหน้า PREDICT: เฉพาะสนามที่เปิดรับคำทาย (ตาม selRace ที่ buildPredictRaceSelect สร้าง)
function buildPredictOpenOptionsHtml() {
  const sel = document.getElementById('selRace');
  const values = sel ? Array.from(sel.options).map(function(o) { return o.value; }).filter(Boolean) : [];
  if (!values.length) return { values: [], html: '<option value="" disabled selected>ยังไม่มีสนามที่เปิดรับคำทาย</option>' };
  const html = values.map(function(v) {
    const r = getRaceById(v);
    const label = r ? (getRaceFlagEmoji(r) + ' ' + getRaceGpLabel(r)) : v;
    return '<option value="' + escapeHtml(v) + '">' + escapeHtml(label) + '</option>';
  }).join('');
  return { values: values, html: html };
}

function updateRaceContextChips() {
  const r = getRaceById(currentRaceContextId);
  const sprintTag = (r && isSprintRace(r)) ? '<span class="rcx-sprint">SPRINT</span>' : '';

  // ปุ่มข้อความ (PREDICT / TELEMETRY / COMMUNITY / STANDINGS)
  const linkHtml = r
    ? buildFlagImgHtml(r, 'rcx-link-flag') +
      '<span class="rcx-link-name">' + escapeHtml(getRaceShortName(r)) + '</span>' + sprintTag +
      '<i class="fa-solid fa-chevron-down rcx-caret"></i>'
    : '<span class="rcx-link-name">เลือกสนาม</span><i class="fa-solid fa-chevron-down rcx-caret"></i>';
  document.querySelectorAll('.rcx-link:not(.rcx-weekend) .rcx-link-face').forEach(function(el) { el.innerHTML = linkHtml; });

  // เมนูเลือกสนามของเครื่อง (select โปร่งใสที่ทับปุ่มอยู่)
  const optsHtml = buildRaceContextOptionsHtml();
  document.querySelectorAll('.rcx-link:not(.rcx-weekend) select.rcx-native').forEach(function(sel) {
    sel.innerHTML = optsHtml;
    if (currentRaceContextId) sel.value = currentRaceContextId;
  });

  // หน้า TELEMETRY: เลือกเป็นสุดสัปดาห์ (ชื่อแบบ "Azerbaijan GP") ไม่แยก Sprint
  const mainId = preferWeekendMain(currentRaceContextId);
  const mainRace = getRaceById(mainId) || r;
  const weekendFace = mainRace
    ? buildFlagImgHtml(mainRace, 'rcx-link-flag') +
      '<span class="rcx-link-name">' + escapeHtml(getRaceGpLabel(mainRace)) + '</span>' +
      '<i class="fa-solid fa-chevron-down rcx-caret"></i>'
    : linkHtml;
  const weekendOpts = buildWeekendOptionsHtml(mainId);
  const predOpen = buildPredictOpenOptionsHtml();
  document.querySelectorAll('.rcx-link.rcx-weekend').forEach(function(box) {
    const face = box.querySelector('.rcx-link-face');
    const sel = box.querySelector('select.rcx-native');
    if (face) face.innerHTML = weekendFace;
    if (!sel) return;
    if (box.classList.contains('rcx-pred-open')) {
      // หน้า PREDICT: เลือกได้เฉพาะสนามที่ยังเปิดรับคำทาย
      sel.innerHTML = predOpen.html;
      sel.value = predOpen.values.indexOf(findPredictOptionValue(currentRaceContextId)) >= 0 ? findPredictOptionValue(currentRaceContextId) : '';
    } else { sel.innerHTML = weekendOpts; if (mainId) sel.value = mainId; }
  });
}

function onRaceContextSelect(sel) {
  triggerHaptic();
  sel.blur();
  if (sel.value) setRaceContext(sel.value);
}
