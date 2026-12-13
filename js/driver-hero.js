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
  ['heroDriverImg', 'heroDriverFirstName', 'heroDriverLastName', 'heroTeamName'].forEach(function (id) {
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
      const headResp = await fetch(`https://api.jolpi.ca/ergast/f1/${APP_SEASON}/results.json?limit=1`, { signal: ctrl1.signal }).finally(() => clearTimeout(t1));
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
            return fetch(`https://api.jolpi.ca/ergast/f1/${APP_SEASON}/results.json?limit=100&offset=${off}`, { signal: c.signal })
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
          fetchOpenF1Cached(`https://api.openf1.org/v1/meetings?year=${APP_SEASON}`, 1800000).catch(() => []),
          fetchOpenF1Cached(`https://api.openf1.org/v1/sessions?year=${APP_SEASON}&session_name=Race`, 900000)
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
