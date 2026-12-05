// =========================================================
// 3. APPLICATION UI & LOGIC (จัดการหน้าจอ, Modal, Timer, Events)
// =========================================================

let secretClicks = 0; 
let clickTimer = null; 
let adminModalInstance = null; 
let statsModalInstance = null; 
let breakdownModalInstance = null; 
let regModalInstance = null; 
let loginGateModalInstance = null; 
let quickProfileModalInstance = null; 
let imagePreviewModalInstance = null; 
let driverSelectorModalInstance = null;
let currentSelectingSlot = null;
let countdownInterval = null; 
let currentDeadline = null; 
let globalLeaderboard = []; 
let globalPlayers = []; 
let globalRaces = []; 
let lastPendingList = []; 
let currentArchiveMode = 'quali2025';
let isRefreshing = false;
let currentCenterMedia = null;
let currentArchiveMedia = null;
let currentHeroDriver = null;
let isHeroInPredictMode = false;
let playerChartInstance = null;

function showToast(msg, type='success') { 
  const c = document.getElementById('f1ToastContainer'); 
  if(!c) return; 
  const t = document.createElement('div'); 
  t.className = 'f1-toast ' + type; 
  t.innerHTML = (type==='success'?'✅':'⚠️') + ' <span>' + msg + '</span>'; 
  c.appendChild(t); 
  setTimeout(function() { t.remove(); }, 4700); 
}

function triggerHaptic() { 
  if (navigator.vibrate) navigator.vibrate(40); 
}

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function syncOneSignalUser(playerName) {
  if (window.OneSignalDeferred && playerName) {
    window.OneSignalDeferred.push(function(OneSignal) {
      try { OneSignal.login(playerName); } catch (e) {}
    });
  }
}

// ฟังก์ชันเช็คและคืนค่าปุ่ม Radio เฉพาะเมื่ออยู่หน้าทายผลและไม่มี Modal เลือกนักแข่งเปิดอยู่
function updateRadioButtonVisibility() {
  const predTab = document.getElementById('tab-pred');
  const radioBtn = document.getElementById('btnTeamRadio');
  const driverModalEl = document.getElementById('driverSelectorModal');
  const heroModalEl = document.getElementById('driverHeroModal');

  if (!radioBtn) return;

  const isPredTabActive = predTab && predTab.style.display !== 'none';
  const isDriverModalOpen = driverModalEl && driverModalEl.classList.contains('show');
  const isHeroModalOpen = heroModalEl && heroModalEl.classList.contains('show');

  if (isPredTabActive && !isDriverModalOpen && !isHeroModalOpen) {
    radioBtn.style.setProperty('display', 'flex', 'important');
  } else {
    radioBtn.style.setProperty('display', 'none', 'important');
  }
}

window.onload = function() {
  adminModalInstance = new bootstrap.Modal(document.getElementById('adminModal')); 
  statsModalInstance = new bootstrap.Modal(document.getElementById('statsModal')); 
  breakdownModalInstance = new bootstrap.Modal(document.getElementById('breakdownModal')); 
  regModalInstance = new bootstrap.Modal(document.getElementById('regModal')); 
  loginGateModalInstance = new bootstrap.Modal(document.getElementById('loginGateModal')); 
  const qpEl = document.getElementById('quickProfileModal');
  if (qpEl) quickProfileModalInstance = new bootstrap.Modal(qpEl); 
  imagePreviewModalInstance = new bootstrap.Modal(document.getElementById('imagePreviewModal'));

  const driverModalEl = document.getElementById('driverSelectorModal');
  if (driverModalEl) {
    driverSelectorModalInstance = new bootstrap.Modal(driverModalEl);
    driverModalEl.addEventListener('hidden.bs.modal', function () {
      setTimeout(updateRadioButtonVisibility, 200);
    });
  }

    const heroModalEl = document.getElementById('driverHeroModal');
  if (heroModalEl) {
    window.driverHeroModalInstance = new bootstrap.Modal(heroModalEl);

    // ดัน z-index ให้ Hero Modal ซ้อนทับตารางเลือกนักแข่งทันทีแบบ Zero-Lag ไม่ต้องรอพับเก็บ
    heroModalEl.addEventListener('show.bs.modal', function () {
      heroModalEl.style.setProperty('z-index', '1075', 'important');
      setTimeout(function () {
        const backdrops = document.querySelectorAll('.modal-backdrop');
        if (backdrops.length > 1) {
          backdrops[backdrops.length - 1].style.setProperty('z-index', '1070', 'important');
        }
      }, 10);
    });

    heroModalEl.addEventListener('hidden.bs.modal', function () {
      if (driverModalEl && driverModalEl.classList.contains('show')) {
        document.body.classList.add('modal-open');
        refreshDriverGridBadges();
      }
      setTimeout(updateRadioButtonVisibility, 200);
    });
  }

  const optHtml = '<option value="" disabled selected>-- เลือกนักแข่ง --</option>' + DRIVERS.map(function(d) { return '<option value="' + d + '">' + d + '</option>'; }).join('');
  document.querySelectorAll('.driver-opt').forEach(function(el) { el.innerHTML = optHtml; });

  initHeroHybridShowcaseUI();
  initRegTeamLogoPicker();
  buildDriverGrid();
  loadData();
  loadLatestNews();
  loadDriverStatsAPI();
  updateRadioButtonVisibility();

  // แจ้งเตือนเมื่อสัญญาณอินเทอร์เน็ตมีการเปลี่ยนแปลง
  window.addEventListener('offline', function() { showToast('สัญญาณสื่อสารขาดหาย (OFFLINE)', 'error'); });
  window.addEventListener('online', function() { showToast('เชื่อมต่อสัญญาณอีกครั้ง (ONLINE)', 'success'); });

  // 🎯 ดันแถบเมนูให้อยู่เหนือ Modal เฉพาะตอนเปิดดูตารางเวลา
  const wtModalEl = document.getElementById('weekendTimetableModal');
  if (wtModalEl) {
    wtModalEl.addEventListener('show.bs.modal', function() {
      const nav = document.querySelector('.f1-nav-tabs');
      if (nav) nav.style.setProperty('z-index', '1060', 'important'); // ดันเมนูขึ้นมาทับกระจกดำ
    });
    wtModalEl.addEventListener('hidden.bs.modal', function() {
      const nav = document.querySelector('.f1-nav-tabs');
      if (nav) nav.style.setProperty('z-index', '1050', 'important'); // คืนค่าเดิมเมื่อปิด
    });
  }
};

function buildDriverGrid() {
  const container = document.getElementById('driverGridContainer');
  if (!container) return;
  let html = '';
  DRIVERS.forEach(function(name) {
    const info = DRIVER_INFO[name] || { team: "F1", color: "#888888", img: DEFAULT_DRIVER_IMG };
    const safeName = name.replace(/'/g, "\\'");
    
    const logoUrl = TEAM_LOGOS[info.team] ? getDriveDirectLink(TEAM_LOGOS[info.team]) : '';
    const logoHtml = logoUrl ? '<img src="' + logoUrl + '" class="driver-pick-team-logo" alt="">' : '';

    html += '<div class="driver-pick-btn" data-drivername="' + name.replace(/"/g, '&quot;') + '" style="--team-color: ' + info.color + '" onclick="previewDriverBeforeSelect(\'' + safeName + '\')">' +
              '<div class="driver-pick-badges"></div>' +
              '<div class="driver-pick-name">' + name + '</div>' +
              '<div class="driver-pick-team">' + info.team + logoHtml + '</div>' +
              '<img src="' + getDriveDirectLink(info.img) + '" class="driver-pick-img" alt="' + name + '">' +
            '</div>';
  });
  container.innerHTML = html;
}

let pairedSprintRaceId = null; // เก็บรหัสสนาม Sprint ที่จับคู่กับสนาม Main ในสัปดาห์เดียวกัน

// สร้างกล่องเลือกนักแข่ง Sprint P1-P4 แทรกเหนือกล่อง Main Race อัตโนมัติ (ไม่ต้องแก้ index.html)
function ensureSprintComboDOM() {
  if (document.getElementById('sprintComboWrapper')) return;
  const cardPos1 = document.getElementById('card-pos1');
  if (!cardPos1) return;

  // หาจุดแทรกเหนือการ์ด P1 ของ Main Race
  const mainGridParent = cardPos1.closest('.row') || cardPos1.parentElement;
  if (!mainGridParent || !mainGridParent.parentNode) return;

  const sprintWrap = document.createElement('div');
  sprintWrap.id = 'sprintComboWrapper';
  sprintWrap.style.display = 'none';
  sprintWrap.className = 'mb-3';

  let cardsHtml = '';
  const spMeta = [
    { id: 'spPos1', lbl: 'SPRINT P1', badgeBg: '#f59e0b', txtColor: '#000' },
    { id: 'spPos2', lbl: 'SPRINT P2', badgeBg: '#cbd5e1', txtColor: '#000' },
    { id: 'spPos3', lbl: 'SPRINT P3', badgeBg: '#fb923c', txtColor: '#000' },
    { id: 'spPos4', lbl: 'SPRINT P4', badgeBg: '#334155', txtColor: '#fff' }
  ];

  spMeta.forEach(function(m) {
    // คัดลอกโครงสร้างการ์ดต้นฉบับจาก card-pos1 เพื่อให้ดีไซน์เหมือนกัน 100%
    const clone = cardPos1.cloneNode(true);
    clone.id = 'card-' + m.id;
    clone.classList.remove('filled');
    clone.setAttribute('onclick', "openDriverSelector('" + m.id + "')");

    const sel = clone.querySelector('select');
    if (sel) sel.remove();

    const nameEl = clone.querySelector('#name-pos1');
    if (nameEl) { nameEl.id = 'name-' + m.id; nameEl.innerText = ''; }
    const teamEl = clone.querySelector('#team-pos1');
    if (teamEl) { teamEl.id = 'team-' + m.id; teamEl.innerText = ''; }
    const imgEl = clone.querySelector('#img-pos1');
    if (imgEl) { imgEl.id = 'img-' + m.id; imgEl.src = ''; }
    const wmEl = clone.querySelector('#watermark-pos1');
    if (wmEl) { wmEl.id = 'watermark-' + m.id; wmEl.src = ''; }

    const emptySt = clone.querySelector('.slot-empty-state');
    const filledSt = clone.querySelector('.slot-filled-state');
    if (emptySt) emptySt.classList.remove('d-none');
    if (filledSt) filledSt.classList.add('d-none');

    // เปลี่ยนป้ายกำกับบนการ์ดเป็น SPRINT P1..P4
    clone.querySelectorAll('.slot-pos-badge, .pos-tag, .badge').forEach(function(b) {
      if (/P1|1ST/i.test(b.textContent)) {
        b.textContent = m.lbl;
        b.style.background = m.badgeBg;
        b.style.color = m.txtColor;
      }
    });

    const colWrap = document.createElement('div');
    colWrap.className = cardPos1.parentElement !== mainGridParent ? cardPos1.parentElement.className : 'col-6 mb-2';
    colWrap.appendChild(clone);
    cardsHtml += colWrap.outerHTML + '<input type="hidden" id="' + m.id + '" value="">';
  });

  sprintWrap.innerHTML =
    '<div class="d-flex justify-content-between align-items-center mb-2 px-1">' +
      '<span class="fw-bold f1-font text-info" style="font-size:0.9rem; letter-spacing:0.8px;"><i class="fa-solid fa-bolt me-1"></i>PART 1: SPRINT RACE (P1 - P4)</span>' +
      '<span class="badge bg-info text-dark" style="font-size:0.68rem;">SPRINT</span>' +
    '</div>' +
    '<div class="' + (mainGridParent.className || 'row g-2') + '">' + cardsHtml + '</div>' +
    '<hr class="border-secondary my-3 opacity-25">' +
    '<div class="d-flex justify-content-between align-items-center mb-2 px-1">' +
      '<span class="fw-bold f1-font text-warning" style="font-size:0.9rem; letter-spacing:0.8px;"><i class="fa-solid fa-flag-checkered me-1"></i>PART 2: MAIN GRAND PRIX</span>' +
      '<button type="button" class="btn btn-xs btn-outline-warning py-0 px-2" style="font-size:0.72rem; border-radius:20px;" onclick="copySprintToMainPicks()">' +
        '<i class="fa-regular fa-copy me-1"></i>ใช้ P1-P4 เดียวกับ Sprint' +
      '</button>' +
    '</div>';

  mainGridParent.parentNode.insertBefore(sprintWrap, mainGridParent);
}

function copySprintToMainPicks() {
  triggerHaptic();
  const pairs = [['spPos1', 'pos1'], ['spPos2', 'pos2'], ['spPos3', 'pos3'], ['spPos4', 'pos4']];
  let copied = 0;
  pairs.forEach(function(pair) {
    const val = document.getElementById(pair[0]) ? document.getElementById(pair[0]).value : '';
    if (val) {
      const dst = document.getElementById(pair[1]);
      if (dst) dst.value = val;
      updateCardUI(pair[1], val);
      copied++;
    }
  });
  refreshDriverGridBadges();
  if (copied > 0) showToast('คัดลอก P1-P4 จาก Sprint ลง Main Race แล้ว! (อย่าลืมเลือก Fastest Lap)', 'success');
  else showToast('กรุณาเลือกนักแข่งฝั่ง Sprint ก่อนครับ', 'error');
}

function getActiveSlotSequence() {
  if (pairedSprintRaceId) {
    return ['spPos1', 'spPos2', 'spPos3', 'spPos4', 'pos1', 'pos2', 'pos3', 'pos4', 'posFL'];
  }
  const flWrapper = document.getElementById('flWrapper');
  const isSprintOnly = flWrapper && flWrapper.style.display === 'none';
  return isSprintOnly ? ['pos1', 'pos2', 'pos3', 'pos4'] : ['pos1', 'pos2', 'pos3', 'pos4', 'posFL'];
}

function refreshDriverGridBadges() {
  document.querySelectorAll('.driver-pick-btn').forEach(function(btn) {
    btn.classList.remove('already-selected');
    const badgeContainer = btn.querySelector('.driver-pick-badges');
    if (badgeContainer) badgeContainer.innerHTML = '';
  });

  const isSelectingSprint = currentSelectingSlot && currentSelectingSlot.indexOf('spPos') === 0;
  const currentPicks = isSelectingSprint ? {
    'p1': document.getElementById('spPos1') ? document.getElementById('spPos1').value : '',
    'p2': document.getElementById('spPos2') ? document.getElementById('spPos2').value : '',
    'p3': document.getElementById('spPos3') ? document.getElementById('spPos3').value : '',
    'p4': document.getElementById('spPos4') ? document.getElementById('spPos4').value : ''
  } : {
    'p1': document.getElementById('pos1') ? document.getElementById('pos1').value : '',
    'p2': document.getElementById('pos2') ? document.getElementById('pos2').value : '',
    'p3': document.getElementById('pos3') ? document.getElementById('pos3').value : '',
    'p4': document.getElementById('pos4') ? document.getElementById('pos4').value : '',
    'pfl': document.getElementById('posFL') ? document.getElementById('posFL').value : ''
  };
  const posLabels = isSelectingSprint
    ? { 'p1': 'SP1', 'p2': 'SP2', 'p3': 'SP3', 'p4': 'SP4' }
    : { 'p1': 'P1', 'p2': 'P2', 'p3': 'P3', 'p4': 'P4', 'pfl': 'FL' };

  Object.keys(currentPicks).forEach(function(pos) {
    const driverName = currentPicks[pos];
    if (driverName) {
      const btn = document.querySelector('.driver-pick-btn[data-drivername="' + driverName.replace(/"/g, '\\"') + '"]');
      if (btn) {
        btn.classList.add('already-selected');
        const badgeContainer = btn.querySelector('.driver-pick-badges');
        if (badgeContainer) {
          badgeContainer.innerHTML += '<span class="pick-badge ' + pos + '">' + posLabels[pos] + '</span>';
        }
      }
    }
  });
}

function updateSelectorHeaderTitle(slotId) {
  const titles = { 
    'spPos1': '⚡ SPRINT P1 (อันดับที่ 1)',
    'spPos2': '⚡ SPRINT P2 (อันดับที่ 2)',
    'spPos3': '⚡ SPRINT P3 (อันดับที่ 3)',
    'spPos4': '⚡ SPRINT P4 (อันดับที่ 4)',
    'pos1': (pairedSprintRaceId ? '🏁 MAIN ' : '') + 'P1 (อันดับที่ 1)', 
    'pos2': (pairedSprintRaceId ? '🏁 MAIN ' : '') + 'P2 (อันดับที่ 2)', 
    'pos3': (pairedSprintRaceId ? '🏁 MAIN ' : '') + 'P3 (อันดับที่ 3)', 
    'pos4': (pairedSprintRaceId ? '🏁 MAIN ' : '') + 'P4 (อันดับที่ 4)', 
    'posFL': 'Fastest Lap' 
  };
  const titleEl = document.getElementById('driverSelectorTitle');
  if (titleEl) {
    titleEl.innerHTML = '<i class="fa-solid fa-helmet-safety text-danger me-2"></i>เลือกนักแข่งสำหรับ ' + (titles[slotId] || '');
  }
}

function openDriverSelector(slotId) {
  triggerHaptic();
  currentSelectingSlot = slotId;

  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) {
    radioBtn.style.setProperty('display', 'none', 'important');
  }

  updateSelectorHeaderTitle(slotId);
  refreshDriverGridBadges();

  const driverModalEl = document.getElementById('driverSelectorModal');
  if (driverSelectorModalInstance && driverModalEl && !driverModalEl.classList.contains('show')) {
    driverSelectorModalInstance.show();
  }
}

function confirmSelectDriver(driverName, skipAssignCurrent) {
  triggerHaptic();
  if (!currentSelectingSlot) return;

  if (!skipAssignCurrent) {
    const selectEl = document.getElementById(currentSelectingSlot);
    if (selectEl) selectEl.value = driverName;
    updateCardUI(currentSelectingSlot, driverName);
  }

    const slotSequence = getActiveSlotSequence();
  const currentIndex = slotSequence.indexOf(currentSelectingSlot);

  // วิ่งหาช่องถัดไปที่ยังว่างอยู่ (ถ้าบางช่องถูกกดเหมาไปแล้วจะข้ามให้อัตโนมัติ)
  let nextSlot = null;
  for (let i = currentIndex + 1; i < slotSequence.length; i++) {
    const el = document.getElementById(slotSequence[i]);
    if (el && !el.value) {
      nextSlot = slotSequence[i];
      break;
    }
  }
  if (!nextSlot) {
    for (let i = 0; i < currentIndex; i++) {
      const el = document.getElementById(slotSequence[i]);
      if (el && !el.value) {
        nextSlot = slotSequence[i];
        break;
      }
    }
  }

  refreshDriverGridBadges();

    if (nextSlot) {
    currentSelectingSlot = nextSlot;
    updateSelectorHeaderTitle(nextSlot);
    const heroModalEl = document.getElementById('driverHeroModal');
    const isHeroOpen = heroModalEl && heroModalEl.classList.contains('show');
    const driverModalEl = document.getElementById('driverSelectorModal');
    if (!isHeroOpen && driverSelectorModalInstance && driverModalEl && !driverModalEl.classList.contains('show')) {
      driverSelectorModalInstance.show();
    }
  } else {
    currentSelectingSlot = null;
    if (driverSelectorModalInstance) {
      driverSelectorModalInstance.hide();
    }
    setTimeout(updateRadioButtonVisibility, 250);
  }
  return nextSlot;
}

function updateCardUI(slotId, driverName) {
  const card = document.getElementById('card-' + slotId);
  if (!card) return;
  const emptyState = card.querySelector('.slot-empty-state');
  const filledState = card.querySelector('.slot-filled-state');

  if (!driverName) {
    card.classList.remove('filled');
    emptyState.classList.remove('d-none');
    filledState.classList.add('d-none');
    return;
  }

  const info = DRIVER_INFO[driverName] || { team: "F1", color: "#e10600", img: DEFAULT_DRIVER_IMG };
  card.classList.add('filled');
  card.style.setProperty('--team-color', info.color);

  document.getElementById('name-' + slotId).innerText = driverName;
  document.getElementById('team-' + slotId).innerText = info.team;
  document.getElementById('img-' + slotId).src = getDriveDirectLink(info.img);

  const watermarkEl = document.getElementById('watermark-' + slotId);
  if (watermarkEl) {
    watermarkEl.src = getDriveDirectLink(TEAM_LOGOS[info.team] || "");
  }

  emptyState.classList.add('d-none');
  filledState.classList.remove('d-none');
}

function registerSecretClick() { 
  triggerHaptic(); 
  secretClicks++; 
  clearTimeout(clickTimer); 
  if (secretClicks >= 5) { 
    secretClicks = 0; 
    openAdminModal(); 
  } else { 
    clickTimer = setTimeout(function() { secretClicks = 0; }, 2000); 
  } 
}

function openAdminModal() { adminModalInstance.show(); } 
function openRegisterModal() { regModalInstance.show(); } 
function openLoginGateModal() { loginGateModalInstance.show(); }

function getDriveDirectLink(url) {
  if (!url) return "";
  const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return 'https://lh3.googleusercontent.com/d/' + match[1];
  }
  return url; 
}

function openMediaPreview(type) { 
  triggerHaptic(); 
  if (!currentCenterMedia || !currentCenterMedia[type]) { 
    showToast('ไม่มีรูป', 'error'); 
    return; 
  } 
  document.getElementById('previewImageSrc').src = getDriveDirectLink(currentCenterMedia[type]); 
  imagePreviewModalInstance.show(); 
}

function openMediaPreview2025(type) { 
  triggerHaptic(); 
  if (!currentArchiveMedia || !currentArchiveMedia[type]) { 
    showToast('ไม่มีรูปปีก่อน', 'error'); 
    return; 
  } 
  document.getElementById('previewImageSrc').src = getDriveDirectLink(currentArchiveMedia[type]); 
  imagePreviewModalInstance.show(); 
}

const imgPreviewEl = document.getElementById('imagePreviewModal');
if (imgPreviewEl) {
  imgPreviewEl.addEventListener('hidden.bs.modal', function () { 
    document.getElementById('previewImageSrc').src = ''; 
  });
}

function previewTrackImageById(imgId) {
  triggerHaptic();
  const el = document.getElementById(imgId);
  if (!el || !el.src) return;
  document.getElementById('previewImageSrc').src = el.src;
  imagePreviewModalInstance.show();
}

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

function switchToRegisterFromLogin() { loginGateModalInstance.hide(); regModalInstance.show(); }

function confirmLoginGate() { 
  triggerHaptic(); 
  const selected = document.getElementById('loginPlayerSelect').value; 
  const pinEl = document.getElementById('loginPin');
  const pin = pinEl ? pinEl.value : "";

  if (!selected) { showToast('กรุณาเลือกชื่อก่อน', 'error'); return; } 
  if (pinEl && (!pin || pin.length !== 4)) { showToast('กรุณากรอก PIN 4 หลัก', 'error'); return; }

  const btn = document.querySelector('#loginGateModal .btn-race');
  const oldText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>ตรวจสอบ...';

  callGAS("loginPlayer", { playerName: selected, pin: pin }).then(function(res) {
    btn.disabled = false; 
    btn.innerHTML = oldText;
    if (res.success) {
      localStorage.setItem('f1_player_name', selected); 
      localStorage.setItem('f1_player_pin', pin); 
      syncOneSignalUser(selected);
      if (pinEl) pinEl.value = '';
      updateUserSessionUI(); 
      loginGateModalInstance.hide(); 
      onRaceChange(); 
      showToast('เข้าสู่ระบบสำเร็จ!', 'success'); 
    } else {
      showToast(res.msg, 'error');
    }
  }).catch(function(err) {
    btn.disabled = false; 
    btn.innerHTML = oldText;
    showToast('Error: ' + err, 'error');
  });
}

function showTab(tabId, el) { 
  triggerHaptic(); 

  // 🎯 ปิด Modal ทั้งหมดที่เปิดอยู่ เมื่อกดเปลี่ยนแท็บที่เมนูด้านล่าง
  const openModals = document.querySelectorAll('.modal.show');
  openModals.forEach(modalEl => {
    const modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (modalInstance) modalInstance.hide();
  });

  document.querySelectorAll('.tab-pane-custom').forEach(function(p) { p.style.display = 'none'; }); 
  document.querySelectorAll('.f1-nav-link').forEach(function(l) { l.classList.remove('active'); }); 
  document.getElementById(tabId).style.display = 'block'; 
  el.classList.add('active'); 

  // แสดงโซนหัวหน้าแรกสไตล์ BoxBox เฉพาะเมื่ออยู่ที่แท็บแรก (STANDINGS) เท่านั้น
  const bbHeader = document.getElementById('boxboxHomeSections');
  if (bbHeader) {
    bbHeader.style.display = (tabId === 'tab-lb') ? 'block' : 'none';
  } 

    // 🎯 ควบคุมการแสดงผลปุ่ม Radio + เตรียมข้อมูลกราฟ 7 สนามล่วงหน้าแบบไม่แย่งคิว API
  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) {
    if (tabId === 'tab-pred') {
      radioBtn.style.setProperty('display', 'flex', 'important');
      if (typeof loadRecent7RacesHistory === 'function' && !recent7RacesCache && !recent7RacesPromise) {
        setTimeout(function() { loadRecent7RacesHistory(); }, 400);
      }
    } else {
      radioBtn.style.setProperty('display', 'none', 'important');
      closeTeamRadio();
    }
  }

  // 🚀 [ใหม่] เลื่อนหน้าจอไปที่สนาม NEXT อัตโนมัติเมื่อกดแท็บ SCHEDULE
  // (หมายเหตุ: ถ้า ID แท็บตารางเวลาของคุณไม่ใช่ 'tab-schedule' ให้แก้ชื่อให้ตรงนะครับ)
    if (tabId === 'tab-schedule') { 
    setTimeout(function() {
      const scheduleContainer = document.getElementById(tabId);
      if (scheduleContainer) {
        const elements = scheduleContainer.querySelectorAll('*');
        for (let i = 0; i < elements.length; i++) {
          const badgeTxt = elements[i].textContent.trim();
          if (badgeTxt === 'LIVE' || badgeTxt === 'NEXT') {
            elements[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
            break;
          }
        }
      }
    }, 150);
  }
}
function forceRefreshData() { 
  if (isRefreshing) return;
  isRefreshing = true;
  triggerHaptic();
  
  const refreshBtns = document.querySelectorAll('.fa-rotate');
  refreshBtns.forEach(btn => btn.classList.add('fa-spin'));
  
  showToast('กำลังซิงค์ข้อมูลล่าสุด...', 'success');

  callGAS("getInitData").then(function(data) {
    isRefreshing = false; 
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    if(!data) return;
    
    localStorage.setItem('f1_cached_data', JSON.stringify(data));
    renderUI(data);
    showToast('อัปเดตข้อมูลเรียบร้อย!', 'success');
  }).catch(function(err) { 
    isRefreshing = false; 
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    showToast('Error: ' + err, 'error'); 
  });
}

function renderUI(data) {
  globalLeaderboard = data.leaderboard || []; 
  globalPlayers = data.players || []; 
  globalRaces = data.races || [];

  const pGate = document.getElementById('loginPlayerSelect');
  if(pGate) pGate.innerHTML = '<option value="" disabled selected>-- เลือกชื่อ --</option>' + globalPlayers.map(function(p) { return '<option value="' + p + '">' + p + '</option>'; }).join('');

  const savedPlayer = localStorage.getItem('f1_player_name');
  if (!savedPlayer || !globalPlayers.includes(savedPlayer)) { 
    const loginEl = document.getElementById('loginGateModal');
    if(loginGateModalInstance && loginEl && !loginEl.classList.contains('show')) loginGateModalInstance.show(); 
  } else { 
    if(pGate) pGate.value = savedPlayer; 
  }
  updateUserSessionUI();

    const openRaces = globalRaces.filter(function(r) { return r.status === 'OPEN'; });
  const selRace = document.getElementById('selRace');
  
  if (selRace) {
    const currentSelected = selRace.value;
    // จับคู่สนาม Rxx-SPRINT เข้ากับ Rxx-MAIN ของรอบเดียวกันเพื่อไม่ต้องเลือกสนามแยก 2 ครั้ง
    const sprintMapByPrefix = {};
    openRaces.forEach(function(r) {
      if (r.type === 'Sprint' || /-SPRINT$/i.test(r.id)) {
        const prefix = r.id.replace(/-SPRINT$/i, '');
        sprintMapByPrefix[prefix] = r;
      }
    });

    const mergedOpenRaces = [];
    openRaces.forEach(function(r) {
      const isSp = (r.type === 'Sprint' || /-SPRINT$/i.test(r.id));
      const prefix = r.id.replace(/-(MAIN|SPRINT)$/i, '');
      const hasMainOpen = openRaces.some(function(m) {
        return m.id !== r.id && m.id.replace(/-(MAIN|SPRINT)$/i, '') === prefix && (m.type === 'Main' || /-MAIN$/i.test(m.id));
      });
      // ถ้ามี Main Race ของสนามเดียวกันเปิดอยู่แล้ว ให้ซ่อนแถว Sprint ออกจาก Dropdown แล้วผูกไว้ใน Main แทน
      if (isSp && hasMainOpen) return;

      const pairedSp = (!isSp && sprintMapByPrefix[prefix]) ? sprintMapByPrefix[prefix] : null;
      // ใช้เวลาปิดรับที่เร็วกว่าเป็นตัวนับถอยหลังหลัก (เช่น เวลาปิดรับ Sprint)
      let effectiveDl = r.deadline || '';
      if (pairedSp && pairedSp.deadline) {
        const dMain = parseThaiDeadline(r.deadline);
        const dSp = parseThaiDeadline(pairedSp.deadline);
        if (dSp && (!dMain || dSp < dMain)) effectiveDl = pairedSp.deadline;
      }
      const cleanLabel = pairedSp
        ? ('🟢 ⚡ ' + r.name.replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '').trim() + ' (Sprint + Main Race)')
        : ('🟢 ' + r.name);

      mergedOpenRaces.push({
        id: r.id,
        type: r.type,
        deadline: effectiveDl,
        sprintId: pairedSp ? pairedSp.id : '',
        label: cleanLabel
      });
    });

    selRace.innerHTML = '<option value="" disabled selected>-- เลือกสนาม --</option>' +
      mergedOpenRaces.map(function(item) {
        return '<option value="' + item.id + '" data-type="' + item.type + '" data-dl="' + item.deadline + '" data-sprint-id="' + item.sprintId + '">' + item.label + '</option>';
      }).join('');
    
        if (currentSelected && mergedOpenRaces.some(function(r) { return r.id === currentSelected; })) {
      selRace.value = currentSelected;
    } else if (!currentSelected && mergedOpenRaces.length === 1) {
      selRace.value = mergedOpenRaces[0].id;
      setTimeout(onRaceChange, 100); 
    }
  }

  const allRaceOpts = '<option value="" disabled selected>-- เลือกสนาม --</option>' + globalRaces.map(function(r) { return '<option value="' + r.id + '" data-type="' + r.type + '">' + (r.status === 'OPEN' ? '🔴' : (r.status === 'CALCULATED' ? '🏁' : '⚡')) + ' ' + r.name + '</option>'; }).join('');

  ['selCommRace','adminRace','adRaceDead','adRaceCheck','adMediaRace','selCenterRace','sel2025Race', 'selFinishedRace'].forEach(function(id) { let el = document.getElementById(id); if(el) el.innerHTML = allRaceOpts; });

  if (globalRaces.length > 0) { document.getElementById('adMediaRace').value = globalRaces[0].id; onAdminMediaRaceChange(); }
  if (openRaces.length > 0) { document.getElementById('selCenterRace').value = openRaces[0].id; document.getElementById('sel2025Race').value = openRaces[0].id; onCenterRaceChange(); on2025RaceChange(); }

  const lbContainer = document.getElementById('lbListContainer'); 
  const podiumContainer = document.getElementById('podiumContainer');

  if (!globalLeaderboard || globalLeaderboard.length === 0) {
    if (podiumContainer) podiumContainer.innerHTML = ''; 
    if (lbContainer) lbContainer.innerHTML = '<div class="text-center text-muted py-3">ยังไม่มีคะแนนสะสม</div>';
  } else {
    let podiumHtml = '<div class="premium-podium-container">'; 
    const top1 = globalLeaderboard[0];
    const top2 = globalLeaderboard[1];
    const top3 = globalLeaderboard[2];
    const rest = globalLeaderboard.slice(3);

    if (top1) {
      const team = top1[4] || "F1";
      const teamColor = TEAM_COLORS[team] || "#555555";
      const logoUrl = TEAM_LOGOS[team] || ""; 
      const carUrl = TEAM_CARS[team] || "";
      const teamIcon = logoUrl ? '<img src="' + getDriveDirectLink(logoUrl) + '" class="team-logo-small" alt="">' : '';
      const carImg = carUrl ? '<img src="' + getDriveDirectLink(carUrl) + '" alt="">' : '';

      podiumHtml += '<div class="premium-card king" style="--team-color: ' + teamColor + '; --border-color: #ffb703;" onclick="showPlayerStats(decodeURIComponent(\'' + encodeURIComponent(String(top1[1])) + '\'))">' +
                      '<div class="bg-glow"></div>' +
                      '<img src="' + getDriveDirectLink(logoUrl) + '" class="watermark-logo" alt="">' +
                      '<div class="card-header">' +
                        '<div class="rank-badge rank-1"><i class="fa-solid fa-crown me-1"></i>1</div>' +
                        '<div class="pts-display">' + top1[2] + ' <span class="pts-label">PTS</span></div>' +
                      '</div>' +
                      '<div class="car-showcase">' + carImg + '</div>' +
                      '<div class="card-footer">' +
                        '<div class="player-name">' + top1[1] + '</div>' +
                        teamIcon +
                      '</div>' +
                    '</div>';
    }

    if (top2 || top3) {
      podiumHtml += '<div class="princes-row">';
      [top2, top3].forEach(function(p, idx) {
        if(!p) return;
        const rank = idx + 2; 
        const team = p[4] || "F1";
        const teamColor = TEAM_COLORS[team] || "#555555";
        const logoUrl = TEAM_LOGOS[team] || ""; 
        const carUrl = TEAM_CARS[team] || "";
        const teamIcon = logoUrl ? '<img src="' + getDriveDirectLink(logoUrl) + '" class="team-logo-small" alt="">' : '';
        const carImg = carUrl ? '<img src="' + getDriveDirectLink(carUrl) + '" alt="">' : '';
        const borderColor = rank === 2 ? '#cbd5e1' : '#d97706';

        podiumHtml += '<div class="premium-card prince" style="--team-color: ' + teamColor + '; --border-color: ' + borderColor + ';" onclick="showPlayerStats(decodeURIComponent(\'' + encodeURIComponent(String(p[1])) + '\'))">' +
                        '<div class="bg-glow"></div>' +
                        '<img src="' + getDriveDirectLink(logoUrl) + '" class="watermark-logo" alt="">' +
                        '<div class="card-header">' +
                          '<div class="rank-badge rank-' + rank + '">' + rank + '</div>' +
                          '<div class="pts-display">' + p[2] + ' <span class="pts-label">PTS</span></div>' +
                        '</div>' +
                        '<div class="car-showcase">' + carImg + '</div>' +
                        '<div class="card-footer">' +
                          '<div class="player-name">' + p[1] + '</div>' +
                          teamIcon +
                        '</div>' +
                      '</div>';
      });
      podiumHtml += '</div>';
    }

    podiumHtml += '</div>';

    if(podiumContainer) podiumContainer.innerHTML = podiumHtml;

    if(lbContainer) {
      lbContainer.innerHTML = rest.map(function(row) {
        const rank = row[0];
        const name = row[1];
        const totalPts = row[2];
        const lastPts = Number(row[3]) || 0;
        const team = row[4] || "F1";

        const teamColor = TEAM_COLORS[team] || "#555555";
        const logoUrl = TEAM_LOGOS[team] || "";
        const carUrl = TEAM_CARS[team] || "";

        const gainBadge = lastPts > 0 ? '<div class="pts-gain-badge">+' + lastPts + '</div>' : '';

        return '<div class="player-list-card" style="--team-color: ' + teamColor + ';" onclick="showPlayerStats(decodeURIComponent(\'' + encodeURIComponent(String(name)) + '\'))">' +
                 '<img src="' + getDriveDirectLink(logoUrl) + '" class="player-list-watermark" alt="">' +
                 (carUrl ? '<img src="' + getDriveDirectLink(carUrl) + '" class="player-list-car-img" alt="Car">' : '') +
                 '<div class="player-list-content">' +
                   '<div class="player-list-left">' +
                     '<div class="player-list-rank">' + rank + '</div>' +
                     '<div class="player-list-name">' + name + '</div>' +
                   '</div>' +
                   '<div class="player-list-right">' +
                     gainBadge +
                     '<div class="player-list-total">' + totalPts + ' <span class="pts-lbl">PTS</span></div>' +
                   '</div>' +
                 '</div>' +
               '</div>';
      }).join('');
    }
  }

    const calcRaces = globalRaces.filter(function(r) {
    return String(r.status || '').trim().toUpperCase() === 'CALCULATED';
  });
  const finishedSelect = document.getElementById('selFinishedRace');
  if (finishedSelect) {
    const prevVal = finishedSelect.value;
    if (calcRaces.length === 0) {
      finishedSelect.innerHTML = '<option value="" disabled selected>-- ยังไม่มีสนามที่สรุปผล --</option>';
      finishedSelect.disabled = true;
    } else {
      finishedSelect.disabled = false;
      // เรียงเอาสนามล่าสุดที่เพิ่งคิดคะแนนเสร็จขึ้นบนสุดให้กดดูง่ายๆ
      const reversedCalc = calcRaces.slice().reverse();
      finishedSelect.innerHTML = reversedCalc.map(function(r) {
        return '<option value="' + r.id + '">🏁 ' + r.name + '</option>';
      }).join('');
      if (prevVal && reversedCalc.some(function(r) { return r.id === prevVal; })) {
        finishedSelect.value = prevVal;
      } else {
        finishedSelect.value = reversedCalc[0].id;
      }
    }
  }

    // เรียกใช้ฟังก์ชันวาดหน้าปฏิทิน และอัปเดตโซนแทร็กตัว S + วงแหวนฤดูกาลหน้าแรก
  renderScheduleTab();
  if (typeof updateBoxBoxTrackAndSeasonZone === 'function') {
    updateBoxBoxTrackAndSeasonZone();
  }
}

function loadData(ignoreCache = false) {
  if (!ignoreCache) {
    const cachedStr = localStorage.getItem('f1_cached_data');
    if (cachedStr) {
      try {
        const cachedData = JSON.parse(cachedStr);
        renderUI(cachedData);
        document.getElementById('globalLoader').classList.add('hidden');
      } catch(e) {}
    } else {
      document.getElementById('globalLoader').classList.remove('hidden');
    }
  }

  callGAS("getInitData").then(function(data) {
    isRefreshing = false; 
    if(!data) return;
    localStorage.setItem('f1_cached_data', JSON.stringify(data));
    renderUI(data);
    document.getElementById('globalLoader').classList.add('hidden');
  }).catch(function(err) { 
    isRefreshing = false; 
    showToast('Error: ' + err, 'error'); 
    document.getElementById('globalLoader').classList.add('hidden'); 
  });
}

function handleCheckFinishedRace() { 
  triggerHaptic(); 
  const raceId = document.getElementById('selFinishedRace').value; 
  if (!raceId) { showToast('กรุณาเลือกสนามก่อน', 'error'); return; } 
  openBreakdownModal(raceId); 
}

function updateUserSessionUI() {
  const player = localStorage.getItem('f1_player_name');
  const formDisplay = document.getElementById('formPlayerDisplay');
  const bannerEl = document.getElementById('userScoreBanner');

  const avatarBtn = document.getElementById('bbAvatarBtn');
  const avatarLogo = document.getElementById('bbAvatarTeamLogo');
  const avatarFallback = document.getElementById('bbAvatarFallbackIcon');

  if (!player) { 
    document.getElementById('myPlayerName').innerText = '--'; 
    document.getElementById('myCurrentRank').innerText = '-'; 
    document.getElementById('myTotalScore').innerText = '0'; 
    if (formDisplay) formDisplay.innerText = '-';
    if (bannerEl) bannerEl.style.removeProperty('--theme-color');

    // กรณียังไม่ได้ล็อกอิน: แสดงไอคอนหมวกกันน็อกสีแดง
    if (avatarBtn) avatarBtn.style.setProperty('--avatar-team-color', '#ff2800');
    if (avatarLogo) avatarLogo.classList.add('d-none');
    if (avatarFallback) avatarFallback.classList.remove('d-none');
    return; 
  }

  document.getElementById('myPlayerName').innerText = player; 
  if (formDisplay) formDisplay.innerText = player;

  const match = globalLeaderboard.find(function(row) { return String(row[1]).toLowerCase() === player.toLowerCase(); });
  let team = "F1";
  let rankLabel = "ยังไม่มีอันดับ";
  let ptsVal = "0";

  if (match) { 
    rankLabel = 'อันดับที่ ' + match[0];
    ptsVal = String(match[2] ?? '0');
    team = match[4] || "F1";
  }

  document.getElementById('myCurrentRank').innerText = rankLabel; 
  document.getElementById('myTotalScore').innerText = ptsVal; 

  const teamColor = TEAM_COLORS[team] || "#e10600";
  if (bannerEl) bannerEl.style.setProperty('--theme-color', teamColor);

  // อัปเดตวงกลม Profile Avatar มุมขวาบน (โชว์โลโก้ทีมโปรด + ขอบเรืองแสงสีทีม)
  const rawLogo = (typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[team])
    ? STANDINGS_TEAM_LOGOS[team]
    : (TEAM_LOGOS[team] || '');
  const logoSrc = rawLogo ? getDriveDirectLink(rawLogo) : '';

  if (avatarBtn) avatarBtn.style.setProperty('--avatar-team-color', teamColor);
  if (logoSrc && avatarLogo) {
    avatarLogo.src = logoSrc;
    avatarLogo.classList.remove('d-none');
    if (avatarFallback) avatarFallback.classList.add('d-none');
  } else {
    if (avatarLogo) avatarLogo.classList.add('d-none');
    if (avatarFallback) avatarFallback.classList.remove('d-none');
  }

  // ซิงค์ข้อมูลเตรียมไว้ในแผ่นเมนู Quick Profile Sheet
  const qpName = document.getElementById('qpPlayerName');
  const qpTeam = document.getElementById('qpTeamName');
  const qpRank = document.getElementById('qpRankText');
  const qpPts  = document.getElementById('qpTotalPts');
  const qpCircle = document.getElementById('qpAvatarCircle');
  const qpLogo = document.getElementById('qpTeamLogo');
  const qpIcon = document.getElementById('qpFallbackIcon');

  if (qpName) qpName.innerText = player;
  if (qpTeam) { qpTeam.innerText = team; qpTeam.style.color = teamColor; }
  if (qpRank) qpRank.innerText = rankLabel;
  if (qpPts)  qpPts.innerText = ptsVal;
  if (qpCircle) qpCircle.style.setProperty('--qp-team-color', teamColor);
  if (logoSrc && qpLogo) {
    qpLogo.src = logoSrc;
    qpLogo.classList.remove('d-none');
    if (qpIcon) qpIcon.classList.add('d-none');
  } else {
    if (qpLogo) qpLogo.classList.add('d-none');
    if (qpIcon) qpIcon.classList.remove('d-none');
  }

  // แจ้งเตือนเฟสที่ 2 ให้อัปเดตสไลด์โปรไฟล์ทันทีเมื่อข้อมูลผู้เล่นเปลี่ยน
  if (typeof refreshBoxBoxHeroSlides === 'function') {
    refreshBoxBoxHeroSlides();
  }
}

// --- ฟังก์ชันควบคุมปุ่มวงกลม Avatar มุมขวาบน และแผ่นเมนู Quick Profile Sheet ---
function handleAvatarButtonClick() {
  triggerHaptic();
  const player = localStorage.getItem('f1_player_name');
  if (!player) {
    openLoginGateModal();
    return;
  }
  if (!quickProfileModalInstance) {
    const qpEl = document.getElementById('quickProfileModal');
    if (qpEl) quickProfileModalInstance = new bootstrap.Modal(qpEl);
  }
  if (quickProfileModalInstance) quickProfileModalInstance.show();
}

function openMyCareerStatsFromSheet() {
  const player = localStorage.getItem('f1_player_name');
  if (quickProfileModalInstance) quickProfileModalInstance.hide();
  if (player) {
    setTimeout(function() { showPlayerStats(player); }, 220);
  }
}

function switchAccountFromSheet() {
  if (quickProfileModalInstance) quickProfileModalInstance.hide();
  setTimeout(function() { openLoginGateModal(); }, 220);
}

function openRegisterFromSheet() {
  if (quickProfileModalInstance) quickProfileModalInstance.hide();
  setTimeout(function() { openRegisterModal(); }, 220);
}

// =========================================================
// ✨ PHASE 2 ENGINE: BOXBOX SWIPEABLE HERO SPOTLIGHT (4 SLIDES)
// =========================================================
let bbMyExactHitsCache = { player: null, exactHits: 0, loading: false };

function getTopDownCarUrl(teamName) {
  if (typeof TOP_DOWN_CARS !== 'undefined' && TOP_DOWN_CARS[teamName]) {
    return TOP_DOWN_CARS[teamName];
  }
  return '';
}

// ถ้ารูปรถ Top-down บน GitHub ยังไม่อัปโหลด ให้สลับไปใช้รูปรถเดิมหมุนแนวตั้งแทนอัตโนมัติ
function handleTopDownCarError(imgEl, teamName) {
  if (!imgEl || imgEl.dataset.fallbackApplied === '1') return;
  imgEl.dataset.fallbackApplied = '1';
  const sideCarRaw = (typeof TEAM_CARS !== 'undefined' && TEAM_CARS[teamName]) ? TEAM_CARS[teamName] : '';
  if (sideCarRaw) {
    imgEl.src = getDriveDirectLink(sideCarRaw);
    imgEl.classList.add('fallback-sidecar');
  } else {
    imgEl.style.display = 'none';
  }
}

function padTwoDigits(val) {
  const n = parseInt(val, 10);
  if (isNaN(n) || n <= 0) return '--';
  return String(n).padStart(2, '0');
}

function getTeamDriverNumbersPair(teamName) {
  const nums = [];
  if (typeof DRIVER_INFO !== 'undefined') {
    Object.keys(DRIVER_INFO).forEach(function(dName) {
      if (DRIVER_INFO[dName].team === teamName || DRIVER_INFO[dName].standingsTeam === teamName) {
        const num = (typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[dName]) ? DRIVER_NUMBERS[dName] : '';
        if (num && nums.length < 2) nums.push(num);
      }
    });
  }
  return nums.length >= 2 ? nums : ['01', '02'];
}

// ดึงจำนวน Exact Hits ของผู้เล่นที่ล็อกอินมาโชว์บนสไลด์ใบที่ 1 แบบเบื้องหลัง
function ensureMyExactHitsLoaded(playerName) {
  if (!playerName) return;
  if (bbMyExactHitsCache.player === playerName || bbMyExactHitsCache.loading) return;
  bbMyExactHitsCache.loading = true;

  callGAS("getPlayerStats", { playerName: playerName }, { useCache: true, ttl: 120000 })
    .then(function(res) {
      if (res && res.exactHits !== undefined) {
        bbMyExactHitsCache = { player: playerName, exactHits: Number(res.exactHits) || 0, loading: false };
        const hitEl = document.getElementById('bbMyExactHitsVal');
        if (hitEl) hitEl.textContent = String(bbMyExactHitsCache.exactHits);
      } else {
        bbMyExactHitsCache.loading = false;
      }
    })
    .catch(function() { bbMyExactHitsCache.loading = false; });
}

// สร้างกราฟเส้นขีดแนวตั้ง 18 แท่ง (Vertical Pulse Bars) สำหรับสไลด์ผู้นำ WDC
function buildDriverPulseBarsHtml(driverName) {
  const pointsScale = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  let bars = [];

  if (recent7RacesCache && recent7RacesCache.driverMap && recent7RacesCache.driverMap[driverName]) {
    const recs = recent7RacesCache.driverMap[driverName];
    recs.forEach(function(r) {
      if (!r || r.isDnf || r.pos === null || r.pos > 10) bars.push(0);
      else bars.push(pointsScale[r.pos - 1] || 2);
    });
  }

  // เติมสัดส่วนกราฟให้เต็ม 18 ซี่สวยงามเหมือนภาพต้นฉบับ BoxBox
  const pattern = [18, 25, 0, 15, 18, 25, 12, 0, 18, 22, 10, 15, 20, 8, 18, 25, 15, 0];
  while (bars.length < 18) {
    bars.unshift(pattern[bars.length % pattern.length]);
  }
  bars = bars.slice(-18);

  return '<div class="bb-pulse-bars">' +
    bars.map(function(pts) {
      if (pts <= 0) return '<span class="bb-pulse-bar zero"></span>';
      const hPx = Math.max(8, Math.round((pts / 25) * 44));
      return '<span class="bb-pulse-bar" style="height:' + hPx + 'px;"></span>';
    }).join('') +
  '</div>';
}

function countSeasonWinsMap() {
  const driverWins = {};
  const teamWins = {};

  // 1. ใช้สถิติทั้งฤดูกาล 2026 ที่โหลดครบทุกสนามแล้ว
  if (typeof season2026DriverMetricsCache !== 'undefined' && season2026DriverMetricsCache) {
    Object.keys(season2026DriverMetricsCache).forEach(function(dName) {
      driverWins[dName] = season2026DriverMetricsCache[dName].wins || 0;
    });
  }
  if (typeof season2026TeamMetricsCache !== 'undefined' && season2026TeamMetricsCache) {
    Object.keys(season2026TeamMetricsCache).forEach(function(tName) {
      teamWins[tName] = season2026TeamMetricsCache[tName].wins || 0;
    });
    return { driverWins: driverWins, teamWins: teamWins };
  }

  // 2. ระหว่างรอโหลดทั้งฤดูกาล ใช้ค่าจาก 7 สนามล่าสุดไปพลางก่อน
  if (typeof recent7RacesCache !== 'undefined' && recent7RacesCache && recent7RacesCache.driverMap) {
    Object.keys(recent7RacesCache.driverMap).forEach(function(dName) {
      const arr = recent7RacesCache.driverMap[dName] || [];
      let w = 0;
      arr.forEach(function(r) { if (r && !r.isDnf && r.pos === 1) w++; });
      driverWins[dName] = w;
      const t = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[dName])
        ? (DRIVER_INFO[dName].standingsTeam || DRIVER_INFO[dName].team)
        : '';
      if (t) teamWins[t] = (teamWins[t] || 0) + w;
    });
  }

  // สั่งโหลดสถิติเต็มฤดูกาลเบื้องหลัง (โหลดเสร็จจะรีเฟรชสไลด์ให้อัตโนมัติ)
  if (typeof loadUnifiedSeason2026Metrics === 'function') {
    setTimeout(function() { loadUnifiedSeason2026Metrics(); }, 100);
  }

  return { driverWins: driverWins, teamWins: teamWins };
}

