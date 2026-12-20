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
const res = pos => ({ MRData: { total: '22', RaceTable: { Races: names.slice(0, 22).map((n, i) => { const c = pods[i % 3][pos - 1]; return { round: String(i + 1), raceName: n + ' Grand Prix', Circuit: { circuitName: n }, Results: [{ position: String(pos), Driver: { code: c, givenName: D[c][0], familyName: D[c][1] }, Constructor: { constructorId: D[c][2], name: D[c][2] } }] }; }) } } });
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
  await ctx.addInitScript(() => { localStorage.setItem('f1_player_name', 'Alice'); if (!sessionStorage.getItem('rcInit')) { sessionStorage.setItem('rcInit', '1'); localStorage.setItem('f1_badges_seen_Alice', '{}'); } });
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
 { player: 'Tor', p1:'Max Verstappen', p2:'Lando Norris', p3:'Charles Leclerc', p4:'Lewis Hamilton', fl:'Lando Norris', score: 3, drs: true },
 { player: 'Beam', p1:'Charles Leclerc', p2:'Lewis Hamilton', p3:'George Russell', p4:'Oscar Piastri', fl:'George Russell', score: 0 }] }); }
      if (body.action === 'getSeasonRecap') { const A = ['Lando Norris', 'Oscar Piastri', 'Max Verstappen', 'Charles Leclerc']; const pk = (pl, a, sc) => ({ player: pl, p1: a[0], p2: a[1], p3: a[2], p4: a[3], fl: a[0], score: sc });
        return J({ success: true, races: [['R19-MAIN', 'Mexico', [pk('Alice', A, 12), pk('Bob', [A[1], A[0], A[3], A[2]], 4), pk('Cara', ['Lewis Hamilton', 'George Russell', 'Kimi Antonelli', 'Oliver Bearman'], 0)]],
          ['R20-MAIN', 'Brazil', [pk('Alice', [A[1], A[0], A[2], A[3]], 5), pk('Bob', A, 9), pk('Cara', [A[0], A[2], A[1], A[3]], 2)]],
          ['R21-MAIN', 'Las Vegas', [pk('Alice', [A[0], A[2], A[1], A[3]], 3), pk('Bob', [A[2], A[3], A[0], A[1]], 0), pk('Cara', A, 9)]]]
          .map(([id, n, picks]) => ({ id, name: n, type: 'Main', p1: A[0], p2: A[1], p3: A[2], p4: A[3], fl: A[0], gap: false, picks })) }); }
      if (body.action === 'getPlayerStats') return J({ success: true, playerName: body.playerName, rank: 2, totalScore: 83, exactHits: 7, flHits: 3, history: [{ race: 'Mexico', score: 12 }, { race: 'Brazil', score: 5 }, { race: 'Las Vegas', score: 3 }] });
      if (body.action === 'setDrsBoost') return J({ success: true, msg: body.on ? 'เปิด DRS BOOST แล้ว!' : 'ยกเลิก DRS BOOST แล้ว', drs: { allowed: true, half: 1, from: 1, to: 12, active: !!body.on, usedOn: '', available: true, cardsLeft: body.on ? 1 : 2, usedHalves: { 1: body.on ? body.raceId : '', 2: '' } } });
      if (body.action === 'adminFetchOfficialResults') return J({ success: true, msg: 'ดึงผลสำเร็จ', data: { raceId: body.raceId, type: 'Main', p1: 'Max Verstappen', p2: 'Lando Norris', p3: 'Charles Leclerc', p4: 'Oscar Piastri', fl: 'Max Verstappen' } });
      if (body.action === 'adminVerifyPin') return J(body.pin === '2468' ? { success: true } : { success: false, msg: 'Admin PIN ไม่ถูกต้อง (ลองได้อีก 4 ครั้งก่อนระบบล็อก)' });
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
    // Driver Hero: ข้อมูลนักแข่งจาก Jolpica
    const VER = { givenName: 'Max', familyName: 'Verstappen', driverId: 'max_verstappen' };
    if (/2026\/results\.json\?limit=100&offset=0/.test(url)) return J({ MRData: { total: '3', RaceTable: { Races: [1, 2, 3].map(r => ({ round: String(r), raceName: names[r - 1] + ' Grand Prix', Results: [{ Driver: VER, position: String(r === 3 ? 18 : r), positionText: r === 3 ? 'R' : String(r), points: r === 1 ? '25' : (r === 2 ? '18' : '0') }] })) } } });
    if (/2026\/qualifying\/1\.json/.test(url)) return J({ MRData: { RaceTable: { Races: [1, 2].map(r => ({ round: String(r), QualifyingResults: [{ Driver: VER }] })) } } });
    if (/2025\/results\.json\?limit=100&offset=0/.test(url)) return J({ MRData: { total: '2', RaceTable: { Races: [{ round: '2', raceName: 'Chinese Grand Prix', Results: [{ Driver: VER, position: '4', positionText: '4', points: '12' }] }, { round: '6', raceName: 'Miami Grand Prix', Results: [{ Driver: VER, position: '1', positionText: '1', points: '25' }] }] } } });
    if (/2025\/qualifying\/1\.json/.test(url)) return J({ MRData: { RaceTable: { Races: [{ round: '6', QualifyingResults: [{ Driver: VER }] }] } } });
    if (/2025\/driverStandings\.json/.test(url)) return J({ MRData: { StandingsTable: { StandingsLists: [{ season: '2025', DriverStandings: [{ Driver: VER, position: '2', points: '421' }] }] } } });
    if (/2026\/drivers\.json/.test(url)) return J({ MRData: { DriverTable: { Drivers: [{ driverId: 'max_verstappen', givenName: 'Max', familyName: 'Verstappen', permanentNumber: '3', code: 'VER', dateOfBirth: '1997-09-30', nationality: 'Dutch' }] } } });
    if (/2026\/drivers\/max_verstappen\/results\.json/.test(url)) return J({ MRData: { total: '3', RaceTable: { Races: [1, 2, 3].map(r => ({ round: String(r), raceName: names[r - 1] + ' Grand Prix', Results: [{ position: String(r === 3 ? 18 : r), positionText: r === 3 ? 'R' : String(r), points: r === 1 ? '25' : (r === 2 ? '18' : '0') }] })) } } });
    if (/2025\/drivers\/max_verstappen\/results\.json/.test(url)) return J({ MRData: { RaceTable: { Races: [{ round: '2', raceName: 'Chinese Grand Prix', Results: [{ position: '4', positionText: '4', points: '12' }] }, { round: '6', raceName: 'Miami Grand Prix', Results: [{ position: '1', positionText: '1', points: '25' }] }] } } });
    if (/2025\/drivers\/max_verstappen\/driverStandings/.test(url)) return J({ MRData: { StandingsTable: { StandingsLists: [{ season: '2025', DriverStandings: [{ position: '2', points: '421' }] }] } } });
    if (/drivers\/max_verstappen\/(qualifying|results)\/\d\.json/.test(url)) return J({ MRData: { total: url.includes('/2026/') ? '2' : '40', RaceTable: { Races: [{ season: '2016', raceName: 'Spanish Grand Prix' }] } } });
    if (/drivers\/max_verstappen\/results\.json/.test(url)) return J({ MRData: { total: '230', RaceTable: { Races: [{ season: '2015', raceName: 'Australian Grand Prix' }] } } });
    if (/drivers\/max_verstappen\/driverStandings/.test(url)) return J({ MRData: { StandingsTable: { StandingsLists: [{ season: '2023', DriverStandings: [{ position: '1', points: '575' }] }, { season: '2024', DriverStandings: [{ position: '1', points: '437' }] }] } } });
    if (/2026\/3\/results\.json/.test(url)) return J({ MRData: { RaceTable: { Races: [{ round: '3', Results: [['Max','Verstappen'],['Lando','Norris'],['Charles','Leclerc'],['Oscar','Piastri'],['George','Russell']].map(([g, f], i) => ({ position: String(i + 1), positionText: String(i + 1), Driver: { givenName: g, familyName: f } })) }] } } });
    let m = url.match(/2026\/results\/(\d)\.json/); if (m) return J(res(+m[1]));
    m = url.match(/(2025|2024|2023)\/results\/1\.json/); if (m) { const W = { 2025: [['albert_park', 'Lando', 'Norris'], ['bahrain', 'Oscar', 'Piastri']], 2024: [['bahrain', 'Max', 'Verstappen']], 2023: [['albert_park', 'Max', 'Verstappen']] }[m[1]];
      return J({ MRData: { RaceTable: { Races: W.map(([id, g, f]) => ({ Circuit: { circuitId: id, circuitName: id }, Results: [{ Driver: { givenName: g, familyName: f } }] })) } } }); }
    if (/2026\.json/.test(url)) return J({ MRData: { RaceTable: { Races: names.map((n, i) => ({ round: String(i + 1), raceName: n + ' Grand Prix', date: '2026-0' + (3 + Math.floor(i / 4)) + '-1' + (i % 9), Circuit: { Location: { locality: n, country: n } } })) } } });
    if (/openf1|jolpi/.test(url)) return J([]);
    return route.fulfill({ status: 404, body: '' });
  });
  const fail = [];
  const check = (ok, msg) => { console.log((ok ? '✅ ' : '❌ ') + msg); if (!ok) fail.push(msg); };
  await p.goto('http://app.test/index.html'); await p.waitForTimeout(5000);
  await p.evaluate(() => { document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide()); });
  // 🏅 เหรียญใหม่: ป๊อปอัป BADGE UNLOCKED
  check(/GRAND SLAM/.test(await p.locator('.rc-pop').first().textContent().catch(() => '')), 'BADGE: ป๊อปอัปเหรียญใหม่ (Grand Slam)');
  await p.evaluate(() => document.querySelectorAll('.rc-ov').forEach(e => e.remove()));
  check((await p.locator('.lbx-card .rc-fire').first().textContent().catch(() => '')).includes('3'), 'BADGE: ตารางคะแนนแสดง 🔥3 (ได้คะแนน 3 สนามติด)');

  check(await p.locator('.lbx-card').count() > 0, 'STANDINGS: แสดงอันดับผู้เล่น');

  // ไอคอน: ทุกชื่อ fa-xxx ที่โค้ดใช้ต้องมีใน css/icons.css (ถ้าไม่มี ให้รัน tools/build-icons.py ใหม่)
  const iconCss = fs.readFileSync(path.join(ROOT, 'css/icons.css'), 'utf8');
  const iconSrc = ['index.html', 'api-service.js', 'data-config.js'].concat(fs.readdirSync(path.join(ROOT, 'js')).map(f => 'js/' + f)).map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const missingIcons = [...new Set(iconSrc.match(/(?<![\w-])fa-[a-z0-9]+(?:-[a-z0-9]+)*/g))].filter(n => !iconCss.includes('.' + n + '::before') && !iconCss.includes('.' + n + '{') && !iconCss.includes('.' + n + ','));
  // ไฟล์หน้าตา css/*.css: ทุกไฟล์ที่ index.html โหลดต้องมีจริง และอยู่ในรายการแคชออฟไลน์ของ service-worker.js (wide.css ต้องท้ายสุด)
  { const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8');
    const cssLinks = [...html.matchAll(/<link rel="stylesheet" href="(css\/[\w-]+\.css)">/g)].map(m => m[1]);
    const bad = cssLinks.filter(f => !fs.existsSync(path.join(ROOT, f)) || !sw.includes("'./" + f + "'"));
    const onDisk = fs.readdirSync(path.join(ROOT, 'css')).filter(f => f.endsWith('.css')).map(f => 'css/' + f);
    const unlinked = onDisk.filter(f => !cssLinks.includes(f));
    check(cssLinks.length >= 12 && !bad.length && !unlinked.length && cssLinks[cssLinks.length - 1] === 'css/wide.css', 'หน้าตา: ไฟล์ css ครบ ลิงก์ครบ อยู่ในแคชออฟไลน์ และ wide.css โหลดท้ายสุด' + (bad.length ? ' (มีปัญหา: ' + bad.join(', ') + ')' : '') + (unlinked.length ? ' (ไม่ได้ลิงก์: ' + unlinked.join(', ') + ')' : '')); }
  check(missingIcons.length === 0, 'ไอคอน: มีครบทุกตัวที่ใช้' + (missingIcons.length ? ' (ขาด ' + missingIcons.join(', ') + ' → รัน tools/build-icons.py)' : ''));
  check(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('900 16px "Font Awesome 6 Free"'))), 'ไอคอน: โหลดฟอนต์ไอคอนจากในแอปได้');
  // ไอคอน: ไฟล์ฟอนต์ต้องเป็นชุดเดียวกับ css/icons.css (?v= คือ md5 ของฟอนต์) กันอัปโหลด icons.css ใหม่แต่ลืมอัปโหลดฟอนต์ (ไอคอนจะไม่ขึ้น)
  { const stale = [...iconCss.matchAll(/assets\/fonts\/([\w-]+\.woff2)\?v=([a-f0-9]+)/g)]
      .filter(([, f, v]) => require('crypto').createHash('md5').update(fs.readFileSync(path.join(ROOT, 'assets/fonts', f))).digest('hex').slice(0, 8) !== v).map(m => m[1]);
    check(!stale.length, 'ไอคอน: ไฟล์ฟอนต์ตรงกับ css/icons.css' + (stale.length ? ' (ไม่ตรง: ' + stale.join(', ') + ' → อัปโหลด assets/fonts/ ที่สร้างพร้อม icons.css หรือรัน tools/build-icons.py)' : '')); }
  check(await p.evaluate(() => typeof Chart === 'undefined' && typeof handleAdminSubmit === 'undefined'), 'โหลดช้า: Chart.js และ admin.js ยังไม่โหลดตอนเปิดแอป');
  // หน้าเข้าสู่ระบบแบบใหม่ (D1): เลือกชื่อแล้วชื่อขึ้นในช่อง, พิมพ์ PIN แล้วจุดเติมตามจำนวนหลัก (กรองตัวที่ไม่ใช่เลข)
  await p.evaluate(() => openLoginGateModal()); await p.waitForTimeout(600);
  await p.selectOption('#loginPlayerSelect', 'Alice');
  await p.locator('#loginPin').fill('1a2');
  const lg = await p.evaluate(() => [document.getElementById('loginPlayerLabel').textContent, document.querySelectorAll('#loginPinDots i.on').length, document.getElementById('loginPin').value, getComputedStyle(document.querySelector('#loginGateModal .lg-screen')).backgroundColor].join('|'));
  check(lg === 'Alice|2|12|rgb(0, 0, 0)', 'LOGIN: หน้าเข้าสู่ระบบใหม่ เลือกชื่อ + จุด PIN ทำงาน [' + lg + ']');
  if (process.env.LOGIN_SHOT) await p.screenshot({ path: process.env.LOGIN_SHOT });
  await p.locator('#loginPin').fill(''); await p.evaluate(() => { updateLoginGateUI(); loginGateModalInstance.hide(); }); await p.waitForTimeout(600);
  await p.evaluate(() => openAdminModal()); await p.waitForTimeout(1200);
  check(await p.evaluate(() => typeof handleAdminSubmit === 'function' && document.getElementById('adminModal').classList.contains('show')), 'แอดมิน: กดเปิดแผงแล้วโหลด admin.js และแสดงแผงได้');
  // แผงแอดมินแบบใหม่: เปิดมาเจอประตู PIN ก่อน · PIN ผิดไม่เข้า · PIN ถูกเห็นแผง · ไม่มีช่อง P6 แล้ว · ปิดแล้วล็อกใหม่
  const gateVis = () => p.evaluate(() => [getComputedStyle(document.getElementById('adminGate')).display !== 'none', getComputedStyle(document.querySelector('#adminModal .admin-rc-header')).visibility].join('|'));
  check(await gateVis() === 'true|hidden', 'แอดมิน: เปิดแผงแล้วเจอประตู Admin PIN ก่อน');
  if (process.env.ADMIN_GATE_SHOT) await p.screenshot({ path: process.env.ADMIN_GATE_SHOT });
  await p.locator('#adminPin').fill('1111'); await p.locator('#adminGateBtn').click(); await p.waitForTimeout(700);
  check(await gateVis() === 'true|hidden' && await p.locator('#adminPin').inputValue() === '', 'แอดมิน: PIN ผิด ยังเข้าไม่ได้ และล้างช่อง PIN');
  await p.locator('#adminPin').fill('2468'); await p.locator('#adminPin').press('Enter'); await p.waitForTimeout(700);
  check(await gateVis() === 'false|visible', 'แอดมิน: PIN ถูก ปลดล็อกเห็นแผงทำงาน');
  await p.evaluate(() => { document.getElementById('adminRace').value = 'R03-MAIN'; }); await p.evaluate(() => handleFetchOfficialResults()); await p.waitForTimeout(500);
  const fetched = await p.evaluate(() => ['adP1', 'adP4', 'adP5'].map(id => document.getElementById(id).value).join('|'));
  check(/Verstappen\|.*Piastri\|.*Russell/.test(fetched), 'แอดมิน: ปุ่มดึงผล API เติม P5 ได้ แม้เซิร์ฟเวอร์ไม่ส่ง P5 มา [' + fetched + ']');
  check(await p.locator('#adP6').count() === 0 && await p.locator('#adP5').count() === 1, 'แอดมิน: ตัดช่อง P6 ออกแล้ว (เหลือ P1-P5)');
  if (process.env.ADMIN_SHOT) await p.screenshot({ path: process.env.ADMIN_SHOT });
  await p.evaluate(() => bootstrap.Modal.getInstance(document.getElementById('adminModal')).hide()); await p.waitForTimeout(600);
  check(await p.evaluate(() => !document.getElementById('adminModal').classList.contains('is-unlocked') && document.getElementById('adminPin').value === ''), 'แอดมิน: ปิดแผงแล้วล็อกและล้าง PIN');
  check(await p.evaluate(() => ensureChartJs().then(() => typeof Chart === 'function')), 'กราฟ: โหลด Chart.js เมื่อต้องใช้ได้');

  await p.evaluate(() => showTab('tab-pred', document.querySelectorAll('.f1-nav-link')[1])); await p.waitForTimeout(2000);
  check(await p.locator('#tab-pred .pd-slot').count() >= 4, 'PREDICT: มีช่อง P1-P4');
  // Sprint (R22) หมดเวลาแล้วแต่ GP ยังเปิด: ตัวเลือกสนามมีแค่สนามที่เปิดรับ · ไม่แสดง CLOSED · ทาย GP ต่อได้
  const pdOpen = await p.evaluate(() => ({
    sel: Array.from(document.getElementById('selRace').options).filter(o => o.value).map(o => o.value + ':' + (o.dataset.sprintId || '')).join(','),
    pick: Array.from(document.querySelectorAll('.rcx-pred-open select option')).filter(o => o.value).map(o => o.value).join(','),
    tabs: getComputedStyle(document.getElementById('pdTabs')).display, closed: isPredictDeadlinePassed(), btn: document.getElementById('btnPred').disabled }));
  check(pdOpen.sel === 'R22-MAIN:' && pdOpen.pick === 'R22-MAIN' && pdOpen.tabs === 'none' && !pdOpen.closed && !pdOpen.btn, 'PREDICT: Sprint ปิดแล้ว GP ยังเปิด → เหลือ GP ให้ทายต่อ ตัวเลือกสนามมีเฉพาะสนามที่เปิดรับ [' + JSON.stringify(pdOpen) + ']');
  check((await p.locator('.f1-nav-link').first().innerText()).trim() === 'HOME', 'เมนูแรกชื่อ HOME');
  // Sprint หมดเวลาระหว่างเปิดหน้าอยู่: สลับเป็น GP อย่างเดียว โพย GP ที่เลือกค้างไว้ยังอยู่
  const spSwitch = await p.evaluate(async () => {
    const sp = globalRaces.find(r => r.id === 'R22-SPRINT'), old = sp.deadline;
    const t = new Date(Date.now() + 2500 + 7 * 3600e3); sp.deadline = t.toISOString().slice(0, 19).replace('T', ' ');
    buildPredictRaceSelect(); document.getElementById('selRace').value = 'R22-MAIN'; onRaceChange();
    const before = pairedSprintRaceId;
    document.getElementById('pos1').value = 'Max Verstappen'; updateCardUI('pos1', 'Max Verstappen');
    await new Promise(r => setTimeout(r, 4500));
    const res = [before, pairedSprintRaceId, document.getElementById('pos1').value, isPredictDeadlinePassed()].join('|');
    sp.deadline = old; buildPredictRaceSelect(); document.getElementById('selRace').value = 'R22-MAIN'; onRaceChange();
    return res;
  });
  check(spSwitch === 'R22-SPRINT||Max Verstappen|false', 'PREDICT: Sprint หมดเวลาระหว่างเปิดหน้า → สลับเป็น GP เก็บโพยไว้ [' + spSwitch + ']');

  await p.evaluate(() => setRaceContext('R22-MAIN')); await p.waitForTimeout(2500);
  check(await p.locator('#ixPredPill .ix-pill:not(.off)').count() === 1, 'PREDICT: มีปุ่ม "ข้อมูลช่วยทาย" (FP2 จบแล้ว)');

  await p.evaluate(() => showTab('tab-center', document.querySelectorAll('.f1-nav-link')[2])); await p.waitForTimeout(2500);
  check(await p.locator('#tab-center').isVisible(), 'TRACK: เปิดได้');
  const rcPrev = await p.evaluate(() => document.getElementById('selCenterRace').value);
  await p.evaluate(() => { const s = document.getElementById('selCenterRace'); s.value = 'R01-MAIN'; onCenterRaceChange(); }); await p.waitForTimeout(1200);
  const winTxt = (await p.locator('#rcPrevWinners').innerText()).replace(/\s+/g, ' ').trim();
  check(/^2026 \S+ · 2025 Norris · 2024 —$/.test(winTxt), 'TRACK: ผู้ชนะ 3 ปีย้อนหลังจาก Jolpica (2026/2025/2024)' + ' [' + winTxt + ']');
  await p.evaluate(v => { document.getElementById('selCenterRace').value = v; onCenterRaceChange(); }, rcPrev); await p.waitForTimeout(1500);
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
  check(await p.locator('#commContent .pred-ticket .drs-pill').count() === 1, 'DRS BOOST: หลังปิดรับ ป้าย DRS×2 ขึ้นบนโพยของคนที่ใช้');
  check(await p.locator('#cmShareBtn').isVisible(), 'แชร์สรุปสนาม: มีปุ่มในสนามที่ประกาศผลแล้ว');
  await p.evaluate(() => openRaceShare('R21-MAIN')); await p.waitForTimeout(2500);
  check(await p.locator('.rc-prev img').count() === 1 && await p.locator('.rc-sheet [data-act="share"]:not([disabled])').count() === 1, 'แชร์สรุปสนาม: สร้างรูปการ์ดได้ ปุ่มแชร์พร้อม');
  if (process.env.RC_SHOT) { const src = await p.locator('.rc-prev img').getAttribute('src'); const b64 = await p.evaluate(async u => { const r = await fetch(u); const bl = await r.blob(); return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(bl); }); }, src); fs.writeFileSync(process.env.RC_SHOT, Buffer.from(b64, 'base64')); }
  check(await p.evaluate(() => rcCleanName('🏆 JOE ♠️') === 'JOE' && rcCleanName('🛸 P\'JO 🚀') === "P'JO" && rcCleanName('⚒️ TANG ⚒') === 'TANG'), 'แชร์สรุปสนาม: ตัดอิโมจิออกจากชื่อผู้เล่น');
  if (process.env.RC_SHEET) await p.screenshot({ path: process.env.RC_SHEET });
  check(await p.locator('.rc-sheet-x').isVisible(), 'แชร์สรุปสนาม: มีปุ่ม X ปิดหน้า');
  await p.locator('.rc-sheet-x').click(); await p.waitForTimeout(500);
  check(await p.locator('.rc-ov').count() === 0, 'แชร์สรุปสนาม: กดปุ่ม X แล้วปิดหน้าได้');
  await p.evaluate(() => document.querySelectorAll('.rc-ov').forEach(e => e.remove()));
  await p.evaluate(() => setRaceContext('R22-MAIN')); await p.waitForTimeout(3000);
  check(!(await p.locator('#cmShareBtn').isVisible()), 'แชร์สรุปสนาม: ไม่มีปุ่มในสนามที่ยังไม่ประกาศผล');
  check(await p.locator('#cmOpenArt .cm-chip').count() === 4, 'COMMUNITY (เปิดรับอยู่): แสดงชิปชื่อคนส่งแล้ว 4 คน');
  check(await p.locator('#cmOpenArt .cm-chip').count() > 0 && await p.locator('#cmOpenArt .drs-pill').count() === 0, 'DRS BOOST: ระหว่างเปิดรับ ไม่แสดงป้าย DRS ในหน้า Community (ซ่อนจนปิดรับ)');
  check(await p.evaluate(() => { const a = { p1: 'Lando Norris', p2: 'Charles Leclerc', p3: 'Max Verstappen', p4: 'Lewis Hamilton', p5: 'Oscar Piastri', fl: 'Lando Norris' };
    const off2 = calculateGapScore(a, { p1: 'Max Verstappen', p2: 'x', p3: 'y', p4: 'z' }, false).total;
    const drs = calculateGapScore(a, { p1: 'Lando Norris', p2: 'Max Verstappen', p3: 'Charles Leclerc', p4: 'Oscar Piastri', fl: 'Lando Norris', drs: true }, false).total;
    const gs = calculateGapScore(a, { p1: 'Lando Norris', p2: 'Charles Leclerc', p3: 'Max Verstappen', p4: 'Lewis Hamilton', fl: 'Lando Norris', drs: true }, false).total;
    return off2 === 0 && drs === (4 + 2 + 2 + 2) * 2 + 2 && gs === 32 + 5 + 2; }), 'กติกาใหม่: คลาด 2 อันดับ = 0 / DRS คูณ 2 เฉพาะ P1–P4 (สูงสุด 39)');
  await p.evaluate(() => showTab('tab-pred', document.querySelectorAll('.f1-nav-link')[1])); await p.waitForTimeout(800);
  await p.evaluate(() => { currentDeadline = new Date(Date.now() + 864e5); switchPredictTab('main', true); pdDrsReset('R22-MAIN');
    pdDrsSetInfo('R22-MAIN', { allowed: true, half: 1, from: 1, to: 12, active: false, usedOn: '', available: true, cardsLeft: 2, usedHalves: { 1: '', 2: '' } }, true); });
  check(await p.locator('#pdDrs').isVisible() && !(await p.locator('#pdDrs.is-on').count()), 'DRS BOOST: หน้าทายแสดงพวงมาลัย (ยังไม่ใช้)');
  await p.locator('#pdDrsSw').click(); await p.waitForTimeout(800);
  check(await p.locator('#pdDrs.is-on').count() === 1 && await p.locator('#btnPred.is-drs').count() === 1 && /เหลือ 1/.test(await p.locator('#pdDrsChips').textContent()), 'DRS BOOST: กดแล้วเปิด ปุ่มส่งเป็นสีเขียว การ์ดเหลือ 1');
  if (process.env.DRS_SHOT) { await p.locator('#pdDrs').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('#pdPaneMain').screenshot({ path: process.env.DRS_SHOT }); }
  await p.evaluate(() => pdDrsSetInfo('R22-MAIN', { allowed: true, half: 1, from: 1, to: 12, active: false, usedOn: 'R05-MAIN', available: false, cardsLeft: 1, usedHalves: { 1: 'R05-MAIN', 2: '' } }, true));
  check(await p.locator('#pdDrs.is-used').count() === 1 && await p.locator('#pdDrsSw[disabled]').count() === 1, 'DRS BOOST: การ์ดครึ่งนี้ใช้กับสนามอื่นแล้ว กดไม่ได้');
  await p.evaluate(() => pdDrsSetInfo('R22-MAIN', { allowed: false }, true));
  check(!(await p.locator('#pdDrs').isVisible()), 'DRS BOOST: ซ่อนในสนามที่ใช้ไม่ได้ (Sprint / ฤดูกาลเก่า)');

  // Driver Hero แบบใหม่
  await p.evaluate(() => openDriverHero('Max Verstappen')); await p.waitForTimeout(2500);
  check(await p.locator('#driverHeroModal.show').count() === 1 && (await p.locator('#heroDriverLastName').textContent()).trim() === 'Verstappen', 'DRIVER HERO: เปิดหน้าได้ ชื่อ 2 บรรทัด');
  check(await p.locator('#dhChart .dh-bar').count() >= 20 && await p.locator('#dhChart .dh-bar.dnf').count() === 1, 'DRIVER HERO: กราฟคะแนนครบทุกสนาม + แสดง DNF');
  check((await p.locator('#dhWins').textContent()).trim() === '1' && (await p.locator('#dhPoles').textContent()).trim() === '2', 'DRIVER HERO: สถิติฤดูกาล Wins / Poles');
  check(await p.locator('#dhInfo .dh-row').count() === 7, 'DRIVER HERO: ข้อมูลนักแข่งครบ 7 แถว');
  { const t = await p.locator('#dhInfo').textContent(); check(/2015 Australian Grand Prix/.test(t) && /2016 Spanish Grand Prix/.test(t) && /04World/.test(t.replace(/\s+/g, '')), 'DRIVER HERO: First Entry / First Win / แชมป์โลก แสดงครบ'); }
  await p.evaluate(() => openDriverHero('Kimi Antonelli')); await p.waitForTimeout(1500);
  check(await p.locator('#dhInfo .dh-num .dnum[aria-label="12"]').count() === 1 && await p.evaluate(() => driverNumHtml('88') === '88' && driverNumHtml('01').includes('numbers/1.svg')), 'เลขรถสไตล์นักแข่ง: แสดงรูปเลข / เลขที่ไม่มีรูปเป็นตัวเลขธรรมดา');
  if (process.env.DN_SHOT) await p.screenshot({ path: process.env.DN_SHOT });
  { const t = await p.locator('#dhInfo').textContent(); check(/2025 Australian Grand Prix/.test(t) && /No wins yet/.test(t) && /00World/.test(t.replace(/\s+/g, '')), 'DRIVER HERO: นักแข่งที่ไม่มีใน Jolpica ก็แสดงข้อมูลอาชีพจากในแอป'); }
  await p.evaluate(() => openDriverHero('Max Verstappen')); await p.waitForTimeout(1500);
  await p.locator('#dhChart .dh-bar').first().click(); await p.waitForTimeout(200);
  check(/Finished P1/.test(await p.locator('#dhChart .dh-tip').textContent()), 'DRIVER HERO: แตะแท่งกราฟแล้วขึ้นรายละเอียด');
  await p.locator('#dhRangeBtn').click(); await p.waitForTimeout(300);
  check(await p.locator('#dhMenu.is-open').count() === 1, 'DRIVER HERO: เปิดเมนูเลือกช่วงเวลาได้');
  check(await p.locator('#dhMenu button').count() === 3 && !/Debut/.test(await p.locator('#dhMenu').textContent()), 'DRIVER HERO: เมนูมีฤดูกาลนี้ + ย้อนหลัง 2 ปี');
  await p.locator('#dhMenu button[data-range="2025"]').click(); await p.waitForTimeout(1500);
  check((await p.locator('#heroPos').textContent()).trim() === 'P2' && (await p.locator('#heroPoints').textContent()).trim() === '421' && (await p.locator('#dhWins').textContent()).trim() === '1' && await p.locator('#dhChart .dh-bar').count() === 2 && /2025/.test(await p.locator('#dhRangeLbl').textContent()), 'DRIVER HERO: เลือก 2025 แสดงอันดับ/คะแนนสุดท้าย + กราฟปีนั้น');
  await p.evaluate(() => { dhSetRange('season'); bootstrap.Modal.getInstance(document.getElementById('driverHeroModal')).hide(); }); await p.waitForTimeout(600);

  await p.evaluate(() => showPlayerStats('Alice')); await p.waitForTimeout(2000);
  check(await p.locator('#statsBody .rc-bd').count() === 8 && await p.locator('#statsBody .rc-bd:not(.lk)').count() >= 2, 'BADGE: โปรไฟล์แสดงเหรียญ 8 แบบ มีที่ปลดล็อกแล้ว');
  check((await p.locator('.ps-kpi').textContent()).replace(/\s+/g, '') === 'P2RANK83POINTS' && /3\/8|\d\/8/.test(await p.locator('.ps-chip-bd').textContent()), 'STATS: หัวโปรไฟล์แสดง P2 / 83 + ป้ายเหรียญ');
  check(await p.locator('.ps-tabs button').count() === 3 && await p.locator('#playerTelemetryChart').count() === 1, 'STATS: ตัวเอง มี 3 แท็บใต้กราฟ');
  if (process.env.RC_PROF) await p.locator('#statsModal .modal-content').screenshot({ path: process.env.RC_PROF });
  await p.locator('.ps-bd').first().click(); await p.waitForTimeout(200);
  check(/Grand Slam/.test(await p.locator('.ps-bd-desc').textContent()), 'STATS: แตะเหรียญขึ้นคำอธิบาย');
  await p.locator('.ps-tabs button[data-tab="streak"]').click(); await p.waitForTimeout(200);
  check(await p.locator('[data-ps="streak"] .rc-sk').isVisible() && !(await p.locator('[data-ps="badges"]').isVisible()), 'STATS: แท็บสตรีค');
  if (process.env.RC_PROF2) await p.locator('#statsModal .modal-content').screenshot({ path: process.env.RC_PROF2 });
  await p.locator('.ps-tabs button[data-tab="races"]').click(); await p.waitForTimeout(200);
  check(await p.locator('[data-ps="races"] .lbx-bd-item').count() >= 1, 'STATS: แท็บรายสนาม');
  if (process.env.RC_PROF3) await p.locator('#statsModal .modal-content').screenshot({ path: process.env.RC_PROF3 });
  await p.evaluate(() => bootstrap.Modal.getInstance(document.getElementById('statsModal')).hide()); await p.waitForTimeout(500);
  await p.evaluate(() => showPlayerStats('Bob')); await p.waitForTimeout(1500);
  check(await p.locator('.ps-tabs button').count() === 2, 'STATS: โปรไฟล์คนอื่นมี 2 แท็บ (ไม่มีรายสนาม)');
  await p.evaluate(() => bootstrap.Modal.getInstance(document.getElementById('statsModal')).hide()); await p.waitForTimeout(500);

  check(errs.length === 0, 'ไม่มี JavaScript error' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));

  // 🗓️ ขึ้นฤดูกาลใหม่: ชีตเป็นปี 2027 แล้ว แต่ Jolpica ยังไม่มีตาราง 2027 → แอปเปลี่ยนเป็น 2027 เอง + ใช้ตารางสำรอง data/schedule-2027.json
  {
    const fb27 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'schedule-2027.json'), 'utf8'));
    const races27 = [];
    fb27.races.forEach(r => { const id = 'R' + String(r.round).padStart(2, '0'); const dl = thaiTime(Date.now() + 90 * DAY);
      if (r.isSprintWeekend) races27.push({ id: id + '-SPRINT', name: r.raceName + ' (Sprint)', type: 'Sprint', status: r.round === 1 ? 'OPEN' : 'CLOSED', deadline: dl, trackInfo: {} });
      races27.push({ id: id + '-MAIN', name: r.raceName, type: 'Main', status: r.round === 1 ? 'OPEN' : 'CLOSED', deadline: dl, trackInfo: {} }); });
    const ctx2 = await b.newContext({ viewport: { width: 400, height: 900 } });
    await ctx2.addInitScript(() => { localStorage.setItem('f1_player_name', 'Alice'); localStorage.setItem('f1_badges_seen_Alice', '{}'); });
    const p2 = await ctx2.newPage(); const errs2 = []; let loads = 0, jolpica27 = 0;
    p2.on('pageerror', e => errs2.push(e.message));
    p2.on('load', () => loads++);
    await p2.route('**/*', async route => {
      const url = route.request().url();
      const J = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o), headers: { 'access-control-allow-origin': '*' } });
      if (url.startsWith('http://app.test/')) { const f = path.join(ROOT, decodeURIComponent(new URL(url).pathname)); return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404, body: '' }); }
      if (NM && url.includes('bootstrap') && url.endsWith('.css')) return route.fulfill({ path: NM + '/bootstrap/dist/css/bootstrap.min.css', contentType: 'text/css' });
      if (NM && url.includes('bootstrap.bundle.min.js')) return route.fulfill({ path: NM + '/bootstrap/dist/js/bootstrap.bundle.min.js' });
      if (NM && url.includes('chart.js')) return route.fulfill({ path: NM + '/chart.js/dist/chart.umd.js' });
      if (!NM && /cdn\.jsdelivr\.net/.test(url)) return route.continue();
      // ผลแข่ง 2026 ครบกริด (24 สนาม × 22 คัน) สำหรับกราฟฟอร์ม 7 สนามล่าสุด: Verstappen จบ P(round-19) ใน 5 สนามท้าย
      { const m26 = url.match(/ergast\/f1\/2026\/(?:(\d+)\/)?results\.json\?limit=(\d+)(?:&offset=(\d+))?/);
        if (m26) { const race = r => ({ round: String(r), raceName: names[(r - 1) % names.length] + ' Grand Prix', Circuit: { Location: { locality: names[(r - 1) % names.length] } },
            Results: Array.from({ length: 22 }, (_, i) => { const pos = i === 0 ? Math.max(1, r - 19) : (i < Math.max(1, r - 19) ? i : i + 1); return { position: String(pos), positionText: String(pos), status: 'Finished', Driver: i === 0 ? { givenName: 'Max', familyName: 'Verstappen', code: 'VER' } : { givenName: 'Test', familyName: 'Driver' + i, code: 'T' + i } }; }) });
          if (m26[1]) return J({ MRData: { RaceTable: { Races: [race(+m26[1])] } } });
          const rows = []; for (let r = 1; r <= 24; r++) race(r).Results.forEach(x => rows.push([r, x]));
          const by = {}; rows.slice(+(m26[3] || 0), +(m26[3] || 0) + +m26[2]).forEach(([r, x]) => { (by[r] = by[r] || Object.assign(race(r), { Results: [] })).Results.push(x); });
          return J({ MRData: { total: String(rows.length), RaceTable: { Races: Object.values(by) } } }); } }
      if (url.includes('script.google.com')) { let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
        if (body.action === 'getInitData') return J({ success: true, season: 2027, players: ['Alice', 'Bob'], races: races27, leaderboard: [[1, 'Alice', 0, 0, 'Ferrari'], [1, 'Bob', 0, 0, 'McLaren']] });
        return J({ success: true, data: [] }); }
      if (/jolpi\.ca\/ergast\/f1\/2027\.json/.test(url)) { jolpica27++; return J({ MRData: { RaceTable: { Races: [] } } }); }
      if (/openf1|jolpi/.test(url)) return J(url.includes('jolpi') ? { MRData: {} } : []);
      return route.fulfill({ status: 404, body: '' });
    });
    await p2.goto('http://app.test/index.html'); await p2.waitForTimeout(6000);
    check(loads === 2 && await p2.evaluate(() => APP_SEASON) === 2027, 'ปีใหม่: แอปเปลี่ยนเป็น 2027 ตามชีต (โหลดหน้าใหม่ 1 ครั้ง ไม่วนซ้ำ)');
    check(await p2.evaluate(() => [CIRCUIT_INFO['R01-MAIN'].gp, CIRCUIT_INFO['R02-MAIN'].gp, CIRCUIT_INFO['R03-MAIN'].gp, SCHEDULE_COVER_IMAGES['R01-MAIN']].join('|')) === 'Bahrain GP|Saudi Arabian GP|Australian GP|assets/schedule/r16-bahrain.webp', 'ปีใหม่: ข้อมูล/รูปสนามตามชื่อสนาม ไม่ใช่ลำดับปีเก่า (R01 = Bahrain)');
    const sch = await p2.evaluate(() => loadJolpica2026FullSchedule().then(r => [r.length, !!r[0].Sprint, r[0].fallback, r[0].Qualifying.time]));
    check(jolpica27 >= 1 && sch.join('|') === '24|true|true|16:00:00Z', 'ปีใหม่: Jolpica ยังไม่มีตาราง 2027 → ใช้ตารางสำรองในแอป (24 สนาม)');
    await p2.evaluate(() => { document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide()); });
    await p2.evaluate(() => openWeekendTimetable('R01-MAIN', 'Bahrain Grand Prix', 'Bahrain Grand Prix', 'bh', '', '', '', '1')); await p2.waitForTimeout(1500);
    const tl = await p2.locator('#wtTimelineContainer').textContent();
    check(/SPRINT/i.test(tl) && /QUALIFYING/i.test(tl) && /RACE/i.test(tl) && /13 MAR/.test(tl) && /14 MAR/.test(tl), 'ปีใหม่: ตารางเวลาสุดสัปดาห์ Bahrain จากไฟล์สำรอง (Sprint/Quali 13 มี.ค., Race 14 มี.ค.)');
    check(/^\d{2,3} DAYS : \d{2} HRS : \d{2} MIN : \d{2} SEC$/.test((await p2.locator('#bbHomeCountdown').innerText()).replace(/\s+/g, ' ').trim()), 'หน้า Home: นับถอยหลังแบบ DAYS : HRS : MIN : SEC');
    check(await p2.evaluate(() => ['Saudi Arabian Grand Prix', 'Portuguese Grand Prix', 'Turkish Grand Prix'].map(n => getRaceFlagCode({ name: n })).join(',')) === 'sa,pt,tr', 'ปีใหม่: ธงชาติ Saudi / Portugal / Turkey');
    if (process.env.S27_SHOT) { await p2.evaluate(() => { document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide()); showTab('tab-schedule', document.querySelector('[onclick*="tab-schedule"]')); }); await p2.waitForTimeout(2500); await p2.screenshot({ path: process.env.S27_SHOT, fullPage: false });
      if (process.env.S27_CARDS) for (const n of process.env.S27_CARDS.split(',')) { const el = p2.locator('.sch2-card').nth(+n - 2); await el.scrollIntoViewIfNeeded(); await p2.waitForTimeout(600); await el.screenshot({ path: process.env.S27_SHOT.replace('.png', '-r' + n + '.png') }); } }
    // กราฟฟอร์ม 7 สนามล่าสุด: ฤดูกาลใหม่ยังไม่มีผลแข่ง → ใช้ 7 สนามท้ายฤดูกาลก่อน (ไม่ใช่กราฟว่าง NO DATA)
    await p2.evaluate(() => { document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getInstance(m)?.hide()); localStorage.removeItem('f1_last7_form_v4'); previewDriverBeforeSelect('Max Verstappen', true); }); await p2.waitForTimeout(3500);
    const form = await p2.evaluate(() => [document.getElementById('driverTop4Summary')?.textContent, JSON.stringify(heroRadarChartInstance?.data.datasets[0].data), (recent7RacesCache?.seasons || []).join(',')]);
    check(form[0] === 'TOP 4: 6/7' && form[1] === '[1,1,1,2,3,4,5]' && form[2] === '2026,2026,2026,2026,2026,2026,2026', 'ปีใหม่: กราฟฟอร์ม 7 สนามใช้ผลท้ายฤดูกาลก่อน มีเส้นและอันดับ [' + form.join(' | ') + ']');
    check(errs2.length === 0, 'ปีใหม่: ไม่มี JavaScript error' + (errs2.length ? ': ' + errs2.slice(0, 3).join(' | ') : ''));
    await ctx2.close();
  }
  // 🧪 ระบบทดสอบแยก: ?test=1 ใช้ชีตทดสอบ (URL ในโค้ดเท่านั้น) · ?test=0 กลับระบบจริง · สลับแล้วล้างข้อมูลลีกในเครื่อง
  {
    const TEST_URL = 'https://script.google.com/macros/s/TEST_COPY/exec';
    const runMode = async (opts) => {
      const ctx3 = await b.newContext({ viewport: { width: 400, height: 900 } });
      const p3 = await ctx3.newPage(); const hits = [];
      await p3.route('**/*', async route => {
        const url = route.request().url();
        const J = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o), headers: { 'access-control-allow-origin': '*' } });
        if (url.startsWith('http://app.test/')) {
          const f = path.join(ROOT, decodeURIComponent(new URL(url).pathname));
          // ตั้ง GAS_API_URL_TEST เองในชุดทดสอบ (ว่าง หรือ URL ปลอม) ไม่ขึ้นกับ URL จริงที่ใส่ไว้ในไฟล์
          if (f.endsWith('api-service.js')) { const src = fs.readFileSync(f, 'utf8'), re = /const GAS_API_URL_TEST = "[^"]*";/;
            if (!re.test(src)) throw new Error('ไม่เจอบรรทัด GAS_API_URL_TEST ใน api-service.js');
            return route.fulfill({ contentType: 'text/javascript', body: src.replace(re, 'const GAS_API_URL_TEST = "' + (opts.url ? TEST_URL : '') + '";') }); }
          return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404, body: '' });
        }
        if (NM && url.includes('bootstrap') && url.endsWith('.css')) return route.fulfill({ path: NM + '/bootstrap/dist/css/bootstrap.min.css', contentType: 'text/css' });
        if (NM && url.includes('bootstrap.bundle.min.js')) return route.fulfill({ path: NM + '/bootstrap/dist/js/bootstrap.bundle.min.js' });
        if (!NM && /cdn\.jsdelivr\.net/.test(url)) return route.continue();
        if (url.includes('script.google.com')) { const isTest = url.includes('TEST_COPY'); hits.push(isTest ? 'test' : 'live');
          let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
          if (body.action === 'getInitData') return J(Object.assign({ success: true, players: ['Alice'], races, leaderboard: [] }, isTest && opts.serverTest ? { testCopy: true } : {}));
          return J({ success: true, data: [] }); }
        if (/openf1|jolpi/.test(url)) return J(url.includes('jolpi') ? { MRData: {} } : []);
        return route.fulfill({ status: 404, body: '' });
      });
      const out = [];
      for (const q of opts.steps) {
        if (q === 'seed') { await p3.evaluate(() => { localStorage.setItem('f1_cached_data', '{"live":1}'); localStorage.setItem('f1_badges_seen_Alice', '{}'); }); continue; }
        hits.length = 0; await p3.goto('http://app.test/index.html' + q); await p3.waitForTimeout(2500);
        out.push(await p3.evaluate(() => { const bn = document.getElementById('f1TestBanner'); return { banner: bn ? bn.textContent : '', warn: bn ? bn.style.background.indexOf('180') > -1 || bn.style.background === 'rgb(180, 35, 24)' : false, url: GAS_API_URL, cached: localStorage.getItem('f1_cached_data'), seen: localStorage.getItem('f1_badges_seen_Alice') }; }));
        out[out.length - 1].hits = [...new Set(hits)].join(',');
      }
      await ctx3.close(); return out;
    };
    let r3 = await runMode({ url: false, steps: ['?test=1'] });
    check(/ยังไม่ได้ใส่ GAS_API_URL_TEST/.test(r3[0].banner) && r3[0].warn && r3[0].hits === 'live', 'TEST MODE: ยังไม่ได้ตั้ง URL ชีตทดสอบ → เตือนแดง และยังใช้ระบบจริง');
    r3 = await runMode({ url: true, serverTest: true, steps: ['', 'seed', '?test=1', '', '?test=0'] });
    check(r3[0].banner === '' && r3[0].hits === 'live', 'TEST MODE: เปิดปกติ ไม่มีแถบ ใช้ระบบจริง');
    check(/TEST MODE/.test(r3[1].banner) && !r3[1].warn && r3[1].hits === 'test' && r3[1].seen === null && r3[1].cached !== '{"live":1}', 'TEST MODE: ?test=1 ใช้ชีตทดสอบ ขึ้นแถบม่วง ล้างข้อมูลลีกของระบบจริงในเครื่อง');
    check(/TEST MODE/.test(r3[2].banner) && r3[2].hits === 'test', 'TEST MODE: เปิดใหม่ไม่มี ?test ยังจำโหมดทดสอบไว้');
    check(r3[3].banner === '' && r3[3].hits === 'live' && !/"testCopy"/.test(r3[3].cached || ''), 'TEST MODE: ?test=0 กลับระบบจริง ไม่มีแถบ');
    r3 = await runMode({ url: true, serverTest: false, steps: ['?test=1'] });
    check(/ไม่ใช่ชีตทดสอบ/.test(r3[0].banner) && r3[0].warn, 'TEST MODE: URL ชี้ไปเซิร์ฟเวอร์ที่ไม่ได้ตั้ง IS_TEST_COPY → เตือนแดง');
  }

  await b.close();
  if (fail.length) { console.log('\nไม่ผ่าน ' + fail.length + ' ข้อ'); process.exit(1); }
  console.log('\nผ่านทุกข้อ 🏁');
})();
