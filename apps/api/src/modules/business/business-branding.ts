export type BusinessPalette = 'neutral' | 'mercado' | 'cielo' | 'startup';

export type BusinessBrandingInput = {
  readonly name: string;
  readonly logoReference?: string | null;
  readonly palette?: BusinessPalette;
};

export type BusinessBranding = {
  readonly name: string;
  readonly logoReference: string | null;
  readonly palette: BusinessPalette;
};

export function createBusinessBranding(input: BusinessBrandingInput): BusinessBranding {
  if (typeof input.name !== 'string' || input.name.trim().length === 0) {
    throw new RangeError('El nombre del negocio es obligatorio');
  }
  const logoReference = input.logoReference ?? null;
  if (logoReference !== null && (typeof logoReference !== 'string' || !logoReference.trim())) {
    throw new RangeError('La referencia del logo debe ser texto no vacío');
  }
  const { palette = 'neutral' } = input;
  if (palette !== 'neutral' && palette !== 'mercado' && palette !== 'cielo' && palette !== 'startup') {
    throw new RangeError('La paleta del negocio no es válida');
  }
  return Object.freeze({ name: input.name.trim(), logoReference, palette });
}
