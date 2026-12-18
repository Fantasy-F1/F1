// หน้าทายผล: ช่องเลือกนักแข่ง (Sprint / Grand Prix), นับถอยหลัง, ส่งโพย, และสรุปผลเมื่อปิดรับแล้ว
// (ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

let pairedSprintRaceId = null; // รหัสสนาม Sprint ที่จับคู่กับสนาม Main ในสัปดาห์เดียวกัน
let pdActiveTab = 'main';      // แท็บที่เปิดอยู่: 'sprint' | 'main'
let pdSavedFound = false;      // ผู้เล่นเคยส่งโพยสนามนี้แล้วหรือยัง

const PD_SPRINT_SLOTS = ['spPos1', 'spPos2', 'spPos3', 'spPos4'];
const PD_MAIN_SLOTS = ['pos1', 'pos2', 'pos3', 'pos4'];
const PD_ALL_SLOTS = PD_SPRINT_SLOTS.concat(PD_MAIN_SLOTS, ['posFL']);

// ---------- ตัวช่วย ----------
function pdEl(id) { return document.getElementById(id); }
function pdVal(id) { const el = pdEl(id); return el ? el.value : ''; }

function pdShuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

// ทีมที่มีรูปรถมุมบน (ตัดชื่อซ้ำที่ชี้ไปรูปเดียวกัน เช่น Sauber/Audi)
function pdCarTeams() {
  if (typeof TOP_DOWN_CARS === 'undefined') return [];
  const seen = {};
  return Object.keys(TOP_DOWN_CARS).filter(function(t) {
    const src = TOP_DOWN_CARS[t];
    if (seen[src]) return false;
    seen[src] = true;
    return true;
  });
}

function pdTeamColor(team) {
  return (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[team]) ? TEAM_COLORS[team] : '#e10600';
}

function pdDriverParts(name) {
  const parts = String(name || '').trim().split(' ');
  const last = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
  return { first: parts.length > 1 ? parts[0] : '', last: last };
}

// ---------- สร้างช่องเลือกนักแข่ง ----------
function pdSlotHtml(id, label) {
  return '<div class="pd-slot" id="card-' + id + '" onclick="openDriverSelector(\'' + id + '\')">' +
      '<span class="pd-slot-lbl">' + label + '</span>' +
      '<div class="pd-frame">' +
        '<div class="pd-empty">' +
          '<img class="pd-car" id="car-' + id + '" src="" alt="">' +
          '<div class="pd-await">AWAITING INPUT<span class="blink-cursor">_</span></div>' +
        '</div>' +
        '<div class="pd-filled d-none">' +
          '<img class="pd-photo" id="img-' + id + '" src="" alt="">' +
          '<img class="pd-logo" id="watermark-' + id + '" src="" alt="">' +
          '<div class="pd-info"><div class="pd-first" id="first-' + id + '"></div><div class="pd-name" id="name-' + id + '"></div><div class="pd-team" id="team-' + id + '"></div></div>' +
        '</div>' +
      '</div>' +
    '</div>';
}

function ensurePredictSlots() {
  const gMain = pdEl('pdGridMain');
  if (!gMain || gMain.childElementCount) return;
  gMain.innerHTML = PD_MAIN_SLOTS.map(function(id, i) { return pdSlotHtml(id, 'P' + (i + 1)); }).join('');
  const gSp = pdEl('pdGridSprint');
  if (gSp) gSp.innerHTML = PD_SPRINT_SLOTS.map(function(id, i) { return pdSlotHtml(id, 'P' + (i + 1)); }).join('');

  const fl = pdEl('card-posFL');
  if (fl) {
    fl.innerHTML =
      '<div class="pd-fl-empty">' +
        '<div class="pd-fl-trail"></div>' +
        '<img class="pd-fl-car" id="car-posFL" src="" alt="">' +
        '<div class="pd-await">AWAITING INPUT<span class="blink-cursor">_</span></div>' +
      '</div>' +
      '<div class="pd-fl-filled d-none">' +
        '<div class="pd-info"><div class="pd-first" id="first-posFL"></div><div class="pd-name" id="name-posFL"></div><div class="pd-team" id="team-posFL"></div></div>' +
        '<img class="pd-logo" id="watermark-posFL" src="" alt="">' +
        '<img class="pd-photo" id="img-posFL" src="" alt="">' +
      '</div>';
  }
}

