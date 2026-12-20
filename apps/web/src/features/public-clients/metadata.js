export const homeUrl = 'https://alposistem.com/';
export const name = 'AlPos Sistem';
const aliases = ['AlPos', 'Alposistem'];
export const positioning = 'AlPos Sistem — Sistema POS para fruver, plazas de mercado y tiendas de barrio en Colombia.';
export const monthly = 69900;
export const setup = 599900;
export const pesos = value => '$' + new Intl.NumberFormat('es-CO').format(value);
export const publicPages = {
  '/': [positioning,
    'Con AlPos vende por peso o unidad, controla inventario, registra abonos e imprime recibos. Sistema POS para frutas, verduras, tiendas y minimercados en Colombia.'],
  '/sistema-pos': ['AlPos para tu negocio | Ventas, inventario y cartera',
    'Conoce cómo usar AlPos Sistem en una frutería, un puesto de líchigo o una tienda. Ejemplos de ventas por kilo, compras a crédito y traslados desde bodega.'],
  '/pos-para-fruver': ['Sistema POS para fruver en Colombia | AlPos Sistem',
    'Evalúa AlPos para tu fruver. Controla kilos recibidos, mermas, ventas fiadas y ganancias por producto desde tu punto de venta.'],
  '/ventas-por-kilo': ['Aplicación para vender por kilos y unidades | AlPos Sistem',
    'Cobra productos por peso y por unidad en una sola venta. Mira cómo quedan el recibo y las existencias al vender tomate y aguacate.'],
  '/precios': ['Precios de AlPos Sistem en Colombia | Mensualidad y asesoría',
    `AlPos cuesta ${pesos(monthly)} COP al mes. La asesoría opcional incluye visita y configuración de inventario, clientes y proveedores por ${pesos(setup)} COP una sola vez.`],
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
  return ['/', '/sistema-pos', '/pos-para-fruver', '/ventas-por-kilo', '/precios'].includes(path)
    || (Object.hasOwn(publicPages, path) && legalReady());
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
export const seller = {
  '@type': 'Organization', '@id': homeUrl + '#organizacion', name, url: homeUrl,
  logo: homeUrl + 'alpos-192.png', email: 'hsan@alposistem.com',
};
const subscription = {
  '@type': 'Offer', name: 'Mensualidad de AlPos Sistem', priceCurrency: 'COP',
  price: monthly, url: homeUrl + 'precios', seller,
  priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: 'COP', price: monthly, billingDuration: 'P1M' },
};
export const pricingSchema = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'OfferCatalog', name: 'Precios de AlPos Sistem',
  itemListElement: [
    { ...subscription, itemOffered: { '@type': 'WebApplication', '@id': homeUrl + '#alpos', name } },
    { '@type': 'Offer', name: 'Asesoría presencial opcional · Pago único', price: setup,
      priceCurrency: 'COP', url: homeUrl + 'precios#asesoria', seller,
      itemOffered: { '@type': 'Service', name: 'Visita y configuración inicial de AlPos' } },
  ],
}).replace(/</g, '\\u003c');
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
    inLanguage: 'es-CO', availableOnDevice: ['Mobile', 'Tablet', 'Computer'],
    offers: subscription, publisher: seller,
    featureList: ['Ventas por peso y unidad', 'Inventario', 'Cartera de proveedores', 'Recibos de venta'],
  },
}).replace(/</g, '\\u003c');
