// =========================================================
// 1. DATA CONFIGURATION (ข้อมูลทีม นักแข่ง และกติกาคะแนน)
// =========================================================

// 🗓️ ฤดูกาลปัจจุบันของแอป: เปลี่ยนตามตารางในชีต Races เอง
// แอดมินกด "ดึงตาราง" ปีใหม่ → เซิร์ฟเวอร์ส่งปีใหม่มา → แอปจำไว้ในเครื่องแล้วโหลดหน้าใหม่ 1 ครั้ง (ดู syncAppSeason ด้านล่าง)
// (ทุกการดึงข้อมูล Jolpica/OpenF1, ป้ายปีบนหน้าจอ และ RACE ARCHIVE เปลี่ยนตาม)
// APP_SEASON_DEFAULT = ปีที่ใช้ตอนเปิดแอปครั้งแรกก่อนรู้ปีจากเซิร์ฟเวอร์ · ขั้นตอนขึ้นฤดูกาลใหม่ดูที่ SEASON_ROLLOVER.md
const APP_SEASON_DEFAULT = 2026;
const APP_SEASON = (function() {
  try {
    const y = Number(localStorage.getItem('f1_app_season'));
    if (y >= APP_SEASON_DEFAULT && y <= APP_SEASON_DEFAULT + 5) return y;
  } catch (e) {}
  return APP_SEASON_DEFAULT;
})();

// เซิร์ฟเวอร์บอกปีของตาราง ถ้าต่างจากที่แอปใช้อยู่: จำไว้แล้วโหลดหน้าใหม่ (คืน true = กำลังโหลดใหม่)
function syncAppSeason(season) {
  const y = Number(season);
  if (!y || y === APP_SEASON || y < APP_SEASON_DEFAULT || y > APP_SEASON_DEFAULT + 5) return false;
  try {
    localStorage.setItem('f1_app_season', String(y));
    if (sessionStorage.getItem('f1_season_reload') === String(y)) return false; // โหลดใหม่ไปแล้วรอบนึง ไม่วนซ้ำ
    sessionStorage.setItem('f1_season_reload', String(y));
  } catch (e) { return false; }
  location.reload();
  return true;
}

