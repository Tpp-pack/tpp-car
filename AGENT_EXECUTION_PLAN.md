# AGENT_EXECUTION_PLAN.md — TPP Car Booking System (`tpp-car`)

## 0. Project Context & Strict Guardrails
- **System Name:** ระบบจองรถยนต์ส่วนกลาง (TPP Car Booking) — บริษัท ไทยบรรจุภัณฑ์และการพิมพ์ จำกัด (มหาชน)
- **Local Workspace:** `D:\project\tpp-car`
- **GitHub Repository:** `https://github.com/Tpp-pack/tpp-car`
- **Production URL:** `https://tpp-pack.github.io/tpp-car/`
- **Tech Stack:** React 19 + Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Lucide React + `@supabase/supabase-js`
- **Typography & UI:** Thai-first corporate interface using `Noto Sans Thai` and `Sarabun`, clean responsive layout (mobile + desktop).

### Database Safety Rules (Shared `tppmsg` Supabase Project)
1. **ZERO-TOUCH ON EXISTING TABLES:** Never drop, alter, truncate, or modify any existing tables from `tpp-messenger` (`stops`, `routes`, `messengers`, `departments`, `app_settings`, etc.).
2. **STRICT `car_` PREFIX:** Only create and write to `public.car_vehicles` and `public.car_bookings`.
3. **READ-ONLY SHARED TABLES:**
   - Read department options from `public.departments` (handle flexible column names: `name`, `department_name`, or `title`; fallback to hardcoded Thai company departments if empty/inaccessible).
   - Read `admin_pin`, `telegram_bot_token`, `car_telegram_chat_id`, and `telegram_chat_id` from `public.app_settings` (support both key-value rows `{ key, value }` and single-row columns, with `.env` fallback).

---

## Phase 1: Project Initialization & GitHub Pages Configuration
**Objective:** Scaffold the Vite + React + TypeScript + Tailwind v4 project configured for subpath deployment (`/tpp-car/`).

1. **Initialize Project:**
   - Create Vite React-TS app in `D:\project\tpp-car` if not already initialized.
   - Install runtime packages: `npm install @supabase/supabase-js lucide-react`
   - Install dev packages: `npm install -D @tailwindcss/vite tailwindcss gh-pages`
2. **Configure Tailwind CSS v4 & Fonts:**
   - Update `index.html`: set `<html lang="th">`, `<title>ระบบจองรถยนต์ส่วนกลาง | TPP Car</title>`, and import Google Fonts `Noto Sans Thai` (weights 400, 500, 600, 700) and `Sarabun`.
   - Update `src/index.css`: add `@import "tailwindcss";` and set `font-family: 'Noto Sans Thai', 'Sarabun', sans-serif;`.
3. **Configure Vite & Package Scripts:**
   - Update `vite.config.ts`:
     - Add `@tailwindcss/vite` plugin.
     - Set `base: '/tpp-car/'`.
     - Configure `build.rollupOptions.output.manualChunks` to separate `react-vendor` (`react`, `react-dom`) and `supabase-vendor` (`@supabase/supabase-js`).
   - Update `package.json`:
     - Add `"homepage": "https://tpp-pack.github.io/tpp-car"`.
     - Add `"predeploy": "npm run build"` and `"deploy": "gh-pages -d dist"`.
4. **Environment Template:**
   - Create `.env.example` with:
     ```env
     VITE_SUPABASE_URL=
     VITE_SUPABASE_ANON_KEY=
     VITE_ADMIN_PIN=1234
     VITE_TELEGRAM_BOT_TOKEN=
     VITE_TELEGRAM_CHAT_ID=
     ```
   - Ensure `.env` is listed in `.gitignore`.

---

## Phase 2: Database Layer, Types & Shared Settings Service
**Objective:** Set up TypeScript models, Supabase client, and safe readers for shared `tppmsg` tables.

