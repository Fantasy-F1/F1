// แผงแอดมิน: ตั้งเวลา/สถานะสนาม, บันทึกผลและตัดคะแนน, ลิงก์สื่อ, ส่งออกรูปโพย HD
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

function onAdminMediaRaceChange() {
  const raceId = document.getElementById('adMediaRace').value; 
  const currentRace = globalRaces.find(function(r) { return r.id === raceId; });
  if (currentRace && currentRace.media) { 
    document.getElementById('adTrackImgUrl').value = currentRace.media.trackImg || "";
    document.getElementById('adPracticeUrl').value = currentRace.media.practiceImg || ""; 
    document.getElementById('adQuali2025Url').value = currentRace.media.quali2025 || ""; 
    document.getElementById('adRace2025Url').value = currentRace.media.race2025 || ""; 
    document.getElementById('adExtLink').value = currentRace.media.extLink || ""; 
  } else { 
    document.getElementById('adTrackImgUrl').value = "";
    document.getElementById('adPracticeUrl').value = ""; 
    document.getElementById('adQuali2025Url').value = ""; 
    document.getElementById('adRace2025Url').value = ""; 
    document.getElementById('adExtLink').value = ""; 
  }
  if (typeof refreshAdminMediaThumbs === 'function') refreshAdminMediaThumbs();
}

function onAdminRaceChange() {
  const rSel = document.getElementById('adminRace');
  const opt = rSel.options[rSel.selectedIndex];
  if (!opt || !opt.value) return;
  const isSprint = opt.dataset.type === 'Sprint';
  const flWrap = document.getElementById('adminFlWrapper');
  if (flWrap) flWrap.style.display = isSprint ? 'none' : 'block';
}


function handleAdminDeadline() { 
  const pin = document.getElementById('adminPin').value, raceId = document.getElementById('adRaceDead').value, rawDt = document.getElementById('adNewDead').value; 
  if (!pin || !raceId) { showToast('กรุณากรอก Admin PIN', 'error'); return; } 
  callGAS("adminUpdateRaceSettings", { pin: pin, raceId: raceId, newDeadline: rawDt?rawDt.replace('T', ' '):'', newStatus: document.getElementById('adNewStatus').value }).then(function(res) { 
    showToast(res.msg, res.success ? 'success' : 'error'); if(res.success) forceRefreshData(); 
  }); 
}

function handleAdminSetupNewSeason() { 
  const pin = document.getElementById('adminPin').value, year = document.getElementById('adSeasonYear').value; 
  if (!pin || !year) return; 
  if (!confirm('ยืนยันสร้างตารางแข่งปี ' + year + '?\n\nถ้าตารางตอนนี้เป็นปีเก่า ระบบจะเก็บผลแข่ง คำทาย และคะแนนของปีเก่าไว้ในชีต Archive_<ปี>_… แล้วเริ่มนับคะแนนปีใหม่จาก 0')) return; 
  showToast('กำลังดึงข้อมูลปฏิทิน...', 'success'); 
  // ใช้ตาราง API ก่อน ถ้า API ยังไม่มีปีนี้ เซิร์ฟเวอร์จะใช้ไฟล์สำรอง data/schedule-<ปี>.json ที่ส่งไปด้วย
  const fbLoad = typeof loadScheduleFallbackFile === 'function' ? loadScheduleFallbackFile(year) : Promise.resolve(null);
  fbLoad.then(function(fallback) {
    return callGAS("adminSetupNewSeasonCalendar", { pin: pin, seasonYear: year, fallback: fallback });
  }).then(function(res) { 
    showToast(res.msg, res.success ? 'success' : 'error'); if(res.success) forceRefreshData(); 
  }); 
}

function handleAdminSaveMediaLinks() { 
  const pin = document.getElementById('adminPin').value;
  const raceId = document.getElementById('adMediaRace').value; 
  if (!pin || !raceId) { showToast('กรุณากรอก Admin PIN', 'error'); return; } 

  const currentRace = globalRaces.find(function(r) { return r.id === raceId; });
  const existingLayoutImg = (currentRace && currentRace.media && currentRace.media.trackLayoutImg) ? currentRace.media.trackLayoutImg : "";

  const payload = { 
    raceId: raceId, 
    trackImg: document.getElementById('adTrackImgUrl').value.trim(), 
    trackLayoutImg: existingLayoutImg, 
    practiceImg: document.getElementById('adPracticeUrl').value.trim(), 
    quali2025: document.getElementById('adQuali2025Url').value.trim(), 
    race2025: document.getElementById('adRace2025Url').value.trim(), 
    extLink: document.getElementById('adExtLink').value.trim(), 
    extTitle: "อัตราต่อรอง" 
  };

  callGAS("adminSaveTrackMediaLinks", { pin: pin, data: payload }).then(function(res) { 
    showToast(res.msg, res.success ? 'success' : 'error'); 
    if(res.success) forceRefreshData(); 
  }); 
}

function matchDriverOption(selectId, apiName) { 
  if (!apiName) return; 
  const select = document.getElementById(selectId); 
  const cleanApi = apiName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); 
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === cleanApi) { 
      select.selectedIndex = i; 
      if (typeof syncAdminDriverSelects === 'function') syncAdminDriverSelects();
      return true; 
    } 
  }
  const lastName = cleanApi.split(" ").pop(); 
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().includes(lastName)) { 
      select.selectedIndex = i; 
      if (typeof syncAdminDriverSelects === 'function') syncAdminDriverSelects();
      return true; 
    } 
  }
  return false;
}

