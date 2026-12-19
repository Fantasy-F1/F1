// ====================================================================
// 🏎️ F1 PREDICTION SYSTEM - API EDITION FOR GITHUB PAGES (PRODUCTION v2.1)
// ====================================================================

const SCORING_CONFIG = { EXACT_POS_POINTS: 2, FASTEST_LAP_POINTS: 1 };
const JOLPICA_BASE_URL = "https://api.jolpi.ca/ergast/f1";
const CACHE_KEY = "F1_INIT_DATA_V2";

// =========================================================
// ⚙️ INITIAL SETUP (รันฟังก์ชันนี้ 1 ครั้งใน Apps Script Editor เพื่อตั้งค่ารหัสลับ)
// =========================================================
function setupSystemSecrets() {
  const props = PropertiesService.getScriptProperties();
  // 🔐 ตั้ง Admin PIN เองใน Project Settings → Script Properties (ชื่อ AdminPIN) ห้ามใช้ 1234
  if (!props.getProperty('AdminPIN')) {
    Logger.log("⚠️ ยังไม่ได้ตั้ง AdminPIN ใน Script Properties: แผงแอดมินจะใช้งานไม่ได้จนกว่าจะตั้ง");
  }
  // ใส่คีย์แค่บรรทัดนี้บรรทัดเดียวเท่านั้น
  const NEW_GROQ_KEY = "";

  if (NEW_GROQ_KEY) {
    props.setProperty('GROQ_API_KEY', NEW_GROQ_KEY.trim());
    Logger.log("✅ บันทึก GROQ_API_KEY ลงระบบสำเร็จแล้ว!");
  }
}

// =========================================================
// 🌐 HTTP ROUTERS (GET & POST)
// =========================================================
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'getStats') {
    return jsonResponse(fetchDriverStatsObj());
  }
  return jsonResponse(getCachedInitData());
}

function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const req = JSON.parse(rawBody);
    const action = req.action;
    let result = {};

    switch (action) {
      case "getInitData":
        result = getCachedInitData();
        break;
            case "getStats":
        result = fetchDriverStatsObj();
        break;
      case "getF1OfficialStandings":
        result = getF1OfficialStandingsServer();
        break;
      case "registerPlayer":
        result = registerPlayer(req.playerName, req.teamName, req.pin);
        break;
      case "loginPlayer":
        result = loginPlayer(req.playerName, req.pin);
        break;
      case "getUserSavedPrediction":
        result = getUserSavedPrediction(req.raceId, req.playerName, req.pin);
        break;
      case "submitPrediction":
        result = submitPrediction(req.data, req.pin);
        break;
      case "setDrsBoost":
        result = setDrsBoost(req.raceId, req.playerName, req.pin, !!req.on);
        break;
      case "getCommunityPredictions":
        result = getCommunityPredictions(req.raceId);
        break;
      case "getRaceBreakdown":
        result = getRaceBreakdown(req.raceId, req.playerName);
        break;
      case "getPlayerStats":
        result = getPlayerStats(req.playerName);
        break;
      case "getSeasonRecap":
        result = getSeasonRecap();
        break;
      case "adminVerifyPin":
        result = adminVerifyPin(req.pin);
        break;
      case "adminUpdateRaceSettings":
        result = adminUpdateRaceSettings(req.pin, req.raceId, req.newDeadline, req.newStatus);
        break;
            case "adminGetSubmissionStatus":
        result = adminGetSubmissionStatus(req.pin, req.raceId);
        break;
      case "adminExportPredictions":
        result = adminExportPredictions(req.pin, req.raceId);
        break;
      case "adminSaveTrackMediaLinks":
        result = adminSaveTrackMediaLinks(req.pin, req.data);
        break;
      case "adminFetchOfficialResults":
        result = adminFetchOfficialResults(req.pin, req.raceId);
        break;
      case "adminSyncOfficialSchedule":
        result = adminSyncOfficialSchedule(req.pin, req.seasonYear);
        break;
      case "saveResultAndCalculate":
        result = saveResultAndCalculate(req.pin, req.resultData);
        break;
      case "adminSetupNewSeasonCalendar":
        result = adminSetupNewSeasonCalendar(req.pin, req.seasonYear, req.fallback);
        break;
      case "askRaceEngineer":
        result = askRaceEngineer(req);
        break;
      default:
        result = { success: false, msg: "ไม่พบคำสั่ง API: " + action };
    }

    return jsonResponse(result);
  } catch (err) {
    console.error("doPost error:", err);
    return jsonResponse({
      success: false,
      msg: "เซิร์ฟเวอร์ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง"
    });
  }
}

// =========================================================
// 🛠️ HELPER UTILITIES
// =========================================================
function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeDriverStr(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function safeParse(str) {
  if (!str) return null;
  try { return JSON.parse(str); } catch (e) { return null; }
}

// =========================================================
// 🏁 SCORING ENGINE
// ฤดูกาล 2027 ขึ้นไป = Gap System (ทายใกล้ได้คะแนน) + DRS BOOST / ฤดูกาลก่อนหน้า = ระบบเดิม (เป๊ะ 2, FL 1)
// ดูฤดูกาลจากชีต Races ที่ใช้งานอยู่ (ปีที่เจอมากที่สุดในเวลาปิดรับ คอลัมน์ D) ไม่ใช่เวลาปิดรับของสนามเดียว
// (แอดมินเลื่อนเวลาปิดรับสนามหนึ่งไปปีก่อน เช่น ตอนเทส ก็ยังคิดคะแนนตามฤดูกาลของชีต)
// =========================================================
const GAP_SCORING_FROM_SEASON = 2027;
const GAP_RULES = {
  main:   { gap: [4, 2],    grandSlam: 5, fl: 2 }, // เป๊ะ 4 / คลาด 1 อันดับ 2 / คลาด 2 อันดับขึ้นไป 0
  sprint: { gap: [2, 1],    grandSlam: 2, fl: 0 }  // เป๊ะ 2 / คลาด 1 อันดับ 1
};

function raceSeasonOf_(deadlineVal) {
  const d = deadlineVal instanceof Date ? deadlineVal : (deadlineVal ? new Date(deadlineVal) : null);
  return (d && !isNaN(d.getTime())) ? d.getFullYear() : new Date().getFullYear();
}

// sheetSeason = ฤดูกาลของชีต Races (sheetSeasonFromRows_) · ไม่มี = ใช้ปีของเวลาปิดรับสนามนั้นแทน
function usesGapScoring_(deadlineVal, sheetSeason) {
  return (Number(sheetSeason) || raceSeasonOf_(deadlineVal)) >= GAP_SCORING_FROM_SEASON;
}

// ชีต Races ต้องมีอย่างน้อย 13 คอลัมน์ (L-M เก็บผล P5-P6 สำหรับ Gap System)
function ensureRaceColumns_(sheet) {
  if (sheet && sheet.getMaxColumns() < 13) sheet.insertColumnsAfter(sheet.getMaxColumns(), 13 - sheet.getMaxColumns());
}

// กุญแจเทียบชื่อนักแข่ง = นามสกุล (กันชื่อจาก API ไม่ตรงกับในแอป เช่น "Andrea Kimi Antonelli" กับ "Kimi Antonelli")
function driverKey_(name) {
  const parts = normalizeDriverStr(name).split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

// ผลจริงจากแถวชีต Races (G-J = P1-P4, K = FL, L-M = P5-P6) เป็นกุญแจนามสกุล
function actualsFromRaceRow_(r) {
  return {
    p1: driverKey_(r[6]), p2: driverKey_(r[7]),
    p3: driverKey_(r[8]), p4: driverKey_(r[9]),
    fl: driverKey_(r[10]),
    p5: driverKey_(r[11]), p6: driverKey_(r[12])
  };
}

// เปลี่ยนชื่อจาก API ให้ตรงกับชื่อที่ผู้เล่นใช้ทายในชีต (เทียบด้วยนามสกุล)
function toPickName_(name, pickNameByKey) {
  const k = driverKey_(name);
  return (k && pickNameByKey[k]) ? pickNameByKey[k] : (name || "");
}

// picks = [P1, P2, P3, P4] ตามที่ผู้เล่นทาย, actual = ผลจริงที่ normalize แล้ว
// drs = ใช้การ์ด DRS BOOST สนามนี้ (เฉพาะ Main ของ Gap System): คะแนน P1-P4 x2 (Grand Slam / FL ไม่คูณ)
function scorePrediction_(picks, fl, actual, isSprint, gapMode, drs) {
  const norm = picks.map(driverKey_);
  const flN = driverKey_(fl);
  const actualTop = [actual.p1, actual.p2, actual.p3, actual.p4];
  let exact = 0;
  norm.forEach((d, i) => { if (d && d === actualTop[i]) exact++; });

  if (!gapMode) {
    let legacy = exact * SCORING_CONFIG.EXACT_POS_POINTS;
    if (!isSprint && actual.fl && flN === actual.fl) legacy += SCORING_CONFIG.FASTEST_LAP_POINTS;
    return { score: legacy, exact: exact };
  }

  const rules = isSprint ? GAP_RULES.sprint : GAP_RULES.main;
  const posOf = {};
  [actual.p1, actual.p2, actual.p3, actual.p4, actual.p5, actual.p6].forEach((d, i) => {
    if (d && !posOf[d]) posOf[d] = i + 1;
  });
  // นักแข่งซ้ำหลายช่อง: นับเฉพาะช่องที่ได้คะแนนมากที่สุดช่องเดียว
  const bestByDriver = {};
  norm.forEach((d, i) => {
    if (!d || !posOf[d]) return;
    const pts = rules.gap[Math.abs(posOf[d] - (i + 1))] || 0;
    bestByDriver[d] = Math.max(bestByDriver[d] || 0, pts);
  });
  let score = Object.keys(bestByDriver).reduce((s, k) => s + bestByDriver[k], 0);
  const boosted = !!drs && !isSprint;
  if (boosted) score *= DRS_BOOST.multiplier;
  if (exact === 4) score += rules.grandSlam;
  if (!isSprint && rules.fl && actual.fl && flN === actual.fl) score += rules.fl;
  return { score: score, exact: exact, drs: boosted };
}

// =========================================================
// 🟢 DRS BOOST: การ์ดคูณ 2 คนละ 2 ใบต่อฤดูกาล (ครึ่งฤดูกาลละ 1 ใบ ตามจำนวนสนาม Main)
// เก็บที่ชีต Predictions คอลัมน์ J ("DRS" = ใช้การ์ดกับสนามนั้น) · ใช้ได้เฉพาะ Main ฤดูกาลที่ใช้ Gap System
// กด/ยกเลิกได้จนปิดรับคำทาย · คนอื่นเห็นหลังปิดรับ · ครึ่งแรกไม่ใช้ = การ์ดหมดอายุ
// =========================================================
const DRS_BOOST = { multiplier: 2, mark: "DRS" };
const PRED_COLS = 10; // A-J (J = DRS BOOST)

function ensurePredColumns_(sheet) {
  if (!sheet) return;
  if (sheet.getMaxColumns() < PRED_COLS) sheet.insertColumnsAfter(sheet.getMaxColumns(), PRED_COLS - sheet.getMaxColumns());
  if (!String(sheet.getRange(1, PRED_COLS).getValue() || "").trim()) sheet.getRange(1, PRED_COLS).setValue("DRS Boost");
}

function isDrsRow_(row) {
  return String((row && row[9]) || "").trim().toUpperCase() === DRS_BOOST.mark;
}

// สถานะการ์ดของผู้เล่นสำหรับสนาม raceId: ครึ่งไหน, ใช้กับสนามไหนไปแล้ว, สนามนี้ใช้ได้ไหม
// rData = ชีต Races ทั้งหมด (มีหัวตาราง), pData = ชีต Predictions แถวข้อมูล (ไม่มีหัว) อย่างน้อย 10 คอลัมน์
function drsInfo_(rData, pData, raceId, player) {
  const target = String(raceId || "").trim();
  let race = null;
  for (let i = 1; i < rData.length; i++) if (String(rData[i][0] || "").trim() === target) { race = rData[i]; break; }
  if (!race) return { allowed: false, reason: "ไม่พบสนาม" };
  const isSprint = String(race[2] || "").trim().toLowerCase() === "sprint";
  if (isSprint || !usesGapScoring_(race[3], sheetSeasonFromRows_(rData))) return { allowed: false, reason: isSprint ? "ใช้ได้เฉพาะ Main Race" : "เริ่มใช้ฤดูกาล " + GAP_SCORING_FROM_SEASON };

  // ทุกสนาม Main ในชีต Races คือฤดูกาลนี้ (ปีเก่าอยู่ในชีต Archive) · เรียงตามรอบ R01, R02, … (เลื่อนเวลาปิดรับไม่ทำให้ครึ่งฤดูกาลเพี้ยน)
  const roundNo = id => { const m = String(id).match(/^R(\d+)/i); return m ? Number(m[1]) : null; };
  const mains = [];
  for (let i = 1; i < rData.length; i++) {
    const r = rData[i];
    const id = String(r[0] || "").trim();
    if (!id || String(r[2] || "").trim().toLowerCase() === "sprint") continue;
    const t = r[3] ? new Date(r[3]).getTime() : 0;
    mains.push({ id: id, n: roundNo(id), t: isNaN(t) ? 0 : t });
  }
  mains.sort((a, b) => (a.n !== null && b.n !== null && a.n !== b.n) ? a.n - b.n : (a.t - b.t || (a.id < b.id ? -1 : 1)));
  const idx = mains.findIndex(m => m.id === target);
  const cut = Math.ceil(mains.length / 2);
  const half = idx < cut ? 1 : 2;
  const halfIds = half === 1 ? mains.slice(0, cut) : mains.slice(cut);
  const inHalf = {};
  halfIds.forEach(m => { inHalf[m.id] = true; });
  const first = halfIds.length ? (roundNo(halfIds[0].id) || (half === 1 ? 1 : cut + 1)) : null;
  const last = halfIds.length ? (roundNo(halfIds[halfIds.length - 1].id) || (half === 1 ? cut : mains.length)) : null;

  const who = String(player || "").trim().toLowerCase();
  let usedOn = "", active = false;
  const usedHalves = { 1: "", 2: "" };
  const halfOf = {};
  mains.forEach((m, k) => { halfOf[m.id] = k < cut ? 1 : 2; });
  (pData || []).forEach(row => {
    if (String(row[1] || "").trim().toLowerCase() !== who || !isDrsRow_(row)) return;
    const rid = String(row[2] || "").trim();
    if (rid === target) active = true;
    if (halfOf[rid]) usedHalves[halfOf[rid]] = usedHalves[halfOf[rid]] || rid;
    if (inHalf[rid] && rid !== target) usedOn = rid;
  });
  const left = [1, 2].filter(h => !usedHalves[h] && !(h === 1 && half === 2)).length;
  return {
    allowed: true, half: half, from: first, to: last, total: mains.length,
    active: active, usedOn: usedOn, available: active || !usedOn, cardsLeft: left,
    usedHalves: usedHalves
  };
}

function readPredRows_(predSheet) {
  if (!predSheet || predSheet.getLastRow() <= 1) return [];
  const cols = Math.min(PRED_COLS, predSheet.getMaxColumns());
  const v = predSheet.getRange(2, 1, predSheet.getLastRow() - 1, cols).getValues();
  return cols < PRED_COLS ? v.map(r => r.concat(new Array(PRED_COLS - cols).fill(""))) : v;
}

// กด/ยกเลิก DRS BOOST ของสนามที่ยังเปิดรับ (ต้องส่งโพยสนามนั้นก่อน)
function setDrsBoost(raceId, playerName, pin, on) {
  if (!raceId || !playerName) return { success: false, msg: "ข้อมูลไม่ครบ" };
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const auth = verifyPlayerPin(ss, playerName, pin);
    if (!auth.valid) return { success: false, msg: auth.msg };
    const who = auth.canonicalName;
    const lockInfo = getRaceLockInfo_(ss, raceId);
    if (!lockInfo.found) return { success: false, msg: "ไม่พบสนาม" };
    if (lockInfo.locked) return { success: false, msg: "ปิดรับคำทายแล้ว เปลี่ยน DRS ไม่ได้ (Parc Fermé)" };

    const predSheet = ss.getSheetByName("Predictions");
    ensurePredColumns_(predSheet);
    const rData = ss.getSheetByName("Races").getDataRange().getValues();
    const pData = readPredRows_(predSheet);
    const info = drsInfo_(rData, pData, raceId, who);
    if (!info.allowed) return { success: false, msg: "DRS BOOST " + info.reason, drs: info };
    if (on && !info.available) return { success: false, msg: "การ์ดครึ่งนี้ใช้กับสนาม " + info.usedOn + " ไปแล้ว", drs: info };

    let rowIdx = -1;
    for (let i = pData.length - 1; i >= 0; i--) {
      if (String(pData[i][1] || "").trim().toLowerCase() === who.toLowerCase() && String(pData[i][2] || "").trim() === String(raceId).trim()) { rowIdx = i; break; }
    }
    if (rowIdx === -1) return { success: false, msg: "ส่งคำทายสนามนี้ก่อน แล้วค่อยเปิด DRS", drs: info };

    predSheet.getRange(rowIdx + 2, PRED_COLS).setValue(on ? DRS_BOOST.mark : "");
    pData[rowIdx][9] = on ? DRS_BOOST.mark : "";
    clearF1ServerCache();
    return { success: true, msg: on ? "เปิด DRS BOOST แล้ว! คะแนน P1–P4 สนามนี้ x2" : "ยกเลิก DRS BOOST แล้ว", drs: drsInfo_(rData, pData, raceId, who) };
  } catch (err) {
    return { success: false, msg: "ระบบไม่ว่าง กรุณาลองใหม่อีกครั้ง" };
  } finally {
    lock.releaseLock();
  }
}

// ชนะประจำสนาม: คนที่ได้คะแนนสูงสุดของสนาม (มากกว่า 0) ได้ 1 ครั้ง ถ้าเท่ากันได้ทุกคน
function weeklyWinsFrom_(scoresByRace) {
  const wins = {};
  Object.keys(scoresByRace).forEach(rid => {
    const m = scoresByRace[rid];
    const vals = Object.keys(m).map(k => m[k]);
    if (!vals.length) return;
    const top = Math.max.apply(null, vals);
    if (!(top > 0)) return;
    Object.keys(m).forEach(p => { if (m[p] === top) wins[p] = (wins[p] || 0) + 1; });
  });
  return wins;
}

// เรียงอันดับ: คะแนนรวม → ถูกเป๊ะบ่อยกว่า → ชนะประจำสนามบ่อยกว่า → ถ้ายังเท่ากันให้อันดับร่วม
function rankPlayers_(names, totals, exactHits, weeklyWins) {
  const key = n => [totals[n] || 0, exactHits[n] || 0, weeklyWins[n] || 0];
  const sorted = names.slice().sort((a, b) => {
    const ka = key(a), kb = key(b);
    for (let i = 0; i < 3; i++) if (kb[i] !== ka[i]) return kb[i] - ka[i];
    return a.localeCompare(b);
  });
  const ranks = {};
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    ranks[n] = (prev && key(prev).join() === key(n).join()) ? ranks[prev] : i + 1;
  });
  return { sorted: sorted, ranks: ranks };
}
// =========================================================
// 🔐 PARC FERMÉ SEALED ENVELOPE (เข้ารหัสชื่อนักแข่งใน Google Sheets จนกว่าจะหมดเวลา)
// =========================================================
function getParcFermeSecretKey_() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('PARC_FERME_CIPHER_KEY');
  if (!key) {
    // สุ่มกุญแจลับ 32 ตัวอักษรเก็บซ่อนไว้ในระบบอัตโนมัติ (ไม่แสดงในโค้ดและไม่แสดงในชีต)
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('PARC_FERME_CIPHER_KEY', key);
  }
  return key;
}

