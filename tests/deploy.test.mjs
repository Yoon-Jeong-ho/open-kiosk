import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';

let child; let tempDir; const port = 24000 + Math.floor(Math.random() * 12000);
const publicHost = 'kiosk.example.com';

function request(path, { method = 'GET', host = publicHost, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { Host: host, ...headers } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString() }));
    });
    req.on('error', reject); if (body) req.write(body); req.end();
  });
}
const signupFrom = (ip) => request('/api/auth/demo', {
  method: 'POST', body: JSON.stringify({ preset: 'garden', demo_acknowledged: true }),
  headers: { 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: `https://${publicHost}`, 'X-Forwarded-For': ip },
});

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'open-kiosk-deploy-'));
  child = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: tempDir, OPEN_KIOSK_PUBLIC_HOSTS: publicHost, OPEN_KIOSK_TRUST_PROXY: '1', OPEN_KIOSK_SECURE_COOKIES: '1' }, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 80; i++) { try { if ((await request('/api/health')).status === 200) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('Test server did not start');
});
after(async () => { if (child && child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; } if (tempDir) await rm(tempDir, { recursive: true, force: true }); });

test('accepts the configured public host and loopback, rejects other hosts', async () => {
  assert.equal((await request('/api/health')).status, 200);
  assert.equal((await request('/api/health', { host: 'localhost' })).status, 200);
  assert.equal((await request('/api/health', { host: 'attacker.example' })).status, 403);
});
test('sends HSTS and Secure cookies behind HTTPS', async () => {
  const result = await signupFrom('198.51.100.1');
  assert.equal(result.status, 201);
  assert.match(result.headers['strict-transport-security'], /max-age=/);
  assert.match(result.headers['set-cookie'][0], /; Secure/);
});
test('limits each visitor by forwarded address instead of sharing one proxy bucket', async () => {
  for (let i = 0; i < 15; i++) assert.equal((await signupFrom('203.0.113.7')).status, 201);
  assert.equal((await signupFrom('203.0.113.7')).status, 429);
  assert.equal((await signupFrom('203.0.113.8')).status, 201);
});
test('backup script writes a checked private snapshot and prunes old ones', async () => {
  const backups = join(tempDir, 'backups');
  for (let i = 0; i < 2; i++) {
    const run = spawnSync(process.execPath, ['scripts/backup.mjs', backups], { env: { ...process.env, OPEN_KIOSK_DATA_DIR: tempDir, OPEN_KIOSK_BACKUP_KEEP: '1' }, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /backup_ok/);
    if (!i) await new Promise((r) => setTimeout(r, 1100));
  }
  const files = await readdir(backups);
  assert.equal(files.length, 1);
  assert.equal((await stat(join(backups, files[0]))).mode & 0o777, 0o600);
  const copy = new DatabaseSync(join(backups, files[0]), { readOnly: true });
  assert.ok(copy.prepare('SELECT COUNT(*) AS n FROM stores').get().n >= 1);
  copy.close();
});

test('Cloudflare Tunnel mode limits by CF-Connecting-IP and ignores X-Forwarded-For', async () => {
  const cfPort = port + 1; const cfDir = await mkdtemp(join(tmpdir(), 'open-kiosk-cf-'));
  const cf = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(cfPort), OPEN_KIOSK_AI_DISABLED: '1', OPEN_KIOSK_HOST: '127.0.0.1', OPEN_KIOSK_DATA_DIR: cfDir, OPEN_KIOSK_PUBLIC_HOSTS: publicHost, OPEN_KIOSK_TRUST_PROXY: 'cloudflare' }, stdio: ['ignore', 'ignore', 'ignore'] });
  const send = (cfIp, xff) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: cfPort, path: '/api/auth/demo', method: 'POST', headers: { Host: publicHost, 'Content-Type': 'application/json', 'X-Open-Kiosk': '1', Origin: `https://${publicHost}`, 'CF-Connecting-IP': cfIp, 'X-Forwarded-For': xff } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject); req.end(JSON.stringify({ preset: 'garden', demo_acknowledged: true }));
  });
  try {
    for (let i = 0; i < 80; i++) { try { await send('192.0.2.200', '192.0.2.200'); break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
    for (let i = 0; i < 15; i++) assert.equal(await send('192.0.2.10', `10.0.0.${i}`), 201);
    assert.equal(await send('192.0.2.10', '10.0.0.99'), 429);
    assert.equal(await send('192.0.2.11', '10.0.0.1'), 201);
  } finally { const exited = once(cf, 'exit'); cf.kill('SIGTERM'); await exited; await rm(cfDir, { recursive: true, force: true }); }
});
