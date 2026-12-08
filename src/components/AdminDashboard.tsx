import { useMemo, useState } from 'react';
import {
  X,
  ClipboardList,
  Car,
  BarChart3,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Plus,
  Wrench,
  Download,
  Save,
  Loader2,
  LogOut,
  Building2,
  Gauge,
} from 'lucide-react';
import type {
  BookingStatus,
  CarBooking,
  CarVehicle,
  VehicleStatus,
  VehicleType,
} from '../types/database';
import { BOOKING_STATUS_LABELS, VEHICLE_TYPE_LABELS } from '../types/database';
import { supabase } from '../lib/supabase';
import {
  formatBookingTimeRange,
  formatShortThaiDateWithYear,
  toLocalDateString,
} from '../lib/dateUtils';
import { sendCarTelegramNotification } from '../lib/telegram';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  onLockAdmin: () => void;
  vehicles: CarVehicle[];
  bookings: CarBooking[];
  onDataChanged: () => void;
}

type AdminTab = 'bookings' | 'fleet' | 'reports';

interface VehicleDraft {
  name: string;
  plate_number: string;
  vehicle_type: VehicleType;
  seats: number;
  color_code: string;
  current_odometer: number;
  status: VehicleStatus;
  maintenance_note: string;
  is_messenger_allowed: boolean;
}

const PRESET_COLORS = [
  '#2563eb',
  '#d97706',
  '#059669',
  '#7c3aed',
  '#dc2626',
  '#0891b2',
  '#db2777',
  '#4f46e5',
];