// ==========================================
// 📸 ภาพปกปฏิทินสำหรับแต่ละสนาม (Background Cover)
// ==========================================
const SCHEDULE_COVER_IMAGES_BY_CIRCUIT = {
  "australia": "assets/schedule/r01-australia.webp", // AUSTRALIA
  "china": "assets/schedule/r02-china.webp", // CHINA
  "japan": "assets/schedule/r03-japan.webp", // JAPAN
  "miami": "assets/schedule/r04-usa-miami.webp", // USA Miami
  "canada": "assets/schedule/r05-canada.webp", // Canada
  "monaco": "assets/schedule/r06-monaco.webp", // Monaco
  "barcelona": "assets/schedule/r07-barcelona.webp", // Barcelona
  "austria": "assets/schedule/r08-austria.webp", // Austria
  "britain": "assets/schedule/r09-great-britain.webp", // Great Britain
  "belgium": "assets/schedule/r10-belgium.webp", // Belgium
  "hungary": "assets/schedule/r11-hungary.webp", // Hungary
  "netherlands": "assets/schedule/r12-netherlands.webp", // Netherlands
  "italy": "assets/schedule/r13-italy.webp", // Italy
  "madrid": "assets/schedule/r07-barcelona.webp", // Spain Madrid
  "azerbaijan": "assets/schedule/r15-azerbaijan.webp", // Azerbaijan
  "bahrain": "assets/schedule/r16-bahrain.webp", // BAHRAIN
  "singapore": "assets/schedule/r17-singapore.webp", // Singapore
  "usa": "assets/schedule/r18-united-states-austin.webp", // UNITED STATES Austin
  "mexico": "assets/schedule/r19-mexico.webp", // MEXICO
  "brazil": "assets/schedule/r20-brazil.webp", // Brazil
  "vegas": "assets/schedule/r21-las-vegas.webp", // LAS VEGAS
  "qatar": "assets/schedule/r22-qatar.webp", // Qatar
  "abudhabi": "assets/schedule/r23-abu-dhabi.webp", // ABU DHABI
  "saudi": "assets/schedule/saudi-jeddah.webp", // SAUDI ARABIA
  "portugal": "assets/schedule/portugal-portimao.webp", // PORTUGAL
  "turkey": "assets/schedule/turkey-istanbul.webp" // TURKEY
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดงบน "การ์ดด้านหน้า"
// ==========================================
const CARD_TRACK_IMAGES_BY_CIRCUIT = {
  "australia": "assets/tracks/card/r01-australia.webp", // AUSTRALIA
  "china": "assets/tracks/card/r02-china.webp", // CHINA
  "japan": "assets/tracks/card/r03-japan.webp", // JAPAN
  "miami": "assets/tracks/card/r04-usa-miami.webp", // USA Miami
  "canada": "assets/tracks/card/r05-canada.webp", // Canada
  "monaco": "assets/tracks/card/r06-monaco.webp", // Monaco
  "barcelona": "assets/tracks/card/r07-barcelona.webp", // Barcelona
  "austria": "assets/tracks/card/r08-austria.webp", // Austria
  "britain": "assets/tracks/card/r09-great-britain.webp", // Great Britain
  "belgium": "assets/tracks/card/r10-belgium.webp", // Belgium
  "hungary": "assets/tracks/card/r11-hungary.webp", // Hungary
  "netherlands": "assets/tracks/card/r12-netherlands.webp", // Netherlands
  "italy": "assets/tracks/card/r13-italy.webp", // Italy
  "madrid": "assets/tracks/card/r14-spain-madrid.webp", // Spain Madrid
  "azerbaijan": "assets/tracks/card/r15-azerbaijan.webp", // Azerbaijan
  "bahrain": "assets/tracks/card/r16-bahrain.webp", // BAHRAIN
  "singapore": "assets/tracks/card/r17-singapore.webp", // Singapore
  "usa": "assets/tracks/card/r18-united-states-austin.webp", // UNITED STATES Austin
  "mexico": "assets/tracks/card/r19-mexico.webp", // MEXICO
  "brazil": "assets/tracks/card/r20-brazil.webp", // Brazil
  "vegas": "assets/tracks/card/r21-las-vegas.webp", // LAS VEGAS
  "qatar": "assets/tracks/card/r22-qatar.webp", // Qatar
  "abudhabi": "assets/tracks/card/r23-abu-dhabi.webp"  // ABU DHABI
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดง "ด้านใน (Modal)"
// ==========================================
const MODAL_TRACK_IMAGES_BY_CIRCUIT = {
  "australia": "assets/tracks/modal/r01-australia.webp", // AUSTRALIA
  "china": "assets/tracks/modal/r02-china.webp", // CHINA
  "japan": "assets/tracks/modal/r03-japan.webp", // JAPAN
  "miami": "assets/tracks/modal/r04-usa-miami.webp", // USA Miami
  "canada": "assets/tracks/modal/r05-canada.webp", // Canada
  "monaco": "assets/tracks/modal/r04-usa-miami.webp", // Monaco
  "barcelona": "assets/tracks/modal/r07-barcelona.webp", // Barcelona
  "austria": "assets/tracks/modal/r08-austria.webp", // Austria
  "britain": "assets/tracks/modal/r09-great-britain.webp", // Great Britain
  "belgium": "assets/tracks/modal/r10-belgium.webp", // Belgium
  "hungary": "assets/tracks/modal/r11-hungary.webp", // Hungary
  "netherlands": "assets/tracks/modal/r12-netherlands.webp", // Netherlands
  "italy": "assets/tracks/modal/r13-italy.webp", // Italy
  "madrid": "assets/tracks/modal/r14-spain-madrid.webp", // Spain Madrid
  "azerbaijan": "assets/tracks/modal/r15-azerbaijan.webp", // Azerbaijan
  "bahrain": "assets/tracks/modal/r16-bahrain.webp", // BAHRAIN
  "singapore": "assets/tracks/modal/r17-singapore.webp", // Singapore
  "usa": "assets/tracks/modal/r18-united-states-austin.webp", // UNITED STATES Austin
  "mexico": "assets/tracks/modal/r19-mexico.webp", // MEXICO
  "brazil": "assets/tracks/modal/r20-brazil.webp", // Brazil
  "vegas": "assets/tracks/modal/r21-las-vegas.webp", // LAS VEGAS
  "qatar": "assets/tracks/modal/r22-qatar.webp", // Qatar
  "abudhabi": "assets/tracks/modal/r23-abu-dhabi.webp"  // ABU DHABI
};

// ==========================================
// 🏁 ข้อมูลสนาม + ภาพ 3 มิติ สำหรับหน้าต่างรายละเอียดสนาม (กดจากหน้า Schedule)
// topSpeed (กม./ชม.) / elevation (เมตร) ใส่ null ได้ถ้าไม่มีข้อมูล แถวนั้นจะถูกซ่อน
// color = สีธีมของสนาม (ใช้ทั้งพื้นหลังไล่สีและชื่อสนาม)
// ==========================================
const CIRCUIT_INFO_BY_CIRCUIT = {
  "australia": { gp: "Australian GP", circuit: "Albert Park Circuit", lengthKm: "5.278", laps: 58, turns: 14, topSpeed: "326.2", elevation: "2.60", color: "#e3a42c", model3d: "assets/tracks/3d/r01-australia.webp" },
  "china": { gp: "Chinese GP", circuit: "Shanghai International Circuit", lengthKm: "5.451", laps: 56, turns: 16, topSpeed: "348.0", elevation: "7.40", color: "#a3262b", model3d: "assets/tracks/3d/r02-china.webp" },
  "japan": { gp: "Japanese GP", circuit: "Suzuka Circuit", lengthKm: "5.807", laps: 53, turns: 18, topSpeed: "305.7", elevation: "40.43", color: "#a3262b", model3d: "assets/tracks/3d/r03-japan.webp" },
  "miami": { gp: "Miami GP", circuit: "Miami International Autodrome", lengthKm: "5.412", laps: 57, turns: 19, topSpeed: "349.3", elevation: "3.53", color: "#2a3a7c", model3d: "assets/tracks/3d/r04-usa-miami.webp" },
  "canada": { gp: "Canadian GP", circuit: "Circuit Gilles-Villeneuve", lengthKm: "4.361", laps: 70, turns: 14, topSpeed: "342.7", elevation: "5.25", color: "#a3262b", model3d: "assets/tracks/3d/r05-canada.webp" },
  "monaco": { gp: "Monaco GP", circuit: "Circuit de Monaco", lengthKm: "3.337", laps: 78, turns: 19, topSpeed: "289.0", elevation: "41.95", color: "#a3262b", model3d: "assets/tracks/3d/r06-monaco.webp" },
  "barcelona": { gp: "Barcelona GP", circuit: "Circuit de Barcelona-Catalunya", lengthKm: "4.657", laps: 66, turns: 14, topSpeed: "307.2", elevation: "29.63", color: "#a3262b", model3d: "assets/tracks/3d/r07-barcelona.webp" },
  "austria": { gp: "Austrian GP", circuit: "Red Bull Ring", lengthKm: "4.318", laps: 71, turns: 10, topSpeed: "324.7", elevation: "65.00", color: "#a3262b", model3d: "assets/tracks/3d/r08-austria.webp" },
  "britain": { gp: "British GP", circuit: "Silverstone Circuit", lengthKm: "5.891", laps: 52, turns: 18, topSpeed: "332.6", elevation: "11.31", color: "#30318a", model3d: "assets/tracks/3d/r09-great-britain.webp" },
  "belgium": { gp: "Belgian GP", circuit: "Circuit de Spa-Francorchamps", lengthKm: "7.004", laps: 44, turns: 19, topSpeed: "350.8", elevation: "102.10", color: "#cdb92e", model3d: "assets/tracks/3d/r10-belgium.webp" },
  "hungary": { gp: "Hungarian GP", circuit: "Hungaroring", lengthKm: "4.381", laps: 70, turns: 14, topSpeed: "310.3", elevation: "34.62", color: "#2f7a49", model3d: "assets/tracks/3d/r11-hungary.webp" },
  "netherlands": { gp: "Dutch GP", circuit: "Zandvoort Circuit", lengthKm: "4.259", laps: 72, turns: 14, topSpeed: "327.5", elevation: "8.65", color: "#d9661f", model3d: "assets/tracks/3d/r12-netherlands.webp" },
  "italy": { gp: "Italian GP", circuit: "Autodromo Nazionale Monza", lengthKm: "5.793", laps: 53, turns: 11, topSpeed: "356.4", elevation: "12.48", color: "#2f7a3c", model3d: "assets/tracks/3d/r13-italy.webp" },
  "madrid": { gp: "Spanish GP", circuit: "Madring", lengthKm: "5.416", laps: 57, turns: 22, topSpeed: "340.0", elevation: "26.00", color: "#a3262b", model3d: "assets/tracks/3d/r14-spain-madrid.webp" },
  "azerbaijan": { gp: "Azerbaijan GP", circuit: "Baku City Circuit", lengthKm: "6.003", laps: 51, turns: 20, topSpeed: "351.8", elevation: "26.96", color: "#2f8a4c", model3d: "assets/tracks/3d/r15-azerbaijan.webp" },
  "bahrain": { gp: "Bahrain GP", circuit: "Bahrain International Circuit", lengthKm: "5.412", laps: 57, turns: 15, topSpeed: "344", elevation: "18", color: "#a3262b", model3d: "assets/tracks/3d/r16-bahrain.webp" },
  "singapore": { gp: "Singapore GP", circuit: "Marina Bay Street Circuit", lengthKm: "4.927", laps: 62, turns: 19, topSpeed: "317.3", elevation: "5.30", color: "#a3262b", model3d: "assets/tracks/3d/r17-singapore.webp" },
  "usa": { gp: "United States GP", circuit: "Circuit of the Americas", lengthKm: "5.513", laps: 56, turns: 20, topSpeed: "344.7", elevation: "30.90", color: "#2c4fa3", model3d: "assets/tracks/3d/r18-united-states-austin.webp" },
  "mexico": { gp: "Mexico City GP", circuit: "Autódromo Hermanos Rodríguez", lengthKm: "4.304", laps: 71, turns: 17, topSpeed: "356.9", elevation: "2.67", color: "#2a6b48", model3d: "assets/tracks/3d/r19-mexico.webp" },
  "brazil": { gp: "São Paulo GP", circuit: "Autódromo José Carlos Pace", lengthKm: "4.309", laps: 71, turns: 15, topSpeed: "338.3", elevation: "42.98", color: "#2e8b3e", model3d: "assets/tracks/3d/r20-brazil.webp" },
  "vegas": { gp: "Las Vegas GP", circuit: "Las Vegas Strip Circuit", lengthKm: "6.201", laps: 50, turns: 17, topSpeed: "342.0", elevation: "16.90", color: "#2f4fa8", model3d: "assets/tracks/3d/r21-las-vegas.webp" },
  "qatar": { gp: "Qatar GP", circuit: "Lusail International Circuit", lengthKm: "5.419", laps: 57, turns: 16, topSpeed: "322.0", elevation: "4.18", color: "#7c2238", model3d: "assets/tracks/3d/r22-qatar.webp" },
  "abudhabi": { gp: "Abu Dhabi GP", circuit: "Yas Marina Circuit", lengthKm: "5.281", laps: 58, turns: 16, topSpeed: "334.3", elevation: "10.70", color: "#2f8a45", model3d: "assets/tracks/3d/r23-abu-dhabi.webp" },
  // สนามใหม่ในปฏิทิน 2027 (ยังไม่มีความเร็วสูงสุด / ความสูง)
  "saudi": { gp: "Saudi Arabian GP", circuit: "Jeddah Corniche Circuit", lengthKm: "6.174", laps: 50, turns: 27, topSpeed: "341", elevation: "4.80", color: "#1f7a4d", model3d: "assets/tracks/3d/saudi-jeddah.webp" },
  "portugal": { gp: "Portuguese GP", circuit: "Autódromo Internacional do Algarve", lengthKm: "4.653", laps: 66, turns: 15, topSpeed: "325", elevation: "27", color: "#b3261e", model3d: "assets/tracks/3d/portugal-portimao.webp" },
  "turkey": { gp: "Turkish GP", circuit: "Istanbul Park", lengthKm: "5.338", laps: 58, turns: 14, topSpeed: "330", elevation: "40", color: "#c8102e", model3d: "assets/tracks/3d/turkey-istanbul.webp" }
};

// ==========================================
// 🔁 จับคู่สนามในชีต (R01-MAIN, R02-MAIN …) กับข้อมูลสนามด้านบน
// ตารางด้านบนอ้างด้วยชื่อสนาม ไม่ใช่ลำดับ จึงใช้ได้ทุกปีแม้ลำดับปฏิทินเปลี่ยน
// CIRCUIT_INFO / SCHEDULE_COVER_IMAGES / CARD_TRACK_IMAGES / MODAL_TRACK_IMAGES ยังเรียกด้วยรหัส Rxx-MAIN ได้เหมือนเดิม
// สนามใหม่: เพิ่มข้อมูลในตารางด้านบน + คำค้นใน CIRCUIT_KEYWORDS + ลำดับใน SEASON_ROUNDS
// ==========================================
const CIRCUIT_KEYWORDS = [
  ['australia', ['australia', 'australian', 'albert park', 'melbourne']],
  ['china', ['china', 'chinese', 'shanghai']],
  ['japan', ['japan', 'japanese', 'suzuka']],
  ['miami', ['miami']],
  ['canada', ['canada', 'canadian', 'villeneuve', 'montreal']],
  ['monaco', ['monaco']],
  ['barcelona', ['barcelona', 'catalunya']],
  ['austria', ['austria', 'austrian', 'red bull ring', 'spielberg']],
  ['britain', ['britain', 'british', 'silverstone']],
  ['belgium', ['belgium', 'belgian', 'spa', 'francorchamps']],
  ['hungary', ['hungary', 'hungarian', 'hungaroring']],
  ['netherlands', ['netherlands', 'dutch', 'zandvoort']],
  ['italy', ['italy', 'italian', 'monza']],
  ['madrid', ['madrid', 'madring', 'spanish', 'spain']],
  ['azerbaijan', ['azerbaijan', 'baku']],
  ['bahrain', ['bahrain', 'sakhir']],
  ['singapore', ['singapore', 'marina bay']],
  ['vegas', ['las vegas', 'vegas']],
  ['usa', ['united states', 'austin', 'americas', 'cota']],
  ['mexico', ['mexico', 'mexican', 'rodriguez']],
  ['brazil', ['brazil', 'brazilian', 'sao paulo', 'interlagos']],
  ['qatar', ['qatar', 'lusail', 'losail']],
  ['abudhabi', ['abu dhabi', 'yas marina']],
  ['saudi', ['saudi', 'jeddah']],
  ['portugal', ['portugal', 'portuguese', 'portimao', 'algarve']],
  ['turkey', ['turkey', 'turkish', 'turkiye', 'istanbul']]
];

// ลำดับสนามของแต่ละปี (ใช้ตอนเปิดแอปก่อนได้ข้อมูลจากชีต)
const SEASON_ROUNDS = {
  2026: ['australia', 'china', 'japan', 'miami', 'canada', 'monaco', 'barcelona', 'austria', 'britain', 'belgium', 'hungary', 'netherlands',
         'italy', 'madrid', 'azerbaijan', 'bahrain', 'singapore', 'usa', 'mexico', 'brazil', 'vegas', 'qatar', 'abudhabi'],
  2027: ['bahrain', 'saudi', 'australia', 'japan', 'china', 'miami', 'canada', 'monaco', 'portugal', 'britain', 'austria', 'belgium',
         'hungary', 'italy', 'madrid', 'azerbaijan', 'turkey', 'singapore', 'usa', 'mexico', 'brazil', 'vegas', 'qatar', 'abudhabi']
};

// "São Paulo Grand Prix (Sprint)" → "brazil" / ไม่รู้จัก → ''
function circuitKeyOf(name) {
  const n = ' ' + String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
  for (let i = 0; i < CIRCUIT_KEYWORDS.length; i++) {
    if (CIRCUIT_KEYWORDS[i][1].some(function(w) { return n.indexOf(' ' + w + ' ') !== -1; })) return CIRCUIT_KEYWORDS[i][0];
  }
  return '';
}

const CIRCUIT_INFO = {}, SCHEDULE_COVER_IMAGES = {}, CARD_TRACK_IMAGES = {}, MODAL_TRACK_IMAGES = {};
const RACE_CIRCUIT_KEY = {}; // 'R01-MAIN' → 'australia'
function setRaceCircuit_(mainId, key) {
  if (key) RACE_CIRCUIT_KEY[mainId] = key; else delete RACE_CIRCUIT_KEY[mainId];
  [[CIRCUIT_INFO, CIRCUIT_INFO_BY_CIRCUIT], [SCHEDULE_COVER_IMAGES, SCHEDULE_COVER_IMAGES_BY_CIRCUIT],
   [CARD_TRACK_IMAGES, CARD_TRACK_IMAGES_BY_CIRCUIT], [MODAL_TRACK_IMAGES, MODAL_TRACK_IMAGES_BY_CIRCUIT]].forEach(function(t) {
    if (key && t[1][key]) t[0][mainId] = t[1][key]; else delete t[0][mainId];
  });
}

// เรียกทุกครั้งที่ได้รายการสนามจากชีต: จับคู่ด้วยชื่อสนาม ถ้าไม่รู้จักชื่อใช้ลำดับของปีนั้นแทน
function applySeasonCircuits(races) {
  const order = SEASON_ROUNDS[APP_SEASON] || [];
  (Array.isArray(races) ? races : []).forEach(function(r) {
    const m = String(r && r.id || '').match(/^R(\d+)-MAIN$/i);
    if (!m) return;
    setRaceCircuit_(m[0].toUpperCase(), circuitKeyOf(r.name) || order[Number(m[1]) - 1] || '');
  });
}
(SEASON_ROUNDS[APP_SEASON] || []).forEach(function(k, i) { setRaceCircuit_('R' + String(i + 1).padStart(2, '0') + '-MAIN', k); });

// =========================================================

const TEAM_LOGOS = { 
  "Ferrari": "assets/teams/logos/ferrari.webp", 
  "Red Bull Racing": "assets/teams/logos/red-bull-racing.webp", 
  "McLaren": "assets/teams/logos/mclaren.webp", 
  "Mercedes": "assets/teams/logos/mercedes.webp", 
  "Aston Martin": "assets/teams/logos/aston-martin.webp", 
  "Alpine": "assets/teams/logos/alpine.webp", 
  "Williams": "assets/teams/logos/williams.webp", 
  "VCARB": "assets/teams/logos/vcarb.webp", 
  "Audi": "assets/teams/logos/audi.webp", 
  "Sauber": "assets/teams/logos/audi.webp", 
  "Haas": "assets/teams/logos/haas.webp", 
  "Cadilac": "assets/teams/logos/cadilac.webp",
  "Cadillac": "assets/teams/logos/cadilac.webp"
};

const TEAM_COLORS = { 
  "Ferrari": "#e10600", 
  "Red Bull Racing": "#3671c6", 
  "McLaren": "#ff8000", 
  "Mercedes": "#27f4d2", 
  "Aston Martin": "#229971", 
  "Alpine": "#ff87bc", 
  "Williams": "#005aff", 
  "VCARB": "#6692ff", 
  "Audi": "#f50537", 
  "Sauber": "#f50537", 
  "Haas": "#ffffff", 
  "Cadilac": "#ffd700",
  "Cadillac": "#ffd700" 
};

const TEAM_CARS = {
  "Ferrari": "assets/teams/cars/ferrari.webp",
  "Red Bull Racing": "assets/teams/cars/red-bull-racing.webp",
  "McLaren": "assets/teams/cars/mclaren.webp",
  "Mercedes": "assets/teams/cars/mercedes.webp",
  "Aston Martin": "assets/teams/cars/aston-martin.webp",
  "Alpine": "assets/teams/cars/alpine.webp",
  "Williams": "assets/teams/cars/williams.webp",
  "VCARB": "assets/teams/cars/vcarb.webp",
  "Audi": "assets/teams/cars/audi.webp",
  "Sauber": "assets/teams/cars/audi.webp",
  "Haas": "assets/teams/cars/haas.webp",
  "Cadilac": "assets/teams/cars/cadilac.webp",
  "Cadillac": "assets/teams/cars/cadilac.webp"
};

const DEFAULT_DRIVER_IMG = "https://cdn-icons-png.flaticon.com/512/1995/1995470.png";

const STANDINGS_TEAM_LOGOS = {
  "Ferrari": "assets/teams/logos/ferrari.webp",
  "Red Bull Racing": "assets/teams/logos-standings/red-bull-racing.webp",
  "McLaren": "assets/teams/logos/mclaren.webp",
  "Mercedes": "assets/teams/logos/mercedes.webp",
  "Aston Martin": "assets/teams/logos-standings/aston-martin.webp",
  "Alpine": "assets/teams/logos-standings/alpine.webp",
  "Williams": "assets/teams/logos/williams.webp",
  "VCARB": "assets/teams/logos-standings/vcarb.webp",
  "Audi": "assets/teams/logos/audi.webp",
  "Haas": "assets/teams/logos/haas.webp",
  "Cadillac": "assets/teams/logos/cadilac.webp"
};

const DRIVER_INFO = {
  "Kimi Antonelli": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "assets/drivers/card/antonelli.webp", headshot: "assets/drivers/headshot/antonelli.webp", heroImg: "assets/drivers/hero/antonelli.webp", pickImg: "assets/drivers/pick/antonelli.webp" },
  "George Russell": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "assets/drivers/card/russell.webp", headshot: "assets/drivers/headshot/russell.webp", heroImg: "assets/drivers/hero/russell.webp", pickImg: "assets/drivers/pick/russell.webp" },
  "Max Verstappen": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "assets/drivers/card/verstappen.webp", headshot: "assets/drivers/headshot/verstappen.webp", heroImg: "assets/drivers/hero/verstappen.webp", pickImg: "assets/drivers/pick/verstappen.webp" },
  "Isack Hadjar": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "assets/drivers/card/hadjar.webp", headshot: "assets/drivers/headshot/hadjar.webp", heroImg: "assets/drivers/hero/hadjar.webp", pickImg: "assets/drivers/pick/hadjar.webp" },
  "Lando Norris": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "assets/drivers/card/norris.webp", headshot: "assets/drivers/headshot/norris.webp", heroImg: "assets/drivers/hero/norris.webp", pickImg: "assets/drivers/pick/norris.webp" },
  "Oscar Piastri": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "assets/drivers/card/piastri.webp", headshot: "assets/drivers/headshot/piastri.webp", heroImg: "assets/drivers/hero/piastri.webp", pickImg: "assets/drivers/pick/piastri.webp" },
  "Lewis Hamilton": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "assets/drivers/card/hamilton.webp", headshot: "assets/drivers/headshot/hamilton.webp", heroImg: "assets/drivers/hero/hamilton.webp", pickImg: "assets/drivers/pick/hamilton.webp" },
  "Charles Leclerc": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "assets/drivers/card/leclerc.webp", headshot: "assets/drivers/headshot/leclerc.webp", heroImg: "assets/drivers/hero/leclerc.webp", pickImg: "assets/drivers/pick/leclerc.webp" },
  "Liam Lawson": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "assets/drivers/card/lawson.webp", headshot: "assets/drivers/headshot/lawson.webp", heroImg: "assets/drivers/hero/lawson.webp", pickImg: "assets/drivers/pick/lawson.webp" },
  "Arvid Lindblad": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "assets/drivers/card/lindblad.webp", headshot: "assets/drivers/headshot/lindblad.webp", heroImg: "assets/drivers/hero/lindblad.webp", pickImg: "assets/drivers/pick/lindblad.webp" },
  "Nico Hülkenberg": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "assets/drivers/card/hulkenberg.webp", headshot: "assets/drivers/headshot/hulkenberg.webp", heroImg: "assets/drivers/hero/hulkenberg.webp", pickImg: "assets/drivers/pick/hulkenberg.webp" },
  "Gabriel Bortoleto": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "assets/drivers/card/bortoleto.webp", headshot: "assets/drivers/headshot/bortoleto.webp", heroImg: "assets/drivers/hero/bortoleto.webp", pickImg: "assets/drivers/pick/bortoleto.webp" },
  "Oliver Bearman": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "assets/drivers/card/bearman.webp", headshot: "assets/drivers/headshot/bearman.webp", heroImg: "assets/drivers/hero/bearman.webp", pickImg: "assets/drivers/pick/bearman.webp" },
  "Rafael Camara": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "assets/drivers/card/camara.webp", headshot: "assets/drivers/card/camara.webp", heroImg: "assets/drivers/card/camara.webp", pickImg: "assets/drivers/pick/camara.webp" },
  "Carlos Sainz": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "assets/drivers/card/sainz.webp", headshot: "assets/drivers/headshot/sainz.webp", heroImg: "assets/drivers/hero/sainz.webp", pickImg: "assets/drivers/pick/sainz.webp" },
  "Alexander Albon": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "assets/drivers/card/albon.webp", headshot: "assets/drivers/headshot/albon.webp", heroImg: "assets/drivers/hero/albon.webp", pickImg: "assets/drivers/pick/albon.webp" },
  "Pierre Gasly": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "assets/drivers/card/gasly.webp", headshot: "assets/drivers/headshot/gasly.webp", heroImg: "assets/drivers/hero/gasly.webp", pickImg: "assets/drivers/pick/gasly.webp" },
  "Franco Colapinto": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "assets/drivers/card/colapinto.webp", headshot: "assets/drivers/headshot/colapinto.webp", heroImg: "assets/drivers/hero/colapinto.webp", pickImg: "assets/drivers/pick/colapinto.webp" },
  "Fernando Alonso": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "assets/drivers/card/alonso.webp", headshot: "assets/drivers/headshot/alonso.webp", heroImg: "assets/drivers/hero/alonso.webp", pickImg: "assets/drivers/pick/alonso.webp" },
  "Lance Stroll": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "assets/drivers/card/stroll.webp", headshot: "assets/drivers/headshot/stroll.webp", heroImg: "assets/drivers/hero/stroll.webp", pickImg: "assets/drivers/pick/stroll.webp" },
  "Sergio Pérez": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "assets/drivers/card/perez.webp", headshot: "assets/drivers/headshot/perez.webp", heroImg: "assets/drivers/hero/perez.webp", pickImg: "assets/drivers/pick/perez.webp" },
  "Valtteri Bottas": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "assets/drivers/card/bottas.webp", headshot: "assets/drivers/headshot/bottas.webp", heroImg: "assets/drivers/hero/bottas.webp", pickImg: "assets/drivers/pick/bottas.webp" }
};

