// หน้าตารางแข่ง: การ์ดปฏิทิน, ตารางเวลาสุดสัปดาห์, ผลรายเซสชัน
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

// ==========================================
// 🗓️ SCHEDULE TAB RENDERER & TIMETABLE MODAL
// ==========================================
let weekendTimetableModalInstance = null;
let currentViewingRaceId = null;

const COUNTRY_FLAGS = {
  "bahrain": "bh", "saudi arabia": "sa", "australia": "au", "australian": "au",
  "japan": "jp", "japanese": "jp", "china": "cn", "chinese": "cn", 
  "miami": "us", "imola": "it", "emilia romagna": "it",
  "monaco": "mc", "canada": "ca", "canadian": "ca", 
  "spain": "es", "spanish": "es", "austria": "at", "austrian": "at",
  "great britain": "gb", "british": "gb", "silverstone": "gb",
  "hungary": "hu", "hungarian": "hu", 
  "belgium": "be", "belgian": "be", 
  "netherlands": "nl", "dutch": "nl",
  "italy": "it", "italian": "it", 
  "azerbaijan": "az", "singapore": "sg", 
  "united states": "us", "austin": "us", "las vegas": "us",
  "mexico": "mx", "mexican": "mx", "mexico city": "mx",
  "brazil": "br", "brazilian": "br", "sao paulo": "br", "são paulo": "br",
  "qatar": "qa", "abu dhabi": "ae",
  "saudi": "sa", "jeddah": "sa",
  "portugal": "pt", "portuguese": "pt", "portimao": "pt", "portimão": "pt", "algarve": "pt",
  "turkey": "tr", "turkish": "tr", "türkiye": "tr", "turkiye": "tr", "istanbul": "tr"
};

// =========================================================
// ⚡ INSTANT SCHEDULE & LIVE-SAFE TIMETABLE ENGINE (0ms + Jolpica Failover)
// =========================================================
let jolpicaSeasonScheduleCache = null;
let jolpicaSeasonSchedulePromise = null;

// ดึงตารางเวลาทั้งฤดูกาล 2026 (FP1, FP2, FP3, Sprint, Quali, Race) จาก Jolpica ครั้งเดียวจำลง localStorage (ไม่เคยโดนบล็อกตอนถ่ายทอดสด!)
async function loadJolpica2026FullSchedule() {
  if (jolpicaSeasonScheduleCache) return jolpicaSeasonScheduleCache;
  try {
    const raw = localStorage.getItem('f1_jolpica_schedule_' + APP_SEASON + '_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.timestamp && (Date.now() - parsed.timestamp < 86400000) && Array.isArray(parsed.races) && parsed.races.length > 0) {
        jolpicaSeasonScheduleCache = parsed.races;
        return parsed.races;
      }
    }
  } catch (e) {}

  if (jolpicaSeasonSchedulePromise) return jolpicaSeasonSchedulePromise;

  jolpicaSeasonSchedulePromise = (async function() {
    try {
      const controller = new AbortController();
      const tid = setTimeout(function() { controller.abort(); }, 4500);
      const resp = await fetch('https://api.jolpi.ca/ergast/f1/' + APP_SEASON + '.json?limit=100', { signal: controller.signal }).finally(function() { clearTimeout(tid); });
      if (!resp.ok) throw new Error('Jolpica Schedule HTTP ' + resp.status);
      const json = await resp.json();
      const races = json?.MRData?.RaceTable?.Races || [];
      if (races.length > 0) {
        jolpicaSeasonScheduleCache = races;
        try {
          localStorage.setItem('f1_jolpica_schedule_' + APP_SEASON + '_v1', JSON.stringify({ timestamp: Date.now(), races: races }));
        } catch (e) {}
        return races;
      }
      // Jolpica ยังไม่มีตารางปีนี้ → ใช้ไฟล์สำรองในแอป (ไม่จำลงเครื่อง จะได้ลอง API ใหม่ทุกครั้งที่เปิดแอป)
      const fb = await loadScheduleFallback();
      if (fb.length) jolpicaSeasonScheduleCache = fb;
      return fb;
    } catch (e) {
      try {
        const backup = JSON.parse(localStorage.getItem('f1_jolpica_schedule_' + APP_SEASON + '_v1') || 'null');
        if (backup && Array.isArray(backup.races) && backup.races.length) return backup.races;
      } catch (err) {}
      return loadScheduleFallback();
    } finally {
      jolpicaSeasonSchedulePromise = null;
    }
  })();

  return jolpicaSeasonSchedulePromise;
}

// ตารางสำรอง data/schedule-<ปี>.json (ใช้ตอน Jolpica ยังไม่ประกาศตารางปีนั้น) แปลงเป็นรูปแบบเดียวกับ Jolpica
// ไฟล์มีเฉพาะเวลา Sprint / Qualifying / Race (ไม่มีรอบซ้อม)
function scheduleFallbackToJolpica(fb) {
  if (!fb || String(fb.season) !== String(APP_SEASON) || !Array.isArray(fb.races)) return [];
  const sess = function(x) {
    const d = x && x.utc ? new Date(x.utc) : null;
    if (!d || isNaN(d.getTime())) return null;
    const iso = d.toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 19) + 'Z' };
  };
  return fb.races.map(function(r) {
    const s = r.sessions || {}, race = sess(s.race), out = {
      season: String(fb.season), round: String(r.round), raceName: r.raceName, fallback: true,
      Circuit: { circuitId: r.circuitId || '', circuitName: r.circuitName || '', Location: { country: r.country || '', locality: '' } },
      date: race ? race.date : '', time: race ? race.time : '', Qualifying: sess(s.qualifying)
    };
    if (r.isSprintWeekend && sess(s.sprint)) out.Sprint = sess(s.sprint);
    return out;
  }).filter(function(r) { return r.date; });
}

