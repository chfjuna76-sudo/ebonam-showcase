import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:4173';
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const step = (name, ok, extra = '') => console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /SISWA: 01-ananda/i }).click();
await page.getByRole('button', { name: /Masuk ke Dashboard/i }).click();
await page.waitForURL('**/dashboard');
await page.waitForTimeout(600);

const saveBtn = page.getByRole('button', { name: /Simpan Perubahan/i });
step('tombol simpan awal nonaktif', await saveBtn.isDisabled());

const marker = 'Uji simpan ' + Date.now();
await page.fill('#bio', marker);
step('tombol simpan aktif setelah edit', !(await saveBtn.isDisabled()));

await saveBtn.click();
await page.getByText('Perubahan portofolio berhasil disimpan.').waitFor({ timeout: 5000 });
step('toast sukses tampil', true);

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const bioAfter = await page.inputValue('#bio');
step('bio tersimpan setelah reload', bioAfter === marker, bioAfter === marker ? '' : `dapat "${bioAfter.slice(0, 30)}"`);

// fase dokumentasi
const faseArea = page.getByLabel('Dokumentasi fase').first();
const faseMarker = 'Dokumentasi uji ' + Date.now();
await faseArea.fill(faseMarker);
await saveBtn.click();
await page.getByText('Perubahan portofolio berhasil disimpan.').waitFor({ timeout: 5000 });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const faseAfter = await page.getByLabel('Dokumentasi fase').first().inputValue();
step('dokumentasi fase tersimpan', faseAfter === faseMarker, faseAfter === faseMarker ? '' : `dapat "${faseAfter.slice(0, 30)}"`);

// batas panjang bio
const maxLen = await page.evaluate(() => document.querySelector('#bio')?.getAttribute('maxlength'));
step('bio punya maxlength', !!maxLen, `maxlength=${maxLen}`);

step('tidak ada pageerror', errors.length === 0, errors.join(' | '));
await browser.close();
