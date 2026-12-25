/**
 * Whether a picture is what its name says, and carries nothing but the picture. What a camera or program
 * writes along with it, such as the place it was taken, is refused and not removed: the file that was
 * approved must be the file that is published. Colour profiles are refused too: text fits into them, and sRGB needs none. The parts that are allowed are listed, all others fail.
 */
export interface Size { width: number; height: number }

const ascii = (bytes: Buffer, from: number, to: number) => bytes.toString('latin1', from, to);
const extra = (name: string) => new Error(`carries something besides the picture (${name.replace(/[^\w .]/g, '?')}). Export it again without metadata`);

const webp = (bytes: Buffer): Size => {
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 12) !== 'WEBP') throw new Error('is not a WebP picture');
  if (bytes.readUInt32LE(4) + 8 !== bytes.length) throw new Error('has something after its end, or is cut off');
  let size: Size | undefined;
  // What is written on the outside may not be what is inside, so the larger counts
  const grow = (width: number, height: number) => { size = { width: Math.max(size?.width ?? 0, width), height: Math.max(size?.height ?? 0, height) }; };
  let picture = false;
  for (let at = 12; at < bytes.length;) {
    const name = ascii(bytes, at, at + 4), length = bytes.readUInt32LE(at + 4), data = at + 8;
    if (data + length > bytes.length) throw new Error('is cut off');
    if (name === 'VP8 ') { picture = true; grow(bytes.readUInt16LE(data + 6) & 0x3fff, bytes.readUInt16LE(data + 8) & 0x3fff); }
    else if (name === 'VP8L') { const bits = bytes.readUInt32LE(data + 1); picture = true; grow((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1); }
    else if (name === 'VP8X') grow(bytes.readUIntLE(data + 4, 3) + 1, bytes.readUIntLE(data + 7, 3) + 1);
    else if (name !== 'ALPH') throw extra(name);
    at = data + length + (length % 2);
  }
  if (!size || !picture) throw new Error('has no picture in it');
  return size;
};

const png = (bytes: Buffer): Size => {
  if (!bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) || ascii(bytes, 12, 16) !== 'IHDR') throw new Error('is not a PNG picture');
  const known = ['IHDR', 'PLTE', 'IDAT', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'bKGD', 'pHYs', 'cICP', 'IEND'];
  let picture = false;
  for (let at = 8; ;) {
    const length = bytes.readUInt32BE(at), name = ascii(bytes, at + 4, at + 8);
    if (!known.includes(name)) throw extra(name);
    picture ||= name === 'IDAT';
    at += length + 12;
    if (at > bytes.length) throw new Error('is cut off');
    if (name === 'IEND') { if (at !== bytes.length) throw new Error('has something after its end'); break; }
  }
  if (!picture) throw new Error('has no picture in it');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

const jpg = (bytes: Buffer): Size => {
  if (bytes.readUInt16BE(0) !== 0xffd8) throw new Error('is not a JPEG picture');
  let size: Size | undefined;
  for (let at = 2; ;) {
    if (bytes[at] !== 0xff) throw new Error('is damaged');
    const mark = bytes[at + 1];
    if (mark === 0xd9) { if (at + 2 !== bytes.length) throw new Error('has something after its end'); break; }
    const length = bytes.readUInt16BE(at + 2), data = at + 4;
    if (length < 2 || at + 2 + length > bytes.length) throw new Error('is cut off');
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) size ??= { height: bytes.readUInt16BE(data + 1), width: bytes.readUInt16BE(data + 3) };
    else if (mark === 0xe0) { if (ascii(bytes, data, data + 5) !== 'JFIF\0' || length !== 16) throw extra('APP0'); }
    else if (mark === 0xee) { if (ascii(bytes, data, data + 5) !== 'Adobe' || length !== 14) throw extra('APP14'); }
    else if (![0xc4, 0xdb, 0xdd, 0xda].includes(mark)) throw extra(mark === 0xe1 ? 'EXIF or XMP' : mark === 0xe2 ? 'a colour profile' : mark === 0xfe ? 'a comment' : `part ${mark.toString(16)}`);
    at += 2 + length;
    // The picture itself, up to the next part
    if (mark === 0xda) while (at < bytes.length && !(bytes[at] === 0xff && bytes[at + 1] !== 0 && !(bytes[at + 1] >= 0xd0 && bytes[at + 1] <= 0xd7))) at++;
  }
  if (!size) throw new Error('has no picture in it');
  return size;
};

const kinds = { webp, png, jpg };
export const inspect = (name: string, bytes: Buffer): Size => {
  let size: Size;
  try { size = kinds[name.split('.').at(-1) as keyof typeof kinds](bytes); } catch (error) { throw error instanceof RangeError ? new Error('is cut off') : error; }
  if (!size.width || !size.height || size.width > 6000 || size.height > 6000) throw new Error(`measures ${size.width} by ${size.height}. Each side may have 1 to 6000 pixels`);
  return size;
};