function computeWinsFromHistoryCache() {
  return countSeasonWinsMap();
}

function refreshBoxBoxHeroSlides() {
  const carousel = document.getElementById('bbHeroCarousel');
  if (!carousel) return;

  const winsInfo = countSeasonWinsMap();

  // --- [สไลด์ที่ 1] โปรไฟล์คะแนนของคุณ + รถทีมโปรด Top-down ---
  const savedPlayer = localStorage.getItem('f1_player_name') || '';
  const lbMatch = savedPlayer
    ? globalLeaderboard.find(function(row) { return String(row[1]).toLowerCase() === savedPlayer.toLowerCase(); })
    : null;

  const myTeam = lbMatch ? (lbMatch[4] || 'Ferrari') : 'Ferrari';
  const myColor = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[myTeam]) ? TEAM_COLORS[myTeam] : '#e10600';
  const myPos = lbMatch ? padTwoDigits(lbMatch[0]) : '--';
  const myPts = lbMatch ? String(lbMatch[2] ?? '0') : '0';
  const cleanCode = (savedPlayer ? savedPlayer.replace(/[^a-zA-Zก-ฮ]/g, '') : myTeam).substring(0, 3).toUpperCase() || myTeam.substring(0, 3).toUpperCase();
  const myLogo = getDriveDirectLink((typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[myTeam]) ? STANDINGS_TEAM_LOGOS[myTeam] : (TEAM_LOGOS[myTeam] || ''));
  const myCarTop = getTopDownCarUrl(myTeam);
  const exactVal = (bbMyExactHitsCache.player === savedPlayer) ? bbMyExactHitsCache.exactHits : 0;
  if (savedPlayer) ensureMyExactHitsLoaded(savedPlayer);

  const slide1Click = savedPlayer ? ('onclick="showPlayerStats(decodeURIComponent(\'' + encodeURIComponent(savedPlayer) + '\'))"') : 'onclick="openLoginGateModal()"';

  const slide1Html =
    '<div class="bb-hero-slide" style="--slide-color:' + myColor + '; cursor:pointer;" ' + slide1Click + '>' +
      '<div class="bb-slide-ambient"></div>' +
      '<div class="bb-giant-code">' + escapeHtml(cleanCode) + '</div>' +
      '<div class="bb-topdown-car-wrap">' +
        '<img src="' + myCarTop + '" class="bb-topdown-car-img" alt="' + escapeHtml(myTeam) + '" onerror="handleTopDownCarError(this, \'' + myTeam.replace(/'/g, "\\'") + '\')">' +
      '</div>' +
      '<div class="bb-slide-foreground">' +
        '<div class="bb-slide-kicker">' +
          (myLogo ? '<img src="' + myLogo + '" style="height:14px;width:auto;" alt="">' : '') +
          '<span>' + escapeHtml(savedPlayer || 'TAP TO SIGN IN') + ' • MY PADDOCK</span>' +
        '</div>' +
        '<div class="bb-mini-stats-row">' +
          '<div class="bb-mini-stat"><i class="fa-solid fa-chart-simple bb-mini-icon"></i><span class="bb-mini-val">' + myPos + '</span><span class="bb-mini-lbl">Pos</span></div>' +
          '<div class="bb-mini-stat"><i class="fa-regular fa-circle-dot bb-mini-icon"></i><span class="bb-mini-val" id="bbMyExactHitsVal">' + exactVal + '</span><span class="bb-mini-lbl">Exact</span></div>' +
        '</div>' +
        '<div class="bb-massive-pts-row">' +
          '<span class="bb-massive-pts-num">' + myPts + '</span>' +
          '<span class="bb-massive-pts-unit">PTS</span>' +
        '</div>' +
      '</div>' +
    '</div>';

  // --- [สไลด์ที่ 2] ผู้นำคะแนนโลกนักแข่ง WDC (สไตล์รูป OSC) ---
  let wdcDriver = 'Kimi Antonelli';
  let wdcPts = '0';
  let wdcPos = '01';
  let wdcWins = '0';

  if (window.f1DriverStandingsMap && Object.keys(window.f1DriverStandingsMap).length > 0) {
    let bestPos = 999;
    Object.keys(window.f1DriverStandingsMap).forEach(function(dName) {
      const entry = window.f1DriverStandingsMap[dName];
      const pNum = parseInt(entry.position, 10) || 999;
      if (pNum < bestPos) {
        bestPos = pNum;
        wdcDriver = dName;
        wdcPts = String(entry.points ?? '0');
        wdcPos = padTwoDigits(pNum);
        wdcWins = entry.wins && entry.wins !== '0' ? entry.wins : String(winsInfo.driverWins[dName] || 0);
      }
    });
  } else {
    const firstRow = document.querySelector('#driverStandingsList .f1-standings-row');
    if (firstRow) {
      const m = (firstRow.getAttribute('onclick') || '').match(/openDriverHero\('([^']+)'/);
      if (m && m[1]) wdcDriver = m[1];
      wdcPts = (firstRow.querySelector('.col-pts')?.textContent || '0').trim();
      wdcPos = padTwoDigits(firstRow.querySelector('.col-pos')?.textContent || '1');
    }
  }

  const dInfo = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[wdcDriver]) ? DRIVER_INFO[wdcDriver] : { team: 'McLaren', color: '#ff8000', heroImg: DEFAULT_DRIVER_IMG };
  const driverCode3 = wdcDriver.split(' ').pop().substring(0, 3).toUpperCase();
  const driverCutoutUrl = getDriveDirectLink(dInfo.heroImg || dInfo.img);
  const safeWdcDriver = wdcDriver.replace(/'/g, "\\'");

  const slide2Html =
    '<div class="bb-hero-slide" style="--slide-color:' + dInfo.color + '; cursor:pointer;" onclick="openDriverHero(\'' + safeWdcDriver + '\', null)">' +
      '<div class="bb-slide-ambient"></div>' +
      '<div class="bb-giant-code">' + escapeHtml(driverCode3) + '</div>' +
      '<div class="bb-driver-cutout-wrap">' +
        '<img src="' + driverCutoutUrl + '" class="bb-driver-cutout-img" alt="' + escapeHtml(wdcDriver) + '">' +
      '</div>' +
      '<div class="bb-slide-foreground">' +
        '<div class="bb-slide-kicker"><i class="fa-solid fa-crown text-warning"></i><span>WDC LEADER • ' + escapeHtml(wdcDriver) + '</span></div>' +
        buildDriverPulseBarsHtml(wdcDriver) +
        '<div class="bb-mini-stats-row">' +
          '<div class="bb-mini-stat"><i class="fa-solid fa-chart-simple bb-mini-icon"></i><span class="bb-mini-val">' + wdcPos + '</span><span class="bb-mini-lbl">Pos</span></div>' +
          '<div class="bb-mini-stat"><i class="fa-regular fa-circle-dot bb-mini-icon"></i><span class="bb-mini-val">' + wdcWins + '</span><span class="bb-mini-lbl">Wins</span></div>' +
        '</div>' +
        '<div class="bb-massive-pts-row">' +
          '<span class="bb-massive-pts-num">' + wdcPts + '</span>' +
          '<span class="bb-massive-pts-unit">PTS</span>' +
        '</div>' +
      '</div>' +
    '</div>';

  // --- [สไลด์ที่ 3 และ 4] ทีมผู้นำ WCC อันดับ 1 และ 2 (สไตล์รูป Mercedes Top-down) ---
  const teamCardsDom = Array.from(document.querySelectorAll('#teamStandingsList .team-card'));
  const top2Teams = [
    { name: 'Mercedes', pos: '01', pts: '0' },
    { name: 'McLaren', pos: '02', pts: '0' }
  ];

  teamCardsDom.slice(0, 2).forEach(function(card, idx) {
    const tName = (card.querySelector('.team-name')?.textContent || '').trim();
    const tPts  = (card.querySelector('.col-pts')?.textContent || '0').trim();
    const tPos  = (card.querySelector('.col-pos')?.textContent || String(idx + 1)).trim();
    if (tName) {
      top2Teams[idx] = { name: tName, pos: padTwoDigits(tPos), pts: tPts };
    }
  });

  function buildWccSlideHtml(teamObj, badgeLabel) {
    const tName = teamObj.name;
    const tColor = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[tName]) ? TEAM_COLORS[tName] : '#27f4d2';
    const tLogo = getDriveDirectLink((typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[tName]) ? STANDINGS_TEAM_LOGOS[tName] : (TEAM_LOGOS[tName] || ''));
    const pairNums = getTeamDriverNumbersPair(tName);
    const carUrl = getTopDownCarUrl(tName);
    const tWins = winsInfo.teamWins[tName] || 0;
    const bgWord = tName.replace(/\s+Racing/i, '').substring(0, 4).toLowerCase();

    return '<div class="bb-hero-slide" style="--slide-color:' + tColor + '; cursor:pointer;" onclick="openTeamHero(\'' + tName.replace(/'/g, "\\'") + '\')">' +
      '<div class="bb-slide-ambient"></div>' +
      '<div class="bb-giant-code lowercase-team">' + escapeHtml(bgWord) + '</div>' +
      '<div class="bb-topdown-car-wrap">' +
        '<img src="' + carUrl + '" class="bb-topdown-car-img" alt="' + escapeHtml(tName) + '" onerror="handleTopDownCarError(this, \'' + tName.replace(/'/g, "\\'") + '\')">' +
      '</div>' +
      '<div class="bb-slide-foreground">' +
        '<div class="bb-slide-kicker"><span>' + badgeLabel + ' • ' + escapeHtml(tName) + '</span></div>' +
        '<div class="bb-team-numbers-row">' +
          '<span class="bb-car-num">' + pairNums[0] + '</span>' +
          (tLogo ? '<img src="' + tLogo + '" class="bb-team-mid-logo" alt="">' : '') +
          '<span class="bb-car-num">' + pairNums[1] + '</span>' +
        '</div>' +
        '<div class="bb-mini-stats-row">' +
          '<div class="bb-mini-stat"><i class="fa-solid fa-chart-simple bb-mini-icon"></i><span class="bb-mini-val">' + teamObj.pos + '</span><span class="bb-mini-lbl">Pos</span></div>' +
          '<div class="bb-mini-stat"><i class="fa-regular fa-circle-dot bb-mini-icon"></i><span class="bb-mini-val">' + tWins + '</span><span class="bb-mini-lbl">Wins</span></div>' +
        '</div>' +
        '<div class="bb-massive-pts-row">' +
          '<span class="bb-massive-pts-num">' + teamObj.pts + '</span>' +
          '<span class="bb-massive-pts-unit">PTS</span>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  const slide3Html = buildWccSlideHtml(top2Teams[0], 'WCC P1');
  const slide4Html = buildWccSlideHtml(top2Teams[1], 'WCC P2');

  const prevScrollLeft = carousel.scrollLeft;
  carousel.innerHTML = slide1Html + slide2Html + slide3Html + slide4Html;
  carousel.scrollLeft = prevScrollLeft;
}

let bbHeroAutoTimer = null;
const BB_HERO_AUTOPLAY_MS = 4500; // ปรับความเร็วเป็นมิลลิวินาทีได้ที่นี่ (4500 = 4.5 วินาที)

function onBbHeroScroll() {
  const carousel = document.getElementById('bbHeroCarousel');
  const dots = document.querySelectorAll('#bbHeroDots .bb-dot');
  if (!carousel || dots.length === 0) return;
  const idx = Math.round(carousel.scrollLeft / (carousel.clientWidth || 1));
  dots.forEach(function(d, i) {
    d.classList.toggle('active', i === idx);
  });
}

function scrollToBbSlide(index, isAuto) {
  if (!isAuto) {
    triggerHaptic();
    restartBbHeroAutoPlay();
  }
  const carousel = document.getElementById('bbHeroCarousel');
  if (!carousel) return;
  carousel.scrollTo({ left: index * carousel.clientWidth, behavior: 'smooth' });
}

function stopBbHeroAutoPlay() {
  if (bbHeroAutoTimer) {
    clearInterval(bbHeroAutoTimer);
    bbHeroAutoTimer = null;
  }
}

function startBbHeroAutoPlay() {
  stopBbHeroAutoPlay();
  bbHeroAutoTimer = setInterval(function() {
    if (document.hidden) return;
    const homeSec = document.getElementById('boxboxHomeSections');
    const carousel = document.getElementById('bbHeroCarousel');
    if (!carousel || !homeSec || homeSec.style.display === 'none') return;
    if (carousel.clientWidth === 0) return;

    const slidesCount = carousel.querySelectorAll('.bb-hero-slide').length || 4;
    const currentIdx = Math.round(carousel.scrollLeft / carousel.clientWidth);
    const nextIdx = (currentIdx + 1) % slidesCount;
    scrollToBbSlide(nextIdx, true);
  }, BB_HERO_AUTOPLAY_MS);
}

function restartBbHeroAutoPlay() {
  stopBbHeroAutoPlay();
  startBbHeroAutoPlay();
}

function initBbHeroAutoPlayEvents() {
  const carousel = document.getElementById('bbHeroCarousel');
  if (!carousel || carousel.dataset.autoplayBound === '1') return;
  carousel.dataset.autoplayBound = '1';

  // หยุดเลื่อนอัตโนมัติทันทีเมื่อแตะนิ้วหรือชี้เมาส์ค้างไว้
  carousel.addEventListener('touchstart', stopBbHeroAutoPlay, { passive: true });
  carousel.addEventListener('mouseenter', stopBbHeroAutoPlay);

  // เริ่มนับจังหวะใหม่หลังปล่อยนิ้วหรือเลื่อนเมาส์ออก
  carousel.addEventListener('touchend', restartBbHeroAutoPlay, { passive: true });
  carousel.addEventListener('touchcancel', restartBbHeroAutoPlay, { passive: true });
  carousel.addEventListener('mouseleave', restartBbHeroAutoPlay);

  document.addEventListener('visibilitychange', function() {
    if (document.hidden) stopBbHeroAutoPlay();
    else startBbHeroAutoPlay();
  });

  startBbHeroAutoPlay();
}

// โหลดข้อมูลกราฟฟอร์มเบื้องหลังเพื่อให้ Pulse Bars และจำนวน Wins บนสไลด์แม่นยำขึ้นอัตโนมัติ
document.addEventListener('DOMContentLoaded', function() {
  refreshBoxBoxHeroSlides();
  initBbHeroAutoPlayEvents();
  if (typeof loadRecent7RacesHistory === 'function') {
    setTimeout(function() {
      loadRecent7RacesHistory().then(function() {
        refreshBoxBoxHeroSlides();
      });
    }, 900);
  }
});

function onRaceChange() {
  const rSel = document.getElementById('selRace'); 
  const opt = rSel.options[rSel.selectedIndex]; 
  if (!opt || !opt.value) return;

  ensureSprintComboDOM();

  const raceId = opt.value; 
  pairedSprintRaceId = (opt.dataset.sprintId || '').trim() || null;

  const sprintWrap = document.getElementById('sprintComboWrapper');
  if (sprintWrap) {
    sprintWrap.style.display = pairedSprintRaceId ? 'block' : 'none';
  }

  const isSprintOnly = !pairedSprintRaceId && opt.dataset.type === 'Sprint'; 
  document.getElementById('flWrapper').style.display = isSprintOnly ? 'none' : 'block';
  
  let rawDl = (opt.dataset.dl || "").trim(); 
  currentDeadline = parseThaiDeadline(rawDl);
  startCountdown();

  const raceObj = globalRaces.find(function(r) { return r.id === raceId; });
  const imgWrapper = document.getElementById('trackImageWrapper');
  const imgEl = document.getElementById('trackImagePreview');
  if (imgWrapper && imgEl) {
    if (raceObj && raceObj.media && raceObj.media.trackImg) {
      imgEl.src = getDriveDirectLink(raceObj.media.trackImg);
      imgWrapper.style.display = 'block';
    } else {
      imgEl.src = '';
      imgWrapper.style.display = 'none';
    }
  }

  ['spPos1','spPos2','spPos3','spPos4','pos1','pos2','pos3','pos4','posFL'].forEach(function(id) { 
    const el = document.getElementById(id);
    if (el) el.value = ''; 
    updateCardUI(id, ''); 
  });

  const player = localStorage.getItem('f1_player_name'); 
  const histAlert = document.getElementById('savedPredAlert');
  if (player) {
    const reqs = [callGAS("getUserSavedPrediction", { raceId: raceId, playerName: player })];
    if (pairedSprintRaceId) {
      reqs.push(callGAS("getUserSavedPrediction", { raceId: pairedSprintRaceId, playerName: player }));
    }

    Promise.all(reqs).then(function(results) {
      const mainRes = results[0] || { found: false };
      const spRes = results[1] || { found: false };

      if (spRes.found) {
        [spRes.p1, spRes.p2, spRes.p3, spRes.p4].forEach(function(val, i) {
          const id = 'spPos' + (i + 1);
          const el = document.getElementById(id);
          if (el) el.value = val || '';
          updateCardUI(id, val || '');
        });
      }

      if (mainRes.found) {
        [mainRes.p1, mainRes.p2, mainRes.p3, mainRes.p4, mainRes.fl].forEach(function(val, i) {
          const id = ['pos1','pos2','pos3','pos4','posFL'][i];
          const el = document.getElementById(id);
          if (el) el.value = val || '';
          updateCardUI(id, val || '');
        });
      }

      if (mainRes.found || spRes.found) {
        histAlert.style.display = 'block';
        document.getElementById('savedPredTime').innerText = 'บันทึกเมื่อ: ' + (mainRes.submittedAt || spRes.submittedAt || '-');
        let summaryHtml = '';
        if (pairedSprintRaceId && spRes.found) {
          summaryHtml += '<div class="text-info mb-1"><strong>⚡ SPRINT:</strong> ' + escapeHtml(spRes.p1) + ' | ' + escapeHtml(spRes.p2) + ' | ' + escapeHtml(spRes.p3) + ' | ' + escapeHtml(spRes.p4) + '</div>';
        }
        if (mainRes.found) {
          summaryHtml += '<div><strong>🏁 MAIN:</strong> ' + escapeHtml(mainRes.p1) + ' | ' + escapeHtml(mainRes.p2) + ' | ' + escapeHtml(mainRes.p3) + ' | ' + escapeHtml(mainRes.p4) + (mainRes.fl ? ' | <strong>FL:</strong> ' + escapeHtml(mainRes.fl) : '') + '</div>';
        }
        document.getElementById('savedPredContent').innerHTML = summaryHtml;
      } else {
        histAlert.style.display = 'none';
      }
    });
  } else {
    histAlert.style.display = 'none';
  }
}

function formatPirelliTires(tireStr) {
  if (!tireStr || tireStr.trim() === '-' || tireStr.trim() === '') return '-';
  
  const matches = tireStr.toUpperCase().match(/C\d/g);
  if (!matches || matches.length === 0) {
    return tireStr;
  }

  const sorted = matches.slice().sort(function(a, b) {
    return parseInt(a.replace('C', '')) - parseInt(b.replace('C', ''));
  });

  let html = '<div class="pirelli-compounds-wrap">';
  sorted.forEach(function(comp, idx) {
    let colorClass = 'tyre-medium';
    let labelTitle = 'Medium';
    if (sorted.length === 3) {
      if (idx === 0) { colorClass = 'tyre-hard'; labelTitle = 'Hard'; }
      else if (idx === 1) { colorClass = 'tyre-medium'; labelTitle = 'Medium'; }
      else if (idx === 2) { colorClass = 'tyre-soft'; labelTitle = 'Soft'; }
    } else if (idx === 0) {
      colorClass = 'tyre-hard';
    } else if (idx === sorted.length - 1) {
      colorClass = 'tyre-soft';
    }
    html += '<span class="tyre-compound-pill ' + colorClass + '" title="' + labelTitle + '">' + comp + '</span>';
  });
  html += '</div>';
  return html;
}

function onCenterRaceChange() {
  const raceId = document.getElementById('selCenterRace').value; 
  const currentRace = globalRaces.find(function(r) { return r.id === raceId; }); 
  const container = document.getElementById('rcContent');
  if (!currentRace) { container.style.display = 'none'; return; }
  container.style.display = 'block'; 
    currentCenterMedia = currentRace.media || null; 
  const m = currentCenterMedia || {};

  const practiceWrapper = document.getElementById('practiceSectionWrapper');
  const thumbPrac = document.getElementById('thumbPractice');
  
  if (practiceWrapper && thumbPrac) {
    if (m.practiceImg && m.practiceImg.trim() !== "") {
      thumbPrac.src = getDriveDirectLink(m.practiceImg);
      practiceWrapper.style.display = 'block';
    } else {
      thumbPrac.src = '';
      practiceWrapper.style.display = 'none';
    }
  }
  
  const oddsBtn = document.getElementById('rcExtLinkBtn');
  if (oddsBtn) { 
    if (m.extLink && m.extLink.trim() !== "") { 
      oddsBtn.href = m.extLink; 
      oddsBtn.onclick = null; 
    } else { 
      oddsBtn.href = "javascript:void(0)"; 
      oddsBtn.onclick = function() { showToast("ไม่มีลิงก์", "error"); }; 
    } 
  }
  
  const info = currentRace.trackInfo || {};
  document.getElementById('rcTrackType').innerText = info.trackType || '-'; 
  document.getElementById('rcTires').innerHTML = formatPirelliTires(info.tires || '-'); 
  document.getElementById('rcSafetyCar').innerText = info.safetyCar || '-'; 
  document.getElementById('rcWeather').innerHTML = '<span class="weather-icon-animated">' + (info.weather || '-') + '</span>'; 
  document.getElementById('rcPrevWinners').innerText = info.prevWinners || '-'; 
  document.getElementById('rcKeyNote').innerText = info.keyNote || '-';
  fetchLiveWeather();

  const layoutWrapper = document.getElementById('rcTrackLayoutWrapper');
  const layoutImg = document.getElementById('rcTrackLayoutImg');
  if (layoutWrapper && layoutImg) {
    // ดึงรูปลิงก์จากตัวแปร MODAL_TRACK_IMAGES แทน ถ้าไม่มีค่อยไปหาใน Sheets
        const fallbackMainId = String(raceId || '').replace(/-SPRINT$/i, '-MAIN');
    const trackLayoutSrc = (typeof MODAL_TRACK_IMAGES !== 'undefined' && (MODAL_TRACK_IMAGES[raceId] || MODAL_TRACK_IMAGES[fallbackMainId])) 
                           ? (MODAL_TRACK_IMAGES[raceId] || MODAL_TRACK_IMAGES[fallbackMainId]) 
                           : ((m.trackLayoutImg && m.trackLayoutImg.trim() !== "") ? getDriveDirectLink(m.trackLayoutImg) : '');
                           
    if (trackLayoutSrc) {
      layoutImg.src = trackLayoutSrc;
      layoutWrapper.style.display = 'block';
    } else {
      layoutImg.src = '';
      layoutWrapper.style.display = 'none';
    }
  }

  if (typeof loadTelemetryHUD === 'function') {
    loadTelemetryHUD('latest'); // บังคับให้ดึงข้อมูลของสนามล่าสุดเสมอ
  }
}

function on2025RaceChange() {
  const raceId = document.getElementById('sel2025Race').value; 
  const currentRace = globalRaces.find(function(r) { return r.id === raceId; }); 
  const container = document.getElementById('content2025');
  if (!currentRace) { container.style.display = 'none'; return; }
  container.style.display = 'block'; 
  currentArchiveMedia = currentRace.media || null;
  const m = currentArchiveMedia || {};

  const dotQuali = document.getElementById('dotQuali2025');
  const dotRace = document.getElementById('dotRace2025');
  const hasQuali = !!(m.quali2025 && m.quali2025.trim() !== "");
  const hasRace = !!(m.race2025 && m.race2025.trim() !== "");

  if (dotQuali) dotQuali.className = hasQuali ? 'seg-dot ready' : 'seg-dot';
  if (dotRace) dotRace.className = hasRace ? 'seg-dot ready' : 'seg-dot';

  if (currentArchiveMode === 'quali2025' && !hasQuali && hasRace) {
    currentArchiveMode = 'race2025';
  } else if (currentArchiveMode === 'race2025' && !hasRace && hasQuali) {
    currentArchiveMode = 'quali2025';
  }

  switchArchiveMode(currentArchiveMode, true);
}

function switchArchiveMode(mode, skipHaptic) {
  if (!skipHaptic) triggerHaptic();
  currentArchiveMode = mode;

  const btnQuali = document.getElementById('segBtnQuali');
  const btnRace = document.getElementById('segBtnRace');
  const headerTitle = document.getElementById('archiveHeaderTitle');
  const mainImg = document.getElementById('archiveMainImg');
  const badge = document.getElementById('archiveFloatingBadge');
  const emptyState = document.getElementById('archiveEmptyState');

  if (mode === 'quali2025') {
    if (btnQuali) btnQuali.className = 'archive-seg-btn active-quali';
    if (btnRace) btnRace.className = 'archive-seg-btn';
    if (headerTitle) headerTitle.innerHTML = '<i class="fa-solid fa-stopwatch text-info me-2"></i>QUALIFYING CLASSIFICATION';
  } else {
    if (btnQuali) btnQuali.className = 'archive-seg-btn';
    if (btnRace) btnRace.className = 'archive-seg-btn active-race';
    if (headerTitle) headerTitle.innerHTML = '<i class="fa-solid fa-flag-checkered text-warning me-2"></i>OFFICIAL RACE CLASSIFICATION';
  }

    const m = currentArchiveMedia || {};
  const imgUrl = m[mode];

  if (imgUrl && imgUrl.trim() !== "") {
    if (mainImg) {
      mainImg.style.opacity = '0.3';
      mainImg.src = getDriveDirectLink(imgUrl);
      mainImg.style.display = 'block';
      setTimeout(function() { mainImg.style.opacity = '1'; }, 50);
    }
    if (badge) badge.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';
  } else {
    if (mainImg) {
      mainImg.src = '';
      mainImg.style.display = 'none';
    }
    if (badge) badge.style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
  }
}

function openActiveArchivePreview() {
  const m = currentArchiveMedia || {};
  if (!m[currentArchiveMode] || m[currentArchiveMode].trim() === "") return;
  openMediaPreview2025(currentArchiveMode);
}

// =========================================================
// ACCURATE PIT-WALL TIMER
// =========================================================
function parseThaiDeadline(rawDl) {
  if (!rawDl) return null;
  let cleanStr = rawDl.trim().replace(' ', 'T');
  if (!cleanStr.includes('Z') && !cleanStr.includes('+') && cleanStr.length <= 19) {
    if (cleanStr.split(':').length === 2) cleanStr += ':00';
    cleanStr += '+07:00';
  }
  const dt = new Date(cleanStr);
  return isNaN(dt.getTime()) ? new Date(rawDl.replace(' ', 'T')) : dt;
}

function startCountdown() {
  if (countdownInterval) clearInterval(countdownInterval);
  const box = document.getElementById('countdownBox');
  const submitBtn = document.getElementById('btnPred');
  if (!box) return;

  box.className = 'countdown-box'; 

  if (!currentDeadline || isNaN(currentDeadline.getTime())) {
    box.style.display = 'block';
    box.innerHTML = '<div class="text-secondary small py-1"><i class="fa-solid fa-clock me-1"></i>ยังไม่ได้กำหนดเวลาปิดรับ</div>';
    return;
  }

  box.style.display = 'block';
  box.innerHTML = `
    <div class="timer-units">
      <div><div class="timer-num" id="t-day">00</div><div class="timer-lbl">DAY</div></div>
      <div><div class="timer-num" id="t-hr">00</div><div class="timer-lbl">HRS</div></div>
      <div><div class="timer-num" id="t-min">00</div><div class="timer-lbl">MIN</div></div>
      <div><div class="timer-num" id="t-sec">00</div><div class="timer-lbl">SEC</div></div>
    </div>`;

  const elDay = document.getElementById('t-day');
  const elHr  = document.getElementById('t-hr');
  const elMin = document.getElementById('t-min');
  const elSec = document.getElementById('t-sec');
  const pad = (n) => String(n).padStart(2, '0');

  function updateTimer() {
    const diff = currentDeadline.getTime() - Date.now();

    if (diff <= 0) {
      box.className = 'countdown-box status-closed';
      box.innerHTML = '<div class="text-danger fw-bold py-1"><i class="fa-solid fa-lock me-1"></i>หมดเวลาทายผล (PARC FERMÉ)</div>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-lock me-2"></i>SESSION CLOSED';
      }
      clearInterval(countdownInterval);
      return;
    }

    if (diff <= 900000) { box.className = 'countdown-box status-critical'; } 
    else if (diff <= 3600000) { box.className = 'countdown-box status-warning'; } 
    else { box.className = 'countdown-box'; }

    if (submitBtn && submitBtn.disabled) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane me-2"></i>SUBMIT PREDICTION';
    }

    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff / 3600000) % 24);
    const m = Math.floor((diff / 60000) % 60);
    const s = Math.floor((diff / 1000) % 60);

    if (elDay && elDay.textContent !== pad(d)) elDay.textContent = pad(d);
    if (elHr  && elHr.textContent  !== pad(h)) elHr.textContent  = pad(h);
    if (elMin && elMin.textContent !== pad(m)) elMin.textContent = pad(m);
    if (elSec) elSec.textContent = pad(s);
  }

  updateTimer();
  countdownInterval = setInterval(updateTimer, 1000);
}