// P5 จาก Jolpica โดยตรง (ใช้เมื่อเซิร์ฟเวอร์ไม่ส่ง P5 มา เช่น Code.gs รุ่นเก่า)
// นับเฉพาะคนที่ได้รับการจัดอันดับ (positionText เป็นตัวเลข) เหมือนฝั่งเซิร์ฟเวอร์
async function fetchOfficialP5_(raceId, isSprint) {
  const m = String(raceId || '').match(/R0*(\d+)/i);
  if (!m) return '';
  const race = (typeof globalRaces !== 'undefined' ? globalRaces : []).find(function(r) { return r.id === raceId; });
  const dl = race && typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : null;
  const season = (dl && !isNaN(dl.getTime())) ? dl.getFullYear() : APP_SEASON;
  const url = 'https://api.jolpi.ca/ergast/f1/' + season + '/' + parseInt(m[1], 10) + '/' + (isSprint ? 'sprint' : 'results') + '.json';
  const json = await fetchJolpicaCached(url, true).catch(function() { return null; });
  const item = json && json.MRData && json.MRData.RaceTable && json.MRData.RaceTable.Races && json.MRData.RaceTable.Races[0];
  const list = item ? (isSprint ? item.SprintResults : item.Results) : null;
  const p5 = list && list[4];
  if (!p5 || !p5.Driver || !/^\d+$/.test(String(p5.positionText || p5.position || ''))) return '';
  return p5.Driver.givenName + ' ' + p5.Driver.familyName;
}

async function handleFetchOfficialResults() { 
  const pin = document.getElementById('adminPin').value;
  const raceId = document.getElementById('adminRace').value; 
  const btn = document.getElementById('btnApiFetch'); 
  
  if (!pin || !raceId) {
    showToast('กรุณากรอก Admin PIN และเลือกสนามก่อน', 'error');
    return; 
  }
  
  btn.disabled = true; 
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังดึงผลทางการ...'; 
  
  try {
    // 1. ดึงผลการแข่งขันทางการตามหมายเลข Round ของสนามที่เลือกจริง (แม่นยำ 100%)
    const officialRes = await callGAS("adminFetchOfficialResults", { pin: pin, raceId: raceId });
    if (officialRes && officialRes.success && officialRes.data) {
      const d = officialRes.data;
      matchDriverOption('adP1', d.p1); 
      matchDriverOption('adP2', d.p2); 
      matchDriverOption('adP3', d.p3); 
      matchDriverOption('adP4', d.p4); 
      const p5El = document.getElementById('adP5'); if (p5El) p5El.selectedIndex = 0;
      const rSel = document.getElementById('adminRace');
      const sprintSel = rSel.options[rSel.selectedIndex] && rSel.options[rSel.selectedIndex].dataset.type === 'Sprint';
      const p5Name = d.p5 || await fetchOfficialP5_(raceId, sprintSel);
      const p5Ok = p5Name ? matchDriverOption('adP5', p5Name) : false;
      if (typeof syncAdminDriverSelects === 'function') syncAdminDriverSelects();
      if (d.fl) matchDriverOption('adFL', d.fl);
      if (d.url) document.getElementById('adLink').value = d.url;
      showToast(officialRes.msg + (p5Ok ? '' : (p5Name ? ' (หา P5 "' + p5Name + '" ในรายชื่อไม่เจอ กรุณาเลือกเอง)' : ' (ยังไม่มีผล P5 กรุณาเลือกเอง)')), p5Ok ? 'success' : 'error');
      return;
    }

    // 2. Fallback: กรณีเพิ่งเข้าเส้นชัยสดๆ และ Jolpica ยังไม่อัปเดต จึงดึงจาก OpenF1 เซสชันล่าสุด
    const [drivers, positions] = await Promise.all([
      fetchOpenF1Cached('https://api.openf1.org/v1/drivers?session_key=latest', 30000),
      fetchOpenF1Cached('https://api.openf1.org/v1/position?session_key=latest', 30000)
    ]);

    const latestPositions = {};
    (Array.isArray(positions) ? positions : []).forEach(p => {
      latestPositions[p.driver_number] = p.position;
    });

    let results = { p1: '', p2: '', p3: '', p4: '', p5: '' };
    (Array.isArray(drivers) ? drivers : []).forEach(d => {
      const pos = latestPositions[d.driver_number];
      if (pos === 1) results.p1 = d.full_name;
      if (pos === 2) results.p2 = d.full_name;
      if (pos === 3) results.p3 = d.full_name;
      if (pos === 4) results.p4 = d.full_name;
      if (pos === 5) results.p5 = d.full_name;
    });

    matchDriverOption('adP1', results.p1); 
    matchDriverOption('adP2', results.p2); 
    matchDriverOption('adP3', results.p3); 
    matchDriverOption('adP4', results.p4); 
    const p5Fb = document.getElementById('adP5'); if (p5Fb) p5Fb.selectedIndex = 0;
    matchDriverOption('adP5', results.p5);
    if (typeof syncAdminDriverSelects === 'function') syncAdminDriverSelects();

    const raceSelect = document.getElementById('adminRace');
    const isSprint = raceSelect.options[raceSelect.selectedIndex].dataset.type === 'Sprint';

    if (!isSprint) {
      const laps = await fetchOpenF1Cached('https://api.openf1.org/v1/laps?session_key=latest', 30000);
      let fastestLap = null;
      let minDuration = Infinity;

      (Array.isArray(laps) ? laps : []).forEach(lap => {
        if (lap.lap_duration && lap.lap_duration < minDuration) {
          minDuration = lap.lap_duration;
          fastestLap = lap;
        }
      });

      if (fastestLap) {
        const flDriver = (Array.isArray(drivers) ? drivers : []).find(d => d.driver_number === fastestLap.driver_number);
        if (flDriver) matchDriverOption('adFL', flDriver.full_name);
      }
    }

    showToast('ดึงผลสดจาก OpenF1 (เซสชันล่าสุด) สำเร็จ! กรุณาตรวจทานก่อนบันทึก', 'success');
  } catch (error) {
    console.error('Fetch Results Error:', error);
    showToast('⚠️ ไม่สามารถดึงผลการแข่งขันได้: ' + error.message, 'error');
  } finally {
    btn.disabled = false; 
    btn.innerHTML = 'ดึงผลจริง API'; 
  }
}