1. **SQL Migration File (`supabase/schema.sql`):**
   - Ensure `supabase/schema.sql` contains `btree_gist` extension, `car_vehicles`, `car_bookings` with `EXCLUDE USING gist` constraint (`prevent_overlapping_car_bookings`), `updated_at` triggers, permissive RLS policies for PIN-based access, Realtime publication registration, and 2 default vehicles.
2. **TypeScript Interfaces (`src/types/database.ts`):**
   - `VehicleType`: `'sedan' | 'pickup' | 'van' | 'motorcycle'`
   - `VehicleStatus`: `'available' | 'maintenance'`
   - `DriverType`: `'self' | 'driver'`
   - `BookingStatus`: `'pending' | 'confirmed' | 'completed' | 'cancelled'`
   - `FuelLevel`: `'E' | '1/4' | '1/2' | '3/4' | 'F'`
   - `CarVehicle` & `CarBooking` interfaces matching all SQL columns, plus joined type `CarBookingWithVehicle`.
3. **Supabase Client (`src/lib/supabase.ts`):**
   - Initialize `createClient` using `import.meta.env.VITE_SUPABASE_URL` and `import.meta.env.VITE_SUPABASE_ANON_KEY`.
   - Export `isSupabaseConfigured` boolean so the UI can show a clear setup warning banner instead of crashing if `.env` is missing.
4. **Shared Data Service (`src/lib/sharedData.ts`):**
   - `fetchDepartments()`: queries `departments` table and normalizes names; falls back to `['ฝ่ายบริหาร/ธุรการ', 'ฝ่ายบัญชี/การเงิน', 'ฝ่ายขาย/การตลาด', 'ฝ่ายผลิต', 'ฝ่ายควบคุมคุณภาพ (QC/QA)', 'ฝ่ายคลังสินค้า/จัดส่ง', 'ฝ่ายวิศวกรรม/ซ่อมบำรุง', 'ฝ่ายเทคโนโลยีสารสนเทศ (IT)', 'ฝ่ายทรัพยากรบุคคล (HR)']`.
   - `fetchAppSettings()`: reads `admin_pin`, `telegram_bot_token`, and `car_telegram_chat_id` (falling back to `telegram_chat_id` or `VITE_*` env vars).

---

## Phase 3: Employee Dashboard — Live Vehicle Cards & Monthly Calendar
**Objective:** Build the main user-facing screen with real-time updates across devices.

1. **Header Navigation (`src/components/Navbar.tsx`):**
   - Left: Car icon badge + Title `TPP Car Booking` + Subtitle `ระบบจองรถยนต์ส่วนกลาง`.
   - Right: Primary button `+ จองรถ` + compact Gear icon button (`Settings`) to open Admin PIN modal.
2. **Live Vehicle Status Cards (`src/components/VehicleStatusCards.tsx`):**
   - Responsive 2-column grid (`grid-cols-1 md:grid-cols-2`) displaying `car_vehicles`.
   - Real-time status computation comparing `new Date()` against active `car_bookings` (`status IN ('confirmed', 'pending')`):
     - **🔴 ส่งซ่อม / งดให้บริการ (`maintenance`):** Red badge, displays `maintenance_note`, disables booking button.
     - **🟡 กำลังใช้งาน (active trip right now):** Amber badge, displays current `department`, `booker_name`, `destination`, and formatted return date/time (e.g., `กลับ 8 ธ.ค. 17:00 น.`).
     - **🟢 ว่างพร้อมใช้งาน:** Emerald badge, displays `current_odometer` (formatted with commas + `กม.`), vehicle type/seats, and `"จองคันนี้"` button (pre-selects this vehicle in `BookingModal`).
