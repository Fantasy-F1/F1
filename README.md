# F1

เว็บแอปทายผล F1 ของลีก (GitHub Pages + Google Apps Script)

## โครงสร้างไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | โครงหน้าเว็บทั้งหมด |
| `style.css` | หน้าตา สี ฟอนต์ |
| `data-config.js` | ข้อมูลนักแข่ง ทีม เบอร์รถ โลโก้ รูปสนาม (แก้รายชื่อนักแข่งที่นี่) |
| `api-service.js` | เชื่อมต่อ Google Apps Script, OpenF1, Jolpica |
| `service-worker.js` | แคชไฟล์ให้แอปเปิดได้เร็ว/ออฟไลน์ |

### `js/` โค้ดหน้าจอ แยกตามหน้า

| ไฟล์ | หน้าที่ |
|---|---|
| `js/core.js` | แกนหลัก: เริ่มต้นแอป, สลับแท็บ, โหลดข้อมูล, login/register, ตัวช่วยทั่วไป |
| `js/race-context.js` | ตัวเลือกสนามที่ทุกแท็บใช้ร่วมกัน |
| `js/home.js` | หน้าแรก: สไลด์ Hero, แทร็กนับถอยหลัง, วงแหวนฤดูกาล |
| `js/predict.js` | หน้าทายผล: เลือกนักแข่ง, ช่อง Sprint, นับถอยหลัง, ส่งโพย |
| `js/driver-hero.js` | หน้าต่างโปรไฟล์นักแข่ง, กราฟ Radar, ฟอร์ม 7 สนาม |
| `js/race-center.js` | หน้า Race Center: ข้อมูลสนาม, คลังรูป, telemetry |
| `js/standings.js` | หน้าอันดับ: คะแนนลีก, ตรวจคะแนน, สถิติผู้เล่น, WDC/WCC |
| `js/community.js` | หน้า Community: โพยของทั้งลีก |
| `js/news.js` | ข่าว Paddock |
| `js/radio.js` | Pit Wall Radio (แชท AI) |
| `js/schedule.js` | หน้าตารางแข่งและตารางเวลาสุดสัปดาห์ |
| `js/team-hero.js` | หน้าต่างรายละเอียดทีม |
| `js/admin.js` | แผงแอดมิน: ตั้งค่าสนาม, ตัดคะแนน, ส่งออกรูปโพย |

### `assets/` รูปภาพ (WebP)

| โฟลเดอร์ | รูป |
|---|---|
| `assets/schedule/` | ภาพปกสนามในหน้าตารางแข่ง (`r01-australia.webp` …) |
| `assets/tracks/card/` | ผังสนามบนการ์ด |
| `assets/tracks/modal/` | ผังสนามในหน้าต่างรายละเอียด |
| `assets/teams/logos/`, `logos-standings/` | โลโก้ทีม |
| `assets/teams/cars/` | รูปรถด้านข้าง |
| `assets/cars-topdown/` | รูปรถมุมบน |
| `assets/drivers/card/`, `headshot/`, `hero/` | รูปนักแข่ง 3 แบบ |
| `assets/ui/` | ไอคอนยาง, ภาพปกข่าวเริ่มต้น |

เปลี่ยนรูป: อัปโหลดไฟล์ใหม่ชื่อเดิมทับในโฟลเดอร์ ถ้าใช้ชื่อใหม่ต้องแก้ลิงก์ใน `data-config.js`

### ข้อควรรู้

- ทุกไฟล์ใน `js/` ใช้ตัวแปรและฟังก์ชันร่วมกัน (global) ฟังก์ชันที่อยู่ไฟล์หนึ่งเรียกใช้จากอีกไฟล์ได้
- ลำดับ `<script>` ใน `index.html` สำคัญ: `data-config.js` → `api-service.js` → `js/core.js` → ไฟล์อื่น
- เพิ่มไฟล์ JS ใหม่ ต้องเพิ่มทั้งใน `index.html` และรายการ `APP_SHELL_FILES` ใน `service-worker.js`

## กติกาลีก

- ผู้เล่นส่งโพยที่มีนักแข่งซ้ำกันใน P1–P4 ได้ (เสียคะแนนส่วนนั้นเอง)
