import { avatarColors, initials } from '../lib/format';

interface Props {
  name: string;
  absen: number | null;
  src?: string | null;
  /** Ukuran dalam piksel (sisi persegi). */
  size?: number;
  className?: string;
  rounded?: string;
}

/**
 * Menampilkan foto profil bila tersedia, atau avatar inisial otomatis
 * dengan warna lembut konsisten berdasarkan nomor absen.
 */
export default function InitialAvatar({
  name,
  absen,
  src,
  size = 48,
  className = '',
  rounded = 'rounded-full',
}: Props) {
  const palette = avatarColors(absen);
  const style = { width: size, height: size };

  if (src) {
    return (
      <img
        src={src}
        alt={`Foto ${name}`}
        style={style}
        className={`object-cover ${rounded} border border-[#e2e6ec] ${className}`}
        loading="lazy"
      />
    );
  }

  return (
    <div
      style={{ ...style, backgroundColor: palette.bg, color: palette.fg }}
      className={`flex shrink-0 items-center justify-center font-mono-tabular font-bold tracking-tight ${rounded} ${className}`}
      aria-hidden="true"
    >
      <span style={{ fontSize: Math.max(11, size * 0.34) }}>
        {initials(name)}
      </span>
    </div>
  );
}