const DRIVERS = Object.keys(DRIVER_INFO);

// กติกาคะแนน (ต้องตรงกับ Code.gs) — ฤดูกาลก่อน 2027 ใช้ระบบเดิม, ตั้งแต่ 2027 ใช้ Gap System
const SCORING_RULES = {
  EXACT_POS: 2,          // ระบบเดิม: ถูกเป๊ะ
  FASTEST_LAP: 1,        // ระบบเดิม: Fastest Lap
  IN_TOP4_WRONG_POS: 0
};
const GAP_SCORING = {
  FROM_SEASON: 2027,
  main:   { gap: [4, 2],    grandSlam: 5, fl: 2 }, // เป๊ะ 4 / คลาด 1 อันดับ 2 / คลาด 2 อันดับขึ้นไป 0
  sprint: { gap: [2, 1],    grandSlam: 2, fl: 0 },
  drsMultiplier: 2       // DRS BOOST: คะแนน P1-P4 ของ Main x2 (Grand Slam / FL ไม่คูณ)
};

// ==========================================
// 🏎️ รูปรถมุมมองด้านบน (Top-Down PNG 400x1000px บน GitHub)
// ==========================================
const TOP_DOWN_CARS = {
  "Ferrari": "assets/cars-topdown/ferrari.webp",
  "Red Bull Racing": "assets/cars-topdown/redbull.webp",
  "McLaren": "assets/cars-topdown/mclaren.webp",
  "Mercedes": "assets/cars-topdown/mercedes.webp",
  "Aston Martin": "assets/cars-topdown/astonmartin.webp",
  "Alpine": "assets/cars-topdown/alpine.webp",
  "Williams": "assets/cars-topdown/williams.webp",
  "VCARB": "assets/cars-topdown/vcarb.webp",
  "Audi": "assets/cars-topdown/audi.webp",
  "Sauber": "assets/cars-topdown/audi.webp",
  "Haas": "assets/cars-topdown/haas.webp",
  "Cadilac": "assets/cars-topdown/cadillac.webp",
  "Cadillac": "assets/cars-topdown/cadillac.webp"
};

