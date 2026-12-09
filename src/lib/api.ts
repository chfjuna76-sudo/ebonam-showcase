import type { Account, PhaseComment, PhaseKey, StudentUpdatePayload } from '../types';
import { isDemoMode, supabase } from './supabase';
import {
  demoAdmins,
  demoPasswords,
  demoStudents,
} from './demoData';
import { blobToDataUrl, compressImage } from './imageUpload';

const ACCOUNTS_KEY = 'ebonam.demo.accounts.v2';
const CREDENTIALS_KEY = 'ebonam.demo.credentials.v2';
const COMMENTS_KEY = 'ebonam.demo.comments.v1';

export class ApiError extends Error {}

/** Pastikan kolom teks tidak pernah null agar `.trim()` di UI aman. */
function normalizeAccount(raw: Account): Account {
  return {
    ...raw,
    bio: raw.bio ?? '',
    phase_1_material: raw.phase_1_material ?? '',
    phase_2_tech: raw.phase_2_tech ?? '',
    phase_3_feedback: raw.phase_3_feedback ?? '',
    phase_4_game_url: raw.phase_4_game_url ?? '',
    phase_4_screenshot_url: raw.phase_4_screenshot_url ?? '',
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Utils                                    */
/* -------------------------------------------------------------------------- */

export function normalizeGameUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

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
  return normalizeAccount(data as Account);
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
  return ((data as Account[]) ?? []).map(normalizeAccount);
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
  return data ? normalizeAccount(data as Account) : null;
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

  const LIMITS: Array<[keyof StudentUpdatePayload, number, string]> = [
    ['full_name', 60, 'Nama'],
    ['bio', 500, 'Bio'],
    ['phase_1_material', 1000, 'Materi fase 1'],
    ['phase_2_tech', 1000, 'Teknologi fase 2'],
    ['phase_3_feedback', 1000, 'Refleksi fase 3'],
  ];
  for (const [field, max, label] of LIMITS) {
    if ((normalized[field] ?? '').length > max) {
      throw new ApiError(`${label} maksimal ${max} karakter.`);
    }
  }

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
  return normalizeAccount(data as Account);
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
  const { data, error } = await supabase!.rpc('admin_reset_student_password', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_target_username: targetUsername,
    p_new_password: newPassword,
  });
  if (error) throw new ApiError(error.message);
  if (data === false) throw new ApiError('Data siswa target tidak ditemukan.');
}

/* -------------------------------------------------------------------------- */
/*                           Komentar per fase (admin)                        */
/* -------------------------------------------------------------------------- */

function loadDemoComments(): PhaseComment[] {
  try {
    const raw = localStorage.getItem(COMMENTS_KEY);
    if (raw) return JSON.parse(raw) as PhaseComment[];
  } catch {
    /* ignore corrupted storage */
  }
  return [];
}

function saveDemoComments(comments: PhaseComment[]) {
  localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
}

/** Mengambil komentar Bu Nana/admin untuk satu siswa, urut fase lalu waktu. */
export async function listPhaseComments(targetUsername: string): Promise<PhaseComment[]> {
  const key = targetUsername.trim().toLowerCase();
  if (isDemoMode) {
    return loadDemoComments()
      .filter((c) => c.student_username.toLowerCase() === key)
      .sort((a, b) =>
        a.phase === b.phase
          ? a.created_at.localeCompare(b.created_at)
          : a.phase - b.phase,
      );
  }
  const { data, error } = await supabase!
    .from('phase_comments_public')
    .select('*')
    .eq('student_username', key)
    .order('phase', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw new ApiError(error.message);
  return (data as PhaseComment[]) ?? [];
}

/** Rekap jumlah komentar per siswa (dipakai tabel monitoring admin). */
export async function listCommentCounts(): Promise<Record<string, number>> {
  if (isDemoMode) {
    return loadDemoComments().reduce<Record<string, number>>((acc, comment) => {
      acc[comment.student_username] = (acc[comment.student_username] ?? 0) + 1;
      return acc;
    }, {});
  }
  const { data, error } = await supabase!
    .from('phase_comments_public')
    .select('student_username');
  if (error) throw new ApiError(error.message);
  return ((data as { student_username: string }[]) ?? []).reduce<Record<string, number>>(
    (acc, row) => {
      acc[row.student_username] = (acc[row.student_username] ?? 0) + 1;
      return acc;
    },
    {},
  );
}

/** Admin menambahkan komentar pada salah satu fase siswa. */
export async function addPhaseComment(
  actor: ActorCredentials,
  targetUsername: string,
  phase: PhaseKey,
  body: string,
): Promise<PhaseComment> {
  const text = body.trim();
  if (!text) throw new ApiError('Komentar tidak boleh kosong.');
  if (text.length > 1000) throw new ApiError('Komentar maksimal 1000 karakter.');

  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    if (actorAccount.role !== 'admin') {
      throw new ApiError('Akses ditolak: hanya admin/Bu Nana yang dapat berkomentar.');
    }
    const accounts = loadDemoAccounts();
    const target = accounts.find(
      (a) => a.username.toLowerCase() === targetUsername.trim().toLowerCase(),
    );
    if (!target || target.role !== 'student') {
      throw new ApiError('Data siswa target tidak ditemukan.');
    }
    const comment: PhaseComment = {
      id: `demo-comment-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      student_username: target.username,
      phase,
      body: text,
      author_name: actorAccount.full_name,
      created_at: new Date().toISOString(),
    };
    saveDemoComments([...loadDemoComments(), comment]);
    return comment;
  }

  const { data, error } = await supabase!.rpc('admin_add_phase_comment', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_target_username: targetUsername,
    p_phase: phase,
    p_body: text,
  });
  if (error) throw new ApiError(error.message);
  return data as PhaseComment;
}

/** Admin menghapus komentar miliknya. */
export async function deletePhaseComment(
  actor: ActorCredentials,
  commentId: string,
): Promise<void> {
  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    if (actorAccount.role !== 'admin') {
      throw new ApiError('Akses ditolak: hanya admin yang dapat menghapus komentar.');
    }
    saveDemoComments(loadDemoComments().filter((c) => c.id !== commentId));
    return;
  }
  const { error } = await supabase!.rpc('admin_delete_phase_comment', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_comment_id: commentId,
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