function checkAdminSubmissions() { 
  const pin = document.getElementById('adminPin').value, raceId = document.getElementById('adRaceCheck').value; 
  if (!pin) { showToast('กรุณากรอก Admin PIN ด้านบนสุดก่อนครับ', 'error'); return; }
  if (!raceId) { showToast('กรุณาเลือกสนามที่ต้องการตรวจสอบก่อนครับ', 'error'); return; }
  document.getElementById('subStatusContainer').style.display = 'block'; 
  document.getElementById('subStatusSummary').innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>กำลังซิงค์รายชื่อ...'; 
  callGAS("adminGetSubmissionStatus", { pin: pin, raceId: raceId }).then(function(res) { 
    if (!res.success) { showToast(res.msg, 'error'); document.getElementById('subStatusContainer').style.display = 'none'; return; } 
    lastPendingList = res.pending || []; 
    const pct = res.total > 0 ? Math.round((res.submittedCount / res.total) * 100) : 0;
    const pctEl = document.getElementById('subProgressPct');
    const barEl = document.getElementById('subProgressBar');
    if (pctEl) pctEl.innerText = pct + '%';
    if (barEl) barEl.style.width = pct + '%';

    document.getElementById('subStatusSummary').innerHTML = 'ทั้งหมด <strong class="text-white">' + res.total + '</strong> | ส่งแล้ว <strong class="text-success">' + res.submittedCount + '</strong> | ค้าง <strong class="text-danger">' + res.pendingCount + '</strong>'; 
    document.getElementById('cntPending').innerText = res.pendingCount; 
    document.getElementById('cntSubmitted').innerText = res.submittedCount; 
    document.getElementById('listPending').innerHTML = res.pending.length ? res.pending.map(function(name) { return '<span class="admin-pending-chip">' + escapeHtml(name) + '</span>'; }).join('') : '<span class="text-success small">🎉 ส่งครบทุกคนแล้ว!</span>'; 
    document.getElementById('listSubmitted').innerHTML = res.submitted.length ? res.submitted.map(function(s) { return '<div class="d-flex justify-content-between py-1 border-bottom border-dark"><span class="text-white">✅ ' + escapeHtml(s.name) + '</span><span class="text-secondary" style="font-family:\'Share Tech Mono\',monospace;">' + escapeHtml(s.time) + '</span></div>'; }).join('') : 'ยังไม่มีใครส่ง'; 
  }); 
}

function copyPendingList() { 
  if (!lastPendingList || lastPendingList.length === 0) return; 
  const text = '🏁 ทวงคำทายผล F1\n⚠️ คนที่ยังไม่ได้ส่ง (' + lastPendingList.length + ' คน):\n' + lastPendingList.map(function(n, i) { return (i + 1) + '. ' + n; }).join('\n') + '\n\nรีบส่งก่อนหมดเวลานะครับ!'; 
  navigator.clipboard.writeText(text).then(function() { showToast('คัดลอกเรียบร้อย!', 'success'); }); 
}

function handleAdminSubmit(e) { 
  e.preventDefault(); 
  const pinVal = document.getElementById('adminPin').value;
  if (!pinVal) { showToast('กรุณากรอก Admin PIN ด้านบนสุดก่อนครับ', 'error'); return; }

  const p1 = document.getElementById('adP1').value,
        p2 = document.getElementById('adP2').value,
        p3 = document.getElementById('adP3').value,
        p4 = document.getElementById('adP4').value;

  const adminRaceSel = document.getElementById('adminRace');
  if (!adminRaceSel || !adminRaceSel.value) {
    showToast('กรุณาเลือกสนามที่จะบันทึกผลก่อนครับ', 'error');
    return;
  }
  if (!p1 || !p2 || !p3 || !p4) {
    showToast('กรุณาเลือกนักแข่งให้ครบทั้ง P1 - P4 ก่อนตัดคะแนน', 'error');
    return;
  }

  // กติกาใหม่ใช้แค่ P5 (คลาด 1 อันดับของ P4) จึงไม่ต้องกรอก P6 แล้ว
  const p5 = (document.getElementById('adP5') || {}).value || '';
  const filled = [p1, p2, p3, p4, p5].filter(Boolean);
  if (new Set(filled).size < filled.length) {
    showToast('⚠️ พบชื่อนักแข่งซ้ำกันใน P1 - P5 กรุณาตรวจสอบก่อนตัดคะแนน!', 'error');
    return;
  }

  if (!confirm('ยืนยันบันทึกผลการแข่งขันและประมวลผลคะแนนทั้งลีก?')) return; 
  const btn = document.getElementById('btnAdmin'), 
        oldHtml = btn.innerHTML,
        rSel = document.getElementById('adminRace'); 
  btn.disabled = true; 
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังบันทึกและตัดคะแนน...';

  callGAS("saveResultAndCalculate", { pin: pinVal, resultData: { raceId: rSel.value, type: rSel.options[rSel.selectedIndex].dataset.type, p1: p1, p2: p2, p3: p3, p4: p4, p5: p5, p6: '', fl: document.getElementById('adFL').value, link: document.getElementById('adLink').value } })
    .then(function(res) { 
      showToast(res.msg, res.success ? 'success' : 'error'); 
      if (res.success) { 
        document.getElementById('adminPin').value = ''; 
        updateAdminPinStatus();
        adminModalInstance.hide(); 
        forceRefreshData(); 
      } 
    })
    .catch(function(err) {
      showToast('เกิดข้อผิดพลาดขณะตัดคะแนน: ' + err.message, 'error');
    })
    .finally(function() {
      btn.disabled = false;
      btn.innerHTML = oldHtml;
    }); 
}