// เข้ารหัสชื่อนักแข่งให้กลายเป็นรหัสลับ 🔒PF:... สำหรับบันทึกในคอลัมน์ D-H
function sealDriverPick_(plainName) {
  const str = String(plainName || "").trim();
  if (!str || str.startsWith("🔒PF:")) return str;

  const key = getParcFermeSecretKey_();
  // เติมตัวอักษรสุ่ม 4 ตัวด้านหน้า (Salt) เพื่อไม่ให้คนทายนักแข่งคนเดียวกันได้รหัสหน้าตาเหมือนกัน!
  const salt = Math.random().toString(36).substring(2, 6);
  const payload = salt + "|" + str;
  const utf8Bytes = Utilities.newBlob(payload).getBytes();
  const keyBytes = Utilities.newBlob(key).getBytes();

  const out = [];
  for (let i = 0; i < utf8Bytes.length; i++) {
    out.push((utf8Bytes[i] ^ keyBytes[i % keyBytes.length]) & 0xFF);
  }
  return "🔒PF:" + Utilities.base64EncodeWebSafe(out);
}

// ถอดรหัส 🔒PF:... กลับมาเป็นชื่อนักแข่งปกติ (ถ้าเป็นชื่อปกติอยู่แล้วจะคืนค่าเดิมทันที รองรับข้อมูลเก่า 100%)
function unsealDriverPick_(cellVal) {
  const str = String(cellVal || "").trim();
  const pfIndex = str.indexOf("PF:");
  if (pfIndex === -1) return str;

  try {
    let cleanB64 = str.substring(pfIndex + 3).trim();
    // เติม '=' ให้ความยาวหาร 4 ลงตัวตามกฎเข้มงวดของ Google Apps Script
    while (cleanB64.length % 4 !== 0) {
      cleanB64 += "=";
    }
    const encBytes = Utilities.base64DecodeWebSafe(cleanB64);
    const keyBytes = Utilities.newBlob(getParcFermeSecretKey_()).getBytes();

    const hexParts = [];
    for (let i = 0; i < encBytes.length; i++) {
      const u8 = ((encBytes[i] & 0xFF) ^ (keyBytes[i % keyBytes.length] & 0xFF)) & 0xFF;
      hexParts.push('%' + ('0' + u8.toString(16)).slice(-2));
    }
    const decoded = decodeURIComponent(hexParts.join(''));
    const pipeIdx = decoded.indexOf("|");
    return pipeIdx > -1 ? decoded.substring(pipeIdx + 1) : decoded;
  } catch (e) {
    return str;
  }
}


// ฟังก์ชันปลดผนึกเขียนชื่อจริงกลับลง Google Sheets อัตโนมัติเมื่อสนามนั้นหมดเวลาทายผลแล้ว!
function autoUnsealRaceInSheetIfLocked_(ss, raceId) {
  try {
    const rSheet = ss.getSheetByName("Races");
    const predSheet = ss.getSheetByName("Predictions");
    if (!rSheet || !predSheet || predSheet.getLastRow() <= 1) return;

    const rData = rSheet.getDataRange().getValues();
    let isLocked = false;
    for (let i = 1; i < rData.length; i++) {
      if (String(rData[i][0]).trim() === String(raceId).trim()) {
        const dl = rData[i][3] ? new Date(rData[i][3]) : null;
        const st = String(rData[i][4] || "").trim().toUpperCase();
        isLocked = (st !== "OPEN") || (dl && !isNaN(dl.getTime()) && new Date() > dl);
        break;
      }
    }
    if (!isLocked) return;

    const numRows = predSheet.getLastRow() - 1;
    const range = predSheet.getRange(2, 3, numRows, 6); // อ่านคอลัมน์ C ถึง H (RaceID + P1..FL)
    const vals = range.getValues();
    let changed = false;

    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0]).trim() === String(raceId).trim()) {
        for (let c = 1; c <= 5; c++) {
          const raw = String(vals[i][c] || "");
          if (raw.startsWith("🔒PF:")) {
            vals[i][c] = unsealDriverPick_(raw);
            changed = true;
          }
        }
      }
    }

    if (changed) {
      range.setValues(vals); // เขียนชื่อนักแข่งจริงคืนลง Google Sheets ทันทีที่หมดเวลา!
    }
  } catch (e) {}
}

// =========================================================
// 🛡️ SECURITY HELPERS (กันเดา PIN / กันสูตรใน Sheets / กันยิง AI รัวๆ)
// =========================================================
const PIN_MAX_FAILS = 5;            // ใส่ PIN ผิดได้ 5 ครั้ง
const PIN_LOCK_SECONDS = 900;       // แล้วล็อก 15 นาที

function pinFailKey_(who) {
  return "pinfail_" + Utilities.base64EncodeWebSafe(String(who || "").trim().toLowerCase()).substring(0, 200);
}
function isPinLocked_(who) {
  const n = Number(CacheService.getScriptCache().get(pinFailKey_(who))) || 0;
  return n >= PIN_MAX_FAILS;
}
function recordPinFail_(who) {
  const cache = CacheService.getScriptCache();
  const key = pinFailKey_(who);
  const n = (Number(cache.get(key)) || 0) + 1;
  cache.put(key, String(n), PIN_LOCK_SECONDS);
}
function clearPinFails_(who) {
  CacheService.getScriptCache().remove(pinFailKey_(who));
}

// ข้อความที่ขึ้นต้นด้วย = + - @ จะกลายเป็นสูตรใน Google Sheets ได้
function looksLikeSheetFormula_(str) {
  return /^[=+\-@\t\r]/.test(String(str || "").trim());
}

// จำกัดจำนวนครั้งต่อช่วงเวลา (ใช้กับ AI Pit Wall)
function isRateLimited_(key, maxCount, windowSeconds) {
  const cache = CacheService.getScriptCache();
  const k = "rl_" + Utilities.base64EncodeWebSafe(String(key)).substring(0, 200);
  const n = (Number(cache.get(k)) || 0) + 1;
  cache.put(k, String(n), windowSeconds);
  return n > maxCount;
}

// สนามนี้ปิดรับคำทายแล้วหรือยัง (ไม่ OPEN หรือเลยเวลาปิดรับ)
function getRaceLockInfo_(ss, raceId) {
  const rSheet = ss.getSheetByName("Races");
  if (!rSheet) return { found: false, locked: true };
  const rData = rSheet.getDataRange().getValues();
  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]).trim() === String(raceId).trim()) {
      const dl = rData[i][3] ? new Date(rData[i][3]) : null;
      const st = String(rData[i][4] || "").trim().toUpperCase();
      const locked = (st !== "OPEN") || (dl && !isNaN(dl.getTime()) && new Date() > dl);
      return { found: true, locked: !!locked, row: rData[i], season: sheetSeasonFromRows_(rData) };
    }
  }
  return { found: false, locked: true };
}

// อ่าน Admin PIN ที่ตั้งไว้ (Script Properties ก่อน แล้วค่อยดูชีต Config)
function getSavedAdminPin_() {
  let savedPin = PropertiesService.getScriptProperties().getProperty('AdminPIN');
  if (!savedPin) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cfgSheet = ss.getSheetByName("Config");
    if (cfgSheet && cfgSheet.getLastRow() > 0) {
      const data = cfgSheet.getDataRange().getValues();
      const pinRow = data.find(r => String(r[0]).trim() === "AdminPIN");
      if (pinRow) savedPin = String(pinRow[1]).trim();
    }
  }
  return String(savedPin || "").trim();
}

// คืนข้อความบอกสาเหตุ ถ้า PIN ใช้ไม่ได้ / คืน null ถ้าผ่าน
function adminPinError_(pin) {
  if (isPinLocked_("__admin__")) {
    return "ใส่ Admin PIN ผิดครบ " + PIN_MAX_FAILS + " ครั้ง ระบบล็อกไว้ " + Math.round(PIN_LOCK_SECONDS / 60) + " นาที กรุณารอแล้วลองใหม่";
  }
  const savedPin = getSavedAdminPin_();
  if (!savedPin) {
    return "ยังไม่ได้ตั้ง AdminPIN ใน Script Properties (Project Settings → Script Properties)";
  }
  if (savedPin === "1234") {
    return "AdminPIN ยังเป็นค่าเริ่มต้น 1234 ซึ่งระบบไม่อนุญาต กรุณาตั้งรหัสใหม่ใน Script Properties";
  }
  if (String(pin || "").trim() === savedPin) {
    clearPinFails_("__admin__");
    return null;
  }
  recordPinFail_("__admin__");
  const used = Number(CacheService.getScriptCache().get(pinFailKey_("__admin__"))) || 0;
  const left = Math.max(0, PIN_MAX_FAILS - used);
  return left > 0
    ? "Admin PIN ไม่ถูกต้อง (ลองได้อีก " + left + " ครั้งก่อนระบบล็อก)"
    : "Admin PIN ไม่ถูกต้อง ระบบล็อกไว้ " + Math.round(PIN_LOCK_SECONDS / 60) + " นาที";
}

function verifyAdminPin(pin) {
  return adminPinError_(pin) === null;
}

// ประตูแผงแอดมินในแอป: ตรวจ PIN อย่างเดียว (ผิดหลายครั้งก็ล็อกเหมือนคำสั่งแอดมินอื่น)
function adminVerifyPin(pin) {
  const err = adminPinError_(pin);
  return err ? { success: false, msg: err } : { success: true };
}

// ▶️ รันฟังก์ชันนี้ใน Apps Script Editor เพื่อปลดล็อก Admin PIN ทันที (ไม่ต้องรอ 15 นาที)
function resetAdminPinLock() {
  clearPinFails_("__admin__");
  Logger.log("✅ ปลดล็อก Admin PIN แล้ว");
}

function verifyPlayerPin(ss, playerName, pin) {
  const pSheet = ss.getSheetByName("Players");
  if (!pSheet || pSheet.getLastRow() <= 1) {
    return { valid: false, msg: "ยังไม่มีรายชื่อผู้เล่นในระบบ" };
  }
  const target = String(playerName || "").trim().toLowerCase();
  const inputPin = String(pin || "").replace(/^'/, "").trim();
  if (isPinLocked_(target)) {
    return { valid: false, msg: "ใส่ PIN ผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่" };
  }
  const data = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 4).getValues();

  for (let i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim().toLowerCase() === target) {
      const savedPin = String(data[i][3] || "").replace(/^'/, "").trim();

      // ผู้เล่นเก่าที่ยังไม่มี PIN: PIN 4 หลักที่ใส่ครั้งแรกจะกลายเป็น PIN ของคนนั้น
      if (savedPin === "") {
        if (!/^\d{4}$/.test(inputPin)) {
          return { valid: false, msg: "บัญชีนี้ยังไม่มี PIN กรุณาเข้าสู่ระบบใหม่และตั้ง PIN 4 หลัก" };
        }
        pSheet.getRange(i + 2, 5).setValue("'" + inputPin);
        clearPinFails_(target);
        return { valid: true, canonicalName: String(data[i][0]).trim() };
      }

      const isZeroPaddedMatch = savedPin.length < 4 && savedPin.padStart(4, "0") === inputPin;
      if (savedPin === inputPin || isZeroPaddedMatch) {
        clearPinFails_(target);
        return { valid: true, canonicalName: String(data[i][0]).trim() };
      }
      recordPinFail_(target);
      return { valid: false, msg: "รหัส PIN ของผู้เล่นไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง" };
    }
  }
  return { valid: false, msg: "ไม่พบชื่อผู้เล่นนี้ในระบบ" };
}

// =========================================================
// 📊 DRIVER STATS & INITIAL DATA (WITH CACHE)
// =========================================================
function fetchDriverStatsObj() {
  try {
    const cache = CacheService.getScriptCache();
    const cachedStats = safeParse(cache.get("cache_driver_stats"));
    if (cachedStats) return { status: "success", data: cachedStats };

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("DriverStats");
    if (!sheet || sheet.getLastRow() <= 1) {
      return { status: "success", data: {} };
    }

    const data = sheet.getDataRange().getValues();
    const processedStats = {};

    for (let i = 1; i < data.length; i++) {
      const driver = String(data[i][0] || "").trim();
      if (!driver) continue;

      const col1 = Number(data[i][1]) || 80; // Quali
      const col2 = Number(data[i][2]) || 80; // Racecraft
      const col3 = Number(data[i][3]) || 80; // Tyre Mgmt
      const col4 = Number(data[i][4]) || 80; // Consistency
      const col5 = (data[i][5] !== undefined && data[i][5] !== "") ? Number(data[i][5]) : Math.round((col4 + col2) / 2); // Wet
      const col6 = (data[i][6] !== undefined && data[i][6] !== "") ? Number(data[i][6]) : col4; // Form

      processedStats[driver] = [col1, col2, col3, col4, col5, col6];
    }

    cache.put("cache_driver_stats", JSON.stringify(processedStats), 600);
    return { status: "success", data: processedStats };
  } catch (error) {
    return { status: "error", message: error.toString() };
  }
}

