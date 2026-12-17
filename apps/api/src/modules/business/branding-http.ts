import { readProductImage } from '../catalog/product-image';
import { fields, text } from '../cashier/cashier-http';
import { createBusinessBranding, type BusinessPalette } from './business-branding';
import type { StoredBusinessBranding } from './postgres-business-branding-repository';

export function brandingResponse(stored: StoredBusinessBranding | null) {
  return stored ? { ...stored.branding, revision: stored.revision }
    : { name: '', palette: 'neutral', logoReference: null, revision: 0 };
}

export function brandingRequest(body: unknown) {
  const { name, palette, logoReference, revision } = fields(body, ['name', 'palette', 'logoReference', 'revision']);
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0 || revision >= 2147483647) {
    throw new RangeError('La revisión no es válida');
  }
  if (text(name).trim().length > 128) throw new RangeError('La marca admite hasta 128 caracteres');
  if (logoReference !== null) {
    if (typeof logoReference !== 'string') throw new RangeError('Indica un logo o null');
    const prefix = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(logoReference);
    if (!prefix) throw new RangeError('El logo debe ser JPEG, PNG o WebP');
    readProductImage(prefix[1], logoReference.slice(prefix[0].length));
  }
  const branding = createBusinessBranding({
    name: text(name), palette: text(palette) as BusinessPalette, logoReference,
  });
  return { revision, branding };
}
