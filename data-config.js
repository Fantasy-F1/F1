// =========================================================
// 1. DATA CONFIGURATION (ข้อมูลทีม นักแข่ง และกติกาคะแนน)
// =========================================================

// ==========================================
// 📸 ภาพปกปฏิทินสำหรับแต่ละสนาม (Background Cover)
// ==========================================
const SCHEDULE_COVER_IMAGES = {
  // อิงลำดับ RaceID จาก Google Sheets ของคุณ
  "R01-MAIN": "https://lh3.googleusercontent.com/d/1rV9E-6RNj9IoZ-BGXNxwTIz7G5-ZSiE2", // AUSTRALIA
  "R02-MAIN": "https://lh3.googleusercontent.com/d/1CEhrJeLVHL5r19hTzQpTbLAdK-IZ9emR", // CHINA
  "R03-MAIN": "https://lh3.googleusercontent.com/d/17FP6cCL16JmgEtb3UjXOMB75HNbx6d0Q", // JAPAN
  "R04-MAIN": "https://lh3.googleusercontent.com/d/1yUUV7f7LbYnj3beIQr1bezlFsjzAWXZD", // USA Miami
  "R05-MAIN": "https://lh3.googleusercontent.com/d/1KVvue3DSDfvVluD8AofEUsJluWj9vGrA", // Canada
  "R06-MAIN": "https://lh3.googleusercontent.com/d/1EUvmsOFeAi3EI6V403GKpsnLTGJBpZQ3", // Monaco
  "R07-MAIN": "https://lh3.googleusercontent.com/d/1hy_cCR9CBZXu-hwc_6Sm05Ui9Kw9AlRn", // Barcelona
  "R08-MAIN": "https://lh3.googleusercontent.com/d/13A2QvDllEhd74dl3W-dOL6z0Fww-XIvx", // Austria
  "R09-MAIN": "https://lh3.googleusercontent.com/d/1hR6tuikpILiuBE1-NOF9aoeIKWDE62_Y", // Great Britain
  "R10-MAIN": "https://lh3.googleusercontent.com/d/1iGG1rMiKag10cclWicW3DUgW3n5aWT4j", // Belgium
  "R11-MAIN": "https://lh3.googleusercontent.com/d/1zxXvdWaLGsLy9Kr5pptDg4E3IPXtuIPQ", // Hungary
  "R12-MAIN": "https://lh3.googleusercontent.com/d/1fOsEoI9G5XpLA4T-uAbp04UNtfHMd2UD", // Netherlands
  "R13-MAIN": "https://lh3.googleusercontent.com/d/1EFi-1SEDjDYRb5suFYCoU0m7UEw_o-T4", // Italy
  "R14-MAIN": "https://lh3.googleusercontent.com/d/1hy_cCR9CBZXu-hwc_6Sm05Ui9Kw9AlRn", // Spain Madrid
  "R15-MAIN": "https://lh3.googleusercontent.com/d/1N1eDglnCb1YuVSP6-mlYewBvNGKnJFau", // Azerbaijan
  "R16-MAIN": "https://lh3.googleusercontent.com/d/1yCWO_xBlN0p2iPsOnwndvaUTJHzKZrp8", // BAHRAIN
  "R17-MAIN": "https://lh3.googleusercontent.com/d/1rN_KqhZnR0xJi-zD4Dz7dswo65v2B3u9", // Singapore
  "R18-MAIN": "https://lh3.googleusercontent.com/d/1O-7jaPOGIBNpGbL9NmRXa36oEc0Bt7mN", // UNITED STATES Austin
  "R19-MAIN": "https://lh3.googleusercontent.com/d/1ksox5ROYDvLGT2UcFrzfIvhvff1RfDJt", // MEXICO
  "R20-MAIN": "https://lh3.googleusercontent.com/d/1xY9MU5UT5wWRRc42z1mRCSXSrr4FD06I", // Brazil
  "R21-MAIN": "https://lh3.googleusercontent.com/d/17NpVXuRm9Es736Itrdk2GHR8nyfpSGPR", // LAS VEGAS
  "R22-MAIN": "https://lh3.googleusercontent.com/d/1ovPeYW1UqNsoozYyeVWwInl4UJ1lqdo2", // Qatar
  "R23-MAIN": "https://lh3.googleusercontent.com/d/1H4zW7SMWIYoETr2ODcZvA8JfcxJaWxbt"  // ABU DHABI
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดงบน "การ์ดด้านหน้า"
// ==========================================
const CARD_TRACK_IMAGES = {
  // อิงลำดับ RaceID จาก Google Sheets ของคุณ
  "R01-MAIN": "https://lh3.googleusercontent.com/d/1nZ3aAaJlxv0_nINUynI6rZxqCryTo8KT", // AUSTRALIA
  "R02-MAIN": "https://lh3.googleusercontent.com/d/1mtfBQ5suSiQwSsVaWV4FH2uUcAt1Ztvr", // CHINA
  "R03-MAIN": "https://lh3.googleusercontent.com/d/197Ewf6dTKJwz_kiUcmQFjtgJKUNWA9vx", // JAPAN
  "R04-MAIN": "https://lh3.googleusercontent.com/d/1mvfgthczHMRAXIMqZgc6X1R07lilG3BJ", // USA Miami
  "R05-MAIN": "https://lh3.googleusercontent.com/d/1ZqVELyCA9toegeAKunyppcOW5aUGuR3B", // Canada
  "R06-MAIN": "https://lh3.googleusercontent.com/d/1J1hqxL2AQ7NUF4H-RtFrMXv2SRPOx3h4", // Monaco
  "R07-MAIN": "https://lh3.googleusercontent.com/d/1_1l18JbX5U-MRzxDbom3f_ufdq9sMcC2", // Barcelona
  "R08-MAIN": "https://lh3.googleusercontent.com/d/1MyQeNA1b7Vrn0y_wUuxh7iaap1LSuFYg", // Austria
  "R09-MAIN": "https://lh3.googleusercontent.com/d/1aM4AR0G9-ybriMEmSwcazlxmakOER1cs", // Great Britain
  "R10-MAIN": "https://lh3.googleusercontent.com/d/1yH_kzK6L-8-ojCKNJ1-ybsDFONy7Ske9", // Belgium
  "R11-MAIN": "https://lh3.googleusercontent.com/d/1sy5x66miShEbCe7VGc5wHOdOa1qgGTUw", // Hungary
  "R12-MAIN": "https://lh3.googleusercontent.com/d/1xgsDUE-8Y-pPQEcdrx2LS4vBY8r5jnKQ", // Netherlands
  "R13-MAIN": "https://lh3.googleusercontent.com/d/1ALz9_A-BZkymsxcE49K76XWd9qMNCmqf", // Italy
  "R14-MAIN": "https://lh3.googleusercontent.com/d/1gVq8ZdgKnq--cr_U24cqKZmUPF8yPsHX", // Spain Madrid
  "R15-MAIN": "https://lh3.googleusercontent.com/d/1U4qz-X0hKnnO4sGwXBAV8dy1DwOZBWJB", // Azerbaijan
  "R16-MAIN": "https://lh3.googleusercontent.com/d/10csiBp0vslRLvBYh2e6c6R0du9iRL7Zd", // BAHRAIN
  "R17-MAIN": "https://lh3.googleusercontent.com/d/18VHC56eub4RCqt9E7mw7C2pqY9qYn9uq", // Singapore
  "R18-MAIN": "https://lh3.googleusercontent.com/d/1ECmebbbv02w5AfnGiS6765e05dkz-nDz", // UNITED STATES Austin
  "R19-MAIN": "https://lh3.googleusercontent.com/d/1GrWrCt4W98A3QvU8086vq52DPtVt_Gr2", // MEXICO
  "R20-MAIN": "https://lh3.googleusercontent.com/d/10wnKjXZyoM-oPriG9I4YSlRrCpXK-9cI", // Brazil
  "R21-MAIN": "https://lh3.googleusercontent.com/d/1qm7H-xpDXVs5k02DgVC8C3sXAaASPetB", // LAS VEGAS
  "R22-MAIN": "https://lh3.googleusercontent.com/d/13mXHCXp9N8ZMNrjmfMGv8qIm8OFmdrw5", // Qatar
  "R23-MAIN": "https://lh3.googleusercontent.com/d/18olKr6DY9nGi0Xk56PL1ajym4wgmYvps"  // ABU DHABI
};

// ==========================================
// 🏎️ ภาพผังสนามสำหรับแสดง "ด้านใน (Modal)"
// ==========================================
const MODAL_TRACK_IMAGES = {
  "R01-MAIN": "https://lh3.googleusercontent.com/d/1nuvwxedBwrQEy5qLApMn0KPpGyqZAI0e", // AUSTRALIA
  "R02-MAIN": "https://lh3.googleusercontent.com/d/1h9xP9-DWa0z2XvkSVdwIp2vmK3aoLz-l", // CHINA
  "R03-MAIN": "https://lh3.googleusercontent.com/d/1YCC3rTwKyni2hCfKEphrVainov1yhSZw", // JAPAN
  "R04-MAIN": "https://lh3.googleusercontent.com/d/1AiBwQokqqaiglv1RZIejV4BTdU2UEjG4", // USA Miami
  "R05-MAIN": "https://lh3.googleusercontent.com/d/1_MV_BRfyIlcE-LMqQQxQoR91XywMegW6", // Canada
  "R06-MAIN": "https://lh3.googleusercontent.com/d/1AiBwQokqqaiglv1RZIejV4BTdU2UEjG4", // Monaco
  "R07-MAIN": "https://lh3.googleusercontent.com/d/1-336BGJUrkbb8jQpI96Yojz0VOzMwU8M", // Barcelona
  "R08-MAIN": "https://lh3.googleusercontent.com/d/1Wsxy8jxxPmSLz096qFt7j91Yudoi9ApO", // Austria
  "R09-MAIN": "https://lh3.googleusercontent.com/d/1KBVXTk3KcTWE0MGTP8xAJCJmwR-F3gRD", // Great Britain
  "R10-MAIN": "https://lh3.googleusercontent.com/d/1_OBjsUse0GW5XFAVkemmA-DHdrvgvCag", // Belgium
  "R11-MAIN": "https://lh3.googleusercontent.com/d/1F9c1zGTaLJImzn0KK3LeAxdF0TyCz_Cf", // Hungary
  "R12-MAIN": "https://lh3.googleusercontent.com/d/1S2mEJ4R3Q_RHNWvIGd3TFxWGFWYWzMQI", // Netherlands
  "R13-MAIN": "https://lh3.googleusercontent.com/d/1FuhyH3JMTngzoLmBzoYuQzimi9rQin9E", // Italy
  "R14-MAIN": "https://lh3.googleusercontent.com/d/1HTwxfGYojhA2nZIPPKs8OudXvG4UovXZ", // Spain Madrid
  "R15-MAIN": "https://lh3.googleusercontent.com/d/1j0IcSIsaJh9wj89Wjv6UN8_k2R49P8N6", // Azerbaijan
  "R16-MAIN": "https://lh3.googleusercontent.com/d/1C_2Idv5G4c9QzUdECt3RLezjaGt_avaO", // BAHRAIN
  "R17-MAIN": "https://lh3.googleusercontent.com/d/1ALH8KMUVfSdJ1Ug4kLwiEa8zgoV_6_wj", // Singapore
  "R18-MAIN": "https://lh3.googleusercontent.com/d/1ApDpCmPPOssIOFDwvGwar2iAVo9izxwG", // UNITED STATES Austin
  "R19-MAIN": "https://lh3.googleusercontent.com/d/1bWX0Uub2Gv2AXRdaxjpbI9lkbXYXqKU_", // MEXICO
  "R20-MAIN": "https://lh3.googleusercontent.com/d/1OiwSV3TUPnZD-7jxH0q_6FMfOaqXHbSU", // Brazil
  "R21-MAIN": "https://lh3.googleusercontent.com/d/1xt_NJ0t8ZLIQ6wsWl6vzYH0ypvftYqFY", // LAS VEGAS
  "R22-MAIN": "https://lh3.googleusercontent.com/d/1mOybYL49b_UVECVvHz1flrb0TV-xRS-b", // Qatar
  "R23-MAIN": "https://lh3.googleusercontent.com/d/1m_gqNn6wlGf4El-QpWuUgxGo6CSBFrw9"  // ABU DHABI
};

// =========================================================

const TEAM_LOGOS = { 
  "Ferrari": "https://lh3.googleusercontent.com/d/1vSyLK4voiZIq9-ctG7X5aAkdPezha1xu", 
  "Red Bull Racing": "https://lh3.googleusercontent.com/d/1pM-9Vo3HyaA-ZL5bjavA0D9nNYoClRAv", 
  "McLaren": "https://lh3.googleusercontent.com/d/1EhsPjx5G3tVpXROG9x5Eos7xYXTIUKMf", 
  "Mercedes": "https://lh3.googleusercontent.com/d/1i-5H1bNHXpX3Jt7ZciAP3gmV5QjtAwlF", 
  "Aston Martin": "https://lh3.googleusercontent.com/d/1smqEEy8i7d1AbQmqVXR68hD1qP0Qwx1p", 
  "Alpine": "https://lh3.googleusercontent.com/d/1CAPj3vwXe7cWOuxBPhOX-ciiJ8FlGqFG", 
  "Williams": "https://lh3.googleusercontent.com/d/18mn901TW_w5SW4Fg5Ke0WBKgxyt-5ICN", 
  "VCARB": "https://lh3.googleusercontent.com/d/1AfEAprJx9b4ivULrg41CCYiVUnBi6ps2", 
  "Audi": "https://lh3.googleusercontent.com/d/1w0dvPdMVK2b09liK6G-XEt2LXu6S-Mt0", 
  "Sauber": "https://lh3.googleusercontent.com/d/1w0dvPdMVK2b09liK6G-XEt2LXu6S-Mt0", 
  "Haas": "https://lh3.googleusercontent.com/d/1i7aUDygqHB5Qf0ySyWIUSzy0F-YW8jHz", 
  "Cadilac": "https://lh3.googleusercontent.com/d/1GIArchbZm5K7bmSNfpkGNi8bHae5G1w0",
  "Cadillac": "https://lh3.googleusercontent.com/d/1GIArchbZm5K7bmSNfpkGNi8bHae5G1w0"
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
  "Ferrari": "https://lh3.googleusercontent.com/d/16fGNY2kTdnXIoDRjzkXmpbZwOn27xAAR",
  "Red Bull Racing": "https://lh3.googleusercontent.com/d/1MUwr4Pi3TbBAKIYefrPpVcmfqdqfe-OW",
  "McLaren": "https://lh3.googleusercontent.com/d/1ZFP_jPxbzfRLknkRWj_GhEHRbkBK-l6g",
  "Mercedes": "https://lh3.googleusercontent.com/d/1y_4syJ21I8PbkQ5-O8VCnkKfNMO8_t0d",
  "Aston Martin": "https://lh3.googleusercontent.com/d/17A9qzj-jYzgwDwxZxsUyhj3aZZr9XHSn",
  "Alpine": "https://lh3.googleusercontent.com/d/1VB8NbkZMwYaQpXAskv98bSpaZ97zRR3b",
  "Williams": "https://lh3.googleusercontent.com/d/1CyrgK3KDX9C__EYuUwr9o5Qj-_LRnaQh",
  "VCARB": "https://lh3.googleusercontent.com/d/11EsP5GQrWqpBv68QWc3UPahhHuWydoMX",
  "Audi": "https://lh3.googleusercontent.com/d/1lqDE-G4e6rTrFXybJi2BH2NwBrWUm8X3",
  "Sauber": "https://lh3.googleusercontent.com/d/1lqDE-G4e6rTrFXybJi2BH2NwBrWUm8X3",
  "Haas": "https://lh3.googleusercontent.com/d/1dNjNrpTi-BznASYs9cRjjQmnILOdfhxK",
  "Cadilac": "https://lh3.googleusercontent.com/d/109l7yKIfGsfABg0R5sSh35yu3aq2DAwq",
  "Cadillac": "https://lh3.googleusercontent.com/d/109l7yKIfGsfABg0R5sSh35yu3aq2DAwq"
};

const DEFAULT_DRIVER_IMG = "https://cdn-icons-png.flaticon.com/512/1995/1995470.png";

const STANDINGS_TEAM_LOGOS = {
  "Ferrari": "https://lh3.googleusercontent.com/d/1vSyLK4voiZIq9-ctG7X5aAkdPezha1xu",
  "Red Bull Racing": "https://lh3.googleusercontent.com/d/1KC9EYSP6cPPF6ql5IJAsFV5o4ijtbUzb",
  "McLaren": "https://lh3.googleusercontent.com/d/1EhsPjx5G3tVpXROG9x5Eos7xYXTIUKMf",
  "Mercedes": "https://lh3.googleusercontent.com/d/1i-5H1bNHXpX3Jt7ZciAP3gmV5QjtAwlF",
  "Aston Martin": "https://lh3.googleusercontent.com/d/1RGvvMhVcr0mT9YhAxp7eazZeiLK5QxRD",
  "Alpine": "https://lh3.googleusercontent.com/d/1ZVcZBEVtLjtKeO6C8WPS40RKixY_AUtQ",
  "Williams": "https://lh3.googleusercontent.com/d/18mn901TW_w5SW4Fg5Ke0WBKgxyt-5ICN",
  "VCARB": "https://lh3.googleusercontent.com/d/1dkHpDK-mSffLW2KeYQLM2QrhT-l_sCM8",
  "Audi": "https://lh3.googleusercontent.com/d/1w0dvPdMVK2b09liK6G-XEt2LXu6S-Mt0",
  "Haas": "https://lh3.googleusercontent.com/d/1i7aUDygqHB5Qf0ySyWIUSzy0F-YW8jHz",
  "Cadillac": "https://lh3.googleusercontent.com/d/1GIArchbZm5K7bmSNfpkGNi8bHae5G1w0"
};

const DRIVER_INFO = {
  "Kimi Antonelli": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "https://lh3.googleusercontent.com/d/1XueMkRyOLH6YggOKxiU__FNxc1oxOhO7", headshot: "https://lh3.googleusercontent.com/d/1JPd4IiYhF5Wf_Ul75iPhe9zPw2v8teQN", heroImg: "https://lh3.googleusercontent.com/d/1dKERjETzZSFLhakj4cmzZeD6WOgPuhwO" },
  "George Russell": { team: "Mercedes", standingsTeam: "Mercedes", color: "#27f4d2", img: "https://lh3.googleusercontent.com/d/1wineMhWS2aqA68eErrDxvikfopeorSKD", headshot: "https://lh3.googleusercontent.com/d/1cogOB1tyuiXSx7wzLIopjEDy9OGOqai-", heroImg: "https://lh3.googleusercontent.com/d/1R3IjHuehC_264CDtbzUywssGBrHKPK3G" },
  "Max Verstappen": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "https://lh3.googleusercontent.com/d/1FIH6Hjzdr9KKxf5yYYgpFJzX2GJmp5MZ", headshot: "https://lh3.googleusercontent.com/d/1XUMoxEkMqVjcgkZJ_WICLlGzx4xD-Ti_", heroImg: "https://lh3.googleusercontent.com/d/1-tsRMoe1eihITe-pXCuRHXnCAxo55zEp" },
  "Isack Hadjar": { team: "Red Bull Racing", standingsTeam: "Red Bull Racing", color: "#3671c6", img: "https://lh3.googleusercontent.com/d/1eR94vK-62qi7bDucBnuvHNicUcve06SA", headshot: "https://lh3.googleusercontent.com/d/1O8gJ_jYfKRjeksWwkk-70XaXelhucVzb", heroImg: "https://lh3.googleusercontent.com/d/11RBSUH6UEx5Fvs07dRjljcbK-pbnCMfq" },
  "Lando Norris": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "https://lh3.googleusercontent.com/d/15gZwBnLjfhkbT2jwoXq0oe53DoinzLUR", headshot: "https://lh3.googleusercontent.com/d/1V-8HQn6Pfv2-V8MOi3X1ncN3eS_sGfPX", heroImg: "https://lh3.googleusercontent.com/d/1Jbg5gZKDThWZ7TFJp-ijprvA7Kd2h-uM" },
  "Oscar Piastri": { team: "McLaren", standingsTeam: "McLaren", color: "#ff8000", img: "https://lh3.googleusercontent.com/d/1LZaV4wfjgXtaN35WgxwuzZiE2HdCfFbs", headshot: "https://lh3.googleusercontent.com/d/1WvMxJEp2wRPz2ZulvHOdQ2k7QW4Gm0Yj", heroImg: "https://lh3.googleusercontent.com/d/1GQfzuK0gZg0-UbYaO_vMzfoBjM2Bqs15" },
  "Lewis Hamilton": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "https://lh3.googleusercontent.com/d/1lZb4XYfCoxHyZnaqkaUoUbET1z8W6pKz", headshot: "https://lh3.googleusercontent.com/d/1f9OyBz8nBeNPuaF1KLdrGlUuUybiHFNx", heroImg: "https://lh3.googleusercontent.com/d/1P0QBsx7Hg13q9R9-PmDD2qAKvQOWvi_T" },
  "Charles Leclerc": { team: "Ferrari", standingsTeam: "Ferrari", color: "#e10600", img: "https://lh3.googleusercontent.com/d/1E1xYy5TP1ei7CqBNFsU-MI0Evr3w2sK4", headshot: "https://lh3.googleusercontent.com/d/1hynvMyKMqqBkGqq96sCTj0yPx_3nAJd7", heroImg: "https://lh3.googleusercontent.com/d/1XynL1bRZfH1rUvs8Zdvh2QGoD7tnrK_b" },
  "Liam Lawson": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "https://lh3.googleusercontent.com/d/11RZ7qdc_blnLI4QmWTFOq2b-ontSKjnR", headshot: "https://lh3.googleusercontent.com/d/1exC0YVYungiAqMJ0AnCP9d1XeWkIsgXl", heroImg: "https://lh3.googleusercontent.com/d/1h1lSoOzyEFjpI4DR1ikTDzlfGS7BgXxE" },
  "Arvid Lindblad": { team: "VCARB", standingsTeam: "VCARB", color: "#6692ff", img: "https://lh3.googleusercontent.com/d/1SMM0ioYV1iuDY3IdjeILDHcyrz585RLx", headshot: "https://lh3.googleusercontent.com/d/1SNOnd7pux2M-jB4-puulcXwpZbh3vxew", heroImg: "https://lh3.googleusercontent.com/d/12lCnI-6KXN-CJpGpKPoCqvXz9xfoZD2F" },
  "Nico Hülkenberg": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "https://lh3.googleusercontent.com/d/1gAGhigxnQpFXRJzmomddT1pdQgxrflJO", headshot: "https://lh3.googleusercontent.com/d/1gilFs7cWCw4gZNILUPwqCnYZ-ZA1dQuJ", heroImg: "https://lh3.googleusercontent.com/d/1mQ177Wz0RU_5HsgiDlOcpy8-JxQt3six" },
  "Gabriel Bortoleto": { team: "Audi", standingsTeam: "Audi", color: "#f50537", img: "https://lh3.googleusercontent.com/d/1rQQ2uxUgKw1YMqLFndjIAhNHvbTC31qI", headshot: "https://lh3.googleusercontent.com/d/1jlp92jslcQEXfc5XivFmjAZMY7iKC4ju", heroImg: "https://lh3.googleusercontent.com/d/1ndGFTgpIZ931uV6j78OAZsf7upT643cX" },
  "Oliver Bearman": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "https://lh3.googleusercontent.com/d/1y32Nd5CGiQQL9LVXW2Yyg-uBGCdE62QL", headshot: "https://lh3.googleusercontent.com/d/1dFbFnhW82fxap4gYVWsExd6xZmo-axmk", heroImg: "https://lh3.googleusercontent.com/d/1Nq5z0CMausrZ-VJHJP9XA61yUN43RbCb" },
  "Rafael Camara": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "https://lh3.googleusercontent.com/d/1V_tgQkX8TLaaqXobymBMYuPRWPsamO0y", headshot: "https://lh3.googleusercontent.com/d/1V_tgQkX8TLaaqXobymBMYuPRWPsamO0y", heroImg: "https://lh3.googleusercontent.com/d/1V_tgQkX8TLaaqXobymBMYuPRWPsamO0y" },
  "Esteban Ocon": { team: "Haas", standingsTeam: "Haas", color: "#ffffff", img: "https://lh3.googleusercontent.com/d/1dIYK5u651tz4uFLXElJY7RijV4EKRBGd", headshot: "https://lh3.googleusercontent.com/d/1G0ZXdtwaFsl7YB2abkFPbtFS7YTJ2R44", heroImg: "https://lh3.googleusercontent.com/d/1LXZ6XDRHnsJEEK7aKg9Ncn1rhA_rGNl2" },
  "Carlos Sainz": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "https://lh3.googleusercontent.com/d/1xpTy6YAwaPPA1NOHQdg3SttuEi0T1TsW", headshot: "https://lh3.googleusercontent.com/d/11OnFZVfgKQuIn-iiTOy8gn84ef8HEcP2", heroImg: "https://lh3.googleusercontent.com/d/1vEsxSNqjrYvDDgalFc3YtZRihvpTgpRG" },
  "Alexander Albon": { team: "Williams", standingsTeam: "Williams", color: "#005aff", img: "https://lh3.googleusercontent.com/d/1LnzHzqrhNAL1l3w7mVtr-iKTD4Rk06gw", headshot: "https://lh3.googleusercontent.com/d/11hihz-EOy8lWhLeYC0_1gJ8MZfRHiyHa", heroImg: "https://lh3.googleusercontent.com/d/1CC1xjveZMt54RbRJbkV0j55iocgxOu9B" },
  "Pierre Gasly": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "https://lh3.googleusercontent.com/d/1maqM4IhIgFkmRQ_KelrWPQraNPO_qu5_", headshot: "https://lh3.googleusercontent.com/d/15agHTWnibHBmPgyoyodzfEFc4xbBFA7r", heroImg: "https://lh3.googleusercontent.com/d/1uj5_6tXWotXE-iHOyrrLNBE1MUI6chgj" },
  "Franco Colapinto": { team: "Alpine", standingsTeam: "Alpine", color: "#ff87bc", img: "https://lh3.googleusercontent.com/d/1Fnl0mVNwXZZC41s0SQU9AqAwQkD1f198", headshot: "https://lh3.googleusercontent.com/d/1HixFZqNBYmS933gXxneOInA-Be9daQ1K", heroImg: "https://lh3.googleusercontent.com/d/1dyZ48r-NWXrpqgp3ZLnLIHIMbQmx_k1b" },
  "Fernando Alonso": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "https://lh3.googleusercontent.com/d/1b9pCYfexGdOmo8fLfDTiH4spH5lXJrLU", headshot: "https://lh3.googleusercontent.com/d/1s551SXjYkq2g0E2OWCN5TyUGq_-PPc-L", heroImg: "https://lh3.googleusercontent.com/d/156c1C-IqkFp5Szx5l91BbqYVFcQJRbo-" },
  "Lance Stroll": { team: "Aston Martin", standingsTeam: "Aston Martin", color: "#229971", img: "https://lh3.googleusercontent.com/d/1VCHnoTG4I8LiJL6AxBMnsXGJU4jpLbAi", headshot: "https://lh3.googleusercontent.com/d/1cIob029sx-tSOm9IGLFWwzc0sqzHxOrB", heroImg: "https://lh3.googleusercontent.com/d/1Yvth9xx_ssAZFdPJR_mZO6oMK649GxGi" },
  "Sergio Pérez": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "https://lh3.googleusercontent.com/d/1DAVP6b75_8Y0v4LEfCKnXlNxnKhOgHBh", headshot: "https://lh3.googleusercontent.com/d/1U14btMCB4fF9UamzLjbGUHmFCfs-3jSp", heroImg: "https://lh3.googleusercontent.com/d/1ontnpE4NHtSNGRuDpWIcQTLcAVdT8ZZK" },
  "Valtteri Bottas": { team: "Cadillac", standingsTeam: "Cadillac", color: "#ffd700", img: "https://lh3.googleusercontent.com/d/1j_esvm_OfYqmfPB4lsKvbfPZUMO3FvCq", headshot: "https://lh3.googleusercontent.com/d/106vLZiJ1hTJ1bc8wWOqTAYVB4D4RT7jk", heroImg: "https://lh3.googleusercontent.com/d/1HgGyl9w7xR-z9YU4NnmEqh9k1vqnxPDO" }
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
  "Ferrari": "assets/cars-topdown/ferrari.png",
  "Red Bull Racing": "assets/cars-topdown/redbull.png",
  "McLaren": "assets/cars-topdown/mclaren.png",
  "Mercedes": "assets/cars-topdown/mercedes.png",
  "Aston Martin": "assets/cars-topdown/astonmartin.png",
  "Alpine": "assets/cars-topdown/alpine.png",
  "Williams": "assets/cars-topdown/williams.png",
  "VCARB": "assets/cars-topdown/vcarb.png",
  "Audi": "assets/cars-topdown/audi.png",
  "Sauber": "assets/cars-topdown/audi.png",
  "Haas": "assets/cars-topdown/haas.png",
  "Cadilac": "assets/cars-topdown/cadillac.png",
  "Cadillac": "assets/cars-topdown/cadillac.png"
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
