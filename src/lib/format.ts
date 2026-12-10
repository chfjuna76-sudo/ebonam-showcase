import type { Account } from '../types';

const ARABIC_RE = /[\u0600-\u06FF]/;

export interface MaterialParts {
  title: string;
  arabic: string;
}

/** Memisahkan label materi (Fase 1) menjadi judul latin + potongan Arab. */
export function splitMaterial(material: string): MaterialParts {
  const value = (material ?? '').trim();
  if (!value) return { title: '', arabic: '' };
  const parts = value.split(/\s+[—–-]\s+/);
  if (parts.length > 1) {
    const arabic = parts.find((p) => ARABIC_RE.test(p)) ?? '';
    const title = parts.filter((p) => p !== arabic).join(' — ');
    return { title: title.trim(), arabic: arabic.trim() };
  }
  return { title: value, arabic: '' };
}

export function filledPhases(student: Account): number {
  let count = 0;
  if (student.phase_1_material.trim()) count += 1;
  if (student.phase_2_tech.trim()) count += 1;
  if (student.phase_3_feedback.trim()) count += 1;
  if (student.phase_4_game_url.trim()) count += 1;
  return count;
}

export function isComplete(student: Account): boolean {
  return filledPhases(student) === 4;
}

export function completionLabel(student: Account): string {
  const count = filledPhases(student);
  if (count === 4) return 'Lengkap';
  if (count === 0) return 'Belum Diisi';
  return `${count}/4 Fase`;
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function padAbsen(absen: number | null): string {
  if (absen == null) return '—';
  return String(absen).padStart(2, '0');
}

/** Palet warna avatar inisial yang konsisten berdasarkan nomor absen.
 *  Bernada biru–kuning–hijau mengikuti logo SMKN 6 Jakarta. */
const AVATAR_PALETTE = [
  { bg: '#e3ecfb', fg: '#1e4093' },
  { bg: '#fff2cc', fg: '#7a5c00' },
  { bg: '#e4f2e6', fg: '#1f5e27' },
  { bg: '#e9edf7', fg: '#2f4a86' },
  { bg: '#fdeede', fg: '#8a5a1f' },
  { bg: '#eef1f6', fg: '#3f4a5c' },
];

export function avatarColors(absen: number | null) {
  const index = absen == null ? 0 : absen % AVATAR_PALETTE.length;
  return AVATAR_PALETTE[index];
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
