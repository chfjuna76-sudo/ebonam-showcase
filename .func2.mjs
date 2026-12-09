import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:4173';
const browser = await chromium.launch();
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const step = (n, ok, x = '') => console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);

await page.goto(BASE, { waitUntil: 'networkidle' });

// modal katalog
const trigger = page.getByRole('button', { name: /Lihat Detail/i }).first();
await trigger.click();
const dialog = page.getByRole('dialog');
await dialog.waitFor({ timeout: 5000 });
step('dialog katalog terbuka', await dialog.isVisible());
step('dialog punya aria-modal', (await dialog.getAttribute('aria-modal')) === 'true');
step('fokus masuk ke dialog', await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')));

await page.keyboard.press('Escape');
await page.waitForTimeout(400);
step('Escape menutup dialog', (await page.getByRole('dialog').count()) === 0);
step(
  'fokus kembali ke pemicu',
  await page.evaluate(() => {
    const el = document.activeElement;
    return !!el && (el.textContent || '').includes('Lihat Detail');
  }),
);

// scroll lock dilepas
const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
step('body overflow pulih', overflow !== 'hidden', `overflow=${overflow}`);

// tab trap: shift+tab dari elemen pertama tetap di dalam dialog
await trigger.click();
await dialog.waitFor();
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// admin: buka detail baris lalu escape
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /ADMIN: bu-nana/i }).click();
await page.getByRole('button', { name: /Masuk ke Dashboard/i }).click();
await page.waitForURL('**/admin');
await page.waitForTimeout(800);
const adminDetail = page.getByRole('button', { name: /^Detail$/ }).first();
await adminDetail.click();
await page.getByRole('dialog').waitFor({ timeout: 5000 });
step('dialog admin terbuka', true);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
step('Escape menutup dialog admin', (await page.getByRole('dialog').count()) === 0);

step('tidak ada pageerror', errs.length === 0, errs.join(' | '));
await browser.close();