function getInitDataFromSheets() {
  const cache = CacheService.getScriptCache();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let trackInfoMap = safeParse(cache.get("cache_track_info")) || {};
  let mediaMap = safeParse(cache.get("cache_track_media")) || {};

  if (Object.keys(trackInfoMap).length === 0) {
    const tSheet = ss.getSheetByName("TrackInfo");
    if (tSheet && tSheet.getLastRow() > 1) {
      const tCols = Math.min(7, tSheet.getLastColumn());
      const tData = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, tCols).getValues();
      tData.forEach(t => {
        const rId = String(t[0] || "").trim();
        if (rId) {
          trackInfoMap[rId] = {
            trackType: String(t[1] || "-"),
            tires: String(t[2] || "-"),
            safetyCar: String(t[3] || "-"),
            weather: String(t[4] || "-"),
            prevWinners: String(t[5] || "-"),
            keyNote: String(t[6] || "-")
          };
        }
      });
    }
    try { cache.put("cache_track_info", JSON.stringify(trackInfoMap), 600); } catch (e) {}
  }

  if (Object.keys(mediaMap).length === 0) {
    const mSheet = ss.getSheetByName("TrackMedia");
    if (mSheet && mSheet.getLastRow() > 1) {
      const maxCols = Math.max(9, mSheet.getLastColumn());
      const mData = mSheet.getRange(2, 1, mSheet.getLastRow() - 1, maxCols).getValues();
      mData.forEach(m => {
        const rId = String(m[0] || "").trim();
        if (rId) {
          mediaMap[rId] = {
            practiceImg: String(m[1] || ""),
            quali2025: String(m[2] || ""),
            race2025: String(m[3] || ""),
            trackImg: String(m[4] || ""),
            trackLayoutImg: String(m[5] || ""),
            extLink: String(m[6] || ""),
            extTitle: String(m[7] || "ดูข้อมูล"),
            schedulePosterImg: String(m[8] || "")
          };
        }
      });
    }
    try { cache.put("cache_track_media", JSON.stringify(mediaMap), 600); } catch (e) {}
  }

  const pSheet = ss.getSheetByName("Players");
  const players = [];
  const playerBaseScores = {};
  const playerTeams = {};
  const canonicalNameMap = {};

  if (pSheet && pSheet.getLastRow() > 1) {
    const pData = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 3).getValues();
    pData.forEach(r => {
      const name = String(r[0] || "").trim();
      if (name) {
        players.push(name);
        canonicalNameMap[name.toLowerCase()] = name;
        playerBaseScores[name] = Number(r[1]) || 0;
        playerTeams[name] = String(r[2] || "Ferrari").trim();
      }
    });
  }

  const rSheet = ss.getSheetByName("Races");
  const races = [];
  const raceOrder = [];
  const raceActuals = {};
  let lastCalculatedRaceId = null;

  if (rSheet && rSheet.getLastRow() > 1) {
    ensureRaceColumns_(rSheet);
    const rData = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 13).getValues();
    const sheetSeason = sheetSeasonFromRows_(rData);
    rData.forEach(r => {
      const rId = String(r[0] || "").trim();
      if (!rId) return;
      const rName = String(r[1] || "");
      const rStatus = String(r[4] || "").trim();

      if (rStatus === 'CALCULATED') {
        lastCalculatedRaceId = rId;
        raceActuals[rId] = actualsFromRaceRow_(r);
      }
      raceOrder.push({ id: rId, name: rName });

      let dlStr = "";
      if (r[3]) {
        const dVal = (r[3] instanceof Date) ? r[3] : new Date(r[3]);
        if (!isNaN(dVal.getTime())) {
          dlStr = Utilities.formatDate(dVal, "Asia/Bangkok", "yyyy-MM-dd'T'HH:mm:ss");
        } else {
          dlStr = String(r[3]).trim().replace(' ', 'T');
        }
      }

      const fallbackMainId = rId.replace(/-SPRINT$/i, "-MAIN");
      races.push({
        id: rId,
        name: rName,
        type: String(r[2] || "Main"),
        deadline: dlStr,
        status: rStatus,
        link: String(r[5] || ""),
        resP1: String(r[6] || ""),
        resP2: String(r[7] || ""),
        resP3: String(r[8] || ""),
        resP4: String(r[9] || ""),
        resFL: String(r[10] || ""),
        resP5: String(r[11] || ""),
        resP6: String(r[12] || ""),
        scoring: usesGapScoring_(r[3], sheetSeason) ? "gap" : "classic",
        trackInfo: trackInfoMap[rId] || trackInfoMap[fallbackMainId] || null,
        media: mediaMap[rId] || mediaMap[fallbackMainId] || null
      });
    });
  }

  const predSheet = ss.getSheetByName("Predictions");
  const playerTotalScores = Object.assign({}, playerBaseScores);
  const playerExactHits = {};
  const lastRaceScores = {};
  const raceScoresHistory = {};
  const scoresByRace = {};

  players.forEach(p => {
    raceScoresHistory[p] = {};
    playerExactHits[p] = 0;
  });

  if (predSheet && predSheet.getLastRow() > 1) {
    const prData = predSheet.getRange(2, 1, predSheet.getLastRow() - 1, 9).getValues();
    prData.forEach(p => {
      const rawName = String(p[1] || "").trim();
      if (!rawName) return;
      const pName = canonicalNameMap[rawName.toLowerCase()] || rawName;
      const raceId = String(p[2] || "").trim();
      const scoreVal = p[8] !== "" ? Number(p[8]) : 0;

      if (!isNaN(scoreVal)) {
        raceScoresHistory[pName] = raceScoresHistory[pName] || {};
        raceScoresHistory[pName][raceId] = scoreVal;
        playerTotalScores[pName] = (playerTotalScores[pName] || 0) + scoreVal;

        if (raceId === lastCalculatedRaceId) {
          lastRaceScores[pName] = scoreVal;
        }

        const act = raceActuals[raceId];
        if (act) {
          scoresByRace[raceId] = scoresByRace[raceId] || {};
          scoresByRace[raceId][pName] = (scoresByRace[raceId][pName] || 0) + scoreVal;
          [act.p1, act.p2, act.p3, act.p4].forEach((ad, k) => {
            if (ad && driverKey_(p[3 + k]) === ad) playerExactHits[pName] = (playerExactHits[pName] || 0) + 1;
          });
        }
      }
    });
  }

  const ranking = rankPlayers_(Object.keys(playerTotalScores), playerTotalScores, playerExactHits, weeklyWinsFrom_(scoresByRace));
  const sortedPlayers = ranking.sorted;

  const leaderboard = sortedPlayers.map(name => [
    ranking.ranks[name],
    name,
    playerTotalScores[name] || 0,
    lastRaceScores[name] !== undefined ? lastRaceScores[name] : 0,
    playerTeams[name] || "Ferrari"
  ]);

  const chartLabels = raceOrder.map(r => r.name);
  const chartDatasets = sortedPlayers.map(name => {
    let runningTotal = playerBaseScores[name] || 0;
    const pointsPerRace = raceOrder.map(r => {
      runningTotal += (raceScoresHistory[name] && raceScoresHistory[name][r.id]) ? raceScoresHistory[name][r.id] : 0;
      return runningTotal;
    });
    return { label: name, data: pointsPerRace };
  });

  return {
    season: sheetSeasonFromRows_(races.map(r => [r.id, r.name, r.type, r.deadline])) || new Date().getFullYear(),
    players,
    races,
    leaderboard,
    chartData: { labels: chartLabels, datasets: chartDatasets },
    serverTime: new Date().toISOString()
  };
}

// =========================================================
// 🔐 AUTHENTICATION & USER PREDICTIONS
// =========================================================
function registerPlayer(playerName, teamName, pin) {
  const name = String(playerName || "").trim();
  const team = String(teamName || "Ferrari").trim();
  const p = String(pin || "").trim();

  if (!name) return { success: false, msg: "กรุณาระบุชื่อผู้เล่น" };
  if (name.length > 25) return { success: false, msg: "ชื่อผู้เล่นยาวเกินไป (สูงสุด 25 ตัวอักษร)" };
  if (!/^\d{4}$/.test(p)) return { success: false, msg: "กรุณาตั้งรหัส PIN เป็นตัวเลข 4 หลัก" };
  if (looksLikeSheetFormula_(name)) return { success: false, msg: "ชื่อผู้เล่นห้ามขึ้นต้นด้วยเครื่องหมาย = + - @" };
  const ALLOWED_TEAMS = ["Ferrari", "Red Bull Racing", "McLaren", "Mercedes", "Aston Martin", "Alpine", "Williams", "VCARB", "Audi", "Haas", "Cadillac"];
  if (ALLOWED_TEAMS.indexOf(team) === -1) return { success: false, msg: "กรุณาเลือกทีมโปรดจากรายการ" };

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Players");
    if (!sheet) return { success: false, msg: "ไม่พบชีต Players ในฐานข้อมูล" };

    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1] || "").trim().toLowerCase() === name.toLowerCase()) {
        return { success: false, msg: "ชื่อนี้ถูกใช้ลงทะเบียนไปแล้ว" };
      }
    }

    sheet.appendRow([new Date(), name, 0, team, "'" + p]);
    clearF1ServerCache();
    return { success: true, msg: `ลงทะเบียน "${name}" สำเร็จ!` };
  } catch (e) {
    return { success: false, msg: "ระบบกำลังมีผู้ใช้งานหนาแน่น กรุณาลองใหม่อีกครั้ง" };
  } finally {
    lock.releaseLock();
  }
}

function loginPlayer(playerName, pin) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const auth = verifyPlayerPin(ss, playerName, pin);
  if (auth.valid) {
    return { success: true, msg: "เข้าสู่ระบบสำเร็จ", playerName: auth.canonicalName };
  }
  return { success: false, msg: auth.msg };
}

function getUserSavedPrediction(raceId, playerName, pin) {
  if (!raceId || !playerName) return { found: false };
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 🔒 ระหว่างที่สนามยังเปิดรับคำทาย ต้องใส่ PIN ของเจ้าของโพยเท่านั้น (กันแอบดู/ลอกโพยคนอื่น)
  const lockInfo = getRaceLockInfo_(ss, raceId);
  if (!lockInfo.locked) {
    const auth = verifyPlayerPin(ss, playerName, pin);
    if (!auth.valid) return { found: false, success: false, msg: auth.msg };
  }
  const predSheet = ss.getSheetByName("Predictions");
  const rAll = ss.getSheetByName("Races").getDataRange().getValues();
  const data = readPredRows_(predSheet);
  const drs = drsInfo_(rAll, data, raceId, playerName);
  if (!data.length) return { found: false, drs: drs };

  const targetPlayer = String(playerName).trim().toLowerCase();
  const targetRace = String(raceId).trim();

  for (let i = data.length - 1; i >= 0; i--) {
    if (String(data[i][1] || "").trim().toLowerCase() === targetPlayer && String(data[i][2] || "").trim() === targetRace) {
      let timeStr = "-";
      if (data[i][0] instanceof Date) {
        timeStr = Utilities.formatDate(data[i][0], "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
      }
            return {
        found: true,
        submittedAt: timeStr,
        p1: unsealDriverPick_(data[i][3]),
        p2: unsealDriverPick_(data[i][4]),
        p3: unsealDriverPick_(data[i][5]),
        p4: unsealDriverPick_(data[i][6]),
        fl: unsealDriverPick_(data[i][7]),
        drs: drs
      };
    }
  }
  return { found: false, drs: drs };
}

// อนุญาตให้เลือกนักแข่งซ้ำในอันดับ P1 - P4 ได้ตามกติกาลีก
function submitPrediction(data, pin) {
  if (!data || !data.playerName || !data.raceId || !data.p1 || !data.p2 || !data.p3 || !data.p4) {
    return { success: false, msg: "กรุณาเลือกนักแข่งให้ครบทั้ง P1 - P4" };
  }
  const picks = [data.p1, data.p2, data.p3, data.p4, data.fl || ""];
  if (picks.some(v => String(v).length > 40)) {
    return { success: false, msg: "ชื่อนักแข่งไม่ถูกต้อง" };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // ตรวจสอบสิทธิ์ PIN ของผู้เล่นป้องกันการสวมรอย
    const auth = verifyPlayerPin(ss, data.playerName, pin);
    if (!auth.valid) {
      return { success: false, msg: auth.msg };
    }
    const verifiedName = auth.canonicalName;

    const raceSheet = ss.getSheetByName("Races");
    const predSheet = ss.getSheetByName("Predictions");
    const rData = raceSheet.getDataRange().getValues();

    let deadline = null, status = null, raceType = String(data.type || "");
    for (let i = 1; i < rData.length; i++) {
      if (String(rData[i][0]).trim() === String(data.raceId).trim()) {
        deadline = rData[i][3] ? new Date(rData[i][3]) : null;
        status = String(rData[i][4] || "").trim().toUpperCase();
        raceType = String(rData[i][2] || raceType).trim();
        break;
      }
    }

    const now = new Date();
    if (status !== "OPEN" || (deadline && !isNaN(deadline.getTime()) && now > deadline)) {
      return { success: false, msg: "หมดเวลาส่งคำทายของสนามนี้แล้ว (Parc Fermé)!" };
    }

    ensurePredColumns_(predSheet);
    const pData = predSheet.getDataRange().getValues();
    const targetIndex = pData.findIndex((row, idx) =>
      idx > 0 &&
      String(row[1] || "").trim().toLowerCase() === verifiedName.toLowerCase() &&
      String(row[2] || "").trim() === String(data.raceId).trim()
    );
    const targetRow = targetIndex > -1 ? targetIndex + 1 : -1;
    const isSprint = raceType.toLowerCase() === "sprint";
    const flVal = isSprint ? "" : String(data.fl || "").trim();

    // DRS BOOST: ไม่ส่งมา = คงค่าเดิม / ส่ง true-false = เปิด-ปิด (ตรวจสิทธิ์การ์ด)
    let drsMark = targetRow > -1 ? String(pData[targetIndex][9] || "") : "";
    if (data.drs === true || data.drs === false) {
      if (data.drs) {
        const info = drsInfo_(rData, pData.slice(1), data.raceId, verifiedName);
        if (!info.allowed) return { success: false, msg: "DRS BOOST " + info.reason };
        if (!info.available) return { success: false, msg: "การ์ด DRS ครึ่งนี้ใช้กับสนาม " + info.usedOn + " ไปแล้ว" };
      }
      drsMark = data.drs ? DRS_BOOST.mark : "";
    }

        const row = [
      now,
      verifiedName,
      String(data.raceId).trim(),
      sealDriverPick_(data.p1),
      sealDriverPick_(data.p2),
      sealDriverPick_(data.p3),
      sealDriverPick_(data.p4),
      flVal ? sealDriverPick_(flVal) : "",
      "",
      drsMark
    ];

    if (targetRow > -1) {
      predSheet.getRange(targetRow, 1, 1, PRED_COLS).setValues([row]);
    } else {
      predSheet.appendRow(row);
    }

    clearF1ServerCache();
    return {
      success: true,
      msg: "บันทึกคำทายเรียบร้อย!",
      submittedAt: Utilities.formatDate(now, "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss"),
      data: { p1: data.p1, p2: data.p2, p3: data.p3, p4: data.p4, fl: flVal, drs: drsMark === DRS_BOOST.mark }
    };
  } catch (err) {
    return { success: false, msg: "ระบบกำลังบันทึกข้อมูล กรุณากดส่งใหม่อีกครั้ง" };
  } finally {
    lock.releaseLock();
  }
}

// =========================================================
// 👥 COMMUNITY, BREAKDOWN & CAREER STATS
// =========================================================
function getCommunityPredictions(raceId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  const predSheet = ss.getSheetByName("Predictions");
  const rData = raceSheet.getDataRange().getValues();

  let deadline = null, status = null;
  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]).trim() === String(raceId).trim()) {
      deadline = rData[i][3] ? new Date(rData[i][3]) : null;
      status = String(rData[i][4] || "").trim().toUpperCase();
      break;
    }
  }

  const now = new Date();
  const isLocked = (status !== "OPEN") || (deadline && !isNaN(deadline.getTime()) && now > deadline);
  if (!isLocked) {
    // ยังเปิดรับอยู่: ส่งเฉพาะ "ชื่อ" คนที่ส่งโพยแล้ว (ไม่ส่งคำทาย) ให้หน้า Community แสดงจำนวน/รายชื่อ
    // DRS BOOST ซ่อนไว้เหมือนคำทาย เปิดเผยหลังปิดรับ (ไม่ส่งรายชื่อคนที่เปิด DRS)
    const submitted = [];
    const pRows = readPredRows_(predSheet);
    for (let i = 0; i < pRows.length; i++) {
      if (String(pRows[i][2]).trim() === String(raceId).trim()) {
        const name = String(pRows[i][1] || "").trim();
        if (name && submitted.indexOf(name) === -1) submitted.push(name);
      }
    }
    return { locked: false, msg: "ข้อมูลถูกเข้ารหัสไว้จนกว่าจะถึงเวลาปิดรับคำทาย (Parc Fermé)", submitted: submitted };
  }
  // ✅ พอหมดเวลาปุ๊บ ปลดล็อกรหัสใน Google Sheets กลับเป็นชื่อนักแข่งปกติให้อัตโนมัติ!
  autoUnsealRaceInSheetIfLocked_(ss, raceId);

  const results = [];
  const p1Votes = {};
  const flVotes = {};

  if (predSheet && predSheet.getLastRow() > 1) {
    const pData = readPredRows_(predSheet);
    for (let i = 0; i < pData.length; i++) {
      if (String(pData[i][2]).trim() === String(raceId).trim()) {
        const p1 = String(pData[i][3] || "").trim();
        const fl = String(pData[i][7] || "").trim();
        if (p1) p1Votes[p1] = (p1Votes[p1] || 0) + 1;
        if (fl) flVotes[fl] = (flVotes[fl] || 0) + 1;
        results.push({
          player: String(pData[i][1] || "").trim(),
          p1: p1,
          p2: String(pData[i][4] || "").trim(),
          p3: String(pData[i][5] || "").trim(),
          p4: String(pData[i][6] || "").trim(),
          fl: fl,
          score: pData[i][8] !== "" ? pData[i][8] : "-",
          drs: isDrsRow_(pData[i])
        });
      }
    }
  }

  const total = results.length;
  let topP1 = "-", topP1Pct = 0, topFL = "-", topFLPct = 0;
  if (total > 0) {
    const sortedP1 = Object.keys(p1Votes).sort((a, b) => p1Votes[b] - p1Votes[a]);
    if (sortedP1.length > 0) {
      topP1 = sortedP1[0];
      topP1Pct = Math.round((p1Votes[topP1] / total) * 100);
    }
    const sortedFL = Object.keys(flVotes).sort((a, b) => flVotes[b] - flVotes[a]);
    if (sortedFL.length > 0) {
      topFL = sortedFL[0];
      topFLPct = Math.round((flVotes[topFL] / total) * 100);
    }
  }

  return {
    locked: true,
    totalPredictors: total,
    topP1: `${topP1} (${topP1Pct}%)`,
    topFL: `${topFL} (${topFLPct}%)`,
    predictions: results
  };
}

