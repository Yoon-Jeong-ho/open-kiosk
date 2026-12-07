import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { mockEvent, parseEvent, posOrderId, sign, transition, verifySignature, POS_EVENTS } from '../src/pos-mock.mjs';

// Kitchen screens with their own device login, and the demonstration POS payment channel.
const secret = 'test-mock-pos-secret';
let child; let tempDir; const port = 24000 + Math.floor(Math.random() * 12000); const base = `http://127.0.0.1:${port}`;
let ipCounter = 0;
function client() {
  const cookies = new Map(); const ip = `203.0.113.${++ipCounter}`;
  const call = async (path, method = 'GET', body) => {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base, 'X-Forwarded-For': ip, Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of response.headers.getSetCookie()) { const pair = c.split(';')[0]; const i = pair.indexOf('='); const value = pair.slice(i + 1); if (value) cookies.set(pair.slice(0, i), value); else cookies.delete(pair.slice(0, i)); }
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
  };
  call.cookies = cookies;
  return call;
}
const register = (call, email) => call('/api/auth/register', 'POST', { email, password: 'correct horse battery', privacy_consent: true, store_name: '주방 테스트 카페' });
const pairCode = async (owner, kind) => (await owner('/api/merchant/devices/code', 'POST', kind ? { kind } : {})).data.code;
async function placeOrder(owner) {
  // The owner's signed-in browser may open the account store's kiosk.
  const store = (await owner('/api/merchant/me')).data.store.id;
  const state = (await owner('/api/kiosk/bootstrap', 'POST', { store })).data;
  const cart = (await owner('/api/kiosk/action', 'POST', { revision: state.revision, operation: { type: 'add', product_id: 'americano', temperature: 'hot', quantity: 1 } })).data;
  return (await owner('/api/kiosk/confirm', 'POST', { revision: cart.revision, confirmed: true, total: cart.total })).data.order;
}

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'open-kiosk-kitchen-device-'));
  child = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: tempDir, OPEN_KIOSK_TRUST_PROXY: '1', OPEN_KIOSK_MOCK_POS_SECRET: secret }, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('Test server did not start');
});
after(async () => { if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; } if (tempDir) await rm(tempDir, { recursive: true, force: true }); });

test('POS event rules: only matching amounts apply, paid orders are not paid twice, cooking orders cannot be cancelled', () => {
  const order = { id: 'a'.repeat(24), pos_order_id: posOrderId('a'.repeat(24)), total: 4500, status: 'awaiting_payment', paid_at: null };
  const completed = parseEvent(mockEvent(order, 'completed'));
  assert.equal(completed.eventType, POS_EVENTS.completed);
  assert.deepEqual(transition(order, completed), { action: 'paid', status: 'received' });
  assert.deepEqual(transition({ ...order, status: 'expired' }, completed), { action: 'paid', status: 'received' });
  assert.equal(transition({ ...order, paid_at: 1 }, completed).reason, 'already_paid');
  assert.equal(transition(order, { ...completed, amount: 100 }).reason, 'amount_mismatch');
  const cancelled = parseEvent(mockEvent(order, 'cancelled'));
  assert.equal(transition(order, cancelled).action, 'cancelled');
  assert.equal(transition({ ...order, status: 'preparing' }, cancelled).reason, 'order_in_progress');
  assert.equal(parseEvent({ eventType: 'order.order.opened.v1', data: completed }), null);
  assert.equal(parseEvent({ eventType: POS_EVENTS.completed, data: { orderKey: order.id, orderId: 'mock-other', amount: 1 } }), null);
  const body = Buffer.from('{"x":1}');
  assert.equal(verifySignature(secret, body, sign(secret, body)), true);
  assert.equal(verifySignature(secret, body, sign('other', body)), false);
  assert.equal(verifySignature('', body, sign('', body)), false);
});