// สุ่มรถมุมบนให้ช่องที่ยังว่าง (ทุกช่องคนละทีม เปิดดูแต่ละครั้งได้ไม่เหมือนกัน)
function pdRandomizeEmptyCars() {
  ensurePredictSlots();
  const teams = pdShuffle(pdCarTeams());
  if (!teams.length) return;
  PD_ALL_SLOTS.forEach(function(id, i) {
    const team = teams[i % teams.length];
    const img = pdEl('car-' + id);
    if (img) { img.src = TOP_DOWN_CARS[team]; img.alt = team; }
    if (id === 'posFL') {
      const card = pdEl('card-posFL');
      if (card) card.style.setProperty('--trail-color', pdTeamColor(team));
    }
  });
}

function buildDriverGrid() {
  const container = document.getElementById('driverGridContainer');
  if (!container) return;

  // จัดกลุ่มตามทีม (ลำดับทีมตามรายชื่อใน DRIVER_INFO)
  const groups = [];
  const byTeam = {};
  DRIVERS.forEach(function(name) {
    const info = DRIVER_INFO[name] || { team: 'F1' };
    if (!byTeam[info.team]) { byTeam[info.team] = []; groups.push(info.team); }
    byTeam[info.team].push(name);
  });

  let html = '';

  groups.forEach(function(team) {
    const color = (DRIVER_INFO[byTeam[team][0]] || {}).color || '#888';
    html += '<div class="pd-team-hd" data-team="' + escapeHtml(team.toLowerCase()) + '" style="--team-color:' + color + '">' + escapeHtml(team) + '</div>';
    byTeam[team].forEach(function(name) {
      const info = DRIVER_INFO[name] || { team: "F1", color: "#888888", img: DEFAULT_DRIVER_IMG };
      const safeName = name.replace(/'/g, "\\'");
      const logoUrl = TEAM_LOGOS[info.team] ? getDriveDirectLink(TEAM_LOGOS[info.team]) : '';
      const logoHtml = logoUrl ? '<img src="' + logoUrl + '" class="driver-pick-team-logo" alt="">' : '';

      html += '<div class="driver-pick-btn" data-drivername="' + name.replace(/"/g, '&quot;') + '" data-team="' + escapeHtml(info.team.toLowerCase()) + '" style="--team-color: ' + info.color + '" onclick="previewDriverBeforeSelect(\'' + safeName + '\')">' +
                '<div class="driver-pick-badges"></div>' +
                '<div class="driver-pick-name">' + escapeHtml(name) + '</div>' +
                '<div class="driver-pick-team">' + escapeHtml(info.team) + logoHtml + '</div>' +
                '<img src="' + getDriveDirectLink(info.img) + '" class="driver-pick-img" alt="' + escapeHtml(name) + '">' +
              '</div>';
    });
  });
  container.innerHTML = html;
}

// ---------- แท็บ Sprint / Grand Prix ----------
function switchPredictTab(pane, silent) {
  if (!silent) triggerHaptic();
  pdActiveTab = pane === 'sprint' ? 'sprint' : 'main';
  document.querySelectorAll('#pdTabs .pd-tab').forEach(function(b) { b.classList.toggle('on', b.dataset.pane === pdActiveTab); });
  const sp = pdEl('pdPaneSprint');
  const mn = pdEl('pdPaneMain');
  if (sp) sp.style.display = pdActiveTab === 'sprint' ? '' : 'none';
  if (mn) mn.style.display = pdActiveTab === 'main' ? '' : 'none';
}

function pdUpdateCounts() {
  const flVisible = pdEl('flWrapper') && pdEl('flWrapper').style.display !== 'none';
  const spDone = PD_SPRINT_SLOTS.filter(function(id) { return !!pdVal(id); }).length;
  const mainIds = flVisible ? PD_MAIN_SLOTS.concat(['posFL']) : PD_MAIN_SLOTS;
  const mainDone = mainIds.filter(function(id) { return !!pdVal(id); }).length;
  const fmt = function(done, total) { return (done === total ? '✓ ' : '') + done + '/' + total; };
  const cs = pdEl('pdTabCountSprint');
  const cm = pdEl('pdTabCountMain');
  if (cs) { cs.textContent = fmt(spDone, 4); cs.classList.toggle('done', spDone === 4); }
  if (cm) { cm.textContent = fmt(mainDone, mainIds.length); cm.classList.toggle('done', mainDone === mainIds.length); }
}

function copySprintToMainPicks() {
  triggerHaptic();
  const pairs = [['spPos1', 'pos1'], ['spPos2', 'pos2'], ['spPos3', 'pos3'], ['spPos4', 'pos4']];
  let copied = 0;
  pairs.forEach(function(pair) {
    const val = pdVal(pair[0]);
    if (val) {
      const dst = pdEl(pair[1]);
      if (dst) dst.value = val;
      updateCardUI(pair[1], val);
      copied++;
    }
  });
  refreshDriverGridBadges();
  if (copied > 0) showToast('คัดลอก P1-P4 จาก Sprint ลง Grand Prix แล้ว! (อย่าลืมเลือก Fastest Lap)', 'success');
  else showToast('กรุณาเลือกนักแข่งฝั่ง Sprint ก่อนครับ', 'error');
}

function getActiveSlotSequence() {
  if (pairedSprintRaceId) return PD_ALL_SLOTS.slice();
  const flWrapper = pdEl('flWrapper');
  const isSprintOnly = flWrapper && flWrapper.style.display === 'none';
  return isSprintOnly ? PD_MAIN_SLOTS.slice() : PD_MAIN_SLOTS.concat(['posFL']);
}

function refreshDriverGridBadges() {
  document.querySelectorAll('.driver-pick-btn').forEach(function(btn) {
    btn.classList.remove('already-selected');
    const badgeContainer = btn.querySelector('.driver-pick-badges');
    if (badgeContainer) badgeContainer.innerHTML = '';
  });

  const isSelectingSprint = currentSelectingSlot && currentSelectingSlot.indexOf('spPos') === 0;
  const currentPicks = isSelectingSprint
    ? { p1: pdVal('spPos1'), p2: pdVal('spPos2'), p3: pdVal('spPos3'), p4: pdVal('spPos4') }
    : { p1: pdVal('pos1'), p2: pdVal('pos2'), p3: pdVal('pos3'), p4: pdVal('pos4'), pfl: pdVal('posFL') };
  const posLabels = isSelectingSprint
    ? { p1: 'SP1', p2: 'SP2', p3: 'SP3', p4: 'SP4' }
    : { p1: 'P1', p2: 'P2', p3: 'P3', p4: 'P4', pfl: 'FL' };

  Object.keys(currentPicks).forEach(function(pos) {
    const driverName = currentPicks[pos];
    if (!driverName) return;
    const btn = document.querySelector('.driver-pick-btn[data-drivername="' + driverName.replace(/"/g, '\\"') + '"]');
    if (!btn) return;
    btn.classList.add('already-selected');
    const badgeContainer = btn.querySelector('.driver-pick-badges');
    if (badgeContainer) badgeContainer.innerHTML += '<span class="pick-badge ' + pos + '">' + posLabels[pos] + '</span>';
  });
}

function updateSelectorHeaderTitle(slotId) {
  const titles = {
    'spPos1': 'SPRINT P1', 'spPos2': 'SPRINT P2', 'spPos3': 'SPRINT P3', 'spPos4': 'SPRINT P4',
    'pos1': (pairedSprintRaceId ? 'GRAND PRIX ' : '') + 'P1',
    'pos2': (pairedSprintRaceId ? 'GRAND PRIX ' : '') + 'P2',
    'pos3': (pairedSprintRaceId ? 'GRAND PRIX ' : '') + 'P3',
    'pos4': (pairedSprintRaceId ? 'GRAND PRIX ' : '') + 'P4',
    'posFL': 'FASTEST LAP'
  };
  const titleEl = pdEl('driverSelectorTitle');
  if (titleEl) {
    titleEl.innerHTML = '<i class="fa-solid fa-helmet-safety text-danger me-2"></i>เลือก ' + (titles[slotId] || '');
  }
}

function openDriverSelector(slotId) {
  triggerHaptic();
  currentSelectingSlot = slotId;

  const radioBtn = pdEl('btnTeamRadio');
  if (radioBtn) radioBtn.style.setProperty('display', 'none', 'important');

  updateSelectorHeaderTitle(slotId);
  refreshDriverGridBadges();

  const driverModalEl = pdEl('driverSelectorModal');
  if (driverSelectorModalInstance && driverModalEl && !driverModalEl.classList.contains('show')) {
    driverSelectorModalInstance.show();
  }
}

function confirmSelectDriver(driverName, skipAssignCurrent) {
  triggerHaptic();
  if (!currentSelectingSlot) return;

  if (!skipAssignCurrent) {
    const selectEl = pdEl(currentSelectingSlot);
    if (selectEl) selectEl.value = driverName;
    updateCardUI(currentSelectingSlot, driverName);
  }

  const slotSequence = getActiveSlotSequence();
  const currentIndex = slotSequence.indexOf(currentSelectingSlot);

  // วิ่งหาช่องถัดไปที่ยังว่างอยู่ (ถ้าบางช่องถูกเลือกไปแล้วจะข้ามให้อัตโนมัติ)
  let nextSlot = null;
  for (let i = currentIndex + 1; i < slotSequence.length; i++) {
    if (!pdVal(slotSequence[i])) { nextSlot = slotSequence[i]; break; }
  }
  if (!nextSlot) {
    for (let i = 0; i < currentIndex; i++) {
      if (!pdVal(slotSequence[i])) { nextSlot = slotSequence[i]; break; }
    }
  }

  refreshDriverGridBadges();

  if (nextSlot) {
    currentSelectingSlot = nextSlot;
    updateSelectorHeaderTitle(nextSlot);
    // ช่องถัดไปอยู่อีกแท็บ: สลับแท็บให้เห็นช่องที่กำลังเลือก
    if (pairedSprintRaceId) switchPredictTab(nextSlot.indexOf('spPos') === 0 ? 'sprint' : 'main', true);
    const heroModalEl = pdEl('driverHeroModal');
    const isHeroOpen = heroModalEl && heroModalEl.classList.contains('show');
    const driverModalEl = pdEl('driverSelectorModal');
    if (!isHeroOpen && driverSelectorModalInstance && driverModalEl && !driverModalEl.classList.contains('show')) {
      driverSelectorModalInstance.show();
    }
  } else {
    currentSelectingSlot = null;
    if (driverSelectorModalInstance) driverSelectorModalInstance.hide();
    setTimeout(updateRadioButtonVisibility, 250);
  }
  return nextSlot;
}

function updateCardUI(slotId, driverName) {
  ensurePredictSlots();
  const card = pdEl('card-' + slotId);
  if (!card) return;
  const isFL = slotId === 'posFL';
  const emptyState = card.querySelector(isFL ? '.pd-fl-empty' : '.pd-empty');
  const filledState = card.querySelector(isFL ? '.pd-fl-filled' : '.pd-filled');

  if (!driverName) {
    card.classList.remove('filled');
    if (emptyState) emptyState.classList.remove('d-none');
    if (filledState) filledState.classList.add('d-none');
    pdUpdateCounts();
    return;
  }

  const info = DRIVER_INFO[driverName] || { team: "F1", color: "#e10600", img: DEFAULT_DRIVER_IMG };
  const parts = pdDriverParts(driverName);
  card.classList.add('filled');
  card.style.setProperty('--team-color', info.color);

  pdEl('first-' + slotId).textContent = parts.first;
  pdEl('name-' + slotId).textContent = parts.last;
  pdEl('team-' + slotId).textContent = info.team;
  pdEl('img-' + slotId).src = getDriveDirectLink(info.heroImg || info.img);

  const watermarkEl = pdEl('watermark-' + slotId);
  if (watermarkEl) {
    const logo = TEAM_LOGOS[info.team] || '';
    watermarkEl.src = logo ? getDriveDirectLink(logo) : '';
    watermarkEl.style.display = logo ? '' : 'none';
  }

  if (emptyState) emptyState.classList.add('d-none');
  if (filledState) filledState.classList.remove('d-none');
  pdUpdateCounts();
}

// ---------- ป้ายสถานะ + ปุ่มส่ง ----------
function pdSetStatus(key) {
  const el = pdEl('pdStatus');
  if (!el) return;
  const map = {
    open: ['OPEN', 'is-open'],
    submitted: ['SUBMITTED', 'is-submitted'],
    closed: ['CLOSED', 'is-closed'],
    upcoming: ['UPCOMING', 'is-upcoming']
  };
  const m = map[key];
  el.className = 'pd-status' + (m ? ' ' + m[1] : '');
  el.innerHTML = m ? ((key === 'closed' ? '<i class="fa-solid fa-lock"></i> ' : (key === 'submitted' ? '<i class="fa-solid fa-check"></i> ' : '<i class="pd-dot"></i>')) + m[0]) : '';
}

function pdSubmitLabel() {
  const drs = typeof pdDrsIsOn === 'function' && pdDrsIsOn();
  if (drs) return '<i class="fa-solid fa-paper-plane me-2"></i>' + (pdSavedFound ? 'UPDATE' : 'SUBMIT') + ' · DRS ×2';
  return pdSavedFound
    ? '<i class="fa-solid fa-rotate me-2"></i>UPDATE PREDICTION'
    : '<i class="fa-solid fa-paper-plane me-2"></i>SUBMIT PREDICTION';
}

function pdSetSavedTime(text) {
  const el = pdEl('pdSavedTime');
  if (!el) return;
  el.textContent = text ? 'ส่งคำทายแล้ว · ' + text : '';
  el.style.display = text ? '' : 'none';
}

// ---------- ส่วนหัวสนาม ----------
function fillPredictHero(raceId) {
  const mainId = String(raceId || '').replace(/-SPRINT$/i, '-MAIN');
  const mainRaces = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  const idx = mainRaces.findIndex(function(r) { return r.id === mainId; });
  const roundNum = idx >= 0 ? String(idx + 1) : String(parseInt((mainId.match(/R(\d+)/i) || [])[1] || '', 10) || '');
  const race = mainRaces[idx] || getRaceById(raceId) || {};

  let ctx = (typeof scheduleCardContext !== 'undefined' && scheduleCardContext[mainId]) || null;
  if (!ctx) {
    const end = race.deadline ? parseThaiDeadline(race.deadline) : null;
    let start = null, sunday = null;
    if (end && !isNaN(end.getTime())) {
      const toSun = end.getDay() === 6 ? 1 : (end.getDay() === 5 ? 2 : 0);
      sunday = new Date(end.getFullYear(), end.getMonth(), end.getDate() + toSun);
      start = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() - 2);
    }
    ctx = { roundNum: roundNum, start: start, end: sunday };
  }

  const info = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[mainId]) || {};
  const page = pdEl('pdPage');
  if (page) page.style.setProperty('--pd-color', info.color || '#e10600');

  const name = String(race.name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  if (typeof fillCircuitHero === 'function') fillCircuitHero('pd', mainId, name, roundNum, ctx);
  pdRandomizeEmptyCars();
}

// ---------- เปลี่ยนสนาม (สนามที่เปิดรับ) ----------
function onRaceChange() {
  const rSel = pdEl('selRace');
  const opt = rSel.options[rSel.selectedIndex];
  if (!opt || !opt.value) return;

  ensurePredictSlots();

  const raceId = opt.value;
  pairedSprintRaceId = (opt.dataset.sprintId || '').trim() || null;

  const isSprintOnly = !pairedSprintRaceId && opt.dataset.type === 'Sprint';
  pdEl('flWrapper').style.display = isSprintOnly ? 'none' : 'block';
  pdEl('pdTabs').style.display = pairedSprintRaceId ? '' : 'none';
  pdEl('pdCopySprint').style.display = pairedSprintRaceId ? '' : 'none';
  // สุดสัปดาห์ Sprint เริ่มที่แท็บ Sprint (แข่งก่อน) / สนามปกติใช้ช่องเดียว
  switchPredictTab(pairedSprintRaceId ? 'sprint' : 'main', true);

  // สุดสัปดาห์ Sprint (ทั้งคู่ยังเปิด): ส่งโพยพร้อมกัน จึงนับถอยหลังถึงเวลาปิดของ Sprint ที่ปิดก่อน
  // พอ Sprint ปิด แอปจะแยก Main ออกมาทายต่อได้จนถึงเวลาปิดของ Main (pdOnSprintClosed_)
  const mainDl = parseThaiDeadline((opt.dataset.dl || "").trim());
  const spDl = pairedSprintRaceId ? parseThaiDeadline((opt.dataset.sprintDl || "").trim()) : null;
  currentDeadline = (spDl && !isNaN(spDl.getTime()) && (!mainDl || isNaN(mainDl.getTime()) || spDl < mainDl)) ? spDl : mainDl;

  pdSavedFound = false;
  pdSetSavedTime('');
  if (typeof pdDrsReset === 'function') pdDrsReset(raceId);
  const flPts = pdEl('pdFlPts');
  if (flPts) flPts.textContent = '+' + ((typeof GAP_SCORING !== 'undefined' && Number(APP_SEASON) >= GAP_SCORING.FROM_SEASON) ? GAP_SCORING.main.fl : (typeof SCORING_RULES !== 'undefined' ? SCORING_RULES.FASTEST_LAP : 1));
  PD_ALL_SLOTS.forEach(function(id) {
    const el = pdEl(id);
    if (el) el.value = '';
    updateCardUI(id, '');
  });
  pdRandomizeEmptyCars();
  pdSetStatus('open');
  startCountdown();

  const player = localStorage.getItem('f1_player_name');
  if (!player) return;

  // ส่ง PIN ไปด้วย: ระหว่างที่สนามยังเปิดรับ server จะคืนโพยให้เฉพาะเจ้าของเท่านั้น
  const playerPin = localStorage.getItem('f1_player_pin') || '';
  const reqs = [callGAS("getUserSavedPrediction", { raceId: raceId, playerName: player, pin: playerPin })];
  if (pairedSprintRaceId) {
    reqs.push(callGAS("getUserSavedPrediction", { raceId: pairedSprintRaceId, playerName: player, pin: playerPin }));
  }

  Promise.all(reqs).then(function(results) {
    if (rSel.value !== raceId) return; // ผู้ใช้เปลี่ยนสนามไปแล้ว
    const mainRes = results[0] || { found: false };
    const spRes = results[1] || { found: false };
    // PIN ไม่ผ่าน (เช่น เปลี่ยน PIN หรือยังไม่เคยตั้ง) -> แจ้งให้เข้าสู่ระบบใหม่
    if (mainRes.success === false && mainRes.msg) showToast(mainRes.msg, 'error');

    if (spRes.found) {
      [spRes.p1, spRes.p2, spRes.p3, spRes.p4].forEach(function(val, i) {
        const id = PD_SPRINT_SLOTS[i];
        pdEl(id).value = val || '';
        updateCardUI(id, val || '');
      });
    }
    if (mainRes.found) {
      [mainRes.p1, mainRes.p2, mainRes.p3, mainRes.p4, mainRes.fl].forEach(function(val, i) {
        const id = PD_MAIN_SLOTS.concat(['posFL'])[i];
        pdEl(id).value = val || '';
        updateCardUI(id, val || '');
      });
    }

    if (typeof pdDrsSetInfo === 'function') pdDrsSetInfo(raceId, mainRes.drs, mainRes.found);
    pdSavedFound = !!(mainRes.found || spRes.found);
    if (pdSavedFound) {
      pdSetSavedTime(mainRes.submittedAt || spRes.submittedAt || '');
      if (!isPredictDeadlinePassed()) pdSetStatus('submitted');
      const btn = pdEl('btnPred');
      if (btn && !btn.disabled) btn.innerHTML = pdSubmitLabel();
    }
  }).catch(function() {});
}

function isPredictDeadlinePassed() {
  return !!(currentDeadline && !isNaN(currentDeadline.getTime()) && currentDeadline.getTime() <= Date.now());
}

// ---------- นับถอยหลัง ----------
function startCountdown() {
  if (countdownInterval) clearInterval(countdownInterval);
  const box = pdEl('countdownBox');
  const submitBtn = pdEl('btnPred');
  if (!box) return;

  box.className = 'pd-countdown';
  box.style.display = '';

  if (!currentDeadline || isNaN(currentDeadline.getTime())) {
    box.innerHTML = '<div class="pd-cd-msg"><i class="fa-solid fa-clock me-1"></i>ยังไม่ได้กำหนดเวลาปิดรับ</div>';
    return;
  }

  box.innerHTML =
    '<div class="pd-cd">' +
      '<div><b id="t-day">00</b><span>DAY</span></div>' +
      '<div><b id="t-hr">00</b><span>HRS</span></div>' +
      '<div><b id="t-min">00</b><span>MIN</span></div>' +
      '<div><b id="t-sec">00</b><span>SEC</span></div>' +
    '</div>';

  const elDay = pdEl('t-day'), elHr = pdEl('t-hr'), elMin = pdEl('t-min'), elSec = pdEl('t-sec');
  const pad = function(n) { return String(n).padStart(2, '0'); };

  function updateTimer() {
    const diff = currentDeadline.getTime() - Date.now();

    if (diff <= 0 && pairedSprintRaceId && pdOnSprintClosed_()) {
      clearInterval(countdownInterval);
      return;
    }
    if (diff <= 0) {
      box.className = 'pd-countdown status-closed';
      box.innerHTML = '<div class="pd-cd-msg"><i class="fa-solid fa-lock me-1"></i>หมดเวลาทายผล (PARC FERMÉ)</div>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-lock me-2"></i>SESSION CLOSED';
      }
      pdSetStatus('closed');
      if (typeof pdDrsRender === 'function') pdDrsRender();
      clearInterval(countdownInterval);
      return;
    }

    box.className = 'pd-countdown' + (diff <= 900000 ? ' status-critical' : (diff <= 3600000 ? ' status-warning' : ''));

    if (submitBtn && submitBtn.disabled && !submitBtn.dataset.busy) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = pdSubmitLabel();
    }

    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff / 3600000) % 24);
    const m = Math.floor((diff / 60000) % 60);
    const s = Math.floor((diff / 1000) % 60);

    if (elDay && elDay.textContent !== pad(d)) elDay.textContent = pad(d);
    if (elHr && elHr.textContent !== pad(h)) elHr.textContent = pad(h);
    if (elMin && elMin.textContent !== pad(m)) elMin.textContent = pad(m);
    if (elSec) elSec.textContent = pad(s);
  }

  updateTimer();
  countdownInterval = setInterval(updateTimer, 1000);
}