function getRaceBreakdown(raceId, playerName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const predSheet = ss.getSheetByName("Predictions");
  let actual = null, userPred = null;

  const lockInfo = getRaceLockInfo_(ss, raceId);
  if (!lockInfo.found) return { actual: null, userPred: null };

  // ผลจริงจากชีต Races (คอลัมน์ G-K = P1, P2, P3, P4, FL) เฉพาะสนามที่ตัดคะแนนแล้ว
  const r = lockInfo.row;
  if (String(r[4] || "").trim().toUpperCase() === "CALCULATED") {
    actual = {
      name: String(r[1] || raceId),
      type: String(r[2] || ""),
      p1: String(r[6] || ""),
      p2: String(r[7] || ""),
      p3: String(r[8] || ""),
      p4: String(r[9] || ""),
      fl: String(r[10] || ""),
      p5: String(r[11] || ""),
      p6: String(r[12] || ""),
      scoring: usesGapScoring_(r[3], lockInfo.season) ? "gap" : "classic"
    };
  }

  // โพยของผู้เล่น: ส่งกลับเฉพาะตอนสนามปิดรับแล้ว (ตอนนั้นโพยทุกคนเปิดเผยในหน้า Community อยู่แล้ว)
  if (lockInfo.locked && playerName && predSheet && predSheet.getLastRow() > 1) {
    const targetPlayer = String(playerName).trim().toLowerCase();
    const pData = readPredRows_(predSheet);
    for (let i = pData.length - 1; i >= 0; i--) {
      if (String(pData[i][1] || "").trim().toLowerCase() === targetPlayer && String(pData[i][2] || "").trim() === String(raceId).trim()) {
        userPred = {
          p1: unsealDriverPick_(pData[i][3]),
          p2: unsealDriverPick_(pData[i][4]),
          p3: unsealDriverPick_(pData[i][5]),
          p4: unsealDriverPick_(pData[i][6]),
          fl: unsealDriverPick_(pData[i][7]),
          score: pData[i][8] !== "" ? pData[i][8] : 0,
          drs: isDrsRow_(pData[i])
        };
        break;
      }
    }
  }
  return { actual, userPred };
}

function getPlayerStats(playerName) {
  const initData = getCachedInitData();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const predSheet = ss.getSheetByName("Predictions");
  const raceSheet = ss.getSheetByName("Races");

  const targetLower = String(playerName || "").trim().toLowerCase();
  let totalScore = 0, rank = "-", exactHits = 0, flHits = 0;
  const history = [];

  if (initData && Array.isArray(initData.leaderboard)) {
    const lbMatch = initData.leaderboard.find(row => String(row[1] || "").trim().toLowerCase() === targetLower);
    if (lbMatch) {
      rank = lbMatch[0];
      totalScore = lbMatch[2];
    }
  }

  const raceActuals = {};
  if (raceSheet && raceSheet.getLastRow() > 1) {
    const rData = raceSheet.getRange(2, 1, raceSheet.getLastRow() - 1, 11).getValues();
    rData.forEach(r => {
      raceActuals[String(r[0]).trim()] = {
        name: r[1],
        status: String(r[4] || "").trim(),
        p1: driverKey_(r[6]),
        p2: driverKey_(r[7]),
        p3: driverKey_(r[8]),
        p4: driverKey_(r[9]),
        fl: driverKey_(r[10])
      };
    });
  }

  if (predSheet && predSheet.getLastRow() > 1) {
    const pData = predSheet.getRange(2, 1, predSheet.getLastRow() - 1, 9).getValues();
    pData.forEach(r => {
      if (String(r[1] || "").trim().toLowerCase() === targetLower) {
        const raceId = String(r[2] || "").trim();
        const score = r[8] !== "" ? r[8] : "-";
        const actual = raceActuals[raceId];
        if (actual && actual.status === "CALCULATED" && actual.p1) {
          if (driverKey_(r[3]) === actual.p1) exactHits++;
          if (driverKey_(r[4]) === actual.p2) exactHits++;
          if (driverKey_(r[5]) === actual.p3) exactHits++;
          if (driverKey_(r[6]) === actual.p4) exactHits++;
          if (actual.fl && driverKey_(r[7]) === actual.fl) flHits++;
        }
        history.push({ race: actual ? actual.name : raceId, score: score });
      }
    });
  }

  return { playerName, rank, totalScore, exactHits, flHits, history };
}

// 🏅 ข้อมูลทุกสนามที่ตัดคะแนนแล้ว (ผลจริง + โพยทุกคน + คะแนน) สำหรับการ์ดสรุปสนาม / Badge / Streak
// สนามที่ตัดคะแนนแล้วปิดรับไปแล้ว โพยเปิดเผยในหน้า Community อยู่แล้ว จึงส่งได้ทั้งหมด
function getSeasonRecap() {
  const cache = CacheService.getScriptCache();
  const cached = safeParse(cache.get("season_recap_v2"));
  if (cached) return cached;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rSheet = ss.getSheetByName("Races");
  const predSheet = ss.getSheetByName("Predictions");
  const pSheet = ss.getSheetByName("Players");

  const canonical = {};
  if (pSheet && pSheet.getLastRow() > 1) {
    pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 1).getValues().forEach(r => {
      const n = String(r[0] || "").trim();
      if (n) canonical[n.toLowerCase()] = n;
    });
  }

  const races = [];
  const calcIds = {};
  if (rSheet && rSheet.getLastRow() > 1) {
    const rData = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 13).getValues();
    const sheetSeason = sheetSeasonFromRows_(rData);
    rData.forEach(r => {
      const id = String(r[0] || "").trim();
      if (!id || String(r[4] || "").trim().toUpperCase() !== "CALCULATED") return;
      calcIds[id] = true;
      races.push({
        id: id, name: String(r[1] || id), type: String(r[2] || "Main"),
        p1: String(r[6] || ""), p2: String(r[7] || ""), p3: String(r[8] || ""), p4: String(r[9] || ""),
        fl: String(r[10] || ""), gap: usesGapScoring_(r[3], sheetSeason)
      });
    });
  }

  const picks = {};
  if (predSheet && predSheet.getLastRow() > 1 && races.length) {
    const pData = readPredRows_(predSheet);
    pData.forEach(r => {
      const raceId = String(r[2] || "").trim();
      const raw = String(r[1] || "").trim();
      if (!calcIds[raceId] || !raw) return;
      const player = canonical[raw.toLowerCase()] || raw;
      picks[raceId] = picks[raceId] || {};
      // ส่งซ้ำหลายครั้ง: ใช้แถวล่าสุด
      picks[raceId][player] = {
        player: player,
        p1: unsealDriverPick_(r[3]), p2: unsealDriverPick_(r[4]), p3: unsealDriverPick_(r[5]), p4: unsealDriverPick_(r[6]),
        fl: unsealDriverPick_(r[7]),
        score: r[8] !== "" && !isNaN(Number(r[8])) ? Number(r[8]) : 0,
        drs: isDrsRow_(r)
      };
    });
  }
  races.forEach(rc => { rc.picks = picks[rc.id] ? Object.keys(picks[rc.id]).map(k => picks[rc.id][k]) : []; });

  const out = { success: true, races: races };
  try { cache.put("season_recap_v2", JSON.stringify(out), 600); } catch (e) {}
  return out;
}

// =========================================================
// 🛡️ ADMIN PANEL CONTROLLERS
// =========================================================
function adminUpdateRaceSettings(pin, raceId, newDeadline, newStatus) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  const rData = raceSheet.getDataRange().getValues();

  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]).trim() === String(raceId).trim()) {
      if (newDeadline) raceSheet.getRange(i + 1, 4).setValue(newDeadline);
      if (newStatus) raceSheet.getRange(i + 1, 5).setValue(newStatus);
      clearF1ServerCache();
      return { success: true, msg: "อัปเดตตั้งค่าสนามเรียบร้อย!" };
    }
  }
  return { success: false, msg: "ไม่พบสนามนี้" };
}

function adminGetSubmissionStatus(pin, raceId) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pSheet = ss.getSheetByName("Players");
  const predSheet = ss.getSheetByName("Predictions");

  const allPlayers = [];
  if (pSheet && pSheet.getLastRow() > 1) {
    const pData = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 1).getValues();
    pData.forEach(r => {
      const name = String(r[0] || "").trim();
      if (name) allPlayers.push(name);
    });
  }

  const submittedMap = {};
  if (predSheet && predSheet.getLastRow() > 1) {
    const prData = predSheet.getRange(2, 1, predSheet.getLastRow() - 1, 3).getValues();
    prData.forEach(r => {
      const ts = r[0];
      const pName = String(r[1] || "").trim();
      const rId = String(r[2] || "").trim();
      if (rId === String(raceId).trim()) {
        let timeStr = "-";
        if (ts instanceof Date) timeStr = Utilities.formatDate(ts, "Asia/Bangkok", "dd/MM HH:mm");
        submittedMap[pName.toLowerCase()] = { name: pName, time: timeStr };
      }
    });
  }

  const submitted = [], pending = [];
  allPlayers.forEach(p => {
    const match = submittedMap[p.toLowerCase()];
    if (match) submitted.push({ name: match.name, time: match.time });
    else pending.push(p);
  });

  return {
    success: true,
    total: allPlayers.length,
    submittedCount: submitted.length,
    pendingCount: pending.length,
    submitted: submitted,
    pending: pending
  };
}

function createBackupSnapshot(ss, raceId) {
  try {
    const dateStr = Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyyMMdd_HHmm");
    const predSheet = ss.getSheetByName("Predictions");
    if (predSheet) {
      const bPredName = `BK_${raceId}_${dateStr}`.substring(0, 30);
      const oldSheet = ss.getSheetByName(bPredName);
      if (oldSheet) ss.deleteSheet(oldSheet);
      predSheet.copyTo(ss).setName(bPredName);
    }
  } catch (e) {}
}

function adminSaveTrackMediaLinks(pin, data) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let mSheet = ss.getSheetByName("TrackMedia");
  if (!mSheet) {
    mSheet = ss.insertSheet("TrackMedia");
    mSheet.appendRow(["RaceID", "Practice_Img", "Quali2025_Img", "Race2025_Img", "Track_Img", "TrackLayout_Img", "ExtLink", "ExtLinkTitle", "Schedule_Poster_Img"]);
  }

  const mData = mSheet.getDataRange().getValues();
  let targetRow = -1;
  let existing = ["", "", "", "", "", "", "", "", ""];

  for (let i = 1; i < mData.length; i++) {
    if (String(mData[i][0] || "").trim() === String(data.raceId || "").trim()) {
      targetRow = i + 1;
      existing = mData[i];
      break;
    }
  }

  const pickVal = (newVal, oldVal) => (newVal !== undefined && newVal !== "") ? newVal : (oldVal || "");

  const rowVals = [
    data.raceId,
    pickVal(data.practiceImg, existing[1]),
    pickVal(data.quali2025, existing[2]),
    pickVal(data.race2025, existing[3]),
    pickVal(data.trackImg, existing[4]),
    pickVal(data.trackLayoutImg, existing[5]),
    pickVal(data.extLink, existing[6]),
    pickVal(data.extTitle, existing[7]),
    pickVal(data.schedulePosterImg, existing[8])
  ];

  if (targetRow > -1) mSheet.getRange(targetRow, 1, 1, 9).setValues([rowVals]);
  else mSheet.appendRow(rowVals);

  clearF1ServerCache();
  return { success: true, msg: "บันทึกข้อมูลลิงก์สื่อสนามสำเร็จแล้ว!" };
}

function adminFetchOfficialResults(pin, raceId) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  return fetchOfficialResults_(raceId);
}

// ดึงผลทางการจาก Jolpica (P1-P6 + Fastest Lap) ใช้ทั้งปุ่มแอดมินและระบบอัตโนมัติ
function fetchOfficialResults_(raceId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  const rData = raceSheet.getDataRange().getValues();

  let targetRace = null;
  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]).trim() === String(raceId).trim()) {
      targetRace = { row: i + 1, id: String(rData[i][0]), name: String(rData[i][1]), type: String(rData[i][2]), dl: rData[i][3] };
      break;
    }
  }
  if (!targetRace) return { success: false, msg: "ไม่พบข้อมูลสนามนี้" };

  const roundMatch = targetRace.id.match(/R0*(\d+)/i);
  const roundNum = roundMatch ? parseInt(roundMatch[1], 10) : null;
  if (!roundNum) return { success: false, msg: "ไม่สามารถระบุหมายเลข Round จากรหัสสนามได้" };

  let season = String(new Date().getFullYear());
  if (targetRace.dl) {
    const dlDate = (targetRace.dl instanceof Date) ? targetRace.dl : new Date(targetRace.dl);
    if (!isNaN(dlDate.getTime())) season = String(dlDate.getFullYear());
  }

  const isSprint = (targetRace.type.toLowerCase() === "sprint");
  try {
    const apiUrl = isSprint
      ? `${JOLPICA_BASE_URL}/${season}/${roundNum}/sprint.json`
      : `${JOLPICA_BASE_URL}/${season}/${roundNum}/results.json`;
    const resp = UrlFetchApp.fetch(apiUrl, { muteHttpExceptions: true });
    const json = JSON.parse(resp.getContentText());
    const raceTable = json.MRData && json.MRData.RaceTable && json.MRData.RaceTable.Races;

    if (!raceTable || raceTable.length === 0) {
      return { success: false, msg: `ยังไม่พบผลการแข่งขันทางการของปี ${season} Round ${roundNum}` };
    }

    const raceItem = raceTable[0];
    const resultsList = isSprint ? raceItem.SprintResults : raceItem.Results;
    if (!resultsList || resultsList.length < 4) {
      return { success: false, msg: "ข้อมูลผลแข่งทางการยังมีไม่ครบ 4 อันดับแรก" };
    }

    const formatDriver = (item) => (!item || !item.Driver) ? "" : `${item.Driver.givenName} ${item.Driver.familyName}`;
    const p1 = formatDriver(resultsList[0]);
    const p2 = formatDriver(resultsList[1]);
    const p3 = formatDriver(resultsList[2]);
    const p4 = formatDriver(resultsList[3]);
    // P5-P6 ใช้คิดคะแนน "คลาด 1-2 อันดับ" (นับเฉพาะคนที่ได้รับการจัดอันดับ ไม่นับคนออกจากการแข่ง)
    const classified = (item) => item && /^\d+$/.test(String(item.positionText || item.position || ""));
    const p5 = classified(resultsList[4]) ? formatDriver(resultsList[4]) : "";
    const p6 = classified(resultsList[5]) ? formatDriver(resultsList[5]) : "";
    let fl = "";

    if (!isSprint) {
      const flItem = resultsList.find(r => r.FastestLap && String(r.FastestLap.rank) === "1");
      if (flItem) fl = formatDriver(flItem);
    }

    return {
      success: true,
      msg: `ดึงผลแข่งของ ${raceItem.raceName} สำเร็จ!`,
      data: { raceId: raceId, type: targetRace.type, p1, p2, p3, p4, p5, p6, fl, url: raceItem.url || "" }
    };
  } catch (err) {
    return { success: false, msg: "Error: " + err.toString() };
  }
}

function adminSyncOfficialSchedule(pin, seasonYear) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  if (!raceSheet) return { success: false, msg: "ไม่พบชีต Races" };

  const season = String(seasonYear || sheetSeason_(raceSheet) || new Date().getFullYear());
  const races = fetchApiSchedule_(season);
  if (!races.length) return { success: false, msg: `API ยังไม่มีตารางปี ${season} (ตารางในชีตยังใช้ข้อมูลเดิม)` };

  const res = syncScheduleFromApi_(raceSheet, races, Date.now());
  if (!res.mismatch) PropertiesService.getScriptProperties().setProperty("SCHEDULE_SOURCE_" + season, "api");
  clearF1ServerCache();
  return { success: true, msg: `ซิงค์เวลาปิดรับจาก API สำเร็จ ${res.updated} รายการ` + (res.mismatch ? ` ⚠️ ปฏิทินใน API ต่างจากชีต: ${res.mismatch} (ไม่ได้แก้สนามเหล่านี้ ตรวจในชีต Races เอง)` : "") };
}

function saveResultAndCalculate(pin, resultData) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const res = calculateRace_(resultData);
  // แอดมินกรอกผลเอง = ผลนี้เป็นตัวจริง ระบบอัตโนมัติจะไม่ไปแก้ทับภายหลัง
  if (res && res.success && resultData && resultData.raceId) {
    PropertiesService.getScriptProperties().deleteProperty("AUTOCALC_" + String(resultData.raceId).trim());
  }
  return res;
}

