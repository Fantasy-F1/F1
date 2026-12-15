// หน้าแรก: สไลด์ BoxBox Hero, แทร็กนับถอยหลัง, วงแหวนฤดูกาล
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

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
// กราฟแท่งฟอร์มนักแข่ง: 1 แท่ง = คะแนนจริงที่ได้ใน 1 สนาม (GP + Sprint) ตั้งแต่ต้นฤดูกาล
function buildDriverPulseBarsHtml(driverName) {
  let bars = [];
  let barLabels = [];

  // 1. ข้อมูลเต็มฤดูกาลจาก Jolpica (คะแนนจริงรายสนาม)
  const seasonDrivers = (typeof season2026DriverMetricsCache !== 'undefined' && season2026DriverMetricsCache) ? season2026DriverMetricsCache : null;
  if (seasonDrivers) {
    // สนามที่แข่งไปแล้ว = ทุก round ที่มีผลของนักแข่งคนใดคนหนึ่ง (สนามที่นักแข่งคนนี้ไม่ได้ลง = 0)
    const rounds = {};
    Object.keys(seasonDrivers).forEach(function(d) {
      (seasonDrivers[d].racePoints || []).forEach(function(rp) { rounds[rp.round] = true; });
    });
    const roundList = Object.keys(rounds).map(Number).sort(function(a, b) { return a - b; });
    const mine = (seasonDrivers[driverName] && seasonDrivers[driverName].racePoints) || [];
    bars = roundList.map(function(round) {
      const rec = mine.find(function(x) { return x.round === round; });
      return rec ? rec.pts : 0;
    });
    barLabels = roundList.map(function(round) { return 'สนามที่ ' + round; });
  }

  // 2. สำรอง: ผล 7 สนามล่าสุด (แปลงอันดับเป็นคะแนนตามระบบ F1)
  if (bars.length === 0 && recent7RacesCache && recent7RacesCache.driverMap && recent7RacesCache.driverMap[driverName]) {
    const pointsScale = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
    recent7RacesCache.driverMap[driverName].forEach(function(r) {
      if (!r || r.pos === null) return; // สนามที่ยังไม่มีข้อมูล ไม่ต้องวาด
      bars.push(r.isDnf || r.pos > 10 ? 0 : (pointsScale[r.pos - 1] || 0));
    });
  }

  if (bars.length === 0) {
    return '<div class="bb-pulse-bars bb-pulse-empty">ยังไม่มีผลการแข่งขัน</div>';
  }

  // สเกลความสูง: 25 แต้ม = เต็ม (สุดสัปดาห์ Sprint อาจเกิน 25 ได้ จึงขยายสเกลตามค่าสูงสุดจริง)
  const maxPts = Math.max(25, Math.max.apply(null, bars));
  return '<div class="bb-pulse-bars" title="คะแนนรายสนาม ฤดูกาล ' + APP_SEASON + '">' +
    bars.map(function(pts, i) {
      const tip = (barLabels[i] || ('สนามล่าสุด #' + (i + 1))) + ': ' + pts + ' แต้ม';
      if (pts <= 0) return '<span class="bb-pulse-bar zero" title="' + tip + '"></span>';
      const hPx = Math.max(8, Math.round((pts / maxPts) * 44));
      return '<span class="bb-pulse-bar" style="height:' + hPx + 'px;" title="' + tip + '"></span>';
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
          '<span class="bb-car-num">' + driverNumHtml(pairNums[0]) + '</span>' +
          (tLogo ? '<img src="' + tLogo + '" class="bb-team-mid-logo" alt="">' : '') +
          '<span class="bb-car-num">' + driverNumHtml(pairNums[1]) + '</span>' +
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
      labelEl.textContent = APP_SEASON + ' F1 Fantasy League • Season Complete';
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
      // ระยะแข่งคำนวณจาก CIRCUIT_INFO (จำนวนรอบ × ความยาวสนาม) ใน data-config.js ก่อน แล้วค่อยใช้ตารางสำรอง
      const ci = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[r.id]) || null;
      const spec = (ci && ci.laps && ci.lengthKm)
        ? { laps: ci.laps, km: Math.round(ci.laps * parseFloat(ci.lengthKm) * 10) / 10 }
        : (CIRCUIT_SPECS_2026[r.id] || { laps: 58, km: 305.5 });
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
