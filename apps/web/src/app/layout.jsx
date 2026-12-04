import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './styles.css';
import './themes.css';
import { PaletteSelector } from './palette-selector';
import { ThemeSwitch } from './theme-switch';
import { NavbarAccess } from './navbar-access';
import { readStaffSession, sessionCookie } from '../features/access/server';
import { readPlatformSession } from '../features/platform/server';
import { modeStorageKey, restoreMode } from '../features/appearance/mode';
import { palettes, paletteStorageKey, restorePalette } from '../features/appearance/palette';

export const metadata = {
  title: 'AlPos Sistem',
  description: 'Punto de venta y administración del negocio.',
};

export default async function RootLayout({ children }) {
  const restoreSavedMode = `(${restoreMode})(${JSON.stringify(modeStorageKey)});`;
  const previewEnabled = !process.env.POS_OPERATIONAL_API_URL && Boolean(process.env.POS_DEMO_API_URL);
  const restoreSavedPalette = previewEnabled
    ? `(${restorePalette})(${JSON.stringify(paletteStorageKey)},${JSON.stringify(Object.keys(palettes))});`
    : '';
  const operational = Boolean(process.env.POS_OPERATIONAL_API_URL);
  const [staff, platform] = operational ? await Promise.all([
    sessionCookie().then(({ token }) => readStaffSession(token)),
    readPlatformSession(),
  ]) : [];
  const scope = platform?.kind === 'active' ? 'platform' : staff?.kind === 'active' ? 'staff' : null;

  return (
    <html lang="es-CO" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreSavedMode + restoreSavedPalette }} />
      </head>
      <body>
        <header className="site-header">
          <div className="header-content">
            <span className="brand">AlPos Sistem</span>
            <div className="appearance-controls">
              {previewEnabled && <PaletteSelector />}
              {operational && <NavbarAccess scope={scope} />}
              <ThemeSwitch />
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
