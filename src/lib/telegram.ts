import type { CarBooking, CarVehicle } from '../types/database';
import { fetchAppSettings } from './sharedData';
import { formatBookingTimeRange } from './dateUtils';

export type CarTelegramEventType = 'created' | 'updated' | 'cancelled' | 'returned';

function escapeHtml(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendCarTelegramNotification(
  eventType: CarTelegramEventType,
  booking: CarBooking,
  vehicle: CarVehicle
): Promise<void> {
  try {
    const settings = await fetchAppSettings();
    const token = settings.telegram_bot_token;
    const chatId = settings.telegram_chat_id;

    if (!token || !chatId) {
      return;
    }

    const vehicleLabel = `${escapeHtml(vehicle.name)} (${escapeHtml(vehicle.plate_number)})`;
    const timeRange = escapeHtml(formatBookingTimeRange(booking.start_time, booking.end_time));
    const bookerInfo = `${escapeHtml(booking.booker_name)} (${escapeHtml(booking.department)}) โทร. ${escapeHtml(booking.phone_ext)}`;
    const driverText =
      booking.driver_type === 'driver'
        ? '⚠️ <b>ขอพนักงานขับรถ</b>'
        : 'ขับเอง';

    let message = '';

    if (eventType === 'created') {
      message = [
        '🚗 <b>จองรถยนต์ส่วนกลางใหม่ (TPP Car)</b>',
        '━━━━━━━━━━━━━━━━━━',
        `🚙 <b>รถ:</b> ${vehicleLabel}`,
        `🗓 <b>วัน-เวลา:</b> ${timeRange}`,
        `📍 <b>ปลายทาง:</b> ${escapeHtml(booking.destination)}`,
        `📝 <b>วัตถุประสงค์:</b> ${escapeHtml(booking.purpose)}`,
        `🧑‍✈️ <b>การขับรถ:</b> ${driverText}`,
        `👤 <b>ผู้จอง:</b> ${bookerInfo}`,
      ].join('\n');
    } else if (eventType === 'updated') {
      message = [
        '✏️ <b>แก้ไขข้อมูลการจองรถยนต์ (TPP Car)</b>',
        '━━━━━━━━━━━━━━━━━━',
        `🚙 <b>รถ:</b> ${vehicleLabel}`,
        `🗓 <b>วัน-เวลาใหม่:</b> ${timeRange}`,
        `📍 <b>ปลายทาง:</b> ${escapeHtml(booking.destination)}`,
        `📝 <b>วัตถุประสงค์:</b> ${escapeHtml(booking.purpose)}`,
        `🧑‍✈️ <b>การขับรถ:</b> ${driverText}`,
        `👤 <b>ผู้จอง:</b> ${bookerInfo}`,
      ].join('\n');
    } else if (eventType === 'cancelled') {
      message = [
        '❌ <b>ยกเลิกการจองรถยนต์ (TPP Car)</b>',
        '━━━━━━━━━━━━━━━━━━',
        `🚙 <b>รถ:</b> ${vehicleLabel}`,
        `🗓 <b>ช่วงเวลาเดิม:</b> ${timeRange}`,
        `📍 <b>ปลายทาง:</b> ${escapeHtml(booking.destination)}`,
        `👤 <b>ผู้จอง:</b> ${escapeHtml(booking.booker_name)} (${escapeHtml(booking.department)})`,
      ].join('\n');
    } else if (eventType === 'returned') {
      const endOdo =
        booking.end_odometer !== null && booking.end_odometer !== undefined
          ? `${booking.end_odometer.toLocaleString()} กม.`
          : '-';
      const distance =
        booking.start_odometer !== null &&
        booking.end_odometer !== null &&
        booking.end_odometer >= booking.start_odometer
          ? ` (ระยะทาง ${(booking.end_odometer - booking.start_odometer).toLocaleString()} กม.)`
          : '';
      const lines = [
        '✅ <b>คืนรถยนต์เรียบร้อย (TPP Car)</b>',
        '━━━━━━━━━━━━━━━━━━',
        `🚙 <b>รถ:</b> ${vehicleLabel}`,
        `👤 <b>ผู้คืนรถ:</b> ${escapeHtml(booking.booker_name)} (${escapeHtml(booking.department)})`,
        `🔢 <b>เลขไมล์คืนรถ:</b> ${endOdo}${distance}`,
        `⛽ <b>ระดับน้ำมัน:</b> ${escapeHtml(booking.fuel_level || '-')}`,
      ];
      if (booking.return_note && booking.return_note.trim()) {
        lines.push(`💬 <b>หมายเหตุ:</b> ${escapeHtml(booking.return_note.trim())}`);
      }
      message = lines.join('\n');
    }

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
    });
  } catch (err) {
    console.warn('[Telegram] Notification skipped or failed:', err);
  }
}