// =========================================================
// ADVANCED SCORING ENGINE
// =========================================================
function getSafeScoringRules() {
  const defaults = { EXACT_POS: 2, IN_TOP4_WRONG_POS: 1, FASTEST_LAP: 1 };
  if (typeof SCORING_RULES !== 'undefined' && SCORING_RULES) {
    return {
      EXACT_POS: Number(SCORING_RULES.EXACT_POS ?? defaults.EXACT_POS),
      IN_TOP4_WRONG_POS: Number(SCORING_RULES.IN_TOP4_WRONG_POS ?? defaults.IN_TOP4_WRONG_POS),
      FASTEST_LAP: Number(SCORING_RULES.FASTEST_LAP ?? defaults.FASTEST_LAP)
    };
  }
  return defaults;
}

function calculateDetailedScore(actual, pred, isSprint = false) {
  if (!actual || !pred) return { total: 0, details: {} };

  const rules = getSafeScoringRules();
  let total = 0;
  const details = {};
  const norm = function(s) {
    return String(s || '').trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  };

  const actualTop4 = [actual.p1, actual.p2, actual.p3, actual.p4].map(norm).filter(Boolean);
  const positions = ['p1', 'p2', 'p3', 'p4'];

  positions.forEach(function(pos) {
    const pDriver = norm(pred[pos] || pred['pos' + pos.substring(1)]);
    const aDriver = norm(actual[pos]);

    if (!pDriver || pDriver === '-') {
      details[pos] = { pts: 0, status: 'MISS', label: 'ไม่ได้เลือก' };
      return;
    }

    if (pDriver === aDriver) {
      total += rules.EXACT_POS;
      details[pos] = { pts: rules.EXACT_POS, status: 'EXACT', label: '✅ เป๊ะ (+' + rules.EXACT_POS + ')' };
    } else if (rules.IN_TOP4_WRONG_POS > 0 && actualTop4.includes(pDriver)) {
      total += rules.IN_TOP4_WRONG_POS;
      details[pos] = { pts: rules.IN_TOP4_WRONG_POS, status: 'PARTIAL', label: '⚡ ติด Top 4 (+' + rules.IN_TOP4_WRONG_POS + ')' };
    } else {
      details[pos] = { pts: 0, status: 'MISS', label: '❌ พลาด (0)' };
    }
  });

  if (!isSprint) {
    const pFL = norm(pred.fl || pred.posFL);
    const aFL = norm(actual.fl);
    if (pFL && aFL && pFL === aFL) {
      total += rules.FASTEST_LAP;
      details.fl = { pts: rules.FASTEST_LAP, status: 'EXACT', label: '⚡ FL เป๊ะ (+' + rules.FASTEST_LAP + ')' };
    } else {
      details.fl = { pts: 0, status: 'MISS', label: '❌ พลาด (0)' };
    }
  }

  return { total: total, details: details };
}

async function openBreakdownModal(raceId) {
  triggerHaptic();

  const modalEl = document.getElementById('breakdownModal');
  if (!modalEl) {
    showToast('ไม่พบหน้าต่างแสดงผลคะแนน (#breakdownModal)', 'error');
    return;
  }
  if (!breakdownModalInstance) {
    breakdownModalInstance = new bootstrap.Modal(modalEl);
  }
  breakdownModalInstance.show();

  const body = document.getElementById('breakdownBody');
  const playerName = localStorage.getItem('f1_player_name') || '';
  body.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin text-danger fs-3 mb-2"></i><div class="text-secondary small f1-font">กำลังวิเคราะห์ Telemetry คะแนน...</div></div>';

  const raceMeta = (Array.isArray(globalRaces) ? globalRaces : []).find(function(r) { return r.id === raceId; }) || { id: raceId, name: raceId, type: raceId.includes('SPRINT') ? 'Sprint' : 'Main' };

  try {
    let act = null;
    let pred = null;

    // 1. ดึงจาก getRaceBreakdown ใน Google Apps Script ก่อน
    try {
      const res = await callGAS("getRaceBreakdown", { raceId: raceId, playerName: playerName }, { useCache: true, ttl: 60000 });
      if (res) {
        act = res.actual || res.result || res.actualResult || null;
        pred = res.userPred || res.prediction || res.userPrediction || null;
      }
    } catch (gasErr) {
      console.warn('getRaceBreakdown direct call warning:', gasErr);
    }

    // 2. Fallback อัตโนมัติ: หาก act ยังไม่มีข้อมูล (เช่น Backend ใช้คีย์อื่น) ให้ดึงผลทางการจาก Jolpica API + ดึงคำทายผู้เล่นจาก getUserSavedPrediction / getCommunityPredictions!
    if (!act || (!act.p1 && !act.p2)) {
      const roundMatch = String(raceId).match(/R(\d+)/i);
      const roundStr = roundMatch ? String(parseInt(roundMatch[1], 10)) : '';
      const isSp = String(raceMeta.type || '').toLowerCase() === 'sprint' || /SPRINT/i.test(raceId);

      if (roundStr) {
        try {
          const ep = isSp ? 'sprint' : 'results';
          const jResp = await fetch('https://api.jolpi.ca/ergast/f1/2026/' + roundStr + '/' + ep + '.json?limit=30');
          if (jResp.ok) {
            const jData = await jResp.json();
            const rObj = (jData?.MRData?.RaceTable?.Races || [])[0];
            const rList = isSp ? (rObj?.SprintResults || []) : (rObj?.Results || []);
            if (rList.length >= 4) {
              const mapD = function(d) { return typeof mapErgastDriverToApp === 'function' ? mapErgastDriverToApp(d) : ((d?.givenName || '') + ' ' + (d?.familyName || '')).trim(); };
              const flItem = rList.find(function(it) { return String(it?.FastestLap?.rank || '') === '1'; });
              act = {
                name: raceMeta.name || rObj.raceName || raceId,
                type: isSp ? 'Sprint' : 'Main',
                p1: mapD(rList[0].Driver),
                p2: mapD(rList[1].Driver),
                p3: mapD(rList[2].Driver),
                p4: mapD(rList[3].Driver),
                fl: flItem ? mapD(flItem.Driver) : ''
              };
            }
          }
        } catch (e) {}
      }
    }

    // หากคำทายผู้เล่น (pred) ยังว่าง แต่ล็อกอินอยู่ ให้ดึงจาก getUserSavedPrediction หรือ getCommunityPredictions สำรองให้อีกชั้น!
    if (!pred && playerName) {
      try {
        const savedPred = await callGAS("getUserSavedPrediction", { raceId: raceId, playerName: playerName });
        if (savedPred && savedPred.found) {
          pred = { p1: savedPred.p1, p2: savedPred.p2, p3: savedPred.p3, p4: savedPred.p4, fl: savedPred.fl };
        } else {
          const commRes = await callGAS("getCommunityPredictions", { raceId: raceId });
          const allP = commRes?.data || commRes?.predictions || [];
          const matchedP = allP.find(function(item) {
            return String(item.playerName || item.player || '').trim().toLowerCase() === playerName.trim().toLowerCase();
          });
          if (matchedP) pred = matchedP;
        }
      } catch (e) {}
    }

    if (!act || (!act.p1 && !act.p2)) {
      body.innerHTML = '<div class="text-danger text-center py-3"><i class="fa-solid fa-triangle-exclamation mb-2 fs-4"></i><br>ยังไม่พบข้อมูลผลการแข่งขันที่บันทึกไว้ในสนามนี้ครับ</div>';
      return;
    }

    const isSprint = String(act.type || raceMeta.type || '').toLowerCase() === 'sprint' || /SPRINT/i.test(raceId);
    const calc = calculateDetailedScore(act, pred, isSprint);
    const displayScore = (pred && pred.score !== undefined && pred.score !== '' && pred.score !== null) ? pred.score : calc.total;

    function renderMatchRow(posKey, posTitle, actVal, predVal) {
      const info = calc.details[posKey] || { status: 'MISS', label: '0' };
      let pillClass = 'score-pill-miss';
      let borderClass = 'border-secondary';
      if (info.status === 'EXACT') { pillClass = 'score-pill-exact'; borderClass = 'border-success'; }
      else if (info.status === 'PARTIAL') { pillClass = 'score-pill-partial'; borderClass = 'border-warning'; }

      const pillBadgeHtml = pred ? ('<span class="' + pillClass + '">' + info.label + '</span>') : '';
      return '<div class="p-2 mb-2 rounded bg-black border ' + borderClass + '">' +
          '<div class="d-flex justify-content-between align-items-center small text-secondary mb-1">' +
            '<span><strong>' + posTitle + '</strong> (ผลจริง: <span class="text-warning fw-bold">' + escapeHtml(actVal || '-') + '</span>)</span>' +
            pillBadgeHtml +
          '</div>' +
          '<div class="small text-white">คุณทาย: <strong>' + (predVal ? escapeHtml(predVal) : '<span class="text-muted">ไม่ได้ส่ง</span>') + '</strong></div>' +
        '</div>';
    }

    const headerScoreHtml = pred
      ? ('<span class="badge bg-warning text-dark fs-6 px-3 py-2">คะแนนรวมที่ได้: ' + displayScore + ' PTS</span>')
      : (playerName ? '<span class="badge bg-secondary">คุณไม่ได้ส่งคำทายในสนามนี้</span>' : '<span class="badge bg-secondary">กรุณาเข้าสู่ระบบเพื่อเทียบคะแนนของคุณ</span>');

    let html = '<div class="mb-3 text-center">' +
        '<h6 class="fw-bold text-white mb-2 f1-font">' + escapeHtml(act.name || raceMeta.name || raceId) + '</h6>' +
        headerScoreHtml +
      '</div>' +
      renderMatchRow('p1', '🥇 P1', act.p1, pred ? (pred.p1 || pred.pos1) : '') +
      renderMatchRow('p2', '🥈 P2', act.p2, pred ? (pred.p2 || pred.pos2) : '') +
      renderMatchRow('p3', '🥉 P3', act.p3, pred ? (pred.p3 || pred.pos3) : '') +
      renderMatchRow('p4', '🏁 P4', act.p4, pred ? (pred.p4 || pred.pos4) : '');

    if (!isSprint) {
      html += renderMatchRow('fl', '⚡ Fastest Lap', act.fl, pred ? (pred.fl || pred.posFL) : '');
    }

    body.innerHTML = html;
  } catch (err) {
    console.error('Breakdown Error:', err);
    body.innerHTML = '<div class="text-danger text-center py-3">โหลดข้อมูลไม่สำเร็จ: ' + escapeHtml(err.message || String(err)) + '</div>';
  }
}

// =========================================================
// PLAYER CAREER STATS (SUPER LICENSE + RACE-BY-RACE CHART)
// =========================================================
function showPlayerStats(playerName) {
  triggerHaptic(); 
  statsModalInstance.show(); 
  const body = document.getElementById('statsBody');
  body.innerHTML = '<div class="text-center py-5"><i class="fa-solid fa-spinner fa-spin text-danger fs-1 mb-3"></i><div class="text-secondary small f1-font" style="letter-spacing:1px;">GATHERING TELEMETRY...</div></div>';

  callGAS("getPlayerStats", { playerName: playerName }).then(function(res) {
    let pTeam = "F1";
    const match = globalLeaderboard.find(r => String(r[1]).toLowerCase() === playerName.toLowerCase());
    if (match) pTeam = match[4] || "F1";

    const teamColor = TEAM_COLORS[pTeam] || "#555555";
    const logoUrl = TEAM_LOGOS[pTeam] ? getDriveDirectLink(TEAM_LOGOS[pTeam]) : "";
    const avatarHtml = logoUrl ? ('<img src="' + logoUrl + '" alt="Team">') : '<i class="fa-solid fa-user-astronaut text-secondary"></i>';

    let html = `
      <div class="stats-super-license" style="--team-color: ${teamColor}; text-align: left;">
        
        <!-- 1. Super License Header -->
        <div class="sl-header mb-3">
          <div class="sl-avatar">
            ${avatarHtml}
          </div>
          <div class="sl-info">
            <div class="sl-name">${escapeHtml(res.playerName)}</div>
            <div class="sl-team" style="color: ${teamColor};">${escapeHtml(pTeam)}</div>
          </div>

          <div class="sl-rank">
            <span class="sl-rank-lbl">CURRENT RANK</span>
            <span class="sl-rank-val">${res.rank}</span>
          </div>
        </div>

        <!-- 2. Telemetry Bento Box -->
        <div class="telemetry-grid mb-3">
          <div class="telemetry-widget border-yellow">
            <div class="widget-head"><i class="fa-solid fa-trophy text-warning"></i> <span>TOTAL SCORE</span></div>
            <div class="widget-value text-warning fs-3">${res.totalScore} <span class="fs-6 text-secondary">PTS</span></div>
          </div>
          <div class="telemetry-widget border-blue">
            <div class="widget-head"><i class="fa-solid fa-crosshairs text-info"></i> <span>EXACT HITS</span></div>
            <div class="widget-value text-info fs-3">${res.exactHits} <span class="fs-6 text-secondary">Times</span></div>
          </div>
          <div class="telemetry-widget border-purple" style="grid-column: span 2;">
            <div class="widget-head"><i class="fa-solid fa-bolt text-purple"></i> <span>FASTEST LAP PREDICTIONS</span></div>
            <div class="widget-value text-purple fs-4">${res.flHits} <span class="fs-6 text-secondary">Successful Picks</span></div>
          </div>
        </div>

        <!-- 3. Telemetry Line Chart -->
        <div class="d-flex align-items-center mb-2">
          <i class="fa-solid fa-chart-area text-danger me-2"></i>
          <span class="f1-font fw-bold text-white" style="letter-spacing: 0.5px; font-size: 0.9rem;">RACE-BY-RACE TELEMETRY</span>
        </div>
        
        <div class="chart-container" style="position: relative; height: 220px; width: 100%; background: #0a0a0e; border: 1px solid rgba(255,255,255,0.05); border-radius: 10px; padding: 10px 5px;">
          <canvas id="playerTelemetryChart"></canvas>
        </div>
      </div>
    `;
    body.innerHTML = html;

    // การวาดกราฟผ่าน Chart.js
    if (res.history && res.history.length > 0) {
      if (playerChartInstance) {
        playerChartInstance.destroy();
      }

      const ctx = document.getElementById('playerTelemetryChart').getContext('2d');
      
      let labels = [];
      let dataPoints = [];
      let cumulativeScores = []; 
      let runningTotal = 0;

      res.history.forEach((h, i) => {
        labels.push(`R${i+1}`);
        const scoreNum = (h.score === '-' || h.score === '') ? 0 : Number(h.score);
        runningTotal += scoreNum;
        dataPoints.push(scoreNum);          
        cumulativeScores.push(runningTotal); 
      });

      let gradient = ctx.createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, teamColor + '60'); 
      gradient.addColorStop(1, teamColor + '00'); 

      playerChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [{
            data: dataPoints,
            borderColor: teamColor,
            backgroundColor: gradient,
            borderWidth: 2,
            pointBackgroundColor: '#000',
            pointBorderColor: teamColor,
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(10, 12, 16, 0.95)',
              titleColor: '#fff',
              bodyColor: teamColor,
              titleFont: { family: 'Rajdhani', size: 14, weight: 'bold' },
              bodyFont: { family: 'Rajdhani', size: 15, weight: 'bold' },
              borderColor: teamColor,
              borderWidth: 1,
              displayColors: false,
              callbacks: {
                title: function(context) {
                  const idx = context[0].dataIndex;
                  return res.history[idx].race;
                },
                label: function(context) {
                  const idx = context.dataIndex;
                  const ptsEarned = res.history[idx].score;
                  const totalSoFar = cumulativeScores[idx];
                  
                  return [
                    `Race Score: +${ptsEarned} PTS`,
                    `Total Score: ${totalSoFar} PTS`
                  ];
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(255, 255, 255, 0.05)', tickLength: 0 },
              ticks: { color: '#94a3b8', font: { family: 'Share Tech Mono', size: 10 } }
            },
            y: {
              beginAtZero: true,
              suggestedMax: 9,
              grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
              ticks: { color: '#94a3b8', font: { family: 'Share Tech Mono', size: 10 }, stepSize: 2 }
            }
          },
          interaction: {
            mode: 'index',
            intersect: false,
          }
        }
      });
        } else {
      document.getElementById('playerTelemetryChart').parentElement.innerHTML = `<div class="text-center text-muted small py-5"><i class="fa-solid fa-satellite-dish mb-2 fs-4"></i><br>NO TELEMETRY DATA</div>`;
    }
  }).catch(function(err) {
    body.innerHTML = '<div class="text-danger text-center py-4">ไม่สามารถโหลดสถิติได้ กรุณาลองใหม่อีกครั้ง</div>';
  });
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
  if (!confirm('ยืนยันการดึงตารางแข่ง?')) return; 
  showToast('กำลังดึงข้อมูลปฏิทิน...', 'success'); 
  callGAS("adminSetupNewSeasonCalendar", { pin: pin, seasonYear: year }).then(function(res) { 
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
      return; 
    } 
  }
  const lastName = cleanApi.split(" ").pop(); 
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().includes(lastName)) { 
      select.selectedIndex = i; 
      if (typeof syncAdminDriverSelects === 'function') syncAdminDriverSelects();
      return; 
    } 
  }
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
      if (d.fl) matchDriverOption('adFL', d.fl);
      if (d.url) document.getElementById('adLink').value = d.url;
      showToast(officialRes.msg, 'success');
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

    let results = { p1: '', p2: '', p3: '', p4: '' };
    (Array.isArray(drivers) ? drivers : []).forEach(d => {
      const pos = latestPositions[d.driver_number];
      if (pos === 1) results.p1 = d.full_name;
      if (pos === 2) results.p2 = d.full_name;
      if (pos === 3) results.p3 = d.full_name;
      if (pos === 4) results.p4 = d.full_name;
    });

    matchDriverOption('adP1', results.p1); 
    matchDriverOption('adP2', results.p2); 
    matchDriverOption('adP3', results.p3); 
    matchDriverOption('adP4', results.p4); 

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

