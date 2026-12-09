import { chromium } from 'playwright';

const routes = ['/', '/tentang', '/login'];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });

for (const route of routes) {
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4173' + route, { waitUntil: 'networkidle' });
  const bad = await page.evaluate(() => {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const over = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const lum = ({ r, g, b }) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const bgOf = (el) => {
      let cur = el;
      let acc = { r: 255, g: 255, b: 255, a: 1 };
      const stack = [];
      while (cur) {
        const c = parse(getComputedStyle(cur).backgroundColor);
        if (c && c.a > 0) stack.push(c);
        if (c && c.a >= 0.99) break;
        cur = cur.parentElement;
      }
      for (let i = stack.length - 1; i >= 0; i--) acc = over(stack[i], acc);
      return acc;
    };
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!direct) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.4) continue;
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      const fg = parse(cs.color);
      if (!fg) continue;
      const bg = bgOf(el);
      const fgC = fg.a < 1 ? over(fg, bg) : fg;
      const size = parseFloat(cs.fontSize);
      const weight = Number(cs.fontWeight) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const r = ratio(fgC, bg);
      const min = large ? 3 : 4.5;
      if (r < min) {
        out.push({
          text: el.textContent.trim().slice(0, 40),
          tag: el.tagName.toLowerCase(),
          cls: (el.className || '').toString().slice(0, 50),
          ratio: Math.round(r * 100) / 100,
          min,
          size,
        });
      }
    }
    return out;
  });
  console.log(`\n== ${route} == ${bad.length} teks di bawah ambang`);
  for (const b of bad.slice(0, 12)) console.log('  ', JSON.stringify(b));
  await page.close();
}
await browser.close();
