export type VehicleType = 'sedan' | 'pickup' | 'van' | 'motorcycle';

export type VehicleStatus = 'available' | 'maintenance';

export type DriverType = 'self' | 'driver';

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type FuelLevel = 'E' | '1/4' | '1/2' | '3/4' | 'F';

export type SourceApp = 'tpp-car' | 'tpp-messenger';

export interface CarVehicle {
  id: string;
  name: string;
  plate_number: string;
  vehicle_type: VehicleType;
  seats: number;
  color_code: string;
  current_odometer: number;
  status: VehicleStatus;
  maintenance_note: string | null;
  is_messenger_allowed: boolean;
  created_at: string;
  updated_at: string;
}

export interface CarBooking {
  id: string;
  vehicle_id: string;
  department: string;
  booker_name: string;
  phone_ext: string;
  pin_code: string;
  start_time: string;
  end_time: string;
  destination: string;
  purpose: string;
  driver_type: DriverType;
  source_app: SourceApp;
  status: BookingStatus;
  start_odometer: number | null;
  end_odometer: number | null;
  fuel_level: FuelLevel | null;
  return_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface CarBookingWithVehicle extends CarBooking {
  vehicle?: CarVehicle | null;
}

export interface AppSettings {
  admin_pin: string;
  telegram_bot_token: string;
  telegram_chat_id: string;
}

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  sedan: 'รถเก๋ง',
  pickup: 'รถกระบะ',
  van: 'รถตู้',
  motorcycle: 'รถจักรยานยนต์',
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'รอดำเนินการ',
  confirmed: 'ยืนยันแล้ว',
  completed: 'คืนรถแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

export const FUEL_LEVEL_OPTIONS: { value: FuelLevel; label: string; desc: string }[] = [
  { value: 'E', label: 'E', desc: 'ไฟเตือน / แดง' },
  { value: '1/4', label: '1/4', desc: '1 ส่วน 4' },
  { value: '1/2', label: '1/2', desc: 'ครึ่งถัง' },
  { value: '3/4', label: '3/4', desc: '3 ส่วน 4' },
  { value: 'F', label: 'F', desc: 'เต็มถัง' },
];
