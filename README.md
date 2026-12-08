# ระบบจองรถยนต์ส่วนกลาง (TPP Car Booking System — `tpp-car`)

ระบบจองและบริหารจัดการรถยนต์ส่วนกลางแบบเรียลไทม์ สำหรับ **บริษัท ไทยบรรจุภัณฑ์และการพิมพ์ จำกัด (มหาชน)**
พัฒนาด้วย **React 19 + Vite + TypeScript + Tailwind CSS v4 + Supabase Realtime**

- **GitHub Repository:** `https://github.com/Tpp-dev2559/tpp-car`
- **Production URL:** `https://tpp-dev2559.github.io/tpp-car/`
- **Local Dev URL:** `http://localhost:5175/tpp-car/` (ล็อกพอร์ต `5175` ไม่ให้ชนกับ `tpp-messenger` และ `tpp-meet`)

---

## คุณสมบัติหลัก (Features)

1. **หน้าแดชบอร์ดสถานะรถยนต์เรียลไทม์ (Live Vehicle Status Cards):**
   - แสดงสถานะรถแต่ละคันทันที (`ว่างพร้อมใช้งาน`, `กำลังใช้งาน`, `ส่งซ่อม/งดให้บริการ`) พร้อมอัปเดตข้ามอุปกรณ์อัตโนมัติผ่าน Supabase Realtime
2. **ปฏิทินรายเดือน พ.ศ. และตารางงานรายวัน (Monthly Calendar & Daily Agenda):**
   - รองรับการจองทั้งแบบไป-กลับวันเดียวและค้างคืนข้ามวัน แสดงแถบสีแยกตามรถแต่ละคัน
3. **ระบบจองด้วยตนเอง + รหัส PIN 4 หลัก (Self-Service PIN Flow):**
   - พนักงานจองรถได้ทันทีโดยไม่ต้องสมัครสมาชิก ตั้งรหัส PIN 4 หลักเพื่อใช้แก้ไข ยกเลิก หรือบันทึกเลขไมล์และระดับน้ำมันตอนคืนรถ
   - ป้องกันการจองเวลาซ้อนทับทั้งระดับหน้าเว็บและระดับฐานข้อมูล (`PostgreSQL EXCLUDE USING gist`)
4. **แจ้งเตือนผ่าน Telegram อัตโนมัติ:**
   - ส่งข้อความแจ้งเตือนเข้ากลุ่มบริษัทเมื่อมีการจองใหม่ แก้ไข ยกเลิก หรือคืนรถ (พร้อมไฮไลต์กรณี `⚠️ ขอพนักงานขับรถ`)
5. **ระบบผู้ดูแล (Admin Panel & Excel CSV Export):**
   - ป้องกันด้วยรหัส `Admin PIN` สำหรับจัดการคิวจองทั้งหมด ตั้งค่าสถานะรถซ่อมบำรุง เพิ่มรถคันใหม่ และออกรายงานสรุปเป็นไฟล์ `.CSV` (รองรับภาษาไทยใน Microsoft Excel ด้วย UTF-8 BOM)

---

## กฎความปลอดภัยฐานข้อมูล (Shared `tppmsg` Supabase Project)

- ใช้ฐานข้อมูล Supabase ร่วมกับโปรเจกต์ `tpp-messenger` โดย**ห้ามแก้ไขหรือลบตารางเดิมโดยเด็ดขาด**
- ระบบนี้เขียนข้อมูลเฉพาะตารางที่มี Prefix `car_` เท่านั้น ได้แก่:
  - `public.car_vehicles`
  - `public.car_bookings`
- อ่านข้อมูลแบบ Read-Only จากตาราง `public.departments` (รายชื่อแผนก) และ `public.app_settings` (`admin_pin`, `telegram_bot_token`, `car_telegram_chat_id` / `telegram_chat_id`)

---

## ขั้นตอนการติดตั้งและรันในเครื่อง (Local Setup)

### 1. ติดตั้งแพ็กเกจ
```bash
npm install
```

### 2. เตรียมฐานข้อมูล Supabase (ครั้งแรกครั้งเดียว)
เปิด **Supabase Dashboard > SQL Editor** ของโปรเจกต์ `tppmsg` แล้วคัดลอกคำสั่งทั้งหมดในไฟล์ [`supabase/schema.sql`](./supabase/schema.sql) ไปกด **Run** เพื่อสร้างตาราง `car_vehicles`, `car_bookings`, Constraint ป้องกันจองซ้อน และข้อมูลรถเริ่มต้น 2 คัน

### 3. ตั้งค่าไฟล์ `.env`
คัดลอกจาก `.env.example` เป็น `.env` แล้วระบุค่าดังนี้:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_ADMIN_PIN=1234
VITE_TELEGRAM_BOT_TOKEN=
VITE_TELEGRAM_CHAT_ID=
```

### 4. รันเซิร์ฟเวอร์สำหรับพัฒนา (Port 5175)
```bash
npm run dev
```
เปิดเบราว์เซอร์ไปที่ `http://localhost:5175/tpp-car/`

### 5. ตรวจสอบการ Build Production
```bash
npm run build
```

---

## การ Deploy ขึ้น GitHub Pages

### วิธีที่ 1: อัตโนมัติผ่าน GitHub Actions (แนะนำ)
1. ไปที่ GitHub Repository > **Settings > Pages** เลือก **Source** เป็น **GitHub Actions**
2. ไปที่ **Settings > Secrets and variables > Actions** เพิ่ม Repository Secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_ADMIN_PIN` (เช่น `1234`)
   - `VITE_TELEGRAM_BOT_TOKEN` *(ถ้าไม่ได้เก็บในตาราง `app_settings`)*
   - `VITE_TELEGRAM_CHAT_ID` *(ถ้าไม่ได้เก็บในตาราง `app_settings`)*
3. เมื่อ `git push origin main` ระบบจะ Build และ Deploy ขึ้น `https://tpp-dev2559.github.io/tpp-car/` อัตโนมัติตามไฟล์ `.github/workflows/deploy.yml`

### วิธีที่ 2: Deploy ด้วยคำสั่ง `gh-pages` จากเครื่อง Local
```bash
npm run deploy
```
