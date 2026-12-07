import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { budgetConfig, storeLimit, checkBudget, budgetEstimate, referenceOrderCost } from '../src/ai-budget.mjs';
import { hashPassword, verifyPassword, checkCredentials } from '../src/passwords.mjs';
import { textOptions } from '../src/ai.mjs';
import { DatabaseSync } from 'node:sqlite';

let child; let tempDir; const port = 24000 + Math.floor(Math.random() * 12000); const base = `http://127.0.0.1:${port}`;
let ipCounter = 0;
function client() {
  const cookies = new Map(); const ip = `198.51.100.${++ipCounter}`;
  return async (path, method = 'GET', body) => {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base, 'X-Forwarded-For': ip, Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const cookie of response.headers.getSetCookie()) { const pair = cookie.split(';')[0]; const i = pair.indexOf('='); const value = pair.slice(i + 1); if (value) cookies.set(pair.slice(0, i), value); else cookies.delete(pair.slice(0, i)); }
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
  };
}
const register = (call, email, extra = {}) => call('/api/auth/register', 'POST', { email, password: 'correct horse battery', privacy_consent: true, store_name: '테스트 카페', ...extra });

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'open-kiosk-accounts-'));
  child = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: tempDir, OPEN_KIOSK_TRUST_PROXY: '1', OPEN_KIOSK_STORE_MONTHLY_USD: '10', OPEN_KIOSK_COST_TRANSCRIBE_USD: '0.002', OPEN_KIOSK_COST_INTERPRET_USD: '0.002', OPEN_KIOSK_COST_SPEECH_USD: '0.003' }, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('Test server did not start');
});
after(async () => { if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; } if (tempDir) await rm(tempDir, { recursive: true, force: true }); });

test('passwords are salted scrypt hashes and credentials are validated', async () => {
  const a = await hashPassword('correct horse battery'); const b = await hashPassword('correct horse battery');
  assert.notEqual(a, b); assert.match(a, /^scrypt\$/);
  assert.equal(await verifyPassword('correct horse battery', a), true);
  assert.equal(await verifyPassword('wrong horse battery', a), false);
  assert.ok(checkCredentials({ email: 'not-an-email', password: 'long enough pw' }).error);
  assert.ok(checkCredentials({ email: 'a@b.co', password: 'short' }).error);
  assert.equal(checkCredentials({ email: ' Owner@Example.COM ', password: 'long enough pw' }).email, 'owner@example.com');
});

test('owner registers a store account that survives a new browser through login', async () => {
  const call = client();
  assert.equal((await register(call, 'weak@example.com', { password: 'short' })).status, 400);
  assert.equal((await register(call, 'noconsent@example.com', { privacy_consent: false })).status, 400);
  const created = await register(call, 'owner@example.com');
  assert.equal(created.status, 201);
  assert.match(created.headers.get('set-cookie'), /ok_merchant=.*HttpOnly; SameSite=Strict; Max-Age=34560000/);
  assert.equal((await call('/api/merchant/me')).data.account.email, 'owner@example.com');
  assert.equal((await register(client(), 'OWNER@example.com')).status, 409);

  const other = client();
  assert.equal((await other('/api/auth/login', 'POST', { email: 'owner@example.com', password: 'wrong password!!' })).status, 401);
  assert.equal((await other('/api/auth/login', 'POST', { email: 'nobody@example.com', password: 'whatever password' })).status, 401);
  const login = await other('/api/auth/login', 'POST', { email: 'owner@example.com', password: 'correct horse battery' });
  assert.equal(login.status, 200); assert.equal(login.data.store_id, created.data.store_id);
  const dashboard = await other('/api/merchant/dashboard');
  assert.equal(dashboard.data.account.email, 'owner@example.com'); assert.equal(dashboard.data.demo, false);
  assert.equal(dashboard.data.ai_budget.period, 'month');
});

test('repeated wrong passwords lock the account for 15 minutes', async () => {
  await register(client(), 'locked@example.com');
  const attacker = client();
  for (let i = 0; i < 10; i++) assert.equal((await attacker('/api/auth/login', 'POST', { email: 'locked@example.com', password: `wrong password ${i}` })).status, 401);
  const owner = client();
  assert.equal((await owner('/api/auth/login', 'POST', { email: 'locked@example.com', password: 'correct horse battery' })).status, 429);
});

test('a trial store converts to an account and keeps its id and data', async () => {
  const call = client();
  const trial = (await call('/api/auth/demo', 'POST', { preset: 'garden', demo_acknowledged: true })).data;
  const converted = await register(call, 'trial-owner@example.com', { store_name: '' });
  assert.equal(converted.status, 201); assert.equal(converted.data.converted, true); assert.equal(converted.data.store_id, trial.store_id);
  assert.equal((await call('/api/merchant/me')).data.store.id, trial.store_id);
});

