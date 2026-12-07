import { existsSync } from 'node:fs';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./.blind-test/', import.meta.url));

export function statePath(file) {
  if (!file) return undefined;
  const saved = join(dir, file);
  // Accept explicit paths and older setups that kept session files beside the runner.
  return /^[A-Za-z0-9_-]+\.json$/.test(file) && existsSync(saved) ? saved : file;
}

export async function saveState(context, name) {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(name)) throw new Error('Invalid device name');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await chmod(dir, 0o700);
  const tmp = join(dir, randomUUID());
  await writeFile(tmp, JSON.stringify(await context.storageState()), { mode: 0o600, flag: 'wx' });
  await rename(tmp, join(dir, name + '.json'));
}
