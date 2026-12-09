/**
 * Pengunci scroll body dengan penghitung referensi.
 *
 * Beberapa dialog bisa terbuka bersamaan (modal detail + pemutar game).
 * Menyimpan/memulihkan `body.style.overflow` di tiap komponen membuat
 * nilainya tertinggal `hidden` ketika urutan unmount tidak sesuai, sehingga
 * halaman tidak bisa di-scroll lagi setelah dialog ditutup.
 */

let locks = 0;
let previous = '';

/** Kunci scroll body. Kembalikan fungsi untuk melepas kunci (idempoten). */
export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};

  if (locks === 0) {
    previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  locks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) {
      document.body.style.overflow = previous;
      previous = '';
    }
  };
}

/**
 * Pastikan tidak ada kunci yang tertinggal, mis. ketika halaman dipulihkan
 * dari back-forward cache atau kembali dari tab lain. Hanya membersihkan
 * bila memang tidak ada dialog yang terbuka.
 */
export function syncBodyScroll(hasOpenDialog: boolean): void {
  if (typeof document === 'undefined') return;
  if (hasOpenDialog) {
    if (document.body.style.overflow !== 'hidden') {
      document.body.style.overflow = 'hidden';
    }
    return;
  }
  if (locks === 0 && document.body.style.overflow === 'hidden') {
    document.body.style.overflow = previous;
    previous = '';
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', () => {
    if (locks === 0 && document.body.style.overflow === 'hidden') {
      document.body.style.overflow = previous;
      previous = '';
    }
  });
}
