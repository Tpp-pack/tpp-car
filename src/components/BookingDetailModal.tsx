import { useEffect, useState } from 'react';
import {
  X,
  Car,
  Clock,
  MapPin,
  FileText,
  User,
  Phone,
  Building2,
  Lock,
  Pencil,
  Trash2,
  CheckCircle2,
  Fuel,
  Gauge,
  AlertTriangle,
  Loader2,
  Truck,
} from 'lucide-react';
import type { CarBooking, CarVehicle, FuelLevel } from '../types/database';
import { BOOKING_STATUS_LABELS, FUEL_LEVEL_OPTIONS } from '../types/database';
import { formatBookingTimeRange } from '../lib/dateUtils';
import { supabase } from '../lib/supabase';
import { sendCarTelegramNotification } from '../lib/telegram';
import { PinKeypad } from './PinKeypad';

interface BookingDetailModalProps {
  booking: CarBooking | null;
  vehicle: CarVehicle | undefined;
  adminPin: string;
  onClose: () => void;
  onEditBooking: (booking: CarBooking) => void;
  onUpdated: () => void;
}

export function BookingDetailModal({
  booking,
  vehicle,
  adminPin,
  onClose,
  onEditBooking,
  onUpdated,
}: BookingDetailModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [mode, setMode] = useState<'actions' | 'return' | 'confirm-cancel'>('actions');
  const [endOdometer, setEndOdometer] = useState<string>('');
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>('3/4');
  const [returnNote, setReturnNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setPinInput('');
    setPinError(null);
    setIsUnlocked(false);
    setMode('actions');
    setActionError(null);

    const defaultOdo = Math.max(
      vehicle?.current_odometer ?? 0,
      booking.start_odometer ?? 0
    );
    setEndOdometer(defaultOdo > 0 ? String(defaultOdo) : '');
    setFuelLevel(booking.fuel_level || '3/4');
    setReturnNote(booking.return_note || '');
  }, [booking, vehicle]);

  if (!booking) return null;

  const handleVerifyPin = (enteredPin: string) => {
    if (enteredPin === booking.pin_code || (adminPin && enteredPin === adminPin)) {
      setIsUnlocked(true);
      setPinError(null);
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      setTimeout(() => {
        setPinInput('');
      }, 350);
    }
  };

  const handleCancelBooking = async () => {
    setSubmitting(true);
    setActionError(null);
    try {
      const { data, error } = await supabase
        .from('car_bookings')
        .update({ status: 'cancelled' })
        .eq('id', booking.id)
        .select()
        .single();

      if (error) {
        setActionError(`ยกเลิกไม่สำเร็จ: ${error.message}`);
        return;
      }

      if (data && vehicle) {
        void sendCarTelegramNotification('cancelled', data as CarBooking, vehicle);
      }

      onUpdated();
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการยกเลิกรายการ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    const parsedEndOdo = Number(endOdometer);
    if (!endOdometer || Number.isNaN(parsedEndOdo) || parsedEndOdo < 0) {
      setActionError('กรุณาระบุเลขไมล์ตอนคืนรถให้ถูกต้อง');
      return;
    }

    const effectiveStartOdo = booking.start_odometer ?? vehicle?.current_odometer ?? null;
    if (effectiveStartOdo !== null && parsedEndOdo < effectiveStartOdo) {
      setActionError(
        `เลขไมล์คืนรถ (${parsedEndOdo.toLocaleString()} กม.) ต้องไม่น้อยกว่าเลขไมล์ก่อนเดินทาง (${effectiveStartOdo.toLocaleString()} กม.)`
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data: updatedBooking, error: bookingError } = await supabase
        .from('car_bookings')
        .update({
          status: 'completed',
          start_odometer: effectiveStartOdo,
          end_odometer: parsedEndOdo,
          fuel_level: fuelLevel,
          return_note: returnNote.trim() || null,
        })
        .eq('id', booking.id)
        .select()
        .single();

      if (bookingError) {
        setActionError(`บันทึกคืนรถไม่สำเร็จ: ${bookingError.message}`);
        return;
      }

      // Update vehicle's latest odometer
      if (vehicle) {
        const nextVehicleOdo = Math.max(vehicle.current_odometer, parsedEndOdo);
        await supabase
          .from('car_vehicles')
          .update({ current_odometer: nextVehicleOdo })
          .eq('id', vehicle.id);

        if (updatedBooking) {
          void sendCarTelegramNotification(
            'returned',
            updatedBooking as CarBooking,
            vehicle
          );
        }
      }

      onUpdated();
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกคืนรถ');
    } finally {
      setSubmitting(false);
    }
  };

  const isCompleted = booking.status === 'completed';
  const isCancelled = booking.status === 'cancelled';
  const distanceDriven =
    booking.start_odometer !== null &&
    booking.end_odometer !== null &&
    booking.end_odometer >= booking.start_odometer
      ? booking.end_odometer - booking.start_odometer
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: vehicle?.color_code || '#2563eb' }}
            >
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">รายละเอียดการจองรถยนต์</h2>
              <p className="text-xs text-slate-500">
                {vehicle ? `${vehicle.name} (${vehicle.plate_number})` : 'รถยนต์ส่วนกลาง'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Booking Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                <Clock className="h-4 w-4 text-blue-600" />
                {formatBookingTimeRange(booking.start_time, booking.end_time)}
              </span>

              <div className="flex items-center gap-1.5">
                {booking.source_app === 'tpp-messenger' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                    <Truck className="h-3 w-3" />
                    จากระบบแมสเซนเจอร์
                  </span>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-800'
                      : isCancelled
                        ? 'bg-red-100 text-red-700'
                        : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {BOOKING_STATUS_LABELS[booking.status]}
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2 text-slate-700">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div>
                  <span className="text-slate-500">สถานที่ปลายทาง: </span>
                  <strong className="text-slate-900">{booking.destination}</strong>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div>
                  <span className="text-slate-500">วัตถุประสงค์: </span>
                  <span className="font-medium text-slate-900">{booking.purpose}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  ผู้จอง: <strong className="text-slate-900">{booking.booker_name}</strong> •{' '}
                  <span className="font-semibold text-blue-700">
                    {booking.driver_type === 'driver' ? '⚠️ ขอพนักงานขับรถ' : 'ขับเอง'}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {booking.department}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  โทร. {booking.phone_ext}
                </span>
              </div>
            </div>
          </div>

          {/* Trip Log Summary (if completed) */}
          {isCompleted && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
              <div className="mb-2 flex items-center gap-1.5 font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>บันทึกข้อมูลการคืนรถเรียบร้อยแล้ว</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-700 sm:grid-cols-3">
                <div>
                  <span className="block text-[11px] text-slate-500">เลขไมล์ก่อนออก</span>
                  <strong className="text-slate-900">
                    {booking.start_odometer !== null
                      ? `${booking.start_odometer.toLocaleString()} กม.`
                      : '-'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">เลขไมล์คืนรถ</span>
                  <strong className="text-slate-900">
                    {booking.end_odometer !== null
                      ? `${booking.end_odometer.toLocaleString()} กม.`
                      : '-'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">ระยะทางรวม / น้ำมัน</span>
                  <strong className="text-emerald-800">
                    {distanceDriven !== null ? `${distanceDriven.toLocaleString()} กม.` : '-'} •{' '}
                    น้ำมัน {booking.fuel_level || '-'}
                  </strong>
                </div>
              </div>
              {booking.return_note && (
                <p className="mt-2 border-t border-emerald-200/70 pt-2 text-slate-700">
                  <span className="font-semibold">หมายเหตุคืนรถ:</span> {booking.return_note}
                </p>
              )}
            </div>
          )}

          {actionError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              {actionError}
            </div>
          )}

          {/* PIN Gate & Actions (for active bookings) */}
          {!isCompleted && !isCancelled && (
            <>
              {!isUnlocked ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-2 flex items-center justify-center gap-1.5 text-sm font-bold text-slate-800">
                    <Lock className="h-4 w-4 text-blue-700" />
                    <span>กรอกรหัส PIN 4 หลักเพื่อจัดการหรือคืนรถ</span>
                  </div>
                  <PinKeypad
                    value={pinInput}
                    onChange={(v) => {
                      setPinError(null);
                      setPinInput(v);
                    }}
                    onComplete={handleVerifyPin}
                    error={pinError}
                  />
                </div>
              ) : mode === 'actions' ? (
                <div className="space-y-2.5 rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
                  <p className="text-center text-xs font-semibold text-blue-900">
                    ยืนยันรหัส PIN สำเร็จ เลือกรายการที่ต้องการดำเนินการ
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setMode('return')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      บันทึกคืนรถ
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditBooking(booking)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      <Pencil className="h-4 w-4 text-blue-600" />
                      แก้ไขข้อมูล
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('confirm-cancel')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                      ยกเลิกการจอง
                    </button>
                  </div>
                </div>
              ) : mode === 'confirm-cancel' ? (
                <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-center">
                  <AlertTriangle className="mx-auto h-8 w-8 text-red-600" />
                  <h4 className="mt-1.5 text-sm font-bold text-red-900">
                    ยืนยันการยกเลิกการจองรถ?
                  </h4>
                  <p className="mt-1 text-xs text-red-700">
                    เมื่อยกเลิกแล้ว ช่วงเวลานี้จะว่างให้พนักงานท่านอื่นสามารถจองต่อได้ทันที
                  </p>
                  <div className="mt-3.5 flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setMode('actions')}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      ย้อนกลับ
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCancelBooking}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      ยืนยันยกเลิกการจอง
                    </button>
                  </div>
                </div>
              ) : (
                /* Return Car Form */
                <form
                  onSubmit={handleCompleteTrip}
                  className="space-y-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-emerald-950">
                      บันทึกข้อมูลการคืนรถยนต์
                    </h4>
                    <button
                      type="button"
                      onClick={() => setMode('actions')}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      ย้อนกลับ
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="h-3.5 w-3.5 text-emerald-700" />
                        เลขไมล์ตอนคืนรถ (กม.) <span className="text-red-500">*</span>
                      </span>
                      {vehicle && (
                        <span className="font-normal text-slate-500">
                          ไมล์เดิม: {vehicle.current_odometer.toLocaleString()} กม.
                        </span>
                      )}
                    </label>
                    <input
                      type="number"
                      required
                      min={booking.start_odometer ?? 0}
                      value={endOdometer}
                      onChange={(e) => setEndOdometer(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700">
                      <Fuel className="h-3.5 w-3.5 text-emerald-700" />
                      ระดับน้ำมันคงเหลือ
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {FUEL_LEVEL_OPTIONS.map((opt) => {
                        const active = fuelLevel === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFuelLevel(opt.value)}
                            className={`flex flex-col items-center rounded-xl border py-2 text-xs transition ${
                              active
                                ? opt.value === 'E'
                                  ? 'border-red-600 bg-red-600 text-white font-bold'
                                  : 'border-emerald-600 bg-emerald-600 text-white font-bold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-xs font-bold">{opt.label}</span>
                            <span
                              className={`text-[10px] ${
                                active ? 'text-white/90' : 'text-slate-400'
                              }`}
                            >
                              {opt.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      หมายเหตุสภาพรถ / แจ้งซ่อมบำรุง (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น ปกติเรียบร้อย / ยางอ่อน / ถึงกำหนดเช็คระยะ"
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setMode('actions')}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      ยืนยันการคืนรถ
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
