import { BadRequestException } from '@nestjs/common';

const prefix = 'data:image/jpeg;base64,';
const limit = 55 * 1024;

export function decodeProfilePhoto(value: unknown): Buffer {
  const invalid = new BadRequestException('Usa una foto JPEG de hasta 256 × 256 píxeles y 55 KB');
  if (typeof value !== 'string' || !value.startsWith(prefix)
    || value.length > prefix.length + 4 * Math.ceil(limit / 3)) throw invalid;
  const encoded = value.slice(prefix.length);
  const data = Buffer.from(encoded, 'base64');
  if (data.length > limit || data.toString('base64') !== encoded
    || data[0] !== 0xff || data[1] !== 0xd8) throw invalid;

  // Inspect JPEG segments and scan boundaries without decompressing user data.
  let frame = false, quantization = false, huffman = false, scan = false;
  let i = 2;
  while (i < data.length) {
    if (data[i++] !== 0xff) throw invalid;
    while (data[i] === 0xff) i++;
    const marker = data[i++];
    if (marker === 0xd9 && scan && i === data.length) return data;
    if (i + 2 > data.length) throw invalid;
    const size = data.readUInt16BE(i);
    if (size < 2 || i + size > data.length) throw invalid;
    if (marker === 0xc0 || marker === 0xc2) {
      if (frame || size < 11 || data[i + 2] !== 8 || size !== 8 + 3 * data[i + 7]) throw invalid;
      const height = data.readUInt16BE(i + 3), width = data.readUInt16BE(i + 5);
      if (!width || !height || width > 256 || height > 256) throw invalid;
      frame = true;
    } else if (marker === 0xdb && size >= 67) quantization = true;
    else if (marker === 0xc4 && size >= 20) huffman = true;
    else if (marker === 0xda) {
      if (!frame || !quantization || !huffman || size < 8 || size !== 6 + 2 * data[i + 2]) throw invalid;
      i += size;
      const start = i;
      while (i < data.length) {
        if (data[i] !== 0xff) i++;
        else if (data[i + 1] === 0 || (data[i + 1] >= 0xd0 && data[i + 1] <= 0xd7)) i += 2;
        else break;
      }
      if (i === start) throw invalid;
      scan = true;
      continue;
    } else if (!(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe && marker !== 0xdd) throw invalid;
    i += size;
  }
  throw invalid;
}