// รูปรถมุมด้านหน้า (พื้นโปร่งใส) ใช้ในส่วน HEAD TO HEAD หน้าข้อมูลทีม
const FRONT_CARS = {
  "Ferrari": "assets/cars-front/ferrari.webp",
  "Red Bull Racing": "assets/cars-front/redbull.webp",
  "McLaren": "assets/cars-front/mclaren.webp",
  "Mercedes": "assets/cars-front/mercedes.webp",
  "Aston Martin": "assets/cars-front/astonmartin.webp",
  "Alpine": "assets/cars-front/alpine.webp",
  "Williams": "assets/cars-front/williams.webp",
  "VCARB": "assets/cars-front/vcarb.webp",
  "Audi": "assets/cars-front/audi.webp",
  "Sauber": "assets/cars-front/audi.webp",
  "Haas": "assets/cars-front/haas.webp",
  "Cadilac": "assets/cars-front/cadillac.webp",
  "Cadillac": "assets/cars-front/cadillac.webp"
};

// เบอร์รถประจำตัวนักแข่งฤดูกาล 2026 (สำหรับโชว์คู่เบอร์รถบนสไลด์ทีมสไตล์ BoxBox)
const DRIVER_NUMBERS = {
  "Kimi Antonelli": "12",
  "George Russell": "63",
  "Max Verstappen": "3",
  "Isack Hadjar": "6",
  "Lando Norris": "1",
  "Oscar Piastri": "81",
  "Lewis Hamilton": "44",
  "Charles Leclerc": "16",
  "Liam Lawson": "30",
  "Arvid Lindblad": "41",
  "Nico Hülkenberg": "27",
  "Gabriel Bortoleto": "5",
  "Oliver Bearman": "87",
  "Rafael Camara": "88",
  "Carlos Sainz": "55",
  "Alexander Albon": "23",
  "Pierre Gasly": "10",
  "Franco Colapinto": "43",
  "Fernando Alonso": "14",
  "Lance Stroll": "18",
  "Sergio Pérez": "11",
  "Valtteri Bottas": "77"
};

