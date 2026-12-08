import { useEffect, useState } from 'react';
import { Car, CalendarPlus, Wrench } from 'lucide-react';
import type { CarBooking, CarVehicle } from '../types/database';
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
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-center text-xs text-slate-500">
        ยังไม่มีข้อมูลรถยนต์ส่วนกลางในระบบ — กรุณารันไฟล์ SQL (`supabase/schema.sql`) หรือเพิ่มรถยนต์จากเมนูผู้ดูแลระบบ
      </div>
    );
  }

  return (
    <section aria-label="สถานะรถยนต์ส่วนกลางปัจจุบัน">
      <div className="mb-1.5 flex items-center justify-between px-0.5 text-xs text-slate-500">
        <span className="font-semibold text-slate-600">
          สถานะรถยนต์ส่วนกลาง (เรียลไทม์)
        </span>
        <span>ทั้งหมด {vehicles.length} คัน</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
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
              className="relative flex items-center justify-between gap-2.5 overflow-hidden rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-3.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs"
            >
              {/* Left Color Stripe */}
              <div
                className="absolute inset-y-0 left-0 w-1"
                style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
              />

              {/* Left: Icon + Vehicle Name + Plate + Inline Live Info */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-2xs"
                  style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
                >
                  <Car className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate text-sm font-bold text-slate-900">
                      {vehicle.name}
                    </h3>
                    <span className="inline-flex shrink-0 items-center rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-slate-800">
                      {vehicle.plate_number}
                    </span>

                    {/* Inline Status Badge */}
                    {isMaintenance ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold leading-none text-red-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                        ส่งซ่อม
                      </span>
                    ) : activeBooking ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold leading-none text-amber-800">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                        กำลังใช้งาน • กลับ {formatReturnDateTime(activeBooking.end_time)}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold leading-none text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        ว่างพร้อมใช้งาน
                      </span>
                    )}
                  </div>

                  {/* Single Concise Sub-line */}
                  {isMaintenance ? (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-red-600">
                      <Wrench className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {vehicle.maintenance_note?.trim() || 'อยู่ระหว่างซ่อมบำรุง / งดให้บริการชั่วคราว'}
                      </span>
                    </p>
                  ) : activeBooking ? (
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      ไป <strong className="font-semibold text-slate-800">{activeBooking.destination}</strong>
                      {' • '}
                      {activeBooking.booker_name} ({activeBooking.department})
                    </p>
                  ) : (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      ไมล์ {vehicle.current_odometer.toLocaleString()} กม. • {vehicle.seats} ที่นั่ง
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Compact Action Buttons */}
              <div className="flex shrink-0 items-center gap-1.5">
                {isMaintenance ? (
                  <button
                    type="button"
                    disabled
                    className="cursor-not-allowed rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-400"
                  >
                    งดจอง
                  </button>
                ) : activeBooking ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectActiveBooking(activeBooking)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                    >
                      รายละเอียด
                    </button>
                    <button
                      type="button"
                      onClick={() => onBookVehicle(vehicle.id)}
                      title="จองล่วงหน้าช่วงเวลาอื่น"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">จองคิวอื่น</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onBookVehicle(vehicle.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95 active:scale-[0.99]"
                    style={{ backgroundColor: vehicle.color_code || '#2563eb' }}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    จองคันนี้
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
