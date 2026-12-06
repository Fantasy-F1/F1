// หน้า Community: โพยของผู้เล่นทั้งลีกและกราฟ consensus
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

let communityChartInstance = null;

// ทำสีให้อ่อนลง (ใช้แยกเพื่อนร่วมทีมที่สีทีมเดียวกันบนวงแหวน)
function lightenHexColor(hex, amount) {
  const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return hex;
  return '#' + [m[1], m[2], m[3]].map(function(h) {
    const v = parseInt(h, 16);
    return Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0');
  }).join('');
}

// กราฟ CONSENSUS TELEMETRY: วงแหวนแบ่งช่วงตามสัดส่วนโหวต P1 (สไตล์เดียวกับ Season Progress Ring หน้าแรก)
function renderConsensusChart(predictionsData, isParcFermeClosed) {
  const lockOverlay = document.getElementById('parcFermeLock');
  const totalBadge = document.getElementById('totalVotersBadge');
  const arcsGroup = document.getElementById('consensusRingArcs');
  const coreEl = document.getElementById('consensusRingCore');
  const pctEl = document.getElementById('consensusTopPct');
  const topValEl = document.getElementById('consensusTopP1Val');
  const topLblEl = document.getElementById('consensusTopP1Lbl');
  const flValEl = document.getElementById('consensusFlVal');
  const flLblEl = document.getElementById('consensusFlLbl');
  const passesEl = document.getElementById('consensusPassesVal');
  const legendEl = document.getElementById('consensusLegend');

  // กราฟแบบเดิมใช้ Chart.js: ถ้ายังค้างอยู่ให้ลบทิ้ง
  if (communityChartInstance) {
    communityChartInstance.destroy();
    communityChartInstance = null;
  }

  const totalVotes = predictionsData.length;
  if (totalBadge) totalBadge.textContent = totalVotes + ' PADDOCK PASSES';
  if (lockOverlay) lockOverlay.style.display = !isParcFermeClosed ? 'flex' : 'none';

  // รีเซ็ตค่าเริ่มต้นทุกครั้ง ป้องกันค่าค้างจากสนามก่อนหน้า
  if (arcsGroup) arcsGroup.innerHTML = '';
  if (coreEl) coreEl.style.fill = '';
  if (pctEl) pctEl.textContent = '0';
  if (topValEl) topValEl.textContent = '--';
  if (topLblEl) topLblEl.textContent = 'P1 Favourite';
  if (flValEl) flValEl.textContent = '--';
  if (flLblEl) flLblEl.textContent = 'Fastest Lap Pick';
  if (passesEl) passesEl.textContent = String(totalVotes);
  if (legendEl) legendEl.innerHTML = '';

  if (totalVotes === 0) return;

  const p1Counts = {};
  const flCounts = {};
  predictionsData.forEach(function(p) {
    const p1 = p.p1 || p.pos1;
    const fl = p.fl || p.posFL;
    if (p1) p1Counts[p1] = (p1Counts[p1] || 0) + 1;
    if (fl) flCounts[fl] = (flCounts[fl] || 0) + 1;
  });

  // เรียงจากโหวตมากไปน้อย และให้สีตามทีม (เพื่อนร่วมทีมคนที่ 2 ใช้สีอ่อนลง)
  const usedColors = {};
  const segments = Object.keys(p1Counts)
    .map(function(name) { return { name: name, count: p1Counts[name] }; })
    .sort(function(a, b) { return b.count - a.count; })
    .map(function(seg) {
      let color = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[seg.name]) ? DRIVER_INFO[seg.name].color : '#64748b';
      const key = String(color).toLowerCase();
      if (usedColors[key]) color = lightenHexColor(color, 0.45);
      usedColors[key] = true;
      seg.color = color;
      seg.pct = Math.round((seg.count / totalVotes) * 100);
      return seg;
    });

  // วาดช่วงบนวงแหวน (r = 64, เส้นรอบวง ≈ 402.12)
  const C = 2 * Math.PI * 64;
  const gap = segments.length > 1 ? 4 : 0;
  let startAt = 0;
  const svgNS = 'http://www.w3.org/2000/svg';
  const arcEls = [];
  segments.forEach(function(seg) {
    const len = (seg.count / totalVotes) * C;
    const drawLen = Math.max(1, len - gap);
    const arc = document.createElementNS(svgNS, 'circle');
    arc.setAttribute('cx', '90');
    arc.setAttribute('cy', '90');
    arc.setAttribute('r', '64');
    arc.setAttribute('fill', 'none');
    arc.setAttribute('stroke', seg.color);
    arc.setAttribute('stroke-width', '17');
    arc.setAttribute('stroke-dashoffset', String(-startAt));
    arc.setAttribute('stroke-dasharray', '0 ' + C);
    arc.setAttribute('class', 'consensus-ring-arc');
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = seg.name + ' ' + seg.pct + '% (' + seg.count + '/' + totalVotes + ')';
    arc.appendChild(title);
    arcsGroup && arcsGroup.appendChild(arc);
    arcEls.push({ el: arc, len: drawLen });
    startAt += len;
  });
  // ให้วงแหวนค่อยๆ วาดออกมา (เหมือน Season Ring)
  requestAnimationFrame(function() {
    requestAnimationFrame(function() {
      arcEls.forEach(function(a) { a.el.setAttribute('stroke-dasharray', a.len + ' ' + C); });
    });
  });

  // ตรงกลาง: % ของตัวเต็ง P1 และสีพื้นตามทีมของตัวเต็ง
  const top = segments[0];
  if (pctEl) {
    if (typeof animateCountUp === 'function') animateCountUp(pctEl, top.pct, 900);
    else pctEl.textContent = String(top.pct);
  }
  if (coreEl) coreEl.style.fill = 'color-mix(in srgb, ' + top.color + ' 38%, #0b1033)';

  // สถิติฝั่งขวา
  if (topValEl) topValEl.textContent = getShortDriverName(top.name).toUpperCase();
  if (topLblEl) topLblEl.textContent = 'P1 Favourite · ' + top.count + '/' + totalVotes;

  let topFlDriver = '';
  let topFlCount = 0;
  Object.keys(flCounts).forEach(function(driver) {
    if (flCounts[driver] > topFlCount) { topFlCount = flCounts[driver]; topFlDriver = driver; }
  });
  if (topFlCount > 0) {
    const flPercent = Math.round((topFlCount / totalVotes) * 100);
    if (flValEl) flValEl.textContent = getShortDriverName(topFlDriver).toUpperCase();
    if (flLblEl) flLblEl.textContent = 'Fastest Lap Pick · ' + flPercent + '%';
  }

  // รายชื่อทั้งหมดใต้วงแหวน
  if (legendEl) {
    legendEl.innerHTML = segments.map(function(seg) {
      return '<span class="consensus-legend-chip">' +
        '<span class="consensus-legend-dot" style="background:' + escapeHtml(seg.color) + ';"></span>' +
        escapeHtml(getShortDriverName(seg.name)) +
        '<span class="consensus-legend-pct">' + seg.pct + '%</span>' +
      '</span>';
    }).join('');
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
          '<div class="ticket-pts-val text-warning">' + (Number(p.score) || 0) + '</div>' +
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
               <div class="ticket-player-name"><i class="fa-solid fa-id-badge text-danger me-2"></i>${escapeHtml(playerName)}</div>
               <span class="ticket-pass-tag">PASS #${passNum}</span>
             </div>
             <div class="ticket-picks-grid">
               <div class="ticket-pick-item"><span class="ticket-pos-pill p1">P1</span><span class="ticket-driver-dot" style="background:${c1}"></span><span class="ticket-driver-txt">${escapeHtml(getShortDriverName(p1))}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill p2">P2</span><span class="ticket-driver-dot" style="background:${c2}"></span><span class="ticket-driver-txt">${escapeHtml(getShortDriverName(p2))}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill p3">P3</span><span class="ticket-driver-dot" style="background:${c3}"></span><span class="ticket-driver-txt">${escapeHtml(getShortDriverName(p3))}</span></div>
               <div class="ticket-pick-item"><span class="ticket-pos-pill">P4</span><span class="ticket-driver-dot" style="background:${c4}"></span><span class="ticket-driver-txt">${escapeHtml(getShortDriverName(p4))}</span></div>
             </div>
             ${fl ? `<div class="ticket-fl-bar"><i class="fa-solid fa-bolt"></i><span>FL: ${escapeHtml(getShortDriverName(fl))}</span></div>` : ''}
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
