// หน้า Community: ส่วนหัวสนาม + THE PADDOCK PICKS (ตัวเต็งของกลุ่มแต่ละตำแหน่ง) + โพยของผู้เล่น + ข่าว
// (ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

const CM_POSITIONS = ['p1', 'p2', 'p3', 'p4'];
let cmLoadToken = 0;          // กันผลของสนามเก่าเขียนทับสนามใหม่
let cmCountdownTimer = null;
let cmActiveTab = 'paddock';

function cmEl(id) { return document.getElementById(id); }

function getShortDriverName(fullName) {
  if (!fullName || fullName === '-') return '-';
  const parts = fullName.trim().split(' ');
  return parts.length > 1 ? parts[parts.length - 1] : fullName;
}

function cmDriverColor(name) {
  return (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[name]) ? DRIVER_INFO[name].color : '#64748b';
}

// ---------- แท็บ PADDOCK / NEWS ----------
function switchCommTab(pane) {
  triggerHaptic();
  cmActiveTab = pane === 'news' ? 'news' : 'paddock';
  document.querySelectorAll('#cmTabs .pd-tab').forEach(function(b) { b.classList.toggle('on', b.dataset.pane === cmActiveTab); });
  const pd = cmEl('cmPanePaddock');
  const nw = cmEl('cmPaneNews');
  if (pd) pd.style.display = cmActiveTab === 'paddock' ? '' : 'none';
  if (nw) nw.style.display = cmActiveTab === 'news' ? '' : 'none';
  if (cmActiveTab === 'news' && typeof loadLatestNews === 'function') loadLatestNews();
}

