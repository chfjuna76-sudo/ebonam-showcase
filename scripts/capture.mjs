import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = process.env.OUT_DIR ?? 'screenshots';

const browser = await chromium.launch();

// Desktop: login + tentang
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/06-login.png` });
await page.goto(`${BASE}/tentang`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/07-tentang.png` });

// Mobile: katalog + detail
const m = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const mp = await m.newPage();
await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.waitForSelector('article');
await mp.screenshot({ path: `${OUT}/08-katalog-mobile.png` });
await mp.locator('article button', { hasText: 'Lihat Detail' }).first().click();
await mp.waitForSelector('[role="dialog"]');
await mp.waitForTimeout(400);
await mp.screenshot({ path: `${OUT}/09-detail-mobile.png` });

await browser.close();
console.log('Screenshot tambahan tersimpan.');