// บันทึกผลจริง + ตัดคะแนนทั้งลีก (ใช้ทั้งตอนแอดมินกดเอง และตอนระบบอัตโนมัติ)
function calculateRace_(resultData) {
  if (!resultData || !resultData.raceId) return { success: false, msg: "ข้อมูลผลการแข่งขันไม่ครบถ้วน" };

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    autoUnsealRaceInSheetIfLocked_(ss, resultData.raceId); // ✅ ถอดรหัสเป็นชื่อปกติก่อนสำรองชีตและตัดคะแนน!
    createBackupSnapshot(ss, resultData.raceId);

    const pSheet = ss.getSheetByName("Players");
    const raceSheet = ss.getSheetByName("Races");
    const predSheet = ss.getSheetByName("Predictions");
    const leaderSheet = ss.getSheetByName("Leaderboard");

    ensureRaceColumns_(raceSheet);
    const rData = raceSheet.getRange(1, 1, raceSheet.getLastRow(), 13).getValues();
    if (!String(rData[0][11] || "").trim()) raceSheet.getRange(1, 12, 1, 2).setValues([["Result P5", "Result P6"]]);

    const targetId = String(resultData.raceId).trim();
    let raceRow = -1, raceDeadline = null;
    const actualsMap = {};
    for (let i = 1; i < rData.length; i++) {
      const rId = String(rData[i][0] || "").trim();
      if (rId === targetId) { raceRow = i + 1; raceDeadline = rData[i][3]; }
      if (String(rData[i][4] || "").trim() === 'CALCULATED') actualsMap[rId] = actualsFromRaceRow_(rData[i]);
    }
    if (raceRow === -1) return { success: false, msg: "ไม่พบสนามที่ต้องการตัดผล" };

    const isSprint = String(resultData.type || "").toLowerCase() === 'sprint';
    const gapMode = usesGapScoring_(raceDeadline, sheetSeasonFromRows_(rData));

    const numPredRows = (predSheet && predSheet.getLastRow() > 1) ? predSheet.getLastRow() - 1 : 0;
    const pData = numPredRows ? readPredRows_(predSheet) : [];
    const pickNameByKey = {};
    pData.forEach(row => [3, 4, 5, 6, 7].forEach(c => {
      const v = String(row[c] || "").trim();
      if (v && v.indexOf("🔒") !== 0 && !pickNameByKey[driverKey_(v)]) pickNameByKey[driverKey_(v)] = v;
    }));
    ["p1", "p2", "p3", "p4", "p5", "p6", "fl"].forEach(k => { resultData[k] = toPickName_(resultData[k], pickNameByKey); });

    raceSheet.getRange(raceRow, 5).setValue("CALCULATED");
    raceSheet.getRange(raceRow, 6).setValue(resultData.link || "");
    raceSheet.getRange(raceRow, 7, 1, 7).setValues([[
      resultData.p1,
      resultData.p2,
      resultData.p3,
      resultData.p4,
      isSprint ? "" : (resultData.fl || ""),
      resultData.p5 || "",
      resultData.p6 || ""
    ]]);

    const currentActuals = {
      p1: driverKey_(resultData.p1), p2: driverKey_(resultData.p2),
      p3: driverKey_(resultData.p3), p4: driverKey_(resultData.p4),
      fl: isSprint ? "" : driverKey_(resultData.fl),
      p5: driverKey_(resultData.p5), p6: driverKey_(resultData.p6)
    };
    actualsMap[targetId] = currentActuals;

    const playerScores = {};
    const playerTeams = {};
    const playerExactHits = {};
    const canonicalNameMap = {};
    const scoresByRace = {};

    if (pSheet && pSheet.getLastRow() > 1) {
      const pValues = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 3).getValues();
      pValues.forEach(r => {
        const pName = String(r[0] || "").trim();
        if (pName) {
          canonicalNameMap[pName.toLowerCase()] = pName;
          playerScores[pName] = Number(r[1]) || 0;
          playerTeams[pName] = String(r[2] || "Ferrari").trim();
          playerExactHits[pName] = 0;
        }
      });
    }

    if (numPredRows) {
      const scoreColumnValues = [];

      for (let i = 0; i < pData.length; i++) {
        const rowRaceId = String(pData[i][2] || "").trim();
        let rowScore = pData[i][8];

        if (rowRaceId === targetId) {
          rowScore = scorePrediction_(
            [pData[i][3], pData[i][4], pData[i][5], pData[i][6]], pData[i][7],
            currentActuals, isSprint, gapMode, gapMode && isDrsRow_(pData[i])
          ).score;
        }
        scoreColumnValues.push([rowScore]);

        const rawPlayer = String(pData[i][1] || "").trim();
        const player = canonicalNameMap[rawPlayer.toLowerCase()] || rawPlayer;
        if (player && rowScore !== "" && !isNaN(Number(rowScore))) {
          playerScores[player] = (playerScores[player] || 0) + Number(rowScore);
          const act = actualsMap[rowRaceId];
          if (act) {
            scoresByRace[rowRaceId] = scoresByRace[rowRaceId] || {};
            scoresByRace[rowRaceId][player] = (scoresByRace[rowRaceId][player] || 0) + Number(rowScore);
            [act.p1, act.p2, act.p3, act.p4].forEach((ad, k) => {
              if (ad && driverKey_(pData[i][3 + k]) === ad) playerExactHits[player] = (playerExactHits[player] || 0) + 1;
            });
          }
        }
      }

      predSheet.getRange(2, 9, numPredRows, 1).setValues(scoreColumnValues);
    }

    const ranking = rankPlayers_(Object.keys(playerScores), playerScores, playerExactHits, weeklyWinsFrom_(scoresByRace));

    if (leaderSheet) {
      if (leaderSheet.getLastRow() > 1) {
        leaderSheet.getRange(2, 1, leaderSheet.getLastRow() - 1, 4).clearContent();
      }
      if (ranking.sorted.length > 0) {
        const finalRows = ranking.sorted.map(name => [ranking.ranks[name], name, playerScores[name], playerTeams[name] || "Ferrari"]);
        leaderSheet.getRange(2, 1, finalRows.length, 4).setValues(finalRows);
      }
    }

    clearF1ServerCache();
    return { success: true, msg: "บันทึกผล สำรองข้อมูล และตัดคะแนนเรียบร้อย!" + (gapMode ? " (กติกาใหม่)" : "") };
  } catch (err) {
    return { success: false, msg: "เกิดข้อผิดพลาดขณะตัดคะแนน: " + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// =========================================================
// 🗓️ ขึ้นฤดูกาลใหม่ + ตารางแข่ง (API ก่อน ถ้ายังไม่มีใช้ไฟล์สำรอง data/schedule-<ปี>.json)
// ปุ่ม "ดึงตาราง" ในหน้าแอดมิน:
//   1) ดึงตารางปีใหม่ (Jolpica → ถ้ายังไม่มี ใช้ไฟล์สำรองที่หน้าเว็บส่งมา)
//   2) ถ้าชีต Races ยังเป็นปีเก่า: เก็บถาวรเป็นชีต Archive_<ปีเก่า>_* แล้วล้างคำทาย/ตารางคะแนนให้ปีใหม่เริ่มจาก 0
//   3) สร้างแถวสนามปีใหม่ในชีต Races
// ระบบอัตโนมัติรายชั่วโมงจะเช็ก API ทุก 6 ชม. ถ้าตารางมาจากไฟล์สำรอง พอ API มีข้อมูลก็อัปเดตเวลาปิดรับให้เอง
// =========================================================
const ARCHIVE_SHEETS = ["Races", "Predictions", "Leaderboard", "TrackInfo", "TrackMedia"];
const SCHEDULE_API_CHECK_HOURS = 6;

// ปีของตารางในชีต Races = ปีที่พบมากที่สุดในเวลาปิดรับ (คอลัมน์ D) / ไม่มีแถว = null
function sheetSeasonFromRows_(rows) {
  const count = {};
  rows.forEach(r => {
    if (!String(r[0] || "").trim() || !r[3]) return;
    // วันที่จากชีต (Date) หรือข้อความ "YYYY-MM-DD HH:mm:ss" ที่ระบบเขียนลงตอนสร้างตาราง
    const isDate = Object.prototype.toString.call(r[3]) === "[object Date]";
    const d = isDate ? new Date(r[3].getTime()) : new Date(String(r[3]).replace(" ", "T"));
    if (!isNaN(d.getTime())) count[d.getFullYear()] = (count[d.getFullYear()] || 0) + 1;
  });
  const years = Object.keys(count);
  if (!years.length) return null;
  return Number(years.sort((a, b) => count[b] - count[a] || b - a)[0]);
}

function sheetSeason_(raceSheet) {
  if (!raceSheet || raceSheet.getLastRow() <= 1) return null;
  return sheetSeasonFromRows_(raceSheet.getRange(2, 1, raceSheet.getLastRow() - 1, 5).getValues());
}

// ตารางจาก Jolpica (ไม่มี/ดึงไม่ได้ = [])
function fetchApiSchedule_(season) {
  try {
    const resp = UrlFetchApp.fetch(`${JOLPICA_BASE_URL}/${season}.json?limit=100`, { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) return [];
    const json = JSON.parse(resp.getContentText());
    const races = (json.MRData && json.MRData.RaceTable && json.MRData.RaceTable.Races) || [];
    return races.filter(r => String(r.season) === String(season));
  } catch (e) {
    return [];
  }
}

// ไฟล์สำรอง (รูปแบบ data/schedule-<ปี>.json) → รูปแบบเดียวกับ Jolpica / ข้อมูลไม่ครบ = { error }
function scheduleFromFallback_(season, fb) {
  if (!fb || typeof fb !== "object") return { error: "ไม่มีไฟล์ตารางสำรอง" };
  if (String(fb.season) !== String(season)) return { error: `ไฟล์ตารางสำรองเป็นปี ${fb.season} ไม่ใช่ ${season}` };
  const list = Array.isArray(fb.races) ? fb.races : [];
  if (!list.length || list.length > 30) return { error: "ไฟล์ตารางสำรองไม่มีรายการสนาม" };
  const toSess = function(sess) {
    const d = sess && sess.utc ? new Date(sess.utc) : null;
    if (!d || isNaN(d.getTime())) return null;
    const iso = d.toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 19) + "Z" };
  };
  const races = [];
  for (let i = 0; i < list.length; i++) {
    const r = list[i] || {};
    const round = parseInt(r.round, 10);
    const s = r.sessions || {};
    const q = toSess(s.qualifying), race = toSess(s.race), sprint = toSess(s.sprint);
    if (round !== i + 1) return { error: `ไฟล์ตารางสำรอง: ลำดับสนามต้องเรียง 1, 2, 3 … (แถวที่ ${i + 1})` };
    if (!r.raceName || !q || !race) return { error: `ไฟล์ตารางสำรอง: สนามที่ ${round} ข้อมูลไม่ครบ` };
    if (r.isSprintWeekend && !sprint) return { error: `ไฟล์ตารางสำรอง: สนามที่ ${round} ไม่มีเวลา Sprint` };
    const out = {
      season: String(season), round: String(round), raceName: String(r.raceName).slice(0, 80),
      Circuit: { circuitId: String(r.circuitId || ""), circuitName: String(r.circuitName || ""), Location: { country: String(r.country || "") } },
      date: race.date, time: race.time, Qualifying: q
    };
    if (r.isSprintWeekend) out.Sprint = sprint;
    races.push(out);
  }
  return { races: races };
}

// เวลาปิดรับของสนาม (ใช้ทั้ง Sprint และ Main): 1 ชม. ก่อน Qualifying
// สุดสัปดาห์ที่มี Sprint: ปิดพร้อมกัน 1 ชม. ก่อน Sprint Race (วันเสาร์ หลังรู้ผล Sprint Qualifying แล้ว)
function raceDeadlineOf_(r) {
  const toDl = function(sess) {
    if (!sess || !sess.date || !sess.time) return "";
    const dt = new Date(`${sess.date}T${sess.time}`);
    return isNaN(dt.getTime()) ? "" : Utilities.formatDate(new Date(dt.getTime() - 3600000), "Asia/Bangkok", "yyyy-MM-dd HH:mm:ss");
  };
  let dl = toDl(r.Qualifying);
  if (r.Sprint) {
    const sprintDl = toDl(r.Sprint);
    if (sprintDl && (!dl || sprintDl < dl)) dl = sprintDl;
  }
  return dl;
}

function raceRowsFromSchedule_(races) {
  const rows = [];
  races.forEach(r => {
    const id = "R" + String(parseInt(r.round, 10)).padStart(2, "0");
    const dl = raceDeadlineOf_(r);
    const status = rows.length === 0 ? "OPEN" : "CLOSED";
    if (r.Sprint) rows.push([`${id}-SPRINT`, `${r.raceName} (Sprint)`, "Sprint", dl, status, "", "", "", "", "", "", "", ""]);
    rows.push([`${id}-MAIN`, r.raceName, "Main", dl, status, "", "", "", "", "", "", "", ""]);
  });
  return rows;
}

// ชื่อสนามสำหรับเทียบข้ามปี ("São Paulo Grand Prix (Sprint)" → "sao paulo")
function raceNameKey_(name) {
  return normalizeDriverStr(name).replace(/\(sprint\)/g, "").replace(/grand prix|\bgp\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

// เทียบตาราง API กับแถวในชีต แล้วอัปเดตชื่อ + เวลาปิดรับ
// ไม่แตะสนามที่ตัดคะแนนแล้ว หรือปิดรับไปแล้ว / ถ้าโครงปฏิทินต่างกัน (สนาม/Sprint/ชื่อไม่ตรง) จะไม่แก้สนามนั้น และบอกใน mismatch
function syncScheduleFromApi_(raceSheet, races, now) {
  ensureRaceColumns_(raceSheet);
  const last = raceSheet.getLastRow();
  const rows = last > 1 ? raceSheet.getRange(2, 1, last - 1, 5).getValues() : [];
  const byRound = {};
  races.forEach(r => { byRound[parseInt(r.round, 10)] = r; });
  const sheetRounds = {};
  rows.forEach(r => {
    const m = String(r[0] || "").trim().match(/^R0*(\d+)-(MAIN|SPRINT)$/i);
    if (m) (sheetRounds[+m[1]] = sheetRounds[+m[1]] || {})[m[2].toUpperCase()] = String(r[1] || "");
  });

  const bad = {};
  Object.keys(sheetRounds).forEach(n => {
    const api = byRound[n], sh = sheetRounds[n];
    if (!api) { bad[n] = "API ไม่มีสนามที่ " + n; return; }
    if (!!api.Sprint !== !!sh.SPRINT) { bad[n] = "สนามที่ " + n + (api.Sprint ? " API มี Sprint" : " API ไม่มี Sprint"); return; }
    if (sh.MAIN && raceNameKey_(sh.MAIN) !== raceNameKey_(api.raceName)) bad[n] = "สนามที่ " + n + " API เป็น " + api.raceName;
  });
  Object.keys(byRound).forEach(n => { if (!sheetRounds[n]) bad[n] = "API มีสนามที่ " + n + " เพิ่ม"; });

  let updated = 0;
  rows.forEach((r, i) => {
    const m = String(r[0] || "").trim().match(/^R0*(\d+)-(MAIN|SPRINT)$/i);
    if (!m || bad[+m[1]]) return;
    const status = String(r[4] || "").trim().toUpperCase();
    const cur = r[3] instanceof Date ? r[3] : (r[3] ? new Date(String(r[3]).replace(" ", "T") + "+07:00") : null);
    if (status === "CALCULATED" || (cur && !isNaN(cur.getTime()) && cur.getTime() <= now)) return;
    const api = byRound[+m[1]];
    const dl = raceDeadlineOf_(api);
    const name = m[2].toUpperCase() === "SPRINT" ? `${api.raceName} (Sprint)` : api.raceName;
    const curStr = cur && !isNaN(cur.getTime()) ? Utilities.formatDate(cur, "Asia/Bangkok", "yyyy-MM-dd HH:mm:ss") : "";
    if (dl && (dl !== curStr || name !== String(r[1] || ""))) {
      raceSheet.getRange(i + 2, 2).setValue(name);
      raceSheet.getRange(i + 2, 4).setValue(dl);
      updated++;
    }
  });
  const mismatch = Object.keys(bad).sort((a, b) => a - b).map(n => bad[n]).join(", ");
  return { updated: updated, mismatch: mismatch };
}

// เก็บฤดูกาลเก่าเป็นชีต Archive_<ปี>_* แล้วล้างข้อมูลที่ใช้คิดคะแนน (คำทาย, ตารางคะแนน, คะแนนตั้งต้น)
function archiveSeason_(ss, oldSeason) {
  const names = ARCHIVE_SHEETS.concat(["Standings"]).map(n => `Archive_${oldSeason}_${n}`);
  const exists = names.filter(n => ss.getSheetByName(n));
  if (exists.length) return { error: `มีชีต ${exists.join(", ")} อยู่แล้ว (เคยเก็บถาวรปี ${oldSeason} ไปแล้ว) ตรวจสอบชีตแล้วลบหรือเปลี่ยนชื่อชีตนั้นก่อน` };

  // ตารางคะแนนสุดท้ายของปีเก่า (คิดแบบเดียวกับหน้า STANDINGS ในแอป)
  const finalData = getInitDataFromSheets();
  const pSheet = ss.getSheetByName("Players");
  const baseScore = {};
  if (pSheet && pSheet.getLastRow() > 1) {
    pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 2).getValues().forEach(r => {
      const n = String(r[0] || "").trim();
      if (n) baseScore[n] = Number(r[1]) || 0;
    });
  }

  const copied = [];
  ARCHIVE_SHEETS.forEach(n => {
    const src = ss.getSheetByName(n);
    if (!src) return;
    const copy = src.copyTo(ss).setName(`Archive_${oldSeason}_${n}`);
    if (copy.getLastRow() !== src.getLastRow()) throw new Error("คัดลอกชีต " + n + " ไม่ครบ");
    copied.push(copy.getName());
  });
  const st = ss.insertSheet(`Archive_${oldSeason}_Standings`);
  const stRows = [["อันดับ", "ผู้เล่น", "คะแนนรวม", "คะแนนตั้งต้น (ชีต Players)", "ทีม"]]
    .concat((finalData.leaderboard || []).map(r => [r[0], r[1], r[2], baseScore[r[1]] || 0, r[4]]));
  st.getRange(1, 1, stRows.length, 5).setValues(stRows);
  copied.push(st.getName());

  // ล้างของปีเก่าออกจากชีตที่ใช้งาน (สำเนาอยู่ในชีต Archive แล้ว)
  const predSheet = ss.getSheetByName("Predictions");
  const predCount = predSheet ? Math.max(0, predSheet.getLastRow() - 1) : 0;
  if (predCount) predSheet.getRange(2, 1, predCount, predSheet.getLastColumn()).clearContent();
  const leaderSheet = ss.getSheetByName("Leaderboard");
  if (leaderSheet && leaderSheet.getLastRow() > 1) leaderSheet.getRange(2, 1, leaderSheet.getLastRow() - 1, leaderSheet.getLastColumn()).clearContent();
  if (pSheet && pSheet.getLastRow() > 1) {
    const col = pSheet.getRange(2, 3, pSheet.getLastRow() - 1, 1);
    col.setValues(col.getValues().map(r => [String(r[0]) === "" ? "" : 0]));
  }
  return { copied: copied, predictions: predCount, players: (finalData.leaderboard || []).length };
}

// TrackInfo / TrackMedia ผูกกับรหัสสนาม: ย้ายข้อมูลของสนามเดียวกัน (เทียบชื่อ) ไปรหัสใหม่ สนามที่ไม่มีในปีใหม่เอาออก (สำเนาอยู่ใน Archive)
function remapTrackSheets_(ss, oldRows, newRows) {
  const oldName = {}, newId = {};
  oldRows.forEach(r => { const id = String(r[0] || "").trim(); if (id) oldName[id] = raceNameKey_(r[1]) + "|" + (/-SPRINT$/i.test(id) ? "S" : "M"); });
  newRows.forEach(r => { newId[raceNameKey_(r[1]) + "|" + (/-SPRINT$/i.test(r[0]) ? "S" : "M")] = r[0]; });
  let moved = 0;
  ["TrackInfo", "TrackMedia"].forEach(n => {
    const sh = ss.getSheetByName(n);
    if (!sh || sh.getLastRow() <= 1) return;
    const width = sh.getLastColumn();
    const data = sh.getRange(2, 1, sh.getLastRow() - 1, width).getValues();
    const kept = [];
    data.forEach(r => {
      const id = newId[oldName[String(r[0] || "").trim()]];
      if (id) { r[0] = id; kept.push(r); }
    });
    sh.getRange(2, 1, data.length, width).clearContent();
    if (kept.length) sh.getRange(2, 1, kept.length, width).setValues(kept);
    moved += kept.length;
  });
  return moved;
}

function adminSetupNewSeasonCalendar(pin, seasonYear, fallback) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  const season = String(seasonYear || new Date().getFullYear());
  if (!/^20\d\d$/.test(season)) return { success: false, msg: "ปีไม่ถูกต้อง" };

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const raceSheet = ss.getSheetByName("Races");
    if (!raceSheet) return { success: false, msg: "ไม่พบชีต Races" };
    ensureRaceColumns_(raceSheet);

    // 1) ตารางปีใหม่: API ก่อน ถ้ายังไม่มีใช้ไฟล์สำรอง
    let races = fetchApiSchedule_(season);
    let source = "api";
    if (!races.length) {
      const fb = scheduleFromFallback_(season, fallback);
      if (fb.error) return { success: false, msg: `API ยังไม่มีตารางปี ${season} และ${fb.error}` };
      races = fb.races;
      source = "fallback";
    }

    // 2) ตารางในชีตตอนนี้เป็นปีไหน
    const last = raceSheet.getLastRow();
    const oldRows = last > 1 ? raceSheet.getRange(2, 1, last - 1, 13).getValues().filter(r => String(r[0] || "").trim()) : [];
    const oldSeason = sheetSeasonFromRows_(oldRows);
    const predSheet = ss.getSheetByName("Predictions");
    const predCount = predSheet ? Math.max(0, predSheet.getLastRow() - 1) : 0;
    let archived = null;

    if (oldSeason && oldSeason > Number(season)) {
      return { success: false, msg: `ตารางในชีตเป็นปี ${oldSeason} ซึ่งใหม่กว่าปี ${season} ที่เลือก` };
    } else if (oldSeason && oldSeason === Number(season)) {
      const calculated = oldRows.some(r => String(r[4] || "").trim().toUpperCase() === "CALCULATED");
      if (predCount || calculated) return { success: false, msg: `ตารางปี ${season} มีคำทายแล้ว สร้างใหม่ไม่ได้ (ถ้าจะอัปเดตเวลาจาก API ให้ใช้การซิงค์เวลาแทน)` };
    } else if (oldSeason) {
      archived = archiveSeason_(ss, oldSeason);
      if (archived.error) return { success: false, msg: archived.error };
    } else if (predCount) {
      return { success: false, msg: "ชีต Predictions ยังมีคำทายค้างอยู่ แต่ชีต Races ว่าง ตรวจสอบชีตก่อน" };
    }

    // 3) เขียนตารางปีใหม่
    const newRows = raceRowsFromSchedule_(races);
    if (raceSheet.getLastRow() > 1) raceSheet.getRange(2, 1, raceSheet.getLastRow() - 1, 13).clearContent();
    raceSheet.getRange(2, 1, newRows.length, 13).setValues(newRows);
    const moved = archived ? remapTrackSheets_(ss, oldRows, newRows) : 0;

    const props = PropertiesService.getScriptProperties();
    props.setProperty("SCHEDULE_SOURCE_" + season, source);
    props.deleteProperty("SCHEDULE_MISMATCH_" + season);
    clearF1ServerCache();

    let msg = `สร้างตารางปี ${season} สำเร็จ (${races.length} สนาม / ${newRows.length} เซสชันทายผล) จาก${source === "api" ? " API" : "ไฟล์สำรอง: ระบบจะเปลี่ยนเป็นเวลาจาก API ให้เองเมื่อ API มีข้อมูล"}`;
    if (archived) msg += ` · เก็บปี ${oldSeason} ไว้ที่ชีต Archive_${oldSeason}_… (คำทาย ${archived.predictions} แถว, ผู้เล่น ${archived.players} คน) ตารางคะแนนปี ${season} เริ่มจาก 0 · ย้ายข้อมูลสนามเดิม ${moved} แถว`;
    return { success: true, msg: msg, season: Number(season), source: source };
  } catch (err) {
    return { success: false, msg: "Error: " + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// ระบบอัตโนมัติ: ตารางที่มาจากไฟล์สำรอง → เช็ก API ทุก 6 ชม. พอมีข้อมูลก็อัปเดตเวลาปิดรับ (เฉพาะสนามที่ยังไม่ปิดรับ)
function autoSyncScheduleFromApi_(sheet, log) {
  const season = sheetSeason_(sheet);
  if (!season) return;
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("SCHEDULE_SOURCE_" + season) !== "fallback") return;
  const lastCheck = Number(props.getProperty("SCHEDULE_API_CHECK_AT") || 0);
  if (Date.now() - lastCheck < SCHEDULE_API_CHECK_HOURS * 3600000) return;
  props.setProperty("SCHEDULE_API_CHECK_AT", String(Date.now()));

  const races = fetchApiSchedule_(season);
  if (!races.length) return;
  const res = syncScheduleFromApi_(sheet, races, Date.now());
  if (res.updated) clearF1ServerCache();
  if (res.mismatch) {
    if (props.getProperty("SCHEDULE_MISMATCH_" + season) !== res.mismatch) {
      props.setProperty("SCHEDULE_MISMATCH_" + season, res.mismatch);
      log.push([new Date(), "ตาราง " + season, "API ต่างจากตารางสำรอง",
        "อัปเดตเวลา " + res.updated + " รายการ · สนามที่ไม่ได้แก้ (ตรวจในชีต Races เอง): " + res.mismatch]);
    }
    return;
  }
  props.setProperty("SCHEDULE_SOURCE_" + season, "api");
  log.push([new Date(), "ตาราง " + season, "เปลี่ยนเป็นตารางทางการจาก API", "อัปเดตเวลาปิดรับ " + res.updated + " รายการ"]);
}

// =========================================================
// 🚀 CACHE MANAGEMENT FUNCTIONS
// =========================================================
function getCachedInitData() {
  const cache = CacheService.getScriptCache();
  let data = safeParse(cache.get(CACHE_KEY));
  if (!data) {
    data = getInitDataFromSheets();
    try {
      cache.put(CACHE_KEY, JSON.stringify(data), 120);
    } catch (e) {}
  }
  if (isTestCopy_()) data.testCopy = true; // แอปในโหมดทดสอบเช็กว่าคุยกับชีตทดสอบจริง
  return data;
}

function clearF1ServerCache() {
  const cache = CacheService.getScriptCache();
  cache.removeAll([
    CACHE_KEY,
    "F1_INIT_DATA_V1",
    "cache_track_info",
    "cache_track_media",
    "cache_driver_stats",
    "season_recap_v2"
  ]);
}

// =========================================================
// 🤖 RACE ENGINEER AI (Live Data + Chat Memory + Secure Key)
// =========================================================
function askRaceEngineer(clientData) {
  const GROQ_API_KEY = PropertiesService.getScriptProperties().getProperty('GROQ_API_KEY') || "";
  if (!GROQ_API_KEY) {
    return {
      success: true,
      message: "⚠️ ระบบวิทยุ Pit Wall ยังไม่ได้ตั้งค่า GROQ_API_KEY ใน Script Properties (กรุณาแจ้ง Admin รันฟังก์ชัน setupSystemSecrets)"
    };
  }

  const playerName = (clientData && clientData.playerName) ? String(clientData.playerName).trim().substring(0, 40) : "Driver";
  const currentMessage = (clientData && clientData.message) ? String(clientData.message).trim().substring(0, 500) : "ขอโพยสนามนี้หน่อย";

  // ⏱️ กันยิงรัวๆ จนโควตา Groq/Apps Script หมด: คนละ 10 ข้อความ / 10 นาที และทั้งลีกรวม 80 ข้อความ / 10 นาที
  if (isRateLimited_("ai_player_" + playerName.toLowerCase(), 10, 600) || isRateLimited_("ai_global", 80, 600)) {
    return { success: true, message: "📻 [BOX BOX]: วิทยุใช้งานหนักเกินไป กรุณารอสักครู่แล้วลองใหม่" };
  }
  let raceName = (clientData && clientData.raceName && clientData.raceName !== "สนามถัดไป")
    ? String(clientData.raceName).trim()
    : "";

  let trackContext = "";
  let liveApiContext = "-";
  let lastRaceContext = "-";
  let liveNewsContext = "-";
  let playerRankContext = "ยังไม่มีอันดับ";

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const initData = getCachedInitData();
    if (initData && Array.isArray(initData.leaderboard)) {
      const pRow = initData.leaderboard.find(r => String(r[1]).toLowerCase() === playerName.toLowerCase());
      if (pRow) {
        playerRankContext = `อันดับที่ ${pRow[0]} จาก ${initData.leaderboard.length} (${pRow[2]} PTS)`;
      }
    }

    if (!raceName && initData && Array.isArray(initData.races)) {
      const openRace = initData.races.find(r => r.status === "OPEN") || initData.races[0];
      if (openRace) raceName = openRace.name;
    }
    if (!raceName) raceName = "Next Grand Prix";

    const rSheet = ss.getSheetByName("Races");
    const tSheet = ss.getSheetByName("TrackInfo");
    if (rSheet && tSheet && rSheet.getLastRow() > 1 && tSheet.getLastRow() > 1) {
      const rData = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 2).getValues();
      const matchedRace = rData.find(r =>
        raceName.toLowerCase().includes(String(r[1]).toLowerCase()) ||
        String(r[1]).toLowerCase().includes(raceName.toLowerCase())
      );
      if (matchedRace) {
        const rId = String(matchedRace[0]).trim();
        const fallbackMainId = rId.replace(/-SPRINT$/i, "-MAIN");
        const tData = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, 7).getValues();
        const tInfo = tData.find(t => String(t[0]).trim() === rId || String(t[0]).trim() === fallbackMainId);
        if (tInfo) {
          trackContext = `แทร็ก: ${tInfo[1]}, ยาง: ${tInfo[2]}, Safety Car: ${tInfo[3]}, จุดสังเกต: ${tInfo[6] || '-'}`;
        }
      }
    }

    const resStandings = UrlFetchApp.fetch("https://api.jolpi.ca/ergast/f1/current/driverStandings.json", { muteHttpExceptions: true });
    if (resStandings.getResponseCode() === 200) {
      const data = JSON.parse(resStandings.getContentText());
      const lists = data.MRData && data.MRData.StandingsTable && data.MRData.StandingsTable.StandingsLists;
      if (lists && lists.length > 0) {
        const standings = lists[0].DriverStandings;
        liveApiContext = "ผู้นำคะแนนโลก: " + standings.slice(0, 5).map(d => `${d.Driver.familyName} (${d.points})`).join(", ");
      }
    }

    const resLast = UrlFetchApp.fetch("https://api.jolpi.ca/ergast/f1/current/last/results.json", { muteHttpExceptions: true });
    if (resLast.getResponseCode() === 200) {
      const dataLast = JSON.parse(resLast.getContentText());
      const racesArr = dataLast.MRData && dataLast.MRData.RaceTable && dataLast.MRData.RaceTable.Races;
      if (racesArr && racesArr[0] && racesArr[0].Results && racesArr[0].Results.length >= 3) {
        const res = racesArr[0].Results;
        lastRaceContext = `สนามล่าสุด (${racesArr[0].raceName}): P1=${res[0].Driver.familyName}, P2=${res[1].Driver.familyName}, P3=${res[2].Driver.familyName}`;
      }
    }

    const searchQuery = encodeURIComponent(`F1 ${raceName} Grand Prix practice qualifying`);
    const rssUrl = `https://news.google.com/rss/search?q=${searchQuery}&hl=en-US&gl=US&ceid=US:en`;
    const rssRes = UrlFetchApp.fetch(rssUrl, { muteHttpExceptions: true });
    if (rssRes.getResponseCode() === 200) {
      const xml = rssRes.getContentText();
      const titles = [];
      const re = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g;
      let m;
      while ((m = re.exec(xml)) && titles.length < 4) {
        if (m[1]) titles.push(m[1]);
      }
      if (titles.length > 0) liveNewsContext = titles.join(" | ");
    }
  } catch (e) {
    console.log("AI Context Fetch Warning:", e);
  }

  const systemPrompt = `คุณคือ Head Race Engineer และเซียนวิเคราะห์เกมทายผล F1 ประจำ Pit Wall คุยกับผู้เล่นชื่อ "${playerName}" สำหรับการแข่งขันสนาม "${raceName}"
[F1 2026 DRIVER & TEAM ROSTER (อ้างอิงสังกัดทีมตามนี้เท่านั้น ห้ามแต่งเองเด็ดขาด!)]
- Mercedes: George Russell, Kimi Antonelli
- Ferrari: Charles Leclerc, Lewis Hamilton
- Red Bull Racing: Max Verstappen, Isack Hadjar
- McLaren: Lando Norris, Oscar Piastri
- Aston Martin: Fernando Alonso, Lance Stroll
- Alpine: Pierre Gasly, Franco Colapinto
- Williams: Alexander Albon, Carlos Sainz
- VCARB: Liam Lawson, Arvid Lindblad
- Audi (Sauber): Nico Hülkenberg, Gabriel Bortoleto
- Haas: Oliver Bearman, Rafael Camara
- Cadillac: Sergio Pérez, Valtteri Bottas
[DATA DASHBOARD]
- สถานะผู้เล่นในลีก: ${playerRankContext}
- ข้อมูลสนาม & สภาพแทร็ก: ${trackContext || "อ้างอิงตามธรรมชาติของแทร็กนี้"}
- ผลงานสนามล่าสุด: ${lastRaceContext}
- คะแนนสะสมโลก: ${liveApiContext}
- ข่าวความเคลื่อนไหวล่าสุด: ${liveNewsContext}
[กฎเหล็กในการตอบ]
1. ห้ามแนะนำการขับรถหรือเซ็ตอัพปีกรถแข่ง เพราะนี่คือเกมทายผลลัพธ์ (P1-P4 และ Fastest Lap)
2. สรุปวิเคราะห์กระชับ คมคาย ใช้ศัพท์เทคนิค F1 (เช่น Long Run Pace, Undercut, Safety Car, Degradation) ความยาวไม่เกิน 6-7 บรรทัด เป็นภาษาไทย
3. ห้ามมโนข้อมูลนอกเหนือจาก Roster 2026 และข่าว/คะแนนสะสมด้านบน
4. หากผู้เล่นขอโพย ให้ฟันธง P1, P2, P3, P4 + Fastest Lap พร้อมเหตุผลสั้นๆ เชิงกลยุทธ์ (กติกาลีกนี้อนุญาตให้ทายนักแข่งซ้ำอันดับเพื่อดักแต้มเซฟความเสี่ยงได้ หากผู้เล่นถามหากลยุทธ์เซฟแต้ม)`;

  const safeHistory = [];
  if (clientData && Array.isArray(clientData.chatHistory)) {
    clientData.chatHistory.slice(-4).forEach(h => {
      if (h && (h.role === "user" || h.role === "assistant") && h.content) {
        safeHistory.push({ role: h.role, content: String(h.content).substring(0, 600) });
      }
    });
  }

  const messages = [
    { role: "system", content: systemPrompt },
    ...safeHistory,
    { role: "user", content: currentMessage }
  ];

  const modelsToTry = [
    "llama-3.3-70b-versatile",
    "openai/gpt-oss-120b",
    "llama-3.1-8b-instant"
  ];

  const url = "https://api.groq.com/openai/v1/chat/completions";
  let lastError = "";

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const payload = {
      model: model,
      messages: messages,
      temperature: 0.35,
      max_tokens: 900
    };
    if (model.indexOf("gpt-oss") !== -1) payload.reasoning_effort = "low";

    const options = {
      method: "post",
      headers: { "Authorization": "Bearer " + GROQ_API_KEY.trim() },
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    try {
      const response = UrlFetchApp.fetch(url, options);
      const statusCode = response.getResponseCode();
      const responseText = response.getContentText();
      if (statusCode === 200) {
        const json = JSON.parse(responseText);
        const content = json.choices && json.choices[0] && json.choices[0].message
          ? json.choices[0].message.content
          : "";
        if (typeof content === "string" && content.trim()) {
          return { success: true, message: content.trim() };
        }
        lastError = `[${model}] HTTP 200 แต่ข้อความว่าง`;
      } else {
        lastError = `[${model}] HTTP ${statusCode}`;
      }
    } catch (err) {
      lastError = err.toString();
    }
  }

  console.error("askRaceEngineer failed:", lastError);
  return { success: true, message: "⚠️ [RADIO INTERFERENCE]: สัญญาณเชื่อมต่อ AI ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง" };
}
// =========================================================
// 🏆 OFFICIAL F1 WDC & WCC STANDINGS PROXY (WITH 10-MIN CACHE)
// =========================================================
function getF1OfficialStandingsServer() {
  const cache = CacheService.getScriptCache();
  const cached = safeParse(cache.get("cache_f1_official_standings_v1"));
  if (cached && cached.drivers && cached.drivers.length > 0) {
    return cached;
  }

  let drivers = [];
  let constructors = [];

  const driverUrls = [
    "https://api.jolpi.ca/ergast/f1/current/driverStandings.json",
    "https://api.jolpi.ca/ergast/f1/2026/driverStandings.json"
  ];
  const teamUrls = [
    "https://api.jolpi.ca/ergast/f1/current/constructorStandings.json",
    "https://api.jolpi.ca/ergast/f1/2026/constructorStandings.json"
  ];

  for (let i = 0; i < driverUrls.length; i++) {
    try {
      const res = UrlFetchApp.fetch(driverUrls[i], { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) {
        const json = JSON.parse(res.getContentText());
        const lists = json && json.MRData && json.MRData.StandingsTable && json.MRData.StandingsTable.StandingsLists;
        if (lists && lists.length > 0 && lists[0].DriverStandings && lists[0].DriverStandings.length > 0) {
          drivers = lists[0].DriverStandings;
          break;
        }
      }
    } catch (e) {}
  }

  for (let i = 0; i < teamUrls.length; i++) {
    try {
      const res = UrlFetchApp.fetch(teamUrls[i], { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) {
        const json = JSON.parse(res.getContentText());
        const lists = json && json.MRData && json.MRData.StandingsTable && json.MRData.StandingsTable.StandingsLists;
        if (lists && lists.length > 0 && lists[0].ConstructorStandings && lists[0].ConstructorStandings.length > 0) {
          constructors = lists[0].ConstructorStandings;
          break;
        }
      }
    } catch (e) {}
  }

  const payload = { success: true, drivers: drivers, constructors: constructors };
  if (drivers.length > 0 || constructors.length > 0) {
    try { cache.put("cache_f1_official_standings_v1", JSON.stringify(payload), 600); } catch (e) {}
  }
  return payload;
}
// =========================================================
// 🖼️ ADMIN EXPORT ALL PREDICTIONS (LOCKED UNTIL PARC FERMÉ / DEADLINE)
// =========================================================
function adminExportPredictions(pin, raceId) {
  { const pinErr = adminPinError_(pin); if (pinErr) return { success: false, msg: pinErr }; }
  if (!raceId) return { success: false, msg: "กรุณาเลือกสนามแข่งขัน" };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  const predSheet = ss.getSheetByName("Predictions");
  const pSheet = ss.getSheetByName("Players");

  let raceName = String(raceId);
  let raceType = "Main";
  let deadline = null;
  let status = "OPEN";
  let foundRace = false;

  if (raceSheet && raceSheet.getLastRow() > 1) {
    const rData = raceSheet.getRange(2, 1, raceSheet.getLastRow() - 1, 5).getValues();
    for (let i = 0; i < rData.length; i++) {
      if (String(rData[i][0]).trim() === String(raceId).trim()) {
        foundRace = true;
        raceName = String(rData[i][1] || raceId).trim();
        raceType = String(rData[i][2] || "Main").trim();
        deadline = rData[i][3] ? new Date(rData[i][3]) : null;
        status = String(rData[i][4] || "").trim().toUpperCase();
        break;
      }
    }
  }

  if (!foundRace) {
    return { success: false, msg: "ไม่พบข้อมูลสนามนี้ในระบบ" };
  }

  // 🔒 กฎเหล็ก Fair Play (Parc Fermé): ห้ามแอดมินดูหรือส่งออกรูปโพยจนกว่าจะหมดเวลาทายผล หรือปิดรับคำทายแล้วเท่านั้น!
  const now = new Date();
  const isPastDeadline = deadline && !isNaN(deadline.getTime()) && now > deadline;
  const isRaceLocked = (status !== "OPEN") || isPastDeadline;

  if (!isRaceLocked) {
    let dlText = "";
    if (deadline && !isNaN(deadline.getTime())) {
      dlText = " (ปลดล็อกเวลา " + Utilities.formatDate(deadline, "Asia/Bangkok", "dd/MM/yyyy HH:mm") + " น.)";
    }
    return {
      success: false,
      msg: "🔒 PARC FERMÉ: ยังไม่หมดเวลาทายผล ระบบล็อกโพยเพื่อความยุติธรรม" + dlText
    };
  }

  const playerOrder = [];
  if (pSheet && pSheet.getLastRow() > 1) {
    const pData = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 1).getValues();
    pData.forEach(r => {
      const n = String(r[0] || "").trim();
      if (n) playerOrder.push(n.toLowerCase());
    });
  }

  const latestByPlayer = {};
  if (predSheet && predSheet.getLastRow() > 1) {
    const prData = predSheet.getRange(2, 1, predSheet.getLastRow() - 1, 8).getValues();
    for (let i = 0; i < prData.length; i++) {
      if (String(prData[i][2]).trim() === String(raceId).trim()) {
        const pName = String(prData[i][1] || "").trim();
        if (!pName) continue;
        latestByPlayer[pName.toLowerCase()] = {
          player: pName,
          p1: unsealDriverPick_(prData[i][3]) || "-",
          p2: unsealDriverPick_(prData[i][4]) || "-",
          p3: unsealDriverPick_(prData[i][5]) || "-",
          p4: unsealDriverPick_(prData[i][6]) || "-",
          fl: unsealDriverPick_(prData[i][7]) || "-"
        };
      }
    }
  }

  const rows = Object.values(latestByPlayer).sort((a, b) => {
    const idxA = playerOrder.indexOf(a.player.toLowerCase());
    const idxB = playerOrder.indexOf(b.player.toLowerCase());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.player.localeCompare(b.player);
  });

  return {
    success: true,
    raceId: raceId,
    raceName: raceName,
    raceType: raceType,
    rows: rows
  };
}

// =========================================================
// 🔎 ตรวจผู้เล่นที่ยังไม่มี PIN (รันเองใน Apps Script Editor: เลือกฟังก์ชันนี้แล้วกด Run แล้วดูผลใน Execution log)
// บัญชีที่ไม่มี PIN: ใครเข้าสู่ระบบด้วยชื่อนั้นก่อน PIN ที่ใส่จะกลายเป็น PIN ของบัญชีทันที
// ให้แอดมินพิมพ์ PIN 4 หลักลงคอลัมน์ E ของชีต Players ให้ครบทุกคน (ขึ้นต้นด้วย ' เช่น '0427)
// =========================================================
function listPlayersWithoutPin() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Players");
  if (!sheet || sheet.getLastRow() <= 1) { Logger.log("ไม่มีรายชื่อผู้เล่น"); return []; }
  const rows = sheet.getRange(2, 2, sheet.getLastRow() - 1, 4).getValues();
  const missing = [];
  rows.forEach(function(r, i) {
    const name = String(r[0] || "").trim();
    const pin = String(r[3] || "").replace(/^'/, "").trim();
    if (name && !/^\d{4}$/.test(pin)) missing.push(name + " (แถว " + (i + 2) + ")");
  });
  Logger.log(missing.length ? "⚠️ ยังไม่มี PIN " + missing.length + " คน: " + missing.join(", ") : "✅ ผู้เล่นทุกคนมี PIN แล้ว");
  return missing;
}

// =========================================================
// 🤖 AUTO RACE MANAGER: เปิดรับคำทาย + ดึงผลและตัดคะแนนอัตโนมัติ (ทำงานทุก 1 ชั่วโมง)
// ติดตั้ง: เลือกฟังก์ชัน installAutoRaceManager แล้วกด Run ครั้งเดียว (Google จะขออนุญาตครั้งแรก)
// ยกเลิก: รัน removeAutoRaceManager / ดูประวัติการทำงานได้ที่ชีต AutoLog
// แอดมินยังกรอกผลและตัดคะแนนเองได้เหมือนเดิม: สนามที่ตัดคะแนนแล้ว (CALCULATED) ระบบจะไม่แตะ
// =========================================================
const AUTO_OPEN_DAYS_AHEAD = 7;      // เปิดรับคำทายเมื่อเหลือไม่เกิน 7 วันก่อนปิดรับ
const AUTO_CALC_AFTER_HOURS = 36;    // ตัดคะแนนหลังปิดรับ 36 ชม. (แข่งจบแล้ว และผลทางการนิ่งแล้ว)
const AUTO_CALC_GIVE_UP_DAYS = 14;   // เลยไป 14 วันยังไม่มีผล (เช่น สนามถูกยกเลิก) ให้เลิกพยายาม
const AUTO_CALC_SPRINT_WEEKEND_EXTRA_HOURS = 12; // สุดสัปดาห์ Sprint ปิดรับก่อน Sprint Race (เร็วกว่า Qualifying ราว 4 ชม.) รอ Main เพิ่มอีก 12 ชม. ให้ผลนิ่ง

function autoRaceManager() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Races");
  if (!sheet || sheet.getLastRow() <= 1) return;
  const log = [];
  // 0) ตารางที่มาจากไฟล์สำรอง: เปลี่ยนเป็นเวลาทางการเมื่อ API มีข้อมูล
  try { autoSyncScheduleFromApi_(sheet, log); } catch (e) { log.push([new Date(), "ตาราง", "เช็ก API ไม่สำเร็จ", String(e)]); }
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
  const now = Date.now();

  // 1) ดึงผลทางการ + ตัดคะแนน สำหรับสนามที่ปิดรับไปแล้วอย่างน้อย 36 ชม. และยังไม่ได้ตัดคะแนน
  //    (Main ของสุดสัปดาห์ที่มี Sprint รอเพิ่มอีก 12 ชม. ให้ผลทางการนิ่งก่อน)
  const sprintRounds = {};
  rows.forEach(r => { const rid = String(r[0] || "").trim().toUpperCase(); if (/-SPRINT$/.test(rid)) sprintRounds[rid.replace(/-SPRINT$/, "")] = true; });
  rows.forEach(r => {
    const id = String(r[0] || "").trim();
    const status = String(r[4] || "").trim().toUpperCase();
    const dl = r[3] ? new Date(r[3]) : null;
    if (!id || !dl || isNaN(dl.getTime())) return;
    const since = now - dl.getTime();
    const isSprintWeekendMain = /-MAIN$/i.test(id) && sprintRounds[id.toUpperCase().replace(/-MAIN$/, "")];
    const waitHours = AUTO_CALC_AFTER_HOURS + (isSprintWeekendMain ? AUTO_CALC_SPRINT_WEEKEND_EXTRA_HOURS : 0);
    if (status === "CALCULATED") {
      // ตัดคะแนนเร็วหลังจบเรซไปแล้ว: ครบ 36 ชม. เทียบกับผลทางการล่าสุดอีกครั้ง (เผื่อโดนลงโทษหลังแข่ง)
      if (since >= waitHours * 3600000) autoConfirmQuickResult_(id, since, log);
      return;
    }
    if (since < waitHours * 3600000 || since > AUTO_CALC_GIVE_UP_DAYS * 86400000) return;

    const fetched = fetchOfficialResults_(id);
    if (!fetched.success || !fetched.data) return; // ผลทางการยังไม่ออก ลองใหม่รอบหน้า
    const d = fetched.data;
    const calc = calculateRace_({
      raceId: id, type: d.type, p1: d.p1, p2: d.p2, p3: d.p3, p4: d.p4,
      p5: d.p5, p6: d.p6, fl: d.fl, link: d.url
    });
    log.push([new Date(), id, calc.success ? "ตัดคะแนนอัตโนมัติ" : "ตัดคะแนนไม่สำเร็จ",
      calc.msg + " | ผล: " + [d.p1, d.p2, d.p3, d.p4].join(", ") + (d.fl ? " | FL: " + d.fl : "")]);
  });

  // 2) เปิดรับคำทาย: สนามที่ยังเป็น CLOSED และจะปิดรับภายใน 7 วันข้างหน้า
  let opened = false;
  rows.forEach((r, i) => {
    const id = String(r[0] || "").trim();
    const status = String(r[4] || "").trim().toUpperCase();
    const dl = r[3] ? new Date(r[3]) : null;
    if (!id || status !== "CLOSED" || !dl || isNaN(dl.getTime())) return;
    const until = dl.getTime() - now;
    if (until <= 0 || until > AUTO_OPEN_DAYS_AHEAD * 86400000) return;
    sheet.getRange(i + 2, 5).setValue("OPEN");
    opened = true;
    log.push([new Date(), id, "เปิดรับคำทายอัตโนมัติ",
      "ปิดรับ " + Utilities.formatDate(dl, "Asia/Bangkok", "dd/MM/yyyy HH:mm") + " น."]);
  });
  if (opened) clearF1ServerCache();

  appendAutoLog_(ss, log);
}

