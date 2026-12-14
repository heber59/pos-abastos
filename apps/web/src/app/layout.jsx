import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './styles.css';
import './themes.css';
import { PaletteSelector } from './palette-selector';
import { ThemeSwitch } from './theme-switch';
import { NavbarAccess } from './navbar-access';
import { BusinessSwitcher } from './acceso/business-switcher';
import { BusinessSync } from './acceso/business-selection';
import { readNavigationSession } from '../features/access/navigation-session';
import { modeStorageKey, restoreMode } from '../features/appearance/mode';
import { palettes, paletteStorageKey, restorePalette } from '../features/appearance/palette';

export const metadata = {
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
              {session?.scope === 'staff' && <><BusinessSync /><BusinessSwitcher /></>}
              {operational && <NavbarAccess scope={session?.scope} />}
              <ThemeSwitch />
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
