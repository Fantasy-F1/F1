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
  ss.getSheets = () => ss.sheets.slice();
  return ss;
}

// ---------- บริการของ Apps Script จำลอง ----------
let PUSHES = [], PUSH_FAIL = false, FETCH_HOOK = null;
let SS, PROPS, API_RACES, NOW = Date.parse('2026-12-20T00:00:00Z');
const pad = n => String(n).padStart(2, '0');
const env = {
  SpreadsheetApp: { getActiveSpreadsheet: () => SS },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in PROPS ? PROPS[k] : null), setProperty: (k, v) => { PROPS[k] = String(v); }, deleteProperty: k => { delete PROPS[k]; }, getProperties: () => Object.assign({}, PROPS) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  UrlFetchApp: { fetch: (u, o) => { if (FETCH_HOOK) { const h = FETCH_HOOK(u); if (h !== undefined) return { getResponseCode: () => h === null ? 404 : 200, getContentText: () => JSON.stringify(h) }; } if (/onesignal/.test(u)) { PUSHES.push({ u, o, body: JSON.parse(o.payload) }); return { getResponseCode: () => PUSH_FAIL ? 400 : 200, getContentText: () => PUSH_FAIL ? '{"errors":["bad key"]}' : '{"id":"n1"}' }; } return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ MRData: { RaceTable: { Races: API_RACES } } }) }; } },
  Utilities: { base64EncodeWebSafe: x => Buffer.from(x).toString('base64'), formatDate: (d, tz, f) => { const x = new FakeDate(d.getTime() + 7 * 3600000); return f.replace('yyyy', x.getUTCFullYear()).replace('MM', pad(x.getUTCMonth() + 1)).replace('dd', pad(x.getUTCDate())).replace('HH', pad(x.getUTCHours())).replace('mm', pad(x.getUTCMinutes())).replace('ss', pad(x.getUTCSeconds())).replace(/'/g, ''); } },
  Logger: { log() {} }
};
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const G = new Function(...Object.keys(env), 'Date', src + '; return { resetTestCopy, getCachedInitData, autoQuickResults, autoFrequentTasks, saveResultAndCalculate, autoDeadlineReminders, adminSetupNewSeasonCalendar, adminSyncOfficialSchedule, autoRaceManager, getInitDataFromSheets, scheduleFromFallback_, raceDeadlineOf_ };')(...Object.values(env), FakeDate);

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

// 7) แจ้งเตือนคนที่ยังไม่ส่งโพย 24 ชม. / 2 ชม. ก่อนปิดรับ (OneSignal)
{
  const fmt = ms => new RealDate(ms); // ชีตจริงคืนค่าเป็น Date
  const DL = NOW + 20 * 3600000; // ปิดรับในอีก 20 ชม.
  const DL2 = DL + 30 * 3600000;  // สนามหลังจากนั้น
  SS = makeSS({
    Races: [['RaceID', 'Name', 'Type', 'Deadline', 'Status'],
      ['R05-SPRINT', 'Miami Grand Prix (Sprint)', 'Sprint', fmt(DL), 'OPEN'],
      ['R05-MAIN', 'Miami Grand Prix', 'Main', fmt(DL), 'OPEN'],
      ['R06-MAIN', 'Emilia Romagna Grand Prix', 'Main', fmt(DL2), 'OPEN'],
      ['R04-MAIN', 'Japanese Grand Prix', 'Main', fmt(NOW - 3600000), 'OPEN']],
    Players: [['Time', 'Name'], ['', 'Alice'], ['', 'Bob'], ['', 'Cara']],
    Predictions: [['Time', 'Player', 'RaceID'], ['', 'Alice', 'R05-SPRINT'], ['', 'alice', 'R05-MAIN'], ['', 'Bob', 'R05-MAIN']]
  });
  PROPS = {}; PUSHES = []; PUSH_FAIL = false;
  let r = G.autoDeadlineReminders();
  t('แจ้งเตือน: ไม่มีคีย์ = ไม่ส่ง', [r.success, PUSHES.length], [false, 0]);

  PROPS.ONESIGNAL_REST_API_KEY = 'os_v2_app_test';
  r = G.autoDeadlineReminders();
  t('แจ้งเตือน 24 ชม.: ส่งครั้งเดียวรวม Sprint+Main ถึงคนที่ยังส่งไม่ครบ', PUSHES.map(p => p.body.include_aliases.external_id), [['Bob', 'Cara']]);
  t('แจ้งเตือน 24 ชม.: ข้อความ + หัวคีย์', [/Miami Grand Prix ปิดรับใน 24 ชั่วโมง/.test(PUSHES[0].body.contents.en), PUSHES[0].o.headers.Authorization, PUSHES[0].body.app_id], [true, 'Key os_v2_app_test', 'c8d50ad3-c024-4c14-be21-45df9aaaa061']);
  G.autoDeadlineReminders();
  t('แจ้งเตือน 24 ชม.: ไม่ส่งซ้ำ', PUSHES.length, 1);

  NOW = DL - 90 * 60000; // เหลือ 1.5 ชม.
  G.autoDeadlineReminders();
  t('แจ้งเตือน 2 ชม.: ส่งอีกครั้ง', [PUSHES.length, /2 ชั่วโมง/.test(PUSHES[1].body.contents.en)], [2, true]);
  G.autoDeadlineReminders();
  t('แจ้งเตือน 2 ชม.: ไม่ส่งซ้ำ / สนามที่หมดเวลาแล้วไม่แจ้ง', PUSHES.length, 2);

  NOW = DL2 - 60 * 60000; // สนามถัดไปเหลือ 1 ชม. (ไม่เคยส่ง 24 ชม.) → ส่งแค่ 2 ชม. ครั้งเดียว
  G.autoDeadlineReminders();
  t('แจ้งเตือน: เปิดสนามช้า ส่งเฉพาะช่วงล่าสุด ไม่ส่งย้อน', [PUSHES.length, /2 ชั่วโมง/.test(PUSHES[2].body.contents.en), PUSHES[2].body.include_aliases.external_id], [3, true, ['Alice', 'Bob', 'Cara']]);
  G.autoDeadlineReminders();
  t('แจ้งเตือน: 24 ชม. ของสนามนั้นไม่ส่งย้อนหลัง', PUSHES.length, 3);
  t('แจ้งเตือน: บันทึกใน AutoLog', SS.getSheetByName('AutoLog').data.slice(1).map(x => x[2]), ['แจ้งเตือนก่อนปิดรับ 24 ชั่วโมง', 'แจ้งเตือนก่อนปิดรับ 2 ชั่วโมง', 'แจ้งเตือนก่อนปิดรับ 2 ชั่วโมง']);

  // ทุกคนส่งแล้ว → ไม่ส่ง · ส่งไม่สำเร็จ → บันทึกสาเหตุ
  SS.getSheetByName('Races').data.push(['R07-MAIN', 'Monaco Grand Prix', 'Main', fmt(NOW + 10 * 3600000), 'OPEN']);
  ['Alice', 'Bob', 'Cara'].forEach(n => SS.getSheetByName('Predictions').data.push(['', n, 'R07-MAIN']));
  PUSH_FAIL = true;
  SS.getSheetByName('Races').data.push(['R08-MAIN', 'Spanish Grand Prix', 'Main', fmt(NOW + 12 * 3600000), 'OPEN']);
  G.autoDeadlineReminders();
  const last = SS.getSheetByName('AutoLog').data.slice(-2).map(x => x[3]);
  t('แจ้งเตือน: ทุกคนส่งแล้วไม่แจ้ง / ส่งไม่สำเร็จบันทึกสาเหตุ', [PUSHES.length, /ทุกคนส่งโพยแล้ว/.test(last[0]), /ส่งไม่สำเร็จ \(HTTP 400/.test(last[1])], [4, true, true]);
}

// 8) ตัดคะแนนทันทีหลังธงหมากรุก: Jolpica ก่อน → OpenF1 หลังเซสชันจบ → ครบ 36 ชม. เทียบผลทางการ
{
  const T0 = Date.parse('2027-05-02T19:00:00Z'); // เวลาปิดรับ (1 ชม. ก่อนควอลิฟาย)
  NOW = T0 + 3600000;
  const head13 = ['RaceID', 'Name', 'Type', 'Deadline', 'Status', 'Link', 'P1', 'P2', 'P3', 'P4', 'FL', 'P5', 'P6'];
  SS = makeSS({
    Races: [head13,
      ['R06-MAIN', 'Miami Grand Prix', 'Main', new RealDate(T0), 'OPEN', '', '', '', '', '', '', '', ''],
      ['R07-MAIN', 'Emilia Romagna Grand Prix', 'Main', new RealDate(T0 - 86400000), 'OPEN', '', '', '', '', '', '', '', '']],
    Players: [['Time', 'Name', 'Score', 'Team', 'PIN'], ['', 'Alice', 0, 'Ferrari', "'1111"]],
    Predictions: [['Time', 'Player', 'RaceID', 'P1', 'P2', 'P3', 'P4', 'FL', 'Score', 'DRS'],
      [new RealDate(T0 - 3600000), 'Alice', 'R06-MAIN', 'Max Verstappen', 'Lando Norris', 'Charles Leclerc', 'Oscar Piastri', 'Max Verstappen', '', '']],
    Leaderboard: [['Rank', 'Name', 'Score', 'Exact']]
  });
  PROPS = {};
  const JOLPICA = {}; // รหัสสนาม → ผล Jolpica (ยังไม่มี = ว่าง)
  const OF1 = { live: false, ended: false };
  const race = (start) => ({ session_key: 9100, session_name: 'Race', date_start: new RealDate(start).toISOString(), date_end: new RealDate(start + 2 * 3600000).toISOString() });
  const RACE_START = T0 + 25 * 3600000;
  const drv = [[1, 'Max', 'Verstappen'], [4, 'Lando', 'Norris'], [16, 'Charles', 'Leclerc'], [81, 'Oscar', 'Piastri'], [63, 'George', 'Russell']];
  const jRes = names => ({ MRData: { RaceTable: { Races: [{ url: 'https://x', Results: names.map((n, i) => ({ position: String(i + 1), positionText: String(i + 1), Driver: { givenName: n[1], familyName: n[2] }, FastestLap: i === 0 ? { rank: '1' } : undefined })) }] } } });
  FETCH_HOOK = u => {
    if (/jolpi/.test(u)) { const m = u.match(/\/(\d+)\/results\.json/); const k = m && JOLPICA[m[1]]; return k ? jRes(k) : { MRData: { RaceTable: { Races: [] } } }; }
    if (/openf1/.test(u)) {
      if (OF1.live) return { detail: 'live session in progress' };
      if (/sessions\?/.test(u)) return [race(RACE_START - 7 * 86400000), race(RACE_START)];
      if (/session_result/.test(u)) return OF1.ended ? drv.map((d, i) => ({ position: i + 1, driver_number: d[0], dnf: false, dns: false, dsq: false })) : [];
      if (/drivers\?/.test(u)) return drv.map(d => ({ driver_number: d[0], first_name: d[1], last_name: d[2] }));
      if (/laps\?/.test(u)) return [{ driver_number: 1, lap_duration: 91.2 }, { driver_number: 16, lap_duration: 90.8 }, { driver_number: 4, lap_duration: null }];
    }
    return undefined;
  };
  const row = id => SS.getSheetByName('Races').data.find(r => r[0] === id);

  // ยังไม่แข่ง: ไม่มีอะไรเกิดขึ้น
  G.autoQuickResults();
  t('ตัดเร็ว: ยังไม่แข่ง ไม่ตัดคะแนน', [row('R06-MAIN')[4], row('R07-MAIN')[4]], ['OPEN', 'OPEN']);

  // R07: Jolpica มีผลแล้ว → ตัดคะแนนทันที
  JOLPICA['7'] = [[1, 'Lando', 'Norris'], [2, 'Max', 'Verstappen'], [3, 'Oscar', 'Piastri'], [4, 'Charles', 'Leclerc'], [5, 'George', 'Russell']];
  G.autoQuickResults();
  t('ตัดเร็ว (Jolpica): R07 ตัดคะแนนแล้ว + เก็บ P5', [row('R07-MAIN')[4], row('R07-MAIN')[6], row('R07-MAIN')[11], JSON.parse(PROPS['AUTOCALC_R07-MAIN']).src], ['CALCULATED', 'Lando Norris', 'George Russell', 'Jolpica']);

  // R06: ระหว่างแข่ง OpenF1 ปิด (ถ่ายทอดสด) → ไม่ตัด
  NOW = RACE_START + 60 * 60000; OF1.live = true;
  G.autoQuickResults();
  t('ตัดเร็ว: ระหว่างแข่ง OpenF1 ไม่ให้ข้อมูล = ไม่ตัด', row('R06-MAIN')[4], 'OPEN');
  // จบตามตารางแล้วแต่ยังไม่ถึง 30 นาที → ไม่ตัด
  OF1.live = false; OF1.ended = true; NOW = RACE_START + 2 * 3600000 + 10 * 60000;
  G.autoQuickResults();
  t('ตัดเร็ว: จบไม่ถึง 30 นาที รอก่อน', row('R06-MAIN')[4], 'OPEN');
  // ครบ 30 นาที Jolpica ยังไม่มี → ใช้ OpenF1
  NOW = RACE_START + 2 * 3600000 + 31 * 60000;
  G.autoQuickResults();
  t('ตัดเร็ว (OpenF1): R06 ตัดคะแนนจริงทันที', [row('R06-MAIN')[4], row('R06-MAIN').slice(6, 12).join('|'), JSON.parse(PROPS['AUTOCALC_R06-MAIN']).src],
    ['CALCULATED', 'Max Verstappen|Lando Norris|Charles Leclerc|Oscar Piastri|Charles Leclerc|George Russell', 'OpenF1']);
  t('ตัดเร็ว: คะแนนขึ้นใน STANDINGS', SS.getSheetByName('Leaderboard').data.slice(1).map(r => r[1] + ':' + r[2]).join(','), 'Alice:' + (4 * 4 + 5));
  t('ตัดเร็ว: บันทึก AutoLog', SS.getSheetByName('AutoLog').data.slice(1).map(r => r[2]), ['ตัดคะแนนทันทีหลังจบเรซ (Jolpica)', 'ตัดคะแนนทันทีหลังจบเรซ (OpenF1)']);
  G.autoQuickResults();
  t('ตัดเร็ว: ไม่ตัดซ้ำ', SS.getSheetByName('AutoLog').data.length - 1, 2);

  // ครบ 36 ชม.: ผลทางการ Jolpica ต่าง (Verstappen โดนลงโทษ) → ตัดคะแนนใหม่ให้เอง
  JOLPICA['6'] = [[4, 'Lando', 'Norris'], [1, 'Max', 'Verstappen'], [16, 'Charles', 'Leclerc'], [81, 'Oscar', 'Piastri'], [63, 'George', 'Russell']];
  JOLPICA['7'] = JOLPICA['7'];
  NOW = T0 + 37 * 3600000;
  G.autoRaceManager();
  t('36 ชม.: ผลทางการต่าง → ตัดคะแนนใหม่', [row('R06-MAIN')[6], JSON.parse(PROPS['AUTOCALC_R06-MAIN']).final], ['Lando Norris', true]);
  const logs8 = SS.getSheetByName('AutoLog').data.slice(1).map(r => r[1] + ':' + r[2]);
  t('36 ชม.: บันทึกแก้ผล / R07 ผลตรง ยืนยัน', [logs8.includes('R06-MAIN:แก้ผลตามผลทางการล่าสุด (ตัดคะแนนใหม่)'), logs8.includes('R07-MAIN:ยืนยันผลทางการ')], [true, true]);
  const n8 = logs8.length; G.autoRaceManager();
  t('36 ชม.: เทียบครั้งเดียว', SS.getSheetByName('AutoLog').data.length - 1, n8);

  // แอดมินกรอกผลเอง → ล้างสถานะอัตโนมัติ ระบบไม่แก้ทับ
  PROPS.AdminPIN = '9999'; PROPS['AUTOCALC_R07-MAIN'] = JSON.stringify({ src: 'OpenF1', sig: 'x' });
  G.saveResultAndCalculate('9999', { raceId: 'R07-MAIN', type: 'Main', p1: 'Oscar Piastri', p2: 'Lando Norris', p3: 'Max Verstappen', p4: 'Charles Leclerc', p5: '', fl: '' });
  t('แอดมินกรอกเอง: ระบบไม่แก้ทับ', ['AUTOCALC_R07-MAIN' in PROPS, row('R07-MAIN')[6]], [false, 'Oscar Piastri']);
  FETCH_HOOK = null;
}

// 🧪 ระบบทดสอบแยก (ชีตสำเนา): IS_TEST_COPY = yes → ไม่ส่งแจ้งเตือน · resetTestCopy ล้างผลทดสอบกลับเป็นต้นฤดูกาล
{
  const fmt = ms => new RealDate(ms);
  const DL = NOW + 20 * 3600000;
  const fresh = () => makeSS({
    Races: [['RaceID', 'Name', 'Type', 'Deadline', 'Status', 'Link', 'P1', 'P2', 'P3', 'P4', 'FL', 'P5', 'P6'],
      ['R01-SPRINT', 'Bahrain Grand Prix (Sprint)', 'Sprint', fmt(DL), 'OPEN', '', '', '', '', '', '', '', ''],
      ['R01-MAIN', 'Bahrain Grand Prix', 'Main', fmt(DL), 'OPEN', '', '', '', '', '', '', '', ''],
      ['R02-MAIN', 'Saudi Arabian Grand Prix', 'Main', fmt(DL + 7 * 86400000), 'CLOSED', '', '', '', '', '', '', '', '']],
    Players: [['Time', 'Name', 'Score', 'Team', 'PIN'], ['', 'Alice', 0, 'Ferrari', "'1111"], ['', 'Bob', 0, 'McLaren', "'2222"]],
    Predictions: [['Time', 'Player', 'RaceID', 'P1', 'P2', 'P3', 'P4', 'FL', 'Score', 'DRS'],
      [fmt(NOW), 'Alice', 'R01-MAIN', 'Oscar Piastri', 'Lando Norris', 'Max Verstappen', 'George Russell', 'Oscar Piastri', '', '']],
    Leaderboard: [['Rank', 'Name', 'Score', 'Team']]
  });

  // ชีตจริง (ไม่ได้ตั้ง IS_TEST_COPY): ไม่มี testCopy, resetTestCopy ไม่ยอมรัน, แจ้งเตือนส่งตามปกติ
  SS = fresh(); PROPS = { AdminPIN: '9999', ONESIGNAL_REST_API_KEY: 'os_v2_app_test' }; PUSHES = [];
  t('ชีตจริง: ไม่บอกว่าเป็นชีตทดสอบ', G.getCachedInitData().testCopy, undefined);
  let err = ''; try { G.resetTestCopy(); } catch (e) { err = e.message; }
  t('ชีตจริง: resetTestCopy ไม่ยอมรัน ข้อมูลอยู่ครบ', [/IS_TEST_COPY/.test(err), SS.getSheetByName('Predictions').getLastRow()], [true, 2]);
  G.autoDeadlineReminders();
  t('ชีตจริง: แจ้งเตือนส่งตามปกติ', PUSHES.length, 1);

  // ชีตสำเนา: เทส ส่งโพย → กรอกผล → ล้าง
  SS = fresh(); PROPS = { AdminPIN: '9999', ONESIGNAL_REST_API_KEY: 'os_v2_app_test', IS_TEST_COPY: 'yes' }; PUSHES = [];
  t('ชีตทดสอบ: แอปรู้ว่าเป็นชีตทดสอบ', G.getCachedInitData().testCopy, true);
  G.autoDeadlineReminders();
  t('ชีตทดสอบ: ไม่ส่งแจ้งเตือนถึงผู้เล่นจริง', [PUSHES.length, SS.getSheetByName('AutoLog').data.slice(1).some(r => /ไม่ส่งแจ้งเตือน/.test(r.join(' ')))], [0, true]);
  G.saveResultAndCalculate('9999', { raceId: 'R01-MAIN', type: 'Main', p1: 'Oscar Piastri', p2: 'Lando Norris', p3: 'Max Verstappen', p4: 'George Russell', p5: 'Charles Leclerc', fl: 'Oscar Piastri' });
  t('ชีตทดสอบ: ตัดคะแนนได้ (Grand Slam 16+5+2)', [SS.getSheetByName('Races').data[2][4], SS.getSheetByName('Leaderboard').data[1].slice(1, 3)], ['CALCULATED', ['Alice', 23]]);
  t('ชีตทดสอบ: มีชีตสำรอง BK_', SS.getSheetByName('Races') && SS.getSheets().some(sh => /^BK_R01-MAIN/.test(sh.getName())), true);
  PROPS['REMIND_R01_24h'] = '1'; PROPS['AUTOCALC_R02-MAIN'] = '{}';
  const out = G.resetTestCopy();
  const rs = SS.getSheetByName('Races').data.slice(1);
  t('reset: สนามแรก OPEN ที่เหลือ CLOSED ผลถูกลบ เวลาปิดรับเดิม', rs.map(r => [r[0], r[4], r.slice(5, 13).join(''), +r[3]]),
    [['R01-SPRINT', 'OPEN', '', DL], ['R01-MAIN', 'OPEN', '', DL], ['R02-MAIN', 'CLOSED', '', DL + 7 * 86400000]]);
  t('reset: คำทาย/ตารางคะแนนว่าง คะแนนตั้งต้น 0 PIN อยู่ครบ', [SS.getSheetByName('Predictions').getLastRow(), SS.getSheetByName('Leaderboard').getLastRow(), SS.getSheetByName('Players').data.slice(1).map(r => r[2] + r[4])], [1, 1, ["0'1111", "0'2222"]]);
  t('reset: ลบชีต BK_ และสถานะแจ้งเตือน/ตัดอัตโนมัติ', [SS.getSheets().some(sh => /^BK_/.test(sh.getName())), Object.keys(PROPS).sort()], [false, ['AdminPIN', 'IS_TEST_COPY', 'ONESIGNAL_REST_API_KEY']]);
  t('reset: คืนข้อความสรุป', [out.success, /คำทาย 1 แถว/.test(out.msg)], [true, true]);
}

// 🏁 กติกาคิดตามฤดูกาลของชีต Races ไม่ใช่เวลาปิดรับของสนามเดียว (แอดมินเลื่อนเวลาปิดรับสนามหนึ่งไปปี 2026 ตอนเทส ก็ยังเป็นกติกา 2027)
{
  const fmt = iso => new RealDate(iso);
  const sheetFor = (r01Deadline, otherYear) => makeSS({
    Races: [['RaceID', 'Name', 'Type', 'Deadline', 'Status', 'Link', 'P1', 'P2', 'P3', 'P4', 'FL', 'P5', 'P6'],
      ['R01-MAIN', 'Bahrain Grand Prix', 'Main', fmt(r01Deadline), 'OPEN', '', '', '', '', '', '', '', ''],
      ['R02-MAIN', 'Saudi Arabian Grand Prix', 'Main', fmt(otherYear + '-03-21T13:00:00Z'), 'CLOSED', '', '', '', '', '', '', '', ''],
      ['R03-MAIN', 'Australian Grand Prix', 'Main', fmt(otherYear + '-04-04T05:00:00Z'), 'CLOSED', '', '', '', '', '', '', '', ''],
      ['R04-MAIN', 'Japanese Grand Prix', 'Main', fmt(otherYear + '-04-11T05:00:00Z'), 'CLOSED', '', '', '', '', '', '', '', '']],
    Players: [['Time', 'Name', 'Score', 'Team', 'PIN'], ['', 'Alice', 0, 'Ferrari', "'1111"], ['', 'Bob', 0, 'McLaren', "'2222"]],
    Predictions: [['Time', 'Player', 'RaceID', 'P1', 'P2', 'P3', 'P4', 'FL', 'Score', 'DRS'],
      ['', 'Alice', 'R01-MAIN', 'Oscar Piastri', 'Lando Norris', 'Max Verstappen', 'George Russell', 'Oscar Piastri', '', ''],
      ['', 'Bob', 'R01-MAIN', 'Lando Norris', 'Max Verstappen', 'George Russell', 'Charles Leclerc', '', '', '']],
    Leaderboard: [['Rank', 'Name', 'Score', 'Team']]
  });
  const result = { raceId: 'R01-MAIN', type: 'Main', p1: 'Oscar Piastri', p2: 'Lando Norris', p3: 'Max Verstappen', p4: 'George Russell', p5: 'Charles Leclerc', fl: 'Oscar Piastri' };
  const board = () => SS.getSheetByName('Leaderboard').data.slice(1).map(r => r[1] + ':' + r[2]).join(',');

  // ชีต 2027 แต่ R01 ถูกเลื่อนเวลาปิดรับเป็น 19 ธ.ค. 2026 (เทส) → ยังเป็นกติกา 2027
  SS = sheetFor('2026-12-19T12:00:00Z', 2027); PROPS = { AdminPIN: '9999' };
  let out = G.saveResultAndCalculate('9999', result);
  t('กติกา: ชีต 2027 สนามที่เลื่อนเวลาปิดรับไปปี 2026 ยังใช้กติกาใหม่ (ข้อความ + คะแนน)', [/กติกาใหม่/.test(out.msg), board()], [true, 'Alice:23,Bob:8']);
  t('กติกา: แอปได้ scoring = gap ของสนามนั้น', G.getInitDataFromSheets().races.find(r => r.id === 'R01-MAIN').scoring, 'gap');

  // ชีต 2026 ทั้งชีต → กติกาเดิม (เป๊ะ 2, FL 1)
  SS = sheetFor('2026-03-07T05:00:00Z', 2026); PROPS = { AdminPIN: '9999' };
  out = G.saveResultAndCalculate('9999', result);
  t('กติกา: ชีตปี 2026 ยังใช้กติกาเดิม', [/กติกาใหม่/.test(out.msg), G.getInitDataFromSheets().races.find(r => r.id === 'R01-MAIN').scoring], [false, 'classic']);
}
