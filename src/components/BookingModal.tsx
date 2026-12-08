import { useEffect, useState } from 'react';
import {
  X,
  Car,
  AlertCircle,
  Lock,
  Wrench,
  UserCheck,
  KeyRound,
  Loader2,
} from 'lucide-react';
import type { CarBooking, CarVehicle, DriverType } from '../types/database';
import { supabase } from '../lib/supabase';
import {
  combineDateAndTimeToISO,
  toLocalDateString,
  toLocalTimeString,
} from '../lib/dateUtils';
import { sendCarTelegramNotification } from '../lib/telegram';
import { TimeInput24, isValidTime24 } from './TimeInput24';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: CarVehicle[];
  existingBookings: CarBooking[];
  departments: string[];
  initialVehicleId?: string | null;
  initialDate?: Date | null;
  editingBooking?: CarBooking | null;
  onSaved: () => void;
}

export function BookingModal({
  isOpen,
  onClose,
  vehicles,
  existingBookings,
  departments,
  initialVehicleId,
  initialDate,
  editingBooking,
  onSaved,
}: BookingModalProps) {
  const isEditing = Boolean(editingBooking);

  const [vehicleId, setVehicleId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('08:30');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('17:00');
  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [driverType, setDriverType] = useState<DriverType>('self');
  const [department, setDepartment] = useState('');
  const [bookerName, setBookerName] = useState('');
  const [phoneExt, setPhoneExt] = useState('');
  const [pinCode, setPinCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);

    if (editingBooking) {
      const s = new Date(editingBooking.start_time);
      const e = new Date(editingBooking.end_time);
      setVehicleId(editingBooking.vehicle_id);
      setStartDate(toLocalDateString(s));
      setStartTime(toLocalTimeString(s));
      setEndDate(toLocalDateString(e));
      setEndTime(toLocalTimeString(e));
      setDestination(editingBooking.destination);
      setPurpose(editingBooking.purpose);
      setDriverType(editingBooking.driver_type);
      setDepartment(editingBooking.department);
      setBookerName(editingBooking.booker_name);
      setPhoneExt(editingBooking.phone_ext);
      setPinCode(editingBooking.pin_code);
    } else {
      const firstAvailable = vehicles.find((v) => v.status === 'available');
      const preselected =
        initialVehicleId &&
        vehicles.some((v) => v.id === initialVehicleId && v.status === 'available')
          ? initialVehicleId
          : firstAvailable?.id || vehicles[0]?.id || '';

      const baseDate = initialDate || new Date();
      const dateStr = toLocalDateString(baseDate);

      setVehicleId(preselected);
      setStartDate(dateStr);
      setStartTime('08:30');
      setEndDate(dateStr);
      setEndTime('17:00');
      setDestination('');
      setPurpose('');
      setDriverType('self');
      setDepartment(departments[0] || '');
      setBookerName('');
      setPhoneExt('');
      setPinCode('');
    }
  }, [isOpen, editingBooking, initialVehicleId, initialDate, vehicles, departments]);

  if (!isOpen) return null;

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (endDate < val) {
      setEndDate(val);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!vehicleId) {
      setErrorMessage('กรุณาเลือกรถยนต์ที่ต้องการจอง');
      return;
    }

    const selectedVehicle = vehicles.find((v) => v.id === vehicleId);
    if (!selectedVehicle) {
      setErrorMessage('ไม่พบข้อมูลรถยนต์ที่เลือก');
      return;
    }

    if (selectedVehicle.status === 'maintenance' && editingBooking?.vehicle_id !== vehicleId) {
      setErrorMessage('รถคันนี้อยู่ระหว่างส่งซ่อม/งดให้บริการ กรุณาเลือกรถคันอื่น');
      return;
    }

    if (!startDate || !startTime || !endDate || !endTime) {
      setErrorMessage('กรุณาระบุวันและเวลาเริ่มต้น-สิ้นสุดให้ครบถ้วน');
      return;
    }

    if (!isValidTime24(startTime) || !isValidTime24(endTime)) {
      setErrorMessage('กรุณาระบุเวลาเป็นรูปแบบ 24 ชั่วโมงให้ถูกต้อง (เช่น 08:30 หรือ 17:00)');
      return;
    }

    const startIso = combineDateAndTimeToISO(startDate, startTime);
    const endIso = combineDateAndTimeToISO(endDate, endTime);

    if (new Date(endIso) <= new Date(startIso)) {
      setErrorMessage('วันและเวลากลับต้องมากกว่าวันและเวลาออกเดินทาง');
      return;
    }

    if (!destination.trim() || !purpose.trim()) {
      setErrorMessage('กรุณาระบุสถานที่ปลายทางและวัตถุประสงค์การใช้รถ');
      return;
    }

    if (!department.trim() || !bookerName.trim() || !phoneExt.trim()) {
      setErrorMessage('กรุณาระบุแผนก ชื่อผู้จอง และเบอร์ติดต่อให้ครบถ้วน');
      return;
    }

    if (!isEditing && !/^[0-9]{4}$/.test(pinCode)) {
      setErrorMessage('กรุณาตั้งรหัส PIN ตัวเลข 4 หลัก สำหรับใช้แก้ไข/ยกเลิก/คืนรถ');
      return;
    }

    // Client-side overlap check matching PostgreSQL [start_time, end_time) exclusion constraint
    const newStartMs = new Date(startIso).getTime();
    const newEndMs = new Date(endIso).getTime();

    const conflicting = existingBookings.find((b) => {
      if (b.vehicle_id !== vehicleId) return false;
      if (b.status === 'cancelled') return false;
      if (editingBooking && b.id === editingBooking.id) return false;
      const bStart = new Date(b.start_time).getTime();
      const bEnd = new Date(b.end_time).getTime();
      return bStart < newEndMs && bEnd > newStartMs;
    });

    if (conflicting) {
      setErrorMessage(
        'รถคันนี้ถูกจองในช่วงวันและเวลาดังกล่าวแล้ว กรุณาเลือกเวลาใหม่หรือเลือกรถคันอื่น'
      );
      return;
    }

    setSubmitting(true);

    try {
      if (editingBooking) {
        const { data, error } = await supabase
          .from('car_bookings')
          .update({
            vehicle_id: vehicleId,
            department: department.trim(),
            booker_name: bookerName.trim(),
            phone_ext: phoneExt.trim(),
            start_time: startIso,
            end_time: endIso,
            destination: destination.trim(),
            purpose: purpose.trim(),
            driver_type: driverType,
          })
          .eq('id', editingBooking.id)
          .select()
          .single();

        if (error) {
          if (error.code === '23P01') {
            setErrorMessage(
              'รถคันนี้ถูกจองในช่วงวันและเวลาดังกล่าวแล้ว กรุณาเลือกเวลาใหม่หรือเลือกรถคันอื่น'
            );
          } else {
            setErrorMessage(`บันทึกไม่สำเร็จ: ${error.message}`);
          }
          return;
        }

        if (data) {
          void sendCarTelegramNotification('updated', data as CarBooking, selectedVehicle);
        }
      } else {
        const { data, error } = await supabase
          .from('car_bookings')
          .insert({
            vehicle_id: vehicleId,
            department: department.trim(),
            booker_name: bookerName.trim(),
            phone_ext: phoneExt.trim(),
            pin_code: pinCode,
            start_time: startIso,
            end_time: endIso,
            destination: destination.trim(),
            purpose: purpose.trim(),
            driver_type: driverType,
            source_app: 'tpp-car',
            status: 'confirmed',
            start_odometer: selectedVehicle.current_odometer,
          })
          .select()
          .single();

        if (error) {
          if (error.code === '23P01') {
            setErrorMessage(
              'รถคันนี้ถูกจองในช่วงวันและเวลาดังกล่าวแล้ว กรุณาเลือกเวลาใหม่หรือเลือกรถคันอื่น'
            );
          } else {
            setErrorMessage(`จองรถไม่สำเร็จ: ${error.message}`);
          }
          return;
        }

        if (data) {
          void sendCarTelegramNotification('created', data as CarBooking, selectedVehicle);
        }
      }

      onSaved();
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                {isEditing ? 'แก้ไขข้อมูลการจองรถยนต์' : 'จองรถยนต์ส่วนกลาง'}
              </h2>
              <p className="text-xs text-slate-500">
                กรอกรายละเอียดการเดินทางและตรวจสอบวัน-เวลาให้ถูกต้อง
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Vehicle Selection Cards */}
          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700">
              1. เลือกรถยนต์ส่วนกลาง <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {vehicles.map((v) => {
                const locked =
                  v.status === 'maintenance' && editingBooking?.vehicle_id !== v.id;
                const selected = vehicleId === v.id;

                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={locked}
                    onClick={() => setVehicleId(v.id)}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                      locked
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                        : selected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                          : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white shadow-xs"
                      style={{ backgroundColor: v.color_code || '#2563eb' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-slate-900">
                          {v.name}
                        </span>
                        {locked && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            <Wrench className="h-2.5 w-2.5" />
                            ซ่อมบำรุง
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        ทะเบียน <strong className="text-slate-700">{v.plate_number}</strong> •{' '}
                        {v.seats} ที่นั่ง
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Start & End Date/Time */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>
                  วัน-เวลาออกเดินทาง <span className="text-red-500">*</span>
                </span>
                <span className="text-[10px] font-normal text-slate-500">24 ชม. (เช่น 08:30)</span>
              </label>
              <div className="grid grid-cols-5 items-start gap-2">
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <TimeInput24
                  required
                  value={startTime}
                  onChange={setStartTime}
                  ariaLabel="เวลาออกเดินทาง (24 ชั่วโมง)"
                  className="col-span-2"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>
                  วัน-เวลากลับ (รองรับค้างคืน) <span className="text-red-500">*</span>
                </span>
                <span className="text-[10px] font-normal text-slate-500">24 ชม. (เช่น 17:00)</span>
              </label>
              <div className="grid grid-cols-5 items-start gap-2">
                <input
                  type="date"
                  required
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <TimeInput24
                  required
                  value={endTime}
                  onChange={setEndTime}
                  ariaLabel="เวลากลับ (24 ชั่วโมง)"
                  className="col-span-2"
                />
              </div>
            </div>
          </div>

          {/* 3. Destination & Purpose */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                สถานที่ปลายทาง / จังหวัด <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="เช่น นิคมฯ บางปู จ.สมุทรปราการ"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                วัตถุประสงค์การใช้รถ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="เช่น พบลูกค้า / ส่งเอกสารด่วน / ตรวจงาน"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 4. Driver Type */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              รูปแบบการขับขี่ <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold transition ${
                  driverType === 'self'
                    ? 'border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600/30'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="driver_type"
                  value="self"
                  checked={driverType === 'self'}
                  onChange={() => setDriverType('self')}
                  className="accent-blue-700"
                />
                <KeyRound className="h-4 w-4 shrink-0" />
                <span>ขับเอง</span>
              </label>

              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold transition ${
                  driverType === 'driver'
                    ? 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500/30'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="driver_type"
                  value="driver"
                  checked={driverType === 'driver'}
                  onChange={() => setDriverType('driver')}
                  className="accent-amber-600"
                />
                <UserCheck className="h-4 w-4 shrink-0" />
                <span>ขอพนักงานขับรถ</span>
              </label>
            </div>
          </div>

          {/* 5. Booker Info & Department */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                ฝ่าย / แผนก <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
                {department && !departments.includes(department) && (
                  <option value={department}>{department}</option>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                ชื่อผู้จอง <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="ชื่อ - นามสกุล / ชื่อเล่น"
                value={bookerName}
                onChange={(e) => setBookerName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                เบอร์ต่อภายใน / มือถือ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="เช่น 104 หรือ 08x-xxx-xxxx"
                value={phoneExt}
                onChange={(e) => setPhoneExt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 6. 4-Digit PIN (Hidden when editing an already-verified booking) */}
          {!isEditing && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <div>
                    <label className="block text-xs font-bold text-slate-900">
                      ตั้งรหัส PIN 4 หลักประจำรายการจอง <span className="text-red-500">*</span>
                    </label>
                    <p className="text-[11px] text-slate-600">
                      ใช้สำหรับยืนยันตัวตนเมื่อต้องการแก้ไข ยกเลิก หรือบันทึกเลขไมล์คืนรถ
                    </p>
                  </div>
                </div>

                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  required
                  placeholder="••••"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full rounded-xl border border-blue-300 bg-white px-4 py-2 text-center text-lg font-bold tracking-[0.4em] text-slate-900 focus:border-blue-600 focus:outline-none sm:w-36"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isEditing ? 'บันทึกการแก้ไข' : 'ยืนยันการจองรถ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
