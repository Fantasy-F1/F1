// ทดสอบการขึ้นฤดูกาลใหม่ใน gas/Code.gs ด้วย Google Sheet จำลอง (รัน: node tests/gas-season.js)
// เก็บปีเก่าเป็นชีต Archive_<ปี>_* · ล้างคำทาย/คะแนนให้ปีใหม่เริ่ม 0 · ตาราง API ก่อน ถ้าไม่มีใช้ไฟล์สำรอง · ซิงค์อัตโนมัติเมื่อ API มีข้อมูล
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'gas', 'Code.gs'), 'utf8');
const FALLBACK = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'schedule-2027.json'), 'utf8'));

let bad = 0;
const t = (n, v, e) => { const ok = JSON.stringify(v) === JSON.stringify(e); if (!ok) bad++; console.log((ok ? 'OK ' : 'FAIL ') + n + (ok ? '' : ' got ' + JSON.stringify(v) + ' exp ' + JSON.stringify(e))); };
process.on('exit', () => { if (bad) process.exitCode = 1; });

// ---------- Google Sheet จำลอง ----------
function makeSheet(ss, name, rows) {
  const sh = {
    name, data: rows.map(r => r.slice()),
    getName() { return this.name; },
    setName(n) { this.name = n; return this; },
    getLastRow() { let n = 0; this.data.forEach((r, i) => { if (r.some(v => v !== '' && v !== null && v !== undefined)) n = i + 1; }); return n; },
    getLastColumn() { return Math.max(1, ...this.data.map(r => { let n = 0; r.forEach((v, i) => { if (v !== '' && v !== undefined) n = i + 1; }); return n; })); },
    getMaxColumns() { return Math.max(13, ...this.data.map(r => r.length)); },
    insertColumnsAfter() {},
    getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), this.getLastColumn()); },
    deleteRows(start, n) { this.data.splice(start - 1, n); },
    appendRow(row) { this.data.splice(this.getLastRow(), 0, row.slice()); },
    copyTo(target) { const c = makeSheet(target, this.name + ' copy', this.data); target.sheets.push(c); return c; },
    getRange(r, c, nr = 1, nc = 1) {
      const self = this;
      const cell = (i, j) => { while (self.data.length < r + i) self.data.push([]); const row = self.data[r - 1 + i]; while (row.length < c + j) row.push(''); return row; };
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (self.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
        setValues(v) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) cell(i, j)[c - 1 + j] = v[i][j]; return this; },
        setValue(v) { cell(0, 0)[c - 1] = v; return this; },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (self.data[r - 1 + i]) self.data[r - 1 + i][c - 1 + j] = ''; return this; }
      };
    }
  };
  return sh;
}
function makeSS(sheets) {
  const ss = { sheets: [] };
  Object.keys(sheets).forEach(n => ss.sheets.push(makeSheet(ss, n, sheets[n])));
  ss.getSheetByName = n => ss.sheets.find(s => s.name === n) || null;
  ss.insertSheet = n => { const s = makeSheet(ss, n, []); ss.sheets.push(s); return s; };
  ss.deleteSheet = s => { ss.sheets = ss.sheets.filter(x => x !== s); };
  return ss;
}

