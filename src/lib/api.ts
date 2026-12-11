import type { Account, Material, MaterialPayload, PhaseComment, PhaseKey, StudentUpdatePayload } from '../types';
import { isDemoMode, supabase } from './supabase';
import {
  DEMO_STUDENT_PASSWORD,
  demoAdmins,
  demoMaterials,
  demoPasswords,
  demoStudents,
} from './demoData';
import { blobToDataUrl, compressImage } from './imageUpload';

const ACCOUNTS_KEY = 'ebonam.demo.accounts.v2';
const CREDENTIALS_KEY = 'ebonam.demo.credentials.v2';
const COMMENTS_KEY = 'ebonam.demo.comments.v1';
const MATERIALS_KEY = 'ebonam.demo.materials.v1';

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

/**
 * Validasi skema URL yang disimpan ke database (pertahanan klien terhadap
 * stored XSS). Skema selain http/https (javascript:, data:, vbscript:, …)
 * ditolak. `data:image/*` hanya diizinkan untuk format gambar non-SVG karena
 * mode demo menyimpan hasil kompresi sebagai data URL. Server ikut memvalidasi.
 */
export function assertSafeHttpUrl(value: string, label: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;

  const isHttp = /^https?:\/\//i.test(trimmed);
  // data:image/{png,webp,jpeg,jpg,gif,bmp} — tanpa SVG/HTML yang bisa dieksekusi.
  const isSafeImage =
    /^data:image\/(png|webp|jpe?g|gif|bmp);base64,[a-z0-9+/=\s]+$/i.test(trimmed);

  if (!isHttp && !isSafeImage) {
    throw new ApiError(
      `${label} harus diawali http:// atau https:// (tautan lain tidak diizinkan).`,
    );
  }
  if (trimmed.length > 2048) {
    throw new ApiError(`${label} maksimal 2048 karakter.`);
  }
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

  // Skema URL wajib http(s) — menutup celah stored XSS lewat javascript: URL.
  assertSafeHttpUrl(normalized.avatar_url ?? '', 'URL foto profil');
  assertSafeHttpUrl(normalized.phase_4_game_url, 'URL game');
  assertSafeHttpUrl(normalized.phase_4_screenshot_url ?? '', 'URL screenshot');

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
/*                     Kelola akun siswa (admin penuh)                        */
/* -------------------------------------------------------------------------- */

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,29}$/;

export interface StudentAccountPayload {
  username: string;
  absen: number;
  full_name: string;
  password: string;
}

function validateAccount(payload: { username: string; absen: number; full_name: string }) {
  const username = payload.username.trim().toLowerCase();
  if (!USERNAME_RE.test(username)) {
    throw new ApiError(
      'Username 2–30 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.',
    );
  }
  if (!payload.full_name.trim()) throw new ApiError('Nama lengkap wajib diisi.');
  if (!Number.isInteger(payload.absen) || payload.absen < 1) {
    throw new ApiError('Nomor absen wajib diisi (minimal 1).');
  }
  return username;
}

function assertAdmin(actor: ActorCredentials): Account {
  const account = demoAuthenticate(actor.username, actor.password);
  if (account.role !== 'admin') throw new ApiError('Akses ditolak: akun bukan admin.');
  return account;
}

export async function createStudent(
  actor: ActorCredentials,
  payload: StudentAccountPayload,
): Promise<Account> {
  const username = validateAccount(payload);
  if (payload.password.length < 6) throw new ApiError('Kata sandi minimal 6 karakter.');

  if (isDemoMode) {
    assertAdmin(actor);
    const accounts = loadDemoAccounts();
    if (accounts.some((a) => a.username.toLowerCase() === username)) {
      throw new ApiError(`Username "${username}" sudah dipakai.`);
    }
    if (accounts.some((a) => a.absen === payload.absen)) {
      throw new ApiError(`Nomor absen ${payload.absen} sudah dipakai.`);
    }
    const created: Account = {
      id: `demo-${username}-${Date.now()}`,
      username,
      role: 'student',
      absen: payload.absen,
      full_name: payload.full_name.trim(),
      bio: '',
      avatar_url: null,
      phase_1_material: '',
      phase_2_tech: '',
      phase_3_feedback: '',
      phase_4_game_url: '',
      phase_4_screenshot_url: '',
      updated_at: new Date().toISOString(),
    };
    accounts.push(created);
    saveDemoAccounts(accounts);
    const creds = loadDemoCredentials();
    creds[username] = payload.password;
    saveDemoCredentials(creds);
    return created;
  }

  const { data, error } = await supabase!.rpc('admin_create_student', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_username: username,
    p_password: payload.password,
    p_absen: payload.absen,
    p_full_name: payload.full_name.trim(),
  });
  if (error) throw new ApiError(error.message);
  return normalizeAccount(data as Account);
}