function handleRegister(e) { 
  e.preventDefault(); triggerHaptic(); 
  const btn = document.getElementById('btnReg'), 
        oldHtml = btn.innerHTML,
        name = document.getElementById('regName').value.trim(), 
        team = document.getElementById('regTeam').value, 
        pinEl = document.getElementById('regPin'),
        pin = pinEl ? pinEl.value : ""; 

  if (!team) {
    showToast('กรุณาแตะเลือกทีม F1 ที่ชื่นชอบก่อนครับ', 'error');
    toggleRegTeamDropdown(true);
    return;
  }
        
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังลงทะเบียน...';
  callGAS("registerPlayer", { playerName: name, teamName: team, pin: pin })
    .then(function(res) { 
      showToast(res.msg, res.success ? 'success' : 'error'); 
      if (res.success) { 
        localStorage.setItem('f1_player_name', name); 
        localStorage.setItem('f1_player_pin', pin); 
        syncOneSignalUser(name);
        document.getElementById('regName').value = ''; 
        if (pinEl) pinEl.value = ''; 
        resetRegTeamPicker();
        regModalInstance.hide(); 
        forceRefreshData(); 
        showTab('tab-pred', document.querySelectorAll('.f1-nav-link')[1]); 
      }
    })
    .catch(function(err) {
      showToast('ลงทะเบียนไม่สำเร็จ: ' + err.message, 'error');
    })
    .finally(function() {
      btn.disabled = false;
      btn.innerHTML = oldHtml;
    }); 
}

// --- ระบบตัวเลือกทีมโปรดพร้อมโลโก้จริง (Custom F1 Team Logo Picker) ---
const REG_TEAMS_LIST = [
  "Ferrari", "Red Bull Racing", "McLaren", "Mercedes", "Aston Martin",
  "Alpine", "Williams", "VCARB", "Audi", "Haas", "Cadillac"
];

function initRegTeamLogoPicker() {
  const menu = document.getElementById('regTeamDropdownMenu');
  if (!menu) return;

  menu.innerHTML = REG_TEAMS_LIST.map(function(teamName) {
    const rawLogo = (typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[teamName])
      ? STANDINGS_TEAM_LOGOS[teamName]
      : ((typeof TEAM_LOGOS !== 'undefined' && TEAM_LOGOS[teamName]) ? TEAM_LOGOS[teamName] : '');
    const logoSrc = getDriveDirectLink(rawLogo);
    const tColor = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teamName]) ? TEAM_COLORS[teamName] : '#e10600';

    return '<div class="reg-team-option" data-team="' + teamName + '" style="--opt-team-color: ' + tColor + ';" onclick="selectRegTeamOption(\'' + teamName + '\')">' +
             '<div class="d-flex align-items-center gap-3">' +
               (logoSrc ? '<img src="' + logoSrc + '" class="reg-team-logo-badge" alt="' + teamName + '">' : '') +
               '<span class="reg-team-opt-name">' + teamName + '</span>' +
             '</div>' +
             '<i class="fa-solid fa-circle-check reg-team-check"></i>' +
           '</div>';
  }).join('');

  // ปิดเมนูอัตโนมัติเมื่อแตะพื้นที่อื่นนอกกล่องเลือกทีม
  document.addEventListener('click', function(ev) {
    const wrap = document.getElementById('regTeamPickerWrapper');
    if (wrap && !wrap.contains(ev.target)) {
      toggleRegTeamDropdown(false);
    }
  });
}

function toggleRegTeamDropdown(forceState) {
  const menu = document.getElementById('regTeamDropdownMenu');
  const btn = document.getElementById('regTeamTriggerBtn');
  if (!menu || !btn) return;
  const shouldOpen = typeof forceState === 'boolean' ? forceState : menu.classList.contains('d-none');
  if (shouldOpen) {
    menu.classList.remove('d-none');
    btn.classList.add('open');
  } else {
    menu.classList.add('d-none');
    btn.classList.remove('open');
  }
}

function selectRegTeamOption(teamName) {
  triggerHaptic();
  const hiddenInput = document.getElementById('regTeam');
  const displayEl = document.getElementById('regTeamSelectedDisplay');
  const btn = document.getElementById('regTeamTriggerBtn');
  if (hiddenInput) hiddenInput.value = teamName;

  const rawLogo = (typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[teamName])
    ? STANDINGS_TEAM_LOGOS[teamName]
    : ((typeof TEAM_LOGOS !== 'undefined' && TEAM_LOGOS[teamName]) ? TEAM_LOGOS[teamName] : '');
  const logoSrc = getDriveDirectLink(rawLogo);
  const tColor = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teamName]) ? TEAM_COLORS[teamName] : '#e10600';

  if (btn) btn.style.setProperty('--picked-team-color', tColor);
  if (displayEl) {
    displayEl.innerHTML =
      (logoSrc ? '<img src="' + logoSrc + '" class="reg-team-logo-badge" alt="' + teamName + '">' : '') +
      '<span class="fw-bold text-white" style="font-family:\'Rajdhani\',sans-serif; letter-spacing:0.5px; font-size:1rem;">' + teamName + '</span>';
  }

  document.querySelectorAll('#regTeamDropdownMenu .reg-team-option').forEach(function(opt) {
    opt.classList.toggle('selected', opt.getAttribute('data-team') === teamName);
  });

  toggleRegTeamDropdown(false);
}

function resetRegTeamPicker() {
  const hiddenInput = document.getElementById('regTeam');
  const displayEl = document.getElementById('regTeamSelectedDisplay');
  const btn = document.getElementById('regTeamTriggerBtn');
  if (hiddenInput) hiddenInput.value = '';
  if (btn) btn.style.removeProperty('--picked-team-color');
  if (displayEl) displayEl.innerHTML = '<span class="text-secondary">-- แตะเลือกทีมโปรดของคุณ --</span>';
  document.querySelectorAll('#regTeamDropdownMenu .reg-team-option').forEach(function(opt) {
    opt.classList.remove('selected');
  });
}

async function handlePrediction(e) { 
  e.preventDefault(); triggerHaptic(); 
  const player = localStorage.getItem('f1_player_name'); 
  if (!player) { loginGateModalInstance.show(); return; } 
  
  const rSel = document.getElementById('selRace');
  if (!rSel.value) { showToast('กรุณาเลือกสนามแข่งขันก่อนครับ', 'error'); return; }

  // ตรวจสอบช่อง Sprint (กรณีเป็นสัปดาห์ Sprint + Main)
  const sp1 = document.getElementById('spPos1') ? document.getElementById('spPos1').value : '',
        sp2 = document.getElementById('spPos2') ? document.getElementById('spPos2').value : '',
        sp3 = document.getElementById('spPos3') ? document.getElementById('spPos3').value : '',
        sp4 = document.getElementById('spPos4') ? document.getElementById('spPos4').value : '';

  if (pairedSprintRaceId && (!sp1 || !sp2 || !sp3 || !sp4)) {
    showToast('กรุณาเลือกนักแข่งฝั่ง ⚡ SPRINT ให้ครบทั้ง P1 - P4 ด้วยครับ', 'error');
    return;
  }
  
  const p1 = document.getElementById('pos1').value, 
        p2 = document.getElementById('pos2').value, 
        p3 = document.getElementById('pos3').value, 
        p4 = document.getElementById('pos4').value,
        fl = document.getElementById('posFL').value; 
        
  if (!p1 || !p2 || !p3 || !p4) {
    showToast('กรุณาแตะการ์ดเลือกนักแข่งฝั่ง Main Race ให้ครบทั้ง P1 - P4 ครับ', 'error');
    return;
  }

  const btn = document.getElementById('btnPred');
  const oldHtml = btn.innerHTML;
  const playerPin = localStorage.getItem('f1_player_pin') || '';
  btn.disabled = true; 
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>TRANSMITTING...';

  try {
    let spResult = null;
    // 1. ถ้าเป็นสัปดาห์ Sprint ส่งคำทาย Sprint ไปบันทึกก่อน
    if (pairedSprintRaceId) {
      spResult = await callGAS("submitPrediction", {
        pin: playerPin,
        data: { playerName: player, raceId: pairedSprintRaceId, type: 'Sprint', p1: sp1, p2: sp2, p3: sp3, p4: sp4, fl: '' }
      });
      if (!spResult || !spResult.success) {
        showToast((spResult && spResult.msg) || 'บันทึกฝั่ง Sprint ไม่สำเร็จ', 'error');
        return;
      }
    }

    // 2. ส่งคำทาย Main Race ต่อเนื่องทันที
    const mainResult = await callGAS("submitPrediction", { 
      pin: playerPin, 
      data: { playerName: player, raceId: rSel.value, type: rSel.options[rSel.selectedIndex].dataset.type, p1: p1, p2: p2, p3: p3, p4: p4, fl: fl } 
    });

    if (mainResult && mainResult.success) {
      showToast(pairedSprintRaceId ? 'บันทึกโพยทั้ง Sprint และ Main Race เรียบร้อยแล้ว!' : mainResult.msg, 'success');
      document.getElementById('savedPredAlert').style.display = 'block'; 
      document.getElementById('savedPredTime').innerText = 'บันทึกเมื่อ: ' + mainResult.submittedAt; 

      let summaryHtml = '';
      if (pairedSprintRaceId) {
        summaryHtml += '<div class="text-info mb-1"><strong>⚡ SPRINT:</strong> ' + escapeHtml(sp1) + ' | ' + escapeHtml(sp2) + ' | ' + escapeHtml(sp3) + ' | ' + escapeHtml(sp4) + '</div>';
      }
      summaryHtml += '<div><strong>🏁 MAIN:</strong> ' + escapeHtml(p1) + ' | ' + escapeHtml(p2) + ' | ' + escapeHtml(p3) + ' | ' + escapeHtml(p4) + (fl ? ' | <strong>FL:</strong> ' + escapeHtml(fl) : '') + '</div>';
      document.getElementById('savedPredContent').innerHTML = summaryHtml;
      forceRefreshData();
    } else {
      showToast((mainResult && mainResult.msg) || 'บันทึก Main Race ไม่สำเร็จ', 'error');
    }
  } catch (err) {
    showToast('ส่งคำทายไม่สำเร็จ: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = oldHtml;
  }
}

function handleAdminSubmit(e) { 
  e.preventDefault(); 
  const pinVal = document.getElementById('adminPin').value;
  if (!pinVal) { showToast('กรุณากรอก Admin PIN ด้านบนสุดก่อนครับ', 'error'); return; }

  const p1 = document.getElementById('adP1').value,
        p2 = document.getElementById('adP2').value,
        p3 = document.getElementById('adP3').value,
        p4 = document.getElementById('adP4').value;

  if (new Set([p1, p2, p3, p4]).size < 4) {
    showToast('⚠️ พบชื่อนักแข่งซ้ำกันใน P1 - P4 กรุณาตรวจสอบก่อนตัดคะแนน!', 'error');
    return;
  }

  if (!confirm('ยืนยันบันทึกผลการแข่งขันและประมวลผลคะแนนทั้งลีก?')) return; 
  const btn = document.getElementById('btnAdmin'), 
        oldHtml = btn.innerHTML,
        rSel = document.getElementById('adminRace'); 
  btn.disabled = true; 
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังบันทึกและตัดคะแนน...';

  callGAS("saveResultAndCalculate", { pin: pinVal, resultData: { raceId: rSel.value, type: rSel.options[rSel.selectedIndex].dataset.type, p1: p1, p2: p2, p3: p3, p4: p4, fl: document.getElementById('adFL').value, link: document.getElementById('adLink').value } })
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

function updateAdminPinStatus() {
  const pinInput = document.getElementById('adminPin');
  const bar = document.getElementById('adminPinWrapper');
  const icon = document.getElementById('adminPinIcon');
  const statusTxt = document.getElementById('adminPinStatusText');
  if (!pinInput || !bar) return;

  if (pinInput.value.trim().length >= 4) {
    bar.classList.add('unlocked');
    if (icon) icon.className = 'fa-solid fa-unlock-keyhole text-success';
    if (statusTxt) statusTxt.innerText = 'READY';
  } else {
    bar.classList.remove('unlocked');
    if (icon) icon.className = 'fa-solid fa-lock text-secondary';
    if (statusTxt) statusTxt.innerText = 'LOCKED';
  }
}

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
  const ids = ['adP1', 'adP2', 'adP3', 'adP4', 'adFL'];
  const top4Vals = [];
  ids.forEach(function(id, idx) {
    const sel = document.getElementById(id);
    const wrap = document.getElementById('wrap-' + id);
    if (!sel || !wrap) return;
    const val = sel.value;
    const color = (val && typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[val]) ? DRIVER_INFO[val].color : 'transparent';
    wrap.style.setProperty('--sel-team-color', color);
    wrap.classList.remove('dup-error');
    if (idx < 4 && val) top4Vals.push({ id: id, val: val });
  });

  // ตรวจจับชื่อนักแข่งซ้ำในช่อง P1 - P4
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

function refreshRaceCenter() {
  triggerHaptic();
  if (isRefreshing) return;
  isRefreshing = true;

  const currentCenterRaceId = document.getElementById('selCenterRace').value;
  const current2025RaceId = document.getElementById('sel2025Race').value;
  
  const refreshBtns = document.querySelectorAll('.fa-rotate');
  refreshBtns.forEach(btn => btn.classList.add('fa-spin'));

  callGAS("getInitData").then(function(data) {
    isRefreshing = false;
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    if(!data) return;
    
    localStorage.setItem('f1_cached_data', JSON.stringify(data));
    renderUI(data);
    
    if (currentCenterRaceId && document.getElementById('selCenterRace')) {
      document.getElementById('selCenterRace').value = currentCenterRaceId;
      onCenterRaceChange();
    }
    if (current2025RaceId && document.getElementById('sel2025Race')) {
      document.getElementById('sel2025Race').value = current2025RaceId;
      on2025RaceChange();
    }
    
    showToast('อัปเดตข้อมูลและรูปภาพล่าสุดแล้ว!', 'success');
  }).catch(function(err) { 
    isRefreshing = false;
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    showToast('Error: ' + err, 'error'); 
  });
}

function switchStandings(type) {
  const views = {
    'user': document.getElementById('user-standings-view'),
    'driver': document.getElementById('driver-standings-view'),
    'team': document.getElementById('team-standings-view'),
    'results': document.getElementById('results-standings-view') 
  };
  const btns = {
    'user': document.getElementById('btn-user-standings'),
    'driver': document.getElementById('btn-driver-standings'),
    'team': document.getElementById('btn-team-standings'),
    'results': document.getElementById('btn-results-standings') 
  };

  Object.keys(views).forEach(key => {
    if (views[key]) views[key].classList.add('d-none');
    if (btns[key]) btns[key].classList.remove('active');
  });

  if (views[type]) views[type].classList.remove('d-none');
  if (btns[type]) btns[type].classList.add('active');

    if (type === 'results') {
    const rSel = document.getElementById('selResultsRace');
    if (rSel && rSel.options.length <= 1) {
      loadOpenF1Meetings();
    }
  } else if (type === 'driver' && (!window.f1DriverStandingsMap || Object.keys(window.f1DriverStandingsMap).length === 0)) {
    fetchF1Standings(true);
  }

  const checkCard = document.getElementById('checkResultCard');
  if (checkCard) {
    if (type === 'user') checkCard.style.display = 'block'; 
    else checkCard.style.display = 'none';  
  }
}

function initOfficialStandingsDOM() {
  const driverListEl = document.getElementById('driverStandingsList');
  if (driverListEl) {
    driverListEl.innerHTML = Object.keys(DRIVER_INFO).map((fullName, idx) => {
      const info = DRIVER_INFO[fullName];
      const parts = fullName.split(' ');
      const shortName = parts[0].charAt(0) + '. ' + parts.slice(1).join(' ');
      const headshotUrl = getDriveDirectLink(info.headshot || info.img);
      const displayTeam = info.standingsTeam || info.team;

      return `
        <div class="f1-standings-row" data-position="${idx + 1}" style="cursor:pointer;" onclick="openDriverHero('${fullName}', this)">
          <div class="col-pos">${idx + 1}</div>
          <div class="col-driver">
            <img src="${headshotUrl}" alt="${shortName}" class="driver-headshot" loading="lazy" decoding="async">
            <div class="driver-info">
              <div class="driver-name text-white">${shortName}</div>
              <div class="team-name m-0" style="color: ${info.color};">${displayTeam}</div>
            </div>
          </div>
          <div class="col-pts text-white">0</div>
        </div>`;
    }).join('');
  }

  const teamListEl = document.getElementById('teamStandingsList');
  if (teamListEl) {
    const mainTeams = ["Ferrari", "Red Bull Racing", "McLaren", "Mercedes", "Aston Martin", "Alpine", "Williams", "VCARB", "Audi", "Haas", "Cadillac"];
    teamListEl.innerHTML = mainTeams.map((teamName, idx) => {
      const color = TEAM_COLORS[teamName] || "#ffffff";
      const bgLogo = getDriveDirectLink(STANDINGS_TEAM_LOGOS[teamName] || TEAM_LOGOS[teamName] || "");
      const car = getDriveDirectLink(TEAM_CARS[teamName] || "");
      const safeTeam = teamName.replace(/'/g, "\\'");
      return `
        <div class="team-card f1-standings-row" data-position="${idx + 1}" style="--team-color: ${color}; cursor: pointer;" onclick="openTeamHero('${safeTeam}', this)">
          <div class="team-card-left">
            <span class="team-pos col-pos">${idx + 1}</span>
            <span class="team-name driver-name">${teamName}</span>
          </div>
          <div class="team-card-center">
            <img src="${bgLogo}" class="team-bg-logo" alt="${teamName} Logo" loading="lazy" decoding="async">
            <img src="${car}" class="team-car-img" alt="${teamName} Car" loading="lazy" decoding="async">
          </div>
          <div class="team-card-right">
            <span class="team-pts col-pts">0</span><span class="pts-label">PTS</span>
          </div>
        </div>`;
    }).join('');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initOfficialStandingsDOM();
  // โชว์คะแนนล่าสุดที่จำไว้ในเครื่องขึ้นจอก่อนทันที 0ms (ไม่ปล่อยให้เห็นเลข 0 ค้าง) แล้วค่อยดึงสดเบื้องหลัง!
  if (typeof hydrateStandingsFromLocalInstant === 'function' && hydrateStandingsFromLocalInstant()) {
    fetchF1Standings(false);
    fetchF1TeamStandings(false);
  } else {
    fetchF1Standings(true);
    fetchF1TeamStandings(true);
  }
});

function animateCountUp(element, target, duration = 2200) {
  let startTimestamp = null;
  const targetNum = parseInt(String(target).replace(/,/g, '').trim(), 10) || 0;
  
  if (targetNum === 0) {
    element.innerText = "0";
    return;
  }
  
  const step = (timestamp) => {
    if (!startTimestamp) startTimestamp = timestamp;
    const progress = Math.min((timestamp - startTimestamp) / duration, 1);
    const easeProgress = 1 - Math.pow(1 - progress, 3); 
    element.innerText = Math.floor(easeProgress * targetNum);
    
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      element.innerText = targetNum;
    }
  };
  window.requestAnimationFrame(step);
}

async function loadOpenF1Meetings() {
  const rSel = document.getElementById('selResultsRace');
  if (!rSel) return;
  
  rSel.innerHTML = '<option value="" disabled selected>-- กำลังโหลดข้อมูลสนาม 2026 --</option>';
  
  try {
        let meetings = null;
    const cachedMeetings = sessionStorage.getItem('openF1_meetings_2026');
    
    if (cachedMeetings) {
      meetings = JSON.parse(cachedMeetings);
    } else {
      meetings = await fetchOpenF1Cached('https://api.openf1.org/v1/meetings?year=2026', 600000);
      sessionStorage.setItem('openF1_meetings_2026', JSON.stringify(meetings));
    }

    const now = new Date();
    const startedMeetings = (Array.isArray(meetings) ? meetings : []).filter(m => {
      const startDate = new Date(m.date_start);
      const isTesting = (m.meeting_name || '').toLowerCase().includes('testing');
      return startDate <= now && !isTesting;
    });
    
    if (startedMeetings.length === 0) {
      rSel.innerHTML = '<option value="" disabled selected>-- ยังไม่มีสนามที่ทำการแข่งขันในปี 2026 --</option>';
      return;
    }

    startedMeetings.sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
    
    let opts = '<option value="" disabled selected>-- เลือกสนาม --</option>';
    startedMeetings.forEach(m => {
      opts += `<option value="${m.meeting_key}">🏁 ${m.meeting_name}</option>`;
    });
    rSel.innerHTML = opts;

    const latestMeeting = startedMeetings[startedMeetings.length - 1];
    rSel.value = latestMeeting.meeting_key;
    onResultsRaceChange();
    
  } catch (error) {
    console.error('OpenF1 Meetings Error:', error);
    // หากโดน Block (429) หรือมีปัญหาขัดข้อง ให้แสดงข้อความนี้
    rSel.innerHTML = '<option value="" disabled selected>เชื่อมต่อฐานข้อมูลล่าช้า (API Limit)</option>';
  }
}

async function onResultsRaceChange() {
  const rSel = document.getElementById('selResultsRace');
  const meetingKey = rSel.value;
  if (!meetingKey) return;
  
  const btnGroup = document.getElementById('resultsSessionBtnGroup');
  btnGroup.innerHTML = '<span class="text-secondary small"><i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังโหลด Sessions...</span>';
  
  try {
        const sessions = await fetchOpenF1Cached(`https://api.openf1.org/v1/sessions?meeting_key=${meetingKey}`, 300000);
    
    const now = new Date();
    
    const startedSessions = (Array.isArray(sessions) ? sessions : []).filter(s => {
      return new Date(s.date_start) <= now;
    });
    
    startedSessions.sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
    
    if (startedSessions.length === 0) {
      btnGroup.innerHTML = '';
      document.getElementById('resultsSessionDataList').innerHTML = '<div class="text-center text-secondary py-4">ยังไม่มีเซสชันที่เริ่มแข่งขันในสนามนี้</div>';
      return;
    }

    const lastIdx = startedSessions.length - 1;
    btnGroup.innerHTML = startedSessions.map((s, index) => 
      `<button class="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1 ${index === lastIdx ? 'active text-white border-white' : ''}" style="font-family: 'Rajdhani', sans-serif; font-weight: 700;" onclick="loadResultsSessionData('${s.session_key}', this)">${s.session_name.toUpperCase()}</button>`
    ).join('');
    
    loadResultsSessionData(startedSessions[lastIdx].session_key, btnGroup.lastElementChild);
    
  } catch (error) {
    btnGroup.innerHTML = '<span class="text-danger small">โหลดเซสชันล้มเหลว</span>';
  }
}

function refreshTelemetryDashboard(sessionKey = 'latest') {
  triggerHaptic();
  
  if (typeof loadTelemetryHUD === 'function') {
    loadTelemetryHUD(sessionKey);
  } else {
    console.warn("ไม่พบฟังก์ชัน loadTelemetryHUD กรุณาตรวจสอบไฟล์ api-service.js");
  }
}

let communityChartInstance = null;

function renderConsensusChart(predictionsData, isParcFermeClosed) {
  const lockOverlay = document.getElementById('parcFermeLock');
  const totalBadge = document.getElementById('totalVotersBadge');
  const flTextEl = document.getElementById('consensusFlText');
  const flPercentEl = document.getElementById('consensusFlPercent');
  const flBarEl = document.getElementById('consensusFlBar');
  
  const totalVotes = predictionsData.length;
  if (totalBadge) {
    totalBadge.innerHTML = `${totalVotes} PADDOCK PASSES`;
  }

  if (lockOverlay) {
    lockOverlay.style.display = !isParcFermeClosed ? 'flex' : 'none';
  }

  // รีเซ็ตค่า Fastest Lap ก่อนเสมอ ป้องกันค่าค้างจากสนามก่อนหน้า
  if (flTextEl) flTextEl.innerHTML = `<i class="fa-solid fa-bolt text-info"></i> เต็ง Fastest Lap: --`;
  if (flPercentEl) flPercentEl.innerText = `0% (0/0)`;
  if (flBarEl) flBarEl.style.width = `0%`;

  if (totalVotes === 0) {
    if (communityChartInstance) {
      communityChartInstance.destroy();
      communityChartInstance = null;
    }
    return;
  }

  let p1Counts = {};
  let flCounts = {};

  predictionsData.forEach(p => {
    const p1 = p.p1 || p.pos1; 
    const fl = p.fl || p.posFL;
    
    if (p1) p1Counts[p1] = (p1Counts[p1] || 0) + 1;
    if (fl) flCounts[fl] = (flCounts[fl] || 0) + 1;
  });

  const p1Labels = Object.keys(p1Counts);
  const p1Data = Object.values(p1Counts);
  const p1Colors = p1Labels.map(name => (DRIVER_INFO[name] && DRIVER_INFO[name].color) ? DRIVER_INFO[name].color : '#888888');

  const canvasEl = document.getElementById('p1PredictionChart');
  if (!canvasEl) return;
  const ctx = canvasEl.getContext('2d');
  
  if (communityChartInstance) {
    communityChartInstance.destroy();
  }

  communityChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: p1Labels,
      datasets: [{
        data: p1Data,
        backgroundColor: p1Colors,
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '75%', 
      plugins: {
        legend: {
          position: 'right', 
          labels: { 
            color: '#ffffff', 
            font: { family: 'Kanit', size: 10 },
            boxWidth: 10,
            padding: 15,
            generateLabels: function(chart) {
              const data = chart.data;
              if (data.labels.length && data.datasets.length) {
                const dataset = data.datasets[0];
                const total = dataset.data.reduce((acc, val) => acc + val, 0);
                
                return data.labels.map(function(label, i) {
                  const value = dataset.data[i];
                  const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                  const color = dataset.backgroundColor[i];
                  
                  return {
                    text: `${label} (${percentage}% - ${value}/${total})`,
                    fillStyle: color,
                    strokeStyle: color,
                    fontColor: '#ffffff',
                    lineWidth: 0,
                    hidden: isNaN(dataset.data[i]) || chart.getDatasetMeta(0).data[i].hidden,
                    index: i
                  };
                });
              }
              return [];
            }
          }
        }
      }
    }
  });

  let topFlDriver = "-";
  let topFlCount = 0;
  
  for (const [driver, count] of Object.entries(flCounts)) {
    if (count > topFlCount) {
      topFlCount = count;
      topFlDriver = driver;
    }
  }

  if (topFlCount > 0) {
    const flPercent = Math.round((topFlCount / totalVotes) * 100);
    if (flTextEl) flTextEl.innerHTML = `<i class="fa-solid fa-bolt text-info"></i> เต็ง Fastest Lap: ${topFlDriver}`;
    if (flPercentEl) flPercentEl.innerText = `${flPercent}% (${topFlCount}/${totalVotes})`;
    if (flBarEl) flBarEl.style.width = `${flPercent}%`;
  }
}
function getShortDriverName(fullName) {
  if (!fullName || fullName === '-') return '-';
  const parts = fullName.trim().split(' ');
  return parts.length > 1 ? parts[parts.length - 1] : fullName;
}

function loadCommunityPredictions() {
  const raceId = document.getElementById('selCommRace').value; 
  const box = document.getElementById('commContent'); 
  
  const consensusBox = document.getElementById('consensusContainer');
  if (consensusBox) {
    consensusBox.style.display = 'block';
  }

  box.innerHTML = '<div class="text-center text-secondary py-4"><i class="fa-solid fa-spinner fa-spin me-2"></i>กำลังดึงตั๋วโพยเพื่อน...</div>';

  const currentRace = globalRaces.find(function(r) { return r.id === raceId; });
  const isCalculated = currentRace && currentRace.status === 'CALCULATED';

  callGAS("getCommunityPredictions", { raceId: raceId }).then(function(res) {
    const predictionsData = res.data || res.predictions || []; 
    
    if (typeof renderConsensusChart === "function") {
      renderConsensusChart(predictionsData, res.locked);
    }

    if (!res.locked) { 
      box.innerHTML = 
        '<div class="locked-ticket-card">' +
          '<div class="rubber-stamp-locked"><i class="fa-solid fa-lock me-2"></i>LOCKED</div>' +
          '<div class="text-white fw-bold mb-1" style="font-family:\'Rajdhani\',sans-serif; font-size:1.05rem; letter-spacing:0.5px;">PADDOCK PARC FERMÉ</div>' +
          '<div class="small text-secondary">' + (res.msg || 'ข้อมูลถูกซ่อนไว้จนกว่าจะหมดเวลา') + '</div>' +
        '</div>'; 
      return; 
    } 

    box.innerHTML = ''; 
    if (predictionsData.length === 0) {
      box.innerHTML = '<div class="text-center text-secondary small py-4">ยังไม่มีผู้ทายผลในสนามนี้</div>';
      return;
    }

    predictionsData.forEach(function(p, index) {
      const p1 = p.p1 || p.pos1 || '-';
      const p2 = p.p2 || p.pos2 || '-';
      const p3 = p.p3 || p.pos3 || '-';
      const p4 = p.p4 || p.pos4 || '-';
      const fl = p.fl || p.posFL || '';

      const c1 = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[p1]) ? DRIVER_INFO[p1].color : '#64748b';
      const c2 = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[p2]) ? DRIVER_INFO[p2].color : '#64748b';
      const c3 = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[p3]) ? DRIVER_INFO[p3].color : '#64748b';
      const c4 = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[p4]) ? DRIVER_INFO[p4].color : '#64748b';

      let stubContent = '';
      if (isCalculated || Number(p.score) > 0) {
        stubContent = 
          '<div class="ticket-pts-val text-warning">' + (p.score || 0) + '</div>' +
          '<div class="ticket-pts-lbl">POINTS</div>';
      } else {
        stubContent = 
          '<div class="ticket-pending-stamp">LOCKED IN</div>' +
          '<div class="ticket-pts-lbl mt-1">WAITING</div>';
      }

      const passNum = String(index + 1).padStart(2, '0');
      const playerName = p.playerName || p.player || 'Unknown';

      const cardHtml = `
        <div class="pred-ticket">
           <div class="ticket-main">
             <div class="ticket-player-header">
               <div class="ticket-player-name"><i class="fa-solid fa-id-badge text-danger me-2"></i>${playerName}</div>
               <span class="ticket-pass-tag">PASS #${passNum}</span>
             </div>
             <div class="ticket-picks-grid">
               <div class="ticket-pick-item"><span class="ticket-pos-pill p1">P1</span><span class="ticket-driver-dot" style="background:${c1}"></span><span class="ticket-driver-txt">${getShortDriverName(p1)}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill p2">P2</span><span class="ticket-driver-dot" style="background:${c2}"></span><span class="ticket-driver-txt">${getShortDriverName(p2)}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill p3">P3</span><span class="ticket-driver-dot" style="background:${c3}"></span><span class="ticket-driver-txt">${getShortDriverName(p3)}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill">P4</span><span class="ticket-driver-dot" style="background:${c4}"></span><span class="ticket-driver-txt">${getShortDriverName(p4)}</span></div>
             </div>
             ${fl ? `<div class="ticket-fl-bar"><i class="fa-solid fa-bolt"></i><span>FL: ${getShortDriverName(fl)}</span></div>` : ''}
           </div>
           <div class="ticket-stub">
             ${stubContent}
           </div>
         </div>
      `;
      box.insertAdjacentHTML('beforeend', cardHtml);
    });
    
  }).catch(function(err) {
      console.error("Community Error:", err);
      box.innerHTML = '<div class="text-center text-danger small py-4">เกิดข้อผิดพลาดในการโหลดข้อมูล<br><span style="font-size:0.7rem; color:#888;">(กรุณารีเฟรช)</span></div>';
  });
}

// =========================================================
// 📰 LATEST PADDOCK NEWS (ระบบดึงข่าวอัตโนมัติจาก RSS)
// =========================================================
let paddockNewsItemsCache = [];
let currentNewsIndex = 0;
let newsReaderModalInstance = null;
let isNewsShowingThai = false;
const newsThaiTranslationCache = {};

