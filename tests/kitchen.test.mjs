import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';

// Kitchen order reliability: counter payment before cooking, expiry, daily numbering and live updates.
let child; let tempDir; const port = 24000 + Math.floor(Math.random() * 12000); const base = `http://127.0.0.1:${port}`;
function client() {
  const cookies = new Map();
  const cookie = () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  const call = async (path, method = 'GET', body) => {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: base, Cookie: cookie() }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of response.headers.getSetCookie()) { const pair = c.split(';')[0]; const i = pair.indexOf('='); cookies.set(pair.slice(0, i), pair.slice(i + 1)); }
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
  };
  call.cookie = cookie;
  return call;
}
const signup = async (call, preset = 'garden') => (await call('/api/auth/demo', 'POST', { preset, demo_acknowledged: true })).data;
const bootstrap = async (call, store) => (await call('/api/kiosk/bootstrap', 'POST', { store })).data;
const add = async (call, state) => call('/api/kiosk/action', 'POST', { revision: state.revision, operation: { type: 'add', product_id: 'americano', temperature: 'hot', quantity: 2, price: 1 } });

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'open-kiosk-kitchen-'));
  const oldDb = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
  oldDb.exec(`
    CREATE TABLE orders(id TEXT PRIMARY KEY, store_id TEXT NOT NULL, number INTEGER NOT NULL, lines TEXT NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'received', kiosk_hash TEXT NOT NULL, revision INTEGER NOT NULL, created INTEGER NOT NULL, UNIQUE(kiosk_hash,revision));
    INSERT INTO orders(id,store_id,number,lines,total,status,kiosk_hash,revision,created) VALUES
      ('legacy-a','legacy',7,'[]',3500,'completed','k1',1,1700000000000), ('legacy-b','legacy',7,'[]',3500,'received','k2',1,1700000000500);
  `);
  oldDb.close();
  child = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: tempDir }, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('Test server did not start');
});
after(async () => { if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; } if (tempDir) await rm(tempDir, { recursive: true, force: true }); });

test('migrates pre-payment orders, keeping their numbers even when an old race duplicated one', () => {
  const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'), { readOnly: true });
  const rows = db.prepare("SELECT id,number,business_day,payment_method,paid_at FROM orders WHERE store_id='legacy' ORDER BY id").all(); db.close();
  assert.deepEqual(rows.map((r) => [r.number, r.payment_method, !!r.paid_at]), [[7, 'unrecorded', true], [7, 'unrecorded', true]]);
  assert.equal(rows[0].business_day, '2023-11-15'); assert.equal(rows[1].business_day, 'legacy-legacy-b');
});

