/**
 * Kompresi gambar di sisi klien menggunakan <canvas> sebelum diunggah.
 * Menghasilkan WebP berukuran kecil (target 150–400 KB) agar hemat kuota
 * Supabase Free Tier (batas bucket 2 MB).
 */
export async function compressImage(
  file: File,
  maxWidth: number,
  quality = 0.8,
): Promise<Blob> {
  const bitmap = await loadImage(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context tidak tersedia.');
  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality),
  );
  if (!blob) throw new Error('Gagal mengompresi gambar.');
  return blob;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Berkas gambar tidak dapat dibaca.'));
    };
    img.src = url;
  });
}

export const IMAGE_LIMIT_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validateImage(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Format harus JPG, PNG, atau WebP.';
  }
  if (file.size > IMAGE_LIMIT_BYTES) {
    return 'Ukuran gambar melebihi 2 MB.';
  }
  return null;
}