test('an account store opens its kiosk only on paired devices or the owner browser', async () => {
  const owner = client();
  const { store_id: storeId } = (await register(owner, 'devices@example.com')).data;
  const stranger = client();
  const denied = await stranger('/api/kiosk/bootstrap', 'POST', { store: storeId });
  assert.equal(denied.status, 403); assert.equal(denied.data.code, 'device_required');
  assert.equal((await owner('/api/kiosk/bootstrap', 'POST', { store: storeId })).status, 201);

  const tablet = client();
  assert.equal((await tablet('/api/kiosk/pair', 'POST', { code: '12345' })).status, 400);
  const { code } = (await owner('/api/merchant/devices/code', 'POST', {})).data;
  assert.match(code, /^\d{6}$/);
  const paired = await tablet('/api/kiosk/pair', 'POST', { code, name: '계산대 태블릿' });
  assert.equal(paired.status, 201); assert.equal(paired.data.store.id, storeId);
  assert.match(paired.headers.get('set-cookie'), /ok_device=.*Max-Age=34560000/);
  assert.equal((await client()('/api/kiosk/pair', 'POST', { code })).status, 400, 'codes are single use');

  const session = await tablet('/api/kiosk/bootstrap', 'POST', {});
  assert.equal(session.status, 201); assert.equal(session.data.store.id, storeId);
  const { devices } = (await owner('/api/merchant/devices')).data;
  assert.equal(devices.length, 1); assert.equal(devices[0].name, '계산대 태블릿');

  assert.equal((await owner('/api/merchant/devices/revoke', 'POST', { id: devices[0].id })).status, 200);
  assert.equal((await tablet('/api/kiosk/state')).status, 401, 'revoking ends the tablet order session');
  assert.equal((await tablet('/api/kiosk/bootstrap', 'POST', { store: storeId })).status, 403);
});

test('trial stores and the public demo still open from a link', async () => {
  const call = client();
  const trial = (await call('/api/auth/demo', 'POST', { preset: 'garden', demo_acknowledged: true })).data;
  assert.equal((await client()('/api/kiosk/bootstrap', 'POST', { store: trial.store_id })).status, 201);
  const demo = await client()('/api/kiosk/bootstrap', 'POST', {});
  assert.equal(demo.status, 201); assert.equal(demo.data.store.id, 'demo');
});

test('money budgets stop a store or the whole server before the estimate is exceeded', () => {
  const config = budgetConfig({ OPEN_KIOSK_STORE_MONTHLY_USD: '1', OPEN_KIOSK_DEMO_DAILY_USD: '0.01', OPEN_KIOSK_AI_DAILY_USD: '2' });
  assert.deepEqual(storeLimit(config, { storeId: 'demo', hasAccount: false }), { period: 'day', limit: 10000 });
  assert.equal(storeLimit(config, { storeId: 'abc', hasAccount: true }).limit, 1000000);
  assert.equal(storeLimit(config, { storeId: 'abc', hasAccount: false }).limit, 500000);
  const store = storeLimit(config, { storeId: 'abc', hasAccount: true });
  assert.equal(checkBudget({ cost: 2000, globalToday: 0, storeSpent: 998000, storeBudget: store, globalDaily: config.globalDaily }).ok, true);
  assert.equal(checkBudget({ cost: 2000, globalToday: 0, storeSpent: 999000, storeBudget: store, globalDaily: config.globalDaily }).code, 'store_budget');
  assert.equal(checkBudget({ cost: 2000, globalToday: 1999000, storeSpent: 0, storeBudget: store, globalDaily: config.globalDaily }).code, 'global_budget');
  assert.equal(budgetConfig({ OPEN_KIOSK_COST_SPEECH_USD: 'nonsense' }).unit.speech, 3000);
});

test('reasoning models get a low effort and extra output room; older models are unchanged', () => {
  assert.deepEqual(textOptions('gpt-5-mini', 1400), { model: 'gpt-5-mini', store: false, max_output_tokens: 3400, reasoning: { effort: 'minimal' } });
  assert.deepEqual(textOptions('gpt-4.1-mini', 1400), { model: 'gpt-4.1-mini', store: false, max_output_tokens: 1400 });
});

test('concurrent wrong passwords still count toward the lock', async () => {
  await register(client(), 'parallel@example.com');
  const attempts = Array.from({ length: 15 }, (_, i) => client()('/api/auth/login', 'POST', { email: 'parallel@example.com', password: `wrong password ${i}` }));
  for (const result of await Promise.all(attempts)) assert.ok([401, 429].includes(result.status));
  assert.equal((await client()('/api/auth/login', 'POST', { email: 'parallel@example.com', password: 'correct horse battery' })).status, 429);
});

