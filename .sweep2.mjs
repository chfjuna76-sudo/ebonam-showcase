import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:4173';

const audit = () => {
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

  const small = [...document.querySelectorAll('a,button,select')]
    .filter((el) => {
      const b = el.getBoundingClientRect();
      return b.width > 0 && b.height > 0 && (b.height < 30 || b.width < 30);
    })
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      text: (el.textContent || '').trim().slice(0, 24),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
    }));

  const contrast = [];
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
    if (r < min)
      contrast.push({ text: el.textContent.trim().slice(0, 32), cls: (el.className || '').toString().slice(0, 40), ratio: Math.round(r * 100) / 100 });
  }

  return {
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    h1: document.querySelectorAll('h1').length,
    small,
    contrast,
    imgsBroken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
    inputsNoLabel: [...document.querySelectorAll('input,textarea,select')].filter((el) => {
      if (el.type === 'hidden') return false;
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
      return !el.closest('label');
    }).map((el) => el.id || el.name || el.type),
  };
};

const login = async (page, who) => {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: who === 'admin' ? /ADMIN: bu-nana/i : /SISWA: 01-ananda/i }).click();
  await page.getByRole('button', { name: /Masuk ke Dashboard/i }).click();
  await page.waitForURL(who === 'admin' ? '**/admin' : '**/dashboard');
  await page.waitForTimeout(700);
};

const browser = await chromium.launch();
for (const who of ['admin', 'student']) {
  for (const vp of [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 120)));
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 120)));
    await login(page, who);
    const r = await page.evaluate(audit);
    const flag = errors.length || r.overflowX > 0 || r.small.length || r.contrast.length || r.imgsBroken.length || r.inputsNoLabel.length;
    console.log(`${flag ? 'ISSUE' : 'ok   '} ${who.padEnd(7)} ${vp.name.padEnd(7)} overflowX=${r.overflowX} err=${errors.length} small=${r.small.length} contrast=${r.contrast.length} noLabel=${r.inputsNoLabel.length}`);
    if (errors.length) console.log('   err:', errors.slice(0, 2));
    if (r.small.length) console.log('   small:', JSON.stringify(r.small.slice(0, 6)));
    if (r.contrast.length) console.log('   contrast:', JSON.stringify(r.contrast.slice(0, 6)));
    if (r.inputsNoLabel.length) console.log('   noLabel:', r.inputsNoLabel.slice(0, 8));
    await ctx.close();
  }
}
await browser.close();
