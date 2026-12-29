// A small zip writer and reader for backups. Files are stored as they are, in
// pieces, so a large backup never has to fit in memory. Exact sizes and a
// checksum are kept for every file, and both are checked when restoring.

export type Reader = { size: number; read: (offset: number, length: number) => Promise<Uint8Array>; close: () => void };
/** `write` adds at the end; `patch` overwrites bytes written earlier. */
export type Writer = { write: (b: Uint8Array) => Promise<void>; patch: (offset: number, b: Uint8Array) => Promise<void> };
export type ZipEntry = { name: string; size: number; crc: number; offset: number };

const PIECE = 1024 * 1024;
export const MAX_ZIP = 0xffffffff - 64 * 1024 * 1024;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(b: Uint8Array, start = 0) {
  let c = ~start;
  for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

function bytes(size: number, fields: [at: number, width: 2 | 4, value: number][], name?: string) {
  const out = new Uint8Array(size + (name?.length ?? 0));
  const view = new DataView(out.buffer);
  for (const [at, width, value] of fields) width === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
  if (name) for (let i = 0; i < name.length; i++) out[size + i] = name.charCodeAt(i);
  return out;
}

/** Plain-text names only, which is all a backup uses. */
export class ZipWriter {
  private at = 0;
  private entries: ZipEntry[] = [];
  constructor(private out: Writer) {}

  private async put(b: Uint8Array) {
    await this.out.write(b);
    this.at += b.length;
  }

  async add(name: string, from: Pick<Reader, 'size' | 'read'>, onPiece?: (n: number) => void) {
    const offset = this.at;
    await this.put(bytes(30, [[0, 4, 0x04034b50], [4, 2, 20], [12, 2, 0x21], [18, 4, from.size], [22, 4, from.size], [26, 2, name.length]], name));
    let crc = 0;
    for (let done = 0; done < from.size; ) {
      const piece = await from.read(done, Math.min(PIECE, from.size - done));
      if (!piece.length) throw new Error(`${name} ended early`);
      crc = crc32(piece, crc);
      await this.put(piece);
      done += piece.length;
      onPiece?.(piece.length);
    }
    await this.out.patch(offset + 14, bytes(4, [[0, 4, crc]]));
    this.entries.push({ name, size: from.size, crc, offset });
  }

  async finish() {
    const start = this.at;
    for (const e of this.entries)
      await this.put(bytes(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [14, 2, 0x21], [16, 4, e.crc], [20, 4, e.size], [24, 4, e.size], [28, 2, e.name.length], [42, 4, e.offset]], e.name));
    const n = this.entries.length;
    await this.put(bytes(22, [[0, 4, 0x06054b50], [8, 2, n], [10, 2, n], [12, 4, this.at - start], [16, 4, start]]));
  }
}

const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The files listed in a zip. Throws when it is not one this app can read. */
export async function readZip(r: Reader): Promise<ZipEntry[]> {
  if (r.size < 22) throw new Error('Too short');
  const end = viewOf(await r.read(r.size - 22, 22));
  if (end.byteLength < 22 || end.getUint32(0, true) !== 0x06054b50) throw new Error('Not a stored zip');
  const count = end.getUint16(10, true);
  const length = end.getUint32(12, true);
  const start = end.getUint32(16, true);
  if (start + length + 22 !== r.size) throw new Error('Wrong length');
  const list = await r.read(start, length);
  const view = viewOf(list);
  const entries: ZipEntry[] = [];
  for (let i = 0, p = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50 || view.getUint16(p + 10, true) !== 0) throw new Error('Unknown entry');
    const nameLength = view.getUint16(p + 28, true);
    entries.push({
      name: String.fromCharCode(...list.subarray(p + 46, p + 46 + nameLength)),
      size: view.getUint32(p + 24, true),
      crc: view.getUint32(p + 16, true),
      offset: view.getUint32(p + 42, true),
    });
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return entries;
}

/** Hands over a file piece by piece, then throws if its checksum is wrong. */
export async function readEntry(r: Reader, e: ZipEntry, onPiece: (b: Uint8Array) => Promise<void>) {
  const head = viewOf(await r.read(e.offset, 30));
  if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw new Error('Damaged entry');
  const start = e.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  let crc = 0;
  for (let done = 0; done < e.size; ) {
    const piece = await r.read(start + done, Math.min(PIECE, e.size - done));
    if (!piece.length) throw new Error('Damaged entry');
    crc = crc32(piece, crc);
    await onPiece(piece);
    done += piece.length;
  }
  if (crc !== e.crc) throw new Error('Damaged entry');
}
