import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const writeLocks = new Map();

// Each caller observes its own failure. A failed save must not cancel the next one.
export function withLock(key, fn) {
  const prev = writeLocks.get(key) ?? Promise.resolve();
  const next = prev.then(() => fn(), () => fn()).finally(() => {
    if (writeLocks.get(key) === next) writeLocks.delete(key);
  });
  writeLocks.set(key, next);
  return next;
}

export async function writeFileAtomic(filePath, contents, encoding = 'utf8') {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.${path.basename(filePath)}.${randomUUID()}.tmp`);
  const handle = await fs.open(tmp, 'wx');
  try {
    try {
      await handle.writeFile(contents, { encoding });
    } finally {
      await handle.close();
    }
    await fs.rename(tmp, filePath);
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => undefined);
    throw error;
  }
}

export function saveJson(filePath, value) {
  const contents = JSON.stringify(value, null, 2);
  return withLock(path.resolve(filePath), () => writeFileAtomic(filePath, contents));
}