// ---------- ส่วนหัวสนาม (เหมือนหน้า PREDICTION FORM) ----------
function fillCommunityHero(raceId) {
  const mainId = String(raceId || '').replace(/-SPRINT$/i, '-MAIN');
  const mains = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  const idx = mains.findIndex(function(r) { return r.id === mainId; });
  const roundNum = idx >= 0 ? String(idx + 1) : String(parseInt((mainId.match(/R(\d+)/i) || [])[1] || '', 10) || '');
  const race = mains[idx] || getRaceById(raceId) || {};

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
  const page = cmEl('cmPage');
  if (page) page.style.setProperty('--pd-color', info.color || '#e10600');

  const name = String(race.name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  if (typeof fillCircuitHero === 'function') fillCircuitHero('cm', mainId, name, roundNum, ctx);

  // สนาม Sprint: บอกในชื่อสนามว่ากำลังดูโพยของ Sprint
  const gpEl = cmEl('cmGpName');
  if (gpEl && /-SPRINT$/i.test(raceId)) gpEl.textContent = gpEl.textContent + ' · Sprint';
}

function cmSetStatus(key) {
  const el = cmEl('cmStatus');
  if (!el) return;
  const map = {
    open: ['is-open', 'OPEN'],
    locked: ['is-closed', 'LOCKED'],
    results: ['is-results', 'RESULTS'],
    upcoming: ['is-upcoming', 'UPCOMING']
  };
  const m = map[key];
  el.className = 'pd-status' + (m ? ' ' + m[0] : '');
  el.innerHTML = m ? '<span class="pd-dot"></span>' + m[1] : '';
}

function cmSetPassCount(n) {
  const el = cmEl('cmPassCount');
  if (el) el.textContent = (n == null || isNaN(n)) ? '--' : String(n).padStart(2, '0');
}

// นับถอยหลังถึงเวลาเปิดโพย (= เวลาปิดรับคำทาย)
function cmStartCountdown(deadline) {
  if (cmCountdownTimer) { clearInterval(cmCountdownTimer); cmCountdownTimer = null; }
  const box = cmEl('cmCountdown');
  if (!box) return;
  if (!deadline || isNaN(deadline.getTime())) { box.style.display = 'none'; box.innerHTML = ''; return; }
  box.style.display = '';
  const pad = function(n) { return String(n).padStart(2, '0'); };
  const tick = function() {
    const diff = deadline.getTime() - Date.now();
    if (diff <= 0) {
      clearInterval(cmCountdownTimer); cmCountdownTimer = null;
      box.innerHTML = '<div class="pd-cd-msg"><i class="fa-solid fa-lock-open me-1"></i>หมดเวลาทายผลแล้ว · กำลังเปิดโพย</div>';
      if (cmEl('tab-community') && cmEl('tab-community').style.display !== 'none') setTimeout(loadCommunityPredictions, 1500);
      return;
    }
    const d = Math.floor(diff / 86400000), h = Math.floor(diff / 3600000) % 24, m = Math.floor(diff / 60000) % 60, s = Math.floor(diff / 1000) % 60;
    box.innerHTML = '<div class="pd-cd">' +
      '<div><b>' + pad(d) + '</b><span>DAY</span></div><div><b>' + pad(h) + '</b><span>HRS</span></div>' +
      '<div><b>' + pad(m) + '</b><span>MIN</span></div><div><b>' + pad(s) + '</b><span>SEC</span></div></div>' +
      '<div class="cm-cd-note">เปิดโพยทั้งหมดเมื่อหมดเวลาทายผล</div>';
  };
  tick();
  cmCountdownTimer = setInterval(tick, 1000);
}

// ---------- THE PADDOCK PICKS ----------
// นับโหวตแต่ละตำแหน่ง: [{ name, count, pct }] เรียงจากมากไปน้อย
function cmVoteStats(predictions, key) {
  const counts = {};
  let total = 0;
  predictions.forEach(function(p) {
    const v = String(p[key] || p['pos' + key.slice(1).toUpperCase()] || '').trim();
    if (!v || v === '-') return;
    counts[v] = (counts[v] || 0) + 1;
    total++;
  });
  return Object.keys(counts).map(function(n) {
    return { name: n, count: counts[n], pct: Math.round(counts[n] * 100 / total) };
  }).sort(function(a, b) { return b.count - a.count; });
}

function cmBarHtml(stats) {
  return '<div class="cm-bar">' + stats.map(function(s) {
    return '<i style="flex:' + s.count + ';background:' + cmDriverColor(s.name) + '" title="' + escapeHtml(s.name) + ' ' + s.pct + '%"></i>';
  }).join('') + '</div>';
}

function cmActualHtml(pick, actual) {
  if (!actual) return '';
  const ok = pick === actual;
  return '<div class="cm-act ' + (ok ? 'ok' : 'no') + '">ผลจริง: ' + escapeHtml(getShortDriverName(actual).toUpperCase()) + ' ' + (ok ? '✓' : '✗') + '</div>';
}

function cmPickSlotHtml(label, stats, actual) {
  const top = stats[0];
  if (!top) {
    return '<div class="pd-slot cm-slot"><div class="pd-slot-lbl">' + label + '</div>' +
      '<div class="pd-frame"><div class="pd-empty"><div class="pd-await cm-await-mid">NO PICKS</div></div></div></div>';
  }
  const info = DRIVER_INFO[top.name] || { team: '', color: '#888', img: DEFAULT_DRIVER_IMG };
  const parts = pdDriverParts(top.name);
  const logo = TEAM_LOGOS[info.team] ? getDriveDirectLink(TEAM_LOGOS[info.team]) : '';
  return '<div class="pd-slot cm-slot filled" style="--team-color:' + info.color + '" onclick="previewCommunityDriver(\'' + top.name.replace(/'/g, "\\'") + '\')">' +
    '<div class="pd-slot-lbl">' + label + '</div>' +
    '<div class="pd-frame"><div class="pd-filled">' +
      '<img class="pd-photo' + (info.pickImg ? ' pd-photo-pick' : '') + '" src="' + getDriveDirectLink(info.pickImg || info.heroImg || info.img) + '" alt="">' +
      (logo ? '<img class="pd-logo" src="' + logo + '" alt="">' : '') +
      '<div class="pd-info">' +
        '<div class="pd-first">' + escapeHtml(parts.first) + '</div>' +
        '<div class="pd-name">' + escapeHtml(parts.last) + '</div>' +
        '<div class="cm-pct"><b>' + top.pct + '%</b><small>เลือกตำแหน่งนี้</small></div>' +
        cmBarHtml(stats) +
        cmActualHtml(top.name, actual) +
      '</div>' +
    '</div></div></div>';
}

function previewCommunityDriver(name) {
  if (typeof openDriverHero === 'function') openDriverHero(name);
}

// ระหว่างรอโหลดโพย: รถสุ่มทีมหันหัวลง + เส้นความเร็วพุ่งขึ้นจากยางหลัง
function cmShowLoading(on) {
  const ld = cmEl('cmLoading');
  if (!ld) return;
  ld.style.display = on ? '' : 'none';
  if (!on) return;
  const teams = pdShuffle(pdCarTeams());
  const team = teams[0];
  const car = cmEl('cmLoadCar');
  if (car && team) { car.src = TOP_DOWN_CARS[team]; car.alt = team; }
  ld.style.setProperty('--trail-color', pdTeamColor(team));
  ['cmGrid', 'cmFlWrap', 'cmOpenArt', 'cmPassWrap'].forEach(function(id) { const el = cmEl(id); if (el) el.style.display = 'none'; });
  const note = cmEl('cmPicksNote');
  if (note) note.textContent = 'กำลังโหลด...';
}

// ระหว่างเปิดรับ/ยังไม่เปิด/ไม่มีคนทาย: ภาพรถบนโค้ง + (ชิปชื่อคนที่ส่งแล้ว หรือ NO PICKS)
// names: array = รายชื่อคนส่งโพยแล้ว (คำทายยังซ่อนอยู่) / null = ไม่มีรายชื่อ ให้แสดง NO PICKS + msg
function cmShowOpenArt(on, msg, names) {
  if (on) cmShowLoading(false);
  const art = cmEl('cmOpenArt');
  if (art) art.style.display = on ? '' : 'none';
  const noteBox = cmEl('cmOpenNote');
  if (noteBox && on) {
    if (Array.isArray(names) && names.length) {
      noteBox.innerHTML = '<div class="cm-chips">' + names.map(function(n) {
        return '<span class="cm-chip"><i class="fa-solid fa-lock"></i>' + escapeHtml(n) + '</span>';
      }).join('') + '</div><small>ส่งโพยแล้ว ' + names.length + ' คน · คำทายจะเปิดเมื่อหมดเวลาทายผล</small>';
    } else {
      const text = Array.isArray(names) ? 'ยังไม่มีใครส่งโพยสนามนี้' : (msg || 'โพยของทุกคนจะเปิดเมื่อหมดเวลาทายผล');
      noteBox.innerHTML = 'NO PICKS<span class="blink-cursor">_</span><small>' + escapeHtml(text) + '</small>';
    }
  }
  const grid = cmEl('cmGrid');
  if (grid) grid.style.display = on ? 'none' : '';
  const passWrap = cmEl('cmPassWrap');
  if (passWrap) passWrap.style.display = on ? 'none' : '';
  if (on) {
    const flWrap = cmEl('cmFlWrap');
    if (flWrap) flWrap.style.display = 'none';
    const note = cmEl('cmPicksNote');
    if (note) note.textContent = 'ซ่อนไว้จนปิดรับ';
  }
}

function cmRenderPicks(predictions, actual, isSprint) {
  cmShowLoading(false);
  cmShowOpenArt(false);
  const grid = cmEl('cmGrid');
  if (grid) {
    grid.innerHTML = CM_POSITIONS.map(function(k) {
      return cmPickSlotHtml(k.toUpperCase(), cmVoteStats(predictions, k), actual ? actual[k] : '');
    }).join('');
  }
  const note = cmEl('cmPicksNote');
  if (note) note.textContent = 'ตัวเต็งของกลุ่ม';

  const flWrap = cmEl('cmFlWrap');
  const flStats = isSprint ? [] : cmVoteStats(predictions, 'fl');
  if (flWrap) flWrap.style.display = flStats.length ? '' : 'none';
  const fl = cmEl('cmFl');
  const flNote = cmEl('cmFlNote');
  if (flNote) {
    const a = actual && actual.fl;
    flNote.innerHTML = a ? 'ผลจริง: ' + escapeHtml(getShortDriverName(a).toUpperCase()) + ' ' + (flStats[0] && flStats[0].name === a ? '<span class="cm-ok">✓</span>' : '<span class="cm-no">✗</span>') : '';
  }
  if (fl && flStats.length) {
    const top = flStats[0];
    const info = DRIVER_INFO[top.name] || { team: '' };
    const car = (typeof TOP_DOWN_CARS !== 'undefined' && TOP_DOWN_CARS[info.team]) || '';
    fl.style.setProperty('--trail-color', info.color || pdTeamColor(info.team));
    fl.innerHTML = '<div class="pd-fl-empty"><div class="pd-fl-trail"></div>' +
      (car ? '<img class="pd-fl-car" src="' + car + '" alt="">' : '') +
      '<div class="cm-fl-info"><b>' + escapeHtml(getShortDriverName(top.name).toUpperCase()) + '</b><span>' + top.pct + '%</span></div></div>';
  }
}

// ผลจริงของสนาม: จากชีตก่อน (getRaceBreakdown) ถ้าไม่มีใช้ Jolpica
async function cmLoadActual(raceId) {
  try {
    const res = await callGAS('getRaceBreakdown', { raceId: raceId, playerName: '' }, { useCache: true, ttl: 300000 });
    const a = res && res.actual;
    if (a && (a.p1 || a.p2)) return a;
  } catch (e) {}

  const isSp = /SPRINT/i.test(raceId);
  const mainId = raceId.replace(/-SPRINT$/i, '-MAIN');
  const mains = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });
  const idx = mains.findIndex(function(r) { return r.id === mainId; });
  const round = idx >= 0 ? String(idx + 1) : String(parseInt((raceId.match(/R(\d+)/i) || [])[1] || '', 10) || '');
  if (!round) return null;
  try {
    const ep = isSp ? 'sprint' : 'results';
    const data = await fetchJolpicaCached('https://api.jolpi.ca/ergast/f1/' + APP_SEASON + '/' + round + '/' + ep + '.json?limit=30');
    const rObj = (data && data.MRData && data.MRData.RaceTable && data.MRData.RaceTable.Races || [])[0];
    const list = rObj ? (isSp ? rObj.SprintResults : rObj.Results) || [] : [];
    if (list.length < 4) return null;
    const flItem = list.find(function(it) { return String((it.FastestLap || {}).rank || '') === '1'; });
    return {
      p1: mapErgastDriverToApp(list[0].Driver), p2: mapErgastDriverToApp(list[1].Driver),
      p3: mapErgastDriverToApp(list[2].Driver), p4: mapErgastDriverToApp(list[3].Driver),
      fl: flItem ? mapErgastDriverToApp(flItem.Driver) : ''
    };
  } catch (e) { return null; }
}