// เลขรถสไตล์ประจำตัวนักแข่ง (assets/drivers/numbers/<เลข>.svg) ค่า = สัดส่วนกว้าง/สูงของรูป
// เลขที่ไม่มีรูปจะแสดงเป็นตัวเลขธรรมดาแทน (เพิ่มรูปใหม่: ดู SEASON_ROLLOVER.md)
const DRIVER_NUM_ART = {
  "1": 0.428, "3": 1.298, "5": 0.708, "6": 1.428, "10": 0.871, "11": 1.056, "12": 1.241, "14": 1.182,
  "16": 1.921, "18": 1.139, "23": 1.17, "27": 1.583, "30": 2.578, "31": 1.192, "41": 1.945, "43": 1.023,
  "44": 1.98, "55": 1.195, "63": 1.438, "77": 1.487, "81": 1.234, "87": 1.459
};
// คืน HTML ของเลขรถ: รูปเลขสไตล์นักแข่ง (สีตาม color ของกล่องที่ครอบ) หรือตัวเลขธรรมดาถ้าไม่มีรูป
function driverNumHtml(num) {
  const raw = String(num == null ? '' : num).replace(/[^0-9-]/g, '');
  const n = raw.replace(/^0+(?=\d)/, '');
  const r = DRIVER_NUM_ART[n];
  if (!r) return raw || '--';
  // ใช้ที่อยู่เต็ม: url() ในตัวแปร CSS จะอ้างอิงจากโฟลเดอร์ของไฟล์ css (css/) ไม่ใช่หน้าเว็บ
  const src = typeof document !== 'undefined' ? new URL('assets/drivers/numbers/' + n + '.svg', document.baseURI).href : 'assets/drivers/numbers/' + n + '.svg';
  return '<span class="dnum" role="img" aria-label="' + n + '" style="--dnum-src:url(&quot;' + src + '&quot;);aspect-ratio:' + r + '"></span>';
}

