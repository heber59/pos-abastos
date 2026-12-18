import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './styles.css';
import { AppInstallation } from '../features/pwa/install';
import './themes.css';
import { PaletteSelector } from './palette-selector';
import { ThemeSwitch } from './theme-switch';
import { FullscreenButton } from './acceso/profile';
import { NavbarAccess } from './navbar-access';
import { BusinessSync } from './acceso/business-selection';
import { readNavigationSession } from '../features/access/navigation-session';
import { modeStorageKey, restoreMode } from '../features/appearance/mode';
import { palettes, paletteStorageKey, restorePalette } from '../features/appearance/palette';

// La cabecera consulta cookies incluso en las páginas públicas.
export const dynamic = 'force-dynamic';

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#195733' },
    { media: '(prefers-color-scheme: dark)', color: '#101b15' },
  ],
};

export const metadata = {
  applicationName: 'AlPos Sistem',
  appleWebApp: { capable: true, title: 'AlPos', statusBarStyle: 'default' },
  icons: {
    icon: [{ url: '/alpos-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/alpos-180.png', sizes: '180x180', type: 'image/png' }],
  },
  title: 'AlPos Sistem',
  description: 'Punto de venta y administración del negocio.',
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }) {
  const restoreSavedMode = `(${restoreMode})(${JSON.stringify(modeStorageKey)});`;
  const previewEnabled = !process.env.POS_OPERATIONAL_API_URL && Boolean(process.env.POS_DEMO_API_URL);
  const restoreSavedPalette = previewEnabled
    ? `(${restorePalette})(${JSON.stringify(paletteStorageKey)},${JSON.stringify(Object.keys(palettes))});`
    : '';
  const operational = Boolean(process.env.POS_OPERATIONAL_API_URL);
  const session = await readNavigationSession();

  return (
    <html lang="es-CO" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreSavedMode + restoreSavedPalette }} />
      </head>
      <body>
        <header className="site-header">
          <div className="header-content">
            <a className="brand" href="/" aria-label="AlPos Sistem, inicio">AlPos Sistem</a>
            <div className="appearance-controls">
              {previewEnabled && <PaletteSelector />}
              {session?.scope === 'staff' && <BusinessSync />}
              {operational && <NavbarAccess scope={session?.scope} />}
              <ThemeSwitch />
              {session?.scope === 'staff' && <FullscreenButton />}
            </div>
          </div>
        </header>
        <AppInstallation>{children}</AppInstallation>
      </body>
    </html>
  );
}
