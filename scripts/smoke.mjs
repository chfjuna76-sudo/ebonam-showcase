import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = process.env.OUT_DIR ?? 'screenshots';
const errors = [];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() !== 'error') return;
  // Abaikan error dari situs game pihak ketiga di dalam iframe.
  const from = msg.location().url;
  if (from && !from.startsWith(BASE)) return;
  errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAIL: ${label}`);
  console.log(`ok - ${label}`);
};

// 1. Katalog
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('article');
check((await page.locator('article').count()) === 36, '36 kartu siswa tampil');
check(
  (await page.locator('h1').first().innerText()).includes('Katalog 36 Game'),
  'judul hero tampil',
);
await page.screenshot({ path: `${OUT}/01-katalog.png`, fullPage: false });

// 2. Pencarian
await page.fill('input[type="search"]', 'jundi');
await page.waitForTimeout(300);
check((await page.locator('article').count()) === 1, 'pencarian menyaring 1 kartu');
await page.fill('input[type="search"]', '');
await page.waitForTimeout(300);

// 3. Modal detail
await page.locator('article button', { hasText: 'Lihat Detail' }).first().click();
await page.waitForSelector('[role="dialog"]');
check(
  (await page.locator('[role="dialog"]').innerText()).includes('Dokumentasi 4 Fase'),
  'modal detail 4 fase terbuka',
);
await page.screenshot({ path: `${OUT}/02-detail-modal.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// 3b. Pemutar game di dalam web — host yang mengizinkan iframe (GitHub Pages)
await page.fill('input[type="search"]', 'fauzunnajah');
await page.waitForTimeout(300);
await page.locator('article button', { hasText: 'Lihat Detail' }).first().click();
await page.waitForSelector('[role="dialog"]');
await page.locator('[role="dialog"]').first().getByRole('button', { name: /Mainkan Game/i }).click();
await page.waitForSelector('iframe[title^="Game"]');
const frameSrc = await page.locator('iframe[title^="Game"]').getAttribute('src');
check(
  Boolean(frameSrc && frameSrc.includes('chfjuna76-sudo.github.io')),
  'game GitHub Pages dimuat di iframe dalam web',
);
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/13-pemutar-game.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
check(
  (await page.locator('[role="dialog"]').count()) === 1 &&
    (await page.locator('[role="dialog"]').first().innerText()).includes('Dokumentasi 4 Fase'),
  'Esc menutup pemutar tanpa menutup modal detail',
);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// 3c. Host yang memblokir iframe (WordWall) → panel fallback
await page.fill('input[type="search"]', 'ananda');
await page.waitForTimeout(300);
await page.locator('article button', { hasText: 'Lihat Detail' }).first().click();
await page.waitForSelector('[role="dialog"]');
await page.locator('[role="dialog"]').first().getByRole('button', { name: /Mainkan Game/i }).click();
await page.waitForSelector('text=harus dibuka di tab baru');
check((await page.locator('iframe[title^="Game"]').count()) === 0, 'WordWall tidak dipaksa di iframe');
check(
  (await page.locator('[role="dialog"]').last().getByRole('link', { name: /Mainkan di Tab Baru/i }).getAttribute('target')) === '_blank',
  'panel fallback menyediakan tombol tab baru',
);
await page.waitForTimeout(700);
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/14-pemutar-fallback.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.fill('input[type="search"]', '');
await page.waitForTimeout(300);

// 4. Login admin
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /ADMIN: bu-nana/i }).click();
await page.getByRole('button', { name: /Masuk ke Dashboard/i }).click();
await page.waitForURL('**/admin');
await page.waitForSelector('table');
check((await page.locator('tbody tr').count()) === 36, 'admin melihat 36 baris siswa');
await page.screenshot({ path: `${OUT}/03-admin.png`, fullPage: false });

// 5. Admin reset password modal
await page.locator('tbody tr').first().getByRole('button', { name: 'Reset' }).click();
check(
  (await page.locator('[role="dialog"]').innerText()).toLowerCase().includes('reset kredensial'),
  'modal reset kata sandi tampil',
);
await page.getByRole('button', { name: 'Batal' }).click();
await page.waitForTimeout(150);

// 5b. Admin berkomentar pada Fase 1
await page.locator('tbody tr').first().getByRole('button', { name: 'Detail' }).click();
await page.waitForSelector('[role="dialog"]');
const COMMENT = 'Audio makhraj sudah bagus, tambahkan harakat pada soal level 3.';
await page.locator('[role="dialog"] textarea').first().fill(COMMENT);
await page.locator('[role="dialog"]').getByRole('button', { name: /Kirim Komentar/i }).first().click();
await page.waitForSelector(`text=${COMMENT}`);
check(true, 'admin menambahkan komentar Fase 1');
await page.screenshot({ path: `${OUT}/10-komentar-admin.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'Keluar' }).click();

// 6. Login siswa + simpan
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /SISWA: 01-ananda/i }).click();
await page.getByRole('button', { name: /Masuk ke Dashboard/i }).click();
await page.waitForURL('**/dashboard');
await page.waitForSelector('#bio');
check(
  (await page.locator('body').innerText()).includes(COMMENT),
  'komentar Bu Nana tampil di dashboard siswa',
);
const bio = await page.inputValue('#bio');
await page.fill('#bio', `${bio} (diuji otomatis)`);
await page.getByRole('button', { name: /Simpan Perubahan/i }).click();
await page.waitForSelector('text=berhasil disimpan');
check(true, 'simpan portofolio siswa berhasil');
await page.screenshot({ path: `${OUT}/04-dashboard-siswa.png`, fullPage: false });

// 7. Mobile
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mpage = await mobile.newPage();
await mpage.goto(BASE, { waitUntil: 'networkidle' });
await mpage.waitForSelector('article');
await mpage.screenshot({ path: `${OUT}/05-katalog-mobile.png`, fullPage: false });
check((await mpage.locator('article').count()) === 36, 'katalog mobile render');

await browser.close();

if (errors.length) {
  console.log('\nConsole/page errors:');
  errors.forEach((e) => console.log(' -', e));
  process.exitCode = 1;
} else {
  console.log('\nSemua smoke test lulus tanpa error console.');
}
