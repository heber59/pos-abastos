export type ProductImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export type ProductImage = {
  readonly contentType: ProductImageType;
  readonly data: Buffer;
};

const png = Buffer.from('89504e470d0a1a0a', 'hex');
const jpegStart = Buffer.from('ffd8ff', 'hex');
const jpegEnd = Buffer.from('ffd9', 'hex');

export function readProductImage(contentType: string, data: unknown, limitKiB: 64 | 128 = 128): ProductImage {
  const maxBytes = limitKiB * 1024;
  const maxBase64Length = 4 * Math.ceil(maxBytes / 3);
  if (contentType !== 'image/jpeg' && contentType !== 'image/png' && contentType !== 'image/webp') {
    throw new RangeError('El formato de imagen debe ser JPEG, PNG o WebP');
  }
  if (typeof data !== 'string' || data.length === 0 || data.length > maxBase64Length) {
    throw new RangeError(`Envía una imagen en base64 de hasta ${limitKiB} KiB`);
  }
  const binary = Buffer.from(data, 'base64');
  if (binary.length === 0 || binary.length > maxBytes || binary.toString('base64') !== data) {
    throw new RangeError(`Envía una imagen en base64 válido de hasta ${limitKiB} KiB`);
  }
  if (!matchesSignature(contentType, binary)) {
    throw new RangeError('El contenido no coincide con el formato de imagen indicado');
  }
  return { contentType, data: binary };
}

function matchesSignature(contentType: ProductImageType, data: Buffer): boolean {
  switch (contentType) {
    case 'image/jpeg':
      return data.length > 5 && data.subarray(0, 3).equals(jpegStart) && data.subarray(-2).equals(jpegEnd);
    case 'image/png':
      return data.length > 24 && data.subarray(0, 8).equals(png) && data.toString('latin1', 12, 16) === 'IHDR';
    case 'image/webp':
      return data.length >= 20 && data.toString('latin1', 0, 4) === 'RIFF'
        && data.toString('latin1', 8, 12) === 'WEBP' && data.readUInt32LE(4) === data.length - 8
        && ['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('latin1', 12, 16));
  }
}
