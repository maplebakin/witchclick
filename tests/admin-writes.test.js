import { expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { saveJson, withLock } from '../server/lib/adminWrites.js';

it('runs a queued save even when its predecessor fails', async () => {
  const first = withLock('example', async () => { throw new Error('disk full'); });
  const second = withLock('example', () => 'saved');
  await expect(first).rejects.toThrow('disk full');
  await expect(second).resolves.toBe('saved');
});

it('saves complete revisions in order and cleans up failed replacements', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wc-write-'));
  try {
    const file = path.join(dir, 'settings.json');
    await Promise.all(Array.from({ length: 12 }, (_, revision) => saveJson(file, { revision })));
    expect(JSON.parse(await fs.readFile(file, 'utf8'))).toEqual({ revision: 11 });
    const blocked = path.join(dir, 'blocked');
    await fs.mkdir(blocked);
    await expect(saveJson(blocked, {})).rejects.toThrow();
    expect((await fs.readdir(dir)).sort()).toEqual(['blocked', 'settings.json']);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
