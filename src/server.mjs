import http from 'node:http';
import { readFile, mkdir, chmod, stat } from 'node:fs/promises';
import { existsSync, readFileSync, createReadStream } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { catalog, plans, presets, equipmentOptions } from './catalog.mjs';
import { AppError, applyOperations, cartForDisplay, pricedCart } from './cart.mjs';
import { generateMerchantReport, interpret, transcribe, synthesize, configureAI } from './ai.mjs';
import { hashPassword, verifyPassword, decoyHash, checkCredentials } from './passwords.mjs';
import { budgetConfig, storeLimit, budgetEstimate, checkBudget } from './ai-budget.mjs';
import { resolveOrderRequest } from './order-intent.mjs';
import { demonstrationInformation } from './menu-information.mjs';
import { menuQuestion, informationReply } from '../public/js/menu-information.js';
import { isLanguage } from '../public/js/locale.js';
import { utteranceLanguage } from '../public/js/conversation.js';
import { validateRecommendations } from './recommendations.mjs';
import { checkRecommendationChoice, closeRecommendations, issueRecommendations, recordRecommendationAdd, recordRecommendationDisplay } from './recommendation-events.mjs';
import { aggregateMerchantAnalytics, analyticsRange, evidenceFor } from './merchant-analytics.mjs';
import { buildMonthlyReport } from './monthly-report.mjs';
import { reportExample, reportExampleOptions } from './report-examples.mjs';
import { mockEvent, newWebhookId, parseEvent, posOrderId, transition, verifySignature } from './pos-mock.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...(existsSync(join(root, '.env')) ? parseEnv(readFileSync(join(root, '.env'), 'utf8')) : {}), ...process.env };
const host = env.OPEN_KIOSK_HOST || '127.0.0.1';
const port = Number(env.PORT || 4188);
const dataDir = resolve(root, env.OPEN_KIOSK_DATA_DIR || '.data');
await mkdir(dataDir, { recursive: true, mode: 0o700 });
await chmod(dataDir, 0o700);
const dbPath = join(dataDir, 'open-kiosk.sqlite');
const db = new DatabaseSync(dbPath);
const speechCache = new Map();
await chmod(dbPath, 0o600);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE;
  CREATE TABLE IF NOT EXISTS stores(id TEXT PRIMARY KEY, name TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'trial', created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS operators(token_hash TEXT PRIMARY KEY, store_id TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS kiosks(token_hash TEXT PRIMARY KEY, store_id TEXT NOT NULL, cart TEXT NOT NULL DEFAULT '[]', revision INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS menu_overrides(store_id TEXT NOT NULL, product_id TEXT NOT NULL, available INTEGER NOT NULL DEFAULT 1, price INTEGER NOT NULL, recommended INTEGER NOT NULL DEFAULT 0 CHECK(recommended IN (0,1)), PRIMARY KEY(store_id, product_id));
  CREATE TABLE IF NOT EXISTS menu_information(
    store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE, product_id TEXT NOT NULL,
    language TEXT NOT NULL, origin TEXT NOT NULL, ingredients TEXT NOT NULL, updated_at INTEGER NOT NULL,
    PRIMARY KEY(store_id,product_id)
  );
  CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, store_id TEXT NOT NULL, number INTEGER NOT NULL, lines TEXT NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'received', kiosk_hash TEXT NOT NULL, revision INTEGER NOT NULL, created INTEGER NOT NULL, UNIQUE(kiosk_hash,revision));
  CREATE TABLE IF NOT EXISTS help_requests(id TEXT PRIMARY KEY, store_id TEXT NOT NULL, kiosk_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY, store_id TEXT NOT NULL, plan TEXT NOT NULL, amount INTEGER NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, requests INTEGER NOT NULL DEFAULT 0, tokens INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS recommendation_events(
    id TEXT PRIMARY KEY, store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    kiosk_hash TEXT NOT NULL, products TEXT NOT NULL, store_pick INTEGER NOT NULL, budget INTEGER,
    issued_at INTEGER NOT NULL, shown_at INTEGER, added_at INTEGER, order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    closed INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS recommendation_store_period ON recommendation_events(store_id,shown_at);
  CREATE INDEX IF NOT EXISTS recommendation_kiosk ON recommendation_events(store_id,kiosk_hash,closed);
  CREATE INDEX IF NOT EXISTS orders_store_period ON orders(store_id,created);
  CREATE TABLE IF NOT EXISTS accounts(
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    store_id TEXT NOT NULL UNIQUE REFERENCES stores(id) ON DELETE CASCADE,
    created INTEGER NOT NULL, failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS devices(
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL, created INTEGER NOT NULL, last_seen INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pairing_codes(
    store_id TEXT PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE, code_hash TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ai_spend(
    day TEXT NOT NULL, store_id TEXT NOT NULL, micro_usd INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(day, store_id)
  );
  CREATE TABLE IF NOT EXISTS pilot_requests(
    id TEXT PRIMARY KEY, store_name TEXT NOT NULL, region TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL,
    store_type TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS merchant_reports(
    store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    period TEXT NOT NULL, fingerprint TEXT NOT NULL, report TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(store_id,period)
  );
`);
if (!db.prepare('PRAGMA table_info(receipts)').all().some(({ name }) => name === 'equipment')) {
  db.exec("ALTER TABLE receipts ADD COLUMN equipment TEXT NOT NULL DEFAULT 'own'; ALTER TABLE receipts ADD COLUMN equipment_amount INTEGER NOT NULL DEFAULT 0");
}
if (!db.prepare('PRAGMA table_info(receipts)').all().some(({ name }) => name === 'first_month_discount')) {
  db.exec('ALTER TABLE receipts ADD COLUMN first_month_discount INTEGER NOT NULL DEFAULT 0');
}
if (!db.prepare('PRAGMA table_info(kiosks)').all().some(({ name }) => name === 'device_id')) {
  db.exec('ALTER TABLE kiosks ADD COLUMN device_id TEXT');
}
if (!db.prepare('PRAGMA table_info(menu_overrides)').all().some(({ name }) => name === 'recommended')) {
  db.exec('ALTER TABLE menu_overrides ADD COLUMN recommended INTEGER NOT NULL DEFAULT 0 CHECK(recommended IN (0,1))');
}
if (!db.prepare('PRAGMA table_info(stores)').all().some(({ name }) => name === 'payment_mode')) {
  // counter = 카운터 선결제 후 주방 전달(기본), after = 주방에 바로 전달하고 나중에 결제
  db.exec("ALTER TABLE stores ADD COLUMN payment_mode TEXT NOT NULL DEFAULT 'counter'");
}
if (!db.prepare('PRAGMA table_info(orders)').all().some(({ name }) => name === 'business_day')) {
  db.exec(`ALTER TABLE orders ADD COLUMN business_day TEXT; ALTER TABLE orders ADD COLUMN status_at INTEGER;
    ALTER TABLE orders ADD COLUMN paid_at INTEGER; ALTER TABLE orders ADD COLUMN payment_method TEXT; ALTER TABLE orders ADD COLUMN payment_ref TEXT;`);
  // Orders taken before payment tracking existed: keep their numbers, mark them as settled without a recorded method.
  // Numbers came from COUNT+1, so a rare race could have produced a duplicate; only the first keeps its business day.
  const kst = "date(created/1000,'unixepoch','+9 hours')";
  db.exec(`UPDATE orders SET business_day=${kst}, paid_at=created, payment_method='unrecorded', status_at=created
    WHERE rowid IN (SELECT MIN(rowid) FROM orders GROUP BY store_id, ${kst}, number)`);
  db.exec("UPDATE orders SET business_day='legacy-'||id, paid_at=created, payment_method='unrecorded', status_at=created WHERE business_day IS NULL");
}
// Kitchen screens pair like kiosks but get a separate cookie and only the order board (kind = kiosk | kitchen).
if (!db.prepare('PRAGMA table_info(devices)').all().some(({ name }) => name === 'kind')) {
  db.exec("ALTER TABLE devices ADD COLUMN kind TEXT NOT NULL DEFAULT 'kiosk'; ALTER TABLE pairing_codes ADD COLUMN kind TEXT NOT NULL DEFAULT 'kiosk'");
}
// Demonstration POS channel: the order id the simulated POS knows, and processed webhook ids (each handled once).
if (!db.prepare('PRAGMA table_info(orders)').all().some(({ name }) => name === 'pos_order_id')) {
  db.exec('ALTER TABLE orders ADD COLUMN pos_order_id TEXT');
}
db.exec(`CREATE TABLE IF NOT EXISTS pos_events(id TEXT PRIMARY KEY, store_id TEXT NOT NULL, order_id TEXT, type TEXT NOT NULL, result TEXT NOT NULL, received INTEGER NOT NULL);
  CREATE UNIQUE INDEX IF NOT EXISTS orders_pos_id ON orders(pos_order_id) WHERE pos_order_id IS NOT NULL;`);
if (!db.prepare('PRAGMA table_info(pos_events)').all().some(({ name }) => name === 'event_hash')) {
  db.exec('ALTER TABLE pos_events ADD COLUMN event_hash TEXT');
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS orders_daily_number ON orders(store_id,business_day,number)');
db.exec("CREATE INDEX IF NOT EXISTS orders_store_status ON orders(store_id,status)");
db.prepare("INSERT OR IGNORE INTO stores(id,name,plan,created) VALUES ('demo','OPEN GARDEN','demo',?)").run(Date.now());
db.exec('COMMIT');

const appVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
// Which commit is running, for the health check after a deploy. OPEN_KIOSK_COMMIT wins; otherwise read .git.
function runningCommit() {
  if (/^[0-9a-f]{7,40}$/.test(env.OPEN_KIOSK_COMMIT || '')) return env.OPEN_KIOSK_COMMIT.slice(0, 12);
  try {
    const head = readFileSync(join(root, '.git', 'HEAD'), 'utf8').trim();
    const ref = head.startsWith('ref: ') ? head.slice(5) : null;
    const sha = !ref ? head : existsSync(join(root, '.git', ref)) ? readFileSync(join(root, '.git', ref), 'utf8').trim()
      : (readFileSync(join(root, '.git', 'packed-refs'), 'utf8').split('\n').find((l) => l.endsWith(' ' + ref)) || '').split(' ')[0];
    return /^[0-9a-f]{40}$/.test(sha) ? sha.slice(0, 12) : null;
  } catch { return null; }
}
const appCommit = runningCommit();
const startedAt = Date.now();
const now = () => Date.now();
const uid = () => randomBytes(12).toString('hex');
const hash = (s) => createHash('sha256').update(s).digest('hex');
const day = () => new Date().toISOString().slice(0, 10);
const key = env.OPEN_KIOSK_AI_DISABLED === '1' ? '' : (env.OPENAI_API_KEY || '').trim();
const aiModel = env.OPENAI_MODEL || 'gpt-5-mini';
const budgets = budgetConfig(env);
const publicPlans = Object.fromEntries(Object.entries(plans).map(([id, plan]) => {
  const scope = storeLimit(budgets, { hasAccount: true, plan: id });
  return [id, { ...plan, estimatedVoiceOrders: budgetEstimate(budgets, scope) }];
}));
configureAI({ effort: env.OPENAI_REASONING_EFFORT });
const DAY = 86400000;
const PAYMENT_WINDOW = 15 * 60000;      // an order left unpaid at the counter expires after 15 minutes
const PAYMENT_METHODS = { card: '카드', cash: '현금', easy: '간편결제' };
const PAYMENT_MODES = ['counter', 'after', 'pos_mock'];
// Signed webhooks for the demonstration POS channel are accepted only when a secret is configured.
const posMockSecret = (env.OPEN_KIOSK_MOCK_POS_SECRET || '').trim();
let dayFormat;
try { dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: env.OPEN_KIOSK_TIMEZONE || 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }); }
catch { dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }); }
// Order numbers restart every business day in the store's time zone.
const businessDay = (t = Date.now()) => dayFormat.format(t);
const ACCOUNT_IDLE = 30 * DAY;          // owner sessions slide: 30 days after last use
const DEVICE_COOKIE_AGE = 400 * 86400;  // browsers cap cookie lifetime at 400 days
const DEVICE_SESSION = 7 * DAY;         // a paired tablet's order session survives a closed weekend
const audioModel = env.OPENAI_TRANSCRIBE_MODEL || 'gpt-transcribe';
const secureCookie = env.OPEN_KIOSK_SECURE_COOKIES === '1' ? '; Secure' : '';
const publicDir = join(root, 'public');
// Public deployment: the Host names the HTTPS reverse proxy forwards (comma separated).
const publicHosts = (env.OPEN_KIOSK_PUBLIC_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
// Trust X-Forwarded-For only from a reverse proxy on this machine, so per-visitor limits stay per visitor.
// 1 = generic proxy (last X-Forwarded-For hop), cloudflare = Cloudflare Tunnel (CF-Connecting-IP).
const trustProxy = ['1', 'cloudflare'].includes(env.OPEN_KIOSK_TRUST_PROXY) ? env.OPEN_KIOSK_TRUST_PROXY : '';
const loopbackPeers = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
function clientIp(req) {
  const peer = req.socket.remoteAddress || '';
  if (!trustProxy || !loopbackPeers.has(peer)) return peer;
  if (trustProxy === 'cloudflare') return String(req.headers['cf-connecting-ip'] || '').trim() || peer;
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return forwarded.at(-1) || peer;
}
const buckets = new Map();

function limit(id, max, ms) {
  const t = now();
  let b = buckets.get(id);
  if (!b || b.until < t) { b = { count: 0, until: t + ms }; buckets.set(id, b); }
  if (++b.count > max) throw new AppError(429, '잠시 쉬었다가 다시 시도해 주세요.', 'rate_limit');
  if (buckets.size > 3000) for (const [k, v] of buckets) if (v.until < t) buckets.delete(k);
}
function cookieValue(req, name) {
  const found = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='));
  const v = found?.slice(name.length + 1);
  return v && /^[a-f0-9]{64}$/.test(v) ? v : null;
}
function setCookie(res, name, token, age) {
  res.setHeader('Set-Cookie', `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secureCookie}`);
}
function headers(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  if (secureCookie) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
}
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
async function readBody(req, max = 12000, raw = false) {
  if (Number(req.headers['content-length'] || 0) > max) throw new AppError(413, '입력 크기가 너무 커요. 짧게 입력해 주세요.');
  if (!raw && !req.headers['content-type']?.startsWith('application/json')) throw new AppError(415, '지원하지 않는 요청 형식이에요.');
  const parts = []; let size = 0;
  for await (const part of req) { size += part.length; if (size > max) throw new AppError(413, '입력 크기가 너무 커요.'); parts.push(part); }
  const bytes = Buffer.concat(parts);
  if (raw) return bytes;
  try { const v = JSON.parse(bytes.toString()); if (!v || Array.isArray(v) || typeof v !== 'object') throw new Error(); return v; } catch { throw new AppError(400, '요청 내용을 확인해 주세요.'); }
}
function productsFor(storeId) {
  const overrides = db.prepare('SELECT * FROM menu_overrides WHERE store_id=?').all(storeId);
  const facts = db.prepare('SELECT product_id,language,origin,ingredients,updated_at FROM menu_information WHERE store_id=?').all(storeId);
  return catalog.map((p) => {
    const override = overrides.find((row) => row.product_id === p.id);
    const entry = facts.find((row) => row.product_id === p.id);
    const information = entry ? { [entry.language]: { origin: entry.origin, ingredients: entry.ingredients } } : (storeId === 'demo' && demonstrationInformation[p.id]) || {};
    return { ...p, information, information_updated: entry?.updated_at ?? null, available: override ? !!override.available : true, price: override?.price ?? p.price, recommended: override?.recommended === 1 };
  });
}
function merchant(req) {
  const token = cookieValue(req, 'ok_merchant');
  const row = token && db.prepare('SELECT stores.* FROM operators JOIN stores ON stores.id=operators.store_id WHERE operators.token_hash=? AND operators.expires>?').get(hash(token), now());
  if (!row) throw new AppError(401, '체험 계정을 먼저 만들어 주세요.', 'unauthorized');
  if (hasAccount(row.id)) db.prepare('UPDATE operators SET expires=? WHERE token_hash=? AND expires<?').run(now() + ACCOUNT_IDLE, hash(token), now() + ACCOUNT_IDLE - DAY);
  return row;
}
const hasAccount = (storeId) => !!db.prepare('SELECT 1 FROM accounts WHERE store_id=?').get(storeId);
function startOwnerSession(res, storeId) {
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO operators(token_hash,store_id,expires) VALUES (?,?,?)').run(hash(token), storeId, now() + ACCOUNT_IDLE);
  setCookie(res, 'ok_merchant', token, DEVICE_COOKIE_AGE);
}
function device(req) {
  const token = cookieValue(req, 'ok_device');
  return token ? db.prepare("SELECT * FROM devices WHERE token_hash=? AND kind='kiosk'").get(hash(token)) : null;
}
// A paired kitchen screen: a long-lived device credential, separate from the owner's login, limited to the order board.
function kitchenDevice(req) {
  const token = cookieValue(req, 'ok_kitchen');
  const row = token && db.prepare("SELECT devices.id AS device_id, devices.name AS device_name, devices.token_hash, devices.last_seen, stores.* FROM devices JOIN stores ON stores.id=devices.store_id WHERE devices.token_hash=? AND devices.kind='kitchen'").get(hash(token));
  if (!row) return null;
  if (row.last_seen < now() - 60000) db.prepare('UPDATE devices SET last_seen=? WHERE id=?').run(now(), row.device_id);
  return row;
}
// Order-board actions: the owner's session, or a kitchen screen of the same store.
// Returns the store and a check() the live stream uses to end itself when the credential is revoked.
function staff(req) {
  const owner = optionalMerchant(req);
  if (owner) {
    const tokenHash = hash(cookieValue(req, 'ok_merchant'));
    return { store: owner, via: 'owner', check: () => !!db.prepare('SELECT 1 FROM operators WHERE token_hash=? AND store_id=? AND expires>?').get(tokenHash, owner.id, now()) };
  }
  const kitchen = kitchenDevice(req);
  if (!kitchen) throw new AppError(401, '이 기기는 주방 화면으로 연결되지 않았어요.', 'unauthorized');
  const { device_id, device_name, token_hash, last_seen, ...store } = kitchen;
  return { store, via: 'kitchen', device: { id: device_id, name: device_name }, check: () => !!db.prepare("SELECT 1 FROM devices WHERE token_hash=? AND kind='kitchen'").get(token_hash) };
}
function optionalMerchant(req) { try { return merchant(req); } catch { return null; } }
function aiScope(storeId) {
  const store = db.prepare('SELECT plan FROM stores WHERE id=?').get(storeId);
  return storeLimit(budgets, { storeId, hasAccount: hasAccount(storeId), plan: store?.plan });
}
function dailyAIStatus(cost = 0) {
  const date = day();
  const spent = db.prepare('SELECT COALESCE(SUM(micro_usd),0) AS n FROM ai_spend WHERE day=?').get(date).n;
  const calls = db.prepare('SELECT requests FROM usage WHERE day=?').get(date)?.requests ?? 0;
  return calls >= budgets.dailyCalls || spent >= budgets.globalDaily || spent + cost > budgets.globalDaily ? 'exhausted' : 'ok';
}
function aiBudgetStatus(storeId, cost = 0) {
  const scope = aiScope(storeId);
  const prefix = scope.period === 'day' ? day() : day().slice(0, 7);
  const spent = db.prepare("SELECT COALESCE(SUM(micro_usd),0) AS spent FROM ai_spend WHERE store_id=? AND day LIKE ? || '%'").get(storeId, prefix).spent;
  return {
    period: scope.period, limit_usd: scope.limit / 1e6, spent_usd: spent / 1e6,
    estimated_orders_left: budgetEstimate(budgets, scope, spent),
    configured: !!key, daily_status: dailyAIStatus(cost), store_exhausted: spent >= scope.limit || spent + cost > scope.limit,
  };
}
function eligibleForKitOffer(storeId) {
  return !db.prepare("SELECT 1 FROM receipts WHERE store_id=? AND equipment='kit' LIMIT 1").get(storeId);
}
function kiosk(req) {
  const token = cookieValue(req, 'ok_kiosk');
  const row = token && db.prepare('SELECT * FROM kiosks WHERE token_hash=? AND expires>?').get(hash(token), now());
  if (!row) throw new AppError(401, '주문 세션이 만료됐어요. 다시 시작해 주세요.', 'session_expired');
  // A session cookie alone must not outlive the owner login or the device it was issued to.
  if (row.device_id ? device(req)?.id !== row.device_id : hasAccount(row.store_id) && optionalMerchant(req)?.id !== row.store_id) {
    throw new AppError(401, '매장 연결이 종료됐어요. 다시 로그인하거나 기기를 연결해 주세요.', 'session_expired');
  }
  if (row.device_id && row.expires < now() + DEVICE_SESSION - DAY) {
    db.prepare('UPDATE kiosks SET expires=? WHERE token_hash=?').run(now() + DEVICE_SESSION, row.token_hash);
    if (req.response && !req.response.headersSent) setCookie(req.response, 'ok_kiosk', token, DEVICE_SESSION / 1000);
  }
  return row;
}
function state(row) {
  const store = db.prepare('SELECT id,name,plan FROM stores WHERE id=?').get(row.store_id);
  if (!store) throw new AppError(404, '체험 매장이 종료됐어요.');
  const products = productsFor(row.store_id);
  const cart = pricedCart(cartForDisplay(JSON.parse(row.cart)), products);
  return { store, products, cart, revision: row.revision, total: cart.reduce((n, l) => n + l.subtotal, 0), count: cart.reduce((n, l) => n + l.quantity, 0), ai_available: !!key };
}
function checkRevision(row, revision) {
  if (!Number.isInteger(revision) || row.revision !== revision) throw new AppError(409, '주문 내용이 바뀌었어요. 최신 내용을 확인하고 다시 선택해 주세요.', 'stale_revision');
}
function updateCart(row, next, revision) {
  const result = db.prepare('UPDATE kiosks SET cart=?, revision=revision+1 WHERE token_hash=? AND revision=?').run(JSON.stringify(next), row.token_hash, revision);
  if (!result.changes) throw new AppError(409, '다른 입력으로 주문이 바뀌었어요. 최신 내용을 확인해 주세요.', 'stale_revision');
  return db.prepare('SELECT * FROM kiosks WHERE token_hash=?').get(row.token_hash);
}
function saveCartChange(row, next, operations, recommendationId) {
  if (!recommendationId && !operations.some((op) => op.type === 'clear')) return updateCart(row, next, row.revision);
  db.exec('BEGIN IMMEDIATE');
  try {
    const updated = updateCart(row, next, row.revision);
    if (recommendationId) recordRecommendationAdd(db, recommendationId, now());
    else closeRecommendations(db, row);
    db.exec('COMMIT');
    return updated;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
function reserveAI(req, row, kind) {
  if (!key) throw new AppError(503, 'AI 연결이 준비 중이에요. 화면·키보드로 주문할 수 있어요.', 'ai_not_configured');
  limit(`ai-session:${row.token_hash}`, 30, 3600000);
  limit(`ai-ip:${clientIp(req)}`, 80, 3600000);
  const date = day();
  const cost = budgets.unit[kind];
  const scope = aiScope(row.store_id);
  const prefix = scope.period === 'day' ? date : date.slice(0, 7);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT OR IGNORE INTO usage(day) VALUES (?)').run(date);
    const result = db.prepare('UPDATE usage SET requests=requests+1 WHERE day=? AND requests<?').run(date, budgets.dailyCalls);
    if (!result.changes) throw new AppError(429, '오늘의 AI 체험 한도에 도달했어요. 화면 주문을 이용해 주세요.', 'daily_limit');
    const globalToday = db.prepare('SELECT COALESCE(SUM(micro_usd),0) AS n FROM ai_spend WHERE day=?').get(date).n;
    const storeSpent = db.prepare("SELECT COALESCE(SUM(micro_usd),0) AS n FROM ai_spend WHERE store_id=? AND day LIKE ? || '%'").get(row.store_id, prefix).n;
    const verdict = checkBudget({ cost, globalToday, storeSpent, storeBudget: scope, globalDaily: budgets.globalDaily });
    if (!verdict.ok) throw new AppError(429, verdict.message, verdict.code);
    db.prepare('INSERT INTO ai_spend(day,store_id,micro_usd,calls) VALUES (?,?,?,1) ON CONFLICT(day,store_id) DO UPDATE SET micro_usd=micro_usd+excluded.micro_usd, calls=calls+1').run(date, row.store_id, cost);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
function parseOrder(o) { return { ...o, lines: JSON.parse(o.lines) }; }

// Live kitchen updates: one Server-Sent Events stream per open dashboard, keyed by store.
const streams = new Map();
function notify(storeId) {
  const open = streams.get(storeId); if (!open) return;
  const message = `event: change\ndata: ${now()}\n\n`;
  for (const res of open) res.write(message);
}
function expireUnpaid(storeId) {
  const result = storeId
    ? db.prepare("UPDATE orders SET status='expired', status_at=? WHERE store_id=? AND status='awaiting_payment' AND created<?").run(now(), storeId, now() - PAYMENT_WINDOW)
    : db.prepare("UPDATE orders SET status='expired', status_at=? WHERE status='awaiting_payment' AND created<? RETURNING store_id").all(now(), now() - PAYMENT_WINDOW);
  if (storeId) { if (result.changes) notify(storeId); } else for (const id of new Set(result.map((r) => r.store_id))) notify(id);
}
const ORDER_FIELDS = 'id,number,lines,total,status,created,status_at,paid_at,payment_method,payment_ref,pos_order_id';
function kitchenOrders(storeId) {
  // Everything staff can still act on stays listed without a limit: open tickets, served-but-unpaid orders
  // (post-payment stores) and today's expired orders a late customer may still pay for.
  const actionable = `(status IN ('awaiting_payment','received','preparing','ready') OR (status='completed' AND paid_at IS NULL) OR (status='expired' AND business_day=?))`;
  const today = businessDay();
  const active = db.prepare(`SELECT ${ORDER_FIELDS} FROM orders WHERE store_id=? AND ${actionable} ORDER BY created ASC,rowid ASC`).all(storeId, today);
  const finished = db.prepare(`SELECT ${ORDER_FIELDS} FROM orders WHERE store_id=? AND NOT ${actionable} ORDER BY created DESC,rowid DESC LIMIT 30`).all(storeId, today);
  // `active` lets screens separate orders still to handle (oldest first) from finished ones (newest first).
  return [...active.map((o) => ({ ...parseOrder(o), active: true })), ...finished.map((o) => ({ ...parseOrder(o), active: false }))];
}
// Closing reconciliation: what the kiosk took today vs. what staff confirmed as paid at the counter.
function dailySettlement(storeId) {
  const today = businessDay();
  const row = db.prepare(`SELECT
      COUNT(*) FILTER (WHERE valid) AS ordered, COALESCE(SUM(total) FILTER (WHERE valid),0) AS ordered_total,
      COUNT(*) FILTER (WHERE valid AND paid_at IS NOT NULL) AS paid, COALESCE(SUM(total) FILTER (WHERE valid AND paid_at IS NOT NULL),0) AS paid_total,
      COUNT(*) FILTER (WHERE valid AND paid_at IS NULL) AS unpaid, COALESCE(SUM(total) FILTER (WHERE valid AND paid_at IS NULL),0) AS unpaid_total,
      COALESCE(SUM(total) FILTER (WHERE valid AND simulated),0) AS simulated_total,
      COALESCE(SUM(total) FILTER (WHERE status='cancelled' AND paid_at IS NOT NULL AND NOT simulated),0) AS cancelled_paid_total,
      COUNT(*) FILTER (WHERE status='expired') AS expired, COUNT(*) FILTER (WHERE status='cancelled') AS cancelled
    FROM (SELECT status, total, paid_at, status NOT IN ('cancelled','expired') AS valid,
                 COALESCE(payment_method='pos' AND pos_order_id LIKE 'mock-%',0) AS simulated
          FROM orders WHERE store_id=? AND business_day=?)`).get(storeId, today);
  return { business_day: today, ...row };
}

function boardData(storeId) {
  expireUnpaid(storeId);
  return {
    orders: kitchenOrders(storeId),
    help: db.prepare("SELECT id,status,created FROM help_requests WHERE store_id=? AND status='waiting' ORDER BY created DESC LIMIT 20").all(storeId),
    settlement: dailySettlement(storeId), payment_window_minutes: PAYMENT_WINDOW / 60000, server_time: now(),
  };
}
// Applies one demonstration POS webhook. Each webhook id is processed once; replays return the first result.
function applyPosEvent(storeId, webhookId, event) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const eventHash = hash(JSON.stringify(event));
    const seen = db.prepare('SELECT order_id,type,event_hash,result FROM pos_events WHERE id=?').get(webhookId);
    if (seen) {
      const sameEvent = seen.event_hash ? seen.event_hash === eventHash
        : seen.type === event.eventType && (!seen.order_id || seen.order_id === event.orderKey);
      if (!sameEvent) throw new AppError(409, '같은 POS 이벤트 번호에 다른 주문 정보가 들어왔어요.', 'pos_event_conflict');
      db.exec('COMMIT');
      return { duplicate: true, result: seen.result };
    }
    const order = db.prepare('SELECT * FROM orders WHERE pos_order_id=? AND id=?').get(event.orderId, event.orderKey);
    const owner = order?.store_id ?? storeId;
    const outcome = order && (!storeId || order.store_id === storeId) ? transition(order, event) : { action: 'ignored', reason: 'unknown_order' };
    if (outcome.action === 'paid') {
      db.prepare("UPDATE orders SET status=?, status_at=?, paid_at=?, payment_method='pos', payment_ref=NULL WHERE id=?")
        .run(outcome.status, outcome.status === order.status ? order.status_at : now(), now(), order.id);
    } else if (outcome.action === 'cancelled') {
      db.prepare("UPDATE orders SET status='cancelled', status_at=? WHERE id=?").run(now(), order.id);
    }
    const result = outcome.action === 'ignored' ? `ignored:${outcome.reason}` : outcome.action;
    db.prepare('INSERT INTO pos_events(id,store_id,order_id,type,result,received,event_hash) VALUES (?,?,?,?,?,?,?)').run(webhookId, owner || 'unknown', order?.id ?? null, event.eventType, result, now(), eventHash);
    db.exec('COMMIT');
    if (outcome.action !== 'ignored') notify(order.store_id);
    return { duplicate: false, result };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function storeAnalytics(store, period) {
  expireUnpaid(store.id);
  const at = now();
  const { previousStart, end } = analyticsRange(period, at);
  const orders = db.prepare(`
    SELECT id,lines,total,created,paid_at, (payment_method='pos' AND pos_order_id LIKE 'mock-%') AS simulated
    FROM orders WHERE store_id=? AND created>=? AND created<? AND status NOT IN ('cancelled','expired') ORDER BY created,id
  `).all(store.id, previousStart, end).map(parseOrder);
  const recommendations = db.prepare(`
    SELECT r.products,r.store_pick,r.budget,r.shown_at,r.added_at,o.id AS order_id,o.paid_at
    FROM recommendation_events r
    LEFT JOIN orders o ON o.id=r.order_id AND o.store_id=r.store_id AND o.status NOT IN ('cancelled','expired')
    WHERE r.store_id=? AND r.shown_at>=? AND r.shown_at<? ORDER BY r.shown_at,r.id
  `).all(store.id, previousStart, end);
  return aggregateMerchantAnalytics({ period, at, coverageStart: store.created, orders, recommendations, includePayments: true });
}

function storedReport(storeId, period, fingerprint) {
  const saved = db.prepare('SELECT report,created FROM merchant_reports WHERE store_id=? AND period=? AND fingerprint=?').get(storeId, period, fingerprint);
  return saved ? { ...JSON.parse(saved.report), created: saved.created } : null;
}

function reportFingerprint(analytics) {
  if (analytics.period === 'month') return hash(JSON.stringify({ version: 3, analytics }));
  const weekly = { ...analytics, menus: analytics.menus.map(({ name, quantity }) => ({ name, quantity })) };
  return hash(JSON.stringify({ version: 2, analytics: weekly }));
}

async function handle(req, res) {
  req.response = res;
  headers(res);
  let url;
  try { url = new URL(req.url, `http://${req.headers.host}`); } catch { return json(res, 400, { error: '잘못된 주소예요.' }); }
  const path = url.pathname;
  const method = req.method;
  try {
    // Loopback deployments only accept loopback Host names (DNS rebinding protection).
    // Public deployments additionally accept the configured public Host names.
    const allowedHosts = [...(['127.0.0.1', '::1', 'localhost'].includes(host) ? ['127.0.0.1', 'localhost', '[::1]'] : []), ...publicHosts];
    if (allowedHosts.length && !allowedHosts.includes(url.hostname.toLowerCase())) throw new AppError(403, '허용되지 않은 서비스 주소예요.');
    if (path.startsWith('/api/')) {
      limit(`all:${clientIp(req)}`, 400, 60000);
      if (!['GET', 'POST', 'PATCH', ...(path === '/api/health' ? ['HEAD'] : [])].includes(method)) throw new AppError(405, '지원하지 않는 요청이에요.');
      // Demonstration POS webhook: server-to-server, authenticated by an HMAC signature instead of the browser checks below.
      if (path === '/api/payments/pos-mock/webhook') {
        if (!posMockSecret) throw new AppError(404, '요청한 기능을 찾지 못했어요.');
        if (method !== 'POST') throw new AppError(405, '지원하지 않는 요청이에요.');
        const raw = await readBody(req, 8000, true);
        if (!verifySignature(posMockSecret, raw, req.headers['x-open-kiosk-signature'])) throw new AppError(401, 'signature mismatch', 'bad_signature');
        const webhookId = String(req.headers['x-toss-webhook-id'] || '');
        if (!/^[A-Za-z0-9_-]{8,80}$/.test(webhookId)) throw new AppError(400, 'missing webhook id', 'bad_webhook_id');
        let event; try { event = parseEvent(JSON.parse(raw.toString())); } catch { event = null; }
        if (!event) throw new AppError(400, 'unsupported event', 'bad_event');
        const outcome = applyPosEvent(null, webhookId, event);
        return json(res, 200, { ok: true, ...outcome });
      }
      if (!['GET', 'HEAD'].includes(method)) {
        const origin = req.headers.origin;
        if (req.headers['x-open-kiosk'] !== '1' || (origin && new URL(origin).host !== req.headers.host)) throw new AppError(403, '이 사이트에서 다시 시도해 주세요.', 'origin_rejected');
      }
      if (['GET', 'HEAD'].includes(method) && path === '/api/health') {
        // Uptime monitors call this every few minutes: it checks the database answers and reports what is running.
        let database = 'ok'; let aiBudget = 'ok';
        try {
          db.prepare('SELECT 1 FROM stores WHERE id=?').get('demo');
          aiBudget = dailyAIStatus();
        } catch { database = 'error'; }
        return json(res, database === 'ok' ? 200 : 503, {
          ok: database === 'ok', demo: true, version: appVersion, commit: appCommit,
          uptime_s: Math.round((now() - startedAt) / 1000), database, ai_configured: !!key, ai_budget: aiBudget,
        });
      }
      if (method === 'GET' && path === '/api/config') return json(res, 200, { plans: publicPlans, presets, equipmentOptions, ai_available: !!key });
      if (method === 'POST' && path === '/api/pilot-requests') {
        limit(`pilot:${clientIp(req)}`, 5, 3600000);
        limit('pilot:all', 200, 86400000);
        const body = await readBody(req, 4000);
        const text = (v, max) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
        const storeName = text(body.store_name, 40); const contact = text(body.contact, 100);
        // Bots fill every field; people never see this one.
        if (text(body.website, 200)) return json(res, 201, { ok: true });
        if (!storeName) throw new AppError(400, '매장 이름을 입력해 주세요.', 'invalid_store_name');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(contact)) throw new AppError(400, '연락받을 이메일이나 전화번호를 확인해 주세요.', 'invalid_contact');
        if (body.privacy_consent !== true) throw new AppError(400, '연락처 수집·이용에 동의해 주세요.', 'consent_required');
        const storeType = ['cafe', 'bakery', 'restaurant', 'other'].includes(body.store_type) ? body.store_type : 'other';
        db.prepare('INSERT INTO pilot_requests(id,store_name,region,contact,store_type,message,created) VALUES (?,?,?,?,?,?,?)')
          .run(uid(), storeName, text(body.region, 40), contact, storeType, text(body.message, 500), now());
        console.log(JSON.stringify({ event: 'pilot_request' }));
        return json(res, 201, { ok: true });
      }
      if (method === 'POST' && path === '/api/auth/demo') {
        limit(`signup:${clientIp(req)}`, 15, 3600000);
        const body = await readBody(req);
        const preset = presets.find((p) => p.id === body.preset);
        if (!preset || body.demo_acknowledged !== true) throw new AppError(400, '가상 매장을 고르고 체험 안내를 확인해 주세요.');
        const storeId = uid(); const token = randomBytes(32).toString('hex');
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('INSERT INTO stores(id,name,created) VALUES (?,?,?)').run(storeId, preset.name, now());
          db.prepare('INSERT INTO operators(token_hash,store_id,expires) VALUES (?,?,?)').run(hash(token), storeId, now() + 7 * 86400000);
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        setCookie(res, 'ok_merchant', token, 7 * 86400);
        return json(res, 201, { store_id: storeId, name: preset.name, demo: true });
      }
      if (method === 'GET' && path === '/api/merchant/me') {
        const store = merchant(req);
        const account = db.prepare('SELECT email FROM accounts WHERE store_id=?').get(store.id);
        return json(res, 200, { store, kit_offer_eligible: eligibleForKitOffer(store.id), account: account ? { email: account.email } : null });
      }
      if (method === 'POST' && path === '/api/auth/register') {
        limit(`register:${clientIp(req)}`, 10, 3600000);
        const body = await readBody(req);
        const creds = checkCredentials(body);
        if (creds.error) throw new AppError(400, creds.error, 'invalid_credentials');
        if (body.privacy_consent !== true) throw new AppError(400, '개인정보 수집·이용에 동의해 주세요.', 'consent_required');
        const current = optionalMerchant(req);
        const convert = current && current.id !== 'demo' && !hasAccount(current.id) ? current : null;
        const storeName = typeof body.store_name === 'string' ? body.store_name.trim() : '';
        if (!convert && (storeName.length < 1 || storeName.length > 40)) throw new AppError(400, '매장 이름을 1~40자로 입력해 주세요.', 'invalid_store_name');
        const passwordHash = await hashPassword(creds.password);
        const storeId = convert ? convert.id : uid();
        db.exec('BEGIN IMMEDIATE');
        try {
          if (db.prepare('SELECT 1 FROM accounts WHERE email=?').get(creds.email)) throw new AppError(409, '이미 가입된 이메일이에요. 로그인해 주세요.', 'email_taken');
          if (!convert) db.prepare('INSERT INTO stores(id,name,created) VALUES (?,?,?)').run(storeId, storeName, now());
          else if (storeName) db.prepare('UPDATE stores SET name=? WHERE id=?').run(storeName, storeId);
          db.prepare('INSERT INTO accounts(id,email,password_hash,store_id,created) VALUES (?,?,?,?,?)').run(uid(), creds.email, passwordHash, storeId, now());
          db.prepare('DELETE FROM operators WHERE store_id=?').run(storeId);
          // Link-opened order sessions of a converted trial store must not outlive the device rule.
          db.prepare('DELETE FROM kiosks WHERE store_id=? AND device_id IS NULL').run(storeId);
          startOwnerSession(res, storeId);
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        return json(res, 201, { store_id: storeId, converted: !!convert });
      }
      if (method === 'POST' && path === '/api/auth/login') {
        limit(`login:${clientIp(req)}`, 20, 900000);
        const body = await readBody(req);
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
        const account = db.prepare('SELECT * FROM accounts WHERE email=?').get(email);
        const valid = await verifyPassword(password, account?.password_hash || decoyHash);
        const fail = new AppError(401, '이메일 또는 비밀번호를 확인해 주세요.', 'login_failed');
        if (!account) throw fail;
        // Re-read after the slow hash so concurrent attempts see each other's failures.
        const locked = new AppError(429, '로그인 시도가 많았어요. 15분 뒤 다시 시도해 주세요.', 'login_locked');
        if (db.prepare('SELECT locked_until FROM accounts WHERE id=?').get(account.id).locked_until > now()) throw locked;
        if (!valid) {
          const { failed } = db.prepare('UPDATE accounts SET failed=failed+1 WHERE id=? RETURNING failed').get(account.id);
          if (failed >= 10) db.prepare('UPDATE accounts SET failed=0, locked_until=? WHERE id=?').run(now() + 900000, account.id);
          throw fail;
        }
        db.prepare('UPDATE accounts SET failed=0, locked_until=0 WHERE id=?').run(account.id);
        startOwnerSession(res, account.store_id);
        return json(res, 200, { store_id: account.store_id });
      }
      if (method === 'POST' && path === '/api/merchant/devices/code') {
        const store = merchant(req); const body = await readBody(req);
        const kind = body.kind === undefined ? 'kiosk' : body.kind;
        if (!['kiosk', 'kitchen'].includes(kind)) throw new AppError(400, '연결할 기기 종류를 확인해 주세요.');
        limit(`pair-code:${store.id}`, 20, 3600000);
        let code;
        for (let i = 0; i < 5; i++) {
          code = String(randomInt(0, 1000000)).padStart(6, '0');
          try { db.prepare('INSERT INTO pairing_codes(store_id,code_hash,expires,kind) VALUES (?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET code_hash=excluded.code_hash, expires=excluded.expires, kind=excluded.kind').run(store.id, hash('pair:' + code), now() + 600000, kind); break; }
          catch { code = null; }
        }
        if (!code) throw new AppError(503, '연결 코드를 만들지 못했어요. 다시 시도해 주세요.');
        return json(res, 201, { code, kind, expires_in: 600 });
      }
      if (method === 'GET' && path === '/api/merchant/devices') {
        const store = merchant(req);
        return json(res, 200, { devices: db.prepare('SELECT id,name,kind,created,last_seen FROM devices WHERE store_id=? ORDER BY created').all(store.id), requires_device: hasAccount(store.id), ai_budget: aiBudgetStatus(store.id) });
      }
      if (method === 'POST' && path === '/api/merchant/devices/revoke') {
        const store = merchant(req); const body = await readBody(req);
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('DELETE FROM kiosks WHERE device_id=? AND store_id=?').run(String(body.id || ''), store.id);
          db.prepare('DELETE FROM devices WHERE id=? AND store_id=?').run(String(body.id || ''), store.id);
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        return json(res, 200, { ok: true });
      }
      if (method === 'POST' && (path === '/api/kiosk/pair' || path === '/api/kitchen/pair')) {
        const kind = path === '/api/kitchen/pair' ? 'kitchen' : 'kiosk';
        limit(`pair:${clientIp(req)}`, 10, 900000);
        limit('pair:all', 200, 900000);
        const body = await readBody(req);
        const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : '';
        const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : kind === 'kitchen' ? '주방 화면' : '매장 키오스크';
        if (!/^\d{6}$/.test(code)) throw new AppError(400, '6자리 연결 코드를 입력해 주세요.', 'invalid_code');
        const pairing = db.prepare('SELECT * FROM pairing_codes WHERE code_hash=? AND expires>?').get(hash('pair:' + code), now());
        if (!pairing) throw new AppError(400, '연결 코드가 맞지 않거나 만료됐어요. 매장 운영 화면에서 새 코드를 받아 주세요.', 'invalid_code');
        // A code made for the other kind of device is left unused so staff can enter it on the right screen.
        if (pairing.kind !== kind) throw new AppError(400, pairing.kind === 'kitchen' ? '주방 화면용 코드예요. 주방 기기에서 /kitchen 을 열고 입력해 주세요.' : '키오스크용 코드예요. 키오스크 태블릿에서 /kiosk/pair 를 열고 입력해 주세요.', 'wrong_device_kind');
        const token = randomBytes(32).toString('hex');
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('DELETE FROM pairing_codes WHERE store_id=?').run(pairing.store_id);
          db.prepare('INSERT INTO devices(id,token_hash,store_id,name,created,last_seen,kind) VALUES (?,?,?,?,?,?,?)').run(uid(), hash(token), pairing.store_id, name, now(), now(), kind);
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        if (kind === 'kitchen') setCookie(res, 'ok_kitchen', token, DEVICE_COOKIE_AGE);
        else res.setHeader('Set-Cookie', [`ok_device=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DEVICE_COOKIE_AGE}${secureCookie}`, `ok_kiosk=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureCookie}`]);
        return json(res, 201, { store: db.prepare('SELECT id,name FROM stores WHERE id=?').get(pairing.store_id) });
      }
      if (method === 'POST' && path === '/api/auth/logout') {
        const token = cookieValue(req, 'ok_merchant');
        if (token) db.prepare('DELETE FROM operators WHERE token_hash=?').run(hash(token));
        setCookie(res, 'ok_merchant', '', 0); return json(res, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/subscription/demo') {
        const store = merchant(req); const body = await readBody(req);
        const plan = ['essential', 'plus'].includes(body.plan) ? plans[body.plan] : null;
        if (!plan || body.demo_acknowledged !== true || !/^[a-zA-Z0-9-]{16,80}$/.test(body.idempotency_key || '')) throw new AppError(400, '체험 요금제와 결제 안내를 확인해 주세요.');
        const optionId = body.equipment === undefined ? 'own' : body.equipment;
        if (typeof optionId !== 'string' || !Object.hasOwn(equipmentOptions, optionId)) throw new AppError(400, '장비 옵션을 다시 선택해 주세요.');
        const equipment = equipmentOptions[optionId];
        const id = `${store.id}:${body.idempotency_key}`;
        let receipt; let status;
        db.exec('BEGIN IMMEDIATE');
        try {
          receipt = db.prepare('SELECT * FROM receipts WHERE id=?').get(id);
          if (receipt) {
            if (receipt.plan !== plan.id || receipt.equipment !== equipment.id) throw new AppError(409, '이미 저장된 견적과 선택한 내용이 달라요. 견적을 다시 열어 주세요.');
            status = 200;
          } else {
            const discount = equipment.id === 'kit' && eligibleForKitOffer(store.id) ? plan.kitIntroDiscount : 0;
            if (body.expected_discount !== undefined && body.expected_discount !== discount) {
              throw new AppError(409, '첫 달 할인 적용 여부가 바뀌었어요. 새 견적을 확인해 주세요.', 'kit_offer_changed');
            }
            db.prepare('UPDATE stores SET plan=? WHERE id=?').run(plan.id, store.id);
            receipt = db.prepare('INSERT INTO receipts(id,store_id,plan,amount,equipment,equipment_amount,first_month_discount,created) VALUES (?,?,?,?,?,?,?,?) RETURNING *')
              .get(id, store.id, plan.id, plan.price, equipment.id, equipment.price, discount, now());
            status = 201;
          }
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        return json(res, status, { ...receipt, demo: true, charged: false });
      }
      if (method === 'POST' && path === '/api/subscription/cancel') {
        const store = merchant(req); await readBody(req);
        db.prepare("UPDATE stores SET plan='trial' WHERE id=?").run(store.id);
        return json(res, 200, { ok: true, charged: false });
      }
      if (method === 'GET' && path === '/api/merchant/dashboard') {
        const store = merchant(req);
        const board = boardData(store.id);
        const latestQuote = db.prepare('SELECT plan,amount,equipment,equipment_amount,first_month_discount,created FROM receipts WHERE store_id=? ORDER BY created DESC,rowid DESC LIMIT 1').get(store.id);
        return json(res, 200, { store, ...board, latestQuote, products: productsFor(store.id), kiosk_path: `/kiosk?store=${store.id}`, account: db.prepare('SELECT email FROM accounts WHERE store_id=?').get(store.id) || null, ai_budget: aiBudgetStatus(store.id), demo: !hasAccount(store.id) });
      }
      if (method === 'GET' && path === '/api/merchant/analytics') {
        const store = merchant(req);
        const period = url.searchParams.get('period') || 'week';
        const example = url.searchParams.get('example');
        if (example) {
          const preview = reportExample(example, period);
          if (!preview) throw new AppError(404, '보고서 예시를 찾지 못했어요.');
          return json(res, 200, { ...preview, example, examples: reportExampleOptions });
        }
        const analytics = storeAnalytics(store, period);
        const saved = storedReport(store.id, period, reportFingerprint(analytics));
        const hasData = analytics.totals.orders > 0 || analytics.funnel.shown > 0;
        const report = saved ?? (period === 'month' && hasData
          ? { ...buildMonthlyReport(analytics), source: 'summary' } : null);
        const budget = aiBudgetStatus(store.id, budgets.unit.report);
        const canGenerate = !!key && budget.daily_status === 'ok' && !budget.store_exhausted;
        return json(res, 200, { analytics, report, examples: reportExampleOptions, can_generate: canGenerate,
          unavailable_reason: canGenerate ? null : !key ? 'AI 작성 기능이 꺼져 있어요.' : 'AI 사용 한도에 도달했어요. 주문 내역과 통계는 계속 볼 수 있어요.' });
      }
      if (method === 'POST' && path === '/api/merchant/analytics/report') {
        const store = merchant(req); const { period } = await readBody(req);
        const analytics = storeAnalytics(store, period);
        const fingerprint = reportFingerprint(analytics);
        const cached = storedReport(store.id, period, fingerprint);
        if (cached) return json(res, 200, { report: cached, analytics });
        const evidence = evidenceFor(analytics);
        if (!evidence.length) throw new AppError(409, '추천이나 체험 주문 기록을 만든 뒤 보고서를 생성해 주세요.', 'report_no_data');
        if (!key) throw new AppError(503, 'AI 보고서 생성 연결을 사용할 수 없어요.', 'ai_not_configured');
        reserveAI(req, { token_hash: `report:${store.id}`, store_id: store.id }, 'report');
        const result = await generateMerchantReport({
          key, model: aiModel, evidence,
          analytics: { ...analytics, combos: analytics.combos.slice(0, 8) },
        });
        db.prepare('UPDATE usage SET tokens=tokens+? WHERE day=?').run(result.usage, day());
        merchant(req);
        if (reportFingerprint(storeAnalytics(store, period)) !== fingerprint) {
          throw new AppError(409, '새 기록이 들어왔어요. 집계를 새로고침하고 보고서를 생성해 주세요.', 'report_data_changed');
        }
        const created = now();
        db.prepare(`
          INSERT INTO merchant_reports(store_id,period,fingerprint,report,created) VALUES (?,?,?,?,?)
          ON CONFLICT(store_id,period) DO UPDATE SET fingerprint=excluded.fingerprint,report=excluded.report,created=excluded.created
        `).run(store.id, period, fingerprint, JSON.stringify(result.report), created);
        return json(res, 201, { report: { ...result.report, created }, analytics });
      }
      if (method === 'PATCH' && path === '/api/merchant/menu-information') {
        const store = merchant(req); const body = await readBody(req);
        if (!catalog.some((p) => p.id === body.product_id) || !isLanguage(body.language)) throw new AppError(400, '메뉴와 입력 언어를 확인해 주세요.');
        if ([body.origin, body.ingredients].some((v) => typeof v !== 'string' || v.length > 200 || /[\u0000-\u001f\u007f]/u.test(v))) {
          throw new AppError(400, '원산지와 재료는 각각 200자 이내의 한 줄로 작성해 주세요.');
        }
        const origin = body.origin.trim(), ingredients = body.ingredients.trim();
        if (!origin && !ingredients) {
          db.prepare('DELETE FROM menu_information WHERE store_id=? AND product_id=?').run(store.id, body.product_id);
        } else {
          db.prepare(`INSERT INTO menu_information(store_id,product_id,language,origin,ingredients,updated_at) VALUES(?,?,?,?,?,?)
            ON CONFLICT(store_id,product_id) DO UPDATE SET language=excluded.language,origin=excluded.origin,ingredients=excluded.ingredients,updated_at=excluded.updated_at`)
            .run(store.id, body.product_id, body.language, origin, ingredients, now());
        }
        return json(res, 200, { product: productsFor(store.id).find((p) => p.id === body.product_id) });
      }
      if (method === 'PATCH' && path === '/api/merchant/menu') {
        const store = merchant(req); const body = await readBody(req);
        const product = productsFor(store.id).find((p) => p.id === body.product_id);
        if (!product || typeof body.available !== 'boolean') throw new AppError(400, '메뉴와 판매 상태를 확인해 주세요.');
        if (body.recommended !== undefined && typeof body.recommended !== 'boolean') throw new AppError(400, '추천 우선 설정을 확인해 주세요.');
        const price = body.price ?? product.price;
        if (!Number.isInteger(price) || price < 1000 || price > 50000) throw new AppError(400, '가격은 1,000원부터 50,000원 사이 정수로 입력해 주세요.');
        const recommended = body.recommended ?? product.recommended;
        db.prepare(`
          INSERT INTO menu_overrides(store_id,product_id,available,price,recommended) VALUES (?,?,?,?,?)
          ON CONFLICT(store_id,product_id) DO UPDATE SET available=excluded.available,price=excluded.price,recommended=excluded.recommended
        `).run(store.id, product.id, Number(body.available), price, Number(recommended));
        return json(res, 200, { products: productsFor(store.id) });
      }
      if (method === 'PATCH' && path === '/api/merchant/order') {
        const { store } = staff(req); const body = await readBody(req);
        const stages = ['received', 'preparing', 'ready', 'completed'];
        const order = db.prepare('SELECT * FROM orders WHERE id=? AND store_id=?').get(body.id || '', store.id);
        if (!order) throw new AppError(404, '주문을 찾지 못했어요.');
        if (order.status === 'awaiting_payment' || order.status === 'expired') throw new AppError(409, '카운터 결제를 확인한 뒤 주방으로 넘길 수 있어요.', 'payment_required');
        if (!stages.includes(order.status) || stages.indexOf(body.status) !== stages.indexOf(order.status) + 1) throw new AppError(400, '다음 주문 단계로만 변경할 수 있어요.');
        db.prepare('UPDATE orders SET status=?, status_at=? WHERE id=? AND store_id=?').run(body.status, now(), order.id, store.id);
        notify(store.id);
        return json(res, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/merchant/order/payment') {
        const { store } = staff(req); const body = await readBody(req);
        if (typeof body.method !== 'string' || !Object.hasOwn(PAYMENT_METHODS, body.method)) throw new AppError(400, '결제 수단을 골라 주세요.');
        const ref = body.ref === undefined || body.ref === null ? '' : String(body.ref).trim();
        if (ref && !/^\d{4}$/.test(ref)) throw new AppError(400, '승인번호는 뒤 4자리 숫자만 입력해 주세요.');
        const order = db.prepare('SELECT * FROM orders WHERE id=? AND store_id=?').get(body.id || '', store.id);
        if (!order) throw new AppError(404, '주문을 찾지 못했어요.');
        if (order.status === 'cancelled') throw new AppError(409, '취소된 주문이에요.', 'order_cancelled');
        if (order.paid_at) throw new AppError(409, '이미 결제를 확인한 주문이에요.', 'already_paid');
        // Paying an expired order is allowed: the customer reached the counter late, the kitchen still needs the ticket.
        const status = ['awaiting_payment', 'expired'].includes(order.status) ? 'received' : order.status;
        db.prepare('UPDATE orders SET status=?, status_at=?, paid_at=?, payment_method=?, payment_ref=? WHERE id=? AND store_id=?')
          .run(status, status === order.status ? order.status_at : now(), now(), body.method, ref || null, order.id, store.id);
        notify(store.id);
        return json(res, 200, { ok: true, status });
      }
      if (method === 'POST' && path === '/api/merchant/order/cancel') {
        const { store } = staff(req); const body = await readBody(req);
        const order = db.prepare('SELECT * FROM orders WHERE id=? AND store_id=?').get(body.id || '', store.id);
        if (!order) throw new AppError(404, '주문을 찾지 못했어요.');
        if (body.expected_paid === false && order.paid_at) {
          throw new AppError(409, '다른 기기에서 결제를 확인했어요. 주문을 다시 열고 환불 여부를 확인해 주세요.', 'payment_changed');
        }
        if (!['awaiting_payment', 'expired', 'received'].includes(order.status)) throw new AppError(409, '조리를 시작한 주문은 취소할 수 없어요.', 'order_in_progress');
        db.prepare("UPDATE orders SET status='cancelled', status_at=? WHERE id=? AND store_id=?").run(now(), order.id, store.id);
        notify(store.id);
        return json(res, 200, { ok: true, refund_needed: !!order.paid_at && !(order.payment_method === 'pos' && order.pos_order_id?.startsWith('mock-')) });
      }
      if (method === 'PATCH' && path === '/api/merchant/settings') {
        const store = merchant(req); const body = await readBody(req);
        if (!PAYMENT_MODES.includes(body.payment_mode)) throw new AppError(400, '결제 방식을 확인해 주세요.');
        db.prepare('UPDATE stores SET payment_mode=? WHERE id=?').run(body.payment_mode, store.id);
        return json(res, 200, { payment_mode: body.payment_mode });
      }
      if (method === 'GET' && path === '/api/kitchen/board') {
        const { store, via, device: screen } = staff(req);
        return json(res, 200, { store: { id: store.id, name: store.name, payment_mode: store.payment_mode }, via, device: screen || null, ...boardData(store.id) });
      }
      if (method === 'POST' && path === '/api/kitchen/unpair') {
        await readBody(req);
        const token = cookieValue(req, 'ok_kitchen');
        if (token) db.prepare("DELETE FROM devices WHERE token_hash=? AND kind='kitchen'").run(hash(token));
        setCookie(res, 'ok_kitchen', '', 0); return json(res, 200, { ok: true });
      }
      // Classroom demonstration of the stage-2 POS flow: staff press a button that plays the POS's webhook.
      if (method === 'POST' && path === '/api/merchant/pos-mock/event') {
        const { store } = staff(req); const body = await readBody(req);
        if (!['completed', 'cancelled'].includes(body.type)) throw new AppError(400, 'POS 이벤트 종류를 확인해 주세요.');
        const order = db.prepare('SELECT * FROM orders WHERE id=? AND store_id=?').get(body.id || '', store.id);
        if (!order?.pos_order_id) throw new AppError(404, 'POS 연동 시연으로 들어간 주문이 아니에요.');
        const event = parseEvent(mockEvent(order, body.type));
        const outcome = applyPosEvent(store.id, newWebhookId(), event);
        if (outcome.result.startsWith('ignored:')) throw new AppError(409, outcome.result === 'ignored:already_paid' ? '이미 결제된 주문이에요.' : '이 주문에는 적용할 수 없는 POS 이벤트예요.', outcome.result.slice(8));
        return json(res, 200, { ok: true, result: outcome.result, simulated: true });
      }
      if (method === 'GET' && path === '/api/merchant/stream') {
        const { store, check } = staff(req);
        const open = streams.get(store.id) || new Set();
        if (open.size >= 8) throw new AppError(429, '이 매장에 열린 주문 화면이 너무 많아요.', 'too_many_streams');
        streams.set(store.id, open); open.add(res);
        res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
        res.write(`retry: 3000\nevent: ready\ndata: ${now()}\n\n`);
        // Heartbeat lets the screen tell "no new orders" apart from "connection lost", and ends the stream when the session does.
        const beat = setInterval(() => {
          if (!check()) {
            res.write('event: auth\ndata: expired\n\n'); return res.end();
          }
          expireUnpaid(store.id);
          res.write(`event: ping\ndata: ${now()}\n\n`);
        }, 15000);
        const close = () => { clearInterval(beat); open.delete(res); if (!open.size) streams.delete(store.id); };
        res.on('close', close);
        return;
      }
      if (method === 'PATCH' && path === '/api/merchant/help') {
        const { store } = staff(req); const body = await readBody(req);
        db.prepare("UPDATE help_requests SET status='resolved' WHERE id=? AND store_id=?").run(body.id || '', store.id);
        notify(store.id);
        return json(res, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/account/delete') {
        const store = merchant(req); const body = await readBody(req);
        if (body.confirm !== 'DELETE_DEMO') throw new AppError(400, '체험 데이터 삭제를 확인해 주세요.');
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const table of ['operators', 'kiosks', 'menu_overrides', 'orders', 'help_requests', 'receipts', 'accounts', 'devices', 'pairing_codes', 'pos_events']) db.prepare(`DELETE FROM ${table} WHERE store_id=?`).run(store.id);
          db.prepare('DELETE FROM stores WHERE id=?').run(store.id); db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        setCookie(res, 'ok_merchant', '', 0); return json(res, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/kiosk/bootstrap') {
        const body = await readBody(req);
        const paired = device(req);
        const requested = typeof body.store === 'string' && /^[a-z0-9]{1,30}$/.test(body.store) ? body.store : null;
        const storeId = requested || paired?.store_id || 'demo';
        if (!db.prepare('SELECT id FROM stores WHERE id=?').get(storeId)) throw new AppError(404, '이 체험 매장은 종료됐어요. 기본 데모 매장을 이용해 주세요.');
        // A store with an owner account takes orders only on tablets the owner paired (or the owner's own signed-in browser).
        const deviceId = paired?.store_id === storeId ? paired.id : null;
        if (hasAccount(storeId) && !deviceId && optionalMerchant(req)?.id !== storeId) throw new AppError(403, '이 기기는 아직 매장 키오스크로 연결되지 않았어요.', 'device_required');
        if (deviceId) db.prepare('UPDATE devices SET last_seen=? WHERE id=?').run(now(), deviceId);
        const current = cookieValue(req, 'ok_kiosk');
        const found = current && db.prepare('SELECT * FROM kiosks WHERE token_hash=? AND store_id=? AND expires>?').get(hash(current), storeId, now());
        if (found && found.device_id === deviceId) {
          if (found.device_id) { db.prepare('UPDATE kiosks SET expires=? WHERE token_hash=?').run(now() + DEVICE_SESSION, found.token_hash); setCookie(res, 'ok_kiosk', current, DEVICE_SESSION / 1000); }
          return json(res, 200, state(found));
        }
        limit(`bootstrap:${clientIp(req)}`, 60, 3600000);
        const token = randomBytes(32).toString('hex');
        const lifetime = deviceId ? DEVICE_SESSION : DAY;
        db.prepare('INSERT INTO kiosks(token_hash,store_id,expires,device_id) VALUES (?,?,?,?)').run(hash(token), storeId, now() + lifetime, deviceId);
        setCookie(res, 'ok_kiosk', token, lifetime / 1000);
        return json(res, 201, state(db.prepare('SELECT * FROM kiosks WHERE token_hash=?').get(hash(token))));
      }
      if (method === 'GET' && path === '/api/kiosk/state') return json(res, 200, state(kiosk(req)));
      if (method === 'POST' && path === '/api/kiosk/recommendations/shown') {
        const row = kiosk(req); const body = await readBody(req);
        recordRecommendationDisplay(db, row, body.ids, now());
        return json(res, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/kiosk/action') {
        const row = kiosk(req); const body = await readBody(req); checkRevision(row, body.revision);
        const operations = body.operations ?? [body.operation];
        const products = productsFor(row.store_id);
        const recommendationId = body.recommendation_id;
        if (recommendationId !== undefined) checkRecommendationChoice(db, row, recommendationId, operations, products);
        const next = applyOperations(JSON.parse(row.cart), operations, products, { recommendationId });
        const updated = saveCartChange(row, next, operations, recommendationId);
        return json(res, 200, { ...state(updated), reply: next.length ? '주문 내용을 바꿨어요. 아래에서 확인해 주세요.' : '장바구니가 비었어요. 원하는 메뉴를 골라 주세요.' });
      }
      if (method === 'POST' && path === '/api/kiosk/interpret') {
        const row = kiosk(req); const body = await readBody(req); checkRevision(row, body.revision);
        if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 500) throw new AppError(400, '주문을 500자 이내로 입력해 주세요.');
        const cart = JSON.parse(row.cart), products = productsFor(row.store_id);
        const info = menuQuestion(body.text, products, body.information_followup);
        if (info) {
          const language = utteranceLanguage(body.text, isLanguage(body.language) ? body.language : 'ko');
          const answer = informationReply(info, language, row.store_id === 'demo');
          return json(res, 200, { ...state(row), reply: answer.reply, information_followup: answer.pending, changed: false, source: 'store_information' });
        }
        const direct = resolveOrderRequest({ text: body.text, cart, products, language: body.language });
        if (direct) {
          const changed = direct.operations.length > 0;
          const updated = changed ? saveCartChange(row, applyOperations(cart, direct.operations, products), direct.operations) : row;
          return json(res, 200, { ...state(updated), reply: direct.reply, navigation: direct.navigation, review: direct.review, recommendations: [], presentation: {}, changed, source: 'menu' });
        }
        reserveAI(req, row, 'interpret');
        const result = await interpret({ key, model: aiModel, text: body.text, cart: cartForDisplay(cart), products, language: body.language, context: body.context });
        const fresh = kiosk(req); checkRevision(fresh, body.revision);
        const freshProducts = productsFor(fresh.store_id);
        const recommendations = issueRecommendations(db, fresh, validateRecommendations(result.recommendations, freshProducts, { text: body.text, language: body.language }), now());
        const next = applyOperations(JSON.parse(fresh.cart), result.operations, freshProducts);
        const updated = result.operations.length ? saveCartChange(fresh, next, result.operations) : fresh;
        db.prepare('UPDATE usage SET tokens=tokens+? WHERE day=?').run(result.usage, day());
        return json(res, 200, { ...state(updated), reply: result.reply, navigation: result.navigation, recommendations, presentation: result.presentation, review: result.review && next.length > 0, changed: result.operations.length > 0, source: 'openai' });
      }
      if (method === 'POST' && path === '/api/kiosk/speak') {
        const row = kiosk(req), body = await readBody(req);
        if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 1200 || !['ko','en','ja','zh'].includes(body.language)) throw new AppError(400,'음성 안내 내용을 확인해 주세요.');
        limit(`speech:${row.token_hash}`,60,3600000);
        const cacheKey = hash(body.language + ':' + body.text); const cached = speechCache.get(cacheKey);
        let bytes = cached?.expires > now() ? cached.bytes : null;
        if (!bytes) {
          reserveAI(req, row, 'speech'); bytes = await synthesize({key,model:env.OPENAI_SPEECH_MODEL || 'gpt-4o-mini-tts',text:body.text,language:body.language});
          if (speechCache.size >= 16) speechCache.delete(speechCache.keys().next().value);
          speechCache.set(cacheKey,{bytes,expires:now()+300000});
          setTimeout(() => { if (speechCache.get(cacheKey)?.expires <= now()) speechCache.delete(cacheKey); },300001).unref();
        }
        res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':bytes.length,'Cache-Control':'no-store'}); return res.end(bytes);
      }
      if (method === 'POST' && path === '/api/kiosk/transcribe') {
        const row = kiosk(req);
        if (req.headers['x-audio-consent'] !== '1') throw new AppError(400, '음성 전송 안내에 동의한 뒤 녹음해 주세요.');
        const bytes = await readBody(req, 4 * 1024 * 1024, true);
        if (bytes.length < 100) throw new AppError(400, '녹음이 너무 짧아요. 다시 녹음해 주세요.');
        reserveAI(req, row, 'transcribe');
        const text = await transcribe({
          key, model: audioModel, bytes, type: req.headers['content-type'] || '',
          language: req.headers['x-kiosk-language'], products: productsFor(row.store_id),
        });
        return json(res, 200, { text, source: 'openai' });
      }
      if (method === 'POST' && path === '/api/kiosk/confirm') {
        const row = kiosk(req); const body = await readBody(req);
        if (!Number.isInteger(body.revision)) throw new AppError(400, '주문 내용을 다시 확인해 주세요.');
        expireUnpaid(row.store_id);
        const previous = db.prepare('SELECT id,number,total,status FROM orders WHERE kiosk_hash=? AND revision=?').get(row.token_hash, body.revision);
        if (previous) {
          if (previous.status === 'cancelled') throw new AppError(409, '취소된 주문이에요. 새로 주문해 주세요.', 'order_cancelled');
          if (previous.status === 'expired') throw new AppError(409, '결제 대기 시간이 지났어요. 카운터에서 주문번호를 확인해 주세요.', 'payment_expired');
          return json(res, 200, { order: { ...previous, payment: previous.status === 'awaiting_payment' ? 'counter' : 'after' }, duplicate: true });
        }
        checkRevision(row, body.revision);
        const s = state(row);
        if (!s.cart.length) throw new AppError(400, '먼저 메뉴를 골라 주세요.');
        if (s.cart.some((l) => !l.available)) throw new AppError(409, '품절된 메뉴가 있어요. 해당 메뉴를 빼고 다시 확인해 주세요.');
        if (body.confirmed !== true || body.total !== s.total) throw new AppError(409, '금액 또는 메뉴가 바뀌었어요. 최신 내용을 확인해 주세요.', 'review_required');
        const mode = db.prepare('SELECT payment_mode FROM stores WHERE id=?').get(row.store_id)?.payment_mode;
        // pos_mock: the order also goes to the (simulated) POS awaiting payment; for the customer it is still "pay at the counter".
        const payment = mode === 'after' ? 'after' : 'counter';
        const order = { id: uid(), number: 0, total: s.total, status: payment === 'counter' ? 'awaiting_payment' : 'received', payment };
        db.exec('BEGIN IMMEDIATE');
        try {
          // The number is taken inside the write transaction; UNIQUE(store_id,business_day,number) backs it up.
          const today = businessDay(); const created = now();
          order.number = db.prepare('SELECT COALESCE(MAX(number),0)+1 AS n FROM orders WHERE store_id=? AND business_day=?').get(row.store_id, today).n;
          db.prepare('INSERT INTO orders(id,store_id,number,lines,total,status,kiosk_hash,revision,created,business_day,status_at,pos_order_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
            .run(order.id, row.store_id, order.number, JSON.stringify(s.cart), s.total, order.status, row.token_hash, row.revision, created, today, created, mode === 'pos_mock' ? posOrderId(order.id) : null);
          closeRecommendations(db, row, JSON.parse(row.cart), order.id);
          updateCart(row, [], body.revision); db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        // A paired device serves successive customers with the same session cookie.
        if (row.device_id) buckets.delete(`ai-session:${row.token_hash}`);
        notify(row.store_id);
        return json(res, 201, { order, payment_window_minutes: PAYMENT_WINDOW / 60000, demo: true, charged: false });
      }
      if (method === 'POST' && path === '/api/kiosk/help') {
        const row = kiosk(req); await readBody(req); limit(`help:${row.token_hash}`, 3, 60000);
        const existing = db.prepare("SELECT id FROM help_requests WHERE kiosk_hash=? AND status='waiting'").get(row.token_hash);
        if (!existing) { db.prepare('INSERT INTO help_requests(id,store_id,kiosk_hash,created) VALUES (?,?,?,?)').run(uid(), row.store_id, row.token_hash, now()); notify(row.store_id); }
        return json(res, 201, { ok: true, demo: true, message: row.store_id === 'demo' ? '도움 요청을 기록했어요. 공개 데모에는 실제 매장 직원이 연결되어 있지 않아요.' : '운영 화면으로 도움 요청을 보냈어요. 체험 매장이므로 실제 직원 방문은 보장되지 않아요.' });
      }
      throw new AppError(404, '요청한 기능을 찾지 못했어요.');
    }
    if (!['GET', 'HEAD'].includes(method)) throw new AppError(405, '지원하지 않는 요청이에요.');
    if (path === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      return res.end(method === 'HEAD' ? undefined : 'User-agent: *\nDisallow: /api/\nDisallow: /dashboard\nDisallow: /checkout\nDisallow: /kiosk/pair\nDisallow: /kitchen\nAllow: /\n');
    }
    const pages = ['/', '/pricing', '/signup', '/login', '/checkout', '/dashboard', '/kiosk', '/kiosk/pair', '/kitchen', '/tour', '/privacy', '/accessibility', '/pilot'];
    let relative = pages.includes(path) ? 'index.html' : decodeURIComponent(path).replace(/^\//, '');
    if (!/^(index\.html|favicon\.svg|style\.css|kiosk\.css|menu-information\.css|js\/[a-z-]+\.js|media\/voice-order-demo\.(mp4|jpg|vtt)|media\/voice-sample-0[1-4]\.mp3|media\/menu-sample-0[1-3]\.mp3)$/.test(relative)) throw new AppError(404, '페이지를 찾지 못했어요.');
    const file = join(publicDir, relative);
    if (relative === 'media/voice-order-demo.mp4') {
      const { size } = await stat(file); let start = 0, end = size - 1;
      if (req.headers.range) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (range && (range[1] || range[2])) {
          if (!range[1]) start = Math.max(0, size - Number(range[2]));
          else { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
        } else start = NaN;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size || start < 0) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' }); return res.end();
        }
      }
      res.writeHead(req.headers.range ? 206 : 200, { 'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600', ...(req.headers.range ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
      if (method === 'HEAD') return res.end();
      const stream = createReadStream(file, { start, end }); stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); return stream.pipe(res);
    }
    const content = await readFile(file);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.vtt': 'text/vtt; charset=utf-8', '.mp3': 'audio/mpeg' };
    res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-cache' });
    res.end(method === 'HEAD' ? undefined : content);
  } catch (e) {
    if (!e.status) console.error(JSON.stringify({ event: 'request_error', code: e.code || 'internal' }));
    if (!res.headersSent) json(res, e.status || (e.code === 'ENOENT' ? 404 : 500), { error: e.status ? e.message : '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', code: e.code || 'internal' });
    else res.end();
  }
}

// Expire abandoned demo stores after seven days; never keep raw audio or transcripts.
const cleanup = setInterval(() => {
  db.prepare('DELETE FROM kiosks WHERE expires<?').run(now());
  db.prepare('DELETE FROM operators WHERE expires<?').run(now());
  db.prepare('DELETE FROM pairing_codes WHERE expires<?').run(now());
  // Trial stores expire; stores with an owner account are never removed by cleanup.
  const old = db.prepare("SELECT id FROM stores WHERE id!='demo' AND created<? AND id NOT IN (SELECT store_id FROM operators) AND id NOT IN (SELECT store_id FROM accounts)").all(now() - 7 * 86400000);
  for (const { id } of old) {
    for (const table of ['kiosks', 'menu_overrides', 'orders', 'help_requests', 'receipts', 'devices', 'pairing_codes', 'pos_events']) db.prepare(`DELETE FROM ${table} WHERE store_id=?`).run(id);
    db.prepare('DELETE FROM stores WHERE id=?').run(id);
  }
  db.prepare("DELETE FROM orders WHERE store_id='demo' AND created<?").run(now() - 86400000);
  db.prepare("DELETE FROM recommendation_events WHERE (store_id='demo' OR shown_at IS NULL) AND issued_at<?").run(now() - 86400000);
  db.prepare("DELETE FROM help_requests WHERE store_id='demo' AND created<?").run(now() - 86400000);
  // Pilot applications are kept for one year (stated on /privacy), then removed.
  db.prepare('DELETE FROM pilot_requests WHERE created<?').run(now() - 365 * 86400000);
  db.prepare('DELETE FROM pos_events WHERE received<?').run(now() - 30 * 86400000);
}, 3600000);
cleanup.unref();
// Unpaid counter orders expire within a minute of their window even when no dashboard is open.
const expiry = setInterval(() => expireUnpaid(), 60000);
expiry.unref();
const server = http.createServer(handle);
server.requestTimeout = 45000; server.headersTimeout = 10000; server.keepAliveTimeout = 5000;
server.listen(port, host, () => console.log(`Open Kiosk running at http://${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  clearInterval(cleanup); clearInterval(expiry);
  for (const open of streams.values()) for (const res of open) res.end();
  server.close(() => { db.close(); process.exit(0); }); });