test('converting a trial store ends order sessions opened from its link', async () => {
  const owner = client();
  const trial = (await owner('/api/auth/demo', 'POST', { preset: 'garden', demo_acknowledged: true })).data;
  const visitor = client();
  assert.equal((await visitor('/api/kiosk/bootstrap', 'POST', { store: trial.store_id })).status, 201);
  assert.equal((await register(owner, 'convert-sessions@example.com', { store_name: '' })).status, 201);
  assert.equal((await visitor('/api/kiosk/state')).status, 401);
  assert.equal((await visitor('/api/kiosk/help', 'POST', {})).status, 401);
});

test('a paired tablet in daily use gets its session cookie renewed', async () => {
  const owner = client();
  await register(owner, 'renew@example.com');
  const { code } = (await owner('/api/merchant/devices/code', 'POST', {})).data;
  const tablet = client();
  await tablet('/api/kiosk/pair', 'POST', { code });
  assert.equal((await tablet('/api/kiosk/bootstrap', 'POST', {})).status, 201);
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  db.exec('PRAGMA busy_timeout=5000');
  db.prepare('UPDATE kiosks SET expires=? WHERE device_id IS NOT NULL').run(Date.now() + 3600000);
  db.close();
  const state = await tablet('/api/kiosk/state');
  assert.equal(state.status, 200);
  assert.match(state.headers.get('set-cookie') || '', /ok_kiosk=[a-f0-9]{64}; .*Max-Age=604800/);
  const again = await tablet('/api/kiosk/bootstrap', 'POST', {});
  assert.equal(again.status, 200); assert.match(again.headers.get('set-cookie') || '', /Max-Age=604800/);
});

test('owner-only kiosk sessions stop when the owner logs out', async () => {
  const owner = client();
  const { store_id } = (await register(owner, 'logout-kiosk@example.com')).data;
  assert.equal((await owner('/api/kiosk/bootstrap', 'POST', { store: store_id })).status, 201);
  assert.equal((await owner('/api/auth/logout', 'POST', {})).status, 200);
  assert.equal((await owner('/api/kiosk/state')).status, 401);
  assert.equal((await owner('/api/kiosk/help', 'POST', {})).status, 401);
});

test('plan estimates honor the operator ceiling, trial isolation and changes in call costs', () => {
  const config = budgetConfig({ OPEN_KIOSK_STORE_MONTHLY_USD: '27' });
  const owner = { storeId: 'abc', hasAccount: true, plan: 'plus' };
  assert.equal(referenceOrderCost(config), 18000);
  assert.equal(budgetEstimate(config, storeLimit(config, owner)), 1500);
  assert.equal(budgetEstimate(config, storeLimit(config, { ...owner, plan: 'essential' })), 300);
  assert.equal(budgetEstimate(config, storeLimit(config, { ...owner, hasAccount: false })), 27);
  assert.equal(budgetEstimate(config, storeLimit(config, owner), 26999000), 0);
  assert.equal(budgetEstimate(config, storeLimit(budgetConfig(), owner)), 555);
  const costly = budgetConfig({ OPEN_KIOSK_COST_TRANSCRIBE_USD: '0.006' });
  assert.equal(budgetEstimate(costly, storeLimit(costly, owner)), 333);
  assert.equal(budgetConfig({ OPEN_KIOSK_DAILY_AI_LIMIT: '0' }).dailyCalls, 0);
});

test('the dashboard follows the saved plan and keeps spend when a plan changes', async () => {
  const owner = client();
  const { store_id } = (await register(owner, 'budget-plan@example.com')).data;
  const choose = (plan) => owner('/api/subscription/demo', 'POST', {
    plan, demo_acknowledged: true, idempotency_key: 'budget-test-' + plan,
  });
  const budget = async () => (await owner('/api/merchant/dashboard')).data.ai_budget;
  const { plans } = (await owner('/api/config')).data;
  assert.equal(plans.essential.estimatedVoiceOrders, 300);
  assert.equal(plans.plus.estimatedVoiceOrders, 555);
  assert.equal((await choose('essential')).status, 201);
  assert.equal((await budget()).limit_usd, 5.4);
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  db.prepare('INSERT INTO ai_spend(day,store_id,micro_usd,calls) VALUES (?,?,?,?)')
    .run(new Date().toISOString().slice(0, 10), store_id, 18000, 8);
  db.close();
  assert.equal((await budget()).estimated_orders_left, 299);
  assert.equal((await choose('plus')).status, 201);
  const plus = await budget();
  assert.equal(plus.spent_usd, 0.018);
  assert.equal(plus.limit_usd, 10);
  assert.equal(plus.estimated_orders_left, 554);
  await owner('/api/subscription/cancel', 'POST', {});
  assert.equal((await budget()).spent_usd, 0.018);
});
