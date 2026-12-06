// หน้าทายผล: ตารางเลือกนักแข่ง, ช่อง Sprint, นับถอยหลัง, ส่งโพย
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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

  updatePredictCover(raceId); // ภาพปก + ชื่อสนาม (แสดงตลอด แม้ไม่มีภาพ)

  ['spPos1','spPos2','spPos3','spPos4','pos1','pos2','pos3','pos4','posFL'].forEach(function(id) { 
    const el = document.getElementById(id);
    if (el) el.value = ''; 
    updateCardUI(id, ''); 
  });

  const player = localStorage.getItem('f1_player_name'); 
  const histAlert = document.getElementById('savedPredAlert');
  if (player) {
    // ส่ง PIN ไปด้วย: ระหว่างที่สนามยังเปิดรับ server จะคืนโพยให้เฉพาะเจ้าของเท่านั้น
    const playerPin = localStorage.getItem('f1_player_pin') || '';
    const reqs = [callGAS("getUserSavedPrediction", { raceId: raceId, playerName: player, pin: playerPin })];
    if (pairedSprintRaceId) {
      reqs.push(callGAS("getUserSavedPrediction", { raceId: pairedSprintRaceId, playerName: player, pin: playerPin }));
    }

    Promise.all(reqs).then(function(results) {
      const mainRes = results[0] || { found: false };
      const spRes = results[1] || { found: false };
      // PIN ไม่ผ่าน (เช่น เปลี่ยน PIN หรือยังไม่เคยตั้ง) -> แจ้งให้เข้าสู่ระบบใหม่
      if (mainRes.success === false && mainRes.msg) showToast(mainRes.msg, 'error');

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