let scheduleFallbackPromise = null;
function loadScheduleFallbackFile(season) {
  return fetch('data/schedule-' + season + '.json', { cache: 'no-cache' })
    .then(function(r) { return r.ok ? r.json() : null; })
    .catch(function() { return null; });
}
function loadScheduleFallback() {
  if (!scheduleFallbackPromise) {
    scheduleFallbackPromise = loadScheduleFallbackFile(APP_SEASON).then(scheduleFallbackToJolpica);
  }
  return scheduleFallbackPromise;
}

// ดึง OpenF1 Meetings แบบจำถาวรลง localStorage (เผื่อตอนถ่ายทอดสด OpenF1 ติด 401 ก็ยังมี meeting_key ในเครื่องพร้อมใช้งาน!)
function getCachedOpenF1MeetingsSync() {
  try {
    const raw = localStorage.getItem('openF1_meetings_' + APP_SEASON + '_perm') || sessionStorage.getItem('openF1_meetings_' + APP_SEASON);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [];
}

function matchRaceByNameOrRound(cleanRaceName, roundNum, list, getNameFn) {
  const gSheetName = String(cleanRaceName || '').toLowerCase();
  const baseLoc = gSheetName.replace(/\s*grand\s*prix.*$/i, '').trim();

  const byName = (Array.isArray(list) ? list : []).find(function(item) {
    const itemName = String(getNameFn(item) || '').toLowerCase();
    if (!itemName || itemName.includes('testing')) return false;
    return gSheetName.includes(itemName) ||
           itemName.includes(gSheetName) ||
           (baseLoc.length >= 3 && itemName.includes(baseLoc)) ||
           (gSheetName.includes('brazil') && (itemName.includes('são paulo') || itemName.includes('sao paulo') || itemName.includes('interlagos'))) ||
           (gSheetName.includes('emilia') && itemName.includes('imola')) ||
           (gSheetName.includes('spain') && itemName.includes('spanish')) ||
           (gSheetName.includes('madrid') && itemName.includes('madrid')) ||
           (gSheetName.includes('britain') && itemName.includes('british')) ||
           (gSheetName.includes('united states') && (itemName.includes('united states') || itemName.includes('austin'))) ||
           (gSheetName.includes('abu dhabi') && itemName.includes('abu dhabi')) ||
           (gSheetName.includes('netherlands') && itemName.includes('dutch')) ||
           (gSheetName.includes('dutch') && itemName.includes('netherlands'));
  });
  if (byName) return byName;

  // Fallback จับคู่ด้วยเลขสนาม Round
  return (Array.isArray(list) ? list : []).find(function(item) {
    return String(item.round || '') === String(roundNum);
  }) || null;
}

// =========================================================
// 🏆 โพเดียม 3 อันดับแรกบนการ์ดสนามที่แข่งจบแล้ว (ข้อมูลจริงจาก Jolpica)
// =========================================================
const SCHEDULE_PODIUM_CACHE_KEY = 'f1_schedule_podiums_' + APP_SEASON + '_v1';
let schedulePodiumMap = null;      // { "22": [{ code, color }, ...] }
let schedulePodiumPromise = null;

function readSchedulePodiumCache() {
  if (schedulePodiumMap) return schedulePodiumMap;
  try {
    const parsed = JSON.parse(localStorage.getItem(SCHEDULE_PODIUM_CACHE_KEY) || 'null');
    if (parsed && parsed.data) schedulePodiumMap = parsed.data;
  } catch (e) {}
  return schedulePodiumMap || {};
}

// ดึงผลอันดับ 1, 2, 3 ของทุกสนาม (3 คำขอเล็กๆ) แล้วจำไว้ 30 นาที
async function loadSchedulePodiums() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SCHEDULE_PODIUM_CACHE_KEY) || 'null');
    if (parsed && parsed.data && Date.now() - parsed.timestamp < 30 * 60 * 1000) {
      schedulePodiumMap = parsed.data;
      return schedulePodiumMap;
    }
  } catch (e) {}
  if (schedulePodiumPromise) return schedulePodiumPromise;

  schedulePodiumPromise = (async function() {
    const byPos = await Promise.all([1, 2, 3].map(function(pos) {
      return fetchJolpicaCached('https://api.jolpi.ca/ergast/f1/' + APP_SEASON + '/results/' + pos + '.json?limit=100')
        .then(function(json) { return json?.MRData?.RaceTable?.Races || []; })
        .catch(function() { return null; });
    }));
    if (byPos.some(function(list) { return list === null; })) return readSchedulePodiumCache();

    const map = {};
    byPos.forEach(function(races, idx) {
      races.forEach(function(race) {
        const res = (race.Results || [])[0];
        if (!res) return;
        const appName = typeof mapErgastDriverToApp === 'function' ? mapErgastDriverToApp(res.Driver) : '';
        const teamName = typeof mapErgastTeamToApp === 'function' ? mapErgastTeamToApp(res.Constructor?.name, res.Constructor?.constructorId) : '';
        const color = (appName && DRIVER_INFO[appName] && DRIVER_INFO[appName].color) || (teamName && TEAM_COLORS[teamName]) || '#9ca3af';
        const code = String(res.Driver?.code || res.Driver?.familyName || '').toUpperCase().slice(0, 3);
        const key = String(race.round);
        if (!map[key]) map[key] = [];
        map[key][idx] = { code: code, color: color };
      });
    });
    schedulePodiumMap = map;
    try { localStorage.setItem(SCHEDULE_PODIUM_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: map })); } catch (e) {}
    return map;
  })().finally(function() { schedulePodiumPromise = null; });
  return schedulePodiumPromise;
}

