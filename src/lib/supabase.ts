import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

/**
 * Mode demo aktif bila kredensial Supabase belum diisi.
 * Seluruh data disimpan di localStorage sehingga aplikasi tetap dapat
 * dijalankan tanpa backend (untuk presentasi / pengembangan UI).
 */
export const isDemoMode = !url || !anonKey;

export const supabase: SupabaseClient | null = isDemoMode
  ? null
  : createClient(url as string, anonKey as string, {
      auth: { persistSession: false },
    });
