// หน้า Community: โพยของผู้เล่นทั้งลีกและกราฟ consensus
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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
