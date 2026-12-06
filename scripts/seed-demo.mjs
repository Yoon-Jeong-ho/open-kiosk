// Launch/presentation tool: create (or refresh) a showcase store account with weeks of realistic,
// clearly synthetic orders (nine weeks by default, enough for a month-over-month comparison), so the owner dashboard and weekly/monthly reports have data to show.
//
// Usage (on the server, after the service has started once so the schema exists):
//   node scripts/seed-demo.mjs showcase@example.com            (then type a password, 10+ characters)
//   node scripts/seed-demo.mjs showcase@example.com --name "OPEN GARDEN 시연점" --days 63
//
// Safety: it only ever touches the store linked to that email, and refuses to reset a store that has
// any order that it did not create itself (a real pilot store). Seeded orders carry kiosk_hash 'seed:<store id>'.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { hashPassword, checkCredentials } from '../src/passwords.mjs';
import { catalog } from '../src/catalog.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...(existsSync(join(root, '.env')) ? parseEnv(readFileSync(join(root, '.env'), 'utf8')) : {}), ...process.env };
const dbPath = join(resolve(root, env.OPEN_KIOSK_DATA_DIR || '.data'), 'open-kiosk.sqlite');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const email = args[0]?.startsWith('--') ? '' : args[0];
const storeName = option('--name', 'OPEN GARDEN 시연점').trim().slice(0, 40);
const days = Math.max(7, Math.min(90, Number(option('--days', 63)) || 63));

if (!existsSync(dbPath)) { console.error(`No database at ${dbPath}. Start the service once first.`); process.exit(1); }
const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: process.stdin.isTTY });
const password = (await rl.question('Showcase account password (10+ characters): ')).trim(); rl.close();
const creds = checkCredentials({ email, password });
if (creds.error) { console.error(creds.error); process.exit(1); }

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts'").get()) { console.error('Schema is missing. Start the service once first.'); process.exit(1); }

// Deterministic pseudo-random numbers, so two runs on the same day produce the same story.
let seed = 20261210;
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (weighted) => { let r = random() * weighted.reduce((n, [, w]) => n + w, 0); for (const [v, w] of weighted) if ((r -= w) < 0) return v; return weighted[0][0]; };
const id = () => randomBytes(12).toString('hex');
const DAY = 86400000; const KST = 9 * 3600000;
const product = new Map(catalog.map((p) => [p.id, p]));
const drinks = [['americano', 30], ['latte', 18], ['vanilla', 10], ['decaf', 5], ['matcha', 7], ['chocolate', 6], ['peach', 8], ['lemon', 6]];
const foods = [['scone', 8], ['brownie', 6], ['cheesecake', 5], ['sandwich', 7], ['toast', 5], ['yogurt', 3]];
const hours = [[8, 14], [9, 10], [10, 7], [11, 9], [12, 16], [13, 13], [14, 8], [15, 9], [16, 7], [17, 5], [18, 3], [19, 2]];
const combos = [['americano', 'scone', 1], ['latte', 'brownie', 0], ['americano', 'sandwich', 1], ['vanilla', 'cheesecake', 0], ['matcha', 'scone', 0]];

function line(productId) {
  const p = product.get(productId);
  const quantity = random() < 0.2 ? 2 : 1;
  const temperature = p.temperatures.length ? (p.temperatures.length > 1 && random() < 0.55 ? 'iced' : p.temperatures[0]) : null;
  return { id: randomBytes(6).toString('hex'), product_id: p.id, temperature, quantity, addons: [], unit: p.unit, addon_names: [], addon_total: 0, base_price: p.price, name: p.name, price: p.price, subtotal: p.price * quantity, available: true };
}

const realOrders = (storeId) => db.prepare('SELECT COUNT(*) AS n FROM orders WHERE store_id=? AND kiosk_hash!=?').get(storeId, `seed:${storeId}`).n;
const refuse = (n) => { console.error(`Refusing: that account's store has ${n} real order(s). Use a separate showcase email.`); process.exit(1); };
// Early check for a fast answer; the decisive check runs again inside the write transaction below.
const early = db.prepare('SELECT store_id FROM accounts WHERE email=?').get(creds.email);
if (early && realOrders(early.store_id)) refuse(realOrders(early.store_id));
const passwordHash = await hashPassword(creds.password);
const nowMs = Date.now();
const todayStart = Math.floor((nowMs + KST) / DAY) * DAY - KST;
const created = todayStart - days * DAY;
let orders = 0; let amount = 0; let events = 0;

