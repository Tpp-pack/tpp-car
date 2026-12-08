import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Phone,
  User,
  Building2,
  FileText,
  Plus,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import type { CarBooking, CarVehicle } from '../types/database';
import { BOOKING_STATUS_LABELS } from '../types/database';
import {
  THAI_WEEKDAYS_SHORT,
  doesBookingFallOnDate,
  formatBookingTimeRange,
  formatFullThaiDate,
  formatMonthYearBE,
  formatTimeHHmm,
  isSameLocalDay,
} from '../lib/dateUtils';

interface MonthlyCalendarProps {
  vehicles: CarVehicle[];
  bookings: CarBooking[];
  currentMonth: Date;
  selectedDate: Date;
  onChangeMonth: (newMonth: Date) => void;
  onSelectDate: (date: Date) => void;
  onSelectBooking: (booking: CarBooking) => void;
  onCreateBookingOnDate: (date: Date) => void;
}

export function MonthlyCalendar({
  vehicles,
  bookings,
  currentMonth,
  selectedDate,
  onChangeMonth,
  onSelectDate,
  onSelectBooking,
  onCreateBookingOnDate,
}: MonthlyCalendarProps) {
  const today = useMemo(() => new Date(), []);

  const vehicleMap = useMemo(() => {
    const map = new Map<string, CarVehicle>();
    for (const v of vehicles) {
      map.set(v.id, v);
    }
    return map;
  }, [vehicles]);

  // Show non-cancelled bookings on the calendar
  const activeCalendarBookings = useMemo(() => {
    return bookings
      .filter((b) => b.status !== 'cancelled')
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  }, [bookings]);

  // Build 6x7 or 5x7 calendar days for currentMonth
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startOffset = firstDayOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const totalCells = Math.ceil((startOffset + lastDayOfMonth.getDate()) / 7) * 7;

    const days: { date: Date; isCurrentMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(year, month, 1 - startOffset + i);
      days.push({
        date: cellDate,
        isCurrentMonth: cellDate.getMonth() === month,
      });
    }
    return days;
  }, [currentMonth]);

  // Bookings active on selectedDate
  const selectedDateBookings = useMemo(() => {
    return activeCalendarBookings.filter((b) =>
      doesBookingFallOnDate(b.start_time, b.end_time, selectedDate)
    );
  }, [activeCalendarBookings, selectedDate]);

  const handlePrevMonth = () => {
    onChangeMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    onChangeMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const handleToday = () => {
    const now = new Date();
    onChangeMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    onSelectDate(now);
  };

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Monthly Calendar Grid (Left 7/12 on desktop) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4 lg:col-span-7 xl:col-span-8">
        {/* Month Navigation Header */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {formatMonthYearBE(currentMonth.getFullYear(), currentMonth.getMonth())}
              </h2>
            </div>

            {/* Inline Vehicle Color Legend */}
            {vehicles.length > 0 && (
              <div className="hidden flex-wrap items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 xl:flex">
                {vehicles.map((v) => (
                  <div key={v.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: v.color_code || '#2563eb' }}
                    />
                    <span className="font-medium text-slate-800">{v.name}</span>
                    <span className="text-slate-500">({v.plate_number})</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">เดือนก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <span className="hidden sm:inline">เดือนถัดไป</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Vehicle Color Legend (smaller screens) */}
        {vehicles.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 xl:hidden">
            {vehicles.map((v) => (
              <div key={v.id} className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: v.color_code || '#2563eb' }}
                />
                <span className="font-medium text-slate-800">{v.name}</span>
                <span className="text-slate-500">({v.plate_number})</span>
              </div>
            ))}
          </div>
        )}

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 pb-1.5 text-center text-xs font-semibold text-slate-500">
          {THAI_WEEKDAYS_SHORT.map((day, idx) => (
            <div
              key={day}
              className={idx === 0 ? 'text-red-500' : idx === 6 ? 'text-blue-600' : ''}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div className="mt-1 grid grid-cols-7 gap-1">
          {calendarDays.map(({ date, isCurrentMonth }) => {
            const isToday = isSameLocalDay(date, today);
            const isSelected = isSameLocalDay(date, selectedDate);
            const dayBookings = activeCalendarBookings.filter((b) =>
              doesBookingFallOnDate(b.start_time, b.end_time, date)
            );

            return (
              <button
                key={date.toISOString()}
                type="button"
                onClick={() => onSelectDate(date)}
                className={`group flex min-h-[62px] flex-col items-stretch rounded-lg border p-1 text-left transition sm:min-h-[68px] sm:p-1.5 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20'
                    : isCurrentMonth
                      ? 'border-slate-200/80 bg-white hover:border-blue-300 hover:bg-slate-50/70'
                      : 'border-slate-100 bg-slate-50/50 text-slate-400 hover:bg-slate-100/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                      isToday
                        ? 'bg-blue-700 text-white'
                        : isSelected
                          ? 'text-blue-700 font-bold'
                          : isCurrentMonth
                            ? 'text-slate-800'
                            : 'text-slate-400'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {dayBookings.length > 0 && (
                    <span className="text-[10px] font-semibold text-slate-400 sm:hidden">
                      {dayBookings.length} คิว
                    </span>
                  )}
                </div>

                {/* Booking Bars */}
                <div className="mt-0.5 flex flex-col gap-0.5 overflow-hidden">
                  {dayBookings.slice(0, 3).map((booking) => {
                    const vehicle = vehicleMap.get(booking.vehicle_id);
                    const color = vehicle?.color_code || '#2563eb';
                    const start = new Date(booking.start_time);
                    const end = new Date(booking.end_time);
                    const isMultiDay = !isSameLocalDay(start, end);
                    const isStartDay = isSameLocalDay(start, date);
                    const isCompleted = booking.status === 'completed';

                    const labelPrefix = isMultiDay
                      ? isStartDay
                        ? `${formatTimeHHmm(start)}▸`
                        : '▸ข้ามวัน'
                      : formatTimeHHmm(start);

                    return (
                      <div
                        key={booking.id}
                        className={`truncate rounded px-1 py-px text-[10px] leading-tight font-medium text-white ${
                          isCompleted ? 'opacity-70' : ''
                        }`}
                        style={{ backgroundColor: color }}
                        title={`${vehicle?.name || 'รถส่วนกลาง'} • ${booking.destination} (${booking.booker_name})`}
                      >
                        <span className="hidden sm:inline">
                          {labelPrefix} {booking.destination}
                        </span>
                        <span className="sm:hidden">{booking.destination}</span>
                      </div>
                    );
                  })}

                  {dayBookings.length > 3 && (
                    <span className="px-1 text-[10px] font-semibold text-slate-500">
                      +{dayBookings.length - 3} รายการ
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Detail Agenda (Right 5/12 on desktop) */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4 lg:col-span-5 xl:col-span-4">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              ตารางการใช้รถประจำวัน
            </p>
            <h3 className="mt-0.5 text-base font-bold text-slate-900">
              {formatFullThaiDate(selectedDate)}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              มีรายการจองทั้งหมด {selectedDateBookings.length} รายการ
            </p>
          </div>

          <button
            type="button"
            onClick={() => onCreateBookingOnDate(selectedDate)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            จองวันนี้
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
          {selectedDateBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
              <CalendarIcon className="h-9 w-9 text-slate-300" />
              <p className="mt-2.5 text-sm font-semibold text-slate-700">
                ไม่มีคิวจองรถในวันที่เลือก
              </p>
              <p className="mt-1 text-xs text-slate-500">
                รถยนต์ส่วนกลางว่างพร้อมให้บริการ สามารถกดจองได้ทันที
              </p>
              <button
                type="button"
                onClick={() => onCreateBookingOnDate(selectedDate)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                จองรถสำหรับวันนี้
              </button>
            </div>
          ) : (
            selectedDateBookings.map((booking) => {
              const vehicle = vehicleMap.get(booking.vehicle_id);
              const color = vehicle?.color_code || '#2563eb';
              const isCompleted = booking.status === 'completed';

              return (
                <div
                  key={booking.id}
                  className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs"
                >
                  <div
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ backgroundColor: color }}
                  />

                  <div className="pl-2">
                    {/* Vehicle & Status Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs font-bold text-slate-900">
                          {vehicle?.name || 'รถยนต์ส่วนกลาง'}
                        </span>
                        {vehicle && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {vehicle.plate_number}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {booking.source_app === 'tpp-messenger' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200">
                            <Truck className="h-3 w-3" />
                            จากระบบแมสเซนเจอร์
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isCompleted
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {isCompleted && <CheckCircle2 className="h-3 w-3" />}
                          {BOOKING_STATUS_LABELS[booking.status]}
                        </span>
                      </div>
                    </div>

                    {/* Time Range & Driver Badge */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        {formatBookingTimeRange(booking.start_time, booking.end_time)}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          booking.driver_type === 'driver'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {booking.driver_type === 'driver' ? '⚠️ ขอคนขับ' : 'ขับเอง'}
                      </span>
                    </div>

                    {/* Destination & Purpose */}
                    <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="font-semibold text-slate-900">{booking.destination}</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{booking.purpose}</span>
                      </div>
                    </div>

                    {/* Booker Info & Action */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      <div className="space-y-0.5 text-slate-600">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          <span>{booking.booker_name}</span>
                          <span className="inline-flex items-center gap-0.5 text-slate-500">
                            <Phone className="h-3 w-3" />
                            {booking.phone_ext}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Building2 className="h-3 w-3 text-slate-400" />
                          <span>{booking.department}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectBooking(booking)}
                        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                      >
                        {isCompleted ? 'ดูบันทึกการเดินทาง' : 'จัดการ / คืนรถ'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
