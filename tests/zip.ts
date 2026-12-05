import { Buffer } from 'node:buffer';

export interface ParsedZipEntry {
  name: string;
  data: Buffer;
  method: number;
  crc: number;
}

/**
 * Reads the store-only ZIP produced by apps/web/lib/zip.ts. This intentionally
 * supports only the archive format the application writes, so a malformed
 * archive fails loudly instead of being silently accepted by the test.
 */
export function readZipEntries(zip: Buffer): Map<string, ParsedZipEntry> {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0 || eocd + 22 > zip.length) throw new Error('ZIP end-of-central-directory not found.');

  const count = zip.readUInt16LE(eocd + 10);
  const centralSize = zip.readUInt32LE(eocd + 12);
  const centralOffset = zip.readUInt32LE(eocd + 16);
  if (centralOffset + centralSize > zip.length) throw new Error('ZIP central directory is out of bounds.');

  const entries = new Map<string, ParsedZipEntry>();
  let cursor = centralOffset;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > zip.length) throw new Error('ZIP central directory entry is truncated.');
    if (zip.readUInt32LE(cursor) !== 0x02014b50) throw new Error('Invalid ZIP central directory signature.');

    const method = zip.readUInt16LE(cursor + 10);
    const crc = zip.readUInt32LE(cursor + 16);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const uncompressedSize = zip.readUInt32LE(cursor + 24);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);

    if (method !== 0) throw new Error('Test reader only supports stored ZIP entries.');
    if (compressedSize !== uncompressedSize) throw new Error('Stored ZIP entry has mismatched sizes.');
    if (cursor + 46 + nameLength > zip.length) throw new Error('ZIP entry name is truncated.');
    if (localOffset + 30 > zip.length) throw new Error('ZIP local header is out of bounds.');
    if (zip.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('Invalid ZIP local header signature.');

    const name = zip.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    if (dataStart + compressedSize > zip.length) throw new Error('ZIP entry data is out of bounds.');
    if (entries.has(name)) throw new Error(`Duplicate ZIP entry: ${name}`);

    entries.set(name, {
      name,
      data: zip.subarray(dataStart, dataStart + compressedSize),
      method,
      crc,
    });
    cursor += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}