test('counter payment, post-payment stores, expiry, cancellation, daily numbers and live updates', async (t) => {
  const owner = client(); const store = (await signup(owner, 'campus')).store_id;
  const order = async () => {
    const customer = client(); const cart = (await add(customer, await bootstrap(customer, store))).data;
    return customer('/api/kiosk/confirm', 'POST', { revision: cart.revision, confirmed: true, total: cart.total });
  };
  const dashboard = async () => (await owner('/api/merchant/dashboard')).data;
  const pay = (id, method = 'card', ref) => owner('/api/merchant/order/payment', 'POST', { id, method, ref });

  await t.test('an order waits for counter payment before it reaches the kitchen', async () => {
    const placed = await order(); const id = placed.data.order.id;
    assert.equal(placed.status, 201); assert.equal(placed.data.order.status, 'awaiting_payment'); assert.equal(placed.data.payment_window_minutes, 15);
    assert.equal((await owner('/api/merchant/order', 'PATCH', { id, status: 'preparing' })).status, 409);
    assert.equal((await owner('/api/merchant/order', 'PATCH', { id, status: 'received' })).status, 409);
    assert.equal((await pay(id, 'bitcoin')).status, 400);
    assert.equal((await pay(id, '__proto__')).status, 400);
    assert.equal((await pay(id, ['card'])).status, 400);
    assert.equal((await pay(id, 'card', '12a4')).status, 400);
    const paid = await pay(id, 'card', '1234'); assert.equal(paid.status, 200); assert.equal(paid.data.status, 'received');
    assert.equal((await pay(id, 'cash')).status, 409);
    const ticket = (await dashboard()).orders.find((o) => o.id === id);
    assert.equal(ticket.status, 'received'); assert.equal(ticket.payment_method, 'card'); assert.equal(ticket.payment_ref, '1234'); assert.ok(ticket.paid_at);
    assert.equal((await owner('/api/merchant/order', 'PATCH', { id, status: 'preparing' })).status, 200);
    assert.equal((await owner('/api/merchant/order/cancel', 'POST', { id })).status, 409);
  });

  await t.test('unpaid orders expire after 15 minutes but can still be paid late; staff can cancel', async () => {
    const late = (await order()).data.order.id; const abandoned = (await order()).data.order.id;
    const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
    db.prepare('UPDATE orders SET created=created-? WHERE id IN (?,?)').run(16 * 60000, late, abandoned); db.close();
    const before = await dashboard();
    assert.equal(before.orders.find((o) => o.id === late).status, 'expired');
    assert.equal(before.settlement.expired, 2);
    assert.equal(before.settlement.unpaid, 0);
    assert.equal(before.settlement.ordered, 1);
    assert.equal(before.settlement.ordered_total, before.settlement.paid_total);
    assert.equal((await pay(late, 'easy')).data.status, 'received');
    const cancelled = await owner('/api/merchant/order/cancel', 'POST', { id: abandoned });
    assert.equal(cancelled.status, 200); assert.equal(cancelled.data.refund_needed, false);
    const after = await dashboard();
    assert.equal(after.orders.find((o) => o.id === abandoned).status, 'cancelled');
    assert.deepEqual([after.settlement.ordered, after.settlement.paid, after.settlement.unpaid, after.settlement.cancelled], [2, 2, 0, 1]);
    assert.equal(after.settlement.paid_total, after.settlement.ordered_total);
  });

  await t.test('post-payment stores send orders straight to the kitchen and keep them unpaid until confirmed', async () => {
    assert.equal((await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'free' })).status, 400);
    assert.equal((await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'after' })).status, 200);
    const placed = (await order()).data.order;
    assert.equal(placed.status, 'received'); assert.equal(placed.payment, 'after');
    assert.equal((await owner('/api/merchant/order', 'PATCH', { id: placed.id, status: 'preparing' })).status, 200);
    let settlement = (await dashboard()).settlement; assert.equal(settlement.unpaid, 1); assert.equal(settlement.unpaid_total, placed.total);
    const paid = await pay(placed.id, 'cash'); assert.equal(paid.data.status, 'preparing');
    settlement = (await dashboard()).settlement; assert.equal(settlement.unpaid, 0);
    assert.equal((await dashboard()).store.payment_mode, 'after');
    await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'counter' });
  });

  await t.test('served-but-unpaid orders stay on screen however many orders finish after them', async () => {
    await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'after' });
    const placed = (await order()).data.order;
    for (const status of ['preparing', 'ready', 'completed']) assert.equal((await owner('/api/merchant/order', 'PATCH', { id: placed.id, status })).status, 200);
    const db = new DatabaseSync(join(tempDir, 'open-kiosk.sqlite'));
    const insert = db.prepare("INSERT INTO orders(id,store_id,number,lines,total,status,kiosk_hash,revision,created,business_day,paid_at,payment_method) VALUES (?,?,?,'[]',1000,'completed',?,1,?,'2000-01-01',?, 'card')");
    for (let i = 0; i < 35; i++) insert.run(`filler-${i}`, store, i + 1, `filler-${i}`, Date.now() + i, Date.now());
    const listed = (await dashboard()).orders;
    assert.ok(listed.some((o) => o.id === placed.id && !o.paid_at));
    assert.equal(listed.filter((o) => o.id.startsWith('filler-')).length, 30);
    assert.equal((await pay(placed.id, 'card')).status, 200);
    db.prepare("DELETE FROM orders WHERE id LIKE 'filler-%'").run(); db.close();
    await owner('/api/merchant/settings', 'PATCH', { payment_mode: 'counter' });
  });

  await t.test('simultaneous confirmations get distinct consecutive numbers for the day', async () => {
    const carts = await Promise.all(Array.from({ length: 20 }, async () => {
      const customer = client(); const cart = (await add(customer, await bootstrap(customer, store))).data; return { customer, cart };
    }));
    const placed = await Promise.all(carts.map(({ customer, cart }) => customer('/api/kiosk/confirm', 'POST', { revision: cart.revision, confirmed: true, total: cart.total })));
    assert.ok(placed.every((r) => r.status === 201));
    const numbers = (await dashboard()).orders.map((o) => o.number).sort((a, b) => a - b);
    assert.deepEqual(numbers, Array.from({ length: 25 }, (_, i) => i + 1));
  });

  await t.test('orders still to handle are listed oldest first, so a new order never shifts the buttons staff are about to press', async () => {
    const open = (await dashboard()).orders.filter((o) => ['awaiting_payment', 'expired', 'received', 'preparing', 'ready'].includes(o.status));
    assert.ok(open.length > 1);
    for (let i = 1; i < open.length; i++) assert.ok(open[i - 1].created <= open[i].created);
  });

  await t.test('an open kitchen screen hears about new orders immediately', async () => {
    const controller = new AbortController();
    const response = await fetch(base + '/api/merchant/stream', { headers: { Cookie: owner.cookie() }, signal: controller.signal });
    assert.equal(response.status, 200); assert.match(response.headers.get('content-type'), /text\/event-stream/);
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let text = '';
    const waitFor = async (pattern) => { while (!pattern.test(text)) { const { value, done } = await reader.read(); if (done) break; text += decoder.decode(value); } return pattern.test(text); };
    assert.ok(await waitFor(/event: ready/));
    await order();
    assert.ok(await waitFor(/event: change/));
    controller.abort();
    assert.equal((await fetch(base + '/api/merchant/stream')).status, 401);
  });
});


