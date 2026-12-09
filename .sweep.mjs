import { chromium } from 'playwright';

const routes = ['/', '/tentang', '/kredit', '/login', '/tidak-ada-halaman-ini'];
const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const browser = await chromium.launch();
const out = [];
for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  for (const route of routes) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)));
    await page.goto('http://127.0.0.1:4173' + route, { waitUntil: 'networkidle' });
    const r = await page.evaluate(() => {
      const small = [...document.querySelectorAll('a,button,select,input[type="search"]')]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return b.width > 0 && b.height > 0 && (b.height < 30 || b.width < 30);
        })
        .map((el) => ({
          tag: el.tagName,
          text: (el.textContent || '').trim().slice(0, 24),
          w: Math.round(el.getBoundingClientRect().width),
          h: Math.round(el.getBoundingClientRect().height),
        }));
      const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src);
      const deadLinks = [...document.querySelectorAll('a')]
        .filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#')
        .map((a) => (a.textContent || '').trim().slice(0, 24));
      return {
        title: document.title,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        h1: document.querySelectorAll('h1').length,
        small,
        broken,
        deadLinks,
      };
    });
    out.push({ vp: vp.name, route, errors, ...r });
    await page.close();
  }
  await ctx.close();
}
await browser.close();

for (const o of out) {
  const flag =
    o.errors.length || o.overflowX > 0 || o.small.length || o.broken.length || o.deadLinks.length || o.h1 !== 1;
  console.log(
    `${flag ? 'ISSUE' : 'ok   '} ${o.vp.padEnd(7)} ${o.route.padEnd(24)} h1=${o.h1} overflowX=${o.overflowX} err=${o.errors.length} small=${o.small.length} broken=${o.broken.length} dead=${o.deadLinks.length}`,
  );
  if (o.errors.length) console.log('   err:', o.errors.slice(0, 3));
  if (o.small.length) console.log('   small:', JSON.stringify(o.small.slice(0, 5)));
  if (o.broken.length) console.log('   broken:', o.broken);
  if (o.deadLinks.length) console.log('   dead:', o.deadLinks);
}