// --- ฟังก์ชันควบคุม UI เสริมสำหรับ FIA Race Control Admin Console ---
function switchAdminTab(paneId, btnEl) {
  triggerHaptic();
  document.querySelectorAll('#adminModal .admin-sub-pane').forEach(function(el) {
    el.style.display = 'none';
  });
  document.querySelectorAll('#adminModal .admin-seg-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  const target = document.getElementById(paneId);
  if (target) target.style.display = 'block';
  if (btnEl) btnEl.classList.add('active');
}

// ประตู Admin PIN: ล็อกอยู่ = เห็นแค่ช่องใส่ PIN · ปลดล็อกแล้ว = เห็นแผงทำงาน
function setAdminGateLocked_(locked) {
  const modal = document.getElementById('adminModal');
  if (modal) modal.classList.toggle('is-unlocked', !locked);
  if (locked) {
    const pinInput = document.getElementById('adminPin');
    if (pinInput) pinInput.value = '';
  }
}

// ล้าง PIN (เช่น หลังบันทึกผลสำเร็จ) = ล็อกประตูอีกครั้ง
function updateAdminPinStatus() {
  const pinInput = document.getElementById('adminPin');
  if (pinInput && !pinInput.value) setAdminGateLocked_(true);
}

function lockAdminGate() {
  triggerHaptic();
  setAdminGateLocked_(true);
  const pinInput = document.getElementById('adminPin');
  if (pinInput) setTimeout(function() { pinInput.focus(); }, 50);
}

function unlockAdminGate() {
  triggerHaptic();
  const pinInput = document.getElementById('adminPin');
  const btn = document.getElementById('adminGateBtn');
  const pin = pinInput ? pinInput.value.trim() : '';
  if (pin.length < 4) { showToast('กรุณาใส่ Admin PIN ก่อนครับ', 'error'); return; }
  const oldHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
  callGAS('adminVerifyPin', { pin: pin }).then(function(res) {
    // Code.gs รุ่นเก่ายังไม่มีคำสั่งนี้ → ให้เข้าได้ แล้วเซิร์ฟเวอร์จะตรวจ PIN ตอนกดบันทึกแทน
    const oldServer = res && !res.success && /ไม่พบคำสั่ง API/.test(String(res.msg || ''));
    if (res && (res.success || oldServer)) {
      setAdminGateLocked_(false);
    } else {
      showToast((res && res.msg) || 'Admin PIN ไม่ถูกต้อง', 'error');
      pinInput.value = '';
      pinInput.focus();
    }
  }).catch(function(err) {
    showToast('ตรวจ PIN ไม่สำเร็จ: ' + (err && err.message ? err.message : err), 'error');
  }).finally(function() {
    btn.disabled = false;
    btn.innerHTML = oldHtml;
  });
}

(function initAdminGate_() {
  const modal = document.getElementById('adminModal');
  if (!modal || modal.dataset.gateInit) return;
  modal.dataset.gateInit = '1';
  // ปิดแผงแล้วล้าง PIN ทุกครั้ง เปิดใหม่ต้องใส่ใหม่
  modal.addEventListener('hidden.bs.modal', function() {
    setAdminGateLocked_(true);
    const pinInput = document.getElementById('adminPin');
    const eye = document.getElementById('adminPinEyeIcon');
    if (pinInput) pinInput.type = 'password';
    if (eye) eye.className = 'fa-regular fa-eye';
  });
  modal.addEventListener('shown.bs.modal', function() {
    if (!modal.classList.contains('is-unlocked')) {
      const pinInput = document.getElementById('adminPin');
      if (pinInput) pinInput.focus();
    }
  });
})();

function toggleAdminPinVisibility() {
  const pinInput = document.getElementById('adminPin');
  const eyeIcon = document.getElementById('adminPinEyeIcon');
  if (!pinInput) return;
  if (pinInput.type === 'password') {
    pinInput.type = 'text';
    if (eyeIcon) eyeIcon.className = 'fa-regular fa-eye-slash text-warning';
  } else {
    pinInput.type = 'password';
    if (eyeIcon) eyeIcon.className = 'fa-regular fa-eye';
  }
}

function syncAdminDriverSelects() {
  const ids = ['adP1', 'adP2', 'adP3', 'adP4', 'adP5', 'adFL'];
  const top4Vals = [];
  ids.forEach(function(id, idx) {
    const sel = document.getElementById(id);
    const wrap = document.getElementById('wrap-' + id);
    if (!sel || !wrap) return;
    const val = sel.value;
    const color = (val && typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[val]) ? DRIVER_INFO[val].color : 'transparent';
    wrap.style.setProperty('--sel-team-color', color);
    wrap.classList.remove('dup-error');
    if (idx < 5 && val) top4Vals.push({ id: id, val: val });
  });

  // ตรวจจับชื่อนักแข่งซ้ำในช่อง P1 - P5
  let hasDup = false;
  top4Vals.forEach(function(item, i) {
    const isDup = top4Vals.some(function(other, j) { return i !== j && other.val === item.val; });
    if (isDup) {
      hasDup = true;
      const w = document.getElementById('wrap-' + item.id);
      if (w) w.classList.add('dup-error');
    }
  });
  const warnBox = document.getElementById('adminDupWarning');
  if (warnBox) warnBox.style.display = hasDup ? 'block' : 'none';
}

function onAdminDeadlineRaceChange() {
  const raceId = document.getElementById('adRaceDead').value;
  const raceObj = globalRaces.find(function(r) { return r.id === raceId; });
  if (!raceObj) return;
  const statusEl = document.getElementById('adNewStatus');
  if (statusEl && (raceObj.status === 'OPEN' || raceObj.status === 'CLOSED')) {
    statusEl.value = raceObj.status;
  }
  const deadEl = document.getElementById('adNewDead');
  if (deadEl && raceObj.deadline) {
    const dt = parseThaiDeadline(raceObj.deadline);
    if (dt && !isNaN(dt.getTime())) {
      const pad = function(n) { return String(n).padStart(2, '0'); };
      deadEl.value = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) + 'T' + pad(dt.getHours()) + ':' + pad(dt.getMinutes());
    }
  }
}