// ---------- PADDOCK PASSES (ตั๋วโพยแบบเดิม) ----------
function cmTicketHtml(p, index, isCalculated) {
  const p1 = p.p1 || p.pos1 || '-';
  const p2 = p.p2 || p.pos2 || '-';
  const p3 = p.p3 || p.pos3 || '-';
  const p4 = p.p4 || p.pos4 || '-';
  const fl = p.fl || p.posFL || '';

  let stubContent = '';
  if (isCalculated || Number(p.score) > 0) {
    stubContent = '<div class="ticket-pts-val text-warning">' + (Number(p.score) || 0) + '</div><div class="ticket-pts-lbl">POINTS</div>';
  } else {
    stubContent = '<div class="ticket-pending-stamp">LOCKED IN</div><div class="ticket-pts-lbl mt-1">WAITING</div>';
  }
  const passNum = String(index + 1).padStart(2, '0');
  const playerName = p.playerName || p.player || 'Unknown';
  const pick = function(cls, lbl, name) {
    return '<div class="ticket-pick-item"><span class="ticket-pos-pill' + cls + '">' + lbl + '</span><span class="ticket-driver-dot" style="background:' + cmDriverColor(name) + '"></span><span class="ticket-driver-txt">' + escapeHtml(getShortDriverName(name)) + '</span></div>';
  };
  return '<div class="pred-ticket"><div class="ticket-main">' +
      '<div class="ticket-player-header"><div class="ticket-player-name"><i class="fa-solid fa-id-badge text-danger me-2"></i>' + escapeHtml(playerName) + (p.drs ? drsPillHtml() : '') + '</div>' +
      '<span class="ticket-pass-tag">PASS #' + passNum + '</span></div>' +
      '<div class="ticket-picks-grid">' + pick(' p1', 'P1', p1) + pick(' p2', 'P2', p2) + pick(' p3', 'P3', p3) + pick('', 'P4', p4) + '</div>' +
      (fl ? '<div class="ticket-fl-bar"><i class="fa-solid fa-bolt"></i><span>FL: ' + escapeHtml(getShortDriverName(fl)) + '</span></div>' : '') +
    '</div><div class="ticket-stub">' + stubContent + '</div></div>';
}