// ข้อมูลเจาะลึกทีมผู้ผลิตทั้ง 11 ทีม ฤดูกาล 2026 (สำหรับหน้า Constructor Detail Modal สไตล์ BoxBox)
const TEAM_DETAILS_2026 = {
  "Mercedes": {
    chassis: "F1 W17",
    powerUnit: "Mercedes",
    principal: "Toto Wolff",
    firstEntry: "1954 French Grand Prix",
    wccTitles: "09",
    wdcTitles: "08",
    base: "Brackley, UK",
    flag: "gb"
  },
  "Ferrari": {
    chassis: "SF-26",
    powerUnit: "Ferrari",
    principal: "Frédéric Vasseur",
    firstEntry: "1950 Monaco Grand Prix",
    wccTitles: "16",
    wdcTitles: "15",
    base: "Maranello, Italy",
    flag: "it"
  },
  "McLaren": {
    chassis: "MCL40",
    powerUnit: "Mercedes",
    principal: "Andrea Stella",
    firstEntry: "1966 Monaco Grand Prix",
    wccTitles: "09",
    wdcTitles: "13",
    base: "Woking, UK",
    flag: "gb"
  },
  "Red Bull Racing": {
    chassis: "RB22",
    powerUnit: "Red Bull Ford",
    principal: "Christian Horner",
    firstEntry: "2005 Australian Grand Prix",
    wccTitles: "06",
    wdcTitles: "08",
    base: "Milton Keynes, UK",
    flag: "gb"
  },
  "Aston Martin": {
    chassis: "AMR26",
    powerUnit: "Honda",
    principal: "Andy Cowell",
    firstEntry: "1959 Dutch Grand Prix",
    wccTitles: "00",
    wdcTitles: "00",
    base: "Silverstone, UK",
    flag: "gb"
  },
  "Williams": {
    chassis: "FW48",
    powerUnit: "Mercedes",
    principal: "James Vowles",
    firstEntry: "1977 Spanish Grand Prix",
    wccTitles: "09",
    wdcTitles: "07",
    base: "Grove, UK",
    flag: "gb"
  },
  "Alpine": {
    chassis: "A526",
    powerUnit: "Mercedes",
    principal: "Oliver Oakes",
    firstEntry: "1986 Brazilian Grand Prix",
    wccTitles: "02",
    wdcTitles: "02",
    base: "Enstone, UK",
    flag: "gb"
  },
  "VCARB": {
    chassis: "VCARB 03",
    powerUnit: "Red Bull Ford",
    principal: "Laurent Mekies",
    firstEntry: "2006 Bahrain Grand Prix",
    wccTitles: "00",
    wdcTitles: "00",
    base: "Faenza, Italy",
    flag: "it"
  },
  "Audi": {
    chassis: "R26",
    powerUnit: "Audi",
    principal: "Jonathan Wheatley",
    firstEntry: "1993 South African Grand Prix",
    wccTitles: "00",
    wdcTitles: "00",
    base: "Hinwil, Switzerland",
    flag: "ch"
  },
  "Haas": {
    chassis: "VF-26",
    powerUnit: "Ferrari",
    principal: "Ayao Komatsu",
    firstEntry: "2016 Australian Grand Prix",
    wccTitles: "00",
    wdcTitles: "00",
    base: "Kannapolis, USA",
    flag: "us"
  },
  "Cadillac": {
    chassis: "CAD-26",
    powerUnit: "Ferrari",
    principal: "Graeme Lowdon",
    firstEntry: "2026 Australian Grand Prix",
    wccTitles: "00",
    wdcTitles: "00",
    base: "Fishers, USA",
    flag: "us"
  }
};