test('kitchen screen tells new tickets from refreshes and flags a silent connection', async () => {
  const { arrivals, connectionState, STALE_AFTER } = await import('../public/js/kitchen-alerts.js');
  const known = new Map([['a', 'awaiting_payment'], ['b', 'received'], ['c', 'preparing']]);
  const next = [{ id: 'a', status: 'received' }, { id: 'b', status: 'received' }, { id: 'c', status: 'ready' }, { id: 'd', status: 'awaiting_payment' }, { id: 'e', status: 'received' }];
  const fresh = arrivals(known, next);
  assert.deepEqual(fresh.kitchen.map((o) => o.id), ['a', 'e']);   // just paid + new post-payment order; b was already shown
  assert.deepEqual(fresh.counter.map((o) => o.id), ['d']);
  const at = Date.now();
  assert.equal(connectionState({ now: at, lastOk: at - 1000, live: true }).level, 'ok');
  assert.equal(connectionState({ now: at, lastOk: at - STALE_AFTER - 1, live: true }).level, 'stale');
  assert.equal(connectionState({ now: at, lastOk: 0 }).level, 'stale');
  assert.equal(connectionState({ now: at, lastOk: at - 6000, live: false, failing: true }).level, 'stale');
  assert.equal(connectionState({ now: at, lastOk: at - 6000, live: true, failing: true }).level, 'ok');
  assert.equal(connectionState({ now: at, lastOk: at, authLost: true }).level, 'auth');
  assert.match(connectionState({ now: at, lastOk: at - STALE_AFTER - 1 }).message, /끊겼어요/);
});

test('every kiosk language tells the customer to pay at the counter with number and amount', async () => {
  const { languages, tr } = await import('../public/js/locale.js');
  for (const { id } of languages) {
    for (const key of ['payTitle', 'payAtCounter', 'payWindow', 'payLater']) assert.notEqual(tr(id, key), key);
    const text = tr(id, 'payAtCounter', { number: 12, total: '11,200' });
    assert.match(text, /12/); assert.match(text, /11,200/);
  }
});

test('the demonstration POS webhook is off unless a secret is configured', async () => {
  const r = await fetch(base + '/api/payments/pos-mock/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 404);
});
