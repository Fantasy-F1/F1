// หน้าอันดับ: คะแนนลีก/โพเดียม, ตรวจคะแนนรายสนาม, สถิติผู้เล่น, ตาราง WDC/WCC
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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

// กุญแจเทียบชื่อนักแข่ง = นามสกุล (ตรงกับ driverKey_ ใน Code.gs)
function scoreDriverKey(name) {
  const parts = String(name || '').trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
}

// Gap System (ฤดูกาล 2027+): เป๊ะ / คลาด 1 อันดับ + Grand Slam + FL · DRS BOOST: คะแนน P1-P4 x2
function calculateGapScore(actual, pred, isSprint) {
  const rules = isSprint ? GAP_SCORING.sprint : GAP_SCORING.main;
  const posOf = {};
  ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].forEach(function(k, i) {
    const d = scoreDriverKey(actual[k]);
    if (d && !posOf[d]) posOf[d] = i + 1;
  });
  const slots = ['p1', 'p2', 'p3', 'p4'].map(function(k, i) {
    const d = scoreDriverKey(pred[k] || pred['pos' + k.substring(1)]);
    const pos = d ? posOf[d] : null;
    const gap = pos ? Math.abs(pos - (i + 1)) : null;
    return { key: k, driver: d, pos: pos, gap: gap, pts: (gap !== null && rules.gap[gap]) ? rules.gap[gap] : 0 };
  });
  // นักแข่งซ้ำหลายช่อง: นับเฉพาะช่องที่ได้มากสุด
  const best = {};
  slots.forEach(function(sl, i) { if (sl.driver && sl.pts > 0 && (best[sl.driver] === undefined || sl.pts > slots[best[sl.driver]].pts)) best[sl.driver] = i; });

  let total = 0, exact = 0;
  const details = {};
  slots.forEach(function(sl, i) {
    if (!sl.driver) { details[sl.key] = { pts: 0, status: 'MISS', label: 'ไม่ได้เลือก' }; return; }
    if (sl.gap === 0) exact++;
    if (sl.pts > 0 && best[sl.driver] !== i) {
      details[sl.key] = { pts: 0, status: 'MISS', label: '🔁 ซ้ำ (นับช่องอื่นแล้ว)' };
      return;
    }
    total += sl.pts;
    if (sl.gap === 0) details[sl.key] = { pts: sl.pts, status: 'EXACT', label: '🎯 เป๊ะ (+' + sl.pts + ')' };
    else if (sl.pts > 0) details[sl.key] = { pts: sl.pts, status: 'PARTIAL', label: '↕️ คลาด ' + sl.gap + ' อันดับ (+' + sl.pts + ')' };
    else details[sl.key] = { pts: 0, status: 'MISS', label: '❌ พลาด (0)' };
  });
  if (pred.drs && !isSprint) {
    const mul = GAP_SCORING.drsMultiplier || 2;
    details.drs = { pts: total * (mul - 1), label: '🟢 DRS BOOST ×' + mul + ' (P1–P4 ' + total + ' → ' + (total * mul) + ')' };
    total *= mul;
  }
  if (exact === 4) {
    total += rules.grandSlam;
    details.grandSlam = { pts: rules.grandSlam, label: '🏆 GRAND SLAM (+' + rules.grandSlam + ')' };
  }
  if (!isSprint && rules.fl) {
    const pFL = scoreDriverKey(pred.fl || pred.posFL), aFL = scoreDriverKey(actual.fl);
    details.fl = (pFL && aFL && pFL === aFL)
      ? { pts: rules.fl, status: 'EXACT', label: '🟣 FL เป๊ะ (+' + rules.fl + ')' }
      : { pts: 0, status: 'MISS', label: '❌ พลาด (0)' };
    total += details.fl.pts;
  }
  return { total: total, details: details };
}

