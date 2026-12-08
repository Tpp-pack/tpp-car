import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Database, Loader2, RefreshCw } from 'lucide-react';
import type { CarBooking, CarVehicle } from './types/database';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  FALLBACK_DEPARTMENTS,
  fetchAppSettings,
  fetchDepartments,
} from './lib/sharedData';
import { Navbar } from './components/Navbar';
import { VehicleStatusCards } from './components/VehicleStatusCards';
import { MonthlyCalendar } from './components/MonthlyCalendar';
import { BookingModal } from './components/BookingModal';
import { BookingDetailModal } from './components/BookingDetailModal';
import { AdminPinModal } from './components/AdminPinModal';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [vehicles, setVehicles] = useState<CarVehicle[]>([]);
  const [bookings, setBookings] = useState<CarBooking[]>([]);
  const [departments, setDepartments] = useState<string[]>(FALLBACK_DEPARTMENTS);
  const [adminPin, setAdminPin] = useState<string>(
    (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '1234'
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);

  // Calendar State
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  // Booking Create/Edit Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string | null>(null);
  const [preselectedDate, setPreselectedDate] = useState<Date | null>(null);
  const [editingBooking, setEditingBooking] = useState<CarBooking | null>(null);

  // Booking Detail / Return Car Modal State
  const [selectedBooking, setSelectedBooking] = useState<CarBooking | null>(null);

  // Admin Panel State
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);

  const loadFleetAndBookings = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    try {
      const [vehiclesRes, bookingsRes] = await Promise.all([
        supabase
          .from('car_vehicles')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('car_bookings')
          .select('*')
          .order('start_time', { ascending: true }),
      ]);

      if (vehiclesRes.error) {
        setDbError(vehiclesRes.error.message);
      } else {
        setVehicles((vehiclesRes.data as CarVehicle[]) || []);
        if (!bookingsRes.error) {
          setDbError(null);
        }
      }

      if (bookingsRes.error) {
        setDbError(bookingsRes.error.message);
      } else {
        setBookings((bookingsRes.data as CarBooking[]) || []);
      }
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial Load: Vehicles, Bookings, Shared Departments, Shared App Settings
  useEffect(() => {
    void loadFleetAndBookings();

    void fetchDepartments().then((depts) => {
      setDepartments(depts);
    });

    void fetchAppSettings().then((settings) => {
      if (settings.admin_pin) {
        setAdminPin(settings.admin_pin);
      }
    });
  }, [loadFleetAndBookings]);

  // Supabase Realtime Subscription on car_vehicles & car_bookings
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('tpp-car-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'car_vehicles' },
        () => {
          void loadFleetAndBookings();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'car_bookings' },
        () => {
          void loadFleetAndBookings();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadFleetAndBookings]);

  // Keep selectedBooking synchronized with fresh bookings data
  const liveSelectedBooking = useMemo(() => {
    if (!selectedBooking) return null;
    return bookings.find((b) => b.id === selectedBooking.id) || selectedBooking;
  }, [selectedBooking, bookings]);

  const selectedBookingVehicle = useMemo(() => {
    if (!liveSelectedBooking) return undefined;
    return vehicles.find((v) => v.id === liveSelectedBooking.vehicle_id);
  }, [liveSelectedBooking, vehicles]);

  const handleOpenNewBooking = () => {
    setEditingBooking(null);
    setPreselectedVehicleId(null);
    setPreselectedDate(selectedDate);
    setIsBookingModalOpen(true);
  };

  const handleBookSpecificVehicle = (vehicleId: string) => {
    setEditingBooking(null);
    setPreselectedVehicleId(vehicleId);
    setPreselectedDate(selectedDate);
    setIsBookingModalOpen(true);
  };

  const handleCreateBookingOnDate = (date: Date) => {
    setEditingBooking(null);
    setPreselectedVehicleId(null);
    setPreselectedDate(date);
    setIsBookingModalOpen(true);
  };

  const handleEditVerifiedBooking = (booking: CarBooking) => {
    setSelectedBooking(null);
    setEditingBooking(booking);
    setPreselectedVehicleId(booking.vehicle_id);
    setPreselectedDate(new Date(booking.start_time));
    setIsBookingModalOpen(true);
  };

  const handleOpenAdminClick = () => {
    if (isAdminUnlocked) {
      setIsAdminDashboardOpen(true);
    } else {
      setIsAdminPinModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        onOpenNewBooking={handleOpenNewBooking}
        onOpenAdmin={handleOpenAdminClick}
        isAdminUnlocked={isAdminUnlocked}
      />

      <main className="mx-auto max-w-7xl space-y-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Missing .env Warning Banner */}
        {!isSupabaseConfigured && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-2xs">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h3 className="font-bold">ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล Supabase (.env)</h3>
              <p className="mt-1 text-amber-800">
                กรุณากำหนดค่า <code className="rounded bg-amber-100 px-1.5 py-0.5">VITE_SUPABASE_URL</code>{' '}
                และ <code className="rounded bg-amber-100 px-1.5 py-0.5">VITE_SUPABASE_ANON_KEY</code>{' '}
                ในไฟล์ <code className="rounded bg-amber-100 px-1.5 py-0.5">.env</code> แล้วรีสตาร์ทเซิร์ฟเวอร์อีกครั้ง
              </p>
            </div>
          </div>
        )}

        {/* Database / Schema Setup Notice Banner */}
        {isSupabaseConfigured && dbError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <h3 className="font-bold">แจ้งเตือนการเชื่อมต่อตารางฐานข้อมูล</h3>
                <p className="mt-0.5 text-red-700">
                  {dbError} — หากยังไม่ได้สร้างตาราง <code className="font-mono">car_vehicles</code> และ{' '}
                  <code className="font-mono">car_bookings</code> กรุณารันสคริปต์{' '}
                  <code className="font-mono font-semibold">supabase/schema.sql</code> ใน Supabase SQL Editor
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadFleetAndBookings();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              ลองเชื่อมต่อใหม่
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
            <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              กำลังโหลดข้อมูลรถยนต์และตารางการจอง...
            </p>
          </div>
        ) : (
          <>
            {/* Live Vehicle Status Cards */}
            <VehicleStatusCards
              vehicles={vehicles}
              bookings={bookings}
              onBookVehicle={handleBookSpecificVehicle}
              onSelectActiveBooking={(b) => setSelectedBooking(b)}
            />

            {/* Monthly Calendar & Selected Date Agenda */}
            <MonthlyCalendar
              vehicles={vehicles}
              bookings={bookings}
              currentMonth={currentMonth}
              selectedDate={selectedDate}
              onChangeMonth={setCurrentMonth}
              onSelectDate={(date) => {
                setSelectedDate(date);
                if (
                  date.getMonth() !== currentMonth.getMonth() ||
                  date.getFullYear() !== currentMonth.getFullYear()
                ) {
                  setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                }
              }}
              onSelectBooking={(b) => setSelectedBooking(b)}
              onCreateBookingOnDate={handleCreateBookingOnDate}
            />
          </>
        )}
      </main>

      <footer className="mt-4 border-t border-slate-200 bg-white py-2.5 text-center text-[11px] text-slate-400">
        ระบบจองรถยนต์ส่วนกลาง (TPP Car Booking) • บริษัท ไทยบรรจุภัณฑ์และการพิมพ์ จำกัด (มหาชน)
      </footer>

      {/* Create / Edit Booking Modal */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => {
          setIsBookingModalOpen(false);
          setEditingBooking(null);
        }}
        vehicles={vehicles}
        existingBookings={bookings}
        departments={departments}
        initialVehicleId={preselectedVehicleId}
        initialDate={preselectedDate}
        editingBooking={editingBooking}
        onSaved={() => {
          void loadFleetAndBookings();
        }}
      />

      {/* Booking Detail, PIN Gate & Return Car Modal */}
      <BookingDetailModal
        booking={liveSelectedBooking}
        vehicle={selectedBookingVehicle}
        adminPin={adminPin}
        onClose={() => setSelectedBooking(null)}
        onEditBooking={handleEditVerifiedBooking}
        onUpdated={() => {
          void loadFleetAndBookings();
        }}
      />

      {/* Admin PIN Verification Modal */}
      <AdminPinModal
        isOpen={isAdminPinModalOpen}
        adminPin={adminPin}
        onClose={() => setIsAdminPinModalOpen(false)}
        onSuccess={() => {
          setIsAdminUnlocked(true);
          setIsAdminPinModalOpen(false);
          setIsAdminDashboardOpen(true);
        }}
      />

      {/* Admin Full Fleet & Reporting Panel */}
      <AdminDashboard
        isOpen={isAdminDashboardOpen}
        onClose={() => setIsAdminDashboardOpen(false)}
        onLockAdmin={() => {
          setIsAdminUnlocked(false);
          setIsAdminDashboardOpen(false);
        }}
        vehicles={vehicles}
        bookings={bookings}
        onDataChanged={() => {
          void loadFleetAndBookings();
        }}
      />
    </div>
  );
}