3. **Monthly Calendar & Daily Agenda (`src/components/MonthlyCalendar.tsx`):**
   - Month navigation bar (`< เดือนก่อนหน้า`, `วันนี้`, `เดือนถัดไป >`) with Thai Buddhist Era year (`พ.ศ. 2569`).
   - 7-column calendar grid (`อา. - ส.`) highlighting today and selected date.
   - Render booking bars color-coded using `vehicle.color_code` across single-day and multi-day/overnight date ranges (`start_time` to `end_time`).
   - **Selected Date Detail List:** Below (or beside on desktop) the calendar, list all bookings active on the selected date showing:
     - Vehicle color indicator, name, and plate number.
     - Time range (show full dates if multi-day, e.g., `8 ธ.ค. 08:30 - 9 ธ.ค. 17:00`).
     - Destination, purpose, driver type badge (`ขับเอง` / `ขอคนขับ`), department, booker name, and phone ext.
     - Source badge (`จากระบบแมสเซนเจอร์`) if `source_app === 'tpp-messenger'`.
     - Action button `"จัดการ / คืนรถ"` opening `BookingDetailModal`.
4. **Supabase Realtime Subscription (`src/App.tsx`):**
   - Subscribe to `postgres_changes` (`*`) on `car_vehicles` and `car_bookings` to auto-refresh state immediately on any insert/update/delete.

---

## Phase 4: Self-Service Booking, 4-Digit PIN Keypad & Return Car Flow
**Objective:** Enable frictionless employee booking, PIN-protected edits/cancellations, and trip completion logging.

1. **Reusable 4-Digit PIN Keypad (`src/components/PinKeypad.tsx`):**
   - Clean numeric keypad (`0-9`, Clear, Backspace) with 4 dot indicators (consistent with `tpp-messenger` UX) plus keyboard number input support.
2. **Create / Edit Booking Modal (`src/components/BookingModal.tsx`):**
   - **Fields:**
     - Vehicle selection cards (shows color dot, name, plate number; locks `maintenance` vehicles).
     - Start Date & Start Time + End Date & End Time (supports same-day and multi-day overnight bookings).
     - Destination / Province (`destination`, required).
     - Purpose (`purpose`, required).
     - Driver Type (`driver_type`: radio buttons `ขับเอง` vs `ขอพนักงานขับรถ`).
     - Department (`department` dropdown from `fetchDepartments()`).
     - Booker Name (`booker_name`) & Phone Ext (`phone_ext`).
     - 4-Digit PIN (`pin_code`: 4 numeric digits for editing/cancelling later; hidden when editing an already-verified booking).
   - **Validation & Conflict Handling:**
     - Validate `end_time > start_time`.
     - Run client-side overlap check against existing active bookings for the selected vehicle.
     - Catch PostgreSQL `23P01` (`exclusion_violation`) error on insert/update and show user-friendly Thai alert: `"รถคันนี้ถูกจองในช่วงวันและเวลาดังกล่าวแล้ว กรุณาเลือกเวลาใหม่หรือเลือกรถคันอื่น"`.
3. **Booking Detail, PIN Verification & Return Car Modal (`src/components/BookingDetailModal.tsx`):**
   - Displays full booking details and trip log (if `status === 'completed'`, show start/end odometer, distance driven, fuel level, and return note).
   - **PIN Gate:** Require entering the booking's 4-digit `pin_code` before revealing action buttons:
     - **แก้ไขข้อมูล:** Opens `BookingModal` pre-filled with existing data.
     - **ยกเลิกการจอง:** Confirms and updates `status = 'cancelled'` (immediately frees the calendar slot).
     - **บันทึกคืนรถ (Complete Trip):** Expands compact return form:
       - `end_odometer` (number input, defaults to `vehicle.current_odometer`, validates `>= start_odometer` if set).
       - `fuel_level` quick-select pill buttons: `E` (แดง), `1/4`, `1/2`, `3/4`, `F` (เต็มถัง).
       - `return_note` (optional text input for maintenance issues/scratches).
       - On save: updates `car_bookings` (`status = 'completed'`, `end_odometer`, `fuel_level`, `return_note`) AND updates `car_vehicles.current_odometer = end_odometer`.

---

## Phase 5: Telegram Notification Service
**Objective:** Send real-time formatted Thai notifications to the company Telegram group.