test('a kitchen screen pairs with its own code and can only work the order board', async () => {
  const owner = client(); assert.equal((await register(owner, 'kitchen@example.com')).status, 201);
  const kitchen = client(); const tablet = client();

  const code = await pairCode(owner, 'kitchen');
  const wrong = await tablet('/api/kiosk/pair', 'POST', { code });
  assert.equal(wrong.status, 400); assert.equal(wrong.data.code, 'wrong_device_kind');
  assert.equal((await kitchen('/api/kitchen/board')).status, 401);
  const paired = await kitchen('/api/kitchen/pair', 'POST', { code, name: '주방 벽 태블릿' });
  assert.equal(paired.status, 201, 'a code entered on the wrong screen stays usable');
  assert.match(paired.headers.get('set-cookie'), /ok_kitchen=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=34560000/);
  assert.equal((await kitchen('/api/kitchen/pair', 'POST', { code })).status, 400, 'codes are single use');

  // A kiosk code is refused on the kitchen screen route.
  const kioskCode = await pairCode(owner, 'kiosk');
  assert.equal((await client()('/api/kitchen/pair', 'POST', { code: kioskCode })).data.code, 'wrong_device_kind');
  assert.equal((await owner('/api/merchant/devices/code', 'POST', { kind: 'printer' })).status, 400);

  const devices = (await owner('/api/merchant/devices')).data.devices;
  const screen = devices.find((d) => d.kind === 'kitchen');
  assert.equal(screen.name, '주방 벽 태블릿');

  // Order board: yes. Owner pages, menu, settings, devices: no.
  const board = await kitchen('/api/kitchen/board');
  assert.equal(board.status, 200); assert.equal(board.data.via, 'kitchen'); assert.equal(board.data.device.name, '주방 벽 태블릿');
  assert.equal(board.data.store.name, '주방 테스트 카페'); assert.ok(Array.isArray(board.data.orders)); assert.ok(board.data.settlement);
  for (const [path, method, body] of [['/api/merchant/dashboard', 'GET'], ['/api/merchant/devices', 'GET'], ['/api/merchant/me', 'GET'],
    ['/api/merchant/menu', 'PATCH', { product_id: 'americano', available: false }], ['/api/merchant/settings', 'PATCH', { payment_mode: 'after' }],
    ['/api/merchant/devices/code', 'POST', { kind: 'kitchen' }], ['/api/kiosk/bootstrap', 'POST', {}]]) {
    const result = await kitchen(path, method, body);
    assert.ok([401, 403].includes(result.status) || (path === '/api/kiosk/bootstrap' && result.data.store?.id === 'demo'), `${method} ${path} → ${result.status}`);
  }

  // The kitchen screen pays, advances and sees live updates.
  const order = await placeOrder(owner);
  assert.equal(order.status, 'awaiting_payment');
  assert.equal((await kitchen('/api/merchant/order/payment', 'POST', { id: order.id, method: 'card' })).data.status, 'received');
  assert.equal((await kitchen('/api/merchant/order', 'PATCH', { id: order.id, status: 'preparing' })).status, 200);
  const stream = await fetch(base + '/api/merchant/stream', { headers: { Cookie: `ok_kitchen=${kitchen.cookies.get('ok_kitchen')}` } });
  assert.equal(stream.status, 200); assert.match(stream.headers.get('content-type'), /event-stream/);
  await stream.body.cancel();

  // Another store's kitchen screen cannot touch this order.
  const other = client(); await register(other, 'other-kitchen@example.com');
  const otherKitchen = client(); await otherKitchen('/api/kitchen/pair', 'POST', { code: await pairCode(other, 'kitchen') });
  assert.equal((await otherKitchen('/api/merchant/order', 'PATCH', { id: order.id, status: 'ready' })).status, 404);

  // Revoking the screen from the owner's dashboard locks it out at once.
  assert.equal((await owner('/api/merchant/devices/revoke', 'POST', { id: screen.id })).status, 200);
  assert.equal((await kitchen('/api/kitchen/board')).status, 401);
  assert.equal((await kitchen('/api/merchant/order', 'PATCH', { id: order.id, status: 'ready' })).status, 401);

  // A screen can also unpair itself.
  const self = client(); await self('/api/kitchen/pair', 'POST', { code: await pairCode(owner, 'kitchen') });
  assert.equal((await self('/api/kitchen/board')).status, 200);
  assert.equal((await self('/api/kitchen/unpair', 'POST', {})).status, 200);
  assert.equal((await self('/api/kitchen/board')).status, 401);
  assert.ok(!(await owner('/api/merchant/devices')).data.devices.some((d) => d.kind === 'kitchen'));
  // The owner can open the kitchen board too.
  assert.equal((await owner('/api/kitchen/board')).data.via, 'owner');
});

