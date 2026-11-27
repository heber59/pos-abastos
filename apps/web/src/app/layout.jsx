import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './styles.css';
import { ThemeSwitch } from './theme-switch';
import { modeStorageKey, restoreMode } from '../features/appearance/mode';

export const metadata = {
  title: 'POS Abastos',
  description: 'Punto de venta y administración del negocio.',
};

export default function RootLayout({ children }) {
  const restoreSavedMode = `(${restoreMode})(${JSON.stringify(modeStorageKey)});`;

  return (
    <html lang="es-CO" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreSavedMode }} />
      </head>
      <body>
        <header className="site-header">
          <div className="header-content">
            <span className="brand">POS Abastos</span>
            <ThemeSwitch />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