function stripHtmlToCleanText(htmlStr) {
  if (!htmlStr) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = htmlStr;
  // แยกย่อหน้าให้อ่านง่ายและลบแท็ก HTML ที่ติดมาจาก RSS ออกทั้งหมด
  tmp.querySelectorAll('script, style, figure, img, iframe').forEach(function(el) { el.remove(); });
  return (tmp.textContent || tmp.innerText || '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

  const F1_NEWS_FEEDS = [
  {
    name: 'Formula1.com',
    urls: [
      'https://www.formula1.com/content/fom-website/en/latest/all.xml',
      'https://www.formula1.com/en/latest/all.xml'
    ]
  },
  {
    name: 'Motorsport.com',
    urls: [
      'https://www.motorsport.com/rss/f1/news/'
    ]
  },
  {
    name: 'Crash.net',
    urls: [
      'https://www.crash.net/rssnewsfeeds/f1',
      'https://www.crash.net/id/rss/1',
      'https://rss.crash.net/crash_f1.xml'
    ]
  },
  {
    name: 'GPFans.com',
    urls: [
      'https://www.gpfans.com/en/rss.xml'
    ]
  },
  {
    name: 'F1i.com',
    urls: [
      'https://f1i.com/feed',
      'https://en.f1i.com/news/feed'
    ]
  }
];

const newsOgImageMapCache = (function() {
  try {
    return JSON.parse(localStorage.getItem('f1_news_og_img_v1') || '{}') || {};
  } catch (e) {
    return {};
  }
})();

function normalizeNewsImgUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let u = rawUrl.trim().replace(/&amp;/g, '&');
  if (u.startsWith('//')) u = 'https:' + u;
  if (!u.startsWith('http')) return '';
  if (/1x1|pixel|spacer|avatar|icon/i.test(u)) return '';
  return u;
}

function extractImgFromHtmlStr(htmlStr) {
  if (!htmlStr) return '';
  const str = String(htmlStr);
  const patterns = [
    /<img[^>]+(?:data-src|data-lazy-src|data-original)=["']([^"']+)["']/i,
    /<img[^>]+srcset=["']([^"'\s,]+)/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = str.match(patterns[i]);
    if (m && m[1]) {
      const clean = normalizeNewsImgUrl(m[1]);
      if (clean) return clean;
    }
  }
  return '';
}

function handleNewsImgFallback(imgEl, defaultCover) {
  if (!imgEl) return;
  const rawUrl = imgEl.dataset.rawSrc || '';
  const stage = imgEl.dataset.fallbackStage || '0';
  if (stage === '0' && rawUrl && rawUrl !== defaultCover && !rawUrl.includes('wsrv.nl')) {
    imgEl.dataset.fallbackStage = '1';
    imgEl.src = 'https://wsrv.nl/?url=' + encodeURIComponent(rawUrl) + '&w=900&output=webp';
    return;
  }
  imgEl.onerror = null;
  imgEl.src = defaultCover;
}

async function resolveArticleOgImage(articleUrl) {
  if (!articleUrl || articleUrl === '#') return '';
  if (newsOgImageMapCache[articleUrl]) return newsOgImageMapCache[articleUrl];

  // ชั้นที่ 1: ดึงภาพปก og:image ผ่าน Microlink API
  try {
    const c1 = new AbortController();
    const t1 = setTimeout(function() { c1.abort(); }, 4500);
    const r1 = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(articleUrl), { signal: c1.signal })
      .finally(function() { clearTimeout(t1); });
    if (r1.ok) {
      const j1 = await r1.json();
      const found1 = normalizeNewsImgUrl(j1?.data?.image?.url || '');
      if (found1) {
        newsOgImageMapCache[articleUrl] = found1;
        try { localStorage.setItem('f1_news_og_img_v1', JSON.stringify(newsOgImageMapCache)); } catch (e) {}
        return found1;
      }
    }
  } catch (e) {}

  // ชั้นที่ 2: อ่านเมตาแท็ก og:image / twitter:image จากหน้าบทความต้นทาง
  try {
    const c2 = new AbortController();
    const t2 = setTimeout(function() { c2.abort(); }, 5000);
    const r2 = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(articleUrl), { signal: c2.signal })
      .finally(function() { clearTimeout(t2); });
    if (r2.ok) {
      const html = (await r2.text()).substring(0, 35000);
      const ogMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i) ||
                      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
      const found2 = ogMatch && ogMatch[1] ? normalizeNewsImgUrl(ogMatch[1]) : '';
      if (found2) {
        newsOgImageMapCache[articleUrl] = found2;
        try { localStorage.setItem('f1_news_og_img_v1', JSON.stringify(newsOgImageMapCache)); } catch (e) {}
        return found2;
      }
    }
  } catch (e) {}

  return '';
}

function hydrateMissingNewsImages(newsList, defaultCover) {
  newsList.forEach(function(item, idx) {
    if (!item || !item.link || (item.imgUrl && item.imgUrl !== defaultCover)) return;
    resolveArticleOgImage(item.link).then(function(realImg) {
      if (!realImg) return;
      item.imgUrl = realImg;

      const cardImgs = document.querySelectorAll('#newsScrollContainer .news-card-cinematic .news-bg-img');
      if (cardImgs[idx]) {
        cardImgs[idx].dataset.rawSrc = realImg;
        cardImgs[idx].dataset.fallbackStage = '0';
        cardImgs[idx].src = realImg;
      }

      const modalEl = document.getElementById('newsReaderModal');
      if (modalEl && modalEl.classList.contains('show') && currentNewsIndex === idx) {
        const heroImg = document.getElementById('nrHeroImg');
        if (heroImg) {
          heroImg.dataset.rawSrc = realImg;
          heroImg.dataset.fallbackStage = '0';
          heroImg.src = realImg;
        }
      }

      try {
        localStorage.setItem('f1_multi_paddock_news_v2', JSON.stringify({
          timestamp: Date.now(),
          items: paddockNewsItemsCache
        }));
      } catch (e) {}
    });
  });
}

function formatNewsRelativeTime(tsMs) {
  const diffMins = Math.max(1, Math.floor((Date.now() - tsMs) / 60000));
  const diffHrs = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays >= 1) return diffDays === 1 ? '1 day ago' : (diffDays + ' days ago');
  if (diffHrs >= 1) return diffHrs === 1 ? '1 hour ago' : (diffHrs + ' hours ago');
  return diffMins <= 2 ? 'Just now' : (diffMins + ' mins ago');
}

function parsePubDateToMs(rawDate) {
  if (!rawDate) return Date.now();
  const str = String(rawDate).trim();
  let dt = new Date(str);
  if (isNaN(dt.getTime())) {
    const isoTry = str.replace(' ', 'T') + (str.includes('Z') || /[+-]\d{2}:?\d{2}$/.test(str) ? '' : 'Z');
    dt = new Date(isoTry);
  }
  const ms = dt.getTime();
  if (isNaN(ms)) return Date.now() - 3600000;
  return Math.min(ms, Date.now());
}

let paddockNewsFetchInFlight = false;
let lastPaddockNewsSyncMs = 0;

function firstNonEmptyFeed(promises) {
  return new Promise(function(resolve) {
    let pending = promises.length;
    if (pending === 0) { resolve([]); return; }
    let done = false;
    promises.forEach(function(p) {
      Promise.resolve(p).then(function(arr) {
        if (!done && Array.isArray(arr) && arr.length > 0) {
          done = true;
          resolve(arr);
        } else {
          pending--;
          if (!done && pending <= 0) resolve([]);
        }
      }).catch(function() {
        pending--;
        if (!done && pending <= 0) resolve([]);
      });
    });
  });
}

async function fetchViaRss2JsonFast(rssUrl, sourceName, defaultCover) {
  const ctrl = new AbortController();
  const tid = setTimeout(function() { ctrl.abort(); }, 2500);
  try {
    const api = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rssUrl);
    const resp = await fetch(api, { signal: ctrl.signal });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!data || data.status !== 'ok' || !Array.isArray(data.items) || data.items.length === 0) return [];

    return data.items.slice(0, 4).map(function(item) {
      const rawBody = item.content || item.description || '';
      const linkUrl = item.link || '#';
      const pickedImg = normalizeNewsImgUrl(
        (item.enclosure && (item.enclosure.link || item.enclosure.url || item.enclosure.thumbnail)) ||
        item.thumbnail ||
        extractImgFromHtmlStr(rawBody) ||
        newsOgImageMapCache[linkUrl] ||
        ''
      );
      const tsMs = parsePubDateToMs(item.pubDate);
      const cleanDesc = stripHtmlToCleanText(rawBody);
      return {
        title: stripHtmlToCleanText(item.title || 'F1 Breaking News'),
        summary: cleanDesc || 'Tap "Read more" below to read the full coverage from the paddock.',
        imgUrl: pickedImg || defaultCover,
        link: linkUrl,
        pubMs: tsMs,
        timeText: formatNewsRelativeTime(tsMs),
        source: sourceName
      };
    });
  } catch (e) {
    return [];
  } finally {
    clearTimeout(tid);
  }
}

async function fetchViaXmlProxyFast(proxyPrefix, rssUrl, sourceName, defaultCover) {
  const ctrl = new AbortController();
  const tid = setTimeout(function() { ctrl.abort(); }, 2800);
  try {
    const resp = await fetch(proxyPrefix + encodeURIComponent(rssUrl), { signal: ctrl.signal });
    if (!resp.ok) return [];
    const xmlText = await resp.text();
    if (!xmlText || (!xmlText.includes('<item') && !xmlText.includes('<entry'))) return [];

    const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const nodes = Array.from(xmlDoc.querySelectorAll('item, entry')).slice(0, 4);
    if (nodes.length === 0) return [];

    return nodes.map(function(node) {
      const titleRaw = node.querySelector('title')?.textContent || 'F1 Breaking News';
      const linkNode = node.querySelector('link');
      const linkHref = (linkNode?.getAttribute('href') || linkNode?.textContent || '#').trim();
      const descRaw = node.querySelector('encoded, description, summary, content')?.textContent || '';
      const pubRaw = node.querySelector('pubDate, published, updated')?.textContent || '';

      let mediaImg = '';
      const enc = node.querySelector('enclosure[url], content[url], thumbnail[url]');
      if (enc && enc.getAttribute('url')) mediaImg = normalizeNewsImgUrl(enc.getAttribute('url'));
      if (!mediaImg) {
        const mediaNodes = node.getElementsByTagNameNS('*', 'content');
        for (let k = 0; k < mediaNodes.length; k++) {
          const u = normalizeNewsImgUrl(mediaNodes[k].getAttribute('url') || '');
          if (u) { mediaImg = u; break; }
        }
      }
      if (!mediaImg) {
        const thumbNodes = node.getElementsByTagNameNS('*', 'thumbnail');
        for (let k = 0; k < thumbNodes.length; k++) {
          const u = normalizeNewsImgUrl(thumbNodes[k].getAttribute('url') || '');
          if (u) { mediaImg = u; break; }
        }
      }
      if (!mediaImg) mediaImg = extractImgFromHtmlStr(descRaw) || newsOgImageMapCache[linkHref] || '';

      const tsMs = parsePubDateToMs(pubRaw);
      const cleanDesc = stripHtmlToCleanText(descRaw);
      return {
        title: stripHtmlToCleanText(titleRaw),
        summary: cleanDesc || 'Tap "Read more" below to read the full coverage from the paddock.',
        imgUrl: mediaImg || defaultCover,
        link: linkHref,
        pubMs: tsMs,
        timeText: formatNewsRelativeTime(tsMs),
        source: sourceName
      };
    });
  } catch (e) {
    return [];
  } finally {
    clearTimeout(tid);
  }
}

function fetchSingleFeedUrl(rssUrl, sourceName, defaultCover) {
  return new Promise(function(resolve) {
    let settled = false;
    let fallbackStarted = false;

    const finish = function(items) {
      if (!settled && Array.isArray(items) && items.length > 0) {
        settled = true;
        resolve(items);
      }
    };

    const startXmlFallbacks = function() {
      if (settled || fallbackStarted) return;
      fallbackStarted = true;
      firstNonEmptyFeed([
        fetchViaXmlProxyFast('https://corsproxy.io/?url=', rssUrl, sourceName, defaultCover),
        fetchViaXmlProxyFast('https://api.codetabs.com/v1/proxy?quest=', rssUrl, sourceName, defaultCover)
      ]).then(function(backupItems) {
        if (!settled) {
          settled = true;
          resolve(backupItems || []);
        }
      });
    };

    const hedgeTimer = setTimeout(startXmlFallbacks, 450);

    fetchViaRss2JsonFast(rssUrl, sourceName, defaultCover).then(function(items) {
      clearTimeout(hedgeTimer);
      if (Array.isArray(items) && items.length > 0) {
        finish(items);
      } else {
        startXmlFallbacks();
      }
    });
  });
}

function fetchSourceWithFallbackUrls(feedCfg, defaultCover) {
  return firstNonEmptyFeed(
    feedCfg.urls.map(function(u) {
      return fetchSingleFeedUrl(u, feedCfg.name, defaultCover);
    })
  );
}

function cleanAndSortNewsList(rawItems) {
  const seenTitles = new Set();
  const skipPattern = /\b(bet builder|early bets|betting markets|gambling|casino)\b/i;
  return rawItems.filter(function(item) {
    if (!item || !item.title || skipPattern.test(item.title)) return false;
    const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    if (!normTitle || seenTitles.has(normTitle)) return false;
    seenTitles.add(normTitle);
    return true;
  }).sort(function(a, b) {
    return (b.pubMs || 0) - (a.pubMs || 0);
  }).slice(0, 15);
}

function renderPaddockNewsCardsDOM(newsList, defaultCover, runOgHydrate) {
  const container = document.getElementById('newsScrollContainer');
  if (!container) return;
  paddockNewsItemsCache = newsList;

  if (container.scrollLeft > 40 && container.children.length > 0) {
    if (runOgHydrate) hydrateMissingNewsImages(newsList.slice(0, 6), defaultCover);
    return;
  }

  container.innerHTML = newsList.map(function(n, idx) {
    const freshTime = n.pubMs ? formatNewsRelativeTime(n.pubMs) : n.timeText;
    n.timeText = freshTime;
    const finalImg = (n.imgUrl && n.imgUrl !== defaultCover) ? n.imgUrl : (newsOgImageMapCache[n.link] || defaultCover);
    n.imgUrl = finalImg;
    return `
      <div class="news-card-cinematic" style="cursor:pointer;" onclick="openNewsReaderModal(${idx})">
        <img src="${finalImg}" data-raw-src="${escapeHtml(finalImg)}" data-fallback-stage="0" referrerpolicy="no-referrer" class="news-bg-img" alt="News Image" decoding="async" loading="${idx < 3 ? 'eager' : 'lazy'}" onerror="handleNewsImgFallback(this, '${defaultCover}')">
        <div class="news-gradient-overlay"></div>
        <div class="news-content-overlay">
          <div style="color: #0dcaf0; font-size: 0.75rem; font-family: 'Rajdhani', sans-serif; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.5px; text-shadow: 0 1px 3px rgba(0,0,0,0.8);">
            ${escapeHtml(freshTime)} • ${escapeHtml(n.source)}
          </div>
          <div class="news-headline-overlay">${escapeHtml(n.title)}</div>
        </div>
      </div>
    `;
  }).join('');

  if (runOgHydrate) {
    hydrateMissingNewsImages(newsList.slice(0, 6), defaultCover);
  }
}

async function loadLatestNews() {
  const container = document.getElementById('newsScrollContainer');
  const defaultCover = 'https://lh3.googleusercontent.com/d/1UPM7PH4G6QD3W-9YFb_UTcLFsLWZ2fAj';
  const cacheKey = 'f1_multi_paddock_news_v2';

  // 1. แสดงจากหน่วยความจำทันทีใน 0ms
  if (paddockNewsItemsCache && paddockNewsItemsCache.length > 0) {
    renderPaddockNewsCardsDOM(paddockNewsItemsCache, defaultCover, false);
    if (Date.now() - lastPaddockNewsSyncMs < 600000) return;
  }

  // 2. แสดงจากแคชในเครื่องทันทีใน 0ms ก่อนซิงค์ใหม่เบื้องหลัง
  let hasRenderedCache = paddockNewsItemsCache && paddockNewsItemsCache.length > 0;
  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (!hasRenderedCache && cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        renderPaddockNewsCardsDOM(parsed.items, defaultCover, false);
        hasRenderedCache = true;
        if (parsed.timestamp && (Date.now() - parsed.timestamp < 600000)) {
          lastPaddockNewsSyncMs = parsed.timestamp;
          return;
        }
      }
    }
  } catch (e) {}

  if (paddockNewsFetchInFlight) return;
  paddockNewsFetchInFlight = true;

  // 3. วาดการ์ดชุดแรกทันทีที่สำนักข่าวแรกตอบกลับ ไม่ต้องรอครบทั้ง 5 เว็บ
  let streamedRaw = [];
  let finishedCount = 0;

  try {
    await Promise.allSettled(
      F1_NEWS_FEEDS.map(function(cfg) {
        return fetchSourceWithFallbackUrls(cfg, defaultCover).then(function(items) {
          finishedCount++;
          if (Array.isArray(items) && items.length > 0) {
            streamedRaw = streamedRaw.concat(items);
            const partialSorted = cleanAndSortNewsList(streamedRaw);
            if (partialSorted.length > 0 && (!hasRenderedCache || finishedCount === F1_NEWS_FEEDS.length)) {
              renderPaddockNewsCardsDOM(partialSorted, defaultCover, false);
            }
          }
        });
      })
    );

    const finalCleaned = cleanAndSortNewsList(streamedRaw);
    if (finalCleaned.length === 0) {
      if (!hasRenderedCache && container) {
        container.innerHTML = '<div class="text-secondary small py-5 text-center w-100">ไม่สามารถเชื่อมต่อศูนย์ข่าวได้</div>';
      }
      return;
    }

    lastPaddockNewsSyncMs = Date.now();
    renderPaddockNewsCardsDOM(finalCleaned, defaultCover, true);
    try {
      localStorage.setItem(cacheKey, JSON.stringify({
        timestamp: lastPaddockNewsSyncMs,
        items: finalCleaned
      }));
    } catch (e) {}
  } catch (error) {
    console.error("Fast Multi-News Error:", error);
    if (!hasRenderedCache && container) {
      container.innerHTML = '<div class="text-danger small py-5 text-center w-100">เกิดข้อผิดพลาดในการโหลดข่าวสาร</div>';
    }
  } finally {
    paddockNewsFetchInFlight = false;
  }
}

// พรีโหลดข่าวเตรียมไว้ตั้งแต่วินาทีแรกที่เปิดแอป
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(function() {
    if (typeof loadLatestNews === 'function') loadLatestNews();
  }, 150);
});

function openNewsReaderModal(index, isSwiping) {
  if (!paddockNewsItemsCache || !paddockNewsItemsCache[index]) return;
  if (!isSwiping) triggerHaptic();

  currentNewsIndex = index;
  isNewsShowingThai = false;

  const item = paddockNewsItemsCache[index];
  const defaultCover = 'https://lh3.googleusercontent.com/d/1UPM7PH4G6QD3W-9YFb_UTcLFsLWZ2fAj';

  const imgEl = document.getElementById('nrHeroImg');
  if (imgEl) {
    const heroSrc = (item.imgUrl && item.imgUrl !== defaultCover) ? item.imgUrl : (newsOgImageMapCache[item.link] || defaultCover);
    imgEl.referrerPolicy = 'no-referrer';
    imgEl.dataset.rawSrc = heroSrc;
    imgEl.dataset.fallbackStage = '0';
    imgEl.onerror = function() { handleNewsImgFallback(imgEl, defaultCover); };
    imgEl.src = heroSrc;

    if (heroSrc === defaultCover && item.link) {
      resolveArticleOgImage(item.link).then(function(foundImg) {
        if (foundImg && currentNewsIndex === index) {
          item.imgUrl = foundImg;
          imgEl.dataset.rawSrc = foundImg;
          imgEl.dataset.fallbackStage = '0';
          imgEl.src = foundImg;
        }
      });
    }
  }

  document.getElementById('nrSourceName').textContent = item.source;
  document.getElementById('nrSourceDomainLink').href = item.link;
  document.getElementById('nrTitle').textContent = item.title;
  document.getElementById('nrSummary').textContent = item.summary;
  document.getElementById('nrTimeAgo').textContent = item.timeText;
  document.getElementById('nrReadMoreBtn').href = item.link;

  const trBtn = document.getElementById('nrTranslateBtn');
  if (trBtn) trBtn.classList.remove('translated-active');

  const scrollBody = document.getElementById('nrScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;

  const modalEl = document.getElementById('newsReaderModal');
  if (!newsReaderModalInstance) {
    newsReaderModalInstance = new bootstrap.Modal(modalEl);
    initNewsReaderSwipe(modalEl);
  }
  if (!modalEl.classList.contains('show')) {
    newsReaderModalInstance.show();
  }
}

// ปุ่ม 文A มุมขวาล่าง: แปลพาดหัวข่าวและเนื้อหาสรุปเป็นภาษาไทยในหน้าแอปทันที! (กดซ้ำสลับกลับ EN)
async function toggleNewsTranslation() {
  triggerHaptic();
  const item = paddockNewsItemsCache[currentNewsIndex];
  if (!item) return;

  const titleEl = document.getElementById('nrTitle');
  const sumEl = document.getElementById('nrSummary');
  const trBtn = document.getElementById('nrTranslateBtn');

  if (isNewsShowingThai) {
    isNewsShowingThai = false;
    titleEl.textContent = item.title;
    sumEl.textContent = item.summary;
    if (trBtn) trBtn.classList.remove('translated-active');
    return;
  }

  if (newsThaiTranslationCache[item.link]) {
    isNewsShowingThai = true;
    titleEl.textContent = newsThaiTranslationCache[item.link].title;
    sumEl.textContent = newsThaiTranslationCache[item.link].summary;
    if (trBtn) trBtn.classList.add('translated-active');
    return;
  }

  if (trBtn) trBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="font-size:1.1rem;"></i>';

  try {
    const translateText = async function(txt) {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q=' + encodeURIComponent(txt);
      const r = await fetch(url);
      const j = await r.json();
      return (j && Array.isArray(j[0])) ? j[0].map(function(seg) { return seg[0]; }).join('') : txt;
    };

    const [thTitle, thSummary] = await Promise.all([
      translateText(item.title),
      translateText(item.summary)
    ]);

    newsThaiTranslationCache[item.link] = { title: thTitle, summary: thSummary };
    if (paddockNewsItemsCache[currentNewsIndex] === item) {
      isNewsShowingThai = true;
      titleEl.textContent = thTitle;
      sumEl.textContent = thSummary;
      if (trBtn) trBtn.classList.add('translated-active');
    }
  } catch (e) {
    showToast('ไม่สามารถแปลภาษาได้ในขณะนี้', 'error');
  } finally {
    if (trBtn) trBtn.innerHTML = '<i class="fa-solid fa-language" style="font-size: 1.25rem;"></i>';
  }
}

// ปุ่มแชร์ข่าวมุมขวาล่างสุด (รองรับ iOS/Android Native Share Sheet)
async function shareCurrentNewsArticle() {
  triggerHaptic();
  const item = paddockNewsItemsCache[currentNewsIndex];
  if (!item) return;

  if (navigator.share) {
    try {
      await navigator.share({ title: item.title, text: item.title, url: item.link });
      return;
    } catch (e) {}
  }

  if (navigator.clipboard) {
    navigator.clipboard.writeText(item.title + '\n' + item.link).then(function() {
      showToast('คัดลอกลิงก์ข่าวเรียบร้อยแล้ว!', 'success');
    });
  }
}

// รองรับการปัดนิ้วซ้าย-ขวาเพื่อเลื่อนอ่านข่าวถัดไปได้ทันที
function initNewsReaderSwipe(modalEl) {
  const body = modalEl.querySelector('.bb-news-scroll-body');
  if (!body || body.dataset.swipeBound === '1') return;
  body.dataset.swipeBound = '1';

  let sx = 0, sy = 0;
  body.addEventListener('touchstart', function(e) {
    if (e.changedTouches && e.changedTouches.length > 0) {
      sx = e.changedTouches[0].screenX;
      sy = e.changedTouches[0].screenY;
    }
  }, { passive: true });

  body.addEventListener('touchend', function(e) {
    if (!e.changedTouches || e.changedTouches.length === 0 || paddockNewsItemsCache.length <= 1) return;
    const dx = e.changedTouches[0].screenX - sx;
    const dy = e.changedTouches[0].screenY - sy;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const next = (currentNewsIndex + (dx < 0 ? 1 : -1) + paddockNewsItemsCache.length) % paddockNewsItemsCache.length;
      openNewsReaderModal(next, true);
    }
  }, { passive: true });
}

// =========================================================
// 🎯 DRIVER FORM RADAR & PREDICTION HERO FLOW
// =========================================================
let heroRadarChartInstance = null;

let DRIVER_STATS = {
  "default": [80, 80, 80, 80, 80, 80]
};

const GAS_STATS_API_URL = "https://script.google.com/macros/s/AKfycbwZ_VB9I7ClOgDpd8bDkaY09CzipETJMeQPDK6Qk6JYVNPdgfXA6ZrmXDG8gYsJ9I6u/exec?action=getStats";

async function loadDriverStatsAPI() {
  try {
    const response = await fetch(GAS_STATS_API_URL);
    const result = await response.json();
    
    if (result.status === "success" && result.data) {
      DRIVER_STATS = { ...DRIVER_STATS, ...result.data };
      console.log("✅ Driver Stats Loaded via API");
    }
  } catch (error) {
    console.error("❌ Failed to fetch driver stats:", error);
  }
}

// 1. ระบบปัดนิ้วซ้าย-ขวา (Touch Swipe) แบบไร้ปุ่มรกตา สำหรับเลื่อนเทียบนักแข่ง
function initHeroHybridShowcaseUI() {
  const heroModalEl = document.getElementById('driverHeroModal');
  if (!heroModalEl) return;

  if (!document.getElementById('hybridShowcaseInlineStyles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'hybridShowcaseInlineStyles';
    styleEl.textContent =
      '.hero-driver-switch-anim { animation: heroFadeSlide 0.22s cubic-bezier(0.22, 1, 0.36, 1); }\n' +
      '@keyframes heroFadeSlide { from { opacity: 0.35; transform: translateY(8px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }';
    document.head.appendChild(styleEl);
  }

  const modalBody = heroModalEl.querySelector('.modal-body');
  if (modalBody && !modalBody.dataset.swipeBound) {
    modalBody.dataset.swipeBound = '1';

    let touchStartX = 0;
    let touchStartY = 0;
    modalBody.addEventListener('touchstart', function (e) {
      if (e.changedTouches && e.changedTouches.length > 0) {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
      }
    }, { passive: true });

    modalBody.addEventListener('touchend', function (e) {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const diffX = e.changedTouches[0].screenX - touchStartX;
      const diffY = e.changedTouches[0].screenY - touchStartY;
      if (Math.abs(diffX) > 55 && Math.abs(diffX) > Math.abs(diffY) * 1.4) {
        if (diffX < 0) navigateHeroDriver(1);
        else navigateHeroDriver(-1);
      }
    }, { passive: true });
  }

  document.addEventListener('keydown', function (e) {
    if (!heroModalEl.classList.contains('show')) return;
    if (e.key === 'ArrowLeft') navigateHeroDriver(-1);
    else if (e.key === 'ArrowRight') navigateHeroDriver(1);
  });
}

function navigateHeroDriver(direction) {
  const mBody = document.querySelector('#driverHeroModal .modal-body');
  if (mBody) mBody.scrollLeft = 0; // รีเซ็ตแกนแนวนอนให้อยู่ตรงกลางเสมอ
  if (!Array.isArray(DRIVERS) || DRIVERS.length === 0) return;
  if (!currentHeroDriver) currentHeroDriver = DRIVERS[0];
  triggerHaptic();

  let orderedList = DRIVERS;
  if (!isHeroInPredictMode) {
    const domOrder = [];
    document.querySelectorAll('#driverStandingsList .f1-standings-row').forEach(function (row) {
      const onclickAttr = row.getAttribute('onclick') || '';
      const match = onclickAttr.match(/openDriverHero\('([^']+)'/);
      if (match && match[1]) domOrder.push(match[1]);
    });
    if (domOrder.length > 0) orderedList = domOrder;
  }

  let currentIdx = orderedList.indexOf(currentHeroDriver);
  if (currentIdx === -1) currentIdx = 0;
  const nextIdx = (currentIdx + direction + orderedList.length) % orderedList.length;
  const nextDriverName = orderedList[nextIdx];

  const imgEl = document.getElementById('heroDriverImg');
  if (imgEl) {
    imgEl.classList.remove('hero-driver-switch-anim');
    void imgEl.offsetWidth;
    imgEl.classList.add('hero-driver-switch-anim');
  }

  if (isHeroInPredictMode) {
    previewDriverBeforeSelect(nextDriverName, true);
  } else {
    openDriverHero(nextDriverName, null, true);
  }
}

// =========================================================
// 📈 LAST 7 RACES FINISHING TREND ENGINE (P1-P4 ZONE + TEAM COLOR)
// =========================================================
let recent7RacesCache = null;
let recent7RacesPromise = null;

const RACE_SHORT_CODES = {
  "australia": "AUS", "australian": "AUS", "china": "CHN", "chinese": "CHN",
  "japan": "JPN", "japanese": "JPN", "bahrain": "BHR", "saudi": "SAU",
  "miami": "MIA", "emilia": "IMO", "imola": "IMO", "monaco": "MON",
  "canada": "CAN", "canadian": "CAN", "barcelona": "BCN", "spain": "ESP", "spanish": "ESP", "madrid": "MAD",
  "austria": "AUT", "austrian": "AUT", "britain": "GBR", "british": "GBR", "silverstone": "GBR",
  "belgium": "BEL", "belgian": "BEL", "hungary": "HUN", "hungarian": "HUN",
  "netherlands": "NED", "dutch": "NED", "italy": "ITA", "italian": "ITA", "monza": "ITA",
  "azerbaijan": "AZE", "baku": "AZE", "singapore": "SIN", "austin": "USA", "united states": "USA",
  "mexico": "MEX", "mexican": "MEX", "brazil": "BRA", "são paulo": "BRA", "sao paulo": "BRA",
  "las vegas": "LVG", "vegas": "LVG", "qatar": "QAT", "abu dhabi": "ABU"
};

function getShortRaceCode(nameStr, fallbackIdx) {
  const lower = String(nameStr || "").toLowerCase();
  for (const key in RACE_SHORT_CODES) {
    if (lower.includes(key)) return RACE_SHORT_CODES[key];
  }
  const cleaned = String(nameStr || "").replace(/grand prix/gi, "").trim();
  return cleaned ? cleaned.substring(0, 3).toUpperCase() : ("R" + fallbackIdx);
}

// ดึงประวัติอันดับจบจริง 7 สนามล่าสุดของนักแข่งทั้งกริด (Jolpica Live-Safe Primary + OpenF1 Bulk Fallback + Instant Cache)
async function loadRecent7RacesHistory() {
  if (recent7RacesCache && recent7RacesCache.labels && recent7RacesCache.labels.length > 0) {
    return recent7RacesCache;
  }
  if (recent7RacesPromise) return recent7RacesPromise;

  // 1. เช็กแคชสดใน localStorage ก่อน (อายุแคช 30 นาที เปิดปุ๊บติดปั๊บ 0ms!)
  let staleBackup = null;
  try {
    const raw = localStorage.getItem("f1_last7_form_v2") || localStorage.getItem("f1_last7_form_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.labels) && parsed.labels.length > 0 && parsed.driverMap) {
        staleBackup = parsed;
        if (parsed.timestamp && (Date.now() - parsed.timestamp < 1800000)) {
          recent7RacesCache = parsed;
          return parsed;
        }
      }
    }
  } catch (e) {}

  recent7RacesPromise = (async () => {
    const labels = [];
    const driverMap = {};
    Object.keys(typeof DRIVER_INFO !== "undefined" ? DRIVER_INFO : {}).forEach(name => {
      driverMap[name] = [];
    });

    // ⚡ ชั้นที่ 1: ดึงจาก Jolpica 2026 Results (ไม่เคยล็อกช่วงถ่ายทอดสด + แม่นยำเฉพาะ Main GP 100%)
    try {
      const ctrl1 = new AbortController();
      const t1 = setTimeout(() => ctrl1.abort(), 4000);
      const headResp = await fetch("https://api.jolpi.ca/ergast/f1/2026/results.json?limit=1", { signal: ctrl1.signal }).finally(() => clearTimeout(t1));
      if (headResp.ok) {
        const headJson = await headResp.json();
        const totalRows = parseInt(headJson?.MRData?.total || "0", 10);

        if (totalRows > 0) {
          // ดึงเฉพาะช่วงท้ายฤดูกาล (~9 สนามล่าสุด = ~200 แถว) จบใน 2 คำขอขนานกัน!
          const startOffset = Math.max(0, totalRows - 200);
          const offsets = [startOffset];
          if (startOffset + 100 < totalRows) offsets.push(startOffset + 100);

          const pages = await Promise.all(offsets.map(off => {
            const c = new AbortController();
            const tid = setTimeout(() => c.abort(), 4500);
            return fetch(`https://api.jolpi.ca/ergast/f1/2026/results.json?limit=100&offset=${off}`, { signal: c.signal })
              .then(r => r.ok ? r.json() : null)
              .catch(() => null)
              .finally(() => clearTimeout(tid));
          }));

          const roundsMap = {};
          pages.forEach(p => {
            const rList = p?.MRData?.RaceTable?.Races || [];
            rList.forEach(r => {
              const rk = Number(r.round);
              if (!roundsMap[rk]) {
                roundsMap[rk] = { round: rk, raceName: r.raceName || "", locality: r.Circuit?.Location?.locality || "", Results: [] };
              }
              if (Array.isArray(r.Results)) {
                roundsMap[rk].Results.push(...r.Results);
              }
            });
          });

          // คัดเฉพาะสนามที่มีผลนักแข่งครบอย่างน้อย 15 คัน (ป้องกันสนามตัดขาดจากหน้า offset แรก) แล้วตัดเอา 7 สนามล่าสุด
          const sortedRounds = Object.values(roundsMap)
            .filter(r => r.Results.length >= 15)
            .sort((a, b) => a.round - b.round)
            .slice(-7);

          if (sortedRounds.length > 0) {
            sortedRounds.forEach((race, idx) => {
              labels.push(getShortRaceCode(race.raceName + " " + race.locality, idx + 1));
              const recorded = new Set();

              race.Results.forEach(res => {
                const appName = (typeof mapErgastDriverToApp === "function")
                  ? mapErgastDriverToApp(res.Driver)
                  : (((res.Driver?.givenName || "") + " " + (res.Driver?.familyName || "")).trim());

                if (!appName || !driverMap[appName] || recorded.has(appName)) return;
                recorded.add(appName);

                const pos = parseInt(res.position, 10);
                const statusStr = String(res.status || "");
                const posText = String(res.positionText || "");
                const isClassified = statusStr === "Finished" || statusStr.startsWith("+") || (!isNaN(pos) && !["R", "D", "E", "W", "F", "N"].includes(posText));

                let statusTag = null;
                if (!isClassified) {
                  statusTag = posText === "D" ? "DSQ" : ((posText === "W" || posText === "N") ? "DNS" : "DNF");
                }

                const posNum = (isClassified && !isNaN(pos)) ? pos : 22;
                driverMap[appName].push({
                  pos: posNum,
                  status: statusTag || ("P" + posNum),
                  isDnf: !isClassified
                });
              });

              Object.keys(driverMap).forEach(name => {
                if (!recorded.has(name)) {
                  driverMap[name].push({ pos: null, status: "-", isDnf: false });
                }
              });
            });
          }
        }
      }
    } catch (jolErr) {
      console.warn("Jolpica 7-race trend fallback:", jolErr);
    }

    // ⚡ ชั้นที่ 2 (Fallback กรณี Jolpica ตอบช้า และ OpenF1 ไม่ได้ล็อกถ่ายทอดสด): ดึงแบบ Bulk รวดเดียวไม่ต้องวนลูป 17 ครั้ง!
    if (labels.length === 0) {
      try {
        const [meetings, sessions] = await Promise.all([
          fetchOpenF1Cached("https://api.openf1.org/v1/meetings?year=2026", 1800000).catch(() => []),
          fetchOpenF1Cached("https://api.openf1.org/v1/sessions?year=2026&session_name=Race", 900000)
        ]);

        const meetingMap = {};
        (Array.isArray(meetings) ? meetings : []).forEach(m => {
          if (m && m.meeting_key) meetingMap[m.meeting_key] = m.meeting_name || m.location || "";
        });

        const now = new Date();
        const mainRaces = (Array.isArray(sessions) ? sessions : [])
          .filter(s => s && s.date_start && new Date(s.date_start) <= now && !String(s.session_type || "").toLowerCase().includes("sprint"))
          .sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
          .slice(-7);

        if (mainRaces.length > 0) {
          const minSessionKey = Math.min(...mainRaces.map(s => Number(s.session_key)));
          const bulkRes = await fetchOpenF1Cached(`https://api.openf1.org/v1/session_result?session_key>=${minSessionKey}`, 1800000);

          const numToDriver = {};
          if (typeof DRIVER_NUMBERS !== "undefined") {
            Object.keys(DRIVER_NUMBERS).forEach(dName => {
              numToDriver[Number(DRIVER_NUMBERS[dName])] = dName;
            });
          }

          mainRaces.forEach((s, idx) => {
            const mName = meetingMap[s.meeting_key] || s.country_name || s.location || "";
            labels.push(getShortRaceCode(mName, idx + 1));

            const sItems = (Array.isArray(bulkRes) ? bulkRes : []).filter(it => it.session_key === s.session_key);
            const recorded = new Set();

            sItems.forEach(item => {
              const appName = numToDriver[Number(item.driver_number)];
              if (!appName || !driverMap[appName] || recorded.has(appName)) return;
              recorded.add(appName);

              const isDnf = !!(item.dnf || item.dns || item.dsq || item.position == null);
              const statusTag = item.dsq ? "DSQ" : (item.dns ? "DNS" : (item.dnf ? "DNF" : null));
              const posNum = (!isDnf && item.position != null) ? Number(item.position) : 22;

              driverMap[appName].push({
                pos: posNum,
                status: statusTag || ("P" + posNum),
                isDnf: isDnf
              });
            });

            Object.keys(driverMap).forEach(name => {
              if (!recorded.has(name)) {
                driverMap[name].push({ pos: null, status: "-", isDnf: false });
              }
            });
          });
        }
      } catch (of1Err) {
        console.warn("OpenF1 7-race fallback warning:", of1Err);
      }
    }

    // หากได้ข้อมูลสดใหม่ บันทึกลง localStorage ทันที
    if (labels.length > 0) {
      const payload = { labels, driverMap, timestamp: Date.now() };
      recent7RacesCache = payload;
      try { localStorage.setItem("f1_last7_form_v2", JSON.stringify(payload)); } catch (e) {}
      return payload;
    }

    // ชั้นที่ 3: หากทั้ง 2 API ขัดข้องพร้อมกัน ให้ใช้ข้อมูลสำรองล่าสุดในเครื่องแทน ไม่ปล่อยให้ค้าง LOADING!
    if (staleBackup) {
      recent7RacesCache = staleBackup;
      return staleBackup;
    }

    return { labels: [], driverMap: {} };
  })();

  try {
    return await recent7RacesPromise;
  } finally {
    recent7RacesPromise = null;
  }
}