function installAutoRaceManager() {
  removeAutoRaceManager();
  ScriptApp.newTrigger("autoRaceManager").timeBased().everyHours(1).create();
  ScriptApp.newTrigger("autoFrequentTasks").timeBased().everyMinutes(10).create();
  Logger.log("✅ เปิดระบบอัตโนมัติแล้ว: เปิดสนามทุก 1 ชั่วโมง · ตัดคะแนนทันทีหลังจบเรซ และแจ้งเตือนคนที่ยังไม่ส่งโพย เช็กทุก 10 นาที (ดูประวัติได้ที่ชีต AutoLog)");
  if (!PropertiesService.getScriptProperties().getProperty("ONESIGNAL_REST_API_KEY")) {
    Logger.log("⚠️ ยังไม่ได้ตั้ง ONESIGNAL_REST_API_KEY ใน Script Properties: ระบบแจ้งเตือนจะยังไม่ส่งข้อความจนกว่าจะตั้ง");
  }
}

function removeAutoRaceManager() {
  ScriptApp.getProjectTriggers()
    .filter(t => ["autoRaceManager", "autoDeadlineReminders", "autoFrequentTasks"].indexOf(t.getHandlerFunction()) >= 0)
    .forEach(t => ScriptApp.deleteTrigger(t));
  Logger.log("ปิดระบบอัตโนมัติแล้ว");
}