function refreshAdminMediaThumbs() {
  ['adTrackImgUrl', 'adPracticeUrl', 'adQuali2025Url', 'adRace2025Url'].forEach(function(inputId) {
    const inputEl = document.getElementById(inputId);
    const thumbEl = document.getElementById('thumb-' + inputId);
    if (!inputEl || !thumbEl) return;
    const raw = inputEl.value.trim();
    if (raw) {
      thumbEl.src = getDriveDirectLink(raw);
      thumbEl.classList.add('loaded');
      thumbEl.onerror = function() { thumbEl.classList.remove('loaded'); };
    } else {
      thumbEl.src = '';
      thumbEl.classList.remove('loaded');
    }
  });
}

// =========================================================
// 📸 ADMIN HD PREDICTION SHEET IMAGE GENERATOR (STYLE: RACE BADGE + DARK GRID)
// =========================================================
function loadCorsImage(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }

    // 1. เติมพารามิเตอร์แยก URL ไม่ให้ชนกับ Opaque Cache เดิมใน Service Worker
    const sep = url.includes("?") ? "&" : "?";
    const corsUrl = url + sep + "cors_export=1";

    const tryLoad = (targetSrc, isFallback) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (!isFallback) {
          // 2. Fallback: หาก Google Drive บล็อก CORS บน Safari/iOS ให้ดึงผ่าน Image CORS Proxy อัตโนมัติ
          const proxyUrl = "https://wsrv.nl/?url=" + encodeURIComponent(url) + "&output=png";
          tryLoad(proxyUrl, true);
        } else {
          resolve(null);
        }
      };
      img.src = targetSrc;
    };

    tryLoad(corsUrl, false);
  });
}

