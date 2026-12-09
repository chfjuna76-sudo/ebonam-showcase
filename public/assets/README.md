# Aset Visual

Folder ini menyimpan aset wajib sesuai PRD.

| File | Dipakai di | Status |
| --- | --- | --- |
| `logo-ebonam.svg` | Header, footer, favicon | Placeholder monogram |
| `gedung-smkn6.jpg` | Hero katalog | Opsional — saat ini memakai foto dari desain Stitch |

## Mengganti aset

1. **Logo asli** — timpa `logo-ebonam.svg` (atau tambahkan `logo-ebonam.png`
   lalu ubah referensi `src` di `src/components/SiteHeader.tsx`,
   `SiteFooter.tsx`, `DashboardHeader.tsx`, dan `index.html`).
2. **Foto gedung** — simpan sebagai `public/assets/gedung-smkn6.jpg`, lalu pada
   `src/pages/CatalogPage.tsx` ganti konstanta `BUILDING_IMAGE` menjadi
   `'/assets/gedung-smkn6.jpg'`.
