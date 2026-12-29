import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysLeft, deleteFolder, expired, folderPath, formatSize, freeName, kindOf, pathLabel, restoreFile, searchFiles, splitName, storageUsed, withInside } from '../src/lib/files';
import { Data, emptyData, FileItem } from '../src/lib/model';

const file = (id: string, p: Partial<FileItem> = {}): FileItem => ({ id, name: id, ext: 'pdf', size: 1000, addedOn: '2027-01-01', ...p });
const data: Data = {
  ...emptyData,
  folders: [{ id: 'w', name: 'Work' }, { id: 'i', name: 'Invoices', parentId: 'w' }, { id: 'h', name: 'Home' }],
  files: [file('Plan', { folderId: 'w' }), file('March bill', { folderId: 'i' }), file('Photo', { ext: 'jpg' }), file('Old', { binnedOn: '2027-01-01' })],
};

test('names and types', () => {
  assert.deepEqual(splitName('Plan.v2.PDF'), { base: 'Plan.v2', ext: 'pdf' });
  assert.deepEqual(splitName('README'), { base: 'README', ext: '' });
  assert.deepEqual(splitName('../../evil.sh/x'), { base: '../../evil.sh/x', ext: '' });
  assert.equal(kindOf({ ext: 'docx' }), 'Word');
  assert.equal(kindOf({ ext: '', mime: 'image/avif' }), 'Image');
  assert.equal(kindOf({ ext: 'zip' }), 'Other');
  assert.deepEqual([0, 10, 1536, 1572864, 52428800, 2147483648].map(formatSize), ['0 KB', '1 KB', '2 KB', '1.5 MB', '50 MB', '2 GB']);
});

test('folders nest and survive a broken loop', () => {
  assert.equal(pathLabel(data.folders, 'i'), 'Work / Invoices');
  assert.equal(pathLabel(data.folders, undefined), 'All files');
  assert.deepEqual([...withInside(data.folders, 'w')], ['w', 'i']);
  assert.equal(folderPath([{ id: 'a', name: 'a', parentId: 'b' }, { id: 'b', name: 'b', parentId: 'a' }], 'a').length, 2);
});

test('same name in a folder gets a number', () => {
  assert.equal(freeName(data.files, file('x', { name: 'plan', folderId: 'w' })), 'plan (2)');
  assert.equal(freeName(data.files, file('x', { name: 'Plan', folderId: 'h' })), 'Plan');
  assert.equal(freeName(data.files, data.files[0]), 'Plan');
  assert.equal(freeName(data.files, file('x', { name: 'Old' })), 'Old'); // the other one is in the bin
});

test('search skips the bin', () => {
  assert.deepEqual(searchFiles(data, 'bill mar', 'All').map((f) => f.id), ['March bill']);
  assert.deepEqual(searchFiles(data, '', 'Image').map((f) => f.id), ['Photo']);
  assert.equal(searchFiles(data, 'old', 'All').length, 0);
  assert.equal(storageUsed(data), 4000);
});

test('deleting a folder bins everything inside; restoring lands at the top', () => {
  const d = deleteFolder(data, 'w', '2027-02-01');
  assert.deepEqual(d.folders.map((f) => f.id), ['h']);
  assert.deepEqual(d.files.filter((f) => f.binnedOn === '2027-02-01').map((f) => f.id), ['Plan', 'March bill']);
  assert.equal(d.files.find((f) => f.id === 'Old')!.binnedOn, '2027-01-01');
  const back = restoreFile(d, 'Plan').files.find((f) => f.id === 'Plan')!;
  assert.equal(back.binnedOn, undefined);
  assert.equal(back.folderId, undefined);
});

test('the bin keeps files for 30 days', () => {
  assert.equal(daysLeft('2027-01-01', '2027-01-01'), 30);
  assert.equal(expired(data, '2027-01-30').length, 0);
  assert.deepEqual(expired(data, '2027-01-31').map((f) => f.id), ['Old']);
});