export async function updateStudentAccount(
  actor: ActorCredentials,
  targetUsername: string,
  payload: StudentAccountPayload,
): Promise<Account> {
  const username = validateAccount(payload);
  const password = payload.password.trim();
  if (password && password.length < 6) {
    throw new ApiError('Kata sandi baru minimal 6 karakter.');
  }

  if (isDemoMode) {
    assertAdmin(actor);
    const accounts = loadDemoAccounts();
    const index = accounts.findIndex(
      (a) => a.username.toLowerCase() === targetUsername.trim().toLowerCase(),
    );
    if (index === -1 || accounts[index].role !== 'student') {
      throw new ApiError('Data siswa target tidak ditemukan.');
    }
    if (
      accounts.some(
        (a, i) => i !== index && a.username.toLowerCase() === username,
      )
    ) {
      throw new ApiError(`Username "${username}" sudah dipakai.`);
    }
    if (accounts.some((a, i) => i !== index && a.absen === payload.absen)) {
      throw new ApiError(`Nomor absen ${payload.absen} sudah dipakai.`);
    }
    const oldUsername = accounts[index].username;
    const updated: Account = {
      ...accounts[index],
      username,
      absen: payload.absen,
      full_name: payload.full_name.trim(),
      updated_at: new Date().toISOString(),
    };
    accounts[index] = updated;
    saveDemoAccounts(accounts);

    const creds = loadDemoCredentials();
    const oldPassword = creds[oldUsername];
    if (oldUsername !== username) delete creds[oldUsername];
    creds[username] = password || oldPassword || DEMO_STUDENT_PASSWORD;
    saveDemoCredentials(creds);
    return updated;
  }

  const { data, error } = await supabase!.rpc('admin_update_student_account', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_target_username: targetUsername,
    p_new_username: username,
    p_new_absen: payload.absen,
    p_new_full_name: payload.full_name.trim(),
    p_new_password: password || null,
  });
  if (error) throw new ApiError(error.message);
  return normalizeAccount(data as Account);
}