// สัญลักษณ์สีทีม (วัดสัดส่วนจากแบบตัวอย่าง): หางเส้นบางที่ขอบบนโค้งลงเป็นแท่งเอียง
// อันดับ 1 = หาง + 1 แท่ง, อันดับ 2 = หาง + 2 แท่ง, อันดับ 3 = หาง + 3 แท่ง (ความยาวรวมเท่ากัน หางสั้นลงตามจำนวนแท่ง)
function podiumMarkSvg(position, color) {
  const c = escapeHtml(color);
  const H = 21;          // ความสูงแท่ง
  const SLANT = 20;      // ระยะเอียงของแท่ง (บนขวา → ล่างขวา)
  const BLOCK = 18;      // ความกว้างแท่ง
  const STEP = 23;       // ระยะห่างระหว่างแท่ง (กว้างแท่ง + ช่องว่าง)
  const RIGHT = 76;      // ปลายขวาของสัญลักษณ์
  const TAIL = 0;        // จุดเริ่มหางด้านซ้าย
  const n = Math.max(1, Math.min(3, position));
  let paths = '';
  let minX = TAIL;

  // แท่งธรรมดา (ขวาสุดไปซ้าย) ยกเว้นแท่งซ้ายสุดที่ต่อกับหาง
  for (let k = 0; k < n - 1; k++) {
    const tr = RIGHT - k * STEP;
    paths += '<path d="M' + (tr - BLOCK) + ' 0L' + tr + ' 0L' + (tr - SLANT) + ' ' + H + 'L' + (tr - SLANT - BLOCK) + ' ' + H + 'Z"/>';
  }

  // แท่งซ้ายสุด + หาง: ขอบบนตรงยาวไปจนสุดหาง ขอบล่างของหางเรียวแล้วโค้งลงเป็นขอบซ้ายของแท่ง
  const tr = RIGHT - (n - 1) * STEP;
  const br = tr - SLANT;
  const bl = br - 17;
  const kneeX = bl + 12;
  const midX = (TAIL + kneeX) / 2;
  minX = Math.min(minX, bl);
  paths += '<path d="M' + TAIL + ' 0L' + tr + ' 0L' + br + ' ' + H + 'L' + bl + ' ' + H +
    'L' + kneeX + ' 4Q' + (kneeX - 4) + ' 1.4 ' + midX + ' 1Q' + ((TAIL + midX) / 2) + ' 0.5 ' + TAIL + ' 0Z"/>';

  const vbX = minX - 0.5;
  const vbW = RIGHT - vbX + 0.5;
  return '<svg class="sch-podium-mark" viewBox="' + vbX + ' -0.5 ' + vbW + ' 22" style="aspect-ratio:' + vbW + '/22" aria-hidden="true"><g fill="' + c + '">' + paths + '</g></svg>';
}

function buildSchedulePodiumHtml(roundKey) {
  const podium = readSchedulePodiumCache()[String(roundKey)];
  if (!podium || !podium[0]) return '';
  return podium.map(function(p, idx) {
    if (!p) return '';
    return '<span class="sch-podium-item" title="P' + (idx + 1) + '">' + podiumMarkSvg(idx + 1, p.color) +
      '<span class="sch-podium-code">' + escapeHtml(p.code) + '</span></span>';
  }).join('');
}

// เติมโพเดียมลงการ์ดที่วาดไว้แล้ว (หลังโหลดข้อมูลเสร็จ)
function fillSchedulePodiums() {
  document.querySelectorAll('#scheduleListContainer .sch-podium[data-round]').forEach(function(el) {
    el.innerHTML = buildSchedulePodiumHtml(el.getAttribute('data-round'));
  });
}

const scheduleCardContext = {};

// "06 - 08 March" หรือ "31 October - 02 November"
function formatWeekendRangeLong(start, end) {
  if (!start || !end || isNaN(start.getTime()) || isNaN(end.getTime())) return '';
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const d = function(x) { return String(x.getDate()).padStart(2, '0'); };
  if (start.getMonth() === end.getMonth()) return d(start) + ' - ' + d(end) + ' ' + months[end.getMonth()];
  return d(start) + ' ' + months[start.getMonth()] + ' - ' + d(end) + ' ' + months[end.getMonth()];
}

// เติมส่วนหัวของหน้าต่างสนาม: ชื่อ GP, สนาม, วันที่, สถิติ, ภาพ 3 มิติ, โพเดียม
function fillWeekendHero(raceId, countryName, roundNum) {
  fillCircuitHero('wt', raceId, countryName, roundNum, scheduleCardContext[raceId] || {}, function() { return currentViewingRaceId === raceId; });
}

// ใช้ร่วมกันระหว่างหน้าต่างสนาม (prefix 'wt') และหน้า TELEMETRY (prefix 'rc')
function fillCircuitHero(prefix, raceId, countryName, roundNum, ctx, isStillCurrent) {
  const info = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[raceId]) || {};
  ctx = ctx || {};
  const $ = function(id) { return document.getElementById(prefix + id); };
  const setText = function(id, val) { const el = $(id); if (el) el.textContent = val; };
  const showRow = function(id, on) { const el = $(id); if (el) el.style.display = on ? '' : 'none'; };

  const hero = $('Hero');
  if (hero) hero.style.setProperty('--wt-color', info.color || '#e10600');

  setText('Round', 'Round ' + String(ctx.roundNum || roundNum || '').padStart(2, '0'));
  setText('GpName', info.gp || (countryName + ' GP'));
  setText('CircuitName', info.circuit || '');
  setText('Dates', formatWeekendRangeLong(ctx.start, ctx.end));

  setText('Length', info.lengthKm || '');
  setText('Laps', info.laps != null ? String(info.laps) : '');
  setText('Turns', info.turns != null ? String(info.turns) : '');
  setText('Speed', info.topSpeed || '');
  setText('Elev', info.elevation || '');
  showRow('LengthRow', !!info.lengthKm);
  showRow('LapsRow', info.laps != null);
  showRow('TurnsRow', info.turns != null);
  showRow('SpeedRow', !!info.topSpeed);
  showRow('ElevRow', !!info.elevation);

  const img = $('Track3d');
  if (img) {
    img.style.display = info.model3d ? '' : 'none';
    if (info.model3d) { img.src = info.model3d; img.alt = info.circuit || countryName; }
  }

  // โพเดียม: ใช้ข้อมูลชุดเดียวกับการ์ดหน้า Schedule (แสดงเฉพาะสนามที่แข่งจบแล้ว)
  const podiumEl = $('Podium');
  const podiumRound = ctx.podiumRound || roundNum;
  if (podiumEl) {
    podiumEl.innerHTML = buildSchedulePodiumHtml(podiumRound);
    loadSchedulePodiums().then(function() {
      if (!isStillCurrent || isStillCurrent()) podiumEl.innerHTML = buildSchedulePodiumHtml(podiumRound);
    }).catch(function() {});
  }
}

