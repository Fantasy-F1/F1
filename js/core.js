// แกนหลักของแอป: ตัวแปรสถานะ, เริ่มต้นแอป (window.onload), สลับแท็บ, โหลดข้อมูล, บัญชีผู้เล่น (login/register), ตัวช่วยทั่วไป
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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
  // ป้ายปีบนหน้าจอทั้งหมดใช้ APP_SEASON จาก data-config.js
  document.querySelectorAll('[data-season]').forEach(function(el) { el.textContent = String(APP_SEASON); });
  document.title = '🏁 F1 PREDICTION LEAGUE ' + APP_SEASON;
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

// ---------- โหลดสคริปต์เฉพาะตอนต้องใช้ (ไม่ต้องโหลดตอนเปิดแอป) ----------
const lazyScriptCache = {};
function loadScriptOnce(src) {
  if (lazyScriptCache[src]) return lazyScriptCache[src];
  const p = new Promise(function(resolve, reject) {
    const s = document.createElement('script');
    s.src = src;
    s.onload = function() { resolve(); };
    s.onerror = function() { delete lazyScriptCache[src]; s.remove(); reject(new Error('โหลด ' + src + ' ไม่สำเร็จ')); };
    document.head.appendChild(s);
  });
  lazyScriptCache[src] = p;
  return p;
}
// Chart.js ใช้แค่กราฟสถิติผู้เล่นและกราฟฟอร์มนักแข่ง
const CHART_JS_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js';
function ensureChartJs() {
  return typeof Chart !== 'undefined' ? Promise.resolve() : loadScriptOnce(CHART_JS_URL);
}
// แผงแอดมิน (js/admin.js) ใช้แค่แอดมิน: โหลดตอนเปิดแผงครั้งแรก
let adminReady = null;
function ensureAdminJs() {
  if (!adminReady) {
    adminReady = loadScriptOnce('js/admin.js').then(function() {
      if (globalRaces.length > 0 && document.getElementById('adMediaRace')) {
        document.getElementById('adMediaRace').value = globalRaces[0].id;
        onAdminMediaRaceChange();
      }
    });
    adminReady.catch(function() { adminReady = null; });
  }
  return adminReady;
}

function openAdminModal() {
  ensureAdminJs().then(function() { adminModalInstance.show(); })
    .catch(function() { showToast('โหลดแผงแอดมินไม่สำเร็จ ลองใหม่อีกครั้ง', 'error'); });
} 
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

function switchToRegisterFromLogin() { loginGateModalInstance.hide(); regModalInstance.show(); }

// หน้าเข้าสู่ระบบ: อัปเดตชื่อ/โลโก้ทีมที่แสดงในช่องผู้เล่น และจุด PIN 4 จุด
function updateLoginGateUI() {
  const sel = document.getElementById('loginPlayerSelect');
  const label = document.getElementById('loginPlayerLabel');
  const logo = document.getElementById('loginTeamLogo');
  const name = sel ? sel.value : '';
  if (label) {
    label.textContent = name || 'แตะเพื่อเลือกชื่อ';
    label.classList.toggle('is-empty', !name);
  }
  if (logo) {
    let src = '';
    if (name && typeof globalLeaderboard !== 'undefined') {
      const row = globalLeaderboard.find(function(r) { return String(r[1]).toLowerCase() === name.toLowerCase(); });
      const team = row ? row[4] : '';
      const raw = team ? (((typeof STANDINGS_TEAM_LOGOS !== 'undefined' && STANDINGS_TEAM_LOGOS[team]) || (typeof TEAM_LOGOS !== 'undefined' && TEAM_LOGOS[team])) || '') : '';
      src = raw ? getDriveDirectLink(raw) : '';
    }
    if (src) { if (logo.getAttribute('src') !== src) logo.src = src; logo.hidden = false; }
    else { logo.hidden = true; logo.removeAttribute('src'); }
  }
  const pinEl = document.getElementById('loginPin');
  if (pinEl) {
    const clean = pinEl.value.replace(/\D/g, '').slice(0, 4);
    if (clean !== pinEl.value) pinEl.value = clean;
    const dots = document.querySelectorAll('#loginPinDots i');
    dots.forEach(function(d, i) { d.classList.toggle('on', i < clean.length); });
  }
}

