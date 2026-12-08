import { useEffect, useState } from 'react';
import {
  Car,
  Gauge,
  MapPin,
  Clock,
  User,
  Users,
  Wrench,
  CalendarPlus,
  CheckCircle2,
} from 'lucide-react';
import type { CarBooking, CarVehicle } from '../types/database';
import { VEHICLE_TYPE_LABELS } from '../types/database';
import { formatReturnDateTime } from '../lib/dateUtils';

interface VehicleStatusCardsProps {
  vehicles: CarVehicle[];
  bookings: CarBooking[];
  onBookVehicle: (vehicleId: string) => void;
  onSelectActiveBooking: (booking: CarBooking) => void;
}

export function VehicleStatusCards({
  vehicles,
  bookings,
  onBookVehicle,
  onSelectActiveBooking,
}: VehicleStatusCardsProps) {
  const [now, setNow] = useState(() => new Date());

  // Refresh live status every 30 seconds so active trip badges stay accurate
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  if (vehicles.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <Car className="mx-auto h-10 w-10 text-slate-400" />
        <p className="mt-2 text-sm font-medium text-slate-700">ยังไม่มีข้อมูลรถยนต์ส่วนกลางในระบบ</p>
        <p className="mt-1 text-xs text-slate-500">
          กรุณารันไฟล์ SQL (`supabase/schema.sql`) หรือเพิ่มรถยนต์จากเมนูผู้ดูแลระบบ (ไอคอนฟันเฟืองมุมขวาบน)
        </p>
      </div>
    );
  }

  return (
    <section aria-label="สถานะรถยนต์ส่วนกลางปัจจุบัน">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">
          สถานะรถยนต์ส่วนกลาง (เรียลไทม์)
        </h2>
        <span className="text-xs text-slate-500">ทั้งหมด {vehicles.length} คัน</span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {vehicles.map((vehicle) => {
          const isMaintenance = vehicle.status === 'maintenance';

          const activeBooking = !isMaintenance
            ? bookings.find((b) => {
                if (b.vehicle_id !== vehicle.id) return false;
                if (b.status !== 'confirmed' && b.status !== 'pending') return false;
                const start = new Date(b.start_time);
                const end = new Date(b.end_time);
                return start <= now && now < end;
              })
            : undefined;

          return (
            <div
              key={vehicle.id}
              className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              {/* Color Bar Indicator */}
              <div
                className="absolute inset-y-0 left-0 w-1.5"
                style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
              />

              <div className="flex flex-wrap items-start justify-between gap-3 pl-2">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
                  >
                    <Car className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{vehicle.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                        ทะเบียน {vehicle.plate_number}
                      </span>
                      <span>{VEHICLE_TYPE_LABELS[vehicle.vehicle_type]}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {vehicle.seats} ที่นั่ง
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Status Badge */}
                {isMaintenance ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                    <span className="h-2 w-2 rounded-full bg-red-500" />
                    ส่งซ่อม / งดให้บริการ
                  </span>
                ) : activeBooking ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                    กำลังใช้งาน
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    ว่างพร้อมใช้งาน
                  </span>
                )}
              </div>

              {/* Dynamic Status Body */}
              <div className="mt-4 pl-2">
                {isMaintenance ? (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-red-100 bg-red-50/60 p-3.5 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2.5 text-xs text-red-800">
                      <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div>
                        <p className="font-semibold">รถอยู่ระหว่างซ่อมบำรุง / งดให้บริการชั่วคราว</p>
                        <p className="mt-0.5 text-red-700">
                          {vehicle.maintenance_note?.trim() || 'กรุณาติดต่อฝ่ายธุรการหากต้องการสอบถามเพิ่มเติม'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled
                      className="shrink-0 cursor-not-allowed rounded-xl bg-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-500"
                    >
                      งดจองชั่วคราว
                    </button>
                  </div>
                ) : activeBooking ? (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                    <div className="grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-2">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span className="truncate font-semibold text-slate-900">
                          {activeBooking.destination}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span className="font-medium text-amber-900">
                          กลับ {formatReturnDateTime(activeBooking.end_time)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:col-span-2">
                        <User className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span className="truncate">
                          {activeBooking.booker_name} ({activeBooking.department})
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/60 pt-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectActiveBooking(activeBooking)}
                        className="text-xs font-semibold text-amber-800 underline-offset-2 hover:underline"
                      >
                        ดูรายละเอียด / บันทึกคืนรถ
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookVehicle(vehicle.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        จองช่วงเวลาอื่น
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Gauge className="h-4 w-4 text-slate-400" />
                        <span>
                          เลขไมล์ล่าสุด:{' '}
                          <strong className="font-semibold text-slate-900">
                            {vehicle.current_odometer.toLocaleString()} กม.
                          </strong>
                        </span>
                      </div>
                      <div className="hidden items-center gap-1 text-emerald-700 sm:flex">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>พร้อมออกเดินทาง</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onBookVehicle(vehicle.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 active:scale-[0.99]"
                      style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
                    >
                      <CalendarPlus className="h-4 w-4" />
                      จองคันนี้
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