1. **Telegram Helper (`src/lib/telegram.ts`):**
   - `sendCarTelegramNotification(eventType: 'created' | 'updated' | 'cancelled' | 'returned', booking: CarBooking, vehicle: CarVehicle)`
   - Formats clean HTML/Markdown messages with emojis:
     - **จองรถใหม่ (`created`):** Vehicle name + plate, Date/Time range, Destination, Purpose, Driver type (highlight `⚠️ ขอพนักงานขับรถ` if `driver_type === 'driver'`), Department, Booker + Ext.
     - **ยกเลิกการจอง (`cancelled`):** Vehicle, original time range, Booker + Department.
     - **คืนรถเรียบร้อย (`returned`):** Vehicle, Booker, End Odometer (`end_odometer` กม.), Fuel Level (`fuel_level`), and `return_note` (if present).
   - Wrap `fetch` in `try/catch` so missing tokens or network blocks never interrupt the user's booking flow.

---

## Phase 6: PIN-Protected Admin Panel & Excel CSV Export
**Objective:** Give administration staff full fleet control, override capabilities, and usage reporting.

1. **Admin PIN Modal (`src/components/AdminPinModal.tsx`):**
   - Uses `PinKeypad` to verify against `admin_pin` from `app_settings` (fallback `VITE_ADMIN_PIN` or `'1234'`).
2. **Admin Dashboard (`src/components/AdminDashboard.tsx`):**
   - Modal or full-screen drawer with 3 tabs:
   - **Tab 1: รายการจองทั้งหมด (All Bookings):**
     - Search by booker/destination/plate + filter by vehicle and status (`ทั้งหมด`, `ยืนยันแล้ว`, `เสร็จสิ้น`, `ยกเลิกแล้ว`).
     - Admin override buttons: Cancel booking, Mark Completed, or Delete record without requiring user PIN.
   - **Tab 2: จัดการรถยนต์ (Fleet Management):**
     - Edit each vehicle's `name`, `plate_number`, `vehicle_type`, `seats`, `color_code`, `current_odometer`, and `is_messenger_allowed` checkbox.
     - One-click toggle between `available` (พร้อมใช้งาน) and `maintenance` (ส่งซ่อม/งดใช้) with `maintenance_note` input.
     - Button to `+ เพิ่มรถคันใหม่` if the company expands its fleet.
   - **Tab 3: รายงานการใช้รถ (Reports & CSV Export):**
     - Filter by Start Date, End Date, and Vehicle.
     - Summary KPI cards: จำนวนเที่ยวทั้งหมด, ระยะทางรวม (กม. คำนวณจาก `end_odometer - start_odometer`), แยกตามแผนก.
     - **Export CSV Button:** Generates and downloads `tpp-car-report-YYYY-MM-DD.csv` with UTF-8 BOM (`\uFEFF`) so Thai characters display properly in Microsoft Excel.

---

## Phase 7: Build Verification, GitHub Actions CI/CD & Documentation
**Objective:** Verify zero build errors and configure automated deployment to GitHub Pages.

1. **Automated GitHub Pages Workflow (`.github/workflows/deploy.yml`):**
   - Create GitHub Actions workflow triggered on `push` to `main`:
     - Uses `actions/checkout@v4`, `actions/setup-node@v4` (Node 20), `npm ci`, `npm run build` (passing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ADMIN_PIN` from GitHub Secrets), and `actions/deploy-pages@v4`.
2. **Project Documentation (`README.md`):**
   - Document local setup (`npm install`, `.env` configuration, `npm run dev`), Supabase SQL migration instructions (`supabase/schema.sql`), GitHub Secrets setup, and `gh-pages` deployment command (`npm run deploy`).
3. **Final Build & Type Check:**
   - Run `npx tsc --noEmit` and `npm run build`.
   - Fix any TypeScript warnings, unused variables, or CSS issues until build completes cleanly with exit code `0`.