function renderScheduleCardsDOM(openF1Meetings, jolpicaRaces) {
  const container = document.getElementById('scheduleListContainer');
  if (!container || !globalRaces || globalRaces.length === 0) return;

  const now = new Date();
  let nextRaceId = null;

  const weekendRaces = globalRaces.filter(function(r) { return r.id.includes('-MAIN') || r.type === 'Main'; });

  const activeOrUpcoming = weekendRaces.filter(function(r) {
    if (String(r.status || '').toUpperCase() === 'CALCULATED') return false;
    const dl = r.deadline ? (typeof parseThaiDeadline === 'function' ? parseThaiDeadline(r.deadline) : new Date(r.deadline)) : null;
    if (!dl || isNaN(dl.getTime())) return false;
    const addDaysToSun = dl.getDay() === 6 ? 1 : (dl.getDay() === 5 ? 2 : 0);
    const endOfSunday = new Date(dl.getFullYear(), dl.getMonth(), dl.getDate() + addDaysToSun, 23, 59, 59, 999);
    const postRaceBuffer = new Date(dl.getTime() + 5 * 3600 * 1000);
    const weekendFinish = postRaceBuffer > endOfSunday ? postRaceBuffer : endOfSunday;
    return now <= weekendFinish;
  });
  if (activeOrUpcoming.length > 0) nextRaceId = activeOrUpcoming[0].id;

  const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  let html = '';

  weekendRaces.forEach(function(race, index) {
    const isNext = race.id === nextRaceId;
    const roundNum = String(index + 1);

    const cleanRaceName = String(race.name || '')
      .replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '')
      .trim();

    const apiMatch = matchRaceByNameOrRound(cleanRaceName, roundNum, openF1Meetings, function(m) { return m.meeting_name; });
    const jolMatch = matchRaceByNameOrRound(cleanRaceName, roundNum, jolpicaRaces, function(j) { return j.raceName + ' ' + (j.Circuit?.Location?.locality || '') + ' ' + (j.Circuit?.Location?.country || ''); });

    const officialName = (apiMatch && apiMatch.meeting_official_name)
      ? apiMatch.meeting_official_name
      : (jolMatch && jolMatch.raceName ? ('FORMULA 1 ' + jolMatch.raceName.toUpperCase() + ' ' + APP_SEASON) : (race.type === 'Sprint' ? 'FORMULA 1 SPRINT WEEKEND ' + APP_SEASON : 'FORMULA 1 GRAND PRIX ' + APP_SEASON));

    const shortCountryName = (apiMatch && apiMatch.meeting_name)
      ? apiMatch.meeting_name.replace(/\s*\(\s*main(?:\s*gp|\s*race)?\s*\)/gi, '').trim()
      : cleanRaceName;

    let flagCode = "un";
    Object.keys(COUNTRY_FLAGS).forEach(function(key) {
      if (shortCountryName.toLowerCase().includes(key) || cleanRaceName.toLowerCase().includes(key)) flagCode = COUNTRY_FLAGS[key];
    });
    const flagImgHtml = '<img src="https://flagcdn.com/w40/' + flagCode + '.png" class="sch-flag" alt="' + escapeHtml(shortCountryName) + '">';

    let dateDisplay = "TBC";
    let startObj = null;
    let endObj = null;

    if (apiMatch && apiMatch.date_start) {
      startObj = new Date(apiMatch.date_start);
      endObj = new Date(startObj);
      endObj.setDate(startObj.getDate() + 2);
    } else if (jolMatch && jolMatch.date) {
      endObj = new Date(jolMatch.date + 'T' + (jolMatch.time || '14:00:00Z'));
      startObj = jolMatch.FirstPractice?.date ? new Date(jolMatch.FirstPractice.date + 'T12:00:00Z') : new Date(endObj.getTime() - 2 * 86400000);
    } else if (race.deadline) {
      endObj = typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : new Date(race.deadline);
      if (endObj && !isNaN(endObj.getTime())) {
        startObj = new Date(endObj);
        startObj.setDate(endObj.getDate() - 2);
      }
    }

    if (startObj && endObj && !isNaN(startObj.getTime()) && !isNaN(endObj.getTime())) {
      if (startObj.getMonth() === endObj.getMonth()) {
        dateDisplay = String(startObj.getDate()).padStart(2, '0') + ' - ' + String(endObj.getDate()).padStart(2, '0') + ' ' + monthNames[endObj.getMonth()];
      } else {
        dateDisplay = String(startObj.getDate()).padStart(2, '0') + ' ' + monthNames[startObj.getMonth()] + ' - ' + String(endObj.getDate()).padStart(2, '0') + ' ' + monthNames[endObj.getMonth()];
      }
    }

    const podiumRound = (jolMatch && jolMatch.round) ? String(jolMatch.round) : roundNum;
    // จำข้อมูลของการ์ดไว้ให้หน้าต่างรายละเอียดสนามใช้ (เลขรอบ, ช่วงวันที่, รอบของผลแข่ง)
    scheduleCardContext[race.id] = { roundNum: roundNum, podiumRound: podiumRound, start: startObj, end: endObj };
    const cardTrackImgSrc = (typeof CARD_TRACK_IMAGES !== 'undefined' && CARD_TRACK_IMAGES[race.id]) ? CARD_TRACK_IMAGES[race.id] : '';
    const modalTrackImgSrc = (typeof MODAL_TRACK_IMAGES !== 'undefined' && MODAL_TRACK_IMAGES[race.id]) ? MODAL_TRACK_IMAGES[race.id] : ((race.media && race.media.trackLayoutImg) ? getDriveDirectLink(race.media.trackLayoutImg) : '');

    let coverImgSrc = 'assets/ui/default-cover.webp';
    if (typeof SCHEDULE_COVER_IMAGES !== 'undefined' && SCHEDULE_COVER_IMAGES[race.id]) {
      coverImgSrc = SCHEDULE_COVER_IMAGES[race.id];
    } else if (race.media && race.media.schedulePosterImg) {
      coverImgSrc = getDriveDirectLink(race.media.schedulePosterImg);
    } else if (race.media && race.media.trackImg) {
      coverImgSrc = getDriveDirectLink(race.media.trackImg);
    }

    const clickAction = 'onclick="openWeekendTimetable(\'' +
      race.id + '\', \'' +
      shortCountryName.replace(/'/g, "\\'") + '\', \'' +
      officialName.replace(/'/g, "\\'") + '\', \'' +
      flagCode + '\', \'' +
      coverImgSrc + '\', \'' +
      modalTrackImgSrc + '\', \'' +
      (apiMatch ? apiMatch.meeting_key : '') + '\', \'' +
      roundNum + '\')"';

    if (isNext) {
      let isLiveWeekend = false;
      const dlObj = race.deadline ? (typeof parseThaiDeadline === 'function' ? parseThaiDeadline(race.deadline) : new Date(race.deadline)) : null;
      let wkStart = startObj ? new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate(), 0, 0, 0, 0) : null;
      let wkEnd = endObj ? new Date(endObj.getFullYear(), endObj.getMonth(), endObj.getDate(), 23, 59, 59, 999) : null;
      if (dlObj && !isNaN(dlObj.getTime())) {
        const postRace = new Date(dlObj.getTime() + 5 * 3600 * 1000);
        if (!wkEnd || postRace > wkEnd) wkEnd = postRace;
      }
      if (wkStart && wkEnd && now >= wkStart && now <= wkEnd) isLiveWeekend = true;

      const badgeLabel = isLiveWeekend ? 'LIVE' : 'NEXT';
      const badgeStyle = isLiveWeekend
        ? 'background: linear-gradient(135deg, #0088ff 0%, #00c6ff 100%); box-shadow: 0 0 12px rgba(0, 198, 255, 0.6);'
        : 'background-color: #e10600;';

      html += `
        <div class="card border-0 rounded-4 overflow-hidden position-relative shadow-lg" ${clickAction} style="margin-bottom: 6px; min-height: 220px; cursor: pointer;">
          <img src="${coverImgSrc}" class="position-absolute w-100 h-100" style="object-fit: cover; object-position: center; opacity: 1;" alt="${shortCountryName}" decoding="async">
          <div class="position-absolute w-100 h-100 z-1" style="background: linear-gradient(180deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.2) 40%, transparent 60%, rgba(0,0,0,0.9) 100%); pointer-events: none;"></div>
          <div class="position-absolute top-0 end-0 z-3 m-3">
            <span class="badge text-white px-3 py-2 shadow" style="${badgeStyle} font-size: 0.85rem; font-weight: 800; letter-spacing: 1.5px; border-radius: 6px;">${badgeLabel}</span>
          </div>
          <div class="position-absolute top-0 start-0 p-3 z-2 w-75">
            <div class="d-flex align-items-center gap-2 mb-1">
              ${flagImgHtml}
              <span class="text-white fw-bold small" style="letter-spacing: 1px; text-transform: uppercase;">ROUND ${roundNum}</span>
            </div>
            <h3 class="text-white fw-bold f1-font mb-0 mt-1" style="text-shadow: 0 2px 8px rgba(0,0,0,0.9); line-height: 1.1; letter-spacing: 0.5px;">${shortCountryName}</h3>
          </div>
          <div class="position-absolute bottom-0 start-0 p-3 z-2 w-100">
            <div class="text-white fw-bold f1-font" style="font-size: 1.1rem; letter-spacing: 1px; text-shadow: 0 2px 8px rgba(0,0,0,0.9);">${dateDisplay}</div>
          </div>
        </div>
      `;
    } else {
      const info = (typeof CIRCUIT_INFO !== 'undefined' && CIRCUIT_INFO[race.id]) ? CIRCUIT_INFO[race.id] : null;
      const accent = (info && info.color) || '#e10600';
      const isDone = String(race.status || '').toUpperCase() === 'CALCULATED';
      const trackVisual = (info && info.model3d)
        ? `<img src="${info.model3d}" class="sch2-track" alt="" loading="lazy" decoding="async">`
        : (cardTrackImgSrc ? `<img src="${cardTrackImgSrc}" class="sch2-track sch2-track-flat" alt="" loading="lazy" decoding="async">` : '');
      const statsLine = info
        ? `<div class="sch2-stats">${escapeHtml(info.lengthKm)} KM <span>•</span> ${escapeHtml(String(info.laps))} LAPS</div>`
        : '';
      html += `
        <div class="card border-0 sch2-card${isDone ? ' is-done' : ''}" ${clickAction} style="--sch-color: ${accent};">
          <div class="sch2-round-bg">${roundNum.padStart(2, '0')}</div>
          ${trackVisual}
          <div class="sch2-body">
            <div class="sch2-round">ROUND ${roundNum.padStart(2, '0')}${isDone ? '<span class="sch2-done"><i class="fa-solid fa-flag-checkered"></i> FINISHED</span>' : ''}</div>
            <div class="sch2-title">${flagImgHtml}<span>${escapeHtml(shortCountryName)}</span></div>
            <div class="sch2-circuit">${escapeHtml(info ? info.circuit : officialName)}</div>
            <div class="sch-podium" data-round="${podiumRound}">${buildSchedulePodiumHtml(podiumRound)}</div>
            <div class="sch2-bottom">
              <div class="sch2-date">${dateDisplay}</div>
              ${statsLine}
            </div>
          </div>
        </div>
      `;
    }
  });

  container.innerHTML = html;
}