// Sprint หมดเวลาแต่ Main ยังเปิด: สร้างตัวเลือกสนามใหม่ (เหลือ Main อย่างเดียว) แล้วเปิดฟอร์ม Main ต่อ
// เก็บโพย GP ที่เลือกค้างไว้ให้ ไม่ต้องเลือกใหม่ · คืน true ถ้าสลับไป Main ได้
function pdOnSprintClosed_() {
  const rSel = pdEl('selRace');
  const mainId = rSel ? rSel.value : '';
  if (typeof buildPredictRaceSelect !== 'function' || !mainId) return false;
  const keep = {};
  PD_MAIN_SLOTS.concat(['posFL']).forEach(function(id) { keep[id] = pdVal(id); });
  buildPredictRaceSelect();
  const opt = Array.from(rSel.options).find(function(o) { return o.value === mainId; });
  if (!opt) return false; // Main ก็ปิดแล้ว
  rSel.value = mainId;
  if (typeof updateRaceContextChips === 'function') updateRaceContextChips();
  if (typeof raceCtxApplied !== 'undefined') raceCtxApplied.pred = mainId;
  onRaceChange();
  Object.keys(keep).forEach(function(id) {
    if (keep[id] && !pdVal(id)) { pdEl(id).value = keep[id]; updateCardUI(id, keep[id]); }
  });
  if (typeof pdUpdateCounts === 'function') pdUpdateCounts();
  showToast('Sprint ปิดรับแล้ว · ยังทาย Grand Prix ต่อได้', 'success');
  return true;
}

