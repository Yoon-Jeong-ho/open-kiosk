// Consistent online SQLite snapshot for Open Kiosk. Safe to run while the server is up.
// Usage: node scripts/backup.mjs [backupDir]   (default: $OPEN_KIOSK_BACKUP_DIR or .backups)
// Keeps the newest OPEN_KIOSK_BACKUP_KEEP snapshots (default 14). Copy them off the server separately.
import { DatabaseSync } from 'node:sqlite';
import { mkdir, chmod, readdir, rm, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...(existsSync(join(root, '.env')) ? parseEnv(readFileSync(join(root, '.env'), 'utf8')) : {}), ...process.env };
const dbPath = join(resolve(root, env.OPEN_KIOSK_DATA_DIR || '.data'), 'open-kiosk.sqlite');
const backupDir = resolve(root, process.argv[2] || env.OPEN_KIOSK_BACKUP_DIR || '.backups');
const keep = Math.max(1, Number(env.OPEN_KIOSK_BACKUP_KEEP || 14));

if (!existsSync(dbPath)) { console.error(`No database at ${dbPath}`); process.exit(1); }
await mkdir(backupDir, { recursive: true, mode: 0o700 });
await chmod(backupDir, 0o700);
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, 'Z');
const target = join(backupDir, `open-kiosk-${stamp}.sqlite`);

const db = new DatabaseSync(dbPath);
try {
  db.exec('PRAGMA busy_timeout=5000');
  db.prepare('VACUUM INTO ?').run(target);
} finally { db.close(); }
await chmod(target, 0o600);

const check = new DatabaseSync(target, { readOnly: true });
const integrity = check.prepare('PRAGMA integrity_check').get();
const stores = check.prepare('SELECT COUNT(*) AS n FROM stores').get().n;
check.close();
if (Object.values(integrity)[0] !== 'ok') { console.error(`Integrity check failed for ${target}`); process.exit(2); }

const snapshots = (await readdir(backupDir)).filter((f) => /^open-kiosk-\d{8}T\d{6}Z\.sqlite$/.test(f)).sort();
for (const old of snapshots.slice(0, Math.max(0, snapshots.length - keep))) await rm(join(backupDir, old));
console.log(JSON.stringify({ event: 'backup_ok', file: target, bytes: (await stat(target)).size, stores, kept: Math.min(keep, snapshots.length) }));