async function renderScheduleTab() {
  const container = document.getElementById('scheduleListContainer');
  if (!container || !globalRaces || globalRaces.length === 0) return;

  // ⚡ ขั้นที่ 1: วาดการ์ดปฏิทินทั้ง 23 สนามขึ้นหน้าจอทันทีใน 0.00 วินาที โดยไม่ต้องรอ API!
  const cachedMeetings = getCachedOpenF1MeetingsSync();
  const cachedJolpica = jolpicaSeasonScheduleCache || (function() {
    try { return JSON.parse(localStorage.getItem('f1_jolpica_schedule_' + APP_SEASON + '_v1') || 'null')?.races || []; } catch (e) { return []; }
  })();
  renderScheduleCardsDOM(cachedMeetings, cachedJolpica);

  // โหลดผล 3 อันดับแรกของสนามที่แข่งจบแล้วเบื้องหลัง แล้วเติมลงการ์ด
  loadSchedulePodiums().then(fillSchedulePodiums).catch(function() {});

  // ⚡ ขั้นที่ 2: โหลดตารางเต็มฤดูกาลเบื้องหลัง (ถ้าเพิ่งโหลดครั้งแรก) แล้วอัปเดตวัน/เวลาให้คมกริบโดยไม่หน่วงจอ!
  const [freshJolpica, freshMeetings] = await Promise.all([
    loadJolpica2026FullSchedule(),
    cachedMeetings.length > 0
      ? Promise.resolve(cachedMeetings)
      : fetchOpenF1Cached('https://api.openf1.org/v1/meetings?year=' + APP_SEASON, 3600000).then(function(m) {
          if (Array.isArray(m) && m.length > 0) {
            try {
              sessionStorage.setItem('openF1_meetings_' + APP_SEASON, JSON.stringify(m));
              localStorage.setItem('openF1_meetings_' + APP_SEASON + '_perm', JSON.stringify(m));
            } catch (e) {}
          }
          return m;
        }).catch(function() { return cachedMeetings; })
  ]);

  if ((freshJolpica && freshJolpica.length > cachedJolpica.length) || (freshMeetings && freshMeetings.length > cachedMeetings.length)) {
    renderScheduleCardsDOM(freshMeetings || [], freshJolpica || []);
    fillSchedulePodiums();
  }
}

