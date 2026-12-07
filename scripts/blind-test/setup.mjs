import { chromium } from 'playwright';
import { saveState } from './state.mjs';

const base = new URL(process.env.BASE || 'http://127.0.0.1:4310').origin;
const names = process.argv.slice(2);
if (names.some((name) => !/^[A-Za-z0-9_-]{1,40}$/.test(name) || name === 'owner')) throw new Error('Invalid device name');
if (!process.env.OWNER_EMAIL || !process.env.OWNER_PASSWORD) throw new Error('Set OWNER_EMAIL and OWNER_PASSWORD');
const browser = await chromium.launch();
const options = { extraHTTPHeaders: { Origin: base, 'x-open-kiosk': '1' } };
async function send(ctx, method, path, data) {
  const res = await ctx.request.fetch(base + '/api/' + path, { method, data, maxRedirects: 0 });
  if (!res.ok()) throw new Error(`${path} failed (HTTP ${res.status()})`);
  return res.json();
}

try {
  const owner = await browser.newContext(options);
  await send(owner, 'POST', 'auth/login', { email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD });
  await send(owner, 'PATCH', 'merchant/settings', { payment_mode: 'counter' });
  await send(owner, 'PATCH', 'merchant/menu-information', {
    product_id: 'sandwich', language: 'ko', origin: '햄: 국내산(돼지고기), 치즈: 덴마크산',
    ingredients: '호밀빵, 햄, 체다 치즈, 양상추, 토마토, 머스터드 소스',
  });
  await saveState(owner, 'owner');
  for (const name of names) {
    if (name.startsWith('kitchen')) continue;
    const { code } = await send(owner, 'POST', 'merchant/devices/code', { kind: 'kiosk' });
    const tablet = await browser.newContext(options);
    await send(tablet, 'POST', 'kiosk/pair', { code, name });
    await saveState(tablet, name);
    await tablet.close();
  }
} finally {
  await browser.close();
}