function isGapScoringRace(actual, raceId) {
  if (actual && actual.scoring) return actual.scoring === 'gap';
  const meta = (Array.isArray(globalRaces) ? globalRaces : []).find(function(r) { return r.id === raceId; });
  if (meta && meta.scoring) return meta.scoring === 'gap';
  return typeof GAP_SCORING !== 'undefined' && Number(APP_SEASON) >= GAP_SCORING.FROM_SEASON;
}

function calculateDetailedScore(actual, pred, isSprint = false, gapMode = false) {
  if (!actual || !pred) return { total: 0, details: {} };
  if (gapMode && typeof GAP_SCORING !== 'undefined') return calculateGapScore(actual, pred, isSprint);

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
          const jResp = await fetch('https://api.jolpi.ca/ergast/f1/' + APP_SEASON + '/' + roundStr + '/' + ep + '.json?limit=30');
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
                p5: (rList[4] && /^\d+$/.test(String(rList[4].positionText || ''))) ? mapD(rList[4].Driver) : '',
                p6: (rList[5] && /^\d+$/.test(String(rList[5].positionText || ''))) ? mapD(rList[5].Driver) : '',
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
        const savedPred = await callGAS("getUserSavedPrediction", { raceId: raceId, playerName: playerName, pin: localStorage.getItem('f1_player_pin') || '' });
        if (savedPred && savedPred.found) {
          pred = { p1: savedPred.p1, p2: savedPred.p2, p3: savedPred.p3, p4: savedPred.p4, fl: savedPred.fl, drs: !!(savedPred.drs && savedPred.drs.active) };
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
    const gapMode = isGapScoringRace(act, raceId);
    const calc = calculateDetailedScore(act, pred, isSprint, gapMode);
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
    if (pred && calc.details.drs) {
      html += '<div class="p-2 mb-2 rounded bg-black text-center" style="border:1px solid #00e676"><span class="score-pill-exact" style="color:#00e676">' + calc.details.drs.label + '</span></div>';
    }
    if (pred && calc.details.grandSlam) {
      html += '<div class="p-2 mb-2 rounded bg-black border border-success text-center"><span class="score-pill-exact">' + calc.details.grandSlam.label + '</span></div>';
    }
    if (gapMode && act.p5) {
      html += '<div class="small text-secondary text-center mt-1">ผลจริง P5: ' + escapeHtml(act.p5) + '</div>';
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
// สีทีมของผู้เล่น (ใช้กับแสงพาด/กราฟ/แท็บของหน้า PLAYER CAREER STATS)
function playerTeamOf(playerName) {
  const match = (Array.isArray(globalLeaderboard) ? globalLeaderboard : []).find(r => String(r[1]).toLowerCase() === String(playerName).toLowerCase());
  return (match && match[4]) || "F1";
}

function showPlayerStats(playerName) {
  triggerHaptic(); 
  // ตั้งสีทีมก่อนเปิด ให้แสงพาดเป็นสีของผู้เล่นคนนี้ตั้งแต่ตอนโหลด (ไม่ค้างสีของคนก่อนหน้า)
  const psModal = document.getElementById('statsModal');
  const psColor = TEAM_COLORS[playerTeamOf(playerName)] || '#e10600';
  psModal.style.setProperty('--team-color', psColor);
  // สีทีมสว่าง (เช่น Haas ขาว, Cadillac ทอง): ตัวหนังสือบนแท็บที่เลือกเป็นสีดำ
  const psRgb = String(psColor).replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  psModal.classList.toggle('ps-light-team', !!psRgb && (0.299 * parseInt(psRgb[1], 16) + 0.587 * parseInt(psRgb[2], 16) + 0.114 * parseInt(psRgb[3], 16)) > 170);
  statsModalInstance.show(); 
  const body = document.getElementById('statsBody');
  body.innerHTML = '<div class="text-center py-5"><i class="fa-solid fa-spinner fa-spin text-danger fs-1 mb-3"></i><div class="text-secondary small f1-font" style="letter-spacing:1px;">GATHERING TELEMETRY...</div></div>';

  ensureChartJs().catch(function() {}); // เริ่มโหลด Chart.js คู่กับข้อมูล
  callGAS("getPlayerStats", { playerName: playerName }).then(async function(res) {
    const pTeam = playerTeamOf(playerName);

    const teamColor = TEAM_COLORS[pTeam] || "#555555";
    const logoUrl = TEAM_LOGOS[pTeam] ? getDriveDirectLink(TEAM_LOGOS[pTeam]) : "";
    const avatarHtml = logoUrl ? ('<img src="' + logoUrl + '" alt="Team">') : '<i class="fa-solid fa-user-astronaut text-secondary"></i>';

    const myName = localStorage.getItem('f1_player_name') || '';
    const isMe = !!myName && myName.toLowerCase() === String(playerName).toLowerCase();
    const rankNum = Number(res.rank);
    const rankTxt = (res.rank === undefined || res.rank === null || res.rank === '' || res.rank === '-') ? '–' : (isNaN(rankNum) ? String(res.rank) : 'P' + rankNum);
    const numOr = function(v) { return (v === undefined || v === null || v === '') ? '–' : v; };

    let html = `
      <div class="stats-super-license ps-v2" style="--team-color: ${teamColor}; text-align: left;">

        <!-- 1. หัวโปรไฟล์: โลโก้ ชื่อ อันดับ คะแนน + ป้ายเล็ก -->
        <div class="ps-hero">
          <div class="ps-logo">${avatarHtml}</div>
          <div class="ps-name">${escapeHtml(res.playerName || playerName)}</div>
          <div class="ps-team" style="color: ${teamColor};">${escapeHtml(pTeam)}</div>
          <div class="ps-kpi">
            <div><b>${escapeHtml(rankTxt)}</b><small>RANK</small></div>
            <div><b class="is-pts">${escapeHtml(String(numOr(res.totalScore)))}</b><small>POINTS</small></div>
          </div>
          <div class="ps-chips">
            <span>🎯 ถูกเป๊ะ <b>${escapeHtml(String(numOr(res.exactHits)))}</b></span>
            <span>⚡ FL <b>${escapeHtml(String(numOr(res.flHits)))}</b></span>
            <span class="ps-chip-fire">🔥 ติดกัน <b>–</b></span>
            <button type="button" class="ps-chip-bd">🏅 <b>–</b></button>
          </div>
        </div>

        <!-- 2. Telemetry Line Chart -->
        <div class="ps-card ps-chart-card">
          <div class="ps-card-title"><i class="fa-solid fa-chart-area"></i>RACE-BY-RACE TELEMETRY</div>
          <div class="chart-container" style="position: relative; height: 200px; width: 100%;">
            <canvas id="playerTelemetryChart"></canvas>
          </div>
        </div>

        <!-- 3. แท็บใต้กราฟ: เหรียญ / สตรีค / รายสนาม (รายสนามเฉพาะของตัวเอง) -->
        <div class="ps-tabs${isMe ? '' : ' is-2'}" role="tablist">
          <button type="button" class="active" data-tab="badges">เหรียญ</button>
          <button type="button" data-tab="streak">สตรีค</button>
          ${isMe ? '<button type="button" data-tab="races">รายสนาม</button>' : ''}
        </div>
        <div class="ps-card ps-pane-card">
          <div class="ps-pane" data-ps="badges"><div class="ps-empty">กำลังโหลดเหรียญ...</div></div>
          <div class="ps-pane d-none" data-ps="streak"><div class="ps-empty">กำลังโหลด...</div></div>
          ${isMe ? '<div class="ps-pane d-none" data-ps="races">' + (buildMyRaceBreakdownList(res.history) || '<div class="ps-empty">ยังไม่มีสนามที่คิดคะแนนแล้ว</div>') + '</div>' : ''}
        </div>
      </div>
    `;
    body.innerHTML = html;
    const psRoot = body.querySelector('.ps-v2');
    const psShowTab = function(tab) {
      psRoot.querySelectorAll('.ps-tabs button').forEach(function(btn) { btn.classList.toggle('active', btn.getAttribute('data-tab') === tab); });
      psRoot.querySelectorAll('.ps-pane').forEach(function(pn) { pn.classList.toggle('d-none', pn.getAttribute('data-ps') !== tab); });
    };
    psRoot.querySelector('.ps-tabs').addEventListener('click', function(e) {
      const btn = e.target.closest('button[data-tab]');
      if (!btn) return;
      triggerHaptic();
      psShowTab(btn.getAttribute('data-tab'));
    });
    psRoot.querySelector('.ps-chip-bd').addEventListener('click', function() {
      triggerHaptic();
      psShowTab('badges');
      const tabs = psRoot.querySelector('.ps-tabs');
      if (tabs && tabs.scrollIntoView) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    // 🏅 เหรียญ + 🔥 สตรีค (js/recap.js)
    if (typeof recapFillProfile === 'function') recapFillProfile(res.playerName || playerName, psRoot);

    // การวาดกราฟผ่าน Chart.js
    let chartOk = true;
    try { await ensureChartJs(); } catch (e) { chartOk = false; }
    if (chartOk && res.history && res.history.length > 0 && document.getElementById('playerTelemetryChart')) {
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

  // เลื่อนป้ายไฮไลต์กระจกไปยังหมวดที่เลือก
  const seg = document.getElementById('standingsSeg');
  if (seg) seg.style.setProperty('--seg-i', String(Math.max(0, Object.keys(views).indexOf(type))));

  if (views[type]) views[type].classList.remove('d-none');
  if (btns[type]) btns[type].classList.add('active');

    if (type === 'results') {
    const rSel = document.getElementById('selResultsRace');
    if (rSel && rSel.options.length <= 1) {
      loadOpenF1Meetings();
    } else {
      applyRaceContextToResults(false);
    }
} else if (type === 'driver' && (!window.f1DriverStandingsMap || Object.keys(window.f1DriverStandingsMap).length === 0)) {
    fetchF1Standings(true);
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
        <div class="team-card tc-v2 f1-standings-row" data-position="${idx + 1}" style="--team-color: ${color}; cursor: pointer;" onclick="openTeamHero('${safeTeam}', this)">
          <div class="team-card-left">
            <span class="team-pos col-pos">${idx + 1}</span>
            <div class="tc-info">
              <span class="team-name driver-name">${teamName}</span>
              <span class="tc-drivers">${getTeamDriverPairLabel(teamName)}</span>
            </div>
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

// =========================================================
// 🏆 STANDINGS V2: แถบตรวจผล + โพเดียม/แถวคะแนนลีก (OLED Ambient) + การ์ดทีม
// =========================================================
function getLatestCalculatedRace() {
  const calc = (Array.isArray(globalRaces) ? globalRaces : []).filter(function(r) { return getRaceStatus(r) === 'CALCULATED'; });
  return calc.length > 0 ? calc[calc.length - 1] : null;
}

// อันดับที่ขยับ: เทียบอันดับตอนนี้กับอันดับก่อนสนามล่าสุด (คะแนนรวม - คะแนนสนามล่าสุด)
function getLeagueMovement(board) {
  const rows = board.map(function(r) {
    return { name: String(r[1]), total: Number(r[2]) || 0, last: Number(r[3]) || 0 };
  });
  const anyGain = rows.some(function(r) { return r.last > 0; });
  const out = {};
  rows.forEach(function(r) {
    if (!anyGain) { out[r.name] = 0; return; }
    const cur = 1 + rows.filter(function(o) { return o.total > r.total; }).length;
    const prev = 1 + rows.filter(function(o) { return (o.total - o.last) > (r.total - r.last); }).length;
    out[r.name] = prev - cur;
  });
  return out;
}

function buildMoveHtml(delta) {
  if (delta > 0) return '<span class="lbx-move is-up">▲' + delta + '</span>';
  if (delta < 0) return '<span class="lbx-move is-down">▼' + Math.abs(delta) + '</span>';
  return '';
}

// คะแนนสนามล่าสุด: ตัวหนังสือเขียวเล็กต่อท้ายคะแนน
function buildGainHtml(last) {
  return last > 0 ? '<span class="lbx-gain">+' + last + '</span>' : '';
}

// ชื่อผู้เล่น + ลูกศรอันดับที่ขยับต่อท้ายชื่อ
function buildNameHtml(cls, name, delta) {
  const extras = typeof recapNameExtras === 'function' ? recapNameExtras(name) : ''; // 🔥สตรีค + เหรียญล่าสุด (js/recap.js)
  return '<div class="' + cls + '"><span class="lbx-name-txt">' + escapeHtml(name) + '</span>' + extras + buildMoveHtml(delta) + '</div>';
}

function renderLeagueStandings(lbContainer, podiumContainer) {
  const board = Array.isArray(globalLeaderboard) ? globalLeaderboard : [];
  if (board.length === 0) {
    if (podiumContainer) podiumContainer.innerHTML = '';
    if (lbContainer) lbContainer.innerHTML = '<div class="text-center text-muted py-3">ยังไม่มีคะแนนสะสม</div>';
    return;
  }

  const moves = getLeagueMovement(board);

  function teamAssets(team) {
    const logoUrl = TEAM_LOGOS[team] || '';
    const carUrl = TEAM_CARS[team] || '';
    return {
      color: TEAM_COLORS[team] || '#555555',
      logo: logoUrl ? getDriveDirectLink(logoUrl) : '',
      car: carUrl ? getDriveDirectLink(carUrl) : ''
    };
  }

  function clickAttr(name) {
    return ' onclick="showPlayerStats(decodeURIComponent(\'' + encodeURIComponent(String(name)) + '\'))"';
  }

  function podiumCard(row, rank) {
    const name = String(row[1]);
    const total = Number(row[2]) || 0;
    const last = Number(row[3]) || 0;
    const a = teamAssets(row[4] || 'F1');
    const shownRank = Number(row[0]) || rank; // อันดับร่วม (คะแนนเท่ากันทุกเกณฑ์) แสดงเลขเดียวกัน
    const badge = shownRank === 1 ? '<i class="fa-solid fa-crown me-1"></i>1' : String(shownRank);
    return '<div class="lbx-card lbx-p' + rank + '" style="--team-color: ' + a.color + ';"' + clickAttr(name) + '>' +
        '<div class="lbx-ambient"></div>' +
        (a.logo ? '<img src="' + a.logo + '" class="lbx-watermark" alt="">' : '') + // ลายน้ำโลโก้ทีม (กึ่งกลางการ์ด)
        '<div class="lbx-card-top">' +
          '<div class="lbx-rank lbx-rank-' + rank + '">' + badge + '</div>' +
          '<div class="lbx-score">' +
            '<div class="lbx-pts">' + total + '<span>PTS</span>' + buildGainHtml(last) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="lbx-car">' + (a.car ? '<img src="' + a.car + '" alt="">' : '') + '</div>' +
        '<div class="lbx-card-foot">' +
          buildNameHtml('lbx-name', name, moves[name]) +
        '</div>' +
      '</div>';
  }

  let podiumHtml = '<div class="lbx-podium">';
  if (board[0]) podiumHtml += podiumCard(board[0], 1);
  if (board[1] || board[2]) {
    podiumHtml += '<div class="lbx-podium-pair">' +
      (board[1] ? podiumCard(board[1], 2) : '') +
      (board[2] ? podiumCard(board[2], 3) : '') +
    '</div>';
  }
  podiumHtml += '</div>';
  if (podiumContainer) podiumContainer.innerHTML = podiumHtml;

  if (lbContainer) {
    lbContainer.innerHTML = board.slice(3).map(function(row) {
      const name = String(row[1]);
      const total = Number(row[2]) || 0;
      const last = Number(row[3]) || 0;
      const a = teamAssets(row[4] || 'F1');
      return '<div class="lbx-row" style="--team-color: ' + a.color + ';"' + clickAttr(name) + '>' +
          '<div class="lbx-ambient"></div>' +
          (a.logo ? '<img src="' + a.logo + '" class="lbx-row-watermark" alt="">' : '') + // ลายน้ำโลโก้ทีม (ฝั่งขวาของรถ)
          (a.car ? '<img src="' + a.car + '" class="lbx-row-car" alt="">' : '') +
          '<div class="lbx-row-rank">' + escapeHtml(String(row[0])) + '</div>' +
          '<div class="lbx-row-main">' +
            buildNameHtml('lbx-row-name', name, moves[name]) +
          '</div>' +
          '<div class="lbx-row-score">' +
            '<div class="lbx-pts">' + total + '<span>PTS</span>' + buildGainHtml(last) + '</div>' +
          '</div>' +
        '</div>';
    }).join('');
  }
}

// คู่นักแข่งของทีม เช่น "63 RUS • 12 ANT" (เอา 2 คนแรกของทีมตามลำดับใน DRIVER_INFO)
function getTeamDriverPairLabel(teamName) {
  const list = [];
  Object.keys(DRIVER_INFO).forEach(function(dName) {
    const info = DRIVER_INFO[dName];
    if (list.length >= 2) return;
    if (info.team !== teamName && info.standingsTeam !== teamName) return;
    const last = dName.split(' ').slice(-1)[0].normalize('NFD').replace(/[̀-ͯ]/g, '');
    const num = (typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[dName]) ? DRIVER_NUMBERS[dName] : '';
    list.push((num ? num + ' ' : '') + last.substring(0, 3).toUpperCase());
  });
  return list.join(' • ');
}

// ---------- คะแนนรายสนามในหน้าต่างสถิติ (เฉพาะชื่อของตัวเอง) ----------
function buildMyRaceBreakdownList(history) {
  const calc = (Array.isArray(globalRaces) ? globalRaces : [])
    .filter(function(r) { return getRaceStatus(r) === 'CALCULATED'; })
    .slice().reverse(); // สนามล่าสุดขึ้นก่อน
  if (calc.length === 0) return '';

  const norm = function(x) { return String(x || '').trim().toLowerCase(); };
  const scoreMap = {};
  (Array.isArray(history) ? history : []).forEach(function(h) { scoreMap[norm(h.race)] = h.score; });

  const items = calc.map(function(r) {
    let sc = scoreMap[norm(r.name)];
    if (sc === undefined) sc = scoreMap[norm(r.id)];
    if (sc === undefined) sc = scoreMap[norm(cleanRaceLabel(r.name))];
    const num = (sc === undefined || sc === '-' || sc === '') ? null : Number(sc);
    const scoreHtml = (num === null || isNaN(num))
      ? '<span class="lbx-bd-score is-none">–</span>'
      : '<span class="lbx-bd-score' + (num > 0 ? ' is-gain' : '') + '">' + (num > 0 ? '+' : '') + num + '</span>';
    const label = isSprintRace(r) ? getRaceFullName(r) : getRaceShortName(r);
    return '<button type="button" class="lbx-bd-item" onclick="openBreakdownFromStats(\'' + String(r.id).replace(/'/g, "\\'") + '\')">' +
        buildFlagImgHtml(r, 'rcx-link-flag') +
        '<span class="lbx-bd-name">' + escapeHtml(label) + '</span>' +
        scoreHtml +
        '<i class="fa-solid fa-chevron-right lbx-bd-caret"></i>' +
      '</button>';
  }).join('');

  return '<div class="lbx-bd-head"><i class="fa-solid fa-flag-checkered text-danger me-2"></i>คะแนนรายสนาม</div>' +
    '<div class="lbx-bd-list">' + items + '</div>';
}

// ปิดหน้าต่างสถิติก่อน แล้วค่อยเปิดหน้าตรวจคะแนน (Bootstrap ไม่รองรับ modal ซ้อนกัน)
function openBreakdownFromStats(raceId) {
  triggerHaptic();
  if (statsModalInstance) statsModalInstance.hide();
  setTimeout(function() { openBreakdownModal(raceId); }, 350);
}