function appendAutoLog_(ss, rows) {
  if (!rows || !rows.length) return;
  let logSheet = ss.getSheetByName("AutoLog");
  if (!logSheet) {
    logSheet = ss.insertSheet("AutoLog");
    logSheet.appendRow(["เวลา", "สนาม", "การทำงาน", "รายละเอียด"]);
  }
  logSheet.getRange(logSheet.getLastRow() + 1, 1, rows.length, 4).setValues(rows);
}

// =========================================================
// 🏁 ตัดคะแนนทันทีหลังธงหมากรุก (ไม่ต้องรอ 36 ชม.)
// - autoFrequentTasks ทำงานทุก 10 นาที: สนามที่ปิดรับแล้วแต่ยังไม่ตัดคะแนน (ภายใน 4 วัน) ลองดึงผล
//   1) Jolpica (ผลทางการ) ก่อน  2) ถ้ายังไม่มี ใช้ OpenF1 หลังเซสชันจบตามตาราง 30 นาที (OpenF1 ฟรีเปิดข้อมูลหลังจบเซสชัน)
// - ได้ผลแล้วตัดคะแนนจริงใน STANDINGS ทันที และจำไว้ (AUTOCALC_<สนาม>)
// - ครบ 36 ชม. (autoRaceManager) เทียบกับผลทางการ Jolpica อีกครั้ง ถ้าต่าง (เช่น โดนลงโทษหลังแข่ง) ตัดคะแนนใหม่ให้เอง
// - แอดมินกรอกผลเองเมื่อไหร่ ระบบจะไม่แก้ทับผลของแอดมิน
// =========================================================
const QUICK_CALC_MAX_DAYS = 4;
const QUICK_CALC_OPENF1_BUFFER_MIN = 30;
const OPENF1_BASE_URL = "https://api.openf1.org/v1";

function autoFrequentTasks() {
  try { autoQuickResults(); } catch (e) { appendAutoLog_(SpreadsheetApp.getActiveSpreadsheet(), [[new Date(), "ผลแข่ง", "ตัดคะแนนเร็วไม่สำเร็จ", String(e).slice(0, 300)]]); }
  try { autoDeadlineReminders(); } catch (e) { appendAutoLog_(SpreadsheetApp.getActiveSpreadsheet(), [[new Date(), "แจ้งเตือน", "ส่งแจ้งเตือนไม่สำเร็จ", String(e).slice(0, 300)]]); }
}

function resultSignature_(d) {
  return ["p1", "p2", "p3", "p4", "p5", "fl"].map(k => driverKey_(d[k])).join("|");
}

function autoQuickResults() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Races");
  if (!sheet || sheet.getLastRow() <= 1) return { success: true, calculated: 0 };
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  const log = [];
  let done = 0;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues().forEach(r => {
    const id = String(r[0] || "").trim();
    const status = String(r[4] || "").trim().toUpperCase();
    const dl = r[3] ? new Date(r[3]) : null;
    if (!id || status === "CALCULATED" || !dl || isNaN(dl.getTime())) return;
    const since = now - dl.getTime();
    if (since <= 0 || since > QUICK_CALC_MAX_DAYS * 86400000) return;
    const isSprint = String(r[2] || "").trim().toLowerCase() === "sprint" || /-SPRINT$/i.test(id);

    let src = "Jolpica", data = null;
    const j = fetchOfficialResults_(id);
    if (j.success && j.data) data = j.data;
    else { data = fetchOpenF1Results_(isSprint, dl, now); src = "OpenF1"; }
    if (!data) return; // แข่งยังไม่จบ / ผลยังไม่ออก ลองใหม่รอบหน้า

    const calc = calculateRace_({
      raceId: id, type: isSprint ? "Sprint" : "Main", p1: data.p1, p2: data.p2, p3: data.p3, p4: data.p4,
      p5: data.p5, p6: data.p6 || "", fl: isSprint ? "" : data.fl, link: data.url || ""
    });
    if (calc.success) {
      done++;
      props.setProperty("AUTOCALC_" + id, JSON.stringify({ src: src, at: now, sig: resultSignature_(data) }));
    }
    log.push([new Date(), id, calc.success ? "ตัดคะแนนทันทีหลังจบเรซ (" + src + ")" : "ตัดคะแนนไม่สำเร็จ",
      calc.msg + " | ผล: " + [data.p1, data.p2, data.p3, data.p4].join(", ") + (data.p5 ? " | P5: " + data.p5 : "") + (data.fl && !isSprint ? " | FL: " + data.fl : "")]);
  });
  appendAutoLog_(ss, log);
  return { success: true, calculated: done };
}

