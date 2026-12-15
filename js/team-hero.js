// Team Hero: หน้าต่างรายละเอียดทีมผู้ผลิต
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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
  if (raw.includes('aston') || raw.includes('racing point') || raw.includes('racing_point') || raw.includes('force india') || raw.includes('force_india')) return 'Aston Martin';
  if (raw.includes('williams')) return 'Williams';
  if (raw.includes('alpine') || raw.includes('renault') || raw.includes('lotus')) return 'Alpine';
  if (raw.includes('rb') || raw.includes('racing bulls') || raw.includes('vcarb') || raw.includes('alphatauri') || raw.includes('toro')) return 'VCARB';
  if (raw.includes('audi') || raw.includes('sauber') || raw.includes('kick') || raw.includes('alfa')) return 'Audi';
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
    const cachedRaw = localStorage.getItem('f1_unified_' + APP_SEASON + '_metrics_v5');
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
      // racePoints = คะแนนจริงรายสนาม [{ round, pts }] (GP + Sprint) ใช้วาดกราฟแท่งหน้าแรก
      drivers[d] = { wins: 0, podiums: 0, poles: 0, dnfs: 0, racePoints: [] };
    });

    let totalWinsCounted = 0;

    // ชั้นที่ 1: ดึงแบบรวดเดียวจาก Jolpica Ergast 2026 API (เร็ว 0.5 วิ ไม่ชน Rate Limit)
    try {
      async function fetchAllJolpicaPages(endpointType) {
        let allRacesMap = {};
        let offset = 0;
        const limit = 100;
        for (let page = 0; page < 6; page++) {
          const url = 'https://api.jolpi.ca/ergast/f1/' + APP_SEASON + '/' + endpointType + '.json?limit=' + limit + '&offset=' + offset;
          const controller = new AbortController();
          const tid = setTimeout(function() { controller.abort(); }, 4000);
          const resp = await fetch(url, { signal: controller.signal }).finally(function() { clearTimeout(tid); });
          if (!resp.ok) break;
          const json = await resp.json();
          const raceList = json?.MRData?.RaceTable?.Races || [];
          const total = parseInt(json?.MRData?.total || '0', 10);

          raceList.forEach(function(r) {
            const rKey = String(r.round);
            if (!allRacesMap[rKey]) allRacesMap[rKey] = { round: parseInt(rKey, 10), Results: [], QualifyingResults: [], SprintResults: [] };
            if (Array.isArray(r.SprintResults)) allRacesMap[rKey].SprintResults.push.apply(allRacesMap[rKey].SprintResults, r.SprintResults);
            if (Array.isArray(r.Results)) allRacesMap[rKey].Results.push.apply(allRacesMap[rKey].Results, r.Results);
            if (Array.isArray(r.QualifyingResults)) allRacesMap[rKey].QualifyingResults.push.apply(allRacesMap[rKey].QualifyingResults, r.QualifyingResults);
          });

          offset += limit;
          if (offset >= total || raceList.length === 0) break;
        }
        return Object.values(allRacesMap);
      }

      const [raceRounds, qualiRounds, sprintRounds] = await Promise.all([
        fetchAllJolpicaPages('results').catch(function() { return []; }),
        fetchAllJolpicaPages('qualifying').catch(function() { return []; }),
        fetchAllJolpicaPages('sprint').catch(function() { return []; })
      ]);

      // คะแนนจริงรายสนามของนักแข่งแต่ละคน (คะแนน GP + คะแนน Sprint ของสุดสัปดาห์เดียวกัน)
      const addRacePoints = function(round, res) {
        const dName = mapErgastDriverToApp(res.Driver);
        if (!dName || !drivers[dName] || isNaN(round)) return;
        const pts = parseFloat(res.points) || 0;
        const list = drivers[dName].racePoints;
        const existing = list.find(function(x) { return x.round === round; });
        if (existing) existing.pts += pts;
        else list.push({ round: round, pts: pts });
      };
      raceRounds.forEach(function(race) {
        (race.Results || []).forEach(function(res) { addRacePoints(race.round, res); });
      });
      sprintRounds.forEach(function(race) {
        (race.SprintResults || []).forEach(function(res) { addRacePoints(race.round, res); });
      });
      Object.keys(drivers).forEach(function(d) {
        drivers[d].racePoints.sort(function(a, b) { return a.round - b.round; });
      });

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
        const sessions = await fetchOpenF1Cached('https://api.openf1.org/v1/sessions?year=' + APP_SEASON, 900000);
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
      localStorage.setItem('f1_unified_' + APP_SEASON + '_metrics_v5', JSON.stringify({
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
        '<div class="bb-th-row-lead"><span class="bb-th-driver-num">' + driverNumHtml(num) + '</span></div>' +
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

  fillTeamH2H(teamName, teamDrivers, logoSrc, posStr, ptsStr);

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

// ===== HEAD TO HEAD: รูปรถมุมหน้า + คะแนนสะสมและอันดับปัจจุบันของนักแข่ง 2 คนและทีม =====
function fillTeamH2H(teamName, teamDrivers, logoSrc, teamPos, teamPts) {
  const box = document.getElementById('thH2H');
  if (!box) return;
  const $ = function(id) { return document.getElementById(id); };
  const pair = [teamDrivers[0] || '', teamDrivers[1] || ''];
  const pad2 = function(v) { return String(v).padStart(2, '0'); };

  const car = $('thH2HCar');
  const carSrc = (typeof FRONT_CARS !== 'undefined' && FRONT_CARS[teamName]) ? FRONT_CARS[teamName] : '';
  if (car) { car.style.display = carSrc ? '' : 'none'; car.src = carSrc; car.alt = teamName; }
  const logo = $('thH2HLogo');
  if (logo) { logo.style.display = logoSrc ? '' : 'none'; logo.src = logoSrc || ''; }

  $('thH2HTeamPts').textContent = (teamPts !== '' && teamPts != null) ? pad2(teamPts) : '--';
  $('thH2HTeamPos').textContent = teamPos ? pad2(teamPos) : '--';

  const fillDrivers = function() {
    ['L', 'R'].forEach(function(side, i) {
      const name = pair[i];
      const st = (name && window.f1DriverStandingsMap) ? window.f1DriverStandingsMap[name] : null;
      $('thH2HNum' + side).innerHTML = driverNumHtml((name && typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[name]) ? DRIVER_NUMBERS[name] : '--');
      const ptsTxt = (st && st.points != null) ? pad2(st.points) : '--';
      $('thH2HPts' + side).textContent = ptsTxt;
      $('thH2HPts' + side).classList.toggle('long', ptsTxt.length >= 3);
      $('thH2HPos' + side).textContent = (st && st.position) ? 'P' + st.position : '-';
      const col = $('thH2HCol' + side);
      if (col) {
        col.onclick = name ? function() { openDriverFromTeamModal(name); } : null;
        col.style.cursor = name ? 'pointer' : '';
      }
    });
  };
  fillDrivers();

  // ถ้าตารางคะแนนนักขับยังโหลดไม่เสร็จ ให้ดึงแล้วเติมตัวเลขทีหลัง
  if ((!window.f1DriverStandingsMap || !Object.keys(window.f1DriverStandingsMap).length) && typeof fetchF1Standings === 'function') {
    fetchF1Standings().then(function() {
      if (currentViewingTeamName === teamName) fillDrivers();
    }).catch(function() {});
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
