// Driver Hero: หน้าต่างโปรไฟล์นักแข่ง, กราฟ Radar, ฟอร์ม 7 สนามล่าสุด
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

// =========================================================
// 🎯 DRIVER FORM RADAR & PREDICTION HERO FLOW
// =========================================================
let heroRadarChartInstance = null;

let DRIVER_STATS = {
  "default": [80, 80, 80, 80, 80, 80]
};

const GAS_STATS_API_URL = GAS_API_URL + "?action=getStats";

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
      '@keyframes heroFadeSlide { from { opacity: 0.35; transform: translateY(8px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }\n' +
      '.hero-slide-next { animation: heroSlideNext 0.32s cubic-bezier(0.22, 1, 0.36, 1); }\n' +
      '.hero-slide-prev { animation: heroSlidePrev 0.32s cubic-bezier(0.22, 1, 0.36, 1); }\n' +
      '@keyframes heroSlideNext { from { opacity: 0; transform: translateX(60px); } to { opacity: 1; transform: translateX(0); } }\n' +
      '@keyframes heroSlidePrev { from { opacity: 0; transform: translateX(-60px); } to { opacity: 1; transform: translateX(0); } }';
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

  // การ์ดสไลด์เข้ามาจากทิศที่เลื่อนไป (รูป + ชื่อ + ทีม)
  const slideCls = direction < 0 ? 'hero-slide-prev' : 'hero-slide-next';
  ['heroDriverImg', 'heroDriverFirstName', 'heroDriverLastName'].forEach(function (id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hero-driver-switch-anim', 'hero-slide-next', 'hero-slide-prev');
    void el.offsetWidth;
    el.classList.add(slideCls);
  });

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
    const raw = localStorage.getItem("f1_last7_form_v4");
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
    const seasons = []; // ฤดูกาลของแต่ละสนามในกราฟ (อาจข้ามปีเมื่อฤดูกาลนี้ยังแข่งไม่ถึง 7 สนาม)
    const driverMap = {};
    Object.keys(typeof DRIVER_INFO !== "undefined" ? DRIVER_INFO : {}).forEach(name => {
      driverMap[name] = [];
    });

    // ⚡ ชั้นที่ 1: ดึงจาก Jolpica Results (ไม่เคยล็อกช่วงถ่ายทอดสด + แม่นยำเฉพาะ Main GP)
    // ยิงทีละคำขอ + ลองซ้ำ (Jolpica จำกัดความถี่ ถ้ายิงพร้อมกันหลายอันหน้าเก่าอาจหาย เหลือแค่ ~4 สนาม)
    let expectedRounds = 0;
    const jolGet = async (url, tries) => {
      for (let i = 0; i < tries; i++) {
        try {
          const c = new AbortController();
          const tid = setTimeout(() => c.abort(), 5000);
          const r = await fetch(url, { signal: c.signal }).finally(() => clearTimeout(tid));
          if (r.ok) return await r.json();
        } catch (e) {}
        if (i < tries - 1) await new Promise(res => setTimeout(res, 700 * (i + 1)));
      }
      return null;
    };
    // ดึงผลจบ Main GP ไม่เกิน `count` สนามล่าสุดของฤดูกาล `season` (เรียงจากเก่าไปใหม่)
    const jolpicaLastRounds = async (season, count) => {
      const headJson = await jolGet(`https://api.jolpi.ca/ergast/f1/${season}/results.json?limit=1`, 2);
      if (!headJson) return [];
      const totalRows = parseInt(headJson?.MRData?.total || "0", 10);
      if (!(totalRows > 0)) return [];

      // ดึงช่วงท้ายฤดูกาล (~9 สนามล่าสุด = ~200 แถว) ทีละหน้า
      const startOffset = Math.max(0, totalRows - 200);
      const offsets = [startOffset];
      if (startOffset + 100 < totalRows) offsets.push(startOffset + 100);

      const pages = [];
      for (const off of offsets) {
        pages.push(await jolGet(`https://api.jolpi.ca/ergast/f1/${season}/results.json?limit=100&offset=${off}`, 3));
      }

      const roundsMap = {};
      pages.forEach(p => {
        (p?.MRData?.RaceTable?.Races || []).forEach(r => {
          const rk = Number(r.round);
          if (!roundsMap[rk]) {
            roundsMap[rk] = { season, round: rk, raceName: r.raceName || "", locality: r.Circuit?.Location?.locality || "", Results: [] };
          }
          if (Array.isArray(r.Results)) roundsMap[rk].Results.push(...r.Results);
        });
      });

      // หน้าล่าสุดต้องได้ (ไม่งั้นไม่รู้ว่าสนามล่าสุดคือสนามไหน) แล้วเติมสนามที่ขาด/ไม่ครบทีละสนาม
      const lastRound = pages[pages.length - 1] ? Math.max(0, ...Object.keys(roundsMap).map(Number)) : 0;
      if (!(lastRound > 0)) return [];
      const firstRound = Math.max(1, lastRound - count + 1);
      expectedRounds += lastRound - firstRound + 1;
      for (let rk = firstRound; rk <= lastRound; rk++) {
        if (roundsMap[rk] && roundsMap[rk].Results.length >= 15) continue;
        const one = await jolGet(`https://api.jolpi.ca/ergast/f1/${season}/${rk}/results.json?limit=40`, 2);
        const race = one?.MRData?.RaceTable?.Races?.[0];
        if (race && Array.isArray(race.Results)) {
          roundsMap[rk] = { season, round: rk, raceName: race.raceName || "", locality: race.Circuit?.Location?.locality || "", Results: race.Results.slice() };
        }
      }

      // คัดเฉพาะสนามที่มีผลนักแข่งครบอย่างน้อย 15 คัน
      return Object.values(roundsMap)
        .filter(r => r.round >= firstRound && r.Results.length >= 15)
        .sort((a, b) => a.round - b.round)
        .slice(-count);
    };

    try {
      // ฤดูกาลนี้ยังแข่งไม่ถึง 7 สนาม (เช่น ช่วงต้นปี หรือเพิ่งขึ้นฤดูกาลใหม่): เติมสนามท้ายฤดูกาลก่อนหน้าให้ครบ 7
      let sortedRounds = await jolpicaLastRounds(APP_SEASON, 7);
      if (sortedRounds.length < 7) {
        const prev = await jolpicaLastRounds(APP_SEASON - 1, 7 - sortedRounds.length);
        sortedRounds = prev.concat(sortedRounds);
      }

      sortedRounds.forEach((race, idx) => {
        labels.push(getShortRaceCode(race.raceName + " " + race.locality, idx + 1));
        seasons.push(race.season);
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
    } catch (jolErr) {
      console.warn("Jolpica 7-race trend fallback:", jolErr);
    }

    // ⚡ ชั้นที่ 2 (Fallback กรณี Jolpica ตอบช้า และ OpenF1 ไม่ได้ล็อกถ่ายทอดสด): ดึงแบบ Bulk รวดเดียวไม่ต้องวนลูป 17 ครั้ง!
    if (labels.length === 0) {
      try {
        // ฤดูกาลนี้ยังไม่มีสนามที่แข่งจบ: ใช้ฤดูกาลก่อนหน้าแทน
        let of1Year = APP_SEASON, meetings = [], sessions = [];
        for (const yr of [APP_SEASON, APP_SEASON - 1]) {
          [meetings, sessions] = await Promise.all([
            fetchOpenF1Cached(`https://api.openf1.org/v1/meetings?year=${yr}`, 1800000).catch(() => []),
            fetchOpenF1Cached(`https://api.openf1.org/v1/sessions?year=${yr}&session_name=Race`, 900000).catch(() => [])
          ]);
          of1Year = yr;
          if ((Array.isArray(sessions) ? sessions : []).some(x => x && x.date_start && new Date(x.date_start) <= new Date())) break;
        }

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
            seasons.push(of1Year);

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
      // ได้ไม่ครบ 7 สนาม (บางคำขอล้ม): ใช้ไปก่อน แต่ไม่จำไว้ยาว ให้ลองดึงใหม่ในอีก ~2 นาที
      const complete = !expectedRounds || labels.length >= expectedRounds;
      const payload = { labels, seasons, driverMap, timestamp: complete ? Date.now() : Date.now() - 1800000 + 120000 };
      if (complete) recent7RacesCache = payload;
      try { localStorage.setItem("f1_last7_form_v4", JSON.stringify(payload)); } catch (e) {}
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

    // ไม่มีผลแข่งใน 7 สนามล่าสุด (เช่น นักแข่งหน้าใหม่): เขียนบอกกลางกราฟแทนพื้นที่ว่าง
    if (!rawMeta.some(r => r && r.pos !== null) && chart.chartArea) {
      const a = chart.chartArea;
      ctx.save();
      ctx.font = "700 12px 'Rajdhani', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(226, 232, 240, 0.55)";
      ctx.fillText("NO RACE RESULTS IN LAST " + (chart.data.labels.length || 7) + " GPs", (a.left + a.right) / 2, (a.top + a.bottom) / 2);
      ctx.restore();
      return;
    }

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
  const raced = records.filter(r => r && r.pos !== null).length;
  if (badgeEl) {
    // ไม่มีผลแข่งเลยใน 7 สนามล่าสุด (เช่น นักแข่งหน้าใหม่): บอกตรง ๆ แทน "TOP 4: 0/7"
    badgeEl.textContent = (labels.length > 0 && raced > 0) ? `TOP 4: ${top4Count}/${labels.length}` : "NO DATA";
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

  try { await ensureChartJs(); } catch (e) { return; }
  if (!canvasEl.isConnected) return;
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
              const yr = (trendData.seasons || [])[items[0].dataIndex];
              return "GP: " + items[0].label + (yr ? " " + yr : "");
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


// =========================================================
// 🏎️ DRIVER HERO: ข้อมูลฤดูกาล / ตลอดอาชีพ จาก Jolpica (ฟรี ไม่ต้องใช้ API key)
// =========================================================
const DH_API = 'https://api.jolpi.ca/ergast/f1/';
const DH_STORE = 'f1_dh_v2_'; // เปลี่ยนเลขเมื่อรูปแบบข้อมูลที่เก็บเปลี่ยน
const DH_SCALE = [0, 1, 2, 4, 6, 8, 10, 12, 15, 18, 25]; // แกนคะแนนแบบ F1 เว้นระยะเท่ากัน
// สัญชาติ (Jolpica) -> ชื่อประเทศ + รหัสธง
const DH_NATION = {
  Dutch: ['Netherlands', 'nl'], British: ['United Kingdom', 'gb'], Monegasque: ['Monaco', 'mc'], Spanish: ['Spain', 'es'],
  Mexican: ['Mexico', 'mx'], Australian: ['Australia', 'au'], Canadian: ['Canada', 'ca'], French: ['France', 'fr'],
  German: ['Germany', 'de'], Thai: ['Thailand', 'th'], Japanese: ['Japan', 'jp'], Finnish: ['Finland', 'fi'],
  Danish: ['Denmark', 'dk'], Chinese: ['China', 'cn'], American: ['United States', 'us'], Italian: ['Italy', 'it'],
  Brazilian: ['Brazil', 'br'], 'New Zealander': ['New Zealand', 'nz'], Argentine: ['Argentina', 'ar'], Argentinian: ['Argentina', 'ar'],
  Swiss: ['Switzerland', 'ch'], Belgian: ['Belgium', 'be'], Polish: ['Poland', 'pl'], Swedish: ['Sweden', 'se'],
  Austrian: ['Austria', 'at'], Russian: ['Russia', 'ru'], Indian: ['India', 'in'], Indonesian: ['Indonesia', 'id'], Venezuelan: ['Venezuela', 've']
};
const DH_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let dhRange = 'season'; // 'season' = ฤดูกาลปัจจุบัน หรือเลขปี เช่น '2025'
const DH_PAST_SEASONS = 2; // เลือกดูย้อนหลังได้กี่ปี
let dhToken = 0;
const dhMem = {};

function dhEsc(v) { return typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v); }
function dhFmtNum(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
function dhFmtDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (+m[3]) + ' ' + DH_MONTHS[+m[2] - 1] + ' ' + m[1] : '';
}
function dhAge(iso) {
  const d = new Date(String(iso || '') + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return age;
}
function dhShortGp(name) { return String(name || '').replace(/Grand Prix/i, 'GP').trim(); }

// แคชในเครื่อง: ใช้ข้อมูลที่ยังไม่หมดอายุทันที ถ้าโหลดใหม่ไม่ได้ ใช้ของเก่าแทน
function dhCached(key, ttl, loader) {
  const now = Date.now();
  const mem = dhMem[key];
  if (mem && now - mem.at < ttl) return Promise.resolve(mem.data);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(DH_STORE + key) || 'null'); } catch (e) {}
  if (saved && now - saved.at < ttl) { dhMem[key] = saved; return Promise.resolve(saved.data); }
  if (mem && mem.pending) return mem.pending;
  const pending = loader().then(function(data) {
    const rec = { at: Date.now(), data: data };
    dhMem[key] = rec;
    try { localStorage.setItem(DH_STORE + key, JSON.stringify(rec)); } catch (e) {}
    return data;
  }).catch(function(err) {
    delete dhMem[key];
    if (saved) return saved.data;
    throw err;
  });
  dhMem[key] = { at: 0, pending: pending };
  return pending;
}
// Jolpica จำกัดความถี่ (~4 ครั้ง/วินาที) และคำขอข้อมูลตลอดอาชีพตอบช้า
// จึงยิงทีละคิว เว้นระยะ รอได้นานขึ้น และลองใหม่เมื่อโดนจำกัดหรือหมดเวลา
let dhQueue = Promise.resolve();
function dhSleep(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }
async function dhFetchOnce(url) {
  const ctrl = new AbortController();
  const t = setTimeout(function() { ctrl.abort(); }, 15000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) { const e = new Error('Jolpica HTTP ' + res.status); e.status = res.status; throw e; }
    return await res.json();
  } finally { clearTimeout(t); }
}
function dhGet(path) {
  const url = DH_API + path;
  if (dhMem['u:' + url]) return dhMem['u:' + url];
  const job = dhQueue.then(async function() {
    for (let attempt = 0; ; attempt++) {
      try { return await dhFetchOnce(url); }
      catch (e) {
        if (attempt >= 2 || (e.status && e.status !== 429 && e.status < 500)) throw e;
        await dhSleep(e.status === 429 ? 2000 * (attempt + 1) : 800);
      }
    }
  });
  // คำขอถัดไปเริ่มหลังคำขอนี้เริ่มไป 300ms (ไม่ต้องรอให้เสร็จ)
  dhQueue = dhQueue.then(function() { return dhSleep(300); });
  const done = job.catch(function(e) { delete dhMem['u:' + url]; throw e; });
  dhMem['u:' + url] = done;
  return done;
}
function dhTotal(json) { return parseInt(json && json.MRData && json.MRData.total, 10) || 0; }
function dhRaces(json) { return (json && json.MRData && json.MRData.RaceTable && json.MRData.RaceTable.Races) || []; }

// รายชื่อนักแข่งฤดูกาลนี้จาก Jolpica: driverId, เบอร์, รหัส, วันเกิด, สัญชาติ
function dhDirectory() {
  return dhCached('dir_' + APP_SEASON, 24 * 3600e3, async function() {
    const json = await dhGet(APP_SEASON + '/drivers.json?limit=100');
    const list = (json && json.MRData && json.MRData.DriverTable && json.MRData.DriverTable.Drivers) || [];
    const out = {};
    list.forEach(function(d) {
      const name = typeof mapErgastDriverToApp === 'function' ? mapErgastDriverToApp(d) : ((d.givenName || '') + ' ' + (d.familyName || '')).trim();
      if (name) out[name] = { id: d.driverId, num: d.permanentNumber || '', code: d.code || '', dob: d.dateOfBirth || '', nat: d.nationality || '' };
    });
    if (!Object.keys(out).length) throw new Error('no drivers');
    return out;
  });
}

function dhParseRow(round, r) {
  const posText = String(r.positionText || '');
  const classified = /^\d+$/.test(posText);
  const pos = parseInt(r.position, 10);
  return {
    round: round, pos: classified ? pos : null, points: parseFloat(r.points) || 0,
    status: classified ? 'P' + pos : (posText === 'D' ? 'DSQ' : ((posText === 'W' || posText === 'N') ? 'DNS' : 'DNF'))
  };
}
function dhAppName(d) {
  return typeof mapErgastDriverToApp === 'function' ? mapErgastDriverToApp(d || {}) : (((d && d.givenName) || '') + ' ' + ((d && d.familyName) || '')).trim();
}
function dhYear() { return dhRange === 'season' ? String(APP_SEASON) : String(dhRange); }

// ผลทั้งฤดูกาลของทุกคนในครั้งเดียว (ไม่กี่คำขอ) แล้วใช้ร่วมกันทุกนักแข่ง
// ปัดไปดูคนอื่นจึงไม่ต้องโหลดใหม่ และไม่ชนเพดานจำนวนคำขอของ Jolpica
function dhSeasonAll(year) {
  year = String(year);
  const current = year === String(APP_SEASON);
  return dhCached('sa_' + year, current ? 15 * 60e3 : 7 * 24 * 3600e3, async function() {
    const first = await dhGet(year + '/results.json?limit=100&offset=0');
    const total = dhTotal(first);
    const offsets = [];
    for (let off = 100; off < total; off += 100) offsets.push(off);
    const [pages, polesJson, sched, standJson] = await Promise.all([
      Promise.all(offsets.map(function(off) { return dhGet(year + '/results.json?limit=100&offset=' + off); })),
      dhGet(year + '/qualifying/1.json?limit=40').catch(function() { return null; }),
      (current
        ? (typeof loadJolpica2026FullSchedule === 'function' ? loadJolpica2026FullSchedule() : Promise.resolve([]))
        : dhGet(year + '.json?limit=40').then(dhRaces)).catch(function() { return []; }),
      current ? Promise.resolve(null) : dhGet(year + '/driverStandings.json?limit=40').catch(function() { return null; })
    ]);
    const rounds = {}, byDriver = {}, poles = {}, standings = {};
    (Array.isArray(sched) ? sched : []).forEach(function(r) { rounds[+r.round] = { round: +r.round, name: r.raceName || '', date: r.date || '' }; });
    [first].concat(pages).forEach(function(pg) {
      dhRaces(pg).forEach(function(race) {
        const rd = +race.round;
        if (!rounds[rd]) rounds[rd] = { round: rd, name: race.raceName || '', date: race.date || '' };
        (race.Results || []).forEach(function(r) {
          const n = dhAppName(r.Driver);
          if (!n) return;
          (byDriver[n] = byDriver[n] || {})[rd] = dhParseRow(rd, r);
        });
      });
    });
    dhRaces(polesJson).forEach(function(race) {
      const q = (race.QualifyingResults || [])[0];
      const n = q && dhAppName(q.Driver);
      if (n) poles[n] = (poles[n] || 0) + 1;
    });
    const lists = (standJson && standJson.MRData && standJson.MRData.StandingsTable && standJson.MRData.StandingsTable.StandingsLists) || [];
    ((lists[0] && lists[0].DriverStandings) || []).forEach(function(ds) {
      const n = dhAppName(ds.Driver);
      if (n) standings[n] = { pos: ds.position || ds.positionText || null, points: parseFloat(ds.points) || 0 };
    });
    const list = Object.keys(rounds).map(function(k) { return rounds[k]; }).sort(function(a, b) { return a.round - b.round; });
    if (!list.length && !total) throw new Error('no season data');
    return { year: year, rounds: list, byDriver: byDriver, poles: poles, standings: standings, polesOk: !!polesJson };
  });
}

// สถิติของนักแข่งในฤดูกาลที่เลือก (คำนวณจากผลทั้งฤดูกาล)
async function dhSeason(appName, year) {
  const all = await dhSeasonAll(year);
  const mine = all.byDriver[appName] || {};
  const results = Object.keys(mine).map(function(k) { return mine[k]; });
  const st = all.standings[appName];
  return {
    year: all.year,
    raced: results.length > 0,
    wins: results.filter(function(r) { return r.pos === 1; }).length,
    podiums: results.filter(function(r) { return r.pos && r.pos <= 3; }).length,
    poles: all.polesOk ? (all.poles[appName] || 0) : null,
    pos: st ? st.pos : null,
    points: st ? st.points : results.reduce(function(t, r) { return t + r.points; }, 0),
    rounds: all.rounds.map(function(r) {
      const m = mine[r.round];
      return m ? { round: r.round, name: r.name, date: r.date, pos: m.pos, points: m.points, status: m.status }
               : { round: r.round, name: r.name, date: r.date, pos: null, points: 0, status: null };
    })
  };
}

// ข้อมูลอาชีพ: แข่งครั้งแรก / ชนะครั้งแรก / จำนวนแชมป์โลก
function dhCareer(appName, id) {
  return dhCached('c2_' + id, 12 * 3600e3, async function() {
    const [all, wins, standings] = await Promise.all([
      dhGet('drivers/' + id + '/results.json?limit=1'),
      dhGet('drivers/' + id + '/results/1.json?limit=1'),
      dhGet('drivers/' + id + '/driverStandings.json?limit=100')
    ]);
    const lists = (standings && standings.MRData && standings.MRData.StandingsTable && standings.MRData.StandingsTable.StandingsLists) || [];
    let titles = 0;
    lists.forEach(function(l) {
      const ds = (l.DriverStandings || [])[0] || {};
      // แชมป์โลก: นับเฉพาะฤดูกาลที่จบแล้ว
      if (String(ds.position) === '1' && +l.season < +APP_SEASON) titles++;
    });
    const first = dhRaces(all)[0], firstWin = dhRaces(wins)[0];
    return {
      titles: titles,
      firstEntry: first ? first.season + ' ' + first.raceName : '',
      firstWin: firstWin ? firstWin.season + ' ' + firstWin.raceName : ''
    };
  });
}
// แชมป์โลกของฤดูกาลปัจจุบัน: นับเพิ่มเมื่อจบฤดูกาลแล้วเท่านั้น
function dhSeasonOver(season) {
  const rounds = season && season.rounds || [];
  return rounds.length > 0 && rounds.every(function(r) { return r.status; });
}

// ---------- วาดหน้าจอ ----------
function dhSetText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }
function dhCountUp(el, target, dur, token) {
  const end = Number(target) || 0;
  const decimals = end % 1 ? 1 : 0;
  const t0 = performance.now();
  const step = function(t) {
    if (token !== dhToken) return;
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = p < 1 ? Math.floor(end * e).toLocaleString('en-US') : dhFmtNum(end.toFixed(decimals));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function dhStandingOf(fullName) {
  const m = window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName];
  if (m) return { pts: m.points, pos: m.position };
  let pts = null, pos = null;
  document.querySelectorAll('#driverStandingsList .f1-standings-row').forEach(function(row) {
    if ((row.getAttribute('onclick') || '').indexOf(fullName) >= 0) {
      const a = row.querySelector('.col-pts'), b = row.querySelector('.col-pos');
      if (a) pts = a.textContent.trim();
      if (b) pos = b.textContent.trim();
    }
  });
  return { pts: pts, pos: pos };
}

// ตัวเลขใหญ่ + สถิติ ตามช่วงเวลาที่เลือก
function dhRenderNumbers(fullName, season, animate) {
  const token = dhToken;
  const big1 = document.getElementById('heroPos'), pts = document.getElementById('heroPoints');
  const wait = function(el, on) { if (el) el.classList.toggle('dh-wait', !!on); };
  let stats = season, ptsVal = null, posVal = null;
  dhSetText('dhBig1Unit', 'POS');
  if (dhRange === 'season') {
    const st = dhStandingOf(fullName);
    posVal = st.pos; ptsVal = st.pts;
  } else if (season) {
    posVal = season.raced ? season.pos : null;
    ptsVal = season.raced ? season.points : null;
    if (!season.raced) stats = null;
  }
  big1.textContent = posVal ? 'P' + String(posVal).replace(/^P/, '') : '–';
  wait(big1, dhRange !== 'season' && !season);
  if (ptsVal == null) { pts.textContent = '–'; wait(pts, dhRange === 'season' || !season); }
  else {
    wait(pts, false);
    if (animate) dhCountUp(pts, String(ptsVal).replace(/,/g, ''), 900, token);
    else pts.textContent = dhFmtNum(String(ptsVal).replace(/,/g, ''));
  }
  [['dhWins', 'wins'], ['dhPodiums', 'podiums'], ['dhPoles', 'poles']].forEach(function(p) {
    const el = document.getElementById(p[0]);
    const v = stats ? stats[p[1]] : null;
    el.textContent = v == null ? '–' : v;
    wait(el, v == null && !(season && !season.raced));
  });
}

function dhBarHeight(points) {
  const p = Math.min(25, Math.max(0, points));
  for (let i = 1; i < DH_SCALE.length; i++) {
    if (p <= DH_SCALE[i]) return ((i - 1) + (p - DH_SCALE[i - 1]) / (DH_SCALE[i] - DH_SCALE[i - 1])) / 10;
  }
  return 1;
}

function dhRenderChart(season) {
  const box = document.getElementById('dhChart');
  if (!box) return;
  if (!season || !season.rounds.length || !season.raced && season.year !== String(APP_SEASON)) {
    box.innerHTML = '<div class="dh-msg">' + (!season ? 'Couldn’t load results' : (season.rounds.length ? 'Did not race in ' + season.year : 'No races yet this season')) + '</div>';
    box._rounds = null;
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  let bars = '';
  season.rounds.forEach(function(r, i) {
    let cls = 'dh-bar', h = 0;
    if (r.status) {
      if (r.points > 0) h = dhBarHeight(r.points);
      else cls += r.pos ? ' z' : ' dnf';
    } else cls += (r.date && r.date > today) ? ' fut' : ' none';
    bars += '<button type="button" class="' + cls + '" onclick="dhTapBar(' + i + ')"><i style="height:' + (h ? 'calc(' + (h * 100).toFixed(1) + '% )' : '4px') + '"></i></button>';
  });
  box.innerHTML = '<div class="dh-yl">' + DH_SCALE.slice(1).map(function(v) { return '<span>' + v + '</span>'; }).join('') + '</div>' +
    '<div class="dh-bars">' + bars + '</div><div class="dh-x0">R</div>' +
    '<div class="dh-xl">' + season.rounds.map(function(r) { return '<span>' + String(r.round).padStart(2, '0') + '</span>'; }).join('') + '</div>';
  const lg = document.getElementById('dhLegend');
  if (!lg) box.insertAdjacentHTML('afterend', '<div class="dh-lg" id="dhLegend"><span><i style="background:var(--dh-c)"></i>Points</span><span><i style="background:color-mix(in srgb,var(--dh-c) 45%,#000)"></i>No points</span><span><i style="background:#ef4444"></i>DNF</span><span><i style="background:#333"></i>Upcoming</span></div>');
  box._rounds = season.rounds;
}

// แตะแท่ง: บอกสนาม + อันดับที่จบ
function dhTapBar(i) {
  const box = document.getElementById('dhChart');
  const r = box && box._rounds && box._rounds[i];
  if (!r) return;
  const btns = box.querySelectorAll('.dh-bar');
  const wasSel = btns[i].classList.contains('sel');
  btns.forEach(function(b) { b.classList.remove('sel'); });
  const old = box.querySelector('.dh-tip');
  if (old) old.remove();
  if (wasSel) return;
  if (typeof triggerHaptic === 'function') triggerHaptic();
  btns[i].classList.add('sel');
  let line;
  if (!r.status) line = r.date ? 'Upcoming · ' + dhFmtDate(r.date).replace(/ \d{4}$/, '') : 'Did not race';
  else if (r.pos) line = 'Finished P' + r.pos + ' · +' + dhFmtNum(r.points) + ' PTS';
  else line = r.status + (r.points ? ' · +' + dhFmtNum(r.points) + ' PTS' : '');
  const bar = btns[i].getBoundingClientRect(), bx = box.getBoundingClientRect();
  const fill = btns[i].querySelector('i').getBoundingClientRect();
  const x = Math.min(bx.width - 70, Math.max(70, bar.left - bx.left + bar.width / 2));
  box.insertAdjacentHTML('beforeend', '<div class="dh-tip" style="left:' + x + 'px;top:' + Math.max(-40, fill.top - bx.top - 46) + 'px"><b>R' + r.round + ' · ' + dhEsc(dhShortGp(r.name)) + '</b><br>' + dhEsc(line) + '</div>');
}

const DH_ICONS = {
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-2.5 5 2.5-1.5-7.5"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>'
};

// ข้อมูลอาชีพที่แน่นอนแล้ว (ถึงจบฤดูกาล 2025) ใช้แสดงทันทีโดยไม่ต้องรอ Jolpica
// ส่วนที่เกิดในฤดูกาลปัจจุบัน (ชนะครั้งแรก / แข่งครั้งแรกของมือใหม่ / แชมป์) เติมจากผลฤดูกาลนี้อัตโนมัติ
// เพิ่มนักแข่งใหม่: ใส่แถวใหม่ (firstEntry/firstWin เว้น null ได้ ระบบจะหาจากผลฤดูกาลนี้ให้)
const DH_CAREER_BASE_THROUGH = 2025;
const DH_CAREER_BASE = {
  'Kimi Antonelli':    { code: 'ANT', dob: '2006-08-25', nat: 'Italian',       firstEntry: '2025 Australian Grand Prix', firstWin: null, titles: 0 },
  'George Russell':    { code: 'RUS', dob: '1998-02-15', nat: 'British',       firstEntry: '2019 Australian Grand Prix', firstWin: '2022 São Paulo Grand Prix', titles: 0 },
  'Max Verstappen':    { code: 'VER', dob: '1997-09-30', nat: 'Dutch',         firstEntry: '2015 Australian Grand Prix', firstWin: '2016 Spanish Grand Prix', titles: 4 },
  'Isack Hadjar':      { code: 'HAD', dob: '2004-09-28', nat: 'French',        firstEntry: '2025 Australian Grand Prix', firstWin: null, titles: 0 },
  'Lando Norris':      { code: 'NOR', dob: '1999-11-13', nat: 'British',       firstEntry: '2019 Australian Grand Prix', firstWin: '2024 Miami Grand Prix', titles: 1 },
  'Oscar Piastri':     { code: 'PIA', dob: '2001-04-06', nat: 'Australian',    firstEntry: '2023 Bahrain Grand Prix', firstWin: '2024 Hungarian Grand Prix', titles: 0 },
  'Lewis Hamilton':    { code: 'HAM', dob: '1985-01-07', nat: 'British',       firstEntry: '2007 Australian Grand Prix', firstWin: '2007 Canadian Grand Prix', titles: 7 },
  'Charles Leclerc':   { code: 'LEC', dob: '1997-10-16', nat: 'Monegasque',    firstEntry: '2018 Australian Grand Prix', firstWin: '2019 Belgian Grand Prix', titles: 0 },
  'Liam Lawson':       { code: 'LAW', dob: '2002-02-11', nat: 'New Zealander', firstEntry: '2023 Dutch Grand Prix', firstWin: null, titles: 0 },
  'Arvid Lindblad':    { code: 'LIN', dob: '2007-08-08', nat: 'British',       firstEntry: null, firstWin: null, titles: 0 },
  'Nico Hülkenberg':   { code: 'HUL', dob: '1987-08-19', nat: 'German',        firstEntry: '2010 Bahrain Grand Prix', firstWin: null, titles: 0 },
  'Gabriel Bortoleto': { code: 'BOR', dob: '2004-10-14', nat: 'Brazilian',     firstEntry: '2025 Australian Grand Prix', firstWin: null, titles: 0 },
  'Oliver Bearman':    { code: 'BEA', dob: '2005-05-08', nat: 'British',       firstEntry: '2024 Saudi Arabian Grand Prix', firstWin: null, titles: 0 },
  'Rafael Camara':     { code: 'CAM', dob: null,         nat: 'Brazilian',     firstEntry: null, firstWin: null, titles: 0 },
  'Carlos Sainz':      { code: 'SAI', dob: '1994-09-01', nat: 'Spanish',       firstEntry: '2015 Australian Grand Prix', firstWin: '2022 British Grand Prix', titles: 0 },
  'Alexander Albon':   { code: 'ALB', dob: '1996-03-23', nat: 'Thai',          firstEntry: '2019 Australian Grand Prix', firstWin: null, titles: 0 },
  'Pierre Gasly':      { code: 'GAS', dob: '1996-02-07', nat: 'French',        firstEntry: '2017 Malaysian Grand Prix', firstWin: '2020 Italian Grand Prix', titles: 0 },
  'Franco Colapinto':  { code: 'COL', dob: '2003-05-27', nat: 'Argentine',     firstEntry: '2024 Italian Grand Prix', firstWin: null, titles: 0 },
  'Fernando Alonso':   { code: 'ALO', dob: '1981-07-29', nat: 'Spanish',       firstEntry: '2001 Australian Grand Prix', firstWin: '2003 Hungarian Grand Prix', titles: 2 },
  'Lance Stroll':      { code: 'STR', dob: '1998-10-29', nat: 'Canadian',      firstEntry: '2017 Australian Grand Prix', firstWin: null, titles: 0 },
  'Sergio Pérez':      { code: 'PER', dob: '1990-01-26', nat: 'Mexican',       firstEntry: '2011 Australian Grand Prix', firstWin: '2020 Sakhir Grand Prix', titles: 0 },
  'Valtteri Bottas':   { code: 'BOT', dob: '1989-08-28', nat: 'Finnish',       firstEntry: '2013 Australian Grand Prix', firstWin: '2017 Russian Grand Prix', titles: 0 }
};

function dhRenderInfo(fullName, dir, career, cur) {
  const box = document.getElementById('dhInfo');
  if (!box) return;
  const info = DRIVER_INFO[fullName] || {};
  const num = (typeof DRIVER_NUMBERS !== 'undefined' && DRIVER_NUMBERS[fullName]) || (dir && dir.num) || '';
  const code = (dir && dir.code) || String(fullName.split(' ').slice(-1)[0] || '').slice(0, 3).toUpperCase();
  const logo = (typeof TEAM_LOGOS !== 'undefined' && TEAM_LOGOS[info.team]) ? getDriveDirectLink(TEAM_LOGOS[info.team]) : '';
  const row = function(ic, b, small) { return '<div class="dh-row"><div class="ic">' + ic + '</div><div><b>' + b + '</b><small>' + small + '</small></div></div>'; };
  const dash = '<span class="dh-wait">–</span>';
  const bs = DH_CAREER_BASE[fullName] || null;
  // ผลฤดูกาลปัจจุบัน: แข่งครั้งแรก / ชนะครั้งแรก ที่เกิดขึ้นปีนี้
  const curRounds = cur && cur.raced ? cur.rounds.filter(function(r) { return r.status; }) : [];
  const curFirst = curRounds.length ? cur.year + ' ' + curRounds[0].name : '';
  const curWin = curRounds.filter(function(r) { return r.pos === 1; })[0];
  const curFirstWin = curWin ? cur.year + ' ' + curWin.name : '';
  const known = !!(bs || career);
  const firstEntry = (bs && bs.firstEntry) || (career && career.firstEntry) || curFirst;
  const firstWin = (bs && bs.firstWin) || (career && career.firstWin) || curFirstWin;
  let titles = bs ? bs.titles : (career ? career.titles : null);
  if (bs && career && +APP_SEASON - 1 > DH_CAREER_BASE_THROUGH) titles = Math.max(titles, career.titles);
  // จบฤดูกาลนี้แล้วเป็นแชมป์: นับเพิ่ม
  if (titles != null && cur && cur.year === String(APP_SEASON) && dhSeasonOver(cur) && String((dhStandingOf(fullName).pos || '')).replace(/^P/, '') === '1') titles++;
  const waitCur = !cur; // ยังโหลดผลฤดูกาลนี้ไม่เสร็จ
  if (bs) dir = Object.assign({ code: bs.code, dob: bs.dob, nat: bs.nat }, dir || {});
  const code2 = (dir && dir.code) || code;
  let html = row('<span class="dh-num">' + driverNumHtml(num) + '</span>', dhEsc(code2), 'Driver Code');
  html += row(logo ? '<img src="' + logo + '" alt="">' : '', dhEsc(info.team || ''), 'Team');
  html += row(DH_ICONS.flag, firstEntry ? dhEsc(firstEntry) : ((known && !waitCur) ? 'Not started yet' : dash), 'First Entry');
  html += row(DH_ICONS.medal, firstWin ? dhEsc(firstWin) : ((known && !waitCur) ? 'No wins yet' : dash), 'First Win');
  html += row(DH_ICONS.trophy, titles == null ? dash : String(titles).padStart(2, '0'), 'World Championships');
  if (dir && dir.dob) {
    const age = dhAge(dir.dob);
    html += row(DH_ICONS.cal, dhEsc(dhFmtDate(dir.dob)), 'Date of Birth' + (age != null ? ' · Age ' + age : ''));
  }
  const nat = dir && DH_NATION[dir.nat];
  if (nat) html += row('<img class="flag" src="https://flagcdn.com/w80/' + nat[1] + '.png" alt="" onerror="this.remove()">', dhEsc(nat[0]), 'Country');
  else if (dir && dir.nat) html += row('', dhEsc(dir.nat), 'Nationality');
  box.innerHTML = html;
}

// เมนูเลือกฤดูกาล: ปีปัจจุบัน + ย้อนหลัง DH_PAST_SEASONS ปี
function dhUpdateRangeUi() {
  const menu = document.getElementById('dhMenu');
  const years = [];
  for (let i = 0; i <= DH_PAST_SEASONS; i++) years.push(String(+APP_SEASON - i));
  if (menu && menu.childElementCount !== years.length) {
    menu.innerHTML = years.map(function(y, i) {
      const key = i === 0 ? 'season' : y;
      return '<button type="button" role="menuitemradio" data-range="' + key + '" onclick="dhSetRange(\'' + key + '\')"><span class="dh-ck">✓</span><span>' + y + ' Season</span></button>';
    }).join('');
  }
  dhSetText('dhRangeLbl', dhYear() + ' Season');
  document.querySelectorAll('#dhMenu button').forEach(function(b) { b.classList.toggle('on', b.dataset.range === dhRange); });
}

function dhToggleMenu(e) {
  if (e) e.stopPropagation();
  const m = document.getElementById('dhMenu');
  const open = !m.classList.contains('is-open');
  m.classList.toggle('is-open', open);
  document.getElementById('dhRangeBtn').setAttribute('aria-expanded', String(open));
  if (open && typeof triggerHaptic === 'function') triggerHaptic();
}
function dhCloseMenu() {
  const m = document.getElementById('dhMenu');
  if (m && m.classList.contains('is-open')) { m.classList.remove('is-open'); document.getElementById('dhRangeBtn').setAttribute('aria-expanded', 'false'); }
}
document.addEventListener('click', function(e) { if (!e.target.closest || !e.target.closest('.dh-range')) dhCloseMenu(); });

function dhSetRange(range) {
  dhCloseMenu();
  range = String(range);
  if (range === dhRange) return;
  dhRange = range;
  if (currentHeroDriver) dhLoad(currentHeroDriver, false);
}

// โหลดข้อมูลแล้ววาดใหม่ (ข้อมูลที่จำไว้ขึ้นทันที ส่วนที่ยังไม่มีจะขึ้นตามมา)
async function dhLoad(fullName, animate) {
  const token = ++dhToken;
  const predict = isHeroInPredictMode;
  const state = { season: null, career: null, dir: null, cur: null };
  const alive = function() { return token === dhToken && currentHeroDriver === fullName; };
  const paint = function(first) {
    if (!alive()) return;
    dhUpdateRangeUi();
    dhRenderNumbers(fullName, state.season, first && animate);
    if (!predict) dhRenderInfo(fullName, state.dir, state.career, state.cur);
  };
  paint(true);
  if (!predict) { const c = document.getElementById('dhChart'); if (c) c.innerHTML = '<div class="dh-msg">Loading…</div>'; }
  // ผลฤดูกาลไม่ต้องรอรายชื่อ: โหลดพร้อมกัน แล้ววาดทันทีที่ได้
  const seasonP = dhSeason(fullName, dhYear()).then(function(v) { state.season = v; }).catch(function() {}).then(function() {
    if (!alive()) return;
    paint(false);
    if (!predict) dhRenderChart(state.season);
  });
  const infoP = predict ? Promise.resolve() : dhDirectory().catch(function() { return null; }).then(function(dir) {
    if (!alive()) return;
    const d = dir && dir[fullName];
    state.dir = d || null;
    paint(false);
    // มีข้อมูลอาชีพในแอปแล้วไม่ต้องดึงเพิ่ม (ยกเว้นข้อมูลในแอปเก่ากว่าฤดูกาลที่แล้ว)
    if (!d || (DH_CAREER_BASE[fullName] && +APP_SEASON - 1 <= DH_CAREER_BASE_THROUGH)) return;
    return dhCareer(fullName, d.id).then(function(v) { state.career = v; paint(false); }).catch(function() {});
  });
  // ผลฤดูกาลปัจจุบัน (ใช้เติมชนะครั้งแรก/แชมป์ ใช้ข้อมูลชุดเดียวกับกราฟ ไม่โหลดซ้ำ)
  const curP = predict ? Promise.resolve() : dhSeason(fullName, String(APP_SEASON)).then(function(v) { state.cur = v; }).catch(function() { state.cur = { year: String(APP_SEASON), raced: false, rounds: [] }; }).then(function() { paint(false); });
  await Promise.all([seasonP, infoP, curP]);
}

// ใส่ชื่อ รูป สีทีม แล้วเปิดหน้า (ใช้ร่วมกันทั้งโหมดดูสถิติและโหมดทายผล)
function dhShow(fullName, predictMode) {
  const info = DRIVER_INFO[fullName];
  if (!info) return false;
  currentHeroDriver = fullName;
  isHeroInPredictMode = !!predictMode;
  const radioBtn = document.getElementById('btnTeamRadio');
  if (radioBtn) radioBtn.style.setProperty('display', 'none', 'important');

  const content = document.getElementById('heroBgColor');
  content.style.setProperty('--dh-c', info.color || '#888');
  content.classList.toggle('is-predict', !!predictMode);
  const parts = fullName.split(' ');
  dhSetText('heroDriverFirstName', parts[0]);
  dhSetText('heroDriverLastName', parts.slice(1).join(' '));
  const img = document.getElementById('heroDriverImg');
  img.src = getDriveDirectLink(info.heroImg || info.img);
  document.getElementById('heroStandardStats').style.display = predictMode ? 'none' : 'block';
  document.getElementById('heroPredictSection').style.display = predictMode ? 'block' : 'none';
  const tip = document.querySelector('#dhChart .dh-tip');
  if (tip) tip.remove();
  dhCloseMenu();

  const modalEl = document.getElementById('driverHeroModal');
  if (!window.driverHeroModalInstance) window.driverHeroModalInstance = new bootstrap.Modal(modalEl);
  const opening = !modalEl.classList.contains('show');
  const body = document.getElementById('dhBody');
  if (body) body.scrollTop = 0;
  if (opening) window.driverHeroModalInstance.show();
  dhLoad(fullName, true);

  // ตารางอันดับยังโหลดไม่เสร็จ: โหลดแล้ววาดตัวเลขใหม่
  if (!(window.f1DriverStandingsMap && window.f1DriverStandingsMap[fullName]) && typeof fetchF1Standings === 'function') {
    fetchF1Standings().then(function() { if (currentHeroDriver === fullName && dhRange === 'season') dhLoad(fullName, true); }).catch(function() {});
  }
  return true;
}

// เปิดจากหน้าทายผล: มีกราฟฟอร์ม 7 สนามล่าสุด + ปุ่มเลือกนักแข่ง
function previewDriverBeforeSelect(fullName, isSwiping) {
  if (!isSwiping) triggerHaptic();
  if (!dhShow(fullName, true)) return;
  const info = DRIVER_INFO[fullName];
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
        // ยังมีช่องถัดไปว่างอยู่ -> สไลด์ไปการ์ดนักแข่งคนถัดไปทันที แล้วโชว์ Feedback สีเขียวสั้นๆ บนปุ่ม
        const nextLabel = slotLabels[remainingSlot] || '';
        navigateHeroDriver(1);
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
}

// เปิดจากหน้าอันดับ / หน้าแรก / หน้าทีม: กราฟคะแนนรายสนาม + ข้อมูลนักแข่ง
function openDriverHero(fullName, rowEl, isSwiping) {
  if (!isSwiping) triggerHaptic();
  dhShow(fullName, false);
}
