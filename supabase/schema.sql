-- ============================================================================
-- TPP Car Booking System (tpp-car) - Database Schema
-- Shared Supabase Project: tppmsg (Co-existing safely with tpp-messenger)
-- Prefix: car_*
-- ============================================================================

-- 1. เปิดใช้งาน Extension btree_gist สำหรับป้องกันการจองเวลาทับซ้อนระดับฐานข้อมูล
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. ตารางข้อมูลรถยนต์ส่วนกลาง (car_vehicles)
CREATE TABLE IF NOT EXISTS public.car_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                        -- ชื่อรุ่นรถ เช่น "Toyota Hilux Revo (กระบะ)"
  plate_number TEXT NOT NULL UNIQUE,         -- ทะเบียนรถ เช่น "1กข 1234"
  vehicle_type TEXT NOT NULL DEFAULT 'pickup'
    CHECK (vehicle_type IN ('sedan', 'pickup', 'van', 'motorcycle')),
  seats INT NOT NULL DEFAULT 4,
  color_code TEXT NOT NULL DEFAULT '#2563eb', -- สีประจำรถสำหรับแสดงบนปฏิทิน
  current_odometer INT NOT NULL DEFAULT 0,    -- เลขไมล์ล่าสุด (กม.)
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'maintenance')),
  maintenance_note TEXT,                      -- หมายเหตุกรณีปิดซ่อมบำรุง
  is_messenger_allowed BOOLEAN NOT NULL DEFAULT true, -- รองรับให้ tpp-messenger ดึงไปเลือกใช้ส่งของได้
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. ตารางข้อมูลการจองรถยนต์ (car_bookings)
CREATE TABLE IF NOT EXISTS public.car_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.car_vehicles(id) ON DELETE RESTRICT,
  department TEXT NOT NULL,                   -- ชื่อแผนก (ดึงจากตาราง departments เดิมหรือเลือกจากรายการ)
  booker_name TEXT NOT NULL,                  -- ชื่อผู้จอง
  phone_ext TEXT NOT NULL,                    -- เบอร์โทรภายใน / เบอร์ติดต่อ
  pin_code TEXT NOT NULL CHECK (char_length(pin_code) = 4 AND pin_code ~ '^[0-9]{4}$'),
  start_time TIMESTAMPTZ NOT NULL,            -- วัน-เวลาออกเดินทาง
  end_time TIMESTAMPTZ NOT NULL,              -- วัน-เวลากลับ (รองรับทั้งวันเดียวและข้ามวัน)
  destination TEXT NOT NULL,                  -- สถานที่ปลายทาง / จังหวัด
  purpose TEXT NOT NULL,                      -- วัตถุประสงค์การใช้รถ
  driver_type TEXT NOT NULL DEFAULT 'self'
    CHECK (driver_type IN ('self', 'driver')), -- self = ขับเอง, driver = ขอพนักงานขับรถ
  source_app TEXT NOT NULL DEFAULT 'tpp-car'
    CHECK (source_app IN ('tpp-car', 'tpp-messenger')), -- ระบุต้นทางรายการจอง
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  start_odometer INT,                         -- เลขไมล์ก่อนออกเดินทาง
  end_odometer INT,                           -- เลขไมล์ตอนคืนรถ
  fuel_level TEXT CHECK (fuel_level IN ('E', '1/4', '1/2', '3/4', 'F')),
  return_note TEXT,                           -- หมายเหตุตอนคืนรถ (เช่น แจ้งเตือนเช็คระยะ/รอยขีดข่วน)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- ตรวจสอบว่าเวลาคืนรถต้องมากกว่าเวลาออกเดินทางเสมอ
  CONSTRAINT valid_car_booking_time CHECK (end_time > start_time),

  -- ป้องกันการจองรถคันเดียวกันในช่วงเวลาที่คาบเกี่ยวกัน (ไม่นับรายการที่ยกเลิกแล้ว)
  CONSTRAINT prevent_overlapping_car_bookings
    EXCLUDE USING gist (
      vehicle_id WITH =,
      tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (status IN ('pending', 'confirmed', 'completed'))
);

-- 4. Indexes สำหรับ Query ปฏิทินและรายงาน
CREATE INDEX IF NOT EXISTS idx_car_bookings_time ON public.car_bookings (start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_car_bookings_vehicle ON public.car_bookings (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_car_bookings_status ON public.car_bookings (status);

-- 5. Trigger อัปเดต updated_at อัตโนมัติ
CREATE OR REPLACE FUNCTION public.update_car_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_car_vehicles_updated_at ON public.car_vehicles;
CREATE TRIGGER trg_car_vehicles_updated_at
  BEFORE UPDATE ON public.car_vehicles
  FOR EACH ROW EXECUTE FUNCTION public.update_car_updated_at();

DROP TRIGGER IF EXISTS trg_car_bookings_updated_at ON public.car_bookings;
CREATE TRIGGER trg_car_bookings_updated_at
  BEFORE UPDATE ON public.car_bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_car_updated_at();

-- 6. Row Level Security (RLS) - รองรับการใช้งานแบบ PIN-based บน Frontend
ALTER TABLE public.car_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read car_vehicles" ON public.car_vehicles;
CREATE POLICY "Allow public read car_vehicles"
  ON public.car_vehicles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert car_vehicles" ON public.car_vehicles;
CREATE POLICY "Allow public insert car_vehicles"
  ON public.car_vehicles FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update car_vehicles" ON public.car_vehicles;
CREATE POLICY "Allow public update car_vehicles"
  ON public.car_vehicles FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read car_bookings" ON public.car_bookings;
CREATE POLICY "Allow public read car_bookings"
  ON public.car_bookings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert car_bookings" ON public.car_bookings;
CREATE POLICY "Allow public insert car_bookings"
  ON public.car_bookings FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update car_bookings" ON public.car_bookings;
CREATE POLICY "Allow public update car_bookings"
  ON public.car_bookings FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete car_bookings" ON public.car_bookings;
CREATE POLICY "Allow public delete car_bookings"
  ON public.car_bookings FOR DELETE USING (true);

-- 7. เปิดใช้งาน Supabase Realtime สำหรับอัปเดตหน้าจอทันที
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'car_vehicles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.car_vehicles;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'car_bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.car_bookings;
  END IF;
END $$;

-- 8. ข้อมูลเริ่มต้นรถยนต์ส่วนกลาง 2 คัน (สามารถแก้ไขทะเบียน/รุ่นรถได้ภายหลังในหน้า Admin)
INSERT INTO public.car_vehicles (name, plate_number, vehicle_type, seats, color_code, current_odometer, status)
VALUES
  ('รถเก๋งส่วนกลาง (คันที่ 1)', '1กข 1001', 'sedan', 4, '#2563eb', 45000, 'available'),
  ('รถกระบะส่วนกลาง (คันที่ 2)', '1กข 1002', 'pickup', 4, '#d97706', 62000, 'available')
ON CONFLICT (plate_number) DO NOTHING;