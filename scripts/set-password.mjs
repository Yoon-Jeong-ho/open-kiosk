// Operator tool for the pilot: reset an owner's password and sign out all of their sessions.
// Usage: node scripts/set-password.mjs owner@example.com   (then type the new password)
// The password is read from standard input so it does not stay in shell history.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { hashPassword, checkCredentials } from '../src/passwords.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...(existsSync(join(root, '.env')) ? parseEnv(readFileSync(join(root, '.env'), 'utf8')) : {}), ...process.env };
const dbPath = join(resolve(root, env.OPEN_KIOSK_DATA_DIR || '.data'), 'open-kiosk.sqlite');
const email = process.argv[2];
const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: process.stdin.isTTY });
const password = (await rl.question('New password: ')).trim(); rl.close();
const creds = checkCredentials({ email, password });
if (creds.error) { console.error(creds.error); process.exit(1); }
const db = new DatabaseSync(dbPath);
const account = db.prepare('SELECT id, store_id FROM accounts WHERE email=?').get(creds.email);
if (!account) { console.error('No account with that email.'); process.exit(1); }
const passwordHash = await hashPassword(creds.password);
db.exec('BEGIN IMMEDIATE');
db.prepare('UPDATE accounts SET password_hash=?, failed=0, locked_until=0 WHERE id=?').run(passwordHash, account.id);
db.prepare('DELETE FROM operators WHERE store_id=?').run(account.store_id);
db.exec('COMMIT'); db.close();
console.log(JSON.stringify({ event: 'password_reset', sessions_cleared: true }));
