// Operator tool: read or delete pilot applications sent from /pilot.
// Usage: node scripts/pilot-requests.mjs              list as CSV (newest first)
//        node scripts/pilot-requests.mjs --delete ID  delete one application (when the applicant asks)
// The output contains contact details: do not paste it into public places or the repository.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...(existsSync(join(root, '.env')) ? parseEnv(readFileSync(join(root, '.env'), 'utf8')) : {}), ...process.env };
const dbPath = join(resolve(root, env.OPEN_KIOSK_DATA_DIR || '.data'), 'open-kiosk.sqlite');
if (!existsSync(dbPath)) { console.error(`No database at ${dbPath}.`); process.exit(1); }
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA busy_timeout=5000');
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pilot_requests'").get()) { console.log('No pilot applications yet.'); process.exit(0); }
if (process.argv[2] === '--delete') {
  const { changes } = db.prepare('DELETE FROM pilot_requests WHERE id=?').run(process.argv[3] || '');
  console.log(JSON.stringify({ event: 'pilot_request_deleted', deleted: changes }));
  process.exit(changes ? 0 : 1);
}
// Applicants write these fields: a leading = + - @ (or tab/CR) would run as a formula in a spreadsheet, so prefix '.
const literal = (v) => /^[=+\-@\t\r]/.test(String(v)) ? `'${v}` : String(v);
const cell = (v) => { const t = literal(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const kst = (t) => new Date(t + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
console.log('id,received_kst,store_name,store_type,region,contact,message');
for (const r of db.prepare('SELECT * FROM pilot_requests ORDER BY created DESC').all()) {
  console.log([r.id, kst(r.created), r.store_name, r.store_type, r.region, r.contact, r.message].map(cell).join(','));
}