// ---------- บริการของ Apps Script จำลอง ----------
let SS, PROPS, API_RACES, NOW = Date.parse('2026-12-20T00:00:00Z');
const pad = n => String(n).padStart(2, '0');
const env = {
  SpreadsheetApp: { getActiveSpreadsheet: () => SS },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in PROPS ? PROPS[k] : null), setProperty: (k, v) => { PROPS[k] = String(v); }, deleteProperty: k => { delete PROPS[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ MRData: { RaceTable: { Races: API_RACES } } }) }) },
  Utilities: { base64EncodeWebSafe: x => Buffer.from(x).toString('base64'), formatDate: (d, tz, f) => { const x = new FakeDate(d.getTime() + 7 * 3600000); return f.replace('yyyy', x.getUTCFullYear()).replace('MM', pad(x.getUTCMonth() + 1)).replace('dd', pad(x.getUTCDate())).replace('HH', pad(x.getUTCHours())).replace('mm', pad(x.getUTCMinutes())).replace('ss', pad(x.getUTCSeconds())).replace(/'/g, ''); } },
  Logger: { log() {} }
};
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const G = new Function(...Object.keys(env), 'Date', src + '; return { adminSetupNewSeasonCalendar, adminSyncOfficialSchedule, autoRaceManager, getInitDataFromSheets, scheduleFromFallback_, raceDeadlineOf_ };')(...Object.values(env), FakeDate);

// ---------- ข้อมูลปี 2026 ----------
function sheets2026() {
  const races = [['RaceID', 'Name', 'Type', 'Deadline', 'Status', 'Link', 'P1', 'P2', 'P3', 'P4', 'FL', 'P5', 'P6'],
    ['R01-MAIN', 'Australian Grand Prix', 'Main', new FakeDate('2026-03-07T05:00:00Z'), 'CALCULATED', '', 'Lando Norris', 'Max Verstappen', 'George Russell', 'Oscar Piastri', 'Lando Norris', 'Charles Leclerc', 'Lewis Hamilton'],
    ['R02-SPRINT', 'Chinese Grand Prix (Sprint)', 'Sprint', new FakeDate('2026-03-14T02:00:00Z'), 'CALCULATED', '', 'Max Verstappen', 'Lando Norris', 'Oscar Piastri', 'George Russell', '', '', ''],
    ['R02-MAIN', 'Chinese Grand Prix', 'Main', new FakeDate('2026-03-14T02:00:00Z'), 'CALCULATED', '', 'Max Verstappen', 'Lando Norris', 'Oscar Piastri', 'George Russell', 'Max Verstappen', '', ''],
    ['R16-MAIN', 'Bahrain Grand Prix', 'Main', new FakeDate('2026-11-28T14:00:00Z'), 'CALCULATED', '', 'Oscar Piastri', 'Lando Norris', 'Max Verstappen', 'George Russell', 'Oscar Piastri', '', '']];
  return {
    Races: races,
    Predictions: [['Time', 'Player', 'RaceID', 'P1', 'P2', 'P3', 'P4', 'FL', 'Score', 'DRS'],
      [new FakeDate('2026-03-06'), 'Alice', 'R01-MAIN', 'Lando Norris', 'Max Verstappen', 'x', 'y', 'Lando Norris', 9, ''],
      [new FakeDate('2026-03-06'), 'Bob', 'R01-MAIN', 'Max Verstappen', 'x', 'y', 'z', '', 2, ''],
      [new FakeDate('2026-03-13'), 'Alice', 'R02-MAIN', 'Max Verstappen', 'x', 'y', 'z', '', 4, '']],
    Players: [['Time', 'Name', 'Score', 'Team', 'PIN'], [new FakeDate(), 'Alice', 5, 'Ferrari', "'1111"], [new FakeDate(), 'Bob', 0, 'McLaren', "'2222"]],
    Leaderboard: [['Rank', 'Name', 'Score', 'Team'], [1, 'Alice', 18, 'Ferrari'], [2, 'Bob', 2, 'McLaren']],
    TrackInfo: [['RaceID', 'Type'], ['R01-MAIN', 'street-ish'], ['R16-MAIN', 'desert'], ['R02-MAIN', 'china']],
    TrackMedia: [['RaceID', 'Practice'], ['R16-MAIN', 'bahrain.jpg']]
  };
}
const ids = sh => sh.data.slice(1).map(r => r[0]).filter(Boolean);

// 1) ไฟล์สำรอง → รูปแบบ Jolpica + เวลาปิดรับ
const fb = G.scheduleFromFallback_('2027', FALLBACK);
t('fallback 24 สนาม', fb.races.length, 24);
t('fallback R01 มี Sprint', !!fb.races[0].Sprint, true);
t('ปิดรับ R01 = 1 ชม. ก่อน Sprint (เวลาไทย)', G.raceDeadlineOf_(fb.races[0]), '2027-03-13 18:00:00');
t('ปิดรับ R02 = 1 ชม. ก่อน Quali', G.raceDeadlineOf_(fb.races[1]), '2027-03-20 23:00:00');
t('fallback ปีไม่ตรง', !!G.scheduleFromFallback_('2028', FALLBACK).error, true);

// 2) ขึ้นปี 2027: API ยังไม่มี → ใช้ไฟล์สำรอง + เก็บ 2026 ถาวร
SS = makeSS(sheets2026()); PROPS = { AdminPIN: '9999' }; API_RACES = [];
let r = G.adminSetupNewSeasonCalendar('9999', '2027', null);
t('ไม่มี API ไม่มีไฟล์สำรอง = ไม่ทำอะไร', [r.success, ids(SS.getSheetByName('Races')).length, SS.getSheetByName('Archive_2026_Races')], [false, 4, null]);
r = G.adminSetupNewSeasonCalendar('9999', '2027', FALLBACK);
t('สร้างตารางสำเร็จจากไฟล์สำรอง', [r.success, r.source], [true, 'fallback']);
const races = SS.getSheetByName('Races');
t('Races 34 แถว (24 Main + 10 Sprint)', ids(races).length, 34);
t('แถวแรก R01-SPRINT เปิดรับ', races.data[1].slice(0, 5), ['R01-SPRINT', 'Bahrain Grand Prix (Sprint)', 'Sprint', '2027-03-13 18:00:00', 'OPEN']);
t('ผล 2026 ไม่ค้างในแถวใหม่', races.data[2].slice(5).join(''), '');
t('Archive Races เก็บผล 2026 ครบ', SS.getSheetByName('Archive_2026_Races').data, sheets2026().Races);
t('Archive Predictions เก็บคำทาย 2026 ครบ', SS.getSheetByName('Archive_2026_Predictions').data.length, 4);
t('Archive Standings', SS.getSheetByName('Archive_2026_Standings').data.slice(1).map(r => r.slice(0, 4)), [[1, 'Alice', 18, 5], [2, 'Bob', 2, 0]]);
t('Predictions ว่าง (เหลือหัวตาราง)', SS.getSheetByName('Predictions').getLastRow(), 1);
t('คะแนนตั้งต้น Players = 0, PIN อยู่ครบ', SS.getSheetByName('Players').data.slice(1).map(r => [r[1], r[2], r[4]]), [['Alice', 0, "'1111"], ['Bob', 0, "'2222"]]);
t('Leaderboard ว่าง', SS.getSheetByName('Leaderboard').getLastRow(), 1);
t('TrackInfo ย้ายตามชื่อสนาม (Bahrain R16→R01, China R02→R05, Australia R01→R03)', ids(SS.getSheetByName('TrackInfo')).sort(), ['R01-MAIN', 'R03-MAIN', 'R05-MAIN']);
t('TrackInfo Bahrain ข้อมูลถูกแถว', SS.getSheetByName('TrackInfo').data.find(r => r[0] === 'R01-MAIN')[1], 'desert');
t('TrackMedia ย้าย', ids(SS.getSheetByName('TrackMedia')), ['R01-MAIN']);
t('จำว่าตารางมาจากไฟล์สำรอง', PROPS.SCHEDULE_SOURCE_2027, 'fallback');
let init = G.getInitDataFromSheets();
t('หน้าแอปเห็นปี 2027 และทุกคนเริ่ม 0', [init.season, init.leaderboard.map(r => r[2])], [2027, [0, 0]]);

// 3) กดซ้ำ: ไม่เก็บถาวรซ้ำ / มีคำทายแล้วสร้างใหม่ไม่ได้
r = G.adminSetupNewSeasonCalendar('9999', '2027', FALLBACK);
t('กดซ้ำตอนยังไม่มีคำทาย = สร้างตารางใหม่ได้', [r.success, SS.sheets.filter(s => /^Archive_/.test(s.name)).length], [true, 6]);
SS.getSheetByName('Predictions').getRange(2, 1, 1, 10).setValues([[new FakeDate(), 'Alice', 'R01-MAIN', 'a', 'b', 'c', 'd', '', '', '']]);
r = G.adminSetupNewSeasonCalendar('9999', '2027', FALLBACK);
t('มีคำทายปี 2027 แล้ว ห้ามสร้างทับ', [r.success, SS.getSheetByName('Predictions').getLastRow()], [false, 2]);
t('เลือกปีเก่ากว่าตาราง = ไม่ได้', G.adminSetupNewSeasonCalendar('9999', '2026', FALLBACK).success, false);
t('PIN ผิด', G.adminSetupNewSeasonCalendar('0000', '2028', FALLBACK).success, false);

// 4) ระบบอัตโนมัติ: API มีข้อมูลแล้ว → อัปเดตเวลาปิดรับ (สนามที่ยังไม่ปิด) แล้วเปลี่ยนเป็น API
API_RACES = fb.races.map(x => JSON.parse(JSON.stringify(x)));
API_RACES[1].Qualifying = { date: '2027-03-20', time: '16:30:00Z' }; // Jeddah เลื่อนเร็วขึ้น 30 นาที
G.autoRaceManager();
t('API: Jeddah เวลาใหม่', races.data.find(r => r[0] === 'R02-MAIN')[3], '2027-03-20 22:30:00');
t('API: เปลี่ยนแหล่งเป็น api', PROPS.SCHEDULE_SOURCE_2027, 'api');
t('AutoLog บันทึก', SS.getSheetByName('AutoLog').data.slice(1).map(r => r[2]), ['เปลี่ยนเป็นตารางทางการจาก API']);

// 5) API ต่างจากไฟล์สำรอง (สลับสนาม + ตัด Sprint) → ไม่แก้สนามนั้น แจ้งใน AutoLog ครั้งเดียว
PROPS.SCHEDULE_SOURCE_2027 = 'fallback'; PROPS.SCHEDULE_API_CHECK_AT = '0';
API_RACES = fb.races.map(x => JSON.parse(JSON.stringify(x)));
API_RACES[5].raceName = 'Emilia Romagna Grand Prix';
delete API_RACES[2].Sprint;
API_RACES[3].Qualifying = { date: '2027-04-10', time: '05:00:00Z' }; delete API_RACES[3].Sprint;
const beforeR04 = races.data.find(r => r[0] === 'R04-MAIN')[3];
G.autoRaceManager();
t('ต่างกัน: ยังเป็น fallback', PROPS.SCHEDULE_SOURCE_2027, 'fallback');
t('ต่างกัน: R04 ไม่ถูกแก้', races.data.find(r => r[0] === 'R04-MAIN')[3], beforeR04);
t('ต่างกัน: ชื่อ R06 ไม่ถูกแก้', races.data.find(r => r[0] === 'R06-MAIN')[1], 'Miami Grand Prix');
const logs = SS.getSheetByName('AutoLog').data.slice(1);
t('ต่างกัน: แจ้งใน AutoLog', /สนามที่ 3 API ไม่มี Sprint.*สนามที่ 4.*สนามที่ 6 API เป็น Emilia/.test(logs[logs.length - 1][3]), true);
PROPS.SCHEDULE_API_CHECK_AT = '0'; G.autoRaceManager();
t('ต่างกันเหมือนเดิม: ไม่แจ้งซ้ำ', SS.getSheetByName('AutoLog').data.length - 1, logs.length);
PROPS.SCHEDULE_API_CHECK_AT = String(NOW); API_RACES = []; G.autoRaceManager();
t('เช็ก API ไม่เกินทุก 6 ชม.', SS.getSheetByName('AutoLog').data.length - 1, logs.length);

// 6) ปุ่มซิงค์เวลาใช้กฎเดียวกัน (Sprint weekend ปิดก่อน Sprint Race)
API_RACES = fb.races.map(x => JSON.parse(JSON.stringify(x)));
API_RACES[2].Sprint = { date: '2027-04-03', time: '02:00:00Z' };
r = G.adminSyncOfficialSchedule('9999', '2027');
t('ซิงค์: Sprint+Main R03 ปิดพร้อมกัน', ['R03-SPRINT', 'R03-MAIN'].map(id => races.data.find(r => r[0] === id)[3]), ['2027-04-03 08:00:00', '2027-04-03 08:00:00']);
t('ซิงค์: สำเร็จ ไม่มีต่าง', [r.success, /⚠️/.test(r.msg), PROPS.SCHEDULE_SOURCE_2027], [true, false, 'api']);