export async function deleteStudent(
  actor: ActorCredentials,
  targetUsername: string,
): Promise<void> {
  if (isDemoMode) {
    assertAdmin(actor);
    const accounts = loadDemoAccounts();
    const index = accounts.findIndex(
      (a) => a.username.toLowerCase() === targetUsername.trim().toLowerCase(),
    );
    if (index === -1 || accounts[index].role !== 'student') {
      throw new ApiError('Data siswa target tidak ditemukan.');
    }
    const [removed] = accounts.splice(index, 1);
    saveDemoAccounts(accounts);
    const creds = loadDemoCredentials();
    delete creds[removed.username];
    saveDemoCredentials(creds);
    const comments = loadDemoComments().filter(
      (c) => c.student_username.toLowerCase() !== removed.username.toLowerCase(),
    );
    saveDemoComments(comments);
    return;
  }

  const { data, error } = await supabase!.rpc('admin_delete_student', {
    p_admin_username: actor.username,
    p_admin_password: actor.password,
    p_target_username: targetUsername,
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
    if (actorAccount.role !== 'admin' && actorAccount.role !== 'guru') {
      throw new ApiError('Akses ditolak: hanya admin/guru yang dapat berkomentar.');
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
    if (actorAccount.role !== 'admin' && actorAccount.role !== 'guru') {
      throw new ApiError('Akses ditolak: hanya admin/guru yang dapat menghapus komentar.');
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
 * Minta tiket unggah ke Supabase (RPC storage_upload_ticket).
 * Tanpa tiket valid, kebijakan storage menolak INSERT apa pun — sehingga
 * klien anon tidak bisa menyalahgunakan bucket untuk spam.
 */
async function requestUploadTicket(
  bucket: 'materials' | 'project-assets',
  prefix: 'files' | 'avatar' | 'screenshot',
  actor: ActorCredentials,
): Promise<string> {
  const { data, error } = await supabase!.rpc('storage_upload_ticket', {
    p_username: actor.username,
    p_password: actor.password,
    p_bucket: bucket,
    p_prefix: prefix,
  });
  if (error) throw new ApiError(error.message);
  return String((data as { token?: string } | null)?.token ?? '');
}

/**
 * Kompresi lalu unggah ke Supabase Storage (bucket `project-assets`).
 * Pada mode demo, hasil kompresi dikembalikan sebagai data URL.
 */
export async function uploadImage(
  file: File,
  kind: ImageKind,
  actor: ActorCredentials,
): Promise<string> {
  const maxWidth = kind === 'avatar' ? 400 : 1280;
  const blob = await compressImage(file, maxWidth, 0.8);

  if (isDemoMode) {
    return blobToDataUrl(blob);
  }

  const token = await requestUploadTicket('project-assets', kind, actor);
  const path = `${kind}/${token}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await supabase!.storage
    .from('project-assets')
    .upload(path, blob, { contentType: 'image/webp', upsert: false });
  if (error) throw new ApiError(error.message);
  const { data } = supabase!.storage.from('project-assets').getPublicUrl(path);
  return data.publicUrl;
}

/* -------------------------------------------------------------------------- */
/*                                  Materi                                    */
/* -------------------------------------------------------------------------- */

export const MATERIAL_FILE_LIMIT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MATERIAL_FILE_LIMIT_DEMO_BYTES = 1.5 * 1024 * 1024; // batas localStorage
export const ALLOWED_MATERIAL_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const MATERIAL_TYPE_LABEL: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.ms-powerpoint': 'PPT',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
  'text/plain': 'TXT',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WEBP',
};

export function materialFileLabel(file: File): string {
  return MATERIAL_TYPE_LABEL[file.type] ?? 'Berkas';
}

/** Validasi berkas materi sebelum diunggah. Mengembalikan pesan galat atau null. */
export function validateMaterialFile(file: File): string | null {
  if (!ALLOWED_MATERIAL_TYPES.includes(file.type)) {
    return 'Format harus PDF, DOC/DOCX, PPT/PPTX, TXT, JPG, PNG, atau WebP.';
  }
  if (!isDemoMode && file.size > MATERIAL_FILE_LIMIT_BYTES) {
    return 'Ukuran berkas melebihi 10 MB.';
  }
  if (isDemoMode && file.size > MATERIAL_FILE_LIMIT_DEMO_BYTES) {
    return 'Mode demo menyimpan berkas di browser — maksimal 1,5 MB.';
  }
  return null;
}

function loadDemoMaterials(): Material[] {
  try {
    const raw = localStorage.getItem(MATERIALS_KEY);
    if (raw) return JSON.parse(raw) as Material[];
  } catch {
    /* ignore corrupted storage */
  }
  return demoMaterials.map((m) => ({ ...m }));
}

function saveDemoMaterials(materials: Material[]) {
  try {
    localStorage.setItem(MATERIALS_KEY, JSON.stringify(materials));
  } catch {
    throw new ApiError('Penyimpanan browser penuh. Hapus beberapa materi lalu coba lagi.');
  }
}

function assertHttpOrEmpty(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new ApiError(`${label} harus diawali http:// atau https://.`);
  }
  if (trimmed.length > 2048) throw new ApiError(`${label} maksimal 2048 karakter.`);
  return trimmed;
}

/**
 * URL berkas materi: http(s) di produksi, atau data URL aman saat mode demo
 * (berkas disimpan di localStorage browser, bukan di server).
 */
function assertMaterialFileUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    if (trimmed.length > 2048) throw new ApiError('URL berkas maksimal 2048 karakter.');
    return trimmed;
  }
  if (
    isDemoMode &&
    /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.(?:wordprocessingml|presentationml)\.document|application\/vnd\.ms-powerpoint|text\/plain|image\/(?:png|jpe?g|webp));base64,/i.test(
      trimmed,
    )
  ) {
    return trimmed;
  }
  throw new ApiError('URL berkas harus diawali http:// atau https://.');
}

/** Daftar materi untuk pengguna yang sudah login. */
export async function listMaterials(actor: ActorCredentials): Promise<Material[]> {
  if (isDemoMode) {
    demoAuthenticate(actor.username, actor.password);
    return loadDemoMaterials().sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const { data, error } = await supabase!.rpc('list_materials', {
    p_actor_username: actor.username,
    p_actor_password: actor.password,
  });
  if (error) throw new ApiError(error.message);
  return ((data as Material[]) ?? []).map((m) => ({
    ...m,
    description: m.description ?? '',
    category: m.category ?? 'Umum',
    file_url: m.file_url ?? '',
    file_name: m.file_name ?? '',
    link_url: m.link_url ?? '',
  }));
}

/** Guru/admin menambah atau mengubah materi. `id` null berarti buat baru. */
export async function saveMaterial(
  actor: ActorCredentials,
  payload: MaterialPayload,
  id: string | null,
): Promise<Material> {
  const title = payload.title.trim();
  const description = payload.description.trim();
  const category = payload.category.trim() || 'Umum';
  const fileUrl = assertMaterialFileUrl(payload.file_url);
  const linkUrl = assertHttpOrEmpty(payload.link_url, 'Tautan materi');
  const fileName = payload.file_name.trim().slice(0, 160);

  if (!title) throw new ApiError('Judul materi wajib diisi.');
  if (title.length > 120) throw new ApiError('Judul materi maksimal 120 karakter.');
  if (description.length > 2000) throw new ApiError('Deskripsi maksimal 2000 karakter.');
  if (category.length > 40) throw new ApiError('Kategori maksimal 40 karakter.');
  if (!fileUrl && !linkUrl && !description) {
    throw new ApiError('Isi minimal salah satu: deskripsi, berkas, atau tautan.');
  }

  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    if (actorAccount.role !== 'admin' && actorAccount.role !== 'guru') {
      throw new ApiError('Akses ditolak: hanya guru/admin yang dapat mengelola materi.');
    }
    const materials = loadDemoMaterials();
    const now = new Date().toISOString();
    if (id) {
      const index = materials.findIndex((m) => m.id === id);
      if (index === -1) throw new ApiError('Materi tidak ditemukan.');
      materials[index] = {
        ...materials[index],
        title,
        description,
        category,
        file_url: fileUrl,
        file_name: fileName,
        link_url: linkUrl,
        updated_at: now,
      };
      saveDemoMaterials(materials);
      return materials[index];
    }
    const created: Material = {
      id: `demo-material-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      description,
      category,
      file_url: fileUrl,
      file_name: fileName,
      link_url: linkUrl,
      created_by: actorAccount.username,
      created_at: now,
      updated_at: now,
    };
    saveDemoMaterials([created, ...materials]);
    return created;
  }

  const { data, error } = await supabase!.rpc('admin_save_material', {
    p_actor_username: actor.username,
    p_actor_password: actor.password,
    p_id: id,
    p_title: title,
    p_description: description,
    p_category: category,
    p_file_url: fileUrl,
    p_file_name: fileName,
    p_link_url: linkUrl,
  });
  if (error) throw new ApiError(error.message);
  return data as Material;
}

/** Guru/admin menghapus materi. */
export async function deleteMaterial(actor: ActorCredentials, id: string): Promise<void> {
  if (isDemoMode) {
    const actorAccount = demoAuthenticate(actor.username, actor.password);
    if (actorAccount.role !== 'admin' && actorAccount.role !== 'guru') {
      throw new ApiError('Akses ditolak: hanya guru/admin yang dapat menghapus materi.');
    }
    saveDemoMaterials(loadDemoMaterials().filter((m) => m.id !== id));
    return;
  }
  const { data, error } = await supabase!.rpc('admin_delete_material', {
    p_actor_username: actor.username,
    p_actor_password: actor.password,
    p_id: id,
  });
  if (error) throw new ApiError(error.message);
  if (data === false) throw new ApiError('Materi tidak ditemukan.');
}

/** Unggah berkas materi (PDF/gambar/dokumen) ke Supabase Storage. */
export async function uploadMaterialFile(
  file: File,
  actor: ActorCredentials,
): Promise<{ url: string; name: string }> {
  const invalid = validateMaterialFile(file);
  if (invalid) throw new ApiError(invalid);

  if (isDemoMode) {
    return { url: await blobToDataUrl(file), name: file.name };
  }

  const extension =
    (file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? '').toLowerCase() ||
    (file.type === 'application/pdf' ? '.pdf' : '');
  const token = await requestUploadTicket('materials', 'files', actor);
  const path = `files/${token}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`;
  const { error } = await supabase!.storage.from('materials').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new ApiError(error.message);
  const { data } = supabase!.storage.from('materials').getPublicUrl(path);
  return { url: data.publicUrl, name: file.name };
}
