import { statePath } from './state.mjs';
// Environment matrix: load each screen under each device/accessibility/network condition and record objective problems.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4310';
const envs = [
  { id: 'tablet-landscape', viewport: { width: 1280, height: 800 }, touch: true },
  { id: 'tablet-portrait', viewport: { width: 800, height: 1280 }, touch: true },
  { id: 'phone-small', viewport: { width: 360, height: 740 }, touch: true },
  { id: 'phone-large', viewport: { width: 430, height: 932 }, touch: true },
  { id: 'desktop', viewport: { width: 1920, height: 1080 } },
  { id: 'zoom-200', viewport: { width: 640, height: 400 }, dsf: 2, touch: true },
  { id: 'zoom-400-reflow', viewport: { width: 320, height: 256 }, dsf: 4 },
  { id: 'forced-colors', viewport: { width: 1280, height: 800 }, forcedColors: 'active' },
  { id: 'dark-reduced-motion', viewport: { width: 1280, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce' },
  { id: 'english-locale', viewport: { width: 1280, height: 800 }, locale: 'en-US' },
  { id: 'slow-3g', viewport: { width: 800, height: 1280 }, touch: true, slow: true },
];
const pages = [
  { path: '/', state: null }, { path: '/pilot', state: null }, { path: '/kitchen', state: null },
  { path: '/kiosk', state: 'kiosk-env.json' }, { path: '/dashboard', state: 'owner.json' }, { path: '/login', state: null }, { path: '/kiosk/pair', state: null },
];
const audit = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const inter = [...document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[tabindex]:not([tabindex="-1"])')].filter(vis);
  const name = (e) => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby'))?.innerText || e.innerText || e.value || e.getAttribute('title') || e.getAttribute('alt') || (e.labels && e.labels[0]?.innerText) || e.querySelector('img[alt]')?.alt || '').trim();
  const small = inter.filter((e) => { const r = e.getBoundingClientRect(); return (r.width < 44 || r.height < 44) && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline'); })
    .map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()} "${name(e).slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`; });
  const unnamed = inter.filter((e) => !name(e) && e.type !== 'hidden').map((e) => e.outerHTML.slice(0, 100));
  const imgs = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).map((i) => i.src.slice(-40));
  const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return { L: 0.2126 * r + 0.7152 * g + 0.0722 * b, a: m[3] === undefined ? 1 : +m[3] }; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const l = lum(s.backgroundColor); if (l && l.a > 0.95) return l.L; } return lum('rgb(255,255,255)').L; };
  const lowContrast = []; const tinyText = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const s = getComputedStyle(e); const fs = parseFloat(s.fontSize); const fg = lum(s.color); const bg = bgOf(e);
    if (fs < 12) tinyText.push(`${fs}px "${e.innerText.trim().slice(0, 25)}"`);
    if (!fg || bg == null || fg.a < 0.95) continue;
    const ratio = (Math.max(fg.L, bg) + 0.05) / (Math.min(fg.L, bg) + 0.05);
    const large = fs >= 24 || (fs >= 18.66 && +s.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) lowContrast.push(`${ratio.toFixed(2)}:1 "${e.innerText.trim().slice(0, 30)}"`);
  }
  const de = document.documentElement;
  return { title: document.title, overflowX: de.scrollWidth > de.clientWidth + 1 ? `${de.scrollWidth}>${de.clientWidth}` : null,
    smallTargets: small, unnamed, imgNoAlt: imgs, lowContrast: [...new Set(lowContrast)], tinyText: [...new Set(tinyText)], lang: de.lang, h1: document.querySelectorAll('h1').length };
};
const browser = await chromium.launch();
const results = [];
for (const env of envs) for (const p of pages) {
  const ctx = await browser.newContext({ viewport: env.viewport, deviceScaleFactor: env.dsf || 1, hasTouch: !!env.touch, isMobile: !!env.touch,
    locale: env.locale || 'ko-KR', forcedColors: env.forcedColors || 'none', colorScheme: env.colorScheme || 'light', reducedMotion: env.reducedMotion || 'no-preference',
    storageState: statePath(p.state) });
  const page = await ctx.newPage(); const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  if (env.slow) { const cdp = await ctx.newCDPSession(page); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 20000 }); }
  const t0 = Date.now(); let r;
  try { await page.goto(BASE + p.path, { waitUntil: 'load', timeout: 90000 }); const load = Date.now() - t0; await page.waitForTimeout(800); r = { ...(await page.evaluate(audit)), load_ms: load }; }
  catch (e) { r = { fatal: String(e).slice(0, 200) }; }
  await page.screenshot({ path: `shots/matrix-${env.id}${p.path.replace(/\//g, '_')}.png` }).catch(() => {});
  results.push({ env: env.id, path: p.path, errors, ...r }); await ctx.close();
  process.stderr.write('.');
}
await browser.close();
writeFileSync('matrix.json', JSON.stringify(results, null, 1));
for (const x of results) console.log(`${x.env.padEnd(20)} ${x.path.padEnd(11)} load=${x.load_ms}ms ovf=${x.overflowX || '-'} small=${x.smallTargets?.length} unnamed=${x.unnamed?.length} noalt=${x.imgNoAlt?.length} lowC=${x.lowContrast?.length} tiny=${x.tinyText?.length} err=${x.errors.length} ${x.fatal || ''}`);