// ครบ 36 ชม.: เทียบผลที่ตัดคะแนนเร็วไว้กับผลทางการล่าสุด ถ้าต่างให้ตัดคะแนนใหม่ (ทำครั้งเดียวต่อสนาม)
function autoConfirmQuickResult_(id, since, log) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("AUTOCALC_" + id);
  if (!raw) return;
  let meta = {};
  try { meta = JSON.parse(raw) || {}; } catch (e) {}
  if (meta.final) return;
  const j = fetchOfficialResults_(id);
  if (!j.success || !j.data) {
    if (since > AUTO_CALC_GIVE_UP_DAYS * 86400000) { meta.final = true; props.setProperty("AUTOCALC_" + id, JSON.stringify(meta)); }
    return; // ผลทางการยังไม่ออก ลองรอบหน้า
  }
  const d = j.data;
  const sig = resultSignature_(d);
  if (sig !== meta.sig) {
    const isSprint = /-SPRINT$/i.test(id) || String(d.type || "").toLowerCase() === "sprint";
    const calc = calculateRace_({ raceId: id, type: isSprint ? "Sprint" : "Main", p1: d.p1, p2: d.p2, p3: d.p3, p4: d.p4, p5: d.p5, p6: d.p6 || "", fl: isSprint ? "" : d.fl, link: d.url || "" });
    log.push([new Date(), id, calc.success ? "แก้ผลตามผลทางการล่าสุด (ตัดคะแนนใหม่)" : "แก้ผลไม่สำเร็จ",
      calc.msg + " | ผลใหม่: " + [d.p1, d.p2, d.p3, d.p4].join(", ") + (d.p5 ? " | P5: " + d.p5 : "") + (d.fl ? " | FL: " + d.fl : "")]);
    if (!calc.success) return;
  } else {
    log.push([new Date(), id, "ยืนยันผลทางการ", "ผลตรงกับที่ตัดคะแนนไว้แล้ว ไม่ต้องแก้"]);
  }
  meta.final = true; meta.sig = sig;
  props.setProperty("AUTOCALC_" + id, JSON.stringify(meta));
}

function openF1Get_(path) {
  try {
    const resp = UrlFetchApp.fetch(OPENF1_BASE_URL + path, { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) return null;
    const json = JSON.parse(resp.getContentText() || "null");
    return Array.isArray(json) ? json : null; // ระหว่างถ่ายทอดสด OpenF1 ฟรีจะตอบเป็นข้อความแจ้ง ไม่ใช่รายการ
  } catch (e) { return null; }
}

// ผลจาก OpenF1 หลังเซสชันจบ: หาเซสชัน Race/Sprint ที่เริ่มหลังเวลาปิดรับไม่เกิน 3 วัน
function fetchOpenF1Results_(isSprint, dl, now) {
  const dlMs = dl.getTime();
  const sessions = openF1Get_("/sessions?year=" + dl.getFullYear() + "&session_name=" + (isSprint ? "Sprint" : "Race"));
  if (!sessions) return null;
  const sess = sessions
    .filter(x => { const st = Date.parse(x.date_start); return !isNaN(st) && st >= dlMs - 2 * 3600000 && st <= dlMs + 3 * 86400000; })
    .sort((a, b) => Date.parse(a.date_start) - Date.parse(b.date_start))[0];
  if (!sess) return null;
  const end = Date.parse(sess.date_end || sess.date_start);
  if (isNaN(end) || now < end + QUICK_CALC_OPENF1_BUFFER_MIN * 60000) return null;

  const results = openF1Get_("/session_result?session_key=" + sess.session_key);
  if (!results || results.length < 4) return null;
  const drivers = openF1Get_("/drivers?session_key=" + sess.session_key) || [];
  const nameOf = num => {
    const d = drivers.find(x => Number(x.driver_number) === Number(num));
    if (!d) return "";
    const first = String(d.first_name || "").trim(), last = String(d.last_name || "").trim();
    return (first || last) ? (first + " " + last).trim() : String(d.full_name || "").trim();
  };
  const ranked = results
    .filter(x => Number(x.position) > 0)
    .sort((a, b) => Number(a.position) - Number(b.position));
  if (ranked.length < 4 || ranked.slice(0, 4).some((x, i) => Number(x.position) !== i + 1)) return null;
  const top = ranked.slice(0, 4).map(x => nameOf(x.driver_number));
  if (top.some(n => !n)) return null;
  const fifth = ranked[4];
  const p5 = (fifth && Number(fifth.position) === 5 && !fifth.dnf && !fifth.dns && !fifth.dsq) ? nameOf(fifth.driver_number) : "";

  let fl = "";
  if (!isSprint) {
    const laps = openF1Get_("/laps?session_key=" + sess.session_key) || [];
    let best = null;
    laps.forEach(l => { const t = Number(l.lap_duration); if (t > 0 && (!best || t < best.t)) best = { t: t, n: l.driver_number }; });
    if (best) fl = nameOf(best.n);
  }
  return { p1: top[0], p2: top[1], p3: top[2], p4: top[3], p5: p5, p6: "", fl: fl, url: "" };
}

// =========================================================
// ⏰ แจ้งเตือนคนที่ยังไม่ส่งโพย (OneSignal Web Push) · 24 ชม. และ 2 ชม. ก่อนปิดรับ
// - ทำงานทุก 10 นาทีผ่าน autoFrequentTasks (ติดตั้งพร้อม installAutoRaceManager)
// - ต้องตั้ง Script Properties: ONESIGNAL_REST_API_KEY (คีย์ REST API ของแอปใน OneSignal) · ห้ามใส่คีย์ในไฟล์นี้
//   ไม่บังคับ: ONESIGNAL_APP_ID (ค่าเริ่มต้นคือ App ID ที่ใช้ใน index.html), APP_URL (ลิงก์ที่เปิดเมื่อแตะแจ้งเตือน)
// - ส่งเฉพาะผู้เล่นที่ยังไม่ส่งโพยของสุดสัปดาห์นั้น (Sprint + Main รวมเป็นครั้งเดียว) และเปิดรับแจ้งเตือนในแอปไว้แล้ว
//   (แอปผูกชื่อผู้เล่นกับ OneSignal ด้วย OneSignal.login(ชื่อ) = external_id)
// - แต่ละช่วงส่งครั้งเดียว (จำใน Script Properties) · ถ้าเลื่อนเวลาปิดรับ จะนับใหม่ตามเวลาใหม่
// =========================================================
const ONESIGNAL_APP_ID_DEFAULT = "c8d50ad3-c024-4c14-be21-45df9aaaa061";
const REMINDER_STAGES = [
  { key: "2h", hours: 2, label: "2 ชั่วโมง" },
  { key: "24h", hours: 24, label: "24 ชั่วโมง" }
];

function autoDeadlineReminders() {
  const props = PropertiesService.getScriptProperties();
  const apiKey = String(props.getProperty("ONESIGNAL_REST_API_KEY") || "").trim();
  if (!apiKey) return { success: false, msg: "ยังไม่ได้ตั้ง ONESIGNAL_REST_API_KEY" };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raceSheet = ss.getSheetByName("Races");
  if (!raceSheet || raceSheet.getLastRow() <= 1) return { success: true, sent: 0 };
  const now = Date.now();

  // สุดสัปดาห์ที่เปิดรับอยู่ (รวม Sprint + Main ตามรหัส Rxx) ใช้เวลาปิดรับที่เร็วที่สุด
  const weekends = {};
  raceSheet.getRange(2, 1, raceSheet.getLastRow() - 1, 5).getValues().forEach(r => {
    const id = String(r[0] || "").trim();
    const status = String(r[4] || "").trim().toUpperCase();
    const dl = r[3] ? new Date(r[3]) : null;
    if (!id || status !== "OPEN" || !dl || isNaN(dl.getTime()) || dl.getTime() <= now) return;
    const key = id.replace(/-(MAIN|SPRINT)$/i, "").toUpperCase();
    const w = weekends[key] || (weekends[key] = { key: key, ids: [], dl: dl.getTime(), name: "" });
    w.ids.push(id);
    w.dl = Math.min(w.dl, dl.getTime());
    if (!w.name || /-MAIN$/i.test(id)) w.name = String(r[1] || id).replace(/\s*\((sprint|main[^)]*)\)\s*/gi, "").trim();
  });
  const due = Object.keys(weekends).map(k => weekends[k]).map(w => {
    const until = w.dl - now;
    const hit = REMINDER_STAGES.filter(st => until <= st.hours * 3600000); // ช่วงที่ถึงเวลาแล้ว (เล็กสุดก่อน)
    return { w: w, stage: hit[0] || null, hit: hit };
  }).filter(x => x.stage && !props.getProperty("REMIND_" + x.w.key + "_" + x.stage.key + "_" + x.w.dl));
  if (!due.length) return { success: true, sent: 0 };

  // ผู้เล่นทั้งหมด และคนที่ส่งโพยแล้วของแต่ละสนาม
  const players = [];
  const pSheet = ss.getSheetByName("Players");
  if (pSheet && pSheet.getLastRow() > 1) {
    pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 1).getValues().forEach(r => {
      const n = String(r[0] || "").trim();
      if (n && players.indexOf(n) < 0) players.push(n);
    });
  }
  const submitted = {};
  const predSheet = ss.getSheetByName("Predictions");
  if (predSheet && predSheet.getLastRow() > 1) {
    predSheet.getRange(2, 1, predSheet.getLastRow() - 1, 3).getValues().forEach(r => {
      const rid = String(r[2] || "").trim(), name = String(r[1] || "").trim().toLowerCase();
      if (rid && name) (submitted[rid] || (submitted[rid] = {}))[name] = true;
    });
  }

  const log = [];
  let sent = 0;
  due.forEach(x => {
    const w = x.w;
    const pending = players.filter(p => w.ids.some(id => !(submitted[id] || {})[p.toLowerCase()]));
    // จำว่าส่งช่วงนี้แล้ว (รวมช่วงที่ใหญ่กว่าที่เลยมาแล้ว เช่น เปิดสนามตอนเหลือ 3 ชม. จะไม่ส่งแจ้งเตือน 24 ชม. ย้อนหลัง)
    x.hit.forEach(st => props.setProperty("REMIND_" + w.key + "_" + st.key + "_" + w.dl, String(now)));
    if (!pending.length) {
      log.push([new Date(), w.ids.join(" + "), "แจ้งเตือนก่อนปิดรับ " + x.stage.label, "ทุกคนส่งโพยแล้ว ไม่ต้องแจ้ง"]);
      return;
    }
    const res = sendOneSignalPush_(apiKey, pending,
      "⏰ ใกล้ปิดรับคำทายแล้ว!",
      w.name + " ปิดรับใน " + x.stage.label + " คุณยังไม่ได้ส่งโพย แตะเพื่อทายเลย 🏎️");
    if (res.ok) sent += pending.length;
    log.push([new Date(), w.ids.join(" + "), "แจ้งเตือนก่อนปิดรับ " + x.stage.label,
      (res.ok ? "ส่งถึง " : "ส่งไม่สำเร็จ (" + res.msg + ") · ") + pending.length + " คน: " + pending.join(", ")]);
  });
  appendAutoLog_(ss, log);
  return { success: true, sent: sent };
}

function sendOneSignalPush_(apiKey, names, title, message) {
  // ชีตทดสอบใช้ OneSignal ตัวเดียวกับระบบจริง: ห้ามส่งแจ้งเตือนถึงผู้เล่นจริงเด็ดขาด
  if (isTestCopy_()) return { ok: false, msg: "ชีตทดสอบ (IS_TEST_COPY) ไม่ส่งแจ้งเตือน" };
  const props = PropertiesService.getScriptProperties();
  const body = {
    app_id: String(props.getProperty("ONESIGNAL_APP_ID") || ONESIGNAL_APP_ID_DEFAULT).trim(),
    target_channel: "push",
    include_aliases: { external_id: names.slice(0, 2000) },
    headings: { en: title, th: title },
    contents: { en: message, th: message }
  };
  const appUrl = String(props.getProperty("APP_URL") || "").trim();
  if (appUrl) body.url = appUrl;
  try {
    // คีย์แบบใหม่ (os_v2_...) ใช้ "Key ..." · คีย์แบบเดิมใช้ "Basic ..."
    const auth = (/^os_v2_/.test(apiKey) ? "Key " : "Basic ") + apiKey;
    const resp = UrlFetchApp.fetch("https://api.onesignal.com/notifications?c=push", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { Authorization: auth }, payload: JSON.stringify(body)
    });
    const code = resp.getResponseCode();
    let json = {};
    try { json = JSON.parse(resp.getContentText() || "{}"); } catch (e) {}
    if (code >= 200 && code < 300 && !(json.errors && !json.id)) return { ok: true, id: json.id || "" };
    return { ok: false, msg: "HTTP " + code + " " + String(resp.getContentText() || "").slice(0, 150) };
  } catch (e) {
    return { ok: false, msg: String(e).slice(0, 150) };
  }
}


// =========================================================
// 🧪 ระบบทดสอบแยก (ชีตสำเนา) · ขั้นตอนตั้งค่าดูที่ TESTING.md
// =========================================================
// ตั้ง Script Property IS_TEST_COPY = yes ในชีตสำเนาเท่านั้น (ห้ามตั้งในชีตจริง)
// ผล: แอปในโหมดทดสอบขึ้นว่าเชื่อมชีตทดสอบแล้ว · ไม่ส่งแจ้งเตือน OneSignal · ใช้ resetTestCopy ได้
function isTestCopy_() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty("IS_TEST_COPY") || "").trim().toLowerCase() === "yes";
  } catch (e) {
    return false;
  }
}

// ล้างผลทดสอบให้ชีตสำเนากลับเป็นต้นฤดูกาล: รันเองใน Apps Script Editor หลังเทสเสร็จแต่ละรอบ
// ล้างคำทาย + ตารางคะแนน + คะแนนตั้งต้น · สนามแรกกลับเป็น OPEN ที่เหลือ CLOSED (ลบผลที่กรอกไว้) · ลบชีตสำรอง BK_*
// ไม่ทำงานถ้าไม่ได้ตั้ง IS_TEST_COPY = yes (กันเผลอรันในชีตจริง)
function resetTestCopy() {
  if (!isTestCopy_()) {
    throw new Error("ไม่ได้รัน: ชีตนี้ไม่ใช่ชีตทดสอบ (ต้องตั้ง Script Property IS_TEST_COPY = yes ก่อน · ห้ามตั้งในชีตจริง)");
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const predSheet = ss.getSheetByName("Predictions");
    const predCount = predSheet ? Math.max(0, predSheet.getLastRow() - 1) : 0;
    if (predCount) predSheet.getRange(2, 1, predCount, predSheet.getLastColumn()).clearContent();

    const leaderSheet = ss.getSheetByName("Leaderboard");
    if (leaderSheet && leaderSheet.getLastRow() > 1) leaderSheet.getRange(2, 1, leaderSheet.getLastRow() - 1, leaderSheet.getLastColumn()).clearContent();

    const pSheet = ss.getSheetByName("Players");
    if (pSheet && pSheet.getLastRow() > 1) {
      const col = pSheet.getRange(2, 3, pSheet.getLastRow() - 1, 1);
      col.setValues(col.getValues().map(r => [String(r[0]) === "" ? "" : 0]));
    }

    let racesReset = 0;
    const raceSheet = ss.getSheetByName("Races");
    if (raceSheet && raceSheet.getLastRow() > 1) {
      ensureRaceColumns_(raceSheet);
      const n = raceSheet.getLastRow() - 1;
      const ids = raceSheet.getRange(2, 1, n, 1).getValues().map(r => String(r[0] || "").trim());
      const firstRound = (ids.find(id => id) || "").split("-")[0];
      raceSheet.getRange(2, 5, n, 1).setValues(ids.map(id => [id ? (id.split("-")[0] === firstRound ? "OPEN" : "CLOSED") : ""]));
      raceSheet.getRange(2, 6, n, 8).clearContent(); // F-M: ลิงก์ + ผล P1-P4, FL, P5-P6
      racesReset = ids.filter(id => id).length;
    }

    const removedSheets = [];
    ss.getSheets().forEach(sh => {
      if (/^BK_/.test(sh.getName())) { removedSheets.push(sh.getName()); ss.deleteSheet(sh); }
    });

    const props = PropertiesService.getScriptProperties();
    Object.keys(props.getProperties()).forEach(k => {
      if (/^(AUTOCALC_|REMIND_)/.test(k)) props.deleteProperty(k);
    });

    clearF1ServerCache();
    const msg = `ล้างชีตทดสอบแล้ว: คำทาย ${predCount} แถว · สนาม ${racesReset} แถว (สนามแรก OPEN) · ลบชีตสำรอง ${removedSheets.length} ชีต`;
    Logger.log(msg);
    return { success: true, msg: msg };
  } finally {
    lock.releaseLock();
  }
}