// แปลงรหัสสี Hex เป็น rgba เพื่อทำแสงฟุ้งละลายกลืนกับพื้นหลังแบบไร้ขอบตัด
function hexToRgba(hex, alpha) {
  const clean = String(hex || "#0dcaf0").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (isNaN(num)) return `rgba(13, 202, 240, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

// ปลั๊กอินวาดเส้นประ TOP 4, แสง Neon Glow รอบเส้นกราฟ และป้ายตำแหน่งเหนือจุด
const f1TrendBroadcastPlugin = {
  id: "f1TrendBroadcastPlugin",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea, scales: { y } } = chart;
    if (!chartArea || !y) return;

    const yP4 = y.getPixelForValue(4.35);
    if (yP4 >= chartArea.top && yP4 <= chartArea.bottom) {
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = "rgba(237, 180, 11, 0.25)";
      ctx.lineWidth = 1;
      ctx.moveTo(chartArea.left, yP4);
      ctx.lineTo(chartArea.right, yP4);
      ctx.stroke();

      ctx.font = "600 9px 'Rajdhani', sans-serif";
      ctx.fillStyle = "rgba(237, 180, 11, 0.5)";
      ctx.textAlign = "right";
      ctx.fillText("TOP 4 LINE", chartArea.right, yP4 - 4);
      ctx.restore();
    }

    // เปิดเอฟเฟกต์แสง Neon Glow สีประจำทีมให้ตัวเส้นกราฟดูนุ่มนวลมีมิติ
    const borderColor = chart.data.datasets[0]?.borderColor || "#0dcaf0";
    ctx.save();
    ctx.shadowColor = hexToRgba(borderColor, 0.55);
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
  },
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    // ปิด state ของ Neon Glow ก่อนวาดตัวหนังสือ
    ctx.restore();

    const meta = chart.getDatasetMeta(0);
    const rawMeta = chart.data.datasets[0]?.rawRecords || [];
    if (!meta || !meta.data) return;

    ctx.save();
    ctx.font = "700 11px 'Share Tech Mono', 'Rajdhani', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0, 0, 0, 0.95)";
    ctx.shadowBlur = 6;

    meta.data.forEach((pt, idx) => {
      const rec = rawMeta[idx];
      if (!rec || rec.pos === null) return;

      if (rec.isDnf) {
        ctx.fillStyle = "#ff4d4f";
      } else if (rec.pos <= 4) {
        ctx.fillStyle = "#EDB40B";
      } else {
        ctx.fillStyle = "#f1f5f9";
      }
      ctx.fillText(rec.status, pt.x, pt.y - 10);
    });
    ctx.restore();
  }
};

async function renderDriverRadar(fullName, teamColor) {
  const canvasEl = document.getElementById("driverRadarChart");
  if (!canvasEl) return;

  const colorCode = teamColor || "#0dcaf0";
  const badgeEl = document.getElementById("driverTop4Summary");

  const trendData = await loadRecent7RacesHistory();
  if (currentHeroDriver && currentHeroDriver !== fullName) return;

  const labels = trendData.labels || [];
  const records = (trendData.driverMap && trendData.driverMap[fullName]) ? trendData.driverMap[fullName] : [];

  const top4Count = records.filter(r => r && !r.isDnf && r.pos !== null && r.pos <= 4).length;
    if (badgeEl) {
    badgeEl.textContent = labels.length > 0 ? `TOP 4: ${top4Count}/${labels.length}` : "NO DATA";
  }

  const validPositions = records.filter(r => r && r.pos !== null).map(r => r.pos);
  const worstPos = validPositions.length > 0 ? Math.max(...validPositions) : 10;
  const dynamicMaxY = Math.min(22, Math.max(7, worstPos + 2));

  const plotValues = records.map(r => (r && r.pos !== null) ? r.pos : null);
  const pointBgColors = records.map(r => {
    if (!r || r.pos === null) return "transparent";
    if (r.isDnf) return "#ff2a2a";
    if (r.pos === 1) return "#EDB40B";
    return "#0d0e12";
  });
  const pointBorderColors = records.map(r => {
    if (!r || r.pos === null) return "transparent";
    if (r.isDnf) return "#ff2a2a";
    return colorCode;
  });

  if (heroRadarChartInstance) {
    heroRadarChartInstance.destroy();
    heroRadarChartInstance = null;
  }

  const ctx = canvasEl.getContext("2d");

  heroRadarChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [{
        label: fullName,
        data: plotValues,
        rawRecords: records,
        borderColor: colorCode,
        // ✅ คำนวณ Gradient ตามขอบเขตจริงของเส้นกราฟ และเฟดจางหายเป็น 0% ด้านล่างแบบเนียนกริบไร้กรอบ!
          backgroundColor: function(context) {
          const chart = context.chart;
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return hexToRgba(colorCode, 0.12);
          const meta = chart.getDatasetMeta(0);
          let topY = chartArea.top;
          if (meta && meta.data && meta.data.length > 0) {
            const ys = meta.data.map(p => p.y).filter(v => typeof v === "number" && !isNaN(v));
            if (ys.length > 0) topY = Math.min(...ys);
          }
          const grad = c.createLinearGradient(0, topY, 0, chartArea.bottom);
          grad.addColorStop(0, hexToRgba(colorCode, 0.30));
          grad.addColorStop(0.45, hexToRgba(colorCode, 0.10));
          grad.addColorStop(0.82, hexToRgba(colorCode, 0.01));
          grad.addColorStop(1, "rgba(10, 14, 28, 0)");
          return grad;
        },
        borderWidth: 3,
        fill: "start",
        tension: 0.38,
        spanGaps: true,
        clip: false,
        pointBackgroundColor: pointBgColors,
        pointBorderColor: pointBorderColors,
        pointBorderWidth: 2.4,
        pointRadius: 4.5,
        pointHoverRadius: 6.5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 350 },
      layout: {
        padding: { top: 24, right: 16, left: 16, bottom: 4 }
      },
      scales: {
        x: {
          border: { display: false },
          grid: { display: false, drawBorder: false },
          ticks: {
            color: "rgba(226, 232, 240, 0.85)",
            font: { family: "Rajdhani", size: 11, weight: "700" },
            padding: 6
          }
        },
        y: {
          display: false,
          reverse: true,
          min: 1,
          max: dynamicMaxY,
          border: { display: false },
          grid: { display: false, drawBorder: false },
          ticks: { display: false }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "rgba(10, 12, 16, 0.92)",
          titleColor: "#ffffff",
          bodyColor: "#EDB40B",
          titleFont: { family: "Rajdhani", size: 13, weight: "bold" },
          bodyFont: { family: "Share Tech Mono", size: 13 },
          borderColor: colorCode,
          borderWidth: 1,
          displayColors: false,
          callbacks: {
            title: function(items) {
              return "GP: " + items[0].label;
            },
            label: function(context) {
              const rec = context.dataset.rawRecords?.[context.dataIndex];
              if (!rec || rec.pos === null) return "Did Not Participate";
              return rec.isDnf ? `Status: ${rec.status}` : `Finish: P${rec.pos}`;
            }
          }
        }
      }
    },
    plugins: [f1TrendBroadcastPlugin]
  });
}


// 3. Clean Editorial Hero (Layout แต้มและปุ่มเหลืองแบบเดิมเป๊ะ + สลับหน้าไว Zero-Lag + ทายซ้ำได้ทุกช่อง)
function previewDriverBeforeSelect(fullName, isSwiping) {
  if (!isSwiping) triggerHaptic();

  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) radioBtn.style.setProperty('display', 'none', 'important');

  const info = DRIVER_INFO[fullName];
  if (!info) return;

  currentHeroDriver = fullName;
  isHeroInPredictMode = true;

    let currentPts = "0";
  let currentPos = "-";

  // 1. ดึงจากตัวแปรกลางของ API ก่อน (แม่นยำ 100% แม้ตารางซ่อนอยู่)
  if (window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName]) {
    currentPts = window.f1DriverStandingsMap[fullName].points;
    currentPos = window.f1DriverStandingsMap[fullName].position;
  } else {
    // 2. Fallback ดึงด้วย textContent แทน innerText
    const standingRows = document.querySelectorAll('#driverStandingsList .f1-standings-row');
    standingRows.forEach(function(row) {
      const onclickAttr = row.getAttribute('onclick') || '';
      const lastName = fullName.split(' ').slice(1).join(' ');
      if (onclickAttr.includes(fullName) || (lastName && row.textContent.includes(lastName))) {
        const ptsEl = row.querySelector('.col-pts');
        const posEl = row.querySelector('.col-pos');
        if (ptsEl) currentPts = ptsEl.textContent.trim();
        if (posEl) currentPos = posEl.textContent.trim();
      }
    });

    // 3. หากเปิดการ์ดเร็วกว่าที่ API โหลดเสร็จ ให้ดึงข้อมูลสดแล้ววิ่งเลขตามขึ้นมาทันที!
    if ((!window.f1DriverStandingsMap || Object.keys(window.f1DriverStandingsMap).length === 0) && typeof fetchF1Standings === 'function') {
      fetchF1Standings().then(function() {
        const fresh = window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName];
        if (fresh && currentHeroDriver === fullName) {
          const hPos = document.getElementById('heroPos');
          const hPts = document.getElementById('heroPoints');
          if (hPos) hPos.textContent = 'P' + fresh.position;
          if (hPts) animateCountUp(hPts, fresh.points, 900);
        }
      });
    }
  }


  const parts = fullName.split(' ');
  document.getElementById('heroDriverFirstName').innerText = parts[0];
  document.getElementById('heroDriverLastName').innerText = parts.slice(1).join(' ');
  document.getElementById('heroTeamName').innerText = info.team;
  document.getElementById('heroTeamLogo').src = getDriveDirectLink(TEAM_LOGOS[info.team] || '');
  document.getElementById('heroDriverImg').src = getDriveDirectLink(info.heroImg || info.img);
  document.getElementById('heroBgColor').style.background = 'linear-gradient(to bottom, #0a0e1c 0%, ' + info.color + '40 15%, #0a0e1c 65%)';

  const heroPtsEl = document.getElementById('heroPoints');
  const heroPosEl = document.getElementById('heroPos');
  if (heroPosEl) heroPosEl.innerText = 'P' + currentPos;

  const standardStatsEl = document.getElementById('heroStandardStats');
  const predictSectionEl = document.getElementById('heroPredictSection');

  if (standardStatsEl) {
    standardStatsEl.style.display = 'flex';
    standardStatsEl.style.marginTop = "35px";
    standardStatsEl.style.flexDirection = "column";
    standardStatsEl.style.alignItems = "flex-start";
    standardStatsEl.style.gap = "15px";

    if (heroPtsEl && heroPtsEl.parentElement) {
      heroPtsEl.parentElement.style.fontSize = "4.5rem";
      heroPtsEl.parentElement.style.lineHeight = "0.9";
      heroPtsEl.parentElement.style.textAlign = "left";
    }
    if (heroPosEl) {
      heroPosEl.style.fontSize = "4.5rem";
      heroPosEl.style.lineHeight = "0.9";
      heroPosEl.style.textAlign = "left";
    }
  }

  if (predictSectionEl) predictSectionEl.style.display = 'block';

  renderDriverRadar(fullName, info.color);

    const btn = document.getElementById('btnConfirmHeroPick');
    const slotLabels = {
    'spPos1': '⚡ SPRINT P1', 'spPos2': '⚡ SPRINT P2', 'spPos3': '⚡ SPRINT P3', 'spPos4': '⚡ SPRINT P4',
    'pos1': (pairedSprintRaceId ? '🏁 MAIN P1' : 'P1'),
    'pos2': (pairedSprintRaceId ? '🏁 MAIN P2' : 'P2'),
    'pos3': (pairedSprintRaceId ? '🏁 MAIN P3' : 'P3'),
    'pos4': (pairedSprintRaceId ? '🏁 MAIN P4' : 'P4'),
    'posFL': 'FASTEST LAP'
  };

  if (btn && currentSelectingSlot) {
    btn.classList.remove('btn-success');
    btn.classList.add('btn-warning');
    btn.innerHTML = '<i class="fa-solid fa-check-circle me-2"></i>SELECT FOR <span id="lblHeroSlot">' + (slotLabels[currentSelectingSlot] || '') + '</span>';

    btn.onclick = function() {
      const pickedSlotLabel = slotLabels[currentSelectingSlot] || '';
      const remainingSlot = confirmSelectDriver(currentHeroDriver, false);

      if (remainingSlot) {
        // ยังมีช่องถัดไปว่างอยู่ -> โชว์ Feedback สีเขียวสั้นๆ 0.35 วิ แล้วเปลี่ยนปุ่มเป็นช่องถัดไปทันทีโดยไม่ปิดหน้าการ์ด!
        const nextLabel = slotLabels[remainingSlot] || '';
        btn.classList.remove('btn-warning');
        btn.classList.add('btn-success');
        btn.innerHTML = '<i class="fa-solid fa-lock me-2"></i>LOCKED ' + pickedSlotLabel + '! → NEXT: ' + nextLabel;

        setTimeout(function() {
          if (!currentSelectingSlot) return;
          btn.classList.remove('btn-success');
          btn.classList.add('btn-warning');
          btn.innerHTML = '<i class="fa-solid fa-check-circle me-2"></i>SELECT FOR <span id="lblHeroSlot">' + (slotLabels[currentSelectingSlot] || '') + '</span>';
        }, 380);
      } else {
        // เลือกครบทุกช่องแล้ว (P1-P4 + FL) -> ปิดหน้าการ์ดพากลับไปกด Submit ทันที!
        const heroModalEl = document.getElementById('driverHeroModal');
        const heroInst = bootstrap.Modal.getInstance(heroModalEl) || window.driverHeroModalInstance;
        if (heroInst) heroInst.hide();
        showToast('เลือกนักแข่งครบทุกอันดับแล้ว!', 'success');
      }
    };
  }

  const heroModalEl = document.getElementById('driverHeroModal');
  if (!window.driverHeroModalInstance) {
    window.driverHeroModalInstance = new bootstrap.Modal(heroModalEl);
  }
  if (!heroModalEl.classList.contains('show')) {
    if (heroPtsEl) heroPtsEl.innerText = "0";
    window.driverHeroModalInstance.show();
    setTimeout(function() { animateCountUp(heroPtsEl, currentPts, 1400); }, 100);
  } else {
    animateCountUp(heroPtsEl, currentPts, 550);
  }
}

function openDriverHero(fullName, rowEl, isSwiping) {
  if (!isSwiping) triggerHaptic();
  const info = DRIVER_INFO[fullName];
  if (!info) return;

  currentHeroDriver = fullName;
  isHeroInPredictMode = false;

  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) radioBtn.style.setProperty('display', 'none', 'important');

    let pts = "0";
  let pos = "-";
  if (window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName]) {
    pts = window.f1DriverStandingsMap[fullName].points;
    pos = window.f1DriverStandingsMap[fullName].position;
  } else if (rowEl) {
    pts = rowEl.querySelector('.col-pts').textContent.trim();
    pos = rowEl.querySelector('.col-pos').textContent.trim();
  } else {
    document.querySelectorAll('#driverStandingsList .f1-standings-row').forEach(function(r) {
      const onclickAttr = r.getAttribute('onclick') || '';
      if (onclickAttr.includes(fullName)) {
        pts = r.querySelector('.col-pts').textContent.trim();
        pos = r.querySelector('.col-pos').textContent.trim();
      }
    });
  }

  const parts = fullName.split(' ');
  document.getElementById('heroDriverFirstName').innerText = parts[0];
  document.getElementById('heroDriverLastName').innerText = parts.slice(1).join(' ');
  document.getElementById('heroTeamName').innerText = info.team;
  document.getElementById('heroTeamLogo').src = getDriveDirectLink(TEAM_LOGOS[info.team] || '');
  document.getElementById('heroDriverImg').src = getDriveDirectLink(info.heroImg || info.img);

  const heroPtsEl = document.getElementById('heroPoints');
  const heroPosEl = document.getElementById('heroPos');
  if (heroPosEl) heroPosEl.innerText = 'P' + pos;

  const standardStatsEl = document.getElementById('heroStandardStats');
  const predictSectionEl = document.getElementById('heroPredictSection');

  if (standardStatsEl) {
    standardStatsEl.style.display = 'block';
    standardStatsEl.style.marginTop = "0px";
    if (heroPtsEl && heroPtsEl.parentElement) heroPtsEl.parentElement.style.fontSize = "";
    if (heroPosEl) heroPosEl.style.fontSize = "";
  }
  if (predictSectionEl) predictSectionEl.style.display = 'none';

  document.getElementById('heroBgColor').style.background = 'linear-gradient(to bottom, #0a0e1c 0%, ' + info.color + '40 15%, #0a0e1c 65%)';

  const heroModalEl = document.getElementById('driverHeroModal');
  if (!window.driverHeroModalInstance) {
    window.driverHeroModalInstance = new bootstrap.Modal(heroModalEl);
  }
  if (!heroModalEl.classList.contains('show')) {
    if (heroPtsEl) heroPtsEl.innerText = "0";
    window.driverHeroModalInstance.show();
    setTimeout(function() { animateCountUp(heroPtsEl, pts, 1800); }, 20);
  } else {
    animateCountUp(heroPtsEl, pts, 600);
  }
}

// ==========================================
// 🔴 PIT WALL RADIO LOGIC (FRONT-END TELEMETRY)
// ==========================================

// เปิด/ปิด หน้าต่างวิทยุ
function togglePitWall() {
  const modal = document.getElementById('pitWallModal');
  if (modal) modal.classList.toggle('hidden');
}
// ป้องกัน Error เวลา showTab() พยายามซ่อนวิทยุ
function closeTeamRadio() {
  const modal = document.getElementById('pitWallModal');
  if (modal && !modal.classList.contains('hidden')) {
    modal.classList.add('hidden');
  }
}
// กดปุ่ม Enter เพื่อส่ง
function handleChatEnter(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    sendRadioMessage();
  }
}

// ฟังก์ชันไฮไลท์คำสำคัญ (P1, P2, Fastest Lap) ให้เป็นสี Cyan แนวนักซิ่ง
function formatTelemetryText(text) {
  return text.replace(/\b(P[1-5]|Fastest Lap|Undercut|Safety Car)\b/gi, '<span class="telemetry-cyan">$&</span>');
}

// ระบบบันทึกประวัติการแชท
let radioChatHistory = [];

// ส่งข้อความไปหา AI
function sendRadioMessage() {
  const inputEl = document.getElementById('chatInput');
  const message = inputEl.value.trim();
  
  // บรรทัดนี้แหละครับที่มักจะทำให้เกิด Error ถอยหลุดออกจากฟังก์ชัน
  if (!message) return; 

  const chatBox = document.getElementById('chatBox');
  const safeUserMsg = escapeHtml(message);

  // 1. เพิ่มข้อความของผู้เล่น (User) ฝั่งขวา
  chatBox.insertAdjacentHTML('beforeend', `
    <div class="msg-wrapper user">
      <div class="msg-bubble">${safeUserMsg}</div>
    </div>
  `);
  inputEl.value = "";
  chatBox.scrollTop = chatBox.scrollHeight;

  // 2. ขึ้นแอนิเมชันคลื่นวิทยุ (รอ AI คิด) ฝั่งซ้าย
  const waveId = 'wave-' + Date.now();
  chatBox.insertAdjacentHTML('beforeend', `
    <div class="msg-wrapper ai" id="${waveId}">
      <div class="msg-bubble">
        <div class="radio-wave">
          <div class="wave-bar"></div><div class="wave-bar"></div>
          <div class="wave-bar"></div><div class="wave-bar"></div>
        </div>
      </div>
    </div>
  `);
  chatBox.scrollTop = chatBox.scrollHeight;

  // 3. เตรียมข้อมูลผู้เล่นและสนามจริง ส่งไป Backend
  const player = localStorage.getItem('f1_player_name') || 'Driver';
  const rSel = document.getElementById('selRace');
  let currentRace = "สนามถัดไป";
  if (rSel && rSel.selectedIndex > 0) {
    currentRace = rSel.options[rSel.selectedIndex].text.replace(/🟢|🔴|🏁|⚡/g, '').trim();
  }

  const clientData = {
    playerName: player,
    raceName: currentRace,
    message: message,
    chatHistory: radioChatHistory.slice(-4) 
  };

  // 4. เรียกใช้ฟังก์ชัน callGAS สำหรับ GitHub Pages
  callGAS("askRaceEngineer", clientData)
    .then(function(response) {
      const waveEl = document.getElementById(waveId);
      if (waveEl) waveEl.remove();
      
      let finalMsg = response.message || response.msg || "ไม่มีการตอบกลับ";
      radioChatHistory.push({ role: "user", content: message });
      radioChatHistory.push({ role: "assistant", content: finalMsg });

      const formattedText = formatTelemetryText(escapeHtml(finalMsg)).replace(/\n/g, '<br>');
      
      chatBox.insertAdjacentHTML('beforeend', `
        <div class="msg-wrapper ai">
          <div class="msg-bubble">${formattedText}</div>
        </div>
      `);
      chatBox.scrollTop = chatBox.scrollHeight;
    })
    .catch(function(error) {
      const waveEl = document.getElementById(waveId);
      if (waveEl) waveEl.remove();
      
      chatBox.insertAdjacentHTML('beforeend', `
        <div class="msg-wrapper ai">
          <div class="msg-bubble" style="border-left-color: #ff9800;">⚠️ สัญญาณขาดหาย: ${escapeHtml(error.toString())}</div>
        </div>
      `);
      chatBox.scrollTop = chatBox.scrollHeight;
    });
}
// ฟังก์ชันส่งข้อความด่วน (Quick Prompt) เข้า Pit Wall Radio
function sendQuickRadioPrompt(promptText) {
  const inputEl = document.getElementById('chatInput');
  if (!inputEl) return;
  inputEl.value = promptText;
  sendRadioMessage(); // สั่งให้ส่งข้อความเข้าแชททันที
}

// ==========================================
// 🗓️ SCHEDULE TAB RENDERER & TIMETABLE MODAL
// ==========================================
let weekendTimetableModalInstance = null;
let currentViewingRaceId = null;

const COUNTRY_FLAGS = {
  "bahrain": "bh", "saudi arabia": "sa", "australia": "au", "australian": "au",
  "japan": "jp", "japanese": "jp", "china": "cn", "chinese": "cn", 
  "miami": "us", "imola": "it", "emilia romagna": "it",
  "monaco": "mc", "canada": "ca", "canadian": "ca", 
  "spain": "es", "spanish": "es", "austria": "at", "austrian": "at",
  "great britain": "gb", "british": "gb", "silverstone": "gb",
  "hungary": "hu", "hungarian": "hu", 
  "belgium": "be", "belgian": "be", 
  "netherlands": "nl", "dutch": "nl",
  "italy": "it", "italian": "it", 
  "azerbaijan": "az", "singapore": "sg", 
  "united states": "us", "austin": "us", "las vegas": "us",
  "mexico": "mx", "mexican": "mx", "mexico city": "mx",
  "brazil": "br", "brazilian": "br", "sao paulo": "br", "são paulo": "br",
  "qatar": "qa", "abu dhabi": "ae"
};

// =========================================================
// ⚡ INSTANT SCHEDULE & LIVE-SAFE TIMETABLE ENGINE (0ms + Jolpica Failover)
// =========================================================
let jolpicaSeasonScheduleCache = null;
let jolpicaSeasonSchedulePromise = null;

// ดึงตารางเวลาทั้งฤดูกาล 2026 (FP1, FP2, FP3, Sprint, Quali, Race) จาก Jolpica ครั้งเดียวจำลง localStorage (ไม่เคยโดนบล็อกตอนถ่ายทอดสด!)
async function loadJolpica2026FullSchedule() {
  if (jolpicaSeasonScheduleCache) return jolpicaSeasonScheduleCache;
  try {
    const raw = localStorage.getItem('f1_jolpica_schedule_2026_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.timestamp && (Date.now() - parsed.timestamp < 86400000) && Array.isArray(parsed.races) && parsed.races.length > 0) {
        jolpicaSeasonScheduleCache = parsed.races;
        return parsed.races;
      }
    }
  } catch (e) {}

  if (jolpicaSeasonSchedulePromise) return jolpicaSeasonSchedulePromise;

  jolpicaSeasonSchedulePromise = (async function() {
    try {
      const controller = new AbortController();
      const tid = setTimeout(function() { controller.abort(); }, 4500);
      const resp = await fetch('https://api.jolpi.ca/ergast/f1/2026.json?limit=100', { signal: controller.signal }).finally(function() { clearTimeout(tid); });
      if (!resp.ok) throw new Error('Jolpica Schedule HTTP ' + resp.status);
      const json = await resp.json();
      const races = json?.MRData?.RaceTable?.Races || [];
      if (races.length > 0) {
        jolpicaSeasonScheduleCache = races;
        try {
          localStorage.setItem('f1_jolpica_schedule_2026_v1', JSON.stringify({ timestamp: Date.now(), races: races }));
        } catch (e) {}
      }
      return races;
    } catch (e) {
      try {
        const backup = JSON.parse(localStorage.getItem('f1_jolpica_schedule_2026_v1') || 'null');
        if (backup && Array.isArray(backup.races)) return backup.races;
      } catch (err) {}
      return [];
    } finally {
      jolpicaSeasonSchedulePromise = null;
    }
  })();

  return jolpicaSeasonSchedulePromise;
}

// ดึง OpenF1 Meetings แบบจำถาวรลง localStorage (เผื่อตอนถ่ายทอดสด OpenF1 ติด 401 ก็ยังมี meeting_key ในเครื่องพร้อมใช้งาน!)
function getCachedOpenF1MeetingsSync() {
  try {
    const raw = localStorage.getItem('openF1_meetings_2026_perm') || sessionStorage.getItem('openF1_meetings_2026');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [];
}

function matchRaceByNameOrRound(cleanRaceName, roundNum, list, getNameFn) {
  const gSheetName = String(cleanRaceName || '').toLowerCase();
  const baseLoc = gSheetName.replace(/\s*grand\s*prix.*$/i, '').trim();

  const byName = (Array.isArray(list) ? list : []).find(function(item) {
    const itemName = String(getNameFn(item) || '').toLowerCase();
    if (!itemName || itemName.includes('testing')) return false;
    return gSheetName.includes(itemName) ||
           itemName.includes(gSheetName) ||
           (baseLoc.length >= 3 && itemName.includes(baseLoc)) ||
           (gSheetName.includes('brazil') && (itemName.includes('são paulo') || itemName.includes('sao paulo') || itemName.includes('interlagos'))) ||
           (gSheetName.includes('emilia') && itemName.includes('imola')) ||
           (gSheetName.includes('spain') && itemName.includes('spanish')) ||
           (gSheetName.includes('madrid') && itemName.includes('madrid')) ||
           (gSheetName.includes('britain') && itemName.includes('british')) ||
           (gSheetName.includes('united states') && (itemName.includes('united states') || itemName.includes('austin'))) ||
           (gSheetName.includes('abu dhabi') && itemName.includes('abu dhabi')) ||
           (gSheetName.includes('netherlands') && itemName.includes('dutch')) ||
           (gSheetName.includes('dutch') && itemName.includes('netherlands'));
  });
  if (byName) return byName;

  // Fallback จับคู่ด้วยเลขสนาม Round
  return (Array.isArray(list) ? list : []).find(function(item) {
    return String(item.round || '') === String(roundNum);
  }) || null;
}

function renderScheduleCardsDOM(openF1Meetings, jolpicaRaces) {
  const container = document.getElementById('scheduleListContainer');
  if (!container || !globalRaces || globalRaces.length === 0) return;

  const now = new Date();
  let nextRaceId = null;

  const weekendRaces = globalRaces.filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });

  const activeOrUpcoming = weekendRaces.filter(function(r) {
    if (String(r.status || '').toUpperCase() === 'CALCULATED') return false;
    const dl = r.deadline ? (typeof parseThaiDeadline === 'function' ? parseThaiDeadline(r.deadline) : new Date(r.deadline)) : null;
    if (!dl || isNaN(dl.getTime())) return false;
    const addDaysToSun = dl.getDay() === 6 ? 1 : (dl.getDay() === 5 ? 2 : 0);
    const endOfSunday = new Date(dl.getFullYear(), dl.getMonth(), dl.getDate() + addDaysToSun, 23, 59, 59, 999);
    const postRaceBuffer = new Date(dl.getTime() + 5 * 3600 * 1000);
    const weekendFinish = postRaceBuffer > endOfSunday ? postRaceBuffer : endOfSunday;
    return now <= weekendFinish;
  });
  if (activeOrUpcoming.length > 0) nextRaceId = activeOrUpcoming[0].id;

  const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  let html = '';

  weekendRaces.forEach(function(race, index) {
    const isNext = race.id === nextRaceId;
    const roundNum = String(index + 1);

    const cleanRaceName = String(race.name || '')
      .replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '')
      .trim();

    const apiMatch = matchRaceByNameOrRound(cleanRaceName, roundNum, openF1Meetings, function(m) { return m.meeting_name; });
    const jolMatch = matchRaceByNameOrRound(cleanRaceName, roundNum, jolpicaRaces, function(j) { return j.raceName + ' ' + (j.Circuit?.Location?.locality || '') + ' ' + (j.Circuit?.Location?.country || ''); });

    const officialName = (apiMatch && apiMatch.meeting_official_name)
      ? apiMatch.meeting_official_name
      : (jolMatch && jolMatch.raceName ? ('FORMULA 1 ' + jolMatch.raceName.toUpperCase() + ' 2026') : (race.type === 'Sprint' ? 'FORMULA 1 SPRINT WEEKEND 2026' : 'FORMULA 1 GRAND PRIX 2026'));

    const shortCountryName = (apiMatch && apiMatch.meeting_name)
      ? apiMatch.meeting_name.replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '').trim()
      : cleanRaceName;

    let flagCode = "un";
    Object.keys(COUNTRY_FLAGS).forEach(function(key) {
      if (shortCountryName.toLowerCase().includes(key) || cleanRaceName.toLowerCase().includes(key)) flagCode = COUNTRY_FLAGS[key];
    });
    const flagImgHtml = '<img src="https://flagcdn.com/w40/' + flagCode + '.png" class="sch-flag" alt="' + escapeHtml(shortCountryName) + '">';

    let dateDisplay = "TBC";
    let startObj = null;
    let endObj = null;

    if (apiMatch && apiMatch.date_start) {
      startObj = new Date(apiMatch.date_start);
      endObj = new Date(startObj);
      endObj.setDate(startObj.getDate() + 2);
    } else if (jolMatch && jolMatch.date) {
      endObj = new Date(jolMatch.date + 'T' + (jolMatch.time || '14:00:00Z'));
      startObj = jolMatch.FirstPractice?.date ? new Date(jolMatch.FirstPractice.date + 'T12:00:00Z') : new Date(endObj.getTime() - 2 * 86400000);
    } else if (race.deadline) {
      endObj = typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : new Date(race.deadline);
      if (endObj && !isNaN(endObj.getTime())) {
        startObj = new Date(endObj);
        startObj.setDate(endObj.getDate() - 2);
      }
    }

    if (startObj && endObj && !isNaN(startObj.getTime()) && !isNaN(endObj.getTime())) {
      if (startObj.getMonth() === endObj.getMonth()) {
        dateDisplay = String(startObj.getDate()).padStart(2, '0') + ' - ' + String(endObj.getDate()).padStart(2, '0') + ' ' + monthNames[endObj.getMonth()];
      } else {
        dateDisplay = String(startObj.getDate()).padStart(2, '0') + ' ' + monthNames[startObj.getMonth()] + ' - ' + String(endObj.getDate()).padStart(2, '0') + ' ' + monthNames[endObj.getMonth()];
      }
    }

    const cardTrackImgSrc = (typeof CARD_TRACK_IMAGES !== 'undefined' && CARD_TRACK_IMAGES[race.id]) ? CARD_TRACK_IMAGES[race.id] : '';
    const modalTrackImgSrc = (typeof MODAL_TRACK_IMAGES !== 'undefined' && MODAL_TRACK_IMAGES[race.id]) ? MODAL_TRACK_IMAGES[race.id] : ((race.media && race.media.trackLayoutImg) ? getDriveDirectLink(race.media.trackLayoutImg) : '');

    let coverImgSrc = 'https://lh3.googleusercontent.com/d/1UPM7PH4G6QD3W-9YFb_UTcLFsLWZ2fAj';
    if (typeof SCHEDULE_COVER_IMAGES !== 'undefined' && SCHEDULE_COVER_IMAGES[race.id]) {
      coverImgSrc = SCHEDULE_COVER_IMAGES[race.id];
    } else if (race.media && race.media.schedulePosterImg) {
      coverImgSrc = getDriveDirectLink(race.media.schedulePosterImg);
    } else if (race.media && race.media.trackImg) {
      coverImgSrc = getDriveDirectLink(race.media.trackImg);
    }

    const clickAction = 'onclick="openWeekendTimetable(\'' +
      race.id + '\', \'' +
      shortCountryName.replace(/'/g, "\\'") + '\', \'' +
      officialName.replace(/'/g, "\\'") + '\', \'' +
      flagCode + '\', \'' +
      coverImgSrc + '\', \'' +
      modalTrackImgSrc + '\', \'' +
      (apiMatch ? apiMatch.meeting_key : '') + '\', \'' +
      roundNum + '\')"';

    if (isNext) {
      let isLiveWeekend = false;
      const dlObj = race.deadline ? (typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : new Date(race.deadline)) : null;
      let wkStart = startObj ? new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate(), 0, 0, 0, 0) : null;
      let wkEnd = endObj ? new Date(endObj.getFullYear(), endObj.getMonth(), endObj.getDate(), 23, 59, 59, 999) : null;
      if (dlObj && !isNaN(dlObj.getTime())) {
        const postRace = new Date(dlObj.getTime() + 5 * 3600 * 1000);
        if (!wkEnd || postRace > wkEnd) wkEnd = postRace;
      }
      if (wkStart && wkEnd && now >= wkStart && now <= wkEnd) isLiveWeekend = true;

      const badgeLabel = isLiveWeekend ? 'LIVE' : 'NEXT';
      const badgeStyle = isLiveWeekend
        ? 'background: linear-gradient(135deg, #0088ff 0%, #00c6ff 100%); box-shadow: 0 0 12px rgba(0, 198, 255, 0.6);'
        : 'background-color: #e10600;';

      html += `
        <div class="card border-0 rounded-4 overflow-hidden position-relative shadow-lg" ${clickAction} style="margin-bottom: 6px; min-height: 220px; cursor: pointer;">
          <img src="${coverImgSrc}" class="position-absolute w-100 h-100" style="object-fit: cover; object-position: center; opacity: 1;" alt="${shortCountryName}" decoding="async">
          <div class="position-absolute w-100 h-100 z-1" style="background: linear-gradient(180deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.2) 40%, transparent 60%, rgba(0,0,0,0.9) 100%); pointer-events: none;"></div>
          <div class="position-absolute top-0 end-0 z-3 m-3">
            <span class="badge text-white px-3 py-2 shadow" style="${badgeStyle} font-size: 0.85rem; font-weight: 800; letter-spacing: 1.5px; border-radius: 6px;">${badgeLabel}</span>
          </div>
          <div class="position-absolute top-0 start-0 p-3 z-2 w-75">
            <div class="d-flex align-items-center gap-2 mb-1">
              ${flagImgHtml}
              <span class="text-white fw-bold small" style="letter-spacing: 1px; text-transform: uppercase;">ROUND ${roundNum}</span>
            </div>
            <h3 class="text-white fw-bold f1-font mb-0 mt-1" style="text-shadow: 0 2px 8px rgba(0,0,0,0.9); line-height: 1.1; letter-spacing: 0.5px;">${shortCountryName}</h3>
          </div>
          <div class="position-absolute bottom-0 start-0 p-3 z-2 w-100">
            <div class="text-white fw-bold f1-font" style="font-size: 1.1rem; letter-spacing: 1px; text-shadow: 0 2px 8px rgba(0,0,0,0.9);">${dateDisplay}</div>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="card border-0 rounded-4 shadow-sm" ${clickAction} style="margin-bottom: 6px; cursor: pointer; background-color: #1a1d24;">
          <div class="card-body p-3">
            <div class="d-flex align-items-center mb-1">
              <span class="text-secondary fw-bold small me-2" style="font-size: 0.7rem; letter-spacing: 0.5px;">ROUND ${roundNum}</span>
            </div>
            <div class="d-flex align-items-center gap-2 mb-1">
              ${flagImgHtml}
              <h5 class="text-white fw-bold f1-font mb-0" style="font-size: 1.1rem; letter-spacing: 0.5px;">${shortCountryName}</h5>
            </div>
            <div class="text-secondary mb-3" style="font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.5px; line-height: 1.2;">${officialName}</div>
            <div class="d-flex justify-content-between align-items-end mt-2">
              <div class="bg-white text-dark fw-bold px-2 py-1 rounded" style="font-size: 0.8rem; letter-spacing: 1px;">
                <i class="fa-solid fa-flag-checkered me-2 text-danger"></i>${dateDisplay}
              </div>
              ${cardTrackImgSrc ? `<img src="${cardTrackImgSrc}" alt="Layout" loading="lazy" decoding="async" style="height: 50px; width: auto; opacity: 0.95;">` : ''}
            </div>
          </div>
        </div>
      `;
    }
  });

  container.innerHTML = html;
}

async function renderScheduleTab() {
  const container = document.getElementById('scheduleListContainer');
  if (!container || !globalRaces || globalRaces.length === 0) return;

  // ⚡ ขั้นที่ 1: วาดการ์ดปฏิทินทั้ง 23 สนามขึ้นหน้าจอทันทีใน 0.00 วินาที โดยไม่ต้องรอ API!
  const cachedMeetings = getCachedOpenF1MeetingsSync();
  const cachedJolpica = jolpicaSeasonScheduleCache || (function() {
    try { return JSON.parse(localStorage.getItem('f1_jolpica_schedule_2026_v1') || 'null')?.races || []; } catch (e) { return []; }
  })();
  renderScheduleCardsDOM(cachedMeetings, cachedJolpica);

  // ⚡ ขั้นที่ 2: โหลดตารางเต็มฤดูกาลเบื้องหลัง (ถ้าเพิ่งโหลดครั้งแรก) แล้วอัปเดตวัน/เวลาให้คมกริบโดยไม่หน่วงจอ!
  const [freshJolpica, freshMeetings] = await Promise.all([
    loadJolpica2026FullSchedule(),
    cachedMeetings.length > 0
      ? Promise.resolve(cachedMeetings)
      : fetchOpenF1Cached('https://api.openf1.org/v1/meetings?year=2026', 3600000).then(function(m) {
          if (Array.isArray(m) && m.length > 0) {
            try {
              sessionStorage.setItem('openF1_meetings_2026', JSON.stringify(m));
              localStorage.setItem('openF1_meetings_2026_perm', JSON.stringify(m));
            } catch (e) {}
          }
          return m;
        }).catch(function() { return cachedMeetings; })
  ]);

  if ((freshJolpica && freshJolpica.length > cachedJolpica.length) || (freshMeetings && freshMeetings.length > cachedMeetings.length)) {
    renderScheduleCardsDOM(freshMeetings || [], freshJolpica || []);
  }
}

async function openWeekendTimetable(raceId, countryName, officialName, flagCode, bgImgSrc, trackImgSrc, meetingKey, roundNum) {
  triggerHaptic();
  currentViewingRaceId = raceId;

  document.getElementById('wtCountryName').innerText = countryName;
  document.getElementById('wtOfficialName').innerText = officialName;
  document.getElementById('wtFlagImg').src = `https://flagcdn.com/w40/${flagCode}.png`;
  document.getElementById('wtBgImg').src = bgImgSrc;
  document.getElementById('wtTrackImg').src = trackImgSrc || '';
  document.getElementById('wtTrackImg').style.display = trackImgSrc ? 'block' : 'none';

  const trackContainer = document.getElementById('wtTrackContainer');
  if (trackContainer) trackContainer.style.display = trackImgSrc ? 'block' : 'none';

  const tlContainer = document.getElementById('wtTimelineContainer');
  tlContainer.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin text-danger fs-3 mb-2"></i><div class="small text-secondary">LOADING SESSIONS...</div></div>';

  if (!weekendTimetableModalInstance) {
    weekendTimetableModalInstance = new bootstrap.Modal(document.getElementById('weekendTimetableModal'));
  }
  weekendTimetableModalInstance.show();

  const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  let sessionsList = [];

  // 1. เช็กแคชถาวรของเซสชันสนามนี้ใน localStorage ก่อน (เผื่อจำไว้ตั้งแต่ก่อนถ่ายทอดสด)
  const localCacheKey = 'f1_wt_sessions_2026_' + (meetingKey || raceId);
  try {
    const saved = JSON.parse(localStorage.getItem(localCacheKey) || 'null');
    if (saved && Array.isArray(saved.data) && saved.data.length > 0) {
      sessionsList = saved.data;
    }
  } catch (e) {}

  // 2. ถ้ายังไม่มีแคช ลองดึงจาก OpenF1 (หากกำลังถ่ายทอดสดและโดนบล็อก 401 จะข้ามไปข้อ 3 ทันทีโดยไม่พัง!)
  if (sessionsList.length === 0 && meetingKey) {
    try {
      const apiSessions = await fetchOpenF1Cached(`https://api.openf1.org/v1/sessions?meeting_key=${meetingKey}`, 1800000);
      if (Array.isArray(apiSessions) && apiSessions.length > 0) {
        sessionsList = apiSessions;
        try { localStorage.setItem(localCacheKey, JSON.stringify({ timestamp: Date.now(), data: apiSessions })); } catch (e) {}
      }
    } catch (e) {
      console.warn('OpenF1 live-lock fallback to Jolpica:', e.message);
    }
  }

  // 3. 🛡️ LIVE-SAFE FALLBACK: ดึงวันและเวลาทุกเซสชันจาก Jolpica 2026 Schedule (ทำงานได้ 100% แม้ระหว่างถ่ายทอดสด หรือสนามอนาคตปลายปี!)
  if (sessionsList.length === 0) {
    const jolRaces = await loadJolpica2026FullSchedule();
    const inferredRound = roundNum || String((raceId.match(/R(\d+)/i) || [])[1] || '').replace(/^0+/, '');
    const jRace = matchRaceByNameOrRound(countryName, inferredRound, jolRaces, function(j) {
      return j.raceName + ' ' + (j.Circuit?.Location?.locality || '') + ' ' + (j.Circuit?.Location?.country || '');
    });

    if (jRace) {
      const addSlot = function(name, obj) {
        if (!obj || !obj.date) return;
        const iso = obj.date + 'T' + (obj.time || '14:00:00Z');
        sessionsList.push({ session_name: name, date_start: iso, session_key: '' });
      };
      addSlot('Practice 1', jRace.FirstPractice);
      addSlot('Practice 2', jRace.SecondPractice);
      addSlot('Practice 3', jRace.ThirdPractice);
      addSlot('Sprint Qualifying', jRace.SprintQualifying || jRace.SprintShootout);
      addSlot('Sprint', jRace.Sprint);
      addSlot('Qualifying', jRace.Qualifying);
      addSlot('Race', { date: jRace.date, time: jRace.time });
    }
  }

  if (sessionsList.length === 0) {
    tlContainer.innerHTML = '<div class="text-secondary small text-center py-3">ตารางเวลายังไม่ถูกประกาศอย่างเป็นทางการ</div>';
    return;
  }

  sessionsList.sort(function(a, b) { return new Date(a.date_start) - new Date(b.date_start); });

  const now = new Date();
  let timelineHtml = '';

  sessionsList.forEach(function(s) {
    const dt = new Date(s.date_start);
    if (isNaN(dt.getTime())) return;

    const dayStr = `${days[dt.getDay()].substring(0,3)} ${String(dt.getDate()).padStart(2,'0')} ${dt.toLocaleString('en-US', {month: 'short'}).toUpperCase()}`;
    const timeStr = `${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;

    const lowerName = String(s.session_name || '').toLowerCase();
    let typeClass = '';
    if (lowerName === 'race' || lowerName === 'sprint') typeClass = 'tl-race';
    else if (lowerName.includes('qualifying')) typeClass = 'tl-quali';

        const endEst = new Date(dt.getTime() + 2 * 3600000);
    const isLiveNow = now >= dt && now <= endEst;
    const isStarted = dt <= now;
    const hasOpenF1Key = !!s.session_key;

    // ตรวจสอบว่าเป็นเซสชันที่ Jolpica มีผลการแข่งขันรองรับหรือไม่ (Qualifying, Sprint, Race)
    const isJolpicaSupported = (lowerName === 'qualifying' || lowerName === 'sprint' || lowerName === 'race');
    const inferredRoundStr = String(roundNum || (raceId.match(/R(\d+)/i) || [])[1] || '').replace(/^0+/, '');
    const canExpand = isStarted && (hasOpenF1Key || (isJolpicaSupported && inferredRoundStr));

    const livePill = isLiveNow
      ? '<span class="badge ms-2 px-2 py-1" style="background:#e10600; font-size:0.62rem; letter-spacing:1px; animation:hudBlink 1.2s infinite;">● LIVE</span>'
      : '';

    const safeSessionType = lowerName.replace(/'/g, "\\'");
    const clickAttr = canExpand
      ? `onclick="toggleSessionResults('${s.session_key || ''}', this, '${inferredRoundStr}', '${safeSessionType}')" style="cursor: pointer;"`
      : ``;
    const iconHtml = canExpand
      ? `<i class="fa-solid fa-chevron-down ms-2 text-info" style="font-size: 0.8rem;"></i>`
      : ``;

    timelineHtml += `
      <div class="tl-item ${typeClass}" ${clickAttr}>
        <div class="tl-day">${dayStr}</div>
        <div class="tl-content" style="width: 100%; display: flex; flex-direction: column; align-items: stretch;">
          <div class="d-flex justify-content-between align-items-center w-100">
            <div class="tl-session">${escapeHtml(String(s.session_name || '').toUpperCase())}${livePill} ${iconHtml}</div>
            <div class="tl-time"><i class="fa-regular fa-clock me-1"></i>${timeStr}</div>
          </div>
          <div class="session-results-container mt-3" style="display: none; width: 100%; background: rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 12px; margin-left: 0; box-sizing: border-box;"></div>
        </div>
      </div>
    `;
  });

  tlContainer.innerHTML = timelineHtml;
}

// ฟังก์ชันปุ่มลัด: ปิดตารางเวลา แล้วพาวาร์ปไปแท็บ Telemetry เพื่อดู Archive สนามนั้น
function jumpToArchiveFromSchedule() {
  triggerHaptic();
  weekendTimetableModalInstance.hide();
  
  // รอ Modal ปิดสนิทก่อนสลับแท็บ
  setTimeout(() => {
    // 1. สลับไปหน้า Telemetry
    const telemetryTabBtn = document.querySelectorAll('.f1-nav-link')[2]; 
    showTab('tab-center', telemetryTabBtn);
    
    // 2. ปรับค่า Dropdown ของ Archive ให้ตรงกับสนามที่กดมา
    const archiveSelect = document.getElementById('sel2025Race');
    if (archiveSelect && currentViewingRaceId) {
      archiveSelect.value = currentViewingRaceId;
      on2025RaceChange(); 
    }
    
    // 3. เลื่อนหน้าจอลงไปที่ส่วน Archive
    const archiveHeader = document.getElementById('content2025');
    if (archiveHeader) archiveHeader.scrollIntoView({ behavior: 'smooth', block: 'center' });

  }, 300);
}
// ==========================================
// 📊 ฟังก์ชันกางดูผลรายเซสชัน (OpenF1 Primary + Jolpica Live-Safe Fallback)
// ==========================================
async function loadJolpicaSessionResultsFallback(roundStr, sessionType, targetContainer) {
  if (!roundStr || !targetContainer) return false;

  const sType = String(sessionType || '').toLowerCase();
  let endpoint = '';
  if (sType === 'qualifying') endpoint = 'qualifying';
  else if (sType === 'sprint') endpoint = 'sprint';
  else if (sType === 'race') endpoint = 'results';
  else return false;

  targetContainer.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin text-danger fs-4 mb-2"></i><div class="text-secondary small f1-font">LOADING OFFICIAL FIA CLASSIFICATION...</div></div>';

  try {
    const cacheKey = 'f1_jolpica_sec_' + roundStr + '_' + endpoint;
    let raceObj = null;

    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && cached.timestamp && (Date.now() - cached.timestamp < 600000)) {
        raceObj = cached.data;
      }
    } catch (e) {}

    if (!raceObj) {
      const controller = new AbortController();
      const tid = setTimeout(function() { controller.abort(); }, 5000);
      const resp = await fetch(`https://api.jolpi.ca/ergast/f1/2026/${roundStr}/${endpoint}.json?limit=30`, { signal: controller.signal }).finally(function() { clearTimeout(tid); });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const json = await resp.json();
      const races = json?.MRData?.RaceTable?.Races || [];
      if (races.length > 0) {
        raceObj = races[0];
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: raceObj })); } catch (e) {}
      }
    }

    const rawList = endpoint === 'qualifying'
      ? (raceObj?.QualifyingResults || [])
      : (endpoint === 'sprint' ? (raceObj?.SprintResults || []) : (raceObj?.Results || []));

    if (!Array.isArray(rawList) || rawList.length === 0) {
      targetContainer.innerHTML = '<div class="text-center text-secondary small py-3">เซสชันนี้กำลังแข่งขัน หรือกำลังรอประกาศผลอย่างเป็นทางการจาก FIA</div>';
      return true;
    }

    const rowsHtml = rawList.map(function(item, idx) {
      const fullName = (typeof mapErgastDriverToApp === 'function')
        ? mapErgastDriverToApp(item.Driver)
        : (((item.Driver?.givenName || '') + ' ' + (item.Driver?.familyName || '')).trim());

      const teamMapped = (typeof mapErgastTeamToApp === 'function')
        ? mapErgastTeamToApp(item.Constructor?.name, item.Constructor?.constructorId)
        : (item.Constructor?.name || 'F1');

      const info = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[fullName])
        ? DRIVER_INFO[fullName]
        : { team: teamMapped, color: (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teamMapped]) ? TEAM_COLORS[teamMapped] : '#888888', headshot: DEFAULT_DRIVER_IMG };

      const parts = fullName.split(' ');
      const shortName = parts.length > 1 ? (parts[0].charAt(0) + '. ' + parts.slice(1).join(' ')) : fullName;
      const headshotUrl = getDriveDirectLink(info.headshot || info.img || DEFAULT_DRIVER_IMG);

      const isFastestLap = String(item?.FastestLap?.rank || '') === '1';
      let timePillText = '-';

      if (endpoint === 'qualifying') {
        timePillText = item.Q3 || item.Q2 || item.Q1 || 'NO TIME';
      } else {
        const status = String(item.status || '');
        const posText = String(item.positionText || '');
        if (posText === 'D') timePillText = 'DSQ';
        else if (posText === 'W' || posText === 'N') timePillText = 'DNS';
        else if (posText === 'R' || (!status.startsWith('+') && status !== 'Finished' && !item.Time)) timePillText = 'DNF';
        else if (idx === 0) timePillText = item.Time?.time || (item.laps ? (item.laps + ' Laps') : 'WINNER');
        else if (item.Time?.time) timePillText = item.Time.time;
        else if (status.startsWith('+')) timePillText = status;
      }

      return `
        <div class="f1-standings-row">
          <div class="col-pos" style="width: 12%;">${escapeHtml(item.position || String(idx + 1))}</div>
          <div class="col-driver" style="width: 53%;">
            <img src="${headshotUrl}" class="driver-headshot" alt="${escapeHtml(shortName)}" loading="lazy" onerror="this.src='${DEFAULT_DRIVER_IMG}'">
            <div class="driver-info">
              <div class="driver-name text-white">${escapeHtml(shortName)} ${isFastestLap ? '<i class="fa-solid fa-stopwatch text-purple ms-1" title="Fastest Lap"></i>' : ''}</div>
              <div class="team-name m-0" style="color: ${info.color};">${escapeHtml(info.standingsTeam || info.team || teamMapped)}</div>
            </div>
          </div>
          <div class="col-pts text-end" style="width: 35%; font-family: 'Share Tech Mono', monospace; font-size: 0.85rem;">
            <span class="f1-time-pill ${idx === 0 ? 'winner-pill' : ''}">${escapeHtml(timePillText)}</span>
          </div>
        </div>
      `;
    }).join('');

    targetContainer.innerHTML = rowsHtml;
    return true;
  } catch (err) {
    targetContainer.innerHTML = '<div class="text-center text-secondary small py-3">ยังไม่มีข้อมูลผลการแข่งขันในเซสชันนี้</div>';
    return false;
  }
}

