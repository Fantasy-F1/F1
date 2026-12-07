// =========================================================
// 1. DATA CONFIGURATION (ข้อมูลทีม นักแข่ง และกติกาคะแนน)
// =========================================================

// ==========================================
// 📸 ภาพปกปฏิทินสำหรับแต่ละสนาม (Background Cover)
// ==========================================
const SCHEDULE_COVER_IMAGES = {
  // อิงลำดับ RaceID จาก Google Sheets ของคุณ
  "R01-MAIN": "assets/schedule/r01-australia.webp", // AUSTRALIA
  "R02-MAIN": "assets/schedule/r02-china.webp", // CHINA
  "R03-MAIN": "assets/schedule/r03-japan.webp", // JAPAN
  "R04-MAIN": "assets/schedule/r04-usa-miami.webp", // USA Miami
  "R05-MAIN": "assets/schedule/r05-canada.webp", // Canada
  "R06-MAIN": "assets/schedule/r06-monaco.webp", // Monaco
  "R07-MAIN": "assets/schedule/r07-barcelona.webp", // Barcelona
  "R08-MAIN": "assets/schedule/r08-austria.webp", // Austria
  "R09-MAIN": "assets/schedule/r09-great-britain.webp", // Great Britain
  "R10-MAIN": "assets/schedule/r10-belgium.webp", // Belgium
  "R11-MAIN": "assets/schedule/r11-hungary.webp", // Hungary
  "R12-MAIN": "assets/schedule/r12-netherlands.webp", // Netherlands
  "R13-MAIN": "assets/schedule/r13-italy.webp", // Italy
  "R14-MAIN": "assets/schedule/r07-barcelona.webp", // Spain Madrid
  "R15-MAIN": "assets/schedule/r15-azerbaijan.webp", // Azerbaijan
  "R16-MAIN": "assets/schedule/r16-bahrain.webp", // BAHRAIN
  "R17-MAIN": "assets/schedule/r17-singapore.webp", // Singapore
  "R18-MAIN": "assets/schedule/r18-united-states-austin.webp", // UNITED STATES Austin
  "R19-MAIN": "assets/schedule/r19-mexico.webp", // MEXICO
  "R20-MAIN": "assets/schedule/r20-brazil.webp", // Brazil
  "R21-MAIN": "assets/schedule/r21-las-vegas.webp", // LAS VEGAS
  "R22-MAIN": "assets/schedule/r22-qatar.webp", // Qatar
  "R23-MAIN": "assets/schedule/r23-abu-dhabi.webp"  // ABU DHABI
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดงบน "การ์ดด้านหน้า"
// ==========================================
const CARD_TRACK_IMAGES = {
  // อิงลำดับ RaceID จาก Google Sheets ของคุณ
  "R01-MAIN": "assets/tracks/card/r01-australia.webp", // AUSTRALIA
  "R02-MAIN": "assets/tracks/card/r02-china.webp", // CHINA
  "R03-MAIN": "assets/tracks/card/r03-japan.webp", // JAPAN
  "R04-MAIN": "assets/tracks/card/r04-usa-miami.webp", // USA Miami
  "R05-MAIN": "assets/tracks/card/r05-canada.webp", // Canada
  "R06-MAIN": "assets/tracks/card/r06-monaco.webp", // Monaco
  "R07-MAIN": "assets/tracks/card/r07-barcelona.webp", // Barcelona
  "R08-MAIN": "assets/tracks/card/r08-austria.webp", // Austria
  "R09-MAIN": "assets/tracks/card/r09-great-britain.webp", // Great Britain
  "R10-MAIN": "assets/tracks/card/r10-belgium.webp", // Belgium
  "R11-MAIN": "assets/tracks/card/r11-hungary.webp", // Hungary
  "R12-MAIN": "assets/tracks/card/r12-netherlands.webp", // Netherlands
  "R13-MAIN": "assets/tracks/card/r13-italy.webp", // Italy
  "R14-MAIN": "assets/tracks/card/r14-spain-madrid.webp", // Spain Madrid
  "R15-MAIN": "assets/tracks/card/r15-azerbaijan.webp", // Azerbaijan
  "R16-MAIN": "assets/tracks/card/r16-bahrain.webp", // BAHRAIN
  "R17-MAIN": "assets/tracks/card/r17-singapore.webp", // Singapore
  "R18-MAIN": "assets/tracks/card/r18-united-states-austin.webp", // UNITED STATES Austin
  "R19-MAIN": "assets/tracks/card/r19-mexico.webp", // MEXICO
  "R20-MAIN": "assets/tracks/card/r20-brazil.webp", // Brazil
  "R21-MAIN": "assets/tracks/card/r21-las-vegas.webp", // LAS VEGAS
  "R22-MAIN": "assets/tracks/card/r22-qatar.webp", // Qatar
  "R23-MAIN": "assets/tracks/card/r23-abu-dhabi.webp"  // ABU DHABI
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดง "ด้านใน (Modal)"
// ==========================================
const MODAL_TRACK_IMAGES = {
  "R01-MAIN": "assets/tracks/modal/r01-australia.webp", // AUSTRALIA
  "R02-MAIN": "assets/tracks/modal/r02-china.webp", // CHINA
  "R03-MAIN": "assets/tracks/modal/r03-japan.webp", // JAPAN
  "R04-MAIN": "assets/tracks/modal/r04-usa-miami.webp", // USA Miami
  "R05-MAIN": "assets/tracks/modal/r05-canada.webp", // Canada
  "R06-MAIN": "assets/tracks/modal/r04-usa-miami.webp", // Monaco
  "R07-MAIN": "assets/tracks/modal/r07-barcelona.webp", // Barcelona
  "R08-MAIN": "assets/tracks/modal/r08-austria.webp", // Austria
  "R09-MAIN": "assets/tracks/modal/r09-great-britain.webp", // Great Britain
  "R10-MAIN": "assets/tracks/modal/r10-belgium.webp", // Belgium
  "R11-MAIN": "assets/tracks/modal/r11-hungary.webp", // Hungary
  "R12-MAIN": "assets/tracks/modal/r12-netherlands.webp", // Netherlands
  "R13-MAIN": "assets/tracks/modal/r13-italy.webp", // Italy
  "R14-MAIN": "assets/tracks/modal/r14-spain-madrid.webp", // Spain Madrid
  "R15-MAIN": "assets/tracks/modal/r15-azerbaijan.webp", // Azerbaijan
  "R16-MAIN": "assets/tracks/modal/r16-bahrain.webp", // BAHRAIN
  "R17-MAIN": "assets/tracks/modal/r17-singapore.webp", // Singapore
  "R18-MAIN": "assets/tracks/modal/r18-united-states-austin.webp", // UNITED STATES Austin
  "R19-MAIN": "assets/tracks/modal/r19-mexico.webp", // MEXICO
  "R20-MAIN": "assets/tracks/modal/r20-brazil.webp", // Brazil
  "R21-MAIN": "assets/tracks/modal/r21-las-vegas.webp", // LAS VEGAS
  "R22-MAIN": "assets/tracks/modal/r22-qatar.webp", // Qatar
  "R23-MAIN": "assets/tracks/modal/r23-abu-dhabi.webp"  // ABU DHABI
};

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
  "Kimi Antonelli": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "assets/drivers/card/antonelli.webp", headshot: "assets/drivers/headshot/antonelli.webp", heroImg: "assets/drivers/hero/antonelli.webp" },
  "George Russell": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "assets/drivers/card/russell.webp", headshot: "assets/drivers/headshot/russell.webp", heroImg: "assets/drivers/hero/russell.webp" },
  "Max Verstappen": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "assets/drivers/card/verstappen.webp", headshot: "assets/drivers/headshot/verstappen.webp", heroImg: "assets/drivers/hero/verstappen.webp" },
  "Isack Hadjar": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "assets/drivers/card/hadjar.webp", headshot: "assets/drivers/headshot/hadjar.webp", heroImg: "assets/drivers/hero/hadjar.webp" },
  "Lando Norris": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "assets/drivers/card/norris.webp", headshot: "assets/drivers/headshot/norris.webp", heroImg: "assets/drivers/hero/norris.webp" },
  "Oscar Piastri": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "assets/drivers/card/piastri.webp", headshot: "assets/drivers/headshot/piastri.webp", heroImg: "assets/drivers/hero/piastri.webp" },
  "Lewis Hamilton": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "assets/drivers/card/hamilton.webp", headshot: "assets/drivers/headshot/hamilton.webp", heroImg: "assets/drivers/hero/hamilton.webp" },
  "Charles Leclerc": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "assets/drivers/card/leclerc.webp", headshot: "assets/drivers/headshot/leclerc.webp", heroImg: "assets/drivers/hero/leclerc.webp" },
  "Liam Lawson": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "assets/drivers/card/lawson.webp", headshot: "assets/drivers/headshot/lawson.webp", heroImg: "assets/drivers/hero/lawson.webp" },
  "Arvid Lindblad": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "assets/drivers/card/lindblad.webp", headshot: "assets/drivers/headshot/lindblad.webp", heroImg: "assets/drivers/hero/lindblad.webp" },
  "Nico Hülkenberg": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "assets/drivers/card/hulkenberg.webp", headshot: "assets/drivers/headshot/hulkenberg.webp", heroImg: "assets/drivers/hero/hulkenberg.webp" },
  "Gabriel Bortoleto": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "assets/drivers/card/bortoleto.webp", headshot: "assets/drivers/headshot/bortoleto.webp", heroImg: "assets/drivers/hero/bortoleto.webp" },
  "Oliver Bearman": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "assets/drivers/card/bearman.webp", headshot: "assets/drivers/headshot/bearman.webp", heroImg: "assets/drivers/hero/bearman.webp" },
  "Rafael Camara": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "assets/drivers/card/camara.webp", headshot: "assets/drivers/card/camara.webp", heroImg: "assets/drivers/card/camara.webp" },
  "Carlos Sainz": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "assets/drivers/card/sainz.webp", headshot: "assets/drivers/headshot/sainz.webp", heroImg: "assets/drivers/hero/sainz.webp" },
  "Alexander Albon": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "assets/drivers/card/albon.webp", headshot: "assets/drivers/headshot/albon.webp", heroImg: "assets/drivers/hero/albon.webp" },
  "Pierre Gasly": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "assets/drivers/card/gasly.webp", headshot: "assets/drivers/headshot/gasly.webp", heroImg: "assets/drivers/hero/gasly.webp" },
  "Franco Colapinto": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "assets/drivers/card/colapinto.webp", headshot: "assets/drivers/headshot/colapinto.webp", heroImg: "assets/drivers/hero/colapinto.webp" },
  "Fernando Alonso": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "assets/drivers/card/alonso.webp", headshot: "assets/drivers/headshot/alonso.webp", heroImg: "assets/drivers/hero/alonso.webp" },
  "Lance Stroll": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "assets/drivers/card/stroll.webp", headshot: "assets/drivers/headshot/stroll.webp", heroImg: "assets/drivers/hero/stroll.webp" },
  "Sergio Pérez": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "assets/drivers/card/perez.webp", headshot: "assets/drivers/headshot/perez.webp", heroImg: "assets/drivers/hero/perez.webp" },
  "Valtteri Bottas": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "assets/drivers/card/bottas.webp", headshot: "assets/drivers/headshot/bottas.webp", heroImg: "assets/drivers/hero/bottas.webp" }
};

const DRIVERS = Object.keys(DRIVER_INFO);

const SCORING_RULES = {
  EXACT_POS: 2,        
  FASTEST_LAP: 1,      
  IN_TOP4_WRONG_POS: 0 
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
  "Arvid Lindblad": "45",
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

// ข้อมูลเจาะลึกทีมผู้ผลิตทั้ง 11 ทีม ฤดูกาล 2026 (สำหรับหน้า Constructor Detail Modal สไตล์ BoxBox)
const TEAM_DETAILS_2026 = {
  "Mercedes": {
    chassis: "F1 W17",
    powerUnit: "Mercedes",
    principal: "Toto Wolff",
    firstEntry: "1954 French Grand Prix",
    wccTitles: "08",
    wdcTitles: "09",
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