function confirmLoginGate() { 
  triggerHaptic(); 
  const selected = document.getElementById('loginPlayerSelect').value; 
  const pinEl = document.getElementById('loginPin');
  const pin = pinEl ? pinEl.value : "";

  if (!selected) { showToast('กรุณาเลือกชื่อก่อน', 'error'); return; } 
  if (pinEl && (!pin || pin.length !== 4)) { showToast('กรุณากรอก PIN 4 หลัก', 'error'); return; }

  const btn = document.getElementById('loginGoBtn');
  const oldText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

  callGAS("loginPlayer", { playerName: selected, pin: pin }).then(function(res) {
    btn.disabled = false; 
    btn.innerHTML = oldText;
    if (res.success) {
      localStorage.setItem('f1_player_name', selected); 
      localStorage.setItem('f1_player_pin', pin); 
      syncOneSignalUser(selected);
      if (pinEl) pinEl.value = '';
      updateLoginGateUI();
      updateUserSessionUI(); 
      loginGateModalInstance.hide(); 
      onRaceChange(); 
      showToast('เข้าสู่ระบบสำเร็จ!', 'success'); 
    } else {
      showToast(res.msg, 'error');
      if (pinEl) { pinEl.value = ''; updateLoginGateUI(); }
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
  setNavHidden(false); // เปลี่ยนแท็บแล้วเมนูล่างกลับมาเสมอ

  // แสดงโซนหัวหน้าแรกสไตล์ BoxBox เฉพาะเมื่ออยู่ที่แท็บแรก (STANDINGS) เท่านั้น
  const bbHeader = document.getElementById('boxboxHomeSections');
  if (bbHeader) {
    bbHeader.style.display = (tabId === 'tab-lb') ? 'block' : 'none';
  }

  // 🏁 ซิงค์สนามที่เลือกไว้ (Race Context) เข้าแท็บที่เพิ่งเปิด
  syncRaceContextForTab(tabId, false);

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

// ตัวเลือกสนามในหน้า PREDICT: แสดงเฉพาะสนามที่ยังเปิดรับคำทายจริง (สถานะ OPEN และยังไม่เลยเวลาปิดรับ)
// สุดสัปดาห์ Sprint: จับคู่ Sprint กับ Main เฉพาะตอนที่ Sprint ยังเปิดอยู่ · Sprint ปิดแล้วเหลือ Main อย่างเดียว (ทายต่อได้จนถึงเวลาปิดของ Main)
function isRaceOpenForPredict_(r) {
  if (!r || String(r.status || '').trim().toUpperCase() !== 'OPEN') return false;
  const dl = r.deadline ? parseThaiDeadline(r.deadline) : null;
  return !(dl && !isNaN(dl.getTime()) && dl.getTime() <= Date.now());
}

function buildPredictRaceSelect() {
  const selRace = document.getElementById('selRace');
  if (!selRace) return;
  const openRaces = (globalRaces || []).filter(isRaceOpenForPredict_);
  const isSprintRace = function(r) { return r.type === 'Sprint' || /-SPRINT$/i.test(r.id); };
  const prefixOf = function(r) { return r.id.replace(/-(MAIN|SPRINT)$/i, ''); };
  const currentSelected = selRace.value;

  const sprintByPrefix = {};
  openRaces.forEach(function(r) { if (isSprintRace(r)) sprintByPrefix[prefixOf(r)] = r; });

  const items = [];
  openRaces.forEach(function(r) {
    const isSp = isSprintRace(r);
    const hasMainOpen = openRaces.some(function(m) { return m.id !== r.id && prefixOf(m) === prefixOf(r) && !isSprintRace(m); });
    if (isSp && hasMainOpen) return; // Sprint ผูกไว้ในแถว Main แทน
    const pairedSp = !isSp ? (sprintByPrefix[prefixOf(r)] || null) : null;
    const baseName = r.name.replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '').trim();
    items.push({
      id: r.id, type: r.type, deadline: r.deadline || '',
      sprintId: pairedSp ? pairedSp.id : '', sprintDl: pairedSp ? (pairedSp.deadline || '') : '',
      label: pairedSp ? ('🟢 ⚡ ' + baseName + ' (Sprint + Main Race)') : ('🟢 ' + r.name)
    });
  });

  selRace.innerHTML = (items.length
      ? '<option value="" disabled selected>-- เลือกสนาม --</option>'
      : '<option value="" disabled selected>-- ตอนนี้ยังไม่มีสนามที่เปิดรับคำทาย --</option>') +
    items.map(function(it) {
      return '<option value="' + it.id + '" data-type="' + it.type + '" data-dl="' + it.deadline + '" data-sprint-id="' + it.sprintId + '" data-sprint-dl="' + it.sprintDl + '">' + it.label + '</option>';
    }).join('');

  if (currentSelected && items.some(function(it) { return it.id === currentSelected; })) {
    selRace.value = currentSelected;
  }
}

function renderUI(data) {
  // ตารางในชีตเป็นปีใหม่แล้ว (แอดมินกด "ดึงตาราง") → แอปเปลี่ยนปีแล้วโหลดหน้าใหม่ 1 ครั้ง
  if (data && typeof syncAppSeason === 'function' && syncAppSeason(data.season)) return;
  globalLeaderboard = data.leaderboard || []; 
  globalPlayers = data.players || []; 
  globalRaces = data.races || [];
  if (typeof applySeasonCircuits === 'function') applySeasonCircuits(globalRaces);

  const pGate = document.getElementById('loginPlayerSelect');
  if(pGate) pGate.innerHTML = '<option value="" disabled selected>-- เลือกชื่อ --</option>' + globalPlayers.map(function(p) { return '<option value="' + escapeHtml(p) + '">' + escapeHtml(p) + '</option>'; }).join('');

  const savedPlayer = localStorage.getItem('f1_player_name');
  if (!savedPlayer || !globalPlayers.includes(savedPlayer)) { 
    const loginEl = document.getElementById('loginGateModal');
    if(loginGateModalInstance && loginEl && !loginEl.classList.contains('show')) loginGateModalInstance.show(); 
  } else { 
    if(pGate) pGate.value = savedPlayer; 
  }
  updateLoginGateUI();
  updateUserSessionUI();

  buildPredictRaceSelect();

  const allRaceOpts = '<option value="" disabled selected>-- เลือกสนาม --</option>' + globalRaces.map(function(r) { return '<option value="' + r.id + '" data-type="' + r.type + '">' + (r.status === 'OPEN' ? '🔴' : (r.status === 'CALCULATED' ? '🏁' : '⚡')) + ' ' + r.name + '</option>'; }).join('');

  ['selCommRace','adminRace','adRaceDead','adRaceCheck','adMediaRace','selCenterRace','sel2025Race', 'selFinishedRace'].forEach(function(id) { let el = document.getElementById(id); if(el) el.innerHTML = allRaceOpts; });

  if (globalRaces.length > 0 && typeof onAdminMediaRaceChange === 'function') { document.getElementById('adMediaRace').value = globalRaces[0].id; onAdminMediaRaceChange(); }

  const lbContainer = document.getElementById('lbListContainer'); 
  const podiumContainer = document.getElementById('podiumContainer');

  renderLeagueStandings(lbContainer, podiumContainer); // 🏆 โพเดียม + แถวคะแนน (ดูท้ายไฟล์)
  if (typeof refreshSeasonRecap === 'function') refreshSeasonRecap(); // 🏅 สตรีค/เหรียญ + ป๊อปอัปเหรียญใหม่ (js/recap.js)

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

  // 🏁 Race Context: dropdown ถูกสร้างใหม่แล้ว -> รีเซ็ตสถานะแท็บที่ต้องโหลดใหม่ แล้วซิงค์เฉพาะแท็บที่เปิดอยู่
  raceCtxApplied.center = null;
  raceCtxApplied.comm = null;
  raceCtxApplied.results = null;
  initRaceContext();
  syncRaceContextForTab(getActiveTabId(), false);

    // เรียกใช้ฟังก์ชันวาดหน้าปฏิทิน และอัปเดตโซนแทร็กตัว S + วงแหวนฤดูกาลหน้าแรก
  renderScheduleTab();
if (typeof updateBoxBoxTrackAndSeasonZone === 'function') {
    updateBoxBoxTrackAndSeasonZone();
  }
}

// ปิดหน้าโหลดตอนเข้าแอป (แสดงอย่างน้อย 1.6 วินาที ให้เห็นภาพรถเต็ม ๆ)
function hideAppSplash() {
  const el = document.getElementById('appSplash');
  if (!el || el.classList.contains('is-done')) return;
  // Bootstrap โหลดแบบไม่บล็อกหน้า: รอให้โหลดเสร็จก่อน ไม่ให้เห็นหน้าที่ยังไม่มีสไตล์ (กันค้าง 10 วินาทีด้านล่างยังทำงาน)
  const bs = document.getElementById('bsCss');
  if (bs && bs.media === 'print' && !hideAppSplash.waiting) {
    hideAppSplash.waiting = true;
    const go = function() { hideAppSplash.waiting = false; bs.media = 'all'; hideAppSplash(); };
    bs.addEventListener('load', go); bs.addEventListener('error', go);
    return;
  }
  if (hideAppSplash.waiting) return;
  const wait = Math.max(0, 1600 - (Date.now() - (window.__splashStart || 0)));
  setTimeout(function() {
    el.classList.add('is-done');
    setTimeout(function() { el.remove(); }, 600);
  }, wait);
}
setTimeout(function() { // กันค้าง: เน็ตช้ามากก็ปิดหน้าโหลดภายใน 10 วินาที
  const bs = document.getElementById('bsCss'); if (bs) bs.media = 'all';
  hideAppSplash.waiting = false; hideAppSplash();
}, 10000);

function loadData(ignoreCache = false) {
  if (!ignoreCache) {
    const cachedStr = localStorage.getItem('f1_cached_data');
    if (cachedStr) {
      try {
        const cachedData = JSON.parse(cachedStr);
        renderUI(cachedData);
        document.getElementById('globalLoader').classList.add('hidden');
        hideAppSplash();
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
    hideAppSplash();
  }).catch(function(err) { 
    isRefreshing = false; 
    showToast('Error: ' + err, 'error'); 
    document.getElementById('globalLoader').classList.add('hidden'); 
    hideAppSplash();
  });
}

function handleCheckFinishedRace() { 
  triggerHaptic(); 
  const finSel = document.getElementById('selFinishedRace');
  const raceId = finSel ? finSel.value : '';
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

// =========================================================
// ⬇️ เมนูล่างซ่อนเมื่อเลื่อนจอลง และกลับมาเมื่อเลื่อนขึ้น / อยู่บนสุด
// =========================================================
function setNavHidden(hidden) {
  document.body.classList.toggle('nav-hidden', !!hidden);
}

(function initNavAutoHide() {
  let lastY = window.scrollY || 0;
  let ticking = false;
  const STEP = 10; // ต้องเลื่อนเกินระยะนี้ถึงจะนับ (กันสั่นตอนนิ้วแตะจอ)
  window.addEventListener('scroll', function() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function() {
      ticking = false;
      const y = Math.max(0, window.scrollY || 0);
      if (y < 60) { setNavHidden(false); lastY = y; return; }
      const dy = y - lastY;
      if (Math.abs(dy) < STEP) return;
      // ชนขอบล่าง (iOS เด้ง) ไม่นับเป็นเลื่อนขึ้น
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 2;
      if (dy > 0) setNavHidden(true);
      else if (!atBottom) setNavHidden(false);
      lastY = y;
    });
  }, { passive: true });
})();