// ---------- ส่งโพย ----------
async function handlePrediction(e) {
  e.preventDefault(); triggerHaptic();
  const player = localStorage.getItem('f1_player_name');
  if (!player) { loginGateModalInstance.show(); return; }

  const rSel = pdEl('selRace');
  if (!rSel.value) { showToast('กรุณาเลือกสนามแข่งขันก่อนครับ', 'error'); return; }

  const sp1 = pdVal('spPos1'), sp2 = pdVal('spPos2'), sp3 = pdVal('spPos3'), sp4 = pdVal('spPos4');
  if (pairedSprintRaceId && (!sp1 || !sp2 || !sp3 || !sp4)) {
    switchPredictTab('sprint', true);
    showToast('กรุณาเลือกนักแข่งฝั่ง SPRINT ให้ครบทั้ง P1 - P4 ด้วยครับ', 'error');
    return;
  }

  const p1 = pdVal('pos1'), p2 = pdVal('pos2'), p3 = pdVal('pos3'), p4 = pdVal('pos4'), fl = pdVal('posFL');
  if (!p1 || !p2 || !p3 || !p4) {
    switchPredictTab('main', true);
    showToast('กรุณาแตะเลือกนักแข่ง' + (pairedSprintRaceId ? 'ฝั่ง GRAND PRIX ' : '') + 'ให้ครบทั้ง P1 - P4 ครับ', 'error');
    return;
  }

  const btn = pdEl('btnPred');
  const playerPin = localStorage.getItem('f1_player_pin') || '';
  btn.disabled = true;
  btn.dataset.busy = '1';
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>TRANSMITTING...';

  try {
    // 1. สัปดาห์ Sprint: ส่งคำทาย Sprint ก่อน
    if (pairedSprintRaceId) {
      const spResult = await callGAS("submitPrediction", {
        pin: playerPin,
        data: { playerName: player, raceId: pairedSprintRaceId, type: 'Sprint', p1: sp1, p2: sp2, p3: sp3, p4: sp4, fl: '' }
      });
      if (!spResult || !spResult.success) {
        showToast((spResult && spResult.msg) || 'บันทึกฝั่ง Sprint ไม่สำเร็จ', 'error');
        return;
      }
    }

    // 2. ส่งคำทาย Grand Prix ต่อทันที
    const mainResult = await callGAS("submitPrediction", {
      pin: playerPin,
      data: { playerName: player, raceId: rSel.value, type: rSel.options[rSel.selectedIndex].dataset.type, p1: p1, p2: p2, p3: p3, p4: p4, fl: fl, drs: typeof pdDrsPayload === 'function' ? pdDrsPayload() : undefined }
    });

    if (mainResult && mainResult.success) {
      showToast(pairedSprintRaceId ? 'บันทึกโพยทั้ง Sprint และ Grand Prix เรียบร้อยแล้ว!' : mainResult.msg, 'success');
      pdSavedFound = true;
      pdSetSavedTime(mainResult.submittedAt || '');
      pdSetStatus('submitted');
      if (typeof pdDrsAfterSubmit === 'function') pdDrsAfterSubmit(rSel.value, mainResult.data && mainResult.data.drs);
      forceRefreshData();
    } else {
      showToast((mainResult && mainResult.msg) || 'บันทึก Grand Prix ไม่สำเร็จ', 'error');
    }
  } catch (err) {
    showToast('ส่งคำทายไม่สำเร็จ: ' + err.message, 'error');
  } finally {
    delete btn.dataset.busy;
    btn.disabled = isPredictDeadlinePassed();
    btn.innerHTML = btn.disabled ? '<i class="fa-solid fa-lock me-2"></i>SESSION CLOSED' : pdSubmitLabel();
  }
}
