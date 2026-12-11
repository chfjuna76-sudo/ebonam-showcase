import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DashboardBanner from '../components/DashboardBanner';
import { useAuth } from '../context/AuthContext';
import {
  deleteMaterial,
  listMaterials,
  saveMaterial,
  uploadMaterialFile,
  validateMaterialFile,
  type ActorCredentials,
} from '../lib/api';
import { useFocusTrap } from '../lib/focusTrap';
import { lockBodyScroll } from '../lib/scrollLock';
import type { Material, MaterialPayload } from '../types';

const CATEGORIES = ['Umum', 'Kosakata', 'Tata Bahasa', 'Percakapan', 'Budaya', 'Panduan', 'Lainnya'];

const EMPTY_FORM: MaterialPayload = {
  title: '',
  description: '',
  category: 'Umum',
  file_url: '',
  file_name: '',
  link_url: '',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function fileTypeLabel(name: string): string {
  const ext = name.split('.').pop();
  return ext ? ext.toUpperCase().slice(0, 4) : 'FILE';
}

/** Jenis pratinjau yang bisa ditampilkan di dalam halaman. */
type PreviewKind = 'pdf' | 'image' | 'text' | 'download' | 'link';

function previewKind(url: string, name = ''): PreviewKind {
  const target = (name || url).split('?')[0].toLowerCase();
  if (target.endsWith('.pdf')) return 'pdf';
  if (/\.(jpg|jpeg|png|webp|gif|svg)$/.test(target)) return 'image';
  if (target.endsWith('.txt')) return 'text';
  if (/\.(doc|docx|ppt|pptx|xls|xlsx)$/.test(target)) return 'download';
  return 'link';
}

/* ------------------------------- Kartu materi ------------------------------ */

function MaterialCard({
  material,
  canManage,
  onEdit,
  onDelete,
  onPreview,
}: {
  material: Material;
  canManage: boolean;
  onEdit: (material: Material) => void;
  onDelete: (material: Material) => void;
  onPreview: (material: Material, mode: 'file' | 'link') => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasFile = Boolean(material.file_url);
  const hasLink = Boolean(material.link_url);
  const description = material.description.trim();

  return (
    <article className="flex h-full flex-col rounded-xl border border-[#E5E2DC] bg-white p-5 shadow-soft transition-shadow hover:shadow-card">
      <div className="mb-3 flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 label-micro text-[10px] uppercase tracking-wider text-accent-strong">
          <span className="material-symbols-outlined text-[13px]">
            {hasFile ? 'description' : hasLink ? 'link' : 'article'}
          </span>
          {material.category || 'Umum'}
        </span>
        {canManage && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(material)}
              aria-label={`Ubah materi ${material.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-charcoal-muted transition-colors hover:text-brand-strong"
            >
              <span className="material-symbols-outlined text-[17px]">edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(material)}
              aria-label={`Hapus materi ${material.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-charcoal-muted transition-colors hover:border-error/40 hover:text-error"
            >
              <span className="material-symbols-outlined text-[17px]">delete</span>
            </button>
          </div>
        )}
      </div>

      <h3 className="font-serif-editorial text-[19px] leading-snug text-primary">
        {material.title}
      </h3>

      {description && (
        <div className="mt-2">
          <p
            className={`whitespace-pre-line text-[13.5px] leading-relaxed text-charcoal-muted ${
              expanded ? '' : 'line-clamp-3'
            }`}
          >
            {description}
          </p>
          {description.length > 140 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 text-[12px] font-semibold text-brand-strong hover:underline"
            >
              {expanded ? 'Sembunyikan' : 'Selengkapnya'}
            </button>
          )}
        </div>
      )}

      <div className="mt-3 space-y-2">
        {hasFile && (
          <button
            type="button"
            onClick={() => onPreview(material, 'file')}
            className="flex w-full items-center gap-2.5 rounded-lg border border-[#E5E2DC] bg-surface-container-low px-3 py-2 text-left text-[12.5px] text-primary transition-colors hover:border-brand-border hover:bg-brand-soft"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white font-mono-tabular text-[10px] font-bold uppercase text-brand-strong">
              {fileTypeLabel(material.file_name || material.file_url)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {material.file_name || 'Berkas materi'}
              </span>
              <span className="block text-[11px] text-charcoal-light">
                {materialFileLabelFromName(material.file_name)} · klik untuk membuka
              </span>
            </span>
            <span className="material-symbols-outlined text-[18px] text-charcoal-light">
              visibility
            </span>
          </button>
        )}

        {hasLink && (
          <button
            type="button"
            onClick={() => onPreview(material, 'link')}
            className="flex w-full items-center gap-2.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-left text-[12.5px] text-primary transition-colors hover:border-brand-border hover:bg-brand-soft"
          >
            <span className="material-symbols-outlined text-[18px] text-brand-strong">
              language
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{hostname(material.link_url)}</span>
              <span className="block text-[11px] text-charcoal-light">
                Tautan materi · klik untuk membuka
              </span>
            </span>
            <span className="material-symbols-outlined text-[18px] text-charcoal-light">
              visibility
            </span>
          </button>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-[11.5px] text-charcoal-light">
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">person</span>
          {material.created_by}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">event</span>
          {formatDate(material.created_at)}
        </span>
      </div>
    </article>
  );
}

function materialFileLabelFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  if (!ext) return 'Berkas';
  if (ext === 'pdf') return 'Dokumen PDF';
  if (['doc', 'docx'].includes(ext)) return 'Dokumen Word';
  if (['ppt', 'pptx'].includes(ext)) return 'Presentasi';
  if (ext === 'txt') return 'Teks';
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'Gambar';
  return 'Berkas';
}

/* ------------------------------ Modal editor ------------------------------- */

function MaterialEditor({
  credentials,
  material,
  onClose,
  onSaved,
}: {
  credentials: ActorCredentials;
  material: Material | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialogRef = useFocusTrap<HTMLDivElement>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<MaterialPayload>(() =>
    material
      ? {
          title: material.title,
          description: material.description,
          category: material.category || 'Umum',
          file_url: material.file_url,
          file_name: material.file_name,
          link_url: material.link_url,
        }
      : { ...EMPTY_FORM },
  );
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => lockBodyScroll(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  function set<K extends keyof MaterialPayload>(key: K, value: MaterialPayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function pickFile(selected: File | null) {
    setError(null);
    if (!selected) {
      setFile(null);
      return;
    }
    const invalid = validateMaterialFile(selected);
    if (invalid) {
      setError(invalid);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setFile(selected);
    setRemoveFile(false);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      let fileUrl = removeFile ? '' : form.file_url;
      let fileName = removeFile ? '' : form.file_name;

      if (file) {
        const uploaded = await uploadMaterialFile(file, credentials);
        fileUrl = uploaded.url;
        fileName = uploaded.name;
      }

      await saveMaterial(
        credentials,
        { ...form, file_url: fileUrl, file_name: fileName },
        material?.id ?? null,
      );
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan materi.');
    } finally {
      setSaving(false);
    }
  }

  const hasExistingFile = Boolean(form.file_url) && !removeFile;
  const previewName = file?.name ?? (hasExistingFile ? form.file_name : '');

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#191c1b]/45 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="material-editor-title"
        tabIndex={-1}
        className="animate-panel my-auto w-full max-w-2xl overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-5 py-4 sm:px-6">
          <div>
            <span className="label-micro text-[10.5px] uppercase tracking-wider text-accent-strong">
              {material ? 'Ubah Materi' : 'Materi Baru'}
            </span>
            <h2
              id="material-editor-title"
              className="font-serif-editorial text-xl text-primary"
            >
              {material ? 'Sunting materi' : 'Unggah materi'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-charcoal-muted transition-colors hover:text-primary disabled:opacity-50"
            aria-label="Tutup"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto p-5 sm:max-h-[75vh] sm:p-6">
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12.5px] text-on-error-container">
              {error}
            </div>
          )}

          <label className="block">
            <span className="mb-1 block label-micro text-[10.5px] uppercase tracking-wider text-charcoal-light">
              Judul materi
            </span>
            <input
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              maxLength={120}
              placeholder="Contoh: Modul 1 — Perkenalan (Ta'aruf)"
              className="w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>

          <label className="block">
            <span className="mb-1 block label-micro text-[10.5px] uppercase tracking-wider text-charcoal-light">
              Kategori
            </span>
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              className="w-full cursor-pointer rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/30"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block label-micro text-[10.5px] uppercase tracking-wider text-charcoal-light">
              Deskripsi
            </span>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Ringkasan isi materi, tujuan pembelajaran, atau petunjuk pengerjaan…"
              className="w-full resize-none rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-[13px] leading-relaxed outline-none focus:ring-2 focus:ring-brand/30"
            />
            <span className="mt-1 block text-right text-[10.5px] text-charcoal-light">
              {form.description.length}/2000
            </span>
          </label>

          <div>
            <span className="mb-1 block label-micro text-[10.5px] uppercase tracking-wider text-charcoal-light">
              Berkas (opsional)
            </span>
            <div className="rounded-lg border border-dashed border-[#E5E2DC] bg-surface-container-low p-3">
              <input
                ref={fileInputRef}
                id="material-file"
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.webp"
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="material-file"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-brand-strong"
                >
                  <span className="material-symbols-outlined text-[16px]">attach_file</span>
                  Pilih berkas
                </label>
                <span className="min-w-0 truncate text-[12px] text-charcoal-muted">
                  {file ? file.name : 'Belum ada berkas dipilih'}
                </span>
              </div>
              {previewName && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-[12px]">
                  <span className="min-w-0 truncate">
                    <span className="font-semibold text-primary">{file ? 'Berkas baru: ' : 'Berkas saat ini: '}</span>
                    {previewName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setRemoveFile(true);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-error hover:bg-error-container"
                  >
                    Hapus
                  </button>
                </div>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-charcoal-light">
                PDF, DOC/DOCX, PPT/PPTX, TXT, atau gambar. Maksimal 10 MB.
              </p>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block label-micro text-[10.5px] uppercase tracking-wider text-charcoal-light">
              Tautan (opsional)
            </span>
            <input
              value={form.link_url}
              onChange={(e) => set('link_url', e.target.value)}
              placeholder="https://wordwall.net/… atau https://drive.google.com/…"
              inputMode="url"
              className="w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>

          <p className="rounded-lg bg-brand-soft px-3 py-2 text-[11.5px] leading-relaxed text-charcoal-muted">
            Isi minimal salah satu: deskripsi, berkas, atau tautan. Materi hanya
            terlihat oleh siswa, guru, dan admin yang sudah masuk.
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E5E2DC] bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="inline-flex items-center justify-center rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-charcoal-muted transition-colors hover:text-primary disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[12.5px] font-semibold text-white shadow-soft transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {saving ? 'sync' : 'save'}
            </span>
            {saving ? 'Menyimpan…' : material ? 'Simpan Perubahan' : 'Unggah Materi'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Pratinjau di halaman -------------------------- */

function MaterialPreview({
  material,
  mode,
  onClose,
}: {
  material: Material;
  mode: 'file' | 'link';
  onClose: () => void;
}) {
  const dialogRef = useFocusTrap<HTMLDivElement>();
  const [failed, setFailed] = useState(false);
  const url = mode === 'file' ? material.file_url : material.link_url;
  const label = mode === 'file' ? material.file_name || 'Berkas materi' : hostname(url);
  const kind = mode === 'file' ? previewKind(url, material.file_name) : 'link';

  useEffect(() => lockBodyScroll(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#191c1b]/70 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="material-preview-title"
        tabIndex={-1}
        className="animate-panel my-auto flex w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl outline-none"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E2DC] bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <span className="label-micro text-[10.5px] uppercase tracking-wider text-accent-strong">
              {kind === 'link' ? 'Tautan Materi' : 'Pratinjau Berkas'}
            </span>
            <h2
              id="material-preview-title"
              className="truncate font-serif-editorial text-lg text-primary sm:text-xl"
            >
              {material.title}
            </h2>
            <p className="truncate text-[12px] text-charcoal-light">{label}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-charcoal-muted transition-colors hover:text-primary"
            aria-label="Tutup pratinjau"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="flex min-h-[240px] flex-1 flex-col bg-surface-container-low p-3 sm:p-4">
          {failed ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#E5E2DC] bg-white px-6 py-12 text-center">
              <span className="material-symbols-outlined text-[38px] text-charcoal-light">
                {kind === 'link' ? 'language' : 'draft'}
              </span>
              <p className="max-w-md text-[13px] leading-relaxed text-charcoal-muted">
                {kind === 'link'
                  ? 'Situs ini tidak mengizinkan pratinjau di dalam halaman. Buka tautannya lewat tombol di bawah.'
                  : 'Berkas ini tidak dapat ditampilkan di dalam halaman. Buka atau unduh lewat tombol di bawah.'}
              </p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-[12.5px] font-semibold text-white hover:bg-brand-strong"
              >
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                Buka di tab baru
              </a>
            </div>
          ) : kind === 'image' ? (
            <div className="flex flex-1 items-center justify-center overflow-auto rounded-lg bg-white p-2">
              <img
                src={url}
                alt={label}
                onError={() => setFailed(true)}
                className="max-h-[62vh] w-auto max-w-full rounded-md object-contain"
              />
            </div>
          ) : kind === 'download' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#E5E2DC] bg-white px-6 py-12 text-center">
              <span className="material-symbols-outlined text-[38px] text-charcoal-light">
                picture_as_pdf
              </span>
              <p className="max-w-md text-[13px] leading-relaxed text-charcoal-muted">
                Format <strong className="text-primary">{fileTypeLabel(material.file_name)}</strong>{' '}
                tidak bisa ditampilkan langsung di browser. Buka atau unduh berkasnya lewat tombol
                di bawah.
              </p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-[12.5px] font-semibold text-white hover:bg-brand-strong"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                Buka / unduh berkas
              </a>
            </div>
          ) : (
            <>
              {kind === 'link' && (
                <p className="mb-2 rounded-lg bg-accent-soft px-3 py-2 text-[11.5px] leading-relaxed text-accent-strong">
                  Jika pratinjau di bawah kosong, situs aslinya memblokir embed — gunakan tombol
                  “Buka situs asli” di bawah.
                </p>
              )}
              <iframe
                src={url}
                title={label}
                className={`w-full flex-1 rounded-lg border border-[#E5E2DC] bg-white ${
                  kind === 'link' ? 'min-h-[56vh]' : 'min-h-[62vh]'
                }`}
              />
            </>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E5E2DC] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-charcoal-muted transition-colors hover:text-primary"
          >
            <span className="material-symbols-outlined text-[16px]">open_in_new</span>
            {kind === 'link' ? 'Buka situs asli' : 'Buka / unduh'}
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-2.5 text-[12.5px] font-semibold text-white shadow-soft transition-colors hover:bg-brand-strong"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Dialog hapus materi --------------------------- */

function DeleteDialog({
  material,
  onClose,
  onConfirm,
  deleting,
  error,
}: {
  material: Material;
  onClose: () => void;
  onConfirm: () => void;
  deleting: boolean;
  error: string | null;
}) {
  useEffect(() => lockBodyScroll(), []);
  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#191c1b]/45 p-4 backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="material-delete-title"
        className="animate-panel w-full max-w-md overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl"
      >
        <div className="border-b border-[#E5E2DC] px-5 py-4">
          <span className="label-micro text-[10.5px] uppercase tracking-wider text-error">
            Hapus materi
          </span>
          <h2 id="material-delete-title" className="font-serif-editorial text-lg text-primary">
            Hapus materi ini?
          </h2>
        </div>
        <div className="space-y-3 px-5 py-4">
          <p className="text-[13px] leading-relaxed text-charcoal-muted">
            Materi <strong className="text-primary">“{material.title}”</strong> akan dihapus
            dan tidak lagi terlihat oleh siswa. Tindakan ini tidak dapat dibatalkan.
          </p>
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12px] text-on-error-container">
              {error}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E5E2DC] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 text-[12.5px] font-semibold text-charcoal-muted hover:text-primary disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-lg bg-error px-4 py-2 text-[12.5px] font-semibold text-white hover:brightness-95 disabled:opacity-60"
          >
            {deleting ? 'Menghapus…' : 'Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Halaman --------------------------------- */

function BannerStat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <div>
      <div
        className={`font-serif-editorial text-3xl font-normal ${
          accent ? 'text-[#ffcf3d]' : 'text-white'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[12.5px] font-medium tracking-wide text-white/90">{label}</div>
    </div>
  );
}

export default function MaterialsPage() {
  const { credentials, isStaff } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'file' | 'link'>('all');
  const [editing, setEditing] = useState<Material | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ material: Material; mode: 'file' | 'link' } | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!credentials) return;
    setLoading(true);
    setError(null);
    try {
      setMaterials(await listMaterials(credentials));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat materi.');
    } finally {
      setLoading(false);
    }
  }, [credentials]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(
    () => ({
      files: materials.filter((m) => m.file_url).length,
      links: materials.filter((m) => m.link_url).length,
    }),
    [materials],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materials.filter((m) => {
      if (filter === 'file' && !m.file_url) return false;
      if (filter === 'link' && !m.link_url) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.file_name.toLowerCase().includes(q) ||
        m.link_url.toLowerCase().includes(q)
      );
    });
  }, [materials, query, filter]);

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(material: Material) {
    setEditing(material);
    setEditorOpen(true);
  }

  async function confirmDelete() {
    if (!credentials || !deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteMaterial(credentials, deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus materi.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-5rem)] w-full bg-surface">
      <DashboardBanner
        eyebrow={
          <>
            <span>Pusat Materi • 11 RPL</span>
            <span className="text-white/85">Bahasa Arab</span>
          </>
        }
        title="Materi Pembelajaran Bahasa Arab"
        description="Kumpulan modul, berkas, dan tautan belajar dari guru pembimbing untuk mendukung pengerjaan portofolio game edukasi."
        actions={
          isStaff ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-5 py-2.5 label-micro text-[11px] uppercase tracking-wider text-brand-strong shadow-sm transition-all hover:bg-white/90"
            >
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
              <span>Unggah Materi</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-white/10 px-4 py-2.5 label-micro text-[11px] uppercase tracking-wider text-white">
              <span className="material-symbols-outlined text-[16px]">auto_stories</span>
              <span>Bahan Belajar Kelas</span>
            </span>
          )
        }
        stats={
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 sm:gap-x-14">
            <BannerStat value={materials.length} label="Total Materi" />
            <div className="hidden h-8 w-px bg-white/30 sm:block" />
            <BannerStat value={counts.files} label="Berkas" accent />
            <div className="hidden h-8 w-px bg-white/30 sm:block" />
            <BannerStat value={counts.links} label="Tautan" />
          </div>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-md">
            <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-charcoal-light">
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, kategori, atau isi materi…"
              className="w-full rounded-lg border border-[#E5E2DC] bg-white py-2.5 pl-10 pr-4 text-sm text-primary outline-none transition-shadow placeholder:text-[13px] focus:ring-2 focus:ring-brand/25"
            />
          </label>

          <div className="flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white p-1">
            {([
              ['all', 'Semua'],
              ['file', 'Berkas'],
              ['link', 'Tautan'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  filter === value
                    ? 'bg-brand text-white'
                    : 'text-charcoal-muted hover:bg-surface-container-low hover:text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-lg border border-error/20 bg-error-container px-4 py-3 text-[13px] text-on-error-container">
            {error}
            <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">
              Coba lagi
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-10 flex items-center justify-center gap-2 text-[13px] text-charcoal-muted">
            <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
            Memuat materi…
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-[#E5E2DC] bg-white px-6 py-14 text-center">
            <span className="material-symbols-outlined text-[40px] text-charcoal-light">
              folder_open
            </span>
            <h2 className="mt-3 font-serif-editorial text-xl text-primary">
              {materials.length === 0 ? 'Belum ada materi' : 'Tidak ada materi yang cocok'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-charcoal-muted">
              {materials.length === 0
                ? isStaff
                  ? 'Unggah modul atau tautan pertama lewat tombol “Unggah Materi” di atas.'
                  : 'Guru belum menambahkan materi. Silakan cek lagi nanti.'
                : 'Coba kata kunci lain atau ubah filter.'}
            </p>
            {isStaff && materials.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-[12.5px] font-semibold text-white hover:bg-brand-strong"
              >
                <span className="material-symbols-outlined text-[17px]">add</span>
                Unggah Materi
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="mt-4 text-[12px] text-charcoal-light">
              Menampilkan {visible.length} dari {materials.length} materi
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((material) => (
                <MaterialCard
                  key={material.id}
                  material={material}
                  canManage={isStaff}
                  onEdit={openEdit}
                  onPreview={(m, mode) => setPreview({ material: m, mode })}
                  onDelete={(m) => {
                    setDeleteError(null);
                    setDeleteTarget(m);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {editorOpen && credentials && (
        <MaterialEditor
          credentials={credentials}
          material={editing}
          onClose={() => setEditorOpen(false)}
          onSaved={async () => {
            setEditorOpen(false);
            await load();
          }}
        />
      )}

      {preview && (
        <MaterialPreview
          material={preview.material}
          mode={preview.mode}
          onClose={() => setPreview(null)}
        />
      )}

      {deleteTarget && credentials && (
        <DeleteDialog
          material={deleteTarget}
          deleting={deleting}
          error={deleteError}
          onClose={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </main>
  );
}