let owner;
db.exec('BEGIN IMMEDIATE');
try {
  // Checked under the write lock so an order the running service commits meanwhile can never be deleted.
  owner = db.prepare('SELECT * FROM accounts WHERE email=?').get(creds.email);
  const real = owner ? realOrders(owner.store_id) : 0;
  if (real) { db.exec('ROLLBACK'); refuse(real); }
  let storeId = owner?.store_id;
  if (storeId) {
    db.prepare('DELETE FROM recommendation_events WHERE store_id=?').run(storeId);
    db.prepare('DELETE FROM orders WHERE store_id=?').run(storeId);
    db.prepare('DELETE FROM merchant_reports WHERE store_id=?').run(storeId);
    db.prepare("UPDATE stores SET name=?, plan='plus', created=? WHERE id=?").run(storeName, created, storeId);
    db.prepare('UPDATE accounts SET password_hash=?, failed=0, locked_until=0 WHERE id=?').run(passwordHash, owner.id);
    db.prepare('DELETE FROM operators WHERE store_id=?').run(storeId);
  } else {
    storeId = id();
    db.prepare("INSERT INTO stores(id,name,plan,created) VALUES (?,?,'plus',?)").run(storeId, storeName, created);
    db.prepare('INSERT INTO accounts(id,email,password_hash,store_id,created) VALUES (?,?,?,?,?)').run(id(), creds.email, passwordHash, storeId, nowMs);
  }
  const insertOrder = db.prepare(`INSERT INTO orders(id,store_id,number,lines,total,status,kiosk_hash,revision,created,business_day,status_at,paid_at,payment_method)
    VALUES (?,?,?,?,?,'completed',?,?,?,?,?,?,?)`);
  const insertEvent = db.prepare(`INSERT INTO recommendation_events(id,store_id,kiosk_hash,products,store_pick,budget,issued_at,shown_at,added_at,order_id,closed)
    VALUES (?,?,?,?,?,?,?,?,?,?,1)`);
  let revision = 0;
  // Up to now only: today's orders stop at the current hour so the dashboard never shows the future.
  for (let d = 0; d <= days; d++) {
    const dayStart = created + d * DAY;
    const weekday = new Date(dayStart + KST).getUTCDay();
    const growth = 0.75 + 0.5 * (d / days); // the store gets busier as customers get used to it
    const base = weekday === 0 ? 0 : weekday === 6 ? 34 : 24; // closed on Sundays
    const count = Math.round(base * growth * (0.85 + random() * 0.3));
    const businessDay = new Date(dayStart + KST).toISOString().slice(0, 10);
    const stamps = Array.from({ length: count }, () => dayStart + pick(hours) * 3600000 + Math.floor(random() * 3600000)).filter((t) => t < nowMs - 60000).sort((a, b) => a - b);
    stamps.forEach((at, i) => {
      const lines = [line(pick(drinks))];
      if (random() < 0.25) lines.push(line(pick(drinks)));
      let event = null;
      if (random() < 0.3) {
        const [drink, food, storePick] = combos[Math.floor(random() * combos.length)];
        const added = random() < 0.42;
        // A confirmed recommendation means the whole combination is in the order, as the analytics assume.
        if (added) { if (!lines.some((l) => l.product_id === drink)) lines.push(line(drink)); lines.push(line(food)); }
        event = { products: `${drink},${food}`, storePick, added, budget: random() < 0.4 ? pick([[10000, 3], [15000, 2], [20000, 1]]) : null };
      } else if (random() < 0.3) lines.push(line(pick(foods)));
      const total = lines.reduce((n, l) => n + l.subtotal, 0);
      const orderId = id();
      insertOrder.run(orderId, storeId, i + 1, JSON.stringify(lines), total, `seed:${storeId}`, ++revision, at, businessDay, at + 600000, at + 60000, pick([['card', 7], ['easy', 2], ['cash', 1]]));
      orders++; amount += total;
      if (event) {
        insertEvent.run(id(), storeId, `seed:${storeId}`, event.products, event.storePick, event.budget, at - 40000, at - 38000, event.added ? at - 20000 : null, event.added ? orderId : null);
        events++;
      }
    });
  }
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); throw e; }
db.close();
console.log(JSON.stringify({ event: 'showcase_seeded', store: storeName, days, orders, amount, recommendation_events: events, refreshed: !!owner }));
