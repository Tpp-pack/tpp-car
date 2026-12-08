import { supabase, isSupabaseConfigured } from './supabase';
import type { AppSettings } from '../types/database';

export const FALLBACK_DEPARTMENTS: string[] = [
  'ฝ่ายบริหาร/ธุรการ',
  'ฝ่ายบัญชี/การเงิน',
  'ฝ่ายขาย/การตลาด',
  'ฝ่ายผลิต',
  'ฝ่ายควบคุมคุณภาพ (QC/QA)',
  'ฝ่ายคลังสินค้า/จัดส่ง',
  'ฝ่ายวิศวกรรม/ซ่อมบำรุง',
  'ฝ่ายเทคโนโลยีสารสนเทศ (IT)',
  'ฝ่ายทรัพยากรบุคคล (HR)',
];

/**
 * Read-only helper for public.departments (shared with tpp-messenger).
 * Supports flexible column names: name, department_name, or title.
 */
export async function fetchDepartments(): Promise<string[]> {
  if (!isSupabaseConfigured) {
    return FALLBACK_DEPARTMENTS;
  }

  try {
    const { data, error } = await supabase.from('departments').select('*');
    if (error || !data || data.length === 0) {
      return FALLBACK_DEPARTMENTS;
    }

    const extracted = data
      .filter((row: Record<string, unknown>) => {
        if (typeof row.is_active === 'boolean' && !row.is_active) return false;
        if (typeof row.active === 'boolean' && !row.active) return false;
        return true;
      })
      .map((row: Record<string, unknown>) => {
        const raw = row.name ?? row.department_name ?? row.title ?? row.dept_name;
        return typeof raw === 'string' ? raw.trim() : '';
      })
      .filter((name: string) => name.length > 0);

    const unique = Array.from(new Set(extracted));
    return unique.length > 0 ? unique : FALLBACK_DEPARTMENTS;
  } catch {
    return FALLBACK_DEPARTMENTS;
  }
}

/**
 * Read-only helper for public.app_settings (shared with tpp-messenger).
 * Supports both key-value rows ({ key, value }) and single-row column schemas.
 */
export async function fetchAppSettings(): Promise<AppSettings> {
  const envDefaults: AppSettings = {
    admin_pin: (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '1234',
    telegram_bot_token: (import.meta.env.VITE_TELEGRAM_BOT_TOKEN as string | undefined)?.trim() || '',
    telegram_chat_id: (import.meta.env.VITE_TELEGRAM_CHAT_ID as string | undefined)?.trim() || '',
  };

  if (!isSupabaseConfigured) {
    return envDefaults;
  }

  try {
    const { data, error } = await supabase.from('app_settings').select('*');
    if (error || !data || data.length === 0) {
      return envDefaults;
    }

    const kvMap: Record<string, string> = {};

    for (const row of data as Record<string, unknown>[]) {
      // Handle key-value table layout: { key: 'admin_pin', value: '1234' }
      const rowKey =
        typeof row.key === 'string'
          ? row.key
          : typeof row.setting_key === 'string'
            ? row.setting_key
            : null;

      if (rowKey) {
        const rawVal = row.value ?? row.setting_value;
        if (rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '') {
          kvMap[rowKey.trim()] = String(rawVal).trim();
        }
      }

      // Handle single-row column layout: { admin_pin, telegram_bot_token, car_telegram_chat_id, telegram_chat_id }
      for (const col of [
        'admin_pin',
        'telegram_bot_token',
        'car_telegram_chat_id',
        'telegram_chat_id',
      ]) {
        const val = row[col];
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          kvMap[col] = String(val).trim();
        }
      }
    }

    return {
      admin_pin: kvMap.admin_pin || envDefaults.admin_pin,
      telegram_bot_token: kvMap.telegram_bot_token || envDefaults.telegram_bot_token,
      telegram_chat_id:
        kvMap.car_telegram_chat_id || kvMap.telegram_chat_id || envDefaults.telegram_chat_id,
    };
  } catch {
    return envDefaults;
  }
}