async function toggleSessionResults(sessionKey, element, roundStr, sessionType) {
  triggerHaptic();
  if (element.style.opacity === '0.6') return;

  const resultContainer = element.querySelector('.session-results-container');
  const icon = element.querySelector('.tl-session i.fa-chevron-down, .tl-session i.fa-chevron-up');
  if (!resultContainer) return;

  // 1. หุบกล่องกลับหากเปิดอยู่
  if (resultContainer.style.display === 'block') {
    resultContainer.style.display = 'none';
    if (icon) { icon.classList.remove('fa-chevron-up'); icon.classList.add('fa-chevron-down'); }
    return;
  }

  // 2. กางกล่องออก (บังคับหยุด Event ไม่ให้ตีซ้อนกับแถวแม่)
  resultContainer.onclick = function(ev) { ev.stopPropagation(); };
  resultContainer.style.display = 'block';
  if (icon) { icon.classList.remove('fa-chevron-down'); icon.classList.add('fa-chevron-up'); }

  if (resultContainer.dataset.loadedOk === '1') return;

  // 3. หากมี sessionKey ของ OpenF1 ให้ลองดึง OpenF1 ก่อน แต่ถ้าติดล็อกถ่ายทอดสด (401/Error) สลับเข้า Jolpica อัตโนมัติทันที!
  const sTypeLower = String(sessionType || '').toLowerCase();
  const canUseJolpica = (sTypeLower === 'qualifying' || sTypeLower === 'sprint' || sTypeLower === 'race') && !!roundStr;

  if (sessionKey && typeof loadResultsSessionData === 'function') {
    await loadResultsSessionData(sessionKey, null, resultContainer, true);
    const hasOpenF1Error = resultContainer.innerHTML.includes('พบปัญหาในการดึงข้อมูล') || resultContainer.innerHTML.includes('ไม่มีข้อมูลเวลา');
    if (hasOpenF1Error && canUseJolpica) {
      await loadJolpicaSessionResultsFallback(roundStr, sTypeLower, resultContainer);
    }
    resultContainer.dataset.loadedOk = '1';
  } else if (canUseJolpica) {
    await loadJolpicaSessionResultsFallback(roundStr, sTypeLower, resultContainer);
    resultContainer.dataset.loadedOk = '1';
  } else {
    resultContainer.innerHTML = '<div class="text-center text-secondary small py-3">ผลรอบซ้อมจะพร้อมแสดงผลหลังสิ้นสุดการถ่ายทอดสด</div>';
  }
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
    ctx.fillText("F1 PREDICTOR 2026 • OFFICIAL PARC FERMÉ SHEET", totalW - padX - 20, footerY + 23);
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

// =========================================================
// 🏁 PHASE 3 ENGINE: S-CURVE TRACK COUNTDOWN & SEASON PROGRESS RING
// =========================================================
let bbHomeTimerInterval = null;

// ข้อมูลจำนวนรอบและระยะทางจริงของแต่ละสนามในปฏิทิน 2026 (ใช้คำนวณ KM Covered & Laps Completed)
const CIRCUIT_SPECS_2026 = {
  "R01-MAIN": { laps: 58, km: 306.1 }, // Australia
  "R02-MAIN": { laps: 56, km: 305.1 }, // China
  "R03-MAIN": { laps: 53, km: 307.5 }, // Japan
  "R04-MAIN": { laps: 57, km: 308.3 }, // Miami
  "R05-MAIN": { laps: 70, km: 305.3 }, // Canada
  "R06-MAIN": { laps: 78, km: 260.3 }, // Monaco
  "R07-MAIN": { laps: 66, km: 307.2 }, // Barcelona
  "R08-MAIN": { laps: 71, km: 306.5 }, // Austria
  "R09-MAIN": { laps: 52, km: 306.2 }, // Great Britain
  "R10-MAIN": { laps: 44, km: 308.1 }, // Belgium
  "R11-MAIN": { laps: 70, km: 306.6 }, // Hungary
  "R12-MAIN": { laps: 72, km: 306.6 }, // Netherlands
  "R13-MAIN": { laps: 53, km: 306.7 }, // Italy
  "R14-MAIN": { laps: 55, km: 301.1 }, // Spain Madrid
  "R15-MAIN": { laps: 51, km: 306.0 }, // Azerbaijan
  "R16-MAIN": { laps: 57, km: 308.2 }, // Bahrain
  "R17-MAIN": { laps: 62, km: 306.1 }, // Singapore
  "R18-MAIN": { laps: 56, km: 308.4 }, // USA Austin
  "R19-MAIN": { laps: 71, km: 305.4 }, // Mexico
  "R20-MAIN": { laps: 71, km: 305.9 }, // Brazil
  "R21-MAIN": { laps: 50, km: 310.0 }, // Las Vegas
  "R22-MAIN": { laps: 57, km: 308.6 }, // Qatar
  "R23-MAIN": { laps: 58, km: 306.2 }  // Abu Dhabi
};

// Fallback กรณีที่ยังไม่ได้อัปโหลดไฟล์ PNG รูปรถ Top-down ขึ้นโฟลเดอร์ assets/cars-topdown/
function handleTrackCarFallback(imgEl, teamName) {
  if (!imgEl || imgEl.dataset.fallbackDone === '1') return;
  imgEl.dataset.fallbackDone = '1';
  const rawSide = (typeof TEAM_CARS !== 'undefined' && TEAM_CARS[teamName]) ? TEAM_CARS[teamName] : '';
  if (rawSide) {
    imgEl.src = getDriveDirectLink(rawSide);
    imgEl.classList.add('sidecar-fallback');
  } else {
    imgEl.style.display = 'none';
  }
}

// แตะที่บล็อกแทร็กนับถอยหลังหน้าแรก แล้ววาร์ปพาเข้าแท็บ PREDICT ทันที
function jumpToPredictFromHome() {
  const predBtn = document.querySelectorAll('.f1-nav-link')[1];
  if (predBtn) {
    showTab('tab-pred', predBtn);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function updateBoxBoxTrackAndSeasonZone() {
  const timerEl = document.getElementById('bbHomeCountdown');
  const labelEl = document.getElementById('bbNextRaceLabel');
  if (!timerEl || !labelEl) return;

  const allRaces = Array.isArray(globalRaces) ? globalRaces : [];
  const mainRaces = allRaces.filter(function(r) {
    return r.id.includes('-MAIN') || r.type === 'Main';
  });

  // 1. ค้นหาสนามถัดไปที่เปิดรับคำทาย (หรือสนามอนาคตที่ใกล้ที่สุด)
  const nowMs = Date.now();
  let targetRace = null;
  let targetDl = null;

  const openWithDl = allRaces
    .filter(function(r) { return r.status === 'OPEN' && r.deadline; })
    .map(function(r) { return { race: r, dt: parseThaiDeadline(r.deadline) }; })
    .filter(function(item) { return item.dt && !isNaN(item.dt.getTime()) && item.dt.getTime() > nowMs; })
    .sort(function(a, b) { return a.dt.getTime() - b.dt.getTime(); });

  if (openWithDl.length > 0) {
    targetRace = openWithDl[0].race;
    targetDl = openWithDl[0].dt;
  } else {
    const upcomingAny = allRaces
      .filter(function(r) { return String(r.status || '').toUpperCase() !== 'CALCULATED' && r.deadline; })
      .map(function(r) { return { race: r, dt: parseThaiDeadline(r.deadline) }; })
      .filter(function(item) { return item.dt && !isNaN(item.dt.getTime()) && item.dt.getTime() > nowMs; })
      .sort(function(a, b) { return a.dt.getTime() - b.dt.getTime(); });

    if (upcomingAny.length > 0) {
      targetRace = upcomingAny[0].race;
      targetDl = upcomingAny[0].dt;
    }
  }

  if (bbHomeTimerInterval) clearInterval(bbHomeTimerInterval);

  if (targetRace && targetDl) {
    const cleanGpName = String(targetRace.name || '')
      .replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '')
      .replace(/\s*\(\s*sprint\s*\)/gi, '')
      .replace(/grand\s*prix/gi, 'GP')
      .trim();
    const sessionType = (targetRace.type === 'Sprint' || /-SPRINT$/i.test(targetRace.id)) ? 'Sprint Parc Fermé in' : 'Parc Fermé Closes in';
    labelEl.textContent = cleanGpName + ' • ' + sessionType;

    const tickHomeTimer = function() {
      const diff = targetDl.getTime() - Date.now();
      if (diff <= 0) {
        timerEl.textContent = 'LOCKED';
        clearInterval(bbHomeTimerInterval);
        return;
      }
      const totalHours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      // แสดงรูปแบบ HH:MM:SS (เช่น 19:35:00 หรือ 118:24:09) เหมือนแอป BoxBox ต้นฉบับ
      timerEl.textContent =
        String(totalHours).padStart(2, '0') + ':' +
        String(mins).padStart(2, '0') + ':' +
        String(secs).padStart(2, '0');
    };

    tickHomeTimer();
    bbHomeTimerInterval = setInterval(tickHomeTimer, 1000);
  } else {
    const anyOpen = allRaces.find(function(r) { return r.status === 'OPEN'; });
    if (anyOpen) {
      const cleanOpen = String(anyOpen.name || '').replace(/\s*\(.*?\)/g, '').replace(/grand\s*prix/gi, 'GP').trim();
      labelEl.textContent = cleanOpen + ' • Predictions Open Now';
      timerEl.textContent = 'OPEN NOW';
    } else {
      labelEl.textContent = '2026 F1 Fantasy League • Season Complete';
      timerEl.textContent = '00:00:00';
    }
  }

  // 2. คำนวณความคืบหน้าฤดูกาลจริง (Season Progress Ring + GP Completed + KM + Laps)
  const totalMainGPs = mainRaces.length > 0 ? mainRaces.length : 23;
  let completedCount = 0;
  let coveredKm = 0;
  let completedLaps = 0;

  mainRaces.forEach(function(r) {
    const isDone = String(r.status || '').toUpperCase() === 'CALCULATED' ||
      (r.deadline && parseThaiDeadline(r.deadline) && (parseThaiDeadline(r.deadline).getTime() + 4 * 3600000 < nowMs));
    if (isDone) {
      completedCount++;
      const spec = CIRCUIT_SPECS_2026[r.id] || { laps: 58, km: 305.5 };
      coveredKm += spec.km;
      completedLaps += spec.laps;
    }
  });

  const pct = totalMainGPs > 0 ? Math.min(100, Math.round((completedCount / totalMainGPs) * 100)) : 0;
  const circumference = 402.12; // 2 * Math.PI * 64
  const dashOffset = circumference - (pct / 100) * circumference;

  const arcEl = document.getElementById('bbSeasonRingArc');
  const pctEl = document.getElementById('bbSeasonPctNum');
  const gpValEl = document.getElementById('bbGpCompletedVal');
  const kmValEl = document.getElementById('bbKmCoveredVal');
  const lapsValEl = document.getElementById('bbLapsCompletedVal');

  if (arcEl) {
    setTimeout(function() {
      arcEl.style.strokeDashoffset = String(dashOffset);
    }, 80);
  }
  if (pctEl) pctEl.textContent = String(pct);
  if (gpValEl) gpValEl.textContent = completedCount + '/' + totalMainGPs;
  if (kmValEl) kmValEl.textContent = coveredKm.toFixed(1) + 'KM';
  if (lapsValEl) lapsValEl.textContent = completedLaps.toLocaleString('en-US');
}

// =========================================================
// 🏎️ CONSTRUCTOR DETAIL & SPECS ENGINE (BOXBOX STYLE)
// =========================================================
let teamHeroModalInstance = null;
let currentViewingTeamName = null;
let season2026TeamMetricsCache = null;
let season2026DriverMetricsCache = null;
let season2026UnifiedPromise = null;

// แปลงชื่อทีมและชื่อนักขับจาก Jolpica/Ergast API ให้ตรงกับชื่อในแอป 100%
function mapErgastTeamToApp(constructorName, constructorId) {
  const raw = String(constructorName || constructorId || '').toLowerCase();
  if (raw.includes('mercedes')) return 'Mercedes';
  if (raw.includes('ferrari')) return 'Ferrari';
  if (raw.includes('mclaren')) return 'McLaren';
  if (raw.includes('red bull') || raw === 'red_bull') return 'Red Bull Racing';
  if (raw.includes('aston')) return 'Aston Martin';
  if (raw.includes('williams')) return 'Williams';
  if (raw.includes('alpine')) return 'Alpine';
  if (raw.includes('rb') || raw.includes('racing bulls') || raw.includes('vcarb') || raw.includes('alphatauri')) return 'VCARB';
  if (raw.includes('audi') || raw.includes('sauber') || raw.includes('kick')) return 'Audi';
  if (raw.includes('haas')) return 'Haas';
  if (raw.includes('cadillac') || raw.includes('andretti')) return 'Cadillac';
  return constructorName || '';
}

function mapErgastDriverToApp(driverObj) {
  if (!driverObj) return '';
  const full = ((driverObj.givenName || '') + ' ' + (driverObj.familyName || '')).trim();
  if (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[full]) return full;

  const fam = String(driverObj.familyName || '').toLowerCase();
  const code = String(driverObj.code || '').toUpperCase();
  const num = String(driverObj.permanentNumber || '');

  if (fam.includes('antonelli') || code === 'ANT') return 'Kimi Antonelli';
  if (fam.includes('hulkenberg') || fam.includes('hülkenberg') || code === 'HUL') return 'Nico Hulkenberg';
  if (fam.includes('perez') || fam.includes('pérez') || code === 'PER') return 'Sergio Pérez';
  if (fam.includes('lindblad') || code === 'LIN') return 'Arvid Lindblad';
  if (fam.includes('hadjar') || code === 'HAD') return 'Isack Hadjar';
  if (fam.includes('bortoleto') || code === 'BOR') return 'Gabriel Bortoleto';
  if (fam.includes('bearman') || code === 'BEA') return 'Oliver Bearman';
  if (fam.includes('colapinto') || code === 'COL') return 'Franco Colapinto';

  const keys = Object.keys(typeof DRIVER_INFO !== 'undefined' ? DRIVER_INFO : {});
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k.toLowerCase().endsWith(fam) && fam.length > 2) return k;
    if (typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[k] === num) return k;
  }
  return full;
}

