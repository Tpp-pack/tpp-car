import { useEffect } from 'react';
import { Delete, RotateCcw } from 'lucide-react';

interface PinKeypadProps {
  value: string;
  onChange: (newValue: string) => void;
  onComplete?: (pin: string) => void;
  error?: string | null;
  disabled?: boolean;
  enableKeyboard?: boolean;
}

export function PinKeypad({
  value,
  onChange,
  onComplete,
  error,
  disabled = false,
  enableKeyboard = true,
}: PinKeypadProps) {
  const handleDigit = (digit: string) => {
    if (disabled || value.length >= 4) return;
    const next = value + digit;
    onChange(next);
    if (next.length === 4 && onComplete) {
      onComplete(next);
    }
  };

  const handleBackspace = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled) return;
    onChange('');
  };

  useEffect(() => {
    if (!enableKeyboard || disabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (value.length < 4) {
          const next = value + e.key;
          onChange(next);
          if (next.length === 4 && onComplete) {
            onComplete(next);
          }
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (value.length > 0) {
          onChange(value.slice(0, -1));
        }
      } else if (e.key === 'Delete') {
        e.preventDefault();
        onChange('');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, disabled, value, onChange, onComplete]);

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="mx-auto w-full max-w-[260px] select-none">
      {/* 4 Dot Indicators */}
      <div className="mb-3 flex items-center justify-center gap-4 py-2">
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                error
                  ? 'border-red-500 bg-red-500/20'
                  : filled
                    ? 'scale-110 border-blue-700 bg-blue-700'
                    : 'border-slate-300 bg-slate-100'
              }`}
            />
          );
        })}
      </div>

      {error ? (
        <p className="mb-3 text-center text-xs font-semibold text-red-600">{error}</p>
      ) : (
        <p className="mb-3 text-center text-xs text-slate-500">
          กดตัวเลข 4 หลัก (รองรับการพิมพ์จากคีย์บอร์ด)
        </p>
      )}

      {/* Numeric Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        {digits.map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabled}
            onClick={() => handleDigit(digit)}
            className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-bold text-slate-800 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50 active:scale-95 disabled:opacity-50"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleClear}
          title="ล้างทั้งหมด"
          className="flex h-12 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          ล้าง
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleDigit('0')}
          className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-bold text-slate-800 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50 active:scale-95 disabled:opacity-50"
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleBackspace}
          title="ลบหลักสุดท้าย"
          className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 active:scale-95 disabled:opacity-40"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
