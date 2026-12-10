/**
 * Sebagian penyedia game mengirim header `X-Frame-Options: SAMEORIGIN` /
 * `Content-Security-Policy: frame-ancestors 'self'` sehingga halamannya tidak
 * bisa disematkan lewat <iframe>. Untuk host tersebut kita tampilkan panel
 * fallback (bukan iframe kosong) beserta tombol "buka di tab baru".
 */

const BLOCKED_HOSTS = ['wordwall.net', 'wordwall.com', 'chatgpt.site'];

export type EmbedKind = 'empty' | 'frame' | 'blocked';

export function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

/**
 * Versi aman dari `normalizeUrl` untuk dipakai sebagai `href`/`src`:
 * mengembalikan string kosong bila skemanya bukan http(s), sehingga
 * `javascript:`/`data:` yang tersimpan di database tidak pernah dieksekusi
 * oleh browser (pertahanan dalam terhadap stored XSS).
 */
export function safeHttpUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';

  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (scheme && !/^https?$/i.test(scheme[1])) return '';

  try {
    const parsed = new URL(normalizeUrl(value));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : '';
  } catch {
    return '';
  }
}

export function hostLabel(raw: string): string {
  try {
    return new URL(normalizeUrl(raw)).hostname.replace(/^www\./, '');
  } catch {
    return 'situs eksternal';
  }
}

/** `true` bila halaman game boleh disematkan di dalam aplikasi. */
export function canEmbed(raw: string): boolean {
  const url = normalizeUrl(raw);
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    return !BLOCKED_HOSTS.some(
      (blocked) => host === blocked || host.endsWith(`.${blocked}`),
    );
  } catch {
    return false;
  }
}

export function embedKind(raw: string): EmbedKind {
  if (!raw.trim()) return 'empty';
  return canEmbed(raw) ? 'frame' : 'blocked';
}
