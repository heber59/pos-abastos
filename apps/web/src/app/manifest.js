export default function manifest() {
  return {
    id: '/',
    name: 'AlPos Sistem',
    short_name: 'AlPos',
    description: 'Punto de venta, inventario y cartera de tu negocio.',
    lang: 'es-CO',
    start_url: '/acceso',
    scope: '/',
    display: 'standalone',
    background_color: '#edf5ee',
    theme_color: '#195733',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/alpos-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/alpos-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/alpos-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
