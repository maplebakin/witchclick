// Small ZIP writer for a bounded set of locally rendered PDFs.
// Stored entries avoid a dependency and preserve already-compressed PDF data.
const table = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function createCompanionZip(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > 8) throw new Error('Invalid worksheet archive.');
  const chunks = [], directory = [], names = new Set();
  let offset = 0;
  for (const file of files) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.pdf$/.test(file.name) || names.has(file.name)) {
      throw new Error('Invalid or duplicate worksheet filename.');
    }
    names.add(file.name);
    const name = Buffer.from(file.name, 'utf8');
    const data = Buffer.from(file.data);
    if (data.length > 16 * 1024 * 1024 || data.subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('Invalid or oversized rendered PDF.');
    }
    const crc = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(33, 12); // Fixed DOS date: 1980-01-01.
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(33, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    chunks.push(header, name, data);
    directory.push(central, name);
    offset += header.length + name.length + data.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, index, end]);
}