// ---------- โหลดทั้งหน้า ----------
function loadCommunityPredictions() {
  const raceId = (cmEl('selCommRace') || {}).value;
  const box = cmEl('commContent');
  if (!raceId || !box) return;
  const token = ++cmLoadToken;

  const race = getRaceById(raceId);
  const meta = race ? getRaceStatusMeta(race) : { key: 'upcoming' };
  const isSprint = /-SPRINT$/i.test(raceId);
  const isCalculated = meta.key === 'done';

  fillCommunityHero(raceId);
  if (typeof rcUpdateShareBtn === 'function') rcUpdateShareBtn();
  cmSetStatus(meta.key === 'done' ? 'results' : meta.key);
  cmSetPassCount(null);
  if (meta.key === 'open' || meta.key === 'upcoming') {
    const dl = race && race.deadline ? parseThaiDeadline(race.deadline) : null;
    cmStartCountdown(meta.key === 'open' ? dl : null);
  } else {
    cmStartCountdown(null);
  }
  const isOpenPhase = meta.key === 'open' || meta.key === 'upcoming';
  cmShowOpenArt(isOpenPhase, meta.key === 'upcoming' ? 'สนามนี้ยังไม่เปิดรับคำทาย' : '');
  if (!isOpenPhase) cmShowLoading(true);
  const passNote = cmEl('cmPassNote');
  if (passNote) passNote.textContent = '';
  box.innerHTML = '<div class="text-center text-secondary py-4"><i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังดึงตั๋วโพยเพื่อน...</div>';

  if (meta.key === 'upcoming') {
    cmSetPassCount(0);
    return;
  }

  callGAS('getCommunityPredictions', { raceId: raceId }).then(async function(res) {
    if (token !== cmLoadToken) return;
    const predictions = (res && (res.data || res.predictions)) || [];

    if (!res || !res.locked) {
      // ยังเปิดรับ: แสดงแค่จำนวนคนส่งโพย (ต้องใช้ Code.gs ที่ส่งรายชื่อ submitted มาด้วย)
      const names = res && Array.isArray(res.submitted) ? res.submitted : null;
      cmSetPassCount(names ? names.length : null);
      cmShowOpenArt(true, '', names);
      return;
    }

    if (meta.key === 'open') { cmSetStatus('locked'); cmStartCountdown(null); }
    cmSetPassCount(predictions.length);
    if (passNote) passNote.textContent = isCalculated ? 'คะแนนสนามนี้' : 'เรียงตามลำดับการส่ง';

    if (!predictions.length) {
      // ไม่มีใครทายสนามนี้: ใช้ภาพเดียวกับตอนเปิดรับคำทาย
      cmShowOpenArt(true, 'ไม่มีผู้ทายผลในสนามนี้');
      return;
    }

    cmRenderPicks(predictions, null, isSprint);
    box.innerHTML = predictions.map(function(p, i) { return cmTicketHtml(p, i, isCalculated); }).join('');

    if (isCalculated) {
      const actual = await cmLoadActual(raceId);
      if (token !== cmLoadToken || !actual) return;
      cmRenderPicks(predictions, actual, isSprint);
    }
  }).catch(function(err) {
    if (token !== cmLoadToken) return;
    console.error('Community Error:', err);
    cmShowLoading(false);
    const pw = cmEl('cmPassWrap');
    if (pw) pw.style.display = '';
    box.innerHTML = '<div class="text-center text-danger small py-4">เกิดข้อผิดพลาดในการโหลดข้อมูล<br><span style="font-size:0.7rem; color:#888;">(กรุณารีเฟรช)</span></div>';
  });
}
