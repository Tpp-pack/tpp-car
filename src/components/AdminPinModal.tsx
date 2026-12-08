import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { PinKeypad } from './PinKeypad';

interface AdminPinModalProps {
  isOpen: boolean;
  adminPin: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminPinModal({
  isOpen,
  adminPin,
  onClose,
  onSuccess,
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleComplete = (enteredPin: string) => {
    const expected = adminPin || '1234';
    if (enteredPin === expected) {
      setError(null);
      onSuccess();
    } else {
      setError('รหัสผู้ดูแลระบบไม่ถูกต้อง');
      setTimeout(() => {
        setPin('');
      }, 350);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            เข้าสู่ระบบผู้ดูแล (Admin Panel)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            กรุณากรอกรหัส Admin PIN 4 หลักเพื่อจัดการรถยนต์และดูรายงาน
          </p>
        </div>

        <PinKeypad
          value={pin}
          onChange={(v) => {
            setError(null);
            setPin(v);
          }}
          onComplete={handleComplete}
          error={error}
        />
      </div>
    </div>
  );
}
