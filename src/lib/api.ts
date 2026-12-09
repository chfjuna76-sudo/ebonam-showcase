import type { Account, StudentUpdatePayload } from '../types';
import { isDemoMode, supabase } from './supabase';
import {
  demoAdmins,
  demoPasswords,
  demoStudents,
} from './demoData';
import { blobToDataUrl, compressImage } from './imageUpload';

const ACCOUNTS_KEY = 'ebonam.demo.accounts.v1';
const CREDENTIALS_KEY = 'ebonam.demo.credentials.v1';

export class ApiError extends Error {}

/* -------------------------------------------------------------------------- */
/*                                   Utils                                    */
/* -------------------------------------------------------------------------- */

export function normalizeGameUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

function initialsFrom(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export { initialsFrom };

/* -------------------------------------------------------------------------- */
/*                             Demo persistence                               */
/* -------------------------------------------------------------------------- */

function loadDemoAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) return JSON.parse(raw) as Account[];
  } catch {
    /* ignore corrupted storage */
  }
  return [...demoStudents, ...demoAdmins].map((a) => ({ ...a }));
}

function saveDemoAccounts(accounts: Account[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function loadDemoCredentials(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    /* ignore */
  }
  return { ...demoPasswords };
}

function saveDemoCredentials(creds: Record<string, string>) {
  localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(creds));
}

function demoAuthenticate(username: string, password: string): Account {
  const accounts = loadDemoAccounts();
  const creds = loadDemoCredentials();
  const key = username.trim().toLowerCase();
  const account = accounts.find((a) => a.username.toLowerCase() === key);
  if (!account || creds[account.username] !== password) {
    throw new ApiError('Autentikasi gagal: username atau kata sandi tidak valid.');
  }
  return account;
}

/* -------------------------------------------------------------------------- */
/*                                   Auth                                     */
/* -------------------------------------------------------------------------- */

export async function login(username: string, password: string): Promise<Account> {
  if (isDemoMode) {
    return demoAuthenticate(username, password);
  }
  const { data, error } = await supabase!.rpc('login_account', {
    p_username: username,
    p_password: password,
  });
  if (error) throw new ApiError(error.message);
  if (!data) throw new ApiError('Autentikasi gagal: username atau kata sandi tidak valid.');
  return data as Account;
}

/* -------------------------------------------------------------------------- */
/*                                 Catalog                                    */
/* -------------------------------------------------------------------------- */

export async function listStudents(): Promise<Account[]> {
  if (isDemoMode) {
    return loadDemoAccounts()
      .filter((a) => a.role === 'student')
      .sort((a, b) => (a.absen ?? 0) - (b.absen ?? 0));
  }
  const { data, error } = await supabase!
    .from('student_showcase')
    .select('*')
    .order('absen', { ascending: true });
  if (error) throw new ApiError(error.message);
  return (data as Account[]) ?? [];
}

export async function getStudentByAbsen(absen: number): Promise<Account | null> {
  if (isDemoMode) {
    const accounts = loadDemoAccounts();
    return (
      accounts.find((a) => a.role === 'student' && a.absen === absen) ?? null
    );
  }
  const { data, error } = await supabase!
    .from('student_showcase')
    .select('*')
    .eq('absen', absen)
    .maybeSingle();
  if (error) throw new ApiError(error.message);
  return (data as Account) ?? null;
}

/* -------------------------------------------------------------------------- */
/*                              Student updates                               */
/* -------------------------------------------------------------------------- */

export interface ActorCredentials {
  username: string;
  password: string;
}

export async function updateStudent(
  actor: ActorCredentials,
  targetUsername: string,
  payload: StudentUpdatePayload,
): Promise<Account> {
  const normalized = {
    ...payload,
    phase_4_game_url: normalizeGameUrl(payload.phase_4_game_url),
  };

  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    const accounts = loadDemoAccounts();
    const index = accounts.findIndex(
      (a) => a.username.toLowerCase() === targetUsername.trim().toLowerCase(),
    );
    if (index === -1 || accounts[index].role !== 'student') {
      throw new ApiError('Data siswa target tidak ditemukan.');
    }
    if (
      actorAccount.role !== 'admin' &&
      actorAccount.username.toLowerCase() !== targetUsername.trim().toLowerCase()
    ) {
      throw new ApiError('Akses ditolak: Anda hanya dapat mengubah data milik sendiri.');
    }
    const updated: Account = {
      ...accounts[index],
      full_name: normalized.full_name.trim() || accounts[index].full_name,
      bio: normalized.bio,
      avatar_url: normalized.avatar_url,
      phase_1_material: normalized.phase_1_material,
      phase_2_tech: normalized.phase_2_tech,
      phase_3_feedback: normalized.phase_3_feedback,
      phase_4_game_url: normalized.phase_4_game_url,
      phase_4_screenshot_url: normalized.phase_4_screenshot_url,
      updated_at: new Date().toISOString(),
    };
    accounts[index] = updated;
    saveDemoAccounts(accounts);
    return updated;
  }

  const { data, error } = await supabase!.rpc('upsert_student_data', {
    p_actor_username: actor.username,
    p_actor_password: actor.password,
    p_target_username: targetUsername,
    p_full_name: normalized.full_name,
    p_bio: normalized.bio,
    p_avatar_url: normalized.avatar_url,
    p_phase_1: normalized.phase_1_material,
    p_phase_2: normalized.phase_2_tech,
    p_phase_3: normalized.phase_3_feedback,
    p_phase_4_url: normalized.phase_4_game_url,
    p_phase_4_screenshot: normalized.phase_4_screenshot_url,
  });
  if (error) throw new ApiError(error.message);
  return data as Account;
}

export async function resetStudentPassword(
  actor: ActorCredentials,
  targetUsername: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 6) {
    throw new ApiError('Kata sandi baru minimal 6 karakter.');
  }
  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    if (actorAccount.role !== 'admin') {
      throw new ApiError('Akses ditolak: akun bukan admin.');
    }
    const accounts = loadDemoAccounts();
    const target = accounts.find(
      (a) => a.username.toLowerCase() === targetUsername.trim().toLowerCase(),
    );
    if (!target || target.role !== 'student') {
      throw new ApiError('Data siswa target tidak ditemukan.');
    }
    const creds = loadDemoCredentials();
    creds[target.username] = newPassword;
    saveDemoCredentials(creds);
    return;
  }
  const { error } = await supabase!.rpc('admin_reset_student_password', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_target_username: targetUsername,
    p_new_password: newPassword,
  });
  if (error) throw new ApiError(error.message);
}

/* -------------------------------------------------------------------------- */
/*                                Image upload                                */
/* -------------------------------------------------------------------------- */

export type ImageKind = 'avatar' | 'screenshot';

/**
 * Kompresi lalu unggah ke Supabase Storage (bucket `project-assets`).
 * Pada mode demo, hasil kompresi dikembalikan sebagai data URL.
 */
export async function uploadImage(file: File, kind: ImageKind): Promise<string> {
  const maxWidth = kind === 'avatar' ? 400 : 1280;
  const blob = await compressImage(file, maxWidth, 0.8);

  if (isDemoMode) {
    return blobToDataUrl(blob);
  }

  const path = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await supabase!.storage
    .from('project-assets')
    .upload(path, blob, { contentType: 'image/webp', upsert: false });
  if (error) throw new ApiError(error.message);
  const { data } = supabase!.storage.from('project-assets').getPublicUrl(path);
  return data.publicUrl;
}
