import { Car, Plus, Settings, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  onOpenNewBooking: () => void;
  onOpenAdmin: () => void;
  isAdminUnlocked: boolean;
}

export function Navbar({ onOpenNewBooking, onOpenAdmin, isAdminUnlocked }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <a
            href="https://portal.tpppack.com/"
            title="กลับหน้าหลัก TPP Portal"
            aria-label="กลับหน้าหลัก TPP Portal"
            className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs transition hover:border-blue-400 hover:shadow-sm active:scale-95"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="TPP Logo"
              className="h-full w-full object-contain"
            />
            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-700 text-white ring-2 ring-white">
              <Car className="h-2.5 w-2.5" />
            </span>
          </a>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                TPP Car Booking
              </h1>
              <span className="hidden rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 sm:inline-block">
                ส่วนกลาง
              </span>
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              ระบบจองรถยนต์ส่วนกลาง • บมจ. ไทยบรรจุภัณฑ์และการพิมพ์
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenNewBooking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 active:scale-[0.99] sm:px-3.5 sm:text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>จองรถ</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            title={isAdminUnlocked ? 'เปิดหน้าผู้ดูแลระบบ' : 'ตั้งค่า / ผู้ดูแลระบบ (PIN)'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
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
