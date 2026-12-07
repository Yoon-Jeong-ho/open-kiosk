import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';

let child; let tempDir; const port = 24000 + Math.floor(Math.random() * 12000); const base = `http://127.0.0.1:${port}`;
function client(ip = '192.0.2.1') {
  const cookies = new Map();
  return async (path, method = 'GET', body) => {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base, 'X-Forwarded-For': ip, Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const cookie of response.headers.getSetCookie()) { const pair = cookie.split(';')[0]; const i = pair.indexOf('='); cookies.set(pair.slice(0, i), pair.slice(i + 1)); }
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
  };
}
const application = (more = {}) => ({ store_name: '골목 커피', store_type: 'cafe', region: '서울 마포구', contact: 'owner@example.com', message: '주말 점심이 바빠요', privacy_consent: true, ...more });

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'open-kiosk-launch-'));
  child = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: tempDir, OPEN_KIOSK_TRUST_PROXY: '1', OPEN_KIOSK_COMMIT: 'abcdef1234567890' }, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('Test server did not start');
});
after(async () => { if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; } if (tempDir) await rm(tempDir, { recursive: true, force: true }); });

test('health reports what is running and that the database answers', async () => {
  const { status, data, headers } = await client()('/api/health');
  assert.equal(status, 200);
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.deepEqual({ ok: data.ok, database: data.database, commit: data.commit, ai_budget: data.ai_budget }, { ok: true, database: 'ok', commit: 'abcdef123456', ai_budget: 'ok' });
  assert.match(data.version, /^\d+\.\d+\.\d+$/);
  assert.ok(Number.isInteger(data.uptime_s));
  const head = await fetch(base + '/api/health', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal((await fetch(base + '/api/config', { method: 'HEAD' })).status, 405);
});

test('serves the pilot page and robots.txt', async () => {
  const call = client();
  assert.equal((await call('/pilot')).status, 200);
  const robots = await call('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.data, /Disallow: \/api\//);
});

test('stores a valid pilot application and rejects incomplete ones', async () => {
  const call = client('192.0.2.10');
  assert.equal((await call('/api/pilot-requests', 'POST', application({ privacy_consent: false }))).data.code, 'consent_required');
  assert.equal((await call('/api/pilot-requests', 'POST', application({ contact: 'not a contact' }))).data.code, 'invalid_contact');
  assert.equal((await call('/api/pilot-requests', 'POST', application({ store_name: '  ' }))).data.code, 'invalid_store_name');
  assert.equal((await call('/api/pilot-requests', 'POST', application({ contact: '010-1234-5678', store_type: 'spaceship', message: '=HYPERLINK("https://evil.example")' }))).status, 201);
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  const rows = db.prepare('SELECT store_name,store_type,contact FROM pilot_requests').all();
  db.close();
  assert.deepEqual(rows.map((r) => ({ ...r })), [{ store_name: '골목 커피', store_type: 'other', contact: '010-1234-5678' }]);
  const listed = spawnSync(process.execPath, ['scripts/pilot-requests.mjs'], { env: { ...process.env, OPEN_KIOSK_DATA_DIR: tempDir }, encoding: 'utf8' });
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /골목 커피,other,서울 마포구,010-1234-5678,"'=HYPERLINK\(""https:\/\/evil\.example""\)"/);
});

test('drops bot submissions silently and limits each visitor', async () => {
  const bot = client('192.0.2.20');
  assert.equal((await bot('/api/pilot-requests', 'POST', application({ website: 'https://spam.example' }))).status, 201);
  const call = client('192.0.2.21');
  for (let i = 0; i < 5; i++) assert.equal((await call('/api/pilot-requests', 'POST', application())).status, 201);
  assert.equal((await call('/api/pilot-requests', 'POST', application())).status, 429);
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM pilot_requests WHERE contact='owner@example.com'").get().n, 5);
  db.close();
});

test('seeds a showcase store whose dashboard has weeks of orders, and refuses real stores', async () => {
  const seed = (email) => spawnSync(process.execPath, ['scripts/seed-demo.mjs', email, '--days', '63'], { env: { ...process.env, OPEN_KIOSK_DATA_DIR: tempDir }, input: 'showcase-password-1\n', encoding: 'utf8' });
  const first = seed('showcase@example.com');
  assert.equal(first.status, 0, first.stderr);
  const summary = JSON.parse(first.stdout);
  assert.ok(summary.orders > 300, `only ${summary.orders} orders`);
  const again = seed('showcase@example.com');
  assert.equal(again.status, 0, again.stderr);
  assert.equal(JSON.parse(again.stdout).refreshed, true);
  const call = client('192.0.2.30');
  assert.equal((await call('/api/auth/login', 'POST', { email: 'showcase@example.com', password: 'showcase-password-1' })).status, 200);
  const month = (await call('/api/merchant/analytics?period=month')).data.analytics;
  assert.ok(month.totals.orders > 200);
  assert.ok(month.previous, 'month-over-month comparison needs history before the period');
  assert.ok(month.funnel.shown > 0 && month.funnel.confirmed > 0);
  {
    const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
    const confirmed = db.prepare('SELECT e.products, o.lines FROM recommendation_events e JOIN orders o ON o.id=e.order_id').all();
    db.close();
    assert.ok(confirmed.length > 0);
    for (const { products, lines } of confirmed) {
      const ordered = new Set(JSON.parse(lines).map((l) => l.product_id));
      assert.ok(products.split(',').every((p) => ordered.has(p)), `${products} missing from its order`);
    }
  }
  assert.ok(month.timeline.every((d) => !d.partial || d === month.timeline.at(-1)));
  // A real store (orders not made by the seed) is never reset.
  const owner = client('192.0.2.31');
  assert.equal((await owner('/api/auth/register', 'POST', { store_name: '진짜 카페', email: 'real@example.com', password: 'real-password-1', privacy_consent: true })).status, 201);
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  const store = db.prepare("SELECT store_id FROM accounts WHERE email='real@example.com'").get().store_id;
  db.prepare("INSERT INTO orders(id,store_id,number,lines,total,status,kiosk_hash,revision,created,business_day) VALUES ('real-1',?,1,'[]',0,'completed','kiosk-x',1,?,'2026-12-01')").run(store, Date.now());
  db.close();
  const refused = seed('real@example.com');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /Refusing/);
});

test('health reflects the shared request ceiling even when the daily dollar budget remains', async () => {
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  const today = new Date().toISOString().slice(0, 10);
  db.prepare('INSERT INTO usage(day,requests) VALUES (?,5000) ON CONFLICT(day) DO UPDATE SET requests=5000').run(today);
  try {
    assert.equal((await client()('/api/health')).data.ai_budget, 'exhausted');
  } finally {
    db.prepare('DELETE FROM usage WHERE day=?').run(today);
    db.close();
  }
});
