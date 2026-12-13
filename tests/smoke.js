// ====================================================================
// 🧪 SMOKE TEST: เปิดแอปด้วยข้อมูลจำลอง แล้วเช็กว่าทุกหน้าแสดงผลได้ไม่มี error
// วิธีรัน:  npm install playwright && npx playwright install chromium && node tests/smoke.js
// ไม่ต่อ Google Sheet จริง (ข้อมูลทั้งหมดในไฟล์นี้เป็นข้อมูลปลอม)
// ====================================================================
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const NM = process.env.LOCAL_NODE_MODULES || ''; // ใช้ไฟล์ Bootstrap ในเครื่องแทน CDN (ถ้าเน็ตบล็อก CDN)
const names = ['Australia','China','Japan','Miami','Canada','Monaco','Barcelona','Austria','Great Britain','Belgium','Hungary','Netherlands','Italy','Spain Madrid','Azerbaijan','Bahrain','Singapore','United States','Mexico','Brazil','Las Vegas','Qatar','Abu Dhabi'];
const races = [];
// เวลาปิดรับของสนามที่เปิดอยู่ อิงเวลาปัจจุบัน (รูปแบบเวลาไทย 'YYYY-MM-DD HH:mm') กันชุดทดสอบพังเมื่อวันที่ผ่านไป
const thaiTime = ms => new Date(ms + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const DAY = 24 * 3600e3;
names.forEach((n, i) => {
  const r = 'R' + String(i + 1).padStart(2, '0');
  const st = i < 21 ? 'CALCULATED' : (i === 21 ? 'OPEN' : 'UPCOMING');
  const mon = String(Math.min(12, 3 + Math.floor(i / 2.3))).padStart(2, '0');
  const dl = i === 21 ? thaiTime(Date.now() + DAY) : (i === 22 ? thaiTime(Date.now() + 8 * DAY) : '2026-' + mon + '-0' + (1 + i % 8) + ' 18:00');
  if (i === 5 || i === 21) races.push({ id: r + '-SPRINT', name: n + ' (Sprint)', type: 'Sprint', status: st, deadline: i === 21 ? thaiTime(Date.now() - DAY) : dl, trackInfo: {} });
  races.push({ id: r + '-MAIN', name: n, type: 'Main', status: st, deadline: dl, trackInfo: {} });
});
const D = { ANT: ['Andrea Kimi', 'Antonelli', 'mercedes'], RUS: ['George', 'Russell', 'mercedes'], PIA: ['Oscar', 'Piastri', 'mclaren'], NOR: ['Lando', 'Norris', 'mclaren'], VER: ['Max', 'Verstappen', 'red_bull'], LEC: ['Charles', 'Leclerc', 'ferrari'], HAM: ['Lewis', 'Hamilton', 'ferrari'] };
const pods = [['ANT', 'RUS', 'PIA'], ['VER', 'NOR', 'LEC'], ['LEC', 'HAM', 'NOR']];
const res = pos => ({ MRData: { total: '22', RaceTable: { Races: names.slice(0, 22).map((n, i) => { const c = pods[i % 3][pos - 1]; return { round: String(i + 1), raceName: n + ' Grand Prix', Results: [{ position: String(pos), Driver: { code: c, givenName: D[c][0], familyName: D[c][1] }, Constructor: { constructorId: D[c][2], name: D[c][2] } }] }; }) } } });
// ข้อมูลรอบซ้อมจำลองสำหรับ RACE INTEL (FP1 จบ, FP2 จบ, FP3/QUALI ยังไม่ถึง) อิงเวลาปัจจุบัน
const NOW = Date.now(), H = 3600e3;
const ixSessions = [['Practice 1', 9001, -30], ['Practice 2', 9002, -26], ['Practice 3', 9003, 20], ['Qualifying', 9004, 24], ['Race', 9005, 48]]
  .map(([n, k, h]) => ({ session_name: n, session_key: k, meeting_key: 1300, date_start: new Date(NOW + h * H).toISOString(), date_end: new Date(NOW + h * H + H).toISOString() }));
const ixDrv = [[1, 'VER', 'Max', 'Verstappen', 94.20, 0.04], [4, 'NOR', 'Lando', 'Norris', 94.30, 0.10], [16, 'LEC', 'Charles', 'Leclerc', 94.52, 0.02], [81, 'PIA', 'Oscar', 'Piastri', 94.60, 0.11], [63, 'RUS', 'George', 'Russell', 94.80, 0.05], [44, 'HAM', 'Lewis', 'Hamilton', 95.00, 0.18], [12, 'ANT', 'Kimi', 'Antonelli', 95.10, 0.07]];
const ixDrivers = ixDrv.map(d => ({ driver_number: d[0], name_acronym: d[1], first_name: d[2], last_name: d[3], full_name: d[2] + ' ' + d[3], team_colour: '888888' }));
function ixLaps(key) {
  const laps = [], stints = [];
  ixDrv.forEach((d, di) => {
    let n = 1; const noise = i => ((di * 7 + i * 13) % 5 - 2) * 0.03;
    laps.push({ driver_number: d[0], lap_number: n++, lap_duration: 120, is_pit_out_lap: true });
    for (let q = 0; q < 2; q++) { laps.push({ driver_number: d[0], lap_number: n++, lap_duration: 89.8 + di * 0.08 + q * 0.05 }); laps.push({ driver_number: d[0], lap_number: n++, lap_duration: 118 }); }
    stints.push({ driver_number: d[0], stint_number: 1, compound: 'SOFT', lap_start: 1, lap_end: n - 1 });
    if (key === 9002) {
      const s = n; laps.push({ driver_number: d[0], lap_number: n++, lap_duration: 125, is_pit_out_lap: true });
      for (let i = 0; i < 10; i++) laps.push({ driver_number: d[0], lap_number: n++, lap_duration: d[4] - 0.2 + d[5] * i + noise(i) });
      laps.push({ driver_number: d[0], lap_number: n++, lap_duration: 110 });
      stints.push({ driver_number: d[0], stint_number: 2, compound: d[1] === 'LEC' || d[1] === 'RUS' ? 'HARD' : 'MEDIUM', lap_start: s, lap_end: n - 1 });
    }
  });
  return { laps, stints };
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => localStorage.setItem('f1_player_name', 'Alice'));
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith('http://app.test/')) { const f = path.join(ROOT, decodeURIComponent(new URL(url).pathname)); return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404, body: '' }); }
    if (NM && url.includes('bootstrap') && url.endsWith('.css')) return route.fulfill({ path: NM + '/bootstrap/dist/css/bootstrap.min.css', contentType: 'text/css' });
    if (NM && url.includes('bootstrap.bundle.min.js')) return route.fulfill({ path: NM + '/bootstrap/dist/js/bootstrap.bundle.min.js' });
    if (NM && url.includes('chart.js')) return route.fulfill({ path: NM + '/chart.js/dist/chart.umd.js' });
    if (!NM && /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(url)) return route.continue();
    const J = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o), headers: { 'access-control-allow-origin': '*' } });
    if (url.includes('fonts.googleapis') || url.includes('fonts.gstatic')) return route.continue();
    if (url.includes('script.google.com')) { let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (body.action === 'getInitData') return J({ success: true, players: ['Alice','Bob','Cara'], races, leaderboard: [[1, 'Alice', 30, 5, 'Ferrari']] });
      if (body.action === 'getRaceBreakdown') { const sp = /SPRINT/.test(body.raceId); return J({ actual: { name: body.raceId, p1: 'Lando Norris', p2: 'Charles Leclerc', p3: 'Max Verstappen', p4: 'Lewis Hamilton', fl: sp ? '' : 'Lando Norris' }, userPred: { p1: 'Lando Norris', p2: 'Max Verstappen', p3: 'Charles Leclerc', p4: 'Lewis Hamilton', fl: sp ? '' : 'Lando Norris', score: sp ? 4 : 5 } }); }
      if (body.action === 'getCommunityPredictions') { if (/R05/.test(body.raceId)) return J({ locked: true, predictions: [] }); if (/R22/.test(body.raceId)) return J({ locked: false, msg: 'ซ่อนไว้', submitted: ['Pond','Tor','Beam','Jidapa'] }); return J({ locked: true, predictions: [
 { player: 'Pond', p1:'Lando Norris', p2:'Charles Leclerc', p3:'Max Verstappen', p4:'Lewis Hamilton', fl:'Lando Norris', score: 9 },
 { player: 'Jidapa', p1:'Lando Norris', p2:'Max Verstappen', p3:'Charles Leclerc', p4:'Lewis Hamilton', fl:'Lando Norris', score: 5 },
 { player: 'Tor', p1:'Max Verstappen', p2:'Lando Norris', p3:'Charles Leclerc', p4:'Lewis Hamilton', fl:'Lando Norris', score: 3 },
 { player: 'Beam', p1:'Charles Leclerc', p2:'Lewis Hamilton', p3:'George Russell', p4:'Oscar Piastri', fl:'George Russell', score: 0 }] }); }
      if (body.action === 'getUserSavedPrediction') return J(global.__saved ? { found: true, submittedAt: '10/12/2026 20:15:00', p1: 'Oscar Piastri', p2: 'Lando Norris', p3: '', p4: '', fl: '' } : { found: false });
      return J({ success: true, data: [] }); }
    if (url.includes('/2025.json')) return J({ MRData: { RaceTable: { Races: [{ round: '2', raceName: 'Chinese Grand Prix', Circuit: { circuitId: 'shanghai' } }, { round: '6', raceName: 'Miami Grand Prix', Circuit: { circuitId: 'miami' } }] } } });
    if (/2025\/2\/results/.test(url)) { const rows = [['Oscar','Piastri','PIA','mclaren','McLaren','1:30:55.026'],['Lando','Norris','NOR','mclaren','McLaren','+9.748'],['George','Russell','RUS','mercedes','Mercedes','+11.097'],['Max','Verstappen','VER','red_bull','Red Bull','+16.656'],['Esteban','Ocon','OCO','haas','Haas F1 Team','+49.969'],['Andrea Kimi','Antonelli','ANT','mercedes','Mercedes','+53.748'],['Alexander','Albon','ALB','williams','Williams','+56.321'],['Oliver','Bearman','BEA','haas','Haas F1 Team','+61.303'],['Lance','Stroll','STR','aston_martin','Aston Martin','+70.204'],['Carlos','Sainz','SAI','williams','Williams','+76.387'],['Isack','Hadjar','HAD','rb','RB F1 Team',null,'+1 Lap'],['Fernando','Alonso','ALO','aston_martin','Aston Martin',null,'Brakes']]; return J({ MRData: { RaceTable: { Races: [{ Results: rows.map((r,i)=>({ position: String(i+1), status: r[6]||'Finished', Time: r[5]?{time:r[5]}:undefined, Driver:{givenName:r[0],familyName:r[1],code:r[2]}, Constructor:{constructorId:r[3],name:r[4]} })) }] } } }); }
    if (/2025\/2\/qualifying/.test(url)) { const q=[['Oscar','Piastri','PIA','mclaren','McLaren','1:30.641'],['George','Russell','RUS','mercedes','Mercedes','1:30.723'],['Lando','Norris','NOR','mclaren','McLaren','1:30.793'],['Max','Verstappen','VER','red_bull','Red Bull','1:30.817'],['Lewis','Hamilton','HAM','ferrari','Ferrari','1:30.927'],['Charles','Leclerc','LEC','ferrari','Ferrari','1:30.970'],['Isack','Hadjar','HAD','rb','RB F1 Team','1:30.978'],['Andrea Kimi','Antonelli','ANT','mercedes','Mercedes','1:30.996'],['Yuki','Tsunoda','TSU','rb','RB F1 Team','1:31.030'],['Alexander','Albon','ALB','williams','Williams','1:31.088']]; return J({ MRData: { RaceTable: { Races: [{ QualifyingResults: q.map((r,i)=>({ position:String(i+1), Q3:r[5], Driver:{givenName:r[0],familyName:r[1],code:r[2]}, Constructor:{constructorId:r[3],name:r[4]} })) }] } } }); }
    if (/2026\.json/.test(url)) return J({ MRData: { RaceTable: { Races: names.map((n, i) => ({ round: String(i + 1), raceName: n + ' Grand Prix', date: '2026-0' + (3 + Math.floor(i / 4)) + '-1' + (i % 9), Circuit: { circuitId: i===1?'shanghai':(i===3?'miami':'c'+i), Location: { locality: n, country: n } } })) } } });
    if (url.includes('openf1.org/v1/meetings')) return J([{ meeting_key: 1300, meeting_name: 'Qatar Grand Prix', date_start: new Date(NOW - 2 * 24 * H).toISOString() }]);
    if (url.includes('openf1.org/v1/sessions?meeting_key=1300')) return J(ixSessions);
    if (url.includes('openf1.org/v1/session_result?session_key=9004')) return J([4, 1, 16, 81, 63, 44, 12].map((n, i) => ({ driver_number: n, position: i + 1, duration: [89.9 + i * 0.05, 89.5 + i * 0.05, i < 10 ? 88.79 + i * 0.07 : null] })));
    let ixm = url.match(/openf1\.org\/v1\/(drivers|laps|stints)\?session_key=(900\d)/);
    if (ixm) { const k = +ixm[2]; if (ixm[1] === 'drivers') return J(ixDrivers); const d = ixLaps(k); return J(ixm[1] === 'laps' ? d.laps : d.stints); }
    if (url.includes('openf1.org/v1/sessions')) return J([{ session_name: 'Practice 3' }]);
    if (url.includes('openf1.org/v1/drivers')) return J([{driver_number:12,name_acronym:'ANT',team_colour:'27F4D2'},{driver_number:4,name_acronym:'NOR',team_colour:'FF8000'},{driver_number:1,name_acronym:'VER',team_colour:'3671C6'},{driver_number:16,name_acronym:'LEC',team_colour:'E8002D'}]);
    if (url.includes('openf1.org/v1/laps')) return J([{driver_number:12,duration_sector_1:24.812,duration_sector_2:27.9,duration_sector_3:39.5,st_speed:330},{driver_number:4,duration_sector_1:25.1,duration_sector_2:27.405,duration_sector_3:39.4,st_speed:331},{driver_number:1,duration_sector_1:25,duration_sector_2:27.6,duration_sector_3:39.117,st_speed:335},{driver_number:16,duration_sector_1:25.2,duration_sector_2:27.7,duration_sector_3:39.3,st_speed:338.4}]);
    let m = url.match(/2026\/results\/(\d)\.json/); if (m) return J(res(+m[1]));
    if (/2026\.json/.test(url)) return J({ MRData: { RaceTable: { Races: names.map((n, i) => ({ round: String(i + 1), raceName: n + ' Grand Prix', date: '2026-0' + (3 + Math.floor(i / 4)) + '-1' + (i % 9), Circuit: { Location: { locality: n, country: n } } })) } } });
    if (/openf1|jolpi/.test(url)) return J([]);
    return route.fulfill({ status: 404, body: '' });
  });
  const fail = [];
  const check = (ok, msg) => { console.log((ok ? '✅ ' : '❌ ') + msg); if (!ok) fail.push(msg); };
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(5000);
  await p.evaluate(() => { document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide()); });

  check(await p.locator('.lbx-card').count() > 0, 'STANDINGS: แสดงอันดับผู้เล่น');

  // ไอคอน: ทุกชื่อ fa-xxx ที่โค้ดใช้ต้องมีใน css/icons.css (ถ้าไม่มี ให้รัน tools/build-icons.py ใหม่)
  const iconCss = fs.readFileSync(path.join(ROOT, 'css/icons.css'), 'utf8');
  const iconSrc = ['index.html', 'api-service.js', 'data-config.js'].concat(fs.readdirSync(path.join(ROOT, 'js')).map(f => 'js/' + f)).map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const missingIcons = [...new Set(iconSrc.match(/(?<![\w-])fa-[a-z0-9]+(?:-[a-z0-9]+)*/g))].filter(n => !iconCss.includes('.' + n + '::before') && !iconCss.includes('.' + n + '{') && !iconCss.includes('.' + n + ','));
  check(missingIcons.length === 0, 'ไอคอน: มีครบทุกตัวที่ใช้' + (missingIcons.length ? ' (ขาด ' + missingIcons.join(', ') + ' → รัน tools/build-icons.py)' : ''));
  check(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('900 16px "Font Awesome 6 Free"'))), 'ไอคอน: โหลดฟอนต์ไอคอนจากในแอปได้');
  check(await p.evaluate(() => typeof Chart === 'undefined' && typeof handleAdminSubmit === 'undefined'), 'โหลดช้า: Chart.js และ admin.js ยังไม่โหลดตอนเปิดแอป');
  await p.evaluate(() => openAdminModal()); await p.waitForTimeout(1200);
  check(await p.evaluate(() => typeof handleAdminSubmit === 'function' && document.getElementById('adminModal').classList.contains('show')), 'แอดมิน: กดเปิดแผงแล้วโหลด admin.js และแสดงแผงได้');
  await p.evaluate(() => bootstrap.Modal.getInstance(document.getElementById('adminModal')).hide()); await p.waitForTimeout(600);
  check(await p.evaluate(() => ensureChartJs().then(() => typeof Chart === 'function')), 'กราฟ: โหลด Chart.js เมื่อต้องใช้ได้');

  await p.evaluate(() => showTab('tab-pred', document.querySelectorAll('.f1-nav-link')[1])); await p.waitForTimeout(2000);
  check(await p.locator('#tab-pred .pd-slot').count() >= 4, 'PREDICT: มีช่อง P1-P4');

  await p.evaluate(() => setRaceContext('R22-MAIN')); await p.waitForTimeout(2500);
  check(await p.locator('#ixPredPill .ix-pill:not(.off)').count() === 1, 'PREDICT: มีปุ่ม "ข้อมูลช่วยทาย" (FP2 จบแล้ว)');

  await p.evaluate(() => showTab('tab-center', document.querySelectorAll('.f1-nav-link')[2])); await p.waitForTimeout(2500);
  check(await p.locator('#tab-center').isVisible(), 'TRACK: เปิดได้');
  check(await p.locator('.lt-hud').count() === 0, 'TRACK: ไม่มี LAP TELEMETRY แล้ว');
  check(await p.locator('#ixTrackSec .ix-slot').count() === 4, 'TRACK: RACE INTEL แสดงการ์ดนักแข่ง 4 คน');
  check((await p.locator('#ixTrackSec .ix-slot .pd-name').first().textContent()).trim() === 'Verstappen', 'TRACK: อันดับ 1 Race Pace ถูกต้อง (VER)');

  await p.locator('#ixTrackSec .ix-lk button').click(); await p.waitForTimeout(1500);
  check(await p.locator('#ixPage.is-open').count() === 1, 'RACE INTEL: เปิดหน้าเต็มจอได้');
  check(await p.locator('#ixPageBody .ix-slot:not(.ix-slot-lap)').count() === 4 && await p.locator('#ixPageBody .ix-slot-lap').count() === 4 && await p.locator('#ixPageBody .ix-row').count() >= 4, 'RACE INTEL: การ์ด Race Pace 4 คน + การ์ด One-lap 4 คน + รายการที่เหลือ');
  await p.locator('#ixPageBody .ix-slot').first().click(); await p.waitForTimeout(800);
  check(await p.locator('#ixSheet.is-open .ix-chart polyline').count() === 2, 'RACE INTEL: กราฟเทียบ Long Run 2 เส้น');
  await p.locator('#ixSheet .ix-pk').nth(2).click(); await p.waitForTimeout(300);
  await p.locator('#ixSheet .ix-sheet-dim').click({ position: { x: 20, y: 20 } }); await p.waitForTimeout(500);
  check(await p.locator('#ixPageBody .ix-wn').count() >= 4 && (await p.locator('#ixPageBody .ix-wn.sel b').textContent()).trim() === 'FP2' && await p.locator('#ixPageBody .ix-wn.tap').count() === 2, 'RACE INTEL: เส้นเวลา เลือก FP2 อยู่ กดได้เฉพาะรอบที่จบแล้ว (QUALI ยังกดไม่ได้)');
  await p.evaluate(() => { const q = ixState.weekend.sessions.find(s => s.code === 'QUALI'); q.done = true; q.end = new Date(Date.now() - 3600e3); ixRenderPage(false); });
  await p.locator('#ixPageBody .ix-wn.tap', { hasText: 'QUALI' }).click(); await p.waitForTimeout(1200);
  check(await p.locator('#ixPageBody .ix-slot-q').count() === 4 && (await p.locator('#ixPageBody .ix-slot-q .pd-name').first().textContent()).trim() === 'Norris' && await p.locator('#ixPageBody .ix-slot-q .pd-photo-pick').count() === 4, 'RACE INTEL: หลังควอลิฟายจบ กด QUALI เห็น TOP 4 (ภาพใส่หมวก)');
  await p.locator('#ixPageBody .ix-more').click(); await p.waitForTimeout(300);
  check(await p.locator('#ixPageBody .ix-row').count() === 3, 'RACE INTEL: ดูกริดครบได้');
  if (process.env.IX_SHOT) await p.locator('#ixPage').screenshot({ path: process.env.IX_SHOT });
  await p.locator('#ixPage .ix-back').click(); await p.waitForTimeout(800);
  check(await p.locator('#ixPage.is-open').count() === 0, 'RACE INTEL: กดกลับแล้วปิดหน้าได้');

  await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(300);
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(300);
  check(await p.evaluate(() => document.body.classList.contains('nav-hidden')), 'เมนูล่าง: ซ่อนเมื่อเลื่อนลง');
  await p.evaluate(() => window.scrollTo(0, 700)); await p.waitForTimeout(300);
  check(await p.evaluate(() => !document.body.classList.contains('nav-hidden')), 'เมนูล่าง: กลับมาเมื่อเลื่อนขึ้น');

  await p.evaluate(() => showTab('tab-schedule', document.querySelectorAll('.f1-nav-link')[3])); await p.waitForTimeout(2500);
  check(await p.locator('#scheduleListContainer > *').count() > 5, 'SCHEDULE: มีการ์ดสนาม');

  await p.evaluate(() => showTab('tab-community', document.querySelectorAll('.f1-nav-link')[4])); await p.waitForTimeout(800);
  await p.evaluate(() => setRaceContext('R06-MAIN')); await p.waitForTimeout(3000);
  check(await p.locator('#commContent .pred-ticket').count() === 4, 'COMMUNITY (ปิดรับแล้ว): แสดงโพยครบ 4 ใบ');
  await p.evaluate(() => setRaceContext('R22-MAIN')); await p.waitForTimeout(3000);
  check(await p.locator('#cmOpenArt .cm-chip').count() === 4, 'COMMUNITY (เปิดรับอยู่): แสดงชิปชื่อคนส่งแล้ว 4 คน');

  check(errs.length === 0, 'ไม่มี JavaScript error' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  await b.close();
  if (fail.length) { console.log('\nไม่ผ่าน ' + fail.length + ' ข้อ'); process.exit(1); }
  console.log('\nผ่านทุกข้อ 🏁');
})();
