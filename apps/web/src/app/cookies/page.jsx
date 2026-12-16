import Link from 'next/link';
import { LegalDocument } from '../../features/public-clients/legal';
import { pageMetadata } from '../../features/public-clients/metadata';

export const dynamic = 'force-dynamic';
export function generateMetadata() { return pageMetadata('/cookies'); }

export default function DocumentPage() {
  return (
    <LegalDocument path="/cookies" title="Cookies y almacenamiento local"
      summary="AlPos utiliza el navegador para mantener la sesión abierta y recordar tus preferencias. Aquí puedes revisar qué se guarda y cómo borrarlo.">
      <h2>Acceso al sistema</h2>
      <p>Las cookies <code>__Host-pos-session</code> y <code>__Host-pos-platform-session</code> identifican, respectivamente, la sesión de trabajo y la del operador. En producción se transmiten por HTTPS, quedan fuera del alcance de JavaScript y caducan en un máximo de ocho horas. Cerrar sesión invalida el acceso correspondiente.</p>
      <h2>Preferencias en este dispositivo</h2>
      <p><code>pos-abastos:mode</code> guarda la selección de tema. La demostración puede guardar una paleta en <code>pos-abastos:demo-palette</code>. Si el navegador no admite comunicación directa entre pestañas, <code>pos-business-changed</code> registra una marca de tiempo para avisar del cambio de negocio.</p>
      <p>Estos valores se conservan hasta que se actualizan o borras el almacenamiento del sitio. La versión descrita no integra píxeles de publicidad ni herramientas de analítica de terceros.</p>
      <h2>Instalación en el dispositivo</h2>
      <p>AlPos puede abrirse como una aplicación desde la pantalla de inicio. El navegador registra un componente que muestra un aviso si falla la conexión. Este componente no almacena ventas, sesiones ni recibos en una caché propia. Las operaciones requieren conexión.</p>
      <h2>Cómo cambiar tu elección</h2>
      <p>En los ajustes de privacidad del navegador busca los datos de alposistem.com y elimínalos. Perderás las preferencias locales y tendrás que iniciar sesión de nuevo. Bloquear todas las cookies puede impedir el acceso a Caja. En un equipo compartido, cierra sesión antes de retirarte.</p>
      <p>Si abres WhatsApp desde un enlace, se aplican sus propias condiciones de privacidad. Para consultas sobre los datos del POS revisa la <Link href="/privacidad">política de tratamiento</Link>.</p>
    </LegalDocument>
  );
}