test('demonstration POS channel: orders wait in the POS, a payment webhook sends them to the kitchen', async (t) => {
  const owner = client(); await register(owner, 'pos@example.com');
  assert.equal((await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'pos_mock' })).status, 200);
  assert.equal((await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'tossplace' })).status, 400);
  const webhook = (body, { id = `wh_${Math.random().toString(36).slice(2, 12)}`, key = secret, signature } = {}) => {
    const raw = JSON.stringify(body);
    return fetch(base + '/api/payments/pos-mock/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-toss-webhook-id': id, 'x-open-kiosk-signature': signature ?? sign(key, Buffer.from(raw)) }, body: raw })
      .then(async (r) => ({ status: r.status, data: await r.json() }));
  };

  await t.test('the simulator button pays the order once', async () => {
    const order = await placeOrder(owner);
    assert.equal(order.status, 'awaiting_payment'); assert.equal(order.payment, 'counter', 'for the customer it is still pay at the counter');
    const ticket = (await owner('/api/kitchen/board')).data.orders.find((o) => o.id === order.id);
    assert.equal(ticket.pos_order_id, `mock-${order.id}`);
    const sent = await owner('/api/merchant/pos-mock/event', 'POST', { id: order.id, type: 'completed' });
    assert.equal(sent.status, 200); assert.equal(sent.data.result, 'paid'); assert.equal(sent.data.simulated, true);
    const paid = (await owner('/api/kitchen/board')).data.orders.find((o) => o.id === order.id);
    assert.equal(paid.status, 'received'); assert.equal(paid.payment_method, 'pos'); assert.ok(paid.paid_at);
    assert.equal((await owner('/api/merchant/pos-mock/event', 'POST', { id: order.id, type: 'completed' })).status, 409);
    assert.equal((await owner('/api/merchant/pos-mock/event', 'POST', { id: order.id, type: 'refund' })).status, 400);
  });

  await t.test('signed webhooks apply once; bad signatures, unknown orders and wrong amounts change nothing', async () => {
    const order = await placeOrder(owner);
    const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'), { readOnly: true });
    const row = db.prepare('SELECT * FROM orders WHERE id=?').get(order.id); db.close();
    const event = mockEvent(row, 'completed');
    assert.equal((await webhook(event, { key: 'wrong' })).status, 401);
    assert.equal((await webhook(event, { id: 'x' })).status, 400);
    assert.equal((await webhook({ ...event, eventType: 'order.order.opened.v1' })).status, 400);
    const wrongAmount = await webhook({ ...event, data: { ...event.data, amount: event.data.amount + 1 } });
    assert.equal(wrongAmount.data.result, 'ignored:amount_mismatch');
    const unknown = await webhook(mockEvent({ ...row, id: 'b'.repeat(24), pos_order_id: posOrderId('b'.repeat(24)) }, 'completed'));
    assert.equal(unknown.data.result, 'ignored:unknown_order');
    const first = await webhook(event, { id: 'wh_replay_0001' });
    assert.equal(first.status, 200); assert.equal(first.data.result, 'paid'); assert.equal(first.data.duplicate, false);
    const replay = await webhook(event, { id: 'wh_replay_0001' });
    assert.equal(replay.data.duplicate, true); assert.equal(replay.data.result, 'paid');
    const conflict = await webhook(mockEvent(row, 'cancelled'), { id: 'wh_replay_0001' });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.data.code, 'pos_event_conflict');
    const amountConflict = await webhook({ ...event, data: { ...event.data, amount: 0 } }, { id: 'wh_replay_0001' });
    assert.equal(amountConflict.status, 409);
    const board = (await owner('/api/kitchen/board')).data;
    assert.equal(board.orders.find((o) => o.id === order.id).status, 'received');
    assert.ok(board.settlement.paid >= 2);
    assert.equal(board.settlement.simulated_total, board.settlement.paid_total);
    const { payments } = (await owner('/api/merchant/analytics?period=month')).data.analytics;
    assert.equal(payments.simulated_amount, board.settlement.paid_total);
    // Browser-only checks do not apply to the webhook, but a cookie alone never authenticates it.
    const noSignature = await fetch(base + '/api/payments/pos-mock/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base, Cookie: `ok_merchant=${owner.cookies.get('ok_merchant')}` }, body: JSON.stringify(event) });
    assert.equal(noSignature.status, 401);
  });

  await t.test('a POS cancellation cancels an unpaid order', async () => {
    const order = await placeOrder(owner);
    assert.equal((await owner('/api/merchant/pos-mock/event', 'POST', { id: order.id, type: 'cancelled' })).data.result, 'cancelled');
    assert.equal((await owner('/api/kitchen/board')).data.orders.find((o) => o.id === order.id).status, 'cancelled');
  });

  await t.test('counter-mode orders are not POS orders', async () => {
    await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'counter' });
    const order = await placeOrder(owner);
    assert.equal((await owner('/api/merchant/pos-mock/event', 'POST', { id: order.id, type: 'completed' })).status, 404);
  });
});
