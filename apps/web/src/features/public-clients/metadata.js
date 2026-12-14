export const homeUrl = 'https://alposistem.com/';
const name = 'AlPos Sistem';
const title = 'AlPos Sistem | Sistema POS para fruver, tiendas y abastos';
const description = 'Vende por peso o unidad, controla inventario y cierra caja con AlPos Sistem, un punto de venta para negocios de líchigo, frutas y verduras, tiendas y otros comercios.';

export const homeMetadata = {
  title,
  description,
  alternates: { canonical: homeUrl },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: name,
    url: homeUrl,
    locale: 'es_CO',
    title,
    description,
  },
  twitter: { card: 'summary', title, description },
};

export const productSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name,
  url: homeUrl,
  inLanguage: 'es-CO',
  mainEntity: {
    '@type': 'WebApplication',
    name,
    url: homeUrl,
    description,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
  },
}).replace(/</g, '\\u003c');
