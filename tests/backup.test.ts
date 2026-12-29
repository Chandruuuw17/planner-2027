import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BackupError, FileAccess, inspectBackup, restoreFiles, writeBackup } from '../src/lib/backup';
import { Data, emptyData, FileItem } from '../src/lib/model';
import type { Reader } from '../src/lib/zip';

const reader = (b: Uint8Array): Reader => ({ size: b.length, read: async (at, n) => b.slice(at, at + n), close: () => {} });
function memory() {
  let b = new Uint8Array(0);
  return {
    get bytes() {
      return b;
    },
    write: async (x: Uint8Array) => {
      const next = new Uint8Array(b.length + x.length);
      next.set(b);
      next.set(x, b.length);
      b = next;
    },
    patch: async (at: number, x: Uint8Array) => b.set(x, at),
  };
}
function phone(start: Record<string, Uint8Array> = {}, free = 1e12) {
  const disk = new Map(Object.entries(start));
  const access: FileAccess = {
    open: async (f) => (disk.has(f.id) ? reader(disk.get(f.id)!) : undefined),
    create: async (f) => {
      const m = memory();
      return { write: m.write, commit: async () => void disk.set(f.id, m.bytes), cancel: () => {} };
    },
    remove: (f) => void disk.delete(f.id),
    freeSpace: () => free,
  };
  return { disk, access };
}
const file = (id: string, size: number, p: Partial<FileItem> = {}): FileItem => ({ id, name: `Café ${id}`, ext: 'docx', size, addedOn: '2027-01-01', ...p });

// Larger than one piece, and full of the markers that zips inside zips contain.
const big = new Uint8Array(2_500_000).map((_, i) => [0x50, 0x4b, 7, 8, 0x50, 0x4b, 3, 4, i & 255][i % 9]);
const small = new Uint8Array([1, 2, 3]);
const data: Data = { ...emptyData, healthOn: true, timer: { subjectId: 's', savedMs: 0, runningSince: 1 }, files: [file('a1', big.length), file('b2', 3), file('c3', 0, { ext: '' }), file('gone', 9)] };
const make = async (d = data) => {
  const out = memory();
  await writeBackup(d, '2027-01-05', out, phone({ a1: big, b2: small, c3: new Uint8Array(0) }).access, () => {});
  return out.bytes;
};
const problem = (p: string) => (e: unknown) => e instanceof BackupError && e.problem === p;

test('a backup restores every byte on a new phone', async () => {
  const zip = await make();
  const b = await inspectBackup(reader(zip));
  assert.equal(b.madeOn, '2027-01-05');
  assert.equal(b.missing, 1);
  assert.equal(b.data.files[0].name, 'Café a1');
  assert.equal(b.data.healthOn, false);
  assert.equal(b.data.timer, undefined);
  const { disk, access } = phone();
  let last = 0;
  await restoreFiles(reader(zip), b, emptyData, access, (n) => (last = n));
  assert.deepEqual([...disk.keys()], ['a1', 'b2', 'c3']);
  assert.ok(Buffer.from(disk.get('a1')!).equals(Buffer.from(big)));
  assert.ok(last > 0.99);
});

test('ordinary zip tools can open it', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'backup-')), 'b.zip');
  writeFileSync(path, await make());
  assert.match(execFileSync('unzip', ['-t', path]).toString(), /No errors/);
});

test('a damaged backup changes nothing', async () => {
  const zip = await make();
  zip[zip.length - 600] ^= 1; // inside the small file or the list
  const mid = zip.indexOf(0x50, 1_000_000);
  zip[mid] ^= 1; // inside the big file
  const old = { ...emptyData, files: [file('mine', 1)] };
  const { disk, access } = phone({ mine: small });
  await assert.rejects(async () => restoreFiles(reader(zip), await inspectBackup(reader(zip)), old, access, () => {}), BackupError);
  assert.deepEqual([...disk.keys()], ['mine']);
});

test('other files are refused', async () => {
  await assert.rejects(inspectBackup(reader(small)), problem('not-backup'));
  await assert.rejects(inspectBackup(reader(new Uint8Array(500))), problem('not-backup'));
  await assert.rejects(inspectBackup(reader((await make()).slice(0, -5))), problem('not-backup'));
  await assert.rejects(inspectBackup(reader(await make({ ...data, version: 2 as 1 }))), problem('newer'));
  await assert.rejects(inspectBackup(reader(await make({ ...emptyData, files: [file('../x', 1)] }))), problem('damaged'));
  await assert.rejects(inspectBackup(reader(await make({ ...emptyData, tasks: null as never }))), problem('damaged'));
});

test('a full phone is noticed before anything is written', async () => {
  const b = await inspectBackup(reader(await make()));
  const { disk, access } = phone({}, 1e6);
  await assert.rejects(restoreFiles(reader(await make()), b, emptyData, access, () => {}), problem('no-space'));
  assert.equal(disk.size, 0);
});