async function exportAdminPredictionsImage() {
  triggerHaptic();
  const pin = document.getElementById("adminPin")?.value;
  const raceId = document.getElementById("adRaceCheck")?.value;
  const btn = document.getElementById("btnExportPredImg");

  if (!pin) { showToast("กรุณากรอก Admin PIN ด้านบนก่อนครับ", "error"); return; }
  if (!raceId) { showToast("กรุณาเลือกสนามในช่องเช็กคนส่งคำทายก่อนครับ", "error"); return; }

  // 🔒 ดักเช็กเวลา Parc Fermé ฝั่งหน้าบ้านก่อนเลย
  const targetRace = (Array.isArray(globalRaces) ? globalRaces : []).find(r => r.id === raceId);
  if (targetRace && String(targetRace.status || "").toUpperCase() === "OPEN") {
    const dlDate = targetRace.deadline ? parseThaiDeadline(targetRace.deadline) : null;
    if (!dlDate || isNaN(dlDate.getTime()) || Date.now() <= dlDate.getTime()) {
      showToast("🔒 PARC FERMÉ: ส่งออกรูปโพยได้หลังจากหมดเวลาทายผลเท่านั้นครับ!", "error");
      return;
    }
  }

  const oldHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>กำลังเรนเดอร์โปสเตอร์...';
  }

  try {
    const res = await callGAS("adminExportPredictions", { pin: pin, raceId: raceId });
    if (!res || !res.success) {
      showToast(res?.msg || "ไม่สามารถดึงข้อมูลคำทายได้", "error");
      return;
    }

    const rows = res.rows || [];
    if (rows.length === 0) {
      showToast("ยังไม่มีผู้เล่นส่งคำทายในสนามนี้ครับ", "error");
      return;
    }

    const isSprint = String(res.raceType || "").toLowerCase() === "sprint";
    const cleanTitle = String(res.raceName || raceId)
      .replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, "")
      .replace(/\s*\(\s*sprint\s*\)/gi, "")
      .replace(/\s*grand\s*prix/gi, "")
      .trim();

    let flagCode = "";
    const lowerName = String(res.raceName || "").toLowerCase();
    if (typeof COUNTRY_FLAGS !== "undefined") {
      Object.keys(COUNTRY_FLAGS).forEach(k => {
        if (lowerName.includes(k)) flagCode = COUNTRY_FLAGS[k];
      });
    }

    // โหลดรูปธงชาติ + รูปหน้านักแข่งทุกคนที่ถูกทายแบบขนาน (Parallel Preload)
    const uniqueDrivers = new Set();
    const p1Votes = {}, flVotes = {};
    rows.forEach(r => {
      [r.p1, r.p2, r.p3, r.p4, r.fl].forEach(d => { if (d && d !== "-") uniqueDrivers.add(d); });
      if (r.p1 && r.p1 !== "-") p1Votes[r.p1] = (p1Votes[r.p1] || 0) + 1;
      if (!isSprint && r.fl && r.fl !== "-") flVotes[r.fl] = (flVotes[r.fl] || 0) + 1;
    });

    const driverAvatarMap = {};
    const preloadTasks = [];
    let flagImg = null;
    if (flagCode) {
      preloadTasks.push(loadCorsImage(`https://flagcdn.com/w160/${flagCode}.png`).then(img => { flagImg = img; }));
    }
    uniqueDrivers.forEach(dName => {
      const info = (typeof DRIVER_INFO !== "undefined") ? DRIVER_INFO[dName] : null;
      const rawUrl = info ? getDriveDirectLink(info.headshot || info.img) : "";
      if (rawUrl) {
        preloadTasks.push(loadCorsImage(rawUrl).then(img => { if (img) driverAvatarMap[dName] = img; }));
      }
    });
    await Promise.all(preloadTasks);

    // แมพสีประจำทีมของผู้เล่นแต่ละคนจาก Leaderboard
    const playerTeamColorMap = {};
    (Array.isArray(globalLeaderboard) ? globalLeaderboard : []).forEach(lb => {
      const pName = String(lb[1] || "").toLowerCase();
      const tName = lb[4] || "";
      if (pName && typeof TEAM_COLORS !== "undefined" && TEAM_COLORS[tName]) {
        playerTeamColorMap[pName] = TEAM_COLORS[tName];
      }
    });

                // คำนวณขนาดโปสเตอร์ Ultra-Wide 3440 px (Retina 2x จาก 1720 px) กว้างโปร่งไม่อึดอัด
    const scale = 2;
        const padX = 56;
    const headerH = 122;
    const colHeaderH = 56;
    const rowH = 84;
    const rowGap = 9;
    const footerH = 58;

    const baseColWidths = isSprint
      ? [348, 410, 410, 410, 410]                   // รวม 1988 + ขอบซ้ายขวา 112 = 2100 (*2 = 4200px)
      : [338, 330, 330, 330, 330, 330];             // รวม 1988 + ขอบซ้ายขวา 112 = 2100 (*2 = 4200px)

    const rowsBlockH = rows.length * rowH + Math.max(0, rows.length - 1) * rowGap;
    const rawTotalH = headerH + colHeaderH + rowsBlockH + footerH + 22;
    const totalH = Math.max(1181, rawTotalH);       // 1181 * 2 = 2362px (คู่กับ 4200px ได้สัดส่วน 16:9 เป๊ะ!)

    // ล็อกสัดส่วน 16:9 เสมอ: ถ้าผู้เล่นเยอะขึ้นจนภาพสูงเกิน 2362px จะขยายความกว้างแต่ละคอลัมน์ตามให้อัตโนมัติ ไม่ให้ภาพดูแคบ!
    const targetTotalW = Math.max(2100, Math.round(totalH * (16 / 9)));
    const baseTableW = baseColWidths.reduce((a, b) => a + b, 0);
    const widthFactor = (targetTotalW - padX * 2) / baseTableW;
    const colWidths = baseColWidths.map(w => Math.round(w * widthFactor));

    const tableW = colWidths.reduce((a, b) => a + b, 0);
    const totalW = tableW + padX * 2;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // 1. พื้นหลัง Carbon Dark Studio + แสง Spotlight ด้านบน
    const bgGrad = ctx.createLinearGradient(0, 0, 0, totalH);
    bgGrad.addColorStop(0, "#0b0e17");
    bgGrad.addColorStop(0.5, "#07090f");
    bgGrad.addColorStop(1, "#05060a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, totalW, totalH);

    const topGlow = ctx.createRadialGradient(padX + 240, 0, 10, padX + 240, 0, 600);
    topGlow.addColorStop(0, isSprint ? "rgba(13, 202, 240, 0.22)" : "rgba(225, 6, 0, 0.24)");
    topGlow.addColorStop(1, "rgba(11, 14, 23, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, totalW, 260);

    // แถบเส้นสี F1 Top Accent Bar
    const accentGrad = ctx.createLinearGradient(0, 0, totalW, 0);
    accentGrad.addColorStop(0, isSprint ? "#00c6ff" : "#e10600");
    accentGrad.addColorStop(0.6, isSprint ? "#0072ff" : "#ff4d4d");
    accentGrad.addColorStop(1, "#a855f7");
    ctx.fillStyle = accentGrad;
    ctx.fillRect(0, 0, totalW, 6);

    // 2. วาดโลโก้ F1 Official Vector สีแดงสด (#e10600) คมกริบระดับ 4K ปลอดปัญหา CORS 100%
    let titleStartX = padX;
    ctx.save();
    ctx.translate(titleStartX, 38);
    const f1Scale = 0.56; // ขนาดโลโก้ F1 กว้าง ~108px สูง ~48px
    ctx.scale(f1Scale, f1Scale);
    ctx.fillStyle = "#e10600";

    // เส้นโค้งบนของตัว F (Upper Wing)
    ctx.beginPath();
    ctx.moveTo(0, 82);
    ctx.lineTo(54, 18);
    ctx.quadraticCurveTo(72, 0, 102, 0);
    ctx.lineTo(162, 0);
    ctx.lineTo(144, 21);
    ctx.lineTo(96, 21);
    ctx.quadraticCurveTo(79, 21, 67, 35);
    ctx.lineTo(27, 82);
    ctx.closePath();
    ctx.fill();

    // เส้นโค้งในของตัว F (Inner Speed Stripe)
    ctx.beginPath();
    ctx.moveTo(37, 82);
    ctx.lineTo(72, 41);
    ctx.quadraticCurveTo(82, 29, 98, 29);
    ctx.lineTo(137, 29);
    ctx.lineTo(119, 50);
    ctx.lineTo(92, 50);
    ctx.quadraticCurveTo(84, 50, 78, 57);
    ctx.lineTo(57, 82);
    ctx.closePath();
    ctx.fill();

    // เลข 1 เฉียงด้านขวา (The "1" Slash)
    ctx.beginPath();
    ctx.moveTo(127, 82);
    ctx.lineTo(196, 0);
    ctx.lineTo(171, 0);
    ctx.lineTo(102, 82);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    titleStartX += 124;

    // เส้นคั่นแนวตั้งระหว่างโลโก้ F1 กับธงชาติ
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(titleStartX, 34);
    ctx.lineTo(titleStartX, 90);
    ctx.stroke();
    titleStartX += 20;

    if (flagImg) {
      const fw = 76, fh = 52, fx = titleStartX, fy = 36;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 7);
      ctx.clip();
      ctx.drawImage(flagImg, fx, fy, fw, fh);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 7);
      ctx.stroke();
      titleStartX += fw + 20;
    }

    // ป้ายประเภทเรซ (ขยายฟอนต์จาก 12px -> 15px)
    const pillTxt = isSprint ? "⚡ SPRINT QUALIFYING PREDICTIONS" : "🏁 OFFICIAL PARC FERMÉ PREDICTIONS";
    ctx.font = "700 15px 'Rajdhani', 'Titillium Web', sans-serif";
    ctx.fillStyle = isSprint ? "#38bdf8" : "#ff4d4f";
    ctx.textBaseline = "top";
    ctx.fillText(pillTxt, titleStartX, 27);

    // ชื่อประเทศตัวใหญ่สะใจ (ขยายฟอนต์จาก 34px -> 44px)
    ctx.font = "900 44px 'Titillium Web', 'Rajdhani', 'Kanit', sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(cleanTitle.toUpperCase() + (isSprint ? " SPRINT" : " GRAND PRIX"), titleStartX, 45);

    // มุมขวาบน: ป้ายจำนวนผู้เล่น (ขยายฟอนต์จาก 13px -> 16px)
    const countText = `${rows.length} PLAYERS LOCKED IN`;
    ctx.font = "700 16px 'Rajdhani', sans-serif";
    const cntW = ctx.measureText(countText).width + 36;
    const cntX = totalW - padX - cntW;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cntX, 42, cntW, 40, 20);
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#f1f5f9";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(countText, cntX + cntW / 2, 62);
    ctx.textAlign = "left";
    ctx.restore();

    // เส้นคั่นบางๆ ใต้ Header
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, headerH - 10);
    ctx.lineTo(totalW - padX, headerH - 10);
    ctx.stroke();

    // 3. หัวคอลัมน์ (Column Badges)
    const headers = isSprint
      ? [
          { lbl: "PLAYER", sub: "", color: "#94a3b8", pillBg: null },
          { lbl: "P1", sub: "WINNER", color: "#000", pillBg: "#fbbf24" },
          { lbl: "P2", sub: "2ND", color: "#000", pillBg: "#cbd5e1" },
          { lbl: "P3", sub: "3RD", color: "#000", pillBg: "#fb923c" },
          { lbl: "P4", sub: "4TH", color: "#e2e8f0", pillBg: "#334155" }
        ]
      : [
          { lbl: "PLAYER", sub: "", color: "#94a3b8", pillBg: null },
          { lbl: "P1", sub: "WINNER", color: "#000", pillBg: "#fbbf24" },
          { lbl: "P2", sub: "2ND", color: "#000", pillBg: "#cbd5e1" },
          { lbl: "P3", sub: "3RD", color: "#000", pillBg: "#fb923c" },
          { lbl: "P4", sub: "4TH", color: "#e2e8f0", pillBg: "#334155" },
          { lbl: "FL", sub: "FASTEST LAP", color: "#fff", pillBg: "#9333ea" }
        ];

            let hx = padX;
    const hy = headerH + 28;
    headers.forEach((h, idx) => {
      if (!h.pillBg) {
        ctx.font = "800 22px 'Rajdhani', 'Titillium Web', sans-serif";
        ctx.fillStyle = "#cbd5e1";
        ctx.textBaseline = "middle";
        ctx.fillText("PADDOCK PLAYER", hx + 18, hy);
      } else {
        const pw = 64, ph = 36;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(hx + 18, hy - ph / 2, pw, ph, 8);
        ctx.fillStyle = h.pillBg;
        ctx.fill();
        ctx.font = "900 22px 'Titillium Web', 'Rajdhani', sans-serif";
        ctx.fillStyle = h.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(h.lbl, hx + 18 + pw / 2, hy + 1);
        ctx.textAlign = "left";

        ctx.font = "800 21px 'Rajdhani', 'Titillium Web', sans-serif";
        ctx.fillStyle = idx === 5 ? "#e9d5ff" : "#e2e8f0";
        ctx.fillText(h.sub, hx + 18 + pw + 12, hy + 1);
        ctx.restore();
      }
      hx += colWidths[idx];
    });

    // 4. วาดแถวการ์ดลอยตัวของผู้เล่นแต่ละคน (Floating Broadcast Cards)
    const startRowsY = headerH + colHeaderH;

    rows.forEach((r, rowIdx) => {
      const y = startRowsY + rowIdx * (rowH + rowGap);
      const pTeamColor = playerTeamColorMap[String(r.player || "").toLowerCase()] || "#e10600";

      // ตัวการ์ดแถวมุมมน
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(padX, y, tableW, rowH, 10);
      ctx.fillStyle = rowIdx % 2 === 0 ? "#111520" : "#151a28";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // ไฮไลต์พื้นหลังม่วงจางๆ เฉพาะช่อง FASTEST LAP ขวาสุด
      if (!isSprint) {
        const flColW = colWidths[5];
        const flX = padX + tableW - flColW;
        ctx.beginPath();
        ctx.roundRect(flX, y, flColW, rowH, [0, 10, 10, 0]);
        ctx.fillStyle = "rgba(147, 51, 234, 0.10)";
        ctx.fill();
      }

      // แถบไฟสีประจำทีมของผู้เล่นที่ขอบซ้ายสุดของการ์ด
      ctx.beginPath();
      ctx.roundRect(padX, y, 5, rowH, [10, 0, 0, 10]);
      ctx.fillStyle = pTeamColor;
      ctx.fill();
      ctx.restore();

      const cells = isSprint
        ? [r.player, r.p1, r.p2, r.p3, r.p4]
        : [r.player, r.p1, r.p2, r.p3, r.p4, r.fl || "-"];

      let cx = padX;
      cells.forEach((val, cIdx) => {
        const cellW = colWidths[cIdx];

        // เส้นแบ่งคอลัมน์บางๆ ภายในแถว
        if (cIdx > 0) {
          ctx.strokeStyle = cIdx === 5 ? "rgba(168, 85, 247, 0.22)" : "rgba(255, 255, 255, 0.05)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, y + 10);
          ctx.lineTo(cx, y + rowH - 10);
          ctx.stroke();
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(cx + 4, y, cellW - 8, rowH);
        ctx.clip();

          if (cIdx === 0) {
          // เลขลำดับ (19px) + ชื่อผู้เล่นขนาดใหญ่เต็มตา (28px)
          ctx.font = "700 19px 'Share Tech Mono', monospace";
          ctx.fillStyle = "#94a3b8";
          ctx.textBaseline = "middle";
          ctx.fillText(String(rowIdx + 1).padStart(2, "0"), cx + 16, y + rowH / 2 + 1);

          ctx.font = "800 30px 'Kanit', 'Titillium Web', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(val, cx + 52, y + rowH / 2 + 2, cellW - 62);
          } else {
          const dInfo = (typeof DRIVER_INFO !== "undefined" && DRIVER_INFO[val]) ? DRIVER_INFO[val] : null;
          const dColor = dInfo ? dInfo.color : "#64748b";
          const avatar = driverAvatarMap[val] || null;

          // 1. รูปนักแข่งขนาดใหญ่ไร้กรอบวงกลม (วางบ่าชิดขอบล่างของการ์ดแถว)
          const imgBoxW = 78;
          const imgBoxH = rowH - 4;
          const imgX = cx + 8;

          if (avatar) {
            const natW = avatar.naturalWidth || avatar.width || imgBoxW;
            const natH = avatar.naturalHeight || avatar.height || imgBoxH;
            const scaleFit = Math.min(imgBoxW / natW, imgBoxH / natH);
            const drawW = natW * scaleFit;
            const drawH = natH * scaleFit;
            const drawX = imgX + (imgBoxW - drawW) / 2;
            const drawY = y + rowH - drawH;
            ctx.drawImage(avatar, drawX, drawY, drawW, drawH);
          } else {
            ctx.font = "800 18px 'Titillium Web', sans-serif";
            ctx.fillStyle = dColor;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText((val || "-").substring(0, 3).toUpperCase(), imgX + imgBoxW / 2, y + rowH / 2);
            ctx.textAlign = "left";
          }

          // 2. เส้นขีดแนวตั้งสีประจำทีมคั่นหน้าระหว่างรูปกับชื่อนักแข่ง
          const barX = imgX + imgBoxW + 8;
          const barW = 5;
          const barH = 44;
          const barY = y + (rowH - barH) / 2;

          ctx.save();
          ctx.shadowColor = dColor;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW, barH, 2.5);
          ctx.fillStyle = dColor;
          ctx.fill();
          ctx.restore();

                    // 3. ชื่อต้น (19px) + นามสกุลตัวหนาพิเศษ (27px) ใหญ่สะใจอ่านง่ายเต็มตา!
          const nameParts = String(val || "-").trim().split(" ");
          const firstName = nameParts.length > 1 ? nameParts[0] : "";
          const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ").toUpperCase() : String(val || "-").toUpperCase();
          const textX = barX + barW + 12;
          const maxTextW = Math.max(90, cellW - (textX - cx) - 10);

          if (firstName) {
            const midY = y + rowH / 2;
            ctx.font = "600 19px 'Inter', 'Kanit', sans-serif";
            ctx.fillStyle = "#cbd5e1";
            ctx.textBaseline = "alphabetic";
            ctx.fillText(firstName, textX, midY - 7, maxTextW);

            ctx.font = "900 29px 'Titillium Web', 'Rajdhani', sans-serif";
            ctx.fillStyle = cIdx === 5 ? "#f3e8ff" : "#ffffff";
            ctx.fillText(lastName, textX, midY + 21, maxTextW);
          } else {
            ctx.font = "900 29px 'Titillium Web', 'Rajdhani', sans-serif";
            ctx.fillStyle = "#ffffff";
            ctx.textBaseline = "middle";
            ctx.fillText(lastName, textX, y + rowH / 2 + 2, maxTextW);
          }
        }

        ctx.restore();
        cx += cellW;
      });
    });

    // 5. วาดแถบสรุปเต็งแชมป์ประจำกลุ่มด้านล่างสุด (Consensus Footer Bar)
    const getTopVote = (voteObj) => {
      let bestName = "-", bestCnt = 0;
      Object.entries(voteObj).forEach(([k, v]) => { if (v > bestCnt) { bestCnt = v; bestName = k; } });
      const pct = rows.length > 0 ? Math.round((bestCnt / rows.length) * 100) : 0;
      return { name: bestName, count: bestCnt, pct: pct };
    };
    const topP1 = getTopVote(p1Votes);
    const topFL = getTopVote(flVotes);

        const footerY = totalH - 64;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, footerY, tableW, 46, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fill();

    ctx.font = "700 17px 'Rajdhani', 'Kanit', sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fbbf24";
    let summaryTxt = `👑 FAVORITE P1: ${topP1.name.toUpperCase()} (${topP1.pct}% • ${topP1.count}/${rows.length})`;
    if (!isSprint && topFL.count > 0) {
      summaryTxt += `     |     ⚡ FAVORITE FASTEST LAP: ${topFL.name.toUpperCase()} (${topFL.pct}% • ${topFL.count}/${rows.length})`;
    }
    ctx.fillText(summaryTxt, padX + 20, footerY + 23);

    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "right";
    ctx.fillText("F1 PREDICTOR " + APP_SEASON + " • OFFICIAL PARC FERMÉ SHEET", totalW - padX - 20, footerY + 23);
    ctx.restore();

    // 6. แสดงภาพตัวอย่างและดาวน์โหลด PNG
    const dataUrl = canvas.toDataURL("image/png");
    const safeFileRace = cleanTitle.replace(/[^a-z0-9]/gi, "_") || raceId;

    const previewEl = document.getElementById("previewImageSrc");
    if (previewEl && imagePreviewModalInstance) {
      previewEl.src = dataUrl;
      imagePreviewModalInstance.show();
    }

    const link = document.createElement("a");
    link.download = `F1_Predictions_${safeFileRace}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast("สร้างโปสเตอร์โพย F1 TV Broadcast สำเร็จ!", "success");
  } catch (err) {
    console.error("Export Image Error:", err);
    showToast("สร้างรูปไม่สำเร็จ: " + err.message, "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = oldHtml;
    }
  }
}
