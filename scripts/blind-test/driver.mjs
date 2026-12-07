// Persistent browser driver for blind testers. Usage: node driver.mjs <persona.json> <port>
import { chromium } from 'playwright';
import http from 'node:http';
import { statePath } from './state.mjs';
import { readFileSync, appendFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const port = Number(process.argv[3]);
const BASE = process.env.BASE || 'http://127.0.0.1:4310';
const log = (o) => appendFileSync(cfg.logFile, JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n');
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: cfg.viewport, deviceScaleFactor: cfg.dsf || 1, hasTouch: !!cfg.touch, isMobile: !!cfg.mobile,
  locale: cfg.locale || 'ko-KR', timezoneId: 'Asia/Seoul', forcedColors: cfg.forcedColors || 'none',
  reducedMotion: cfg.reducedMotion || 'no-preference', colorScheme: cfg.colorScheme || 'light',
  storageState: statePath(cfg.storageState), permissions: cfg.micAllowed ? ['microphone'] : [],
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); log({ console_error: m.text() }); } });
page.on('pageerror', (e) => { errors.push(String(e)); log({ page_error: String(e) }); });
if (cfg.slowNetwork) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 20000 });
}
let shot = 0;
async function settle() { await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForTimeout(cfg.slowNetwork ? 1500 : 500); }
async function run(c) {
  const a = c.action;
  if (a === 'goto') { const url = new URL(c.path || '/', BASE).href; const t0 = Date.now(); await page.goto(url, { timeout: 60000 }); await settle(); return { url: page.url(), load_ms: Date.now() - t0 }; }
  if (a === 'snapshot') return { url: page.url(), aria: await page.locator('body').ariaSnapshot() };
  if (a === 'screenshot') {
    const file = `${cfg.shotDir}/${cfg.id}-${String(++shot).padStart(2, '0')}.png`;
    if (cfg.blurPx) await page.addStyleTag({ content: `html{filter:blur(${cfg.blurPx}px) !important}` }).then((h) => (c._h = h));
    await page.screenshot({ path: file, fullPage: !!c.fullPage });
    if (cfg.blurPx) await page.evaluate(() => { const s = [...document.querySelectorAll('style')].pop(); s?.remove(); });
    return { file, url: page.url() };
  }
  const nth = c.nth || 0;
  if (a === 'clickRole') { await page.getByRole(c.role, { name: c.name, exact: !!c.exact }).nth(nth)[cfg.touch ? 'tap' : 'click']({ timeout: 5000 }); await settle(); return { ok: true, url: page.url() }; }
  if (a === 'clickText') { await page.getByText(c.text, { exact: !!c.exact }).nth(nth)[cfg.touch ? 'tap' : 'click']({ timeout: 5000 }); await settle(); return { ok: true, url: page.url() }; }
  if (a === 'tapXY') { if (cfg.touch) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y); await settle(); return { ok: true }; }
  if (a === 'fill') { await page.getByLabel(c.label).nth(nth).fill(c.value, { timeout: 5000 }); return { ok: true }; }
  if (a === 'type') { await page.keyboard.type(c.text, { delay: 30 }); return { ok: true }; }
  if (a === 'press') { await page.keyboard.press(c.key); await page.waitForTimeout(250); const f = await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()} role=${e.getAttribute('role') || ''} name="${(e.getAttribute('aria-label') || e.innerText || e.value || '').trim().slice(0, 80)}"` : null; }); return { focused: f }; }
  if (a === 'wait') { await page.waitForTimeout(Math.min(c.ms || 1000, 15000)); return { ok: true }; }
  if (a === 'errors') return { errors };
  throw new Error('unknown action ' + a);
}
http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.headers.origin || req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
    res.writeHead(403).end();
    return;
  }
  let body = ''; for await (const ch of req) body += ch;
  let out; let cmd;
  try { cmd = JSON.parse(body); } catch { res.writeHead(400).end(); return; }
  if (!cmd || typeof cmd.action !== 'string') { res.writeHead(400).end(); return; }
  if (cfg.keyboardOnly && ['clickRole', 'clickText', 'tapXY'].includes(cmd.action)) out = { error: 'This persona cannot use a pointer. Use press (Tab, Shift+Tab, Enter, Space, arrows).' };
  else if (cfg.noScreenshots && cmd.action === 'screenshot') out = { error: 'This persona cannot see the screen. Use snapshot (what a screen reader would expose).' };
  else { try { out = await run(cmd); } catch (e) { out = { error: String(e.message || e).split('\n')[0] }; } }
  const safeCmd = ['fill', 'type', 'press'].includes(cmd.action) ? { action: cmd.action } : cmd;
  log({ cmd: safeCmd, out: out.aria ? '[aria]' : out });
  res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
}).listen(port, '127.0.0.1', () => console.log('driver ready', cfg.id, port));