async function openWeekendTimetable(raceId, countryName, officialName, flagCode, bgImgSrc, trackImgSrc, meetingKey, roundNum) {
  triggerHaptic();
  currentViewingRaceId = raceId;

  fillWeekendHero(raceId, countryName, roundNum);

  const tlContainer = document.getElementById('wtTimelineContainer');
  tlContainer.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin text-danger fs-3 mb-2"></i><div class="small text-secondary">LOADING SESSIONS...</div></div>';

  if (!weekendTimetableModalInstance) {
    weekendTimetableModalInstance = new bootstrap.Modal(document.getElementById('weekendTimetableModal'));
  }
  weekendTimetableModalInstance.show();
  const wtModalEl = document.getElementById('weekendTimetableModal');
  if (wtModalEl) wtModalEl.scrollTop = 0;

  const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  let sessionsList = [];

  // 1. เช็กแคชถาวรของเซสชันสนามนี้ใน localStorage ก่อน (เผื่อจำไว้ตั้งแต่ก่อนถ่ายทอดสด)
  const localCacheKey = 'f1_wt_sessions_' + APP_SEASON + '_' + (meetingKey || raceId);
  try {
    const saved = JSON.parse(localStorage.getItem(localCacheKey) || 'null');
    if (saved && Array.isArray(saved.data) && saved.data.length > 0) {
      sessionsList = saved.data;
    }
  } catch (e) {}

  // 2. ถ้ายังไม่มีแคช ลองดึงจาก OpenF1 (หากกำลังถ่ายทอดสดและโดนบล็อก 401 จะข้ามไปข้อ 3 ทันทีโดยไม่พัง!)
  if (sessionsList.length === 0 && meetingKey) {
    try {
      const apiSessions = await fetchOpenF1Cached(`https://api.openf1.org/v1/sessions?meeting_key=${meetingKey}`, 1800000);
      if (Array.isArray(apiSessions) && apiSessions.length > 0) {
        sessionsList = apiSessions;
        try { localStorage.setItem(localCacheKey, JSON.stringify({ timestamp: Date.now(), data: apiSessions })); } catch (e) {}
      }
    } catch (e) {
      console.warn('OpenF1 live-lock fallback to Jolpica:', e.message);
    }
  }

  // 3. 🛡️ LIVE-SAFE FALLBACK: ดึงวันและเวลาทุกเซสชันจาก Jolpica 2026 Schedule (ทำงานได้ 100% แม้ระหว่างถ่ายทอดสด หรือสนามอนาคตปลายปี!)
  if (sessionsList.length === 0) {
    const jolRaces = await loadJolpica2026FullSchedule();
    const inferredRound = roundNum || String((raceId.match(/R(\d+)/i) || [])[1] || '').replace(/^0+/, '');
    const jRace = matchRaceByNameOrRound(countryName, inferredRound, jolRaces, function(j) {
      return j.raceName + ' ' + (j.Circuit?.Location?.locality || '') + ' ' + (j.Circuit?.Location?.country || '');
    });

    if (jRace) {
      const addSlot = function(name, obj) {
        if (!obj || !obj.date) return;
        const iso = obj.date + 'T' + (obj.time || '14:00:00Z');
        sessionsList.push({ session_name: name, date_start: iso, session_key: '' });
      };
      addSlot('Practice 1', jRace.FirstPractice);
      addSlot('Practice 2', jRace.SecondPractice);
      addSlot('Practice 3', jRace.ThirdPractice);
      addSlot('Sprint Qualifying', jRace.SprintQualifying || jRace.SprintShootout);
      addSlot('Sprint', jRace.Sprint);
      addSlot('Qualifying', jRace.Qualifying);
      addSlot('Race', { date: jRace.date, time: jRace.time });
    }
  }

  if (sessionsList.length === 0) {
    tlContainer.innerHTML = '<div class="text-secondary small text-center py-3">ตารางเวลายังไม่ถูกประกาศอย่างเป็นทางการ</div>';
    return;
  }

  sessionsList.sort(function(a, b) { return new Date(a.date_start) - new Date(b.date_start); });

  const now = new Date();
  let timelineHtml = '';

  sessionsList.forEach(function(s) {
    const dt = new Date(s.date_start);
    if (isNaN(dt.getTime())) return;

    const dayStr = `${days[dt.getDay()].substring(0,3)} ${String(dt.getDate()).padStart(2,'0')} ${dt.toLocaleString('en-US', {month: 'short'}).toUpperCase()}`;
    const timeStr = `${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;

    const lowerName = String(s.session_name || '').toLowerCase();
    let typeClass = '';
    if (lowerName === 'race' || lowerName === 'sprint') typeClass = 'tl-race';
    else if (lowerName.includes('qualifying')) typeClass = 'tl-quali';

        const endEst = new Date(dt.getTime() + 2 * 3600000);
    const isLiveNow = now >= dt && now <= endEst;
    const isStarted = dt <= now;
    const hasOpenF1Key = !!s.session_key;

    // ตรวจสอบว่าเป็นเซสชันที่ Jolpica มีผลการแข่งขันรองรับหรือไม่ (Qualifying, Sprint, Race)
    const isJolpicaSupported = (lowerName === 'qualifying' || lowerName === 'sprint' || lowerName === 'race');
    const inferredRoundStr = String(roundNum || (raceId.match(/R(\d+)/i) || [])[1] || '').replace(/^0+/, '');
    const canExpand = isStarted && (hasOpenF1Key || (isJolpicaSupported && inferredRoundStr));

    const livePill = isLiveNow
      ? '<span class="badge ms-2 px-2 py-1" style="background:#e10600; font-size:0.62rem; letter-spacing:1px; animation:hudBlink 1.2s infinite;">● LIVE</span>'
      : '';

    const safeSessionType = lowerName.replace(/'/g, "\\'");
    const clickAttr = canExpand
      ? `onclick="toggleSessionResults('${s.session_key || ''}', this, '${inferredRoundStr}', '${safeSessionType}')" style="cursor: pointer;"`
      : ``;
    const iconHtml = canExpand
      ? `<i class="fa-solid fa-chevron-down ms-2 text-info" style="font-size: 0.8rem;"></i>`
      : ``;

    timelineHtml += `
      <div class="tl-item ${typeClass}" ${clickAttr}>
        <div class="tl-day">${dayStr}</div>
        <div class="tl-content" style="width: 100%; display: flex; flex-direction: column; align-items: stretch;">
          <div class="d-flex justify-content-between align-items-center w-100">
            <div class="tl-session">${escapeHtml(String(s.session_name || '').toUpperCase())}${livePill} ${iconHtml}</div>
            <div class="tl-time"><i class="fa-regular fa-clock me-1"></i>${timeStr}</div>
          </div>
          <div class="session-results-container mt-3" style="display: none; width: 100%; background: rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 12px; margin-left: 0; box-sizing: border-box;"></div>
        </div>
      </div>
    `;
  });

  tlContainer.innerHTML = timelineHtml;
}

// ฟังก์ชันปุ่มลัด: ปิดตารางเวลา แล้วพาวาร์ปไปแท็บ Telemetry เพื่อดู Archive สนามนั้น
function jumpToArchiveFromSchedule() {
  triggerHaptic();
  weekendTimetableModalInstance.hide();
  
  // รอ Modal ปิดสนิทก่อนสลับแท็บ
  setTimeout(() => {
    // 1. ตั้งสนามที่กดมาเป็น Race Context ก่อน แล้วสลับไปหน้า Telemetry (Archive จะโหลดสนามนี้ให้เอง)
    if (currentViewingRaceId) setRaceContext(currentViewingRaceId);
    const telemetryTabBtn = document.querySelectorAll('.f1-nav-link')[2];
    showTab('tab-center', telemetryTabBtn);

    // 3. เลื่อนหน้าจอลงไปที่ส่วน Archive
    const archiveHeader = document.getElementById('content2025');
    if (archiveHeader) archiveHeader.scrollIntoView({ behavior: 'smooth', block: 'center' });

  }, 300);
}
// ==========================================
// 📊 ฟังก์ชันกางดูผลรายเซสชัน (OpenF1 Primary + Jolpica Live-Safe Fallback)
// ==========================================
async function loadJolpicaSessionResultsFallback(roundStr, sessionType, targetContainer) {
  if (!roundStr || !targetContainer) return false;

  const sType = String(sessionType || '').toLowerCase();
  let endpoint = '';
  if (sType === 'qualifying') endpoint = 'qualifying';
  else if (sType === 'sprint') endpoint = 'sprint';
  else if (sType === 'race') endpoint = 'results';
  else return false;

  targetContainer.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin text-danger fs-4 mb-2"></i><div class="text-secondary small f1-font">LOADING OFFICIAL FIA CLASSIFICATION...</div></div>';

  try {
    const cacheKey = 'f1_jolpica_sec_' + roundStr + '_' + endpoint;
    let raceObj = null;

    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && cached.timestamp && (Date.now() - cached.timestamp < 600000)) {
        raceObj = cached.data;
      }
    } catch (e) {}

    if (!raceObj) {
      const controller = new AbortController();
      const tid = setTimeout(function() { controller.abort(); }, 5000);
      const resp = await fetch(`https://api.jolpi.ca/ergast/f1/${APP_SEASON}/${roundStr}/${endpoint}.json?limit=30`, { signal: controller.signal }).finally(function() { clearTimeout(tid); });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const json = await resp.json();
      const races = json?.MRData?.RaceTable?.Races || [];
      if (races.length > 0) {
        raceObj = races[0];
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: raceObj })); } catch (e) {}
      }
    }

    const rawList = endpoint === 'qualifying'
      ? (raceObj?.QualifyingResults || [])
      : (endpoint === 'sprint' ? (raceObj?.SprintResults || []) : (raceObj?.Results || []));

    if (!Array.isArray(rawList) || rawList.length === 0) {
      targetContainer.innerHTML = '<div class="text-center text-secondary small py-3">เซสชันนี้กำลังแข่งขัน หรือกำลังรอประกาศผลอย่างเป็นทางการจาก FIA</div>';
      return true;
    }

    const rowsHtml = rawList.map(function(item, idx) {
      const fullName = (typeof mapErgastDriverToApp === 'function')
        ? mapErgastDriverToApp(item.Driver)
        : (((item.Driver?.givenName || '') + ' ' + (item.Driver?.familyName || '')).trim());

      const teamMapped = (typeof mapErgastTeamToApp === 'function')
        ? mapErgastTeamToApp(item.Constructor?.name, item.Constructor?.constructorId)
        : (item.Constructor?.name || 'F1');

      const info = (typeof DRIVER_INFO !== 'undefined' && DRIVER_INFO[fullName])
        ? DRIVER_INFO[fullName]
        : { team: teamMapped, color: (typeof TEAM_COLORS !== 'undefined' && TEAM_COLORS[teamMapped]) ? TEAM_COLORS[teamMapped] : '#888888', headshot: DEFAULT_DRIVER_IMG };

      const parts = fullName.split(' ');
      const shortName = parts.length > 1 ? (parts[0].charAt(0) + '. ' + parts.slice(1).join(' ')) : fullName;
      const headshotUrl = getDriveDirectLink(info.headshot || info.img || DEFAULT_DRIVER_IMG);

      const isFastestLap = String(item?.FastestLap?.rank || '') === '1';
      let timePillText = '-';

      if (endpoint === 'qualifying') {
        timePillText = item.Q3 || item.Q2 || item.Q1 || 'NO TIME';
      } else {
        const status = String(item.status || '');
        const posText = String(item.positionText || '');
        if (posText === 'D') timePillText = 'DSQ';
        else if (posText === 'W' || posText === 'N') timePillText = 'DNS';
        else if (posText === 'R' || (!status.startsWith('+') && status !== 'Finished' && !item.Time)) timePillText = 'DNF';
        else if (idx === 0) timePillText = item.Time?.time || (item.laps ? (item.laps + ' Laps') : 'WINNER');
        else if (item.Time?.time) timePillText = item.Time.time;
        else if (status.startsWith('+')) timePillText = status;
      }

      return `
        <div class="f1-standings-row">
          <div class="col-pos" style="width: 12%;">${escapeHtml(item.position || String(idx + 1))}</div>
          <div class="col-driver" style="width: 53%;">
            <img src="${headshotUrl}" class="driver-headshot" alt="${escapeHtml(shortName)}" loading="lazy" onerror="this.src='${DEFAULT_DRIVER_IMG}'">
            <div class="driver-info">
              <div class="driver-name text-white">${escapeHtml(shortName)} ${isFastestLap ? '<i class="fa-solid fa-stopwatch text-purple ms-1" title="Fastest Lap"></i>' : ''}</div>
              <div class="team-name m-0" style="color: ${info.color};">${escapeHtml(info.standingsTeam || info.team || teamMapped)}</div>
            </div>
          </div>
          <div class="col-pts text-end" style="width: 35%; font-family: 'Share Tech Mono', monospace; font-size: 0.85rem;">
            <span class="f1-time-pill ${idx === 0 ? 'winner-pill' : ''}">${escapeHtml(timePillText)}</span>
          </div>
        </div>
      `;
    }).join('');

    targetContainer.innerHTML = rowsHtml;
    return true;
  } catch (err) {
    targetContainer.innerHTML = '<div class="text-center text-secondary small py-3">ยังไม่มีข้อมูลผลการแข่งขันในเซสชันนี้</div>';
    return false;
  }
}

