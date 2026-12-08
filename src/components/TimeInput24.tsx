import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime24(value: string): boolean {
  return TIME_24H_REGEX.test(value);
}

function formatTimeTyping(raw: string): string {
  // Strip everything except digits and ':'
  const cleaned = raw.replace(/[^\d:]/g, '');

  if (cleaned.includes(':')) {
    const [hPart = '', ...rest] = cleaned.split(':');
    const mPart = rest.join('');
    return `${hPart.slice(0, 2)}:${mPart.slice(0, 2)}`;
  }

  const digits = cleaned.slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }

  if (digits.length === 3) {
    const firstTwo = Number(digits.slice(0, 2));
    if (firstTwo > 23) {
      // e.g. typing "830" -> "08:30"
      return `0${digits[0]}:${digits.slice(1, 3)}`;
    }
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  }

  return `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
}

function normalizeTimeOnBlur(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (trimmed.includes(':')) {
    const [h = '', m = ''] = trimmed.split(':');
    if (h.length > 0 && h.length <= 2 && m.length <= 2) {
      const paddedH = h.padStart(2, '0');
      const paddedM = m.length === 0 ? '00' : m.length === 1 ? `${m}0` : m;
      return `${paddedH}:${paddedM}`;
    }
    return trimmed;
  }

  // Pure digits on blur: e.g. "9" -> "09:00", "17" -> "17:00"
  if (/^\d{1,2}$/.test(trimmed)) {
    return `${trimmed.padStart(2, '0')}:00`;
  }

  return formatTimeTyping(trimmed);
}

interface TimeInput24Props {
  value: string;
  onChange: (newValue: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function TimeInput24({
  value,
  onChange,
  required = false,
  disabled = false,
  className = '',
  ariaLabel = 'เวลา (รูปแบบ 24 ชั่วโมง HH:mm)',
}: TimeInput24Props) {
  const [text, setText] = useState(value);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    setText(value);
  }, [value]);

  // Show invalid state immediately if 5 chars entered & out of 00:00-23:59, or on blur if incomplete/invalid
  const isCompleteLength = text.length === 5;
  const isInvalid =
    (isCompleteLength && !isValidTime24(text)) ||
    (touched && (required ? !isValidTime24(text) : text.length > 0 && !isValidTime24(text)));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatTimeTyping(e.target.value);
    setText(formatted);
    onChange(formatted);
  };

  const handleBlur = () => {
    setTouched(true);
    const normalized = normalizeTimeOnBlur(text);
    setText(normalized);
    onChange(normalized);
  };

  return (
    <div className={className}>
      <div className="relative">
        <Clock
          className={`pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
            isInvalid ? 'text-red-500' : 'text-slate-400'
          }`}
        />
        <input
          type="text"
          inputMode="numeric"
          maxLength={5}
          placeholder="HH:mm"
          aria-label={ariaLabel}
          aria-invalid={isInvalid}
          required={required}
          disabled={disabled}
          value={text}
          onChange={handleChange}
          onBlur={handleBlur}
          onFocus={(e) => e.currentTarget.select()}
          className={`w-full rounded-lg border bg-white py-2 pr-2.5 pl-8 font-mono text-xs font-semibold tracking-wide text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none disabled:bg-slate-100 ${
            isInvalid
              ? 'border-red-400 bg-red-50/40 text-red-900 focus:border-red-600'
              : 'border-slate-300 focus:border-blue-600'
          }`}
        />
      </div>
      {isInvalid && (
        <p className="mt-1 text-[10px] font-medium text-red-600">
          ระบุเวลา 00:00 - 23:59
        </p>
      )}
    </div>
  );
}
