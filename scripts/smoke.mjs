// Launch smoke test: run from any computer against the public address after each deploy.
// Usage: node scripts/smoke.mjs https://kiosk.example.com
// Checks HTTPS, the health endpoint, key pages, security headers and that the public demo kiosk starts.
// It does not place orders or call the AI, so it costs nothing and leaves no data behind except
// one public-demo kiosk session that expires on its own.
const base = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error('Usage: node scripts/smoke.mjs https://kiosk.example.com'); process.exit(2); }
let failed = 0;
const check = async (name, fn) => {
  try { const note = await fn(); console.log(`ok   ${name}${note ? ` (${note})` : ''}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
};
const must = (cond, message) => { if (!cond) throw new Error(message); };
const get = (path, init) => fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(15000), ...init });

await check('HTTPS address', async () => must(base.startsWith('https://'), 'use the https:// address; the microphone only works over HTTPS'));
if (base.startsWith('https://')) {
  await check('plain HTTP redirects to HTTPS', async () => {
    const res = await fetch(base.replace('https://', 'http://') + '/', { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    must([301, 302, 307, 308].includes(res.status) && (res.headers.get('location') || '').startsWith('https://'), `got ${res.status}; turn on "Always Use HTTPS" in Cloudflare`);
  });
}
await check('health', async () => {
  const res = await get('/api/health'); const body = await res.json();
  must(res.status === 200 && body.ok, `status ${res.status}`);
  must(body.database === 'ok', 'database not ok');
  return `version ${body.version}, commit ${body.commit ?? 'unknown'}, AI ${body.ai_configured ? 'on' : 'OFF'}, budget ${body.ai_budget}, up ${body.uptime_s}s`;
});
for (const path of ['/', '/kiosk', '/pilot', '/pricing', '/privacy', '/js/app.js', '/robots.txt']) {
  await check(`page ${path}`, async () => { const res = await get(path); must(res.status === 200, `status ${res.status}`); });
}
await check('security headers', async () => {
  const res = await get('/');
  must(/max-age=\d+/.test(res.headers.get('strict-transport-security') || ''), 'no HSTS: set OPEN_KIOSK_SECURE_COOKIES=1');
  must((res.headers.get('content-security-policy') || '').includes("default-src 'self'"), 'no CSP');
  must((res.headers.get('permissions-policy') || '').includes('microphone=(self)'), 'microphone not allowed');
});
await check('private files are not served', async () => {
  for (const path of ['/.env', '/.git/config', '/.data/open-kiosk.sqlite']) { const res = await get(path); must(res.status === 404, `${path} -> ${res.status}`); }
});
await check('public demo kiosk starts', async () => {
  const res = await get('/api/kiosk/bootstrap', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base }, body: JSON.stringify({ store: 'demo' }) });
  const body = await res.json(); must(res.status === 201 || res.status === 200, `status ${res.status}: ${body.error || ''}`);
  must((res.headers.get('set-cookie') || '').includes('Secure') || !base.startsWith('https://'), 'session cookie is not Secure: set OPEN_KIOSK_SECURE_COOKIES=1');
  return `store ${body.store?.name ?? 'demo'}, ${body.products?.length ?? '?'} menu items`;
});
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
