// หน้า Race Center: ข้อมูลสนาม, คลังรูป 2025, OpenF1 telemetry/ผลเซสชัน
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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

function refreshRaceCenter() {
  triggerHaptic();
  if (isRefreshing) return;
  isRefreshing = true;

const refreshBtns = document.querySelectorAll('.fa-rotate');
  refreshBtns.forEach(btn => btn.classList.add('fa-spin'));

  callGAS("getInitData").then(function(data) {
    isRefreshing = false;
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    if(!data) return;
    
    localStorage.setItem('f1_cached_data', JSON.stringify(data));
    renderUI(data); // renderUI จะโหลดสนามใน Race Context ให้แท็บ TELEMETRY ใหม่อัตโนมัติ

    showToast('อัปเดตข้อมูลและรูปภาพล่าสุดแล้ว!', 'success');
}).catch(function(err) { 
    isRefreshing = false;
    refreshBtns.forEach(btn => btn.classList.remove('fa-spin'));
    showToast('Error: ' + err, 'error'); 
  });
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
      opts += `<option value="${m.meeting_key}" data-name="${escapeHtml(m.meeting_name || '')}">🏁 ${escapeHtml(m.meeting_name || '')}</option>`;
});
    rSel.innerHTML = opts;

    // เลือก meeting ที่ตรงกับสนามใน Race Context (แทนการเลือกสนามล่าสุดเสมอ)
    applyRaceContextToResults(true);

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