async function toggleSessionResults(sessionKey, element, roundStr, sessionType) {
  triggerHaptic();
  if (element.style.opacity === '0.6') return;

  const resultContainer = element.querySelector('.session-results-container');
  const icon = element.querySelector('.tl-session i.fa-chevron-down, .tl-session i.fa-chevron-up');
  if (!resultContainer) return;

  // 1. หุบกล่องกลับหากเปิดอยู่
  if (resultContainer.style.display === 'block') {
    resultContainer.style.display = 'none';
    if (icon) { icon.classList.remove('fa-chevron-up'); icon.classList.add('fa-chevron-down'); }
    return;
  }

  // 2. กางกล่องออก (บังคับหยุด Event ไม่ให้ตีซ้อนกับแถวแม่)
  resultContainer.onclick = function(ev) { ev.stopPropagation(); };
  resultContainer.style.display = 'block';
  if (icon) { icon.classList.remove('fa-chevron-down'); icon.classList.add('fa-chevron-up'); }

  if (resultContainer.dataset.loadedOk === '1') return;

  // 3. หากมี sessionKey ของ OpenF1 ให้ลองดึง OpenF1 ก่อน แต่ถ้าติดล็อกถ่ายทอดสด (401/Error) สลับเข้า Jolpica อัตโนมัติทันที!
  const sTypeLower = String(sessionType || '').toLowerCase();
  const canUseJolpica = (sTypeLower === 'qualifying' || sTypeLower === 'sprint' || sTypeLower === 'race') && !!roundStr;

  if (sessionKey && typeof loadResultsSessionData === 'function') {
    await loadResultsSessionData(sessionKey, null, resultContainer, true);
    const hasOpenF1Error = resultContainer.innerHTML.includes('พบปัญหาในการดึงข้อมูล') || resultContainer.innerHTML.includes('ไม่มีข้อมูลเวลา');
    if (hasOpenF1Error && canUseJolpica) {
      await loadJolpicaSessionResultsFallback(roundStr, sTypeLower, resultContainer);
    }
    resultContainer.dataset.loadedOk = '1';
  } else if (canUseJolpica) {
    await loadJolpicaSessionResultsFallback(roundStr, sTypeLower, resultContainer);
    resultContainer.dataset.loadedOk = '1';
  } else {
    resultContainer.innerHTML = '<div class="text-center text-secondary small py-3">ผลรอบซ้อมจะพร้อมแสดงผลหลังสิ้นสุดการถ่ายทอดสด</div>';
  }
}
