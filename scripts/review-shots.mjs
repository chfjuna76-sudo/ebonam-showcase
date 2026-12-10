import { chromium } from 'playwright';

const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD ?? 'dewanpenguji2025';
const STUDENT_PASSWORD = process.env.SMOKE_STUDENT_PASSWORD ?? 'siswa11rpl';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4211';
const OUT = process.env.OUT_DIR ?? 'screenshots';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();

// r1 katalog
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('article');
await page.screenshot({ path: `${OUT}/r1-katalog.png` });

// r2 detail
await page.locator('article button', { hasText: 'Lihat Detail' }).first().click();
await page.waitForSelector('[role="dialog"]');
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/r2-detail.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// r3 login
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/r3-login.png` });

// r4 admin (demo login)
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('input[name="username"], input[autocomplete="username"]', 'admin.dev');
await page.fill('input[type="password"]', ADMIN_PASSWORD);
await page.keyboard.press('Enter');
await page.waitForURL('**/admin', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/r4-admin.png` });

// r5 tentang
await page.goto(`${BASE}/tentang`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/r5-tentang.png` });

// r6 mobile katalog
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.waitForSelector('article');
await mp.screenshot({ path: `${OUT}/r6-mobile.png` });

// r7 mobile: dashboard siswa
const mp2 = await m.newPage();
await mp2.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await mp2.fill('input[autocomplete="username"]', '01-ananda');
await mp2.fill('input[type="password"]', STUDENT_PASSWORD);
await mp2.keyboard.press('Enter');
await mp2.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
await mp2.waitForTimeout(900);
await mp2.screenshot({ path: `${OUT}/r7-mobile-dashboard.png` });

await browser.close();
console.log('review shots done');
