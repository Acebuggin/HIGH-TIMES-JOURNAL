import { Buffer } from 'node:buffer';

/**
 * Minimal, dependency-free ZIP writer for portable customer exports.
 *
 * Entries are stored (method 0) rather than compressed: screenshot files are
 * already compressed and the JSON manifest is small. Sizes and CRCs are known
 * before each local header, so no data descriptors are needed. The writer is
 * streamed one entry at a time; it never holds a whole archive in memory.
 *
 * ZIP32 limits are enforced explicitly (65,535 entries, 4 GiB archive). The
 * customer storage allowance is 2 GiB, so a normal export stays well inside.
 */

export interface ZipEntry {
  name: string;
  data: Buffer;
}

interface CentralEntry {
  name: Buffer;
  crc: number;
  size: number;
  offset: number;
  time: number;
  date: number;
}

const LOCAL_FILE_HEADER = 0x04034b50;
const CENTRAL_DIRECTORY_HEADER = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const MAX_UINT32 = 0xffffffff;
const MAX_ENTRIES = 0xffff;
const UTF8_FLAG = 0x0800;
const STORE_METHOD = 0;

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC_TABLE[index] = value >>> 0;
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index += 1) {
    crc = CRC_TABLE[(crc ^ data[index]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = date.getUTCSeconds();
  return {
    time: (hours << 11) | (minutes << 5) | Math.floor(seconds / 2),
    date: ((year - 1980) << 9) | (month << 5) | day,
  };
}

function safeName(name: string): Buffer {
  const segments = name.split('/');
  if (
    !name ||
    name.length > 0xffff ||
    name.startsWith('/') ||
    name.includes('\\') ||
    segments.some((segment) => !segment || segment === '.' || segment === '..')
  ) {
    throw new Error('Archive entry has an unsafe path.');
  }
  return Buffer.from(name, 'utf8');
}

export async function* zipEntries(
  entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>
): AsyncGenerator<Uint8Array> {
  const { time, date } = dosDateTime(new Date());
  const central: CentralEntry[] = [];
  let offset = 0;

  for await (const entry of entries) {
    if (central.length >= MAX_ENTRIES) {
      throw new Error('Export exceeds the ZIP entry limit. Contact support.');
    }
    const name = safeName(entry.name);
    const size = entry.data.byteLength;
    if (size > MAX_UINT32) {
      throw new Error('A screenshot is too large for the portable archive. Contact support.');
    }
    if (offset + 30 + name.length + size > MAX_UINT32) {
      throw new Error('Export exceeds the 4 GiB ZIP limit. Contact support.');
    }

    const crc = crc32(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL_FILE_HEADER, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(STORE_METHOD, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    yield local;
    yield name;
    yield entry.data;

    central.push({ name, crc, size, offset, time, date });
    offset += 30 + name.length + size;
  }

  const centralStart = offset;
  for (const entry of central) {
    const header = Buffer.alloc(46);
    header.writeUInt32LE(CENTRAL_DIRECTORY_HEADER, 0);
    header.writeUInt16LE(20, 4); // version made by (MS-DOS, 2.0)
    header.writeUInt16LE(20, 6); // version needed
    header.writeUInt16LE(UTF8_FLAG, 8);
    header.writeUInt16LE(STORE_METHOD, 10);
    header.writeUInt16LE(entry.time, 12);
    header.writeUInt16LE(entry.date, 14);
    header.writeUInt32LE(entry.crc, 16);
    header.writeUInt32LE(entry.size, 20);
    header.writeUInt32LE(entry.size, 24);
    header.writeUInt16LE(entry.name.length, 28);
    header.writeUInt16LE(0, 30); // extra field
    header.writeUInt16LE(0, 32); // comment
    header.writeUInt16LE(0, 34); // disk number
    header.writeUInt16LE(0, 36); // internal attributes
    header.writeUInt32LE(0, 38); // external attributes
    header.writeUInt32LE(entry.offset, 42);

    yield header;
    yield entry.name;
    offset += 46 + entry.name.length;
  }

  if (offset > MAX_UINT32 || centralStart > MAX_UINT32) {
    throw new Error('Export exceeds the 4 GiB ZIP limit. Contact support.');
  }

  const end = Buffer.alloc(22);
  end.writeUInt32LE(END_OF_CENTRAL_DIRECTORY, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(central.length, 8);
  end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(offset - centralStart, 12);
  end.writeUInt32LE(centralStart, 16);
  end.writeUInt16LE(0, 20);
  yield end;
}

/** Wraps the async ZIP generator as a web ReadableStream for NextResponse. */
export function zipStream(
  entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>
): ReadableStream<Uint8Array> {
  const iterator = zipEntries(entries)[Symbol.asyncIterator]();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await iterator.next();
        if (next.done) controller.close();
        else controller.enqueue(next.value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return?.(undefined);
    },
  });
}