// ดึงข้อมูลครบทุกสนามปี 2026 จาก Jolpica F1 API (ไม่โดนบล็อก 429 ของ OpenF1 และได้สถิติครบ 100% ทั้งนักขับและทีม!)
async function loadUnifiedSeason2026Metrics() {
  if (season2026TeamMetricsCache && season2026DriverMetricsCache) {
    return { teams: season2026TeamMetricsCache, drivers: season2026DriverMetricsCache };
  }
  if (season2026UnifiedPromise) return season2026UnifiedPromise;

  try {
    const cachedRaw = localStorage.getItem('f1_unified_2026_metrics_v4');
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && parsed.timestamp && (Date.now() - parsed.timestamp < 1800000) && parsed.teams && parsed.drivers) {
        const sumCheck = Object.values(parsed.teams).reduce(function(s, v) { return s + (v.wins || 0); }, 0);
        if (sumCheck > 0) {
          season2026TeamMetricsCache = parsed.teams;
          season2026DriverMetricsCache = parsed.drivers;
          return { teams: parsed.teams, drivers: parsed.drivers };
        }
      }
    }
  } catch (e) {}

  season2026UnifiedPromise = (async function() {
    const teams = {};
    const drivers = {};
    const allTeams = ["Ferrari", "Red Bull Racing", "McLaren", "Mercedes", "Aston Martin", "Alpine", "Williams", "VCARB", "Audi", "Haas", "Cadillac"];
    allTeams.forEach(function(t) { teams[t] = { wins: 0, podiums: 0, poles: 0, dnfs: 0 }; });
    Object.keys(typeof DRIVER_INFO !== 'undefined' ? DRIVER_INFO : {}).forEach(function(d) {
      drivers[d] = { wins: 0, podiums: 0, poles: 0, dnfs: 0 };
    });

    let totalWinsCounted = 0;

    // ชั้นที่ 1: ดึงแบบรวดเดียวจาก Jolpica Ergast 2026 API (เร็ว 0.5 วิ ไม่ชน Rate Limit)
    try {
      async function fetchAllJolpicaPages(endpointType) {
        let allRacesMap = {};
        let offset = 0;
        const limit = 100;
        for (let page = 0; page < 6; page++) {
          const url = 'https://api.jolpi.ca/ergast/f1/2026/' + endpointType + '.json?limit=' + limit + '&offset=' + offset;
          const controller = new AbortController();
          const tid = setTimeout(function() { controller.abort(); }, 4000);
          const resp = await fetch(url, { signal: controller.signal }).finally(function() { clearTimeout(tid); });
          if (!resp.ok) break;
          const json = await resp.json();
          const raceList = json?.MRData?.RaceTable?.Races || [];
          const total = parseInt(json?.MRData?.total || '0', 10);

          raceList.forEach(function(r) {
            const rKey = String(r.round);
            if (!allRacesMap[rKey]) allRacesMap[rKey] = { Results: [], QualifyingResults: [] };
            if (Array.isArray(r.Results)) allRacesMap[rKey].Results.push.apply(allRacesMap[rKey].Results, r.Results);
            if (Array.isArray(r.QualifyingResults)) allRacesMap[rKey].QualifyingResults.push.apply(allRacesMap[rKey].QualifyingResults, r.QualifyingResults);
          });

          offset += limit;
          if (offset >= total || raceList.length === 0) break;
        }
        return Object.values(allRacesMap);
      }

      const [raceRounds, qualiRounds] = await Promise.all([
        fetchAllJolpicaPages('results').catch(function() { return []; }),
        fetchAllJolpicaPages('qualifying').catch(function() { return []; })
      ]);

      raceRounds.forEach(function(race) {
        (race.Results || []).forEach(function(res) {
          const dName = mapErgastDriverToApp(res.Driver);
          const tName = mapErgastTeamToApp(res.Constructor?.name, res.Constructor?.constructorId) || (DRIVER_INFO[dName]?.standingsTeam || DRIVER_INFO[dName]?.team || '');
          const pos = parseInt(res.position, 10);
          const status = String(res.status || '');
          const posText = String(res.positionText || '');
          const isClassified = status === 'Finished' || status.startsWith('+') || (!isNaN(pos) && !['R','D','E','W','F','N'].includes(posText));

          if (dName && drivers[dName]) {
            if (!isClassified) drivers[dName].dnfs++;
            else if (!isNaN(pos)) {
              if (pos === 1) { drivers[dName].wins++; totalWinsCounted++; }
              if (pos >= 1 && pos <= 3) drivers[dName].podiums++;
            }
          }
          if (tName && teams[tName]) {
            if (!isClassified) teams[tName].dnfs++;
            else if (!isNaN(pos)) {
              if (pos === 1) teams[tName].wins++;
              if (pos >= 1 && pos <= 3) teams[tName].podiums++;
            }
          }
        });
      });

      qualiRounds.forEach(function(qRace) {
        const poleRes = (qRace.QualifyingResults || []).find(function(qr) { return parseInt(qr.position, 10) === 1; });
        if (poleRes) {
          const dName = mapErgastDriverToApp(poleRes.Driver);
          const tName = mapErgastTeamToApp(poleRes.Constructor?.name, poleRes.Constructor?.constructorId) || (DRIVER_INFO[dName]?.standingsTeam || '');
          if (dName && drivers[dName]) drivers[dName].poles++;
          if (tName && teams[tName]) teams[tName].poles++;
        }
      });
    } catch (e) {}

    // ชั้นที่ 2 (Fallback อัตโนมัติหาก Jolpica ล่มหรือยังไม่มีข้อมูลปี 2026):
    // ดึงผลทั้งฤดูกาลด้วย Single Bulk Query ของ OpenF1 (?position<=3) แค่ 2 คำขอ ไม่ติด 404/429 100%!
    if (totalWinsCounted === 0) {
      try {
        const sessions = await fetchOpenF1Cached('https://api.openf1.org/v1/sessions?year=2026', 900000);
        const now = new Date();
        const pastSessions = (Array.isArray(sessions) ? sessions : []).filter(function(s) {
          return s && s.date_start && new Date(s.date_start) <= now && !String(s.session_name || '').toLowerCase().includes('practice');
        });

        const mainRaceKeys = new Set();
        const qualiKeys = new Set();
        pastSessions.forEach(function(s) {
          const sName = String(s.session_name || '').toLowerCase();
          const sType = String(s.session_type || '').toLowerCase();
          // แยกเฉพาะ Main Race แท้ๆ (ไม่เอา Sprint)
          if (sName === 'race' && !sType.includes('sprint')) mainRaceKeys.add(s.session_key);
          else if (sName === 'qualifying') qualiKeys.add(s.session_key);
        });

        const latestKey = pastSessions.length > 0 ? pastSessions[pastSessions.length - 1].session_key : 'latest';
        const [dList, top3All, dnfAll] = await Promise.all([
          fetchOpenF1Cached('https://api.openf1.org/v1/drivers?session_key=' + latestKey, 900000).catch(function() { return []; }),
          fetchOpenF1Cached('https://api.openf1.org/v1/session_result?position<=3&session_key>=11000', 1800000).catch(function() { return []; }),
          fetchOpenF1Cached('https://api.openf1.org/v1/session_result?dnf=true&session_key>=11000', 1800000).catch(function() { return []; })
        ]);

        const numToDriver = {};
        (Array.isArray(dList) ? dList : []).forEach(function(d) {
          if (d && d.driver_number != null && typeof resolveAppDriverName === 'function') {
            numToDriver[d.driver_number] = resolveAppDriverName(d);
          }
        });
        // สำรองจาก DRIVER_NUMBERS ใน data-config.js เผื่อนักขับบางคนไม่ได้ลงสนามล่าสุด
        if (typeof DRIVER_NUMBERS !== 'undefined') {
          Object.keys(DRIVER_NUMBERS).forEach(function(name) {
            const n = Number(DRIVER_NUMBERS[name]);
            if (n && !numToDriver[n]) numToDriver[n] = name;
          });
        }

        (Array.isArray(top3All) ? top3All : []).forEach(function(item) {
          const dName = numToDriver[item.driver_number];
          const tName = dName && DRIVER_INFO[dName] ? (DRIVER_INFO[dName].standingsTeam || DRIVER_INFO[dName].team) : '';
          const pos = Number(item.position);

          if (mainRaceKeys.has(item.session_key)) {
            if (dName && drivers[dName]) {
              if (pos === 1) drivers[dName].wins++;
              if (pos >= 1 && pos <= 3) drivers[dName].podiums++;
            }
            if (tName && teams[tName]) {
              if (pos === 1) teams[tName].wins++;
              if (pos >= 1 && pos <= 3) teams[tName].podiums++;
            }
          } else if (qualiKeys.has(item.session_key) && pos === 1) {
            if (dName && drivers[dName]) drivers[dName].poles++;
            if (tName && teams[tName]) teams[tName].poles++;
          }
        });

        (Array.isArray(dnfAll) ? dnfAll : []).forEach(function(item) {
          if (!mainRaceKeys.has(item.session_key)) return;
          const dName = numToDriver[item.driver_number];
          const tName = dName && DRIVER_INFO[dName] ? (DRIVER_INFO[dName].standingsTeam || DRIVER_INFO[dName].team) : '';
          if (dName && drivers[dName]) drivers[dName].dnfs++;
          if (tName && teams[tName]) teams[tName].dnfs++;
        });
      } catch (err2) {
        console.warn('OpenF1 bulk fallback warning:', err2);
      }
    }

    season2026TeamMetricsCache = teams;
    season2026DriverMetricsCache = drivers;

    try {
      localStorage.setItem('f1_unified_2026_metrics_v4', JSON.stringify({
        timestamp: Date.now(),
        teams: teams,
        drivers: drivers
      }));
    } catch (e) {}

    if (typeof refreshBoxBoxHeroSlides === 'function') {
      refreshBoxBoxHeroSlides();
    }

    return { teams: teams, drivers: drivers };
  })();

  try {
    return await season2026UnifiedPromise;
  } finally {
    season2026UnifiedPromise = null;
  }
}

async function loadSeason2026TeamMetrics() {
  const res = await loadUnifiedSeason2026Metrics();
  return res.teams;
}

function syncActiveDriverHeroMetrics() {
  if (!currentHeroDriver) return;
  const fullName = currentHeroDriver;
  loadUnifiedSeason2026Metrics().then(function(res) {
    const dStat = res?.drivers?.[fullName];
    if (!dStat || currentHeroDriver !== fullName) return;
    const setIfFound = function(ids, val) {
      ids.forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      });
    };
    setIfFound(['dhWinsVal', 'dhStatWins', 'driverWinsVal'], String(dStat.wins));
    setIfFound(['dhPodiumsVal', 'dhStatPodiums', 'driverPodiumsVal'], String(dStat.podiums));
    setIfFound(['dhPolesVal', 'dhStatPoles', 'driverPolesVal'], String(dStat.poles));
    setIfFound(['dhDnfsVal', 'dhStatDnfs', 'driverDnfsVal'], String(dStat.dnfs).padStart(2, '0'));
  });
}

function openTeamHero(teamName, cardEl, isSwiping) {
  if (!isSwiping) triggerHaptic();
  currentViewingTeamName = teamName;

  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) radioBtn.style.setProperty('display', 'none', 'important');

  const tColor = (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teamName]) ? TEAM_COLORS[teamName] : '#27f4d2';
  const meta = (typeof TEAM_DETAILS_2026 !== 'undefined' && TEAM_DETAILS_2026[teamName]) ? TEAM_DETAILS_2026[teamName] : {
    chassis: 'F1-26', powerUnit: teamName, principal: '-', firstEntry: '-', wccTitles: '00', wdcTitles: '00', base: '-', flag: 'un'
  };

  // ดึงอันดับและคะแนนล่าสุดจากการ์ดในตาราง F1 TEAMS
  let posStr = '01';
  let ptsStr = '0';
  const targetCard = cardEl || Array.from(document.querySelectorAll('#teamStandingsList .team-card')).find(function(c) {
    return (c.querySelector('.team-name')?.textContent || '').trim().toLowerCase() === teamName.toLowerCase();
  });

  if (targetCard) {
    posStr = padTwoDigits((targetCard.querySelector('.col-pos')?.textContent || '1').trim());
    ptsStr = (targetCard.querySelector('.col-pts')?.textContent || '0').trim();
  }

  // ตั้งค่าสีประจำทีมให้ Modal
  const surface = document.getElementById('thModalSurface');
  if (surface) surface.style.setProperty('--th-color', tColor);

  document.getElementById('thTeamName').textContent = teamName;
  document.getElementById('thChassisTop').textContent = meta.chassis;
  document.getElementById('thPosVal').textContent = posStr;

  const ptsEl = document.getElementById('thPtsVal');
  if (ptsEl) ptsEl.textContent = '0';

  // รูปรถ Top-down PNG แนวตั้งฝั่งขวา
  const carImgEl = document.getElementById('thTopDownCarImg');
  if (carImgEl) {
    carImgEl.dataset.fallbackApplied = '';
    carImgEl.classList.remove('fallback-sidecar');
    carImgEl.style.display = 'block';
    carImgEl.src = getTopDownCarUrl(teamName);
    carImgEl.onerror = function() { handleTopDownCarError(carImgEl, teamName); };
  }

  // สร้างรายชื่อนักแข่งในทีม (แตะเพื่อเปิดหน้าโปรไฟล์นักแข่งเดิมได้ทันที!)
  const teamDrivers = Object.keys(DRIVER_INFO || {}).filter(function(dName) {
    return (DRIVER_INFO[dName].standingsTeam || DRIVER_INFO[dName].team) === teamName && dName !== 'Rafael Camara';
  });

  const driversContainer = document.getElementById('thDriversListContainer');
  if (driversContainer) {
    driversContainer.innerHTML = teamDrivers.map(function(fullName) {
      const num = (typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[fullName]) ? DRIVER_NUMBERS[fullName] : '--';
      const code3 = fullName.split(' ').pop().substring(0, 3).toUpperCase();
      const safeName = fullName.replace(/'/g, "\\'");
      const dPts = (window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName]) ? window.f1DriverStandingsMap[fullName].points : '';

      return '<div class="bb-th-info-row clickable-driver" onclick="openDriverFromTeamModal(\'' + safeName + '\')">' +
        '<div class="bb-th-row-lead"><span class="bb-th-driver-num">' + escapeHtml(num) + '</span></div>' +
        '<div class="bb-th-row-main">' +
          '<div class="bb-th-row-title">' + escapeHtml(code3) + '</div>' +
          '<div class="bb-th-row-sub">' + escapeHtml(fullName) + '</div>' +
        '</div>' +
        '<div class="text-end d-flex align-items-center gap-2">' +
          (dPts !== '' ? '<span class="small text-secondary" style="font-family:\'Inter\',sans-serif;">' + dPts + ' PTS</span>' : '') +
          '<i class="fa-solid fa-chevron-right text-secondary" style="font-size:0.75rem;"></i>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // สร้างรายการข้อมูลสเปกและประวัติทีม 7 แถว (เหมือนภาพ S__5177346.jpg เป๊ะๆ)
  const rawLogo = (typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[teamName]) ? STANDINGS_TEAM_LOGOS[teamName] : (TEAM_LOGOS[teamName] || '');
  const logoSrc = rawLogo ? getDriveDirectLink(rawLogo) : '';

  const engineSvg = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8l3-3 3 3M20 8l-3-3-3 3"/><circle cx="12" cy="14" r="5"/><path d="M8.5 10.5L6 8M15.5 10.5L18 8"/></svg>';

  const specsContainer = document.getElementById('thSpecsListContainer');
  if (specsContainer) {
    specsContainer.innerHTML =
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead">' + (logoSrc ? '<img src="' + logoSrc + '" class="bb-th-spec-logo" alt="">' : '<i class="fa-solid fa-car bb-th-spec-icon"></i>') + '</div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.chassis) + '</div><div class="bb-th-row-sub">Chassis</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead text-white">' + engineSvg + '</div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.powerUnit) + '</div><div class="bb-th-row-sub">Power Unit</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead"><i class="fa-regular fa-user bb-th-spec-icon"></i></div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.principal) + '</div><div class="bb-th-row-sub">Team Principal</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead"><i class="fa-solid fa-bullseye bb-th-spec-icon"></i></div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.firstEntry) + '</div><div class="bb-th-row-sub">First Entry</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead"><i class="fa-solid fa-trophy bb-th-spec-icon"></i></div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.wccTitles) + '</div><div class="bb-th-row-sub">Constructors\' Championship</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row">' +
        '<div class="bb-th-row-lead"><i class="fa-solid fa-trophy bb-th-spec-icon"></i></div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.wdcTitles) + '</div><div class="bb-th-row-sub">Drivers\' Championship</div></div>' +
      '</div>' +
      '<div class="bb-th-info-row border-0">' +
        '<div class="bb-th-row-lead"><img src="https://flagcdn.com/w80/' + meta.flag + '.png" class="bb-th-spec-flag" alt=""></div>' +
        '<div class="bb-th-row-main"><div class="bb-th-row-title">' + escapeHtml(meta.base) + '</div><div class="bb-th-row-sub">Base</div></div>' +
      '</div>';
  }

  // โหลดสถิติ Wins, Podiums, Poles, DNFs สดจาก OpenF1 API
  const setMetricsUI = function(mObj) {
    const m = (mObj && mObj[teamName]) ? mObj[teamName] : { wins: 0, podiums: 0, poles: 0, dnfs: 0 };
    document.getElementById('thWinsVal').textContent = String(m.wins);
    document.getElementById('thPodiumsVal').textContent = String(m.podiums);
    document.getElementById('thPolesVal').textContent = String(m.poles);
    document.getElementById('thDnfsVal').textContent = String(m.dnfs).padStart(2, '0');
  };

  if (season2026TeamMetricsCache) {
    setMetricsUI(season2026TeamMetricsCache);
  } else {
    setMetricsUI(null);
    loadSeason2026TeamMetrics().then(function(freshMetrics) {
      if (currentViewingTeamName === teamName) setMetricsUI(freshMetrics);
    });
  }

  const modalEl = document.getElementById('teamHeroModal');
  const scrollBody = document.getElementById('thScrollBody');
  if (scrollBody && !isSwiping) scrollBody.scrollTop = 0;

  if (!teamHeroModalInstance) {
    teamHeroModalInstance = new bootstrap.Modal(modalEl);
    initTeamHeroSwipeGesture(modalEl);
  }

  if (!modalEl.classList.contains('show')) {
    teamHeroModalInstance.show();
    setTimeout(function() { animateCountUp(ptsEl, ptsStr, 1200); }, 80);
  } else {
    animateCountUp(ptsEl, ptsStr, 500);
  }
}

function scrollTeamModalToSpecs() {
  triggerHaptic();
  const specsSec = document.getElementById('thSpecsSection');
  if (specsSec) specsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// แตะที่ชื่อนักแข่งในหน้าทีม -> เปิดหน้าโปรไฟล์นักแข่งเดิมของคุณซ้อนขึ้นมาทันที
function openDriverFromTeamModal(driverFullName) {
  triggerHaptic();
  openDriverHero(driverFullName, null, false);
}

// รองรับการปัดนิ้วซ้าย-ขวา (Swipe) เพื่อเลื่อนดูทีมถัดไปตามอันดับ WCC
function initTeamHeroSwipeGesture(modalEl) {
  const body = modalEl.querySelector('.bb-team-scroll-body');
  if (!body || body.dataset.swipeReady === '1') return;
  body.dataset.swipeReady = '1';

  let startX = 0, startY = 0;
  body.addEventListener('touchstart', function(e) {
    if (e.changedTouches && e.changedTouches.length > 0) {
      startX = e.changedTouches[0].screenX;
      startY = e.changedTouches[0].screenY;
    }
  }, { passive: true });

  body.addEventListener('touchend', function(e) {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].screenX - startX;
    const dy = e.changedTouches[0].screenY - startY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const cards = Array.from(document.querySelectorAll('#teamStandingsList .team-card'));
      const orderedTeams = cards.map(function(c) { return (c.querySelector('.team-name')?.textContent || '').trim(); }).filter(Boolean);
      if (orderedTeams.length === 0) return;
      const curIdx = Math.max(0, orderedTeams.indexOf(currentViewingTeamName));
      const nextIdx = (curIdx + (dx < 0 ? 1 : -1) + orderedTeams.length) % orderedTeams.length;
      openTeamHero(orderedTeams[nextIdx], cards[nextIdx], true);
    }
  }, { passive: true });
}
// =========================================================
// ✨ AUTO EDGE-BLACK REMOVER FOR TOP-DOWN CAR PNGs
// ลบเฉพาะพื้นหลังสีดำด้านนอกตัวรถอัตโนมัติ โดยรักษาสีดำของล้อยางและตัวรถให้สดคมกริบ 100%
// =========================================================
const processedTransparentCarsCache = {};

function stripCarOuterBlackBg(imgEl) {
  if (!imgEl || imgEl.dataset.bgStripped === '1') return;
  const src = imgEl.currentSrc || imgEl.src || '';
  if (!src || src.startsWith('data:')) return;

  if (processedTransparentCarsCache[src]) {
    imgEl.dataset.bgStripped = '1';
    imgEl.src = processedTransparentCarsCache[src];
    return;
  }

  const tempImg = new Image();
  tempImg.crossOrigin = 'anonymous';
  tempImg.onload = function() {
    try {
      const w = tempImg.naturalWidth;
      const h = tempImg.naturalHeight;
      if (!w || !h) return;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(tempImg, 0, 0);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // เช็กมุมภาพก่อน: ถ้ารูปโปร่งใสแท้มาอยู่แล้ว (alpha มุมภาพ = 0) ขลิบแค่เส้นขอบ 3px ก็พอ
      if (d[3] === 0 && d[(w - 1) * 4 + 3] === 0) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (x < 4 || x >= w - 4 || y < 3 || y >= h - 3) {
              d[(y * w + x) * 4 + 3] = 0;
            }
          }
        }
      } else {
        // กรณีมีพื้นหลังสีดำติดมา: ใช้ Flood-fill ไล่จากขอบภาพทั้ง 4 ด้าน ลบเฉพาะสีดำนอกตัวรถ!
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;
        const threshold = 26; // ความเข้มสีดำของพื้นหลังนอกตัวรถ

        const tryPush = function(px, py) {
          const idx = py * w + px;
          if (visited[idx]) return;
          const p4 = idx * 4;
          if (d[p4] <= threshold && d[p4 + 1] <= threshold && d[p4 + 2] <= threshold) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
        for (let y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

        while (head < tail) {
          const curr = queue[head++];
          d[curr * 4 + 3] = 0; // เจาะโปร่งใส 100%
          const cx = curr % w;
          const cy = (curr / w) | 0;
          if (cx > 0) tryPush(cx - 1, cy);
          if (cx < w - 1) tryPush(cx + 1, cy);
          if (cy > 0) tryPush(cx, cy - 1);
          if (cy < h - 1) tryPush(cx, cy + 1);
        }

        // เกลี่ยขอบ (Soft Feather 1px) รอบรอยต่อไม่ให้หยัก
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (!visited[idx]) {
              if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
                const p4 = idx * 4;
                const lum = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
                if (lum < 45) d[p4 + 3] = Math.round((lum / 45) * 255);
              }
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      const cleanUrl = canvas.toDataURL('image/png');
      processedTransparentCarsCache[src] = cleanUrl;

      // อัปเดตทุกภาพที่ใช้ src เดียวกันบนหน้าจอทันที
      document.querySelectorAll('img.bb-topdown-car-img, img.bb-th-car-img, img.bb-track-car').forEach(function(el) {
        if ((el.currentSrc || el.src) === src) {
          el.dataset.bgStripped = '1';
          el.src = cleanUrl;
        }
      });
    } catch (e) {}
  };
  tempImg.src = src;
}

// ดักจับรูปรถ Top-down ทุกจุดอัตโนมัติทันทีที่โหลดภาพเสร็จ
document.addEventListener('load', function(e) {
  const t = e.target;
  if (t && t.tagName === 'IMG' && (t.classList.contains('bb-topdown-car-img') || t.classList.contains('bb-th-car-img') || t.classList.contains('bb-track-car'))) {
    stripCarOuterBlackBg(t);
  }
}, true);