export function AdminDashboard({
  isOpen,
  onClose,
  onLockAdmin,
  vehicles,
  bookings,
  onDataChanged,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Tab 1: All Bookings Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Tab 2: Fleet Management state
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehicleDraft, setVehicleDraft] = useState<VehicleDraft | null>(null);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [newVehicle, setNewVehicle] = useState<VehicleDraft>({
    name: '',
    plate_number: '',
    vehicle_type: 'sedan',
    seats: 4,
    color_code: '#059669',
    current_odometer: 0,
    status: 'available',
    maintenance_note: '',
    is_messenger_allowed: true,
  });
  const [busyVehicleId, setBusyVehicleId] = useState<string | null>(null);

  // Tab 3: Reports & CSV Export Filters
  const [reportStartDate, setReportStartDate] = useState(() => {
    const now = new Date();
    return toLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [reportEndDate, setReportEndDate] = useState(() => {
    const now = new Date();
    return toLocalDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  });
  const [reportVehicleId, setReportVehicleId] = useState<string>('all');

  const vehicleMap = useMemo(() => {
    const map = new Map<string, CarVehicle>();
    for (const v of vehicles) map.set(v.id, v);
    return map;
  }, [vehicles]);

  // Filtered bookings for Tab 1
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...bookings]
      .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
      .filter((b) => {
        if (vehicleFilter !== 'all' && b.vehicle_id !== vehicleFilter) return false;
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (!q) return true;
        const v = vehicleMap.get(b.vehicle_id);
        const haystack = [
          b.booker_name,
          b.department,
          b.destination,
          b.purpose,
          v?.name || '',
          v?.plate_number || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [bookings, searchQuery, vehicleFilter, statusFilter, vehicleMap]);

  // Filtered bookings & KPI stats for Tab 3
  const reportBookings = useMemo(() => {
    const startBoundary = reportStartDate
      ? new Date(`${reportStartDate}T00:00:00`).getTime()
      : -Infinity;
    const endBoundary = reportEndDate
      ? new Date(`${reportEndDate}T23:59:59.999`).getTime()
      : Infinity;

    return [...bookings]
      .filter((b) => {
        if (b.status === 'cancelled') return false;
        if (reportVehicleId !== 'all' && b.vehicle_id !== reportVehicleId) return false;
        const t = new Date(b.start_time).getTime();
        return t >= startBoundary && t <= endBoundary;
      })
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  }, [bookings, reportStartDate, reportEndDate, reportVehicleId]);

  const reportStats = useMemo(() => {
    let totalDistance = 0;
    const deptCounts: Record<string, { trips: number; distance: number }> = {};

    for (const b of reportBookings) {
      const dist =
        b.start_odometer !== null &&
        b.end_odometer !== null &&
        b.end_odometer >= b.start_odometer
          ? b.end_odometer - b.start_odometer
          : 0;
      totalDistance += dist;

      if (!deptCounts[b.department]) {
        deptCounts[b.department] = { trips: 0, distance: 0 };
      }
      deptCounts[b.department].trips += 1;
      deptCounts[b.department].distance += dist;
    }

    const byDepartment = Object.entries(deptCounts).sort(
      (a, b) => b[1].trips - a[1].trips
    );

    return {
      totalTrips: reportBookings.length,
      totalDistance,
      byDepartment,
    };
  }, [reportBookings]);

  if (!isOpen) return null;

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  // --- Tab 1 Handlers ---
  const handleAdminUpdateBookingStatus = async (
    booking: CarBooking,
    newStatus: 'cancelled' | 'completed'
  ) => {
    setBusyBookingId(booking.id);
    try {
      const vehicle = vehicleMap.get(booking.vehicle_id);
      const payload: Partial<CarBooking> = { status: newStatus };
      if (newStatus === 'completed' && booking.end_odometer === null && vehicle) {
        payload.start_odometer = booking.start_odometer ?? vehicle.current_odometer;
        payload.end_odometer = vehicle.current_odometer;
      }

      const { data, error } = await supabase
        .from('car_bookings')
        .update(payload)
        .eq('id', booking.id)
        .select()
        .single();

      if (error) {
        notify('err', `อัปเดตไม่สำเร็จ: ${error.message}`);
        return;
      }

      if (data && vehicle) {
        void sendCarTelegramNotification(
          newStatus === 'cancelled' ? 'cancelled' : 'returned',
          data as CarBooking,
          vehicle
        );
      }

      notify(
        'ok',
        newStatus === 'cancelled'
          ? 'ยกเลิกรายการจองเรียบร้อยแล้ว'
          : 'ทำเครื่องหมายคืนรถเสร็จสิ้นแล้ว'
      );
      onDataChanged();
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleAdminDeleteBooking = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    try {
      const { error } = await supabase
        .from('car_bookings')
        .delete()
        .eq('id', bookingId);

      if (error) {
        notify('err', `ลบรายการไม่สำเร็จ: ${error.message}`);
        return;
      }

      setConfirmDeleteId(null);
      notify('ok', 'ลบข้อมูลการจองออกจากระบบแล้ว');
      onDataChanged();
    } finally {
      setBusyBookingId(null);
    }
  };

  // --- Tab 2 Handlers ---
  const startEditingVehicle = (v: CarVehicle) => {
    setEditingVehicleId(v.id);
    setVehicleDraft({
      name: v.name,
      plate_number: v.plate_number,
      vehicle_type: v.vehicle_type,
      seats: v.seats,
      color_code: v.color_code,
      current_odometer: v.current_odometer,
      status: v.status,
      maintenance_note: v.maintenance_note || '',
      is_messenger_allowed: v.is_messenger_allowed,
    });
  };

  const handleSaveVehicle = async (vehicleId: string) => {
    if (!vehicleDraft) return;
    if (!vehicleDraft.name.trim() || !vehicleDraft.plate_number.trim()) {
      notify('err', 'กรุณาระบุชื่อรถและทะเบียนรถให้ครบถ้วน');
      return;
    }

    setBusyVehicleId(vehicleId);
    try {
      const { error } = await supabase
        .from('car_vehicles')
        .update({
          name: vehicleDraft.name.trim(),
          plate_number: vehicleDraft.plate_number.trim(),
          vehicle_type: vehicleDraft.vehicle_type,
          seats: Number(vehicleDraft.seats) || 4,
          color_code: vehicleDraft.color_code,
          current_odometer: Number(vehicleDraft.current_odometer) || 0,
          status: vehicleDraft.status,
          maintenance_note:
            vehicleDraft.status === 'maintenance'
              ? vehicleDraft.maintenance_note.trim() || null
              : null,
          is_messenger_allowed: vehicleDraft.is_messenger_allowed,
        })
        .eq('id', vehicleId);

      if (error) {
        notify('err', `บันทึกข้อมูลรถไม่สำเร็จ: ${error.message}`);
        return;
      }

      setEditingVehicleId(null);
      setVehicleDraft(null);
      notify('ok', 'บันทึกข้อมูลรถยนต์เรียบร้อยแล้ว');
      onDataChanged();
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleQuickToggleMaintenance = async (v: CarVehicle) => {
    const nextStatus: VehicleStatus =
      v.status === 'available' ? 'maintenance' : 'available';
    setBusyVehicleId(v.id);
    try {
      const { error } = await supabase
        .from('car_vehicles')
        .update({
          status: nextStatus,
          maintenance_note:
            nextStatus === 'maintenance'
              ? v.maintenance_note || 'อยู่ระหว่างตรวจเช็ค/ซ่อมบำรุง'
              : null,
        })
        .eq('id', v.id);

      if (error) {
        notify('err', `เปลี่ยนสถานะรถไม่สำเร็จ: ${error.message}`);
        return;
      }

      notify(
        'ok',
        nextStatus === 'maintenance'
          ? `ตั้งค่า "${v.name}" เป็นส่งซ่อม/งดใช้ชั่วคราวแล้ว`
          : `เปิดให้บริการ "${v.name}" ตามปกติแล้ว`
      );
      onDataChanged();
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleCreateNewVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVehicle.name.trim() || !newVehicle.plate_number.trim()) {
      notify('err', 'กรุณาระบุชื่อรถและทะเบียนรถ');
      return;
    }

    setBusyVehicleId('new');
    try {
      const { error } = await supabase.from('car_vehicles').insert({
        name: newVehicle.name.trim(),
        plate_number: newVehicle.plate_number.trim(),
        vehicle_type: newVehicle.vehicle_type,
        seats: Number(newVehicle.seats) || 4,
        color_code: newVehicle.color_code,
        current_odometer: Number(newVehicle.current_odometer) || 0,
        status: newVehicle.status,
        maintenance_note:
          newVehicle.status === 'maintenance'
            ? newVehicle.maintenance_note.trim() || null
            : null,
        is_messenger_allowed: newVehicle.is_messenger_allowed,
      });

      if (error) {
        notify('err', `เพิ่มรถใหม่ไม่สำเร็จ: ${error.message}`);
        return;
      }

      setShowAddVehicle(false);
      setNewVehicle({
        name: '',
        plate_number: '',
        vehicle_type: 'sedan',
        seats: 4,
        color_code: '#059669',
        current_odometer: 0,
        status: 'available',
        maintenance_note: '',
        is_messenger_allowed: true,
      });
      notify('ok', 'เพิ่มรถยนต์คันใหม่เข้าสู่ระบบเรียบร้อยแล้ว');
      onDataChanged();
    } finally {
      setBusyVehicleId(null);
    }
  };

  // --- Tab 3 CSV Export ---
  const handleExportCsv = () => {
    const escapeCsv = (val: string | number | null | undefined): string => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'วันที่ออกเดินทาง',
      'วัน-เวลาเริ่มต้น',
      'วัน-เวลาสิ้นสุด',
      'รถยนต์',
      'ทะเบียนรถ',
      'แผนก',
      'ผู้จอง',
      'เบอร์ติดต่อ',
      'สถานที่ปลายทาง',
      'วัตถุประสงค์',
      'การขับรถ',
      'สถานะ',
      'ไมล์เริ่มต้น (กม.)',
      'ไมล์สิ้นสุด (กม.)',
      'ระยะทางรวม (กม.)',
      'ระดับน้ำมันคืนรถ',
      'หมายเหตุคืนรถ',
      'ช่องทางจอง',
    ];

    const rows = reportBookings.map((b) => {
      const v = vehicleMap.get(b.vehicle_id);
      const start = new Date(b.start_time);
      const end = new Date(b.end_time);
      const dist =
        b.start_odometer !== null &&
        b.end_odometer !== null &&
        b.end_odometer >= b.start_odometer
          ? b.end_odometer - b.start_odometer
          : '';

      return [
        formatShortThaiDateWithYear(start),
        `${toLocalDateString(start)} ${start.toTimeString().slice(0, 5)}`,
        `${toLocalDateString(end)} ${end.toTimeString().slice(0, 5)}`,
        v?.name || '-',
        v?.plate_number || '-',
        b.department,
        b.booker_name,
        b.phone_ext,
        b.destination,
        b.purpose,
        b.driver_type === 'driver' ? 'ขอพนักงานขับรถ' : 'ขับเอง',
        BOOKING_STATUS_LABELS[b.status],
        b.start_odometer ?? '',
        b.end_odometer ?? '',
        dist,
        b.fuel_level ?? '',
        b.return_note ?? '',
        b.source_app,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const todayStr = toLocalDateString(new Date());

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `tpp-car-report-${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              ระบบจัดการรถยนต์ส่วนกลาง (Admin Panel)
            </h2>
            <p className="text-xs text-slate-500">
              จัดการคิวจอง ตั้งค่าสถานะรถยนต์ และออกรายงานการใช้รถประจำเดือน
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLockAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              ล็อกระบบแอดมิน
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white px-5">
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition sm:text-sm ${
              activeTab === 'bookings'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>รายการจองทั้งหมด ({bookings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fleet')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition sm:text-sm ${
              activeTab === 'fleet'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Car className="h-4 w-4" />
            <span>จัดการรถยนต์ ({vehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition sm:text-sm ${
              activeTab === 'reports'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>รายงานการใช้รถ & Export CSV</span>
          </button>
        </div>

        {/* Toast Feedback */}
        {feedback && (
          <div
            className={`mx-5 mt-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* ================= TAB 1: ALL BOOKINGS ================= */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อผู้จอง, แผนก, ปลายทาง, ทะเบียนรถ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <select
                  value={vehicleFilter}
                  onChange={(e) => setVehicleFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">รถยนต์ทั้งหมด</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.plate_number})
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | BookingStatus)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">สถานะทั้งหมด</option>
                  <option value="confirmed">ยืนยันแล้ว</option>
                  <option value="completed">เสร็จสิ้น (คืนรถแล้ว)</option>
                  <option value="cancelled">ยกเลิกแล้ว</option>
                </select>
              </div>

              {/* Bookings List */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {filteredBookings.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    ไม่พบรายการจองตามเงื่อนไขที่ค้นหา
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-bold">วัน-เวลา</th>
                          <th className="px-4 py-3 font-bold">รถยนต์</th>
                          <th className="px-4 py-3 font-bold">ปลายทาง / วัตถุประสงค์</th>
                          <th className="px-4 py-3 font-bold">ผู้จอง / แผนก</th>
                          <th className="px-4 py-3 font-bold">สถานะ</th>
                          <th className="px-4 py-3 text-right font-bold">จัดการ (Admin Override)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredBookings.map((b) => {
                          const v = vehicleMap.get(b.vehicle_id);
                          const isBusy = busyBookingId === b.id;

                          return (
                            <tr key={b.id} className="hover:bg-slate-50/80">
                              <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                                <div>{formatBookingTimeRange(b.start_time, b.end_time)}</div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  PIN: <span className="font-mono font-semibold">{b.pin_code}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: v?.color_code || '#2563eb' }}
                                  />
                                  <div>
                                    <div className="font-bold text-slate-900">
                                      {v?.name || '-'}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {v?.plate_number || '-'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="max-w-xs px-4 py-3">
                                <div className="truncate font-semibold text-slate-900">
                                  {b.destination}
                                </div>
                                <div className="truncate text-[11px] text-slate-500">
                                  {b.purpose} •{' '}
                                  {b.driver_type === 'driver' ? '⚠️ ขอคนขับ' : 'ขับเอง'}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900">
                                  {b.booker_name} ({b.phone_ext})
                                </div>
                                <div className="text-[11px] text-slate-500">{b.department}</div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    b.status === 'completed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : b.status === 'cancelled'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-blue-100 text-blue-800'
                                  }`}
                                >
                                  {BOOKING_STATUS_LABELS[b.status]}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                {confirmDeleteId === b.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleAdminDeleteBooking(b.id)}
                                      className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                                    >
                                      ยืนยันลบ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    {b.status === 'confirmed' && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleAdminUpdateBookingStatus(b, 'completed')
                                          }
                                          title="ทำเครื่องหมายว่าเสร็จสิ้น"
                                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                        >
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          เสร็จสิ้น
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleAdminUpdateBookingStatus(b, 'cancelled')
                                          }
                                          title="ยกเลิกการจอง"
                                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                        >
                                          <XCircle className="h-3.5 w-3.5" />
                                          ยกเลิก
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteId(b.id)}
                                      title="ลบรายการออกจากฐานข้อมูล"
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      ลบ
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 2: FLEET MANAGEMENT ================= */}
          {activeTab === 'fleet' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    รายการรถยนต์ส่วนกลางทั้งหมด
                  </h3>
                  <p className="text-xs text-slate-500">
                    แก้ไขทะเบียน เลขไมล์ สีประจำรถ หรือสลับสถานะส่งซ่อมบำรุงได้ทันที
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddVehicle((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  เพิ่มรถคันใหม่
                </button>
              </div>

              {/* Add New Vehicle Form */}
              {showAddVehicle && (
                <form
                  onSubmit={handleCreateNewVehicle}
                  className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-3.5"
                >
                  <h4 className="text-sm font-bold text-blue-950">เพิ่มรถยนต์ส่วนกลางคันใหม่</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        ชื่อเรียก / รุ่นรถ *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="เช่น Toyota Commuter (รถตู้)"
                        value={newVehicle.name}
                        onChange={(e) =>
                          setNewVehicle({ ...newVehicle, name: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        ทะเบียนรถ *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="เช่น ฮภ 9999"
                        value={newVehicle.plate_number}
                        onChange={(e) =>
                          setNewVehicle({ ...newVehicle, plate_number: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        ประเภทรถ
                      </label>
                      <select
                        value={newVehicle.vehicle_type}
                        onChange={(e) =>
                          setNewVehicle({
                            ...newVehicle,
                            vehicle_type: e.target.value as VehicleType,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {Object.entries(VEHICLE_TYPE_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        จำนวนที่นั่ง
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={newVehicle.seats}
                        onChange={(e) =>
                          setNewVehicle({ ...newVehicle, seats: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        เลขไมล์ปัจจุบัน (กม.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newVehicle.current_odometer}
                        onChange={(e) =>
                          setNewVehicle({
                            ...newVehicle,
                            current_odometer: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        สีประจำรถบนปฏิทิน
                      </label>
                      <div className="flex items-center gap-1.5 pt-1">
                        {PRESET_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewVehicle({ ...newVehicle, color_code: c })}
                            className={`h-6 w-6 rounded-full border-2 ${
                              newVehicle.color_code === c
                                ? 'scale-110 border-slate-900'
                                : 'border-white'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={newVehicle.is_messenger_allowed}
                        onChange={(e) =>
                          setNewVehicle({
                            ...newVehicle,
                            is_messenger_allowed: e.target.checked,
                          })
                        }
                        className="rounded accent-blue-700"
                      />
                      อนุญาตให้ระบบ `tpp-messenger` เลือกใช้รถคันนี้วิ่งงานได้
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddVehicle(false)}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        disabled={busyVehicleId === 'new'}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                      >
                        {busyVehicleId === 'new' && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        บันทึกรถคันใหม่
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Existing Vehicles Cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {vehicles.map((v) => {
                  const isEditingThis = editingVehicleId === v.id && vehicleDraft !== null;
                  const isBusy = busyVehicleId === v.id;

                  return (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                    >
                      {!isEditingThis ? (
                        <div className="space-y-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                                style={{ backgroundColor: v.color_code || '#2563eb' }}
                              >
                                <Car className="h-5 w-5" />
                              </div>
                              <div>
                                <h4 className="text-sm font-bold text-slate-900">{v.name}</h4>
                                <p className="text-xs text-slate-500">
                                  ทะเบียน <strong className="text-slate-800">{v.plate_number}</strong>{' '}
                                  • {VEHICLE_TYPE_LABELS[v.vehicle_type]} ({v.seats} ที่นั่ง)
                                </p>
                              </div>
                            </div>

                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                v.status === 'available'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                              }`}
                            >
                              {v.status === 'available' ? 'พร้อมใช้งาน' : 'ส่งซ่อม / งดใช้'}
                            </span>
                          </div>

                          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                            <div>
                              เลขไมล์ล่าสุด:{' '}
                              <strong className="text-slate-900">
                                {v.current_odometer.toLocaleString()} กม.
                              </strong>
                            </div>
                            <div>
                              เชื่อมต่อระบบแมสเซนเจอร์:{' '}
                              <strong className="text-slate-800">
                                {v.is_messenger_allowed ? 'อนุญาต' : 'ไม่อนุญาต'}
                              </strong>
                            </div>
                            {v.status === 'maintenance' && v.maintenance_note && (
                              <div className="text-red-700">
                                หมายเหตุซ่อมบำรุง: <strong>{v.maintenance_note}</strong>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickToggleMaintenance(v)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                v.status === 'available'
                                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              {v.status === 'available'
                                ? 'ตั้งเป็นส่งซ่อม / งดใช้'
                                : 'เปิดพร้อมใช้งานปกติ'}
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditingVehicle(v)}
                              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              แก้ไขข้อมูลรถ
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Edit Vehicle Inline Form */
                        <div className="space-y-3 text-xs">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">ชื่อรถ</label>
                              <input
                                type="text"
                                value={vehicleDraft.name}
                                onChange={(e) =>
                                  setVehicleDraft({ ...vehicleDraft, name: e.target.value })
                                }
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">
                                ทะเบียนรถ
                              </label>
                              <input
                                type="text"
                                value={vehicleDraft.plate_number}
                                onChange={(e) =>
                                  setVehicleDraft({
                                    ...vehicleDraft,
                                    plate_number: e.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">ประเภทรถ</label>
                              <select
                                value={vehicleDraft.vehicle_type}
                                onChange={(e) =>
                                  setVehicleDraft({
                                    ...vehicleDraft,
                                    vehicle_type: e.target.value as VehicleType,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                              >
                                {Object.entries(VEHICLE_TYPE_LABELS).map(([val, label]) => (
                                  <option key={val} value={val}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="mb-1 block font-bold text-slate-700">
                                  ที่นั่ง
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={vehicleDraft.seats}
                                  onChange={(e) =>
                                    setVehicleDraft({
                                      ...vehicleDraft,
                                      seats: Number(e.target.value),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block font-bold text-slate-700">
                                  เลขไมล์ (กม.)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={vehicleDraft.current_odometer}
                                  onChange={(e) =>
                                    setVehicleDraft({
                                      ...vehicleDraft,
                                      current_odometer: Number(e.target.value),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block font-bold text-slate-700">
                              สีประจำรถบนปฏิทิน
                            </label>
                            <div className="flex items-center gap-2">
                              {PRESET_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() =>
                                    setVehicleDraft({ ...vehicleDraft, color_code: c })
                                  }
                                  className={`h-6 w-6 rounded-full border-2 ${
                                    vehicleDraft.color_code === c
                                      ? 'scale-110 border-slate-900'
                                      : 'border-white'
                                  }`}
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                              <input
                                type="color"
                                value={vehicleDraft.color_code}
                                onChange={(e) =>
                                  setVehicleDraft({
                                    ...vehicleDraft,
                                    color_code: e.target.value,
                                  })
                                }
                                className="h-6 w-8 cursor-pointer rounded border border-slate-300"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">
                                สถานะการให้บริการ
                              </label>
                              <select
                                value={vehicleDraft.status}
                                onChange={(e) =>
                                  setVehicleDraft({
                                    ...vehicleDraft,
                                    status: e.target.value as VehicleStatus,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                              >
                                <option value="available">พร้อมใช้งาน (Available)</option>
                                <option value="maintenance">ส่งซ่อม / งดให้บริการ (Maintenance)</option>
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">
                                หมายเหตุซ่อมบำรุง
                              </label>
                              <input
                                type="text"
                                placeholder="เช่น เช็คระยะศูนย์บริการ ถึง 15 ธ.ค."
                                value={vehicleDraft.maintenance_note}
                                onChange={(e) =>
                                  setVehicleDraft({
                                    ...vehicleDraft,
                                    maintenance_note: e.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                              />
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 pt-1 font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={vehicleDraft.is_messenger_allowed}
                              onChange={(e) =>
                                setVehicleDraft({
                                  ...vehicleDraft,
                                  is_messenger_allowed: e.target.checked,
                                })
                              }
                              className="rounded accent-blue-700"
                            />
                            อนุญาตให้ระบบ `tpp-messenger` เลือกใช้ส่งเอกสาร/สินค้าได้
                          </label>

                          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVehicleId(null);
                                setVehicleDraft(null);
                              }}
                              className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSaveVehicle(v.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-1.5 font-semibold text-white"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              บันทึก
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= TAB 3: REPORTS & CSV EXPORT ================= */}
          {activeTab === 'reports' && (
            <div className="space-y-5">
              {/* Report Filter Bar */}
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      ตั้งแต่วันที่
                    </label>
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={(e) => setReportStartDate(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      ถึงวันที่
                    </label>
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      เลือกรถยนต์
                    </label>
                    <select
                      value={reportVehicleId}
                      onChange={(e) => setReportVehicleId(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                    >
                      <option value="all">รถยนต์ทุกคัน</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.plate_number})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={reportBookings.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Export Excel (.CSV)
                </button>
              </div>

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <ClipboardList className="h-4 w-4 text-blue-600" />
                    จำนวนเที่ยวการเดินทางทั้งหมด
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {reportStats.totalTrips.toLocaleString()}{' '}
                    <span className="text-sm font-medium text-slate-500">เที่ยว</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Gauge className="h-4 w-4 text-emerald-600" />
                    ระยะทางรวมที่บันทึกไมล์แล้ว
                  </div>
                  <p className="mt-2 text-3xl font-bold text-emerald-700">
                    {reportStats.totalDistance.toLocaleString()}{' '}
                    <span className="text-sm font-medium text-slate-500">กม.</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Building2 className="h-4 w-4 text-amber-600" />
                    แผนกที่ใช้งาน (แยกตามฝ่าย)
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {reportStats.byDepartment.length}{' '}
                    <span className="text-sm font-medium text-slate-500">แผนก</span>
                  </p>
                </div>
              </div>

              {/* Department Breakdown */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h4 className="mb-3 text-sm font-bold text-slate-900">
                  สรุปการใช้รถแยกตามฝ่าย / แผนก
                </h4>
                {reportStats.byDepartment.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    ไม่มีข้อมูลการเดินทางในช่วงวันที่ที่เลือก
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {reportStats.byDepartment.map(([dept, info]) => (
                      <div
                        key={dept}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <span className="truncate font-semibold text-slate-800">{dept}</span>
                        <span className="shrink-0 font-bold text-blue-700">
                          {info.trips} เที่ยว • {info.distance.toLocaleString()} กม.
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Preview Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-800">
                  รายการในรายงาน ({reportBookings.length} รายการ)
                </div>
                {reportBookings.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    ไม่มีรายการในช่วงเวลาที่เลือก
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5 font-bold">วัน-เวลา</th>
                          <th className="px-4 py-2.5 font-bold">รถยนต์</th>
                          <th className="px-4 py-2.5 font-bold">แผนก / ผู้จอง</th>
                          <th className="px-4 py-2.5 font-bold">ปลายทาง</th>
                          <th className="px-4 py-2.5 text-right font-bold">ระยะทาง (กม.)</th>
                          <th className="px-4 py-2.5 font-bold">น้ำมันคืนรถ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportBookings.map((b) => {
                          const v = vehicleMap.get(b.vehicle_id);
                          const dist =
                            b.start_odometer !== null &&
                            b.end_odometer !== null &&
                            b.end_odometer >= b.start_odometer
                              ? b.end_odometer - b.start_odometer
                              : null;

                          return (
                            <tr key={b.id}>
                              <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                                {formatBookingTimeRange(b.start_time, b.end_time)}
                              </td>
                              <td className="px-4 py-2.5 font-medium text-slate-900">
                                {v ? `${v.name} (${v.plate_number})` : '-'}
                              </td>
                              <td className="px-4 py-2.5 text-slate-700">
                                {b.department} • {b.booker_name}
                              </td>
                              <td className="px-4 py-2.5 text-slate-800">{b.destination}</td>
                              <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                                {dist !== null ? dist.toLocaleString() : '-'}
                              </td>
                              <td className="px-4 py-2.5 text-slate-700">
                                {b.fuel_level || '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
