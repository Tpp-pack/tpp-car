const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_WEEKDAYS_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

export const THAI_WEEKDAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatTimeHHmm(dateOrIso: Date | string): string {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatShortThaiDate(dateOrIso: Date | string): string {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}`;
}

export function formatShortThaiDateWithYear(dateOrIso: Date | string): string {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  const beYear = (d.getFullYear() + 543) % 100;
  return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]} ${beYear}`;
}

export function formatReturnDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]} ${formatTimeHHmm(d)} น.`;
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatBookingTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);

  if (isSameLocalDay(start, end)) {
    return `${formatShortThaiDate(start)} ${formatTimeHHmm(start)} - ${formatTimeHHmm(end)} น.`;
  }

  return `${formatShortThaiDate(start)} ${formatTimeHHmm(start)} - ${formatShortThaiDate(end)} ${formatTimeHHmm(end)} น.`;
}

export function formatMonthYearBE(year: number, monthIndex: number): string {
  return `${THAI_MONTHS_FULL[monthIndex]} พ.ศ. ${year + 543}`;
}

export function formatFullThaiDate(date: Date): string {
  return `${THAI_WEEKDAYS_FULL[date.getDay()]}ที่ ${date.getDate()} ${THAI_MONTHS_FULL[date.getMonth()]} พ.ศ. ${date.getFullYear() + 543}`;
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalTimeString(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function combineDateAndTimeToISO(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const d = new Date(year, month - 1, day, hour, minute, 0, 0);
  return d.toISOString();
}

export function doesBookingFallOnDate(startIso: string, endIso: string, targetDate: Date): boolean {
  const dayStart = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    0,
    0,
    0,
    0
  );
  const dayEnd = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    23,
    59,
    59,
    999
  );

  const start = new Date(startIso);
  const end = new Date(endIso);

  // Exclude exact midnight end boundary on subsequent day (e.g. ends at 00:00)
  return start <= dayEnd && end > dayStart;
}
