export const homeUrl = 'https://alposistem.com/';
export const name = 'AlPos Sistem';
const aliases = ['AlPos', 'Alposistem'];
export const publicPages = {
  '/': ['AlPos Sistem | Sistema POS para fruver y tiendas en Colombia',
    'Con AlPos vende por peso o unidad, controla inventario, registra abonos e imprime recibos. Sistema POS para frutas, verduras, tiendas y minimercados en Colombia.'],
  '/sistema-pos': ['AlPos para tu negocio | Ventas, inventario y cartera',
    'Conoce cómo usar AlPos Sistem en una frutería, un puesto de líchigo o una tienda. Ejemplos de ventas por kilo, compras a crédito y traslados desde bodega.'],
  '/privacidad': ['Política de tratamiento de datos personales | AlPos Sistem',
    'Qué información trata AlPos, para qué la utiliza y cómo ejercer tus derechos en Colombia.'],
  '/derechos': ['Consultas y reclamos de datos personales | AlPos Sistem',
    'Cómo consultar, actualizar, corregir o solicitar la eliminación de tus datos personales en AlPos Sistem.'],
  '/cookies': ['Cookies y almacenamiento local | AlPos Sistem',
    'Qué guarda AlPos en tu navegador para iniciar sesión, cambiar de negocio y recordar tu tema.'],
  '/terminos': ['Términos de uso | AlPos Sistem',
    'Condiciones de uso del sistema POS, responsabilidades del comercio, comprobantes y canales de atención.'],
};

export function legalReady() {
  return Boolean(process.env.POS_LEGAL_ADDRESS?.trim() && process.env.POS_LEGAL_EFFECTIVE_DATE?.trim());
}

export function listedInSearch(path) {
  return path === '/' || path === '/sistema-pos' || (Object.hasOwn(publicPages, path) && legalReady());
}

export function pageMetadata(path) {
  const [title, description] = publicPages[path];
  const url = new URL(path, homeUrl).href;
  return {
    title, description, alternates: { canonical: url },
    robots: { index: listedInSearch(path), follow: true },
    openGraph: { type: 'website', siteName: name, url, locale: 'es_CO', title, description },
    twitter: { card: 'summary', title, description },
  };
}

export const homeMetadata = pageMetadata('/');
export const productSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': homeUrl + '#sitio',
  name, alternateName: aliases, url: homeUrl, inLanguage: 'es-CO',
  mainEntity: {
    '@type': 'WebApplication',
    '@id': homeUrl + '#alpos',
    name, alternateName: aliases, url: homeUrl, description: homeMetadata.description,
    applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
    inLanguage: 'es-CO', availableOnDevice: ['Tablet', 'Computer'],
    featureList: ['Ventas por peso y unidad', 'Inventario', 'Cartera de proveedores', 'Recibos de venta'],
  },
}).replace(/</g, '\\u003c');
