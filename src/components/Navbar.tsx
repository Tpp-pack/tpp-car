import { Car, Plus, Settings, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  onOpenNewBooking: () => void;
  onOpenAdmin: () => void;
  isAdminUnlocked: boolean;
}

export function Navbar({ onOpenNewBooking, onOpenAdmin, isAdminUnlocked }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="TPP Logo"
              className="h-full w-full object-contain"
            />
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-white ring-2 ring-white">
              <Car className="h-3 w-3" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                TPP Car Booking
              </h1>
              <span className="hidden rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 sm:inline-block">
                ส่วนกลาง
              </span>
            </div>
            <p className="text-xs text-slate-500 sm:text-sm">
              ระบบจองรถยนต์ส่วนกลาง • บมจ. ไทยบรรจุภัณฑ์และการพิมพ์
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenNewBooking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 active:scale-[0.99] sm:px-4"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>จองรถ</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            title={isAdminUnlocked ? 'เปิดหน้าผู้ดูแลระบบ' : 'ตั้งค่า / ผู้ดูแลระบบ (PIN)'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              isAdminUnlocked
                ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {isAdminUnlocked ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Settings className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
