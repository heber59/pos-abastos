import { InstallButton } from '../features/pwa/install';
import Image from 'next/image';
import market from '../features/public-clients/mercado.webp';
import './market.css';
import Link from 'next/link';
import { readNavigationSession } from '../features/access/navigation-session';
import { ClientWheel } from '../features/public-clients/client-wheel';
import { publicClients } from '../features/public-clients/public-clients';
import { LegalLinks, WhatsAppLinks } from '../features/public-clients/legal';
import { homeMetadata, productSchema } from '../features/public-clients/metadata';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  if (!process.env.POS_OPERATIONAL_API_URL && process.env.POS_DEMO_API_URL) {
    return { title: 'Demostración local · AlPos Sistem' };
  }
  const verification = process.env.POS_GOOGLE_SITE_VERIFICATION?.trim();
  return verification && /^[A-Za-z0-9_-]+$/.test(verification)
    ? { ...homeMetadata, verification: { google: verification } }
    : homeMetadata;
}

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' });
const estados = { partial: 'Pago parcial', paid: 'Pagada', unpaid: 'Pendiente' };

function formatCop(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? pesos.format(amount) : value;
}

async function loadDemo() {
  try {
    const url = new URL('/demo/resumen', process.env.POS_DEMO_API_URL);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') return null;

    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) return await response.json();
  } catch {
    return null;
  }
  return null;
}

function DemoCard({ title, value, children }) {
  return (
    <article className="demo-card">
      <h2>{title}</h2>
      <p className="demo-value">{value}</p>
      <p className="demo-detail">{children}</p>
    </article>
  );
}

export default async function Home() {
  const session = await readNavigationSession();

  if (!process.env.POS_OPERATIONAL_API_URL && process.env.POS_DEMO_API_URL) {
    const demo = await loadDemo();
    return (
      <main className="page-content">
        <section className="welcome-card" aria-labelledby="welcome-title">
          <p>Demostración local · Datos de ejemplo</p>
          <h1 id="welcome-title">Así se conecta POS Abastos</h1>
          <p>Este recorrido muestra un producto, una compra, un cliente y un medio de pago calculados por la API.</p>
          <p className="demo-link"><Link href="/catalogo">Abrir catálogo de productos</Link></p>
        </section>
        {demo ? (
          <section className="demo-grid" aria-label="Resumen de la demostración">
            <DemoCard title="Catálogo" value={demo.producto.nombre}>
              {demo.producto.formato} · {demo.producto.cantidadBase} {demo.producto.unidad}
            </DemoCard>
            <DemoCard title="Compra" value={formatCop(demo.compra.total)}>
              Saldo {formatCop(demo.compra.saldo)} · {estados[demo.compra.estado] ?? demo.compra.estado}
            </DemoCard>
            <DemoCard title="Cliente" value={demo.cliente.nombre}>
              Ficha de ejemplo
            </DemoCard>
            <DemoCard title="Medio de pago" value={demo.pago.nombre}>
              Configuración del negocio de ejemplo
            </DemoCard>
          </section>
        ) : (
          <p className="demo-notice" role="status">
            El resumen no está disponible. Inicia la API local en modo demo y vuelve a cargar esta página.
          </p>
        )}
      </main>
    );
  }

  return (
    <main className="page-content market">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productSchema }} />
      {session && (
        <p style={{ paddingBottom: '1.5rem' }}>
          <Link href={session.home} className="mode-button action-link">
            {session.scope === 'platform' ? 'Volver a plataforma' : 'Volver a mi negocio'}
          </Link>
        </p>
      )}
      <section className="market-intro" aria-labelledby="welcome-title">
        <div>
          <strong className="market-label">AlPos · Sistema POS en Colombia</strong>
          <h1 id="welcome-title">Vende por peso <span>o por unidad.</span></h1>
          <p>AlPos Sistem reúne tus ventas, inventario y cierre de caja en una sola aplicación.</p>
          <p>AlPos está pensado para fruver, plazas de mercado y negocios de líchigo, frutas y verduras. También trabajamos con tiendas, minimercados y otros comercios.</p>
          <a
            aria-describedby="whatsapp-notice"
            href={`https://wa.me/573507741070?text=${encodeURIComponent('¡Hola! Me gustaría conocer más sobre AlPos Sistem para mi negocio.')}`}
            className="mode-button action-link"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Habla con nosotros por WhatsApp (se abre en otra pestaña)"
          >
            Habla con nosotros <span aria-hidden="true">↗</span>
          </a>
        </div>
        <figure>
          <Image src={market} alt="Tomates, mangos, aguacates y limones en una plaza de mercado"
            fill sizes="(max-width: 800px) 94vw, 520px" preload />
          <figcaption>
            <strong>Venta de ejemplo</strong>
            <span>Tomate · 1,5 kg <b>$4.500</b></span>
            <span>Aguacate · 2 und. <b>$6.000</b></span>
            <strong>Total <b>$10.500</b></strong>
          </figcaption>
        </figure>
      </section>
      <section className="market-tools" aria-label="Funciones del punto de venta">
        {[
          ['Ventas', 'Vende por kilos, libras o unidades y registra cómo te pagaron.', 'M3 4h3l3 12h10l3-9H7M10 20h.1M18 20h.1'],
          ['Inventario', 'Registra lo que compras y consulta cuánto te queda después de cada venta.', 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M8 5l9 5'],
          ['Caja y cartera', 'Revisa cuánto cobraste en el día, quién te debe y qué abonos recibiste.', 'M3 5h18v15H3z M3 9h18M15 14h2'],
        ].map(([title, detail, path]) => (
          <article key={title}>
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={path} /></svg>
            <h2>{title}</h2>
            <p>{detail}</p>
          </article>
        ))}
      </section>
      <p className="market-guide"><Link href="/sistema-pos">Cómo usar AlPos en tu fruver, tienda o bodega →</Link></p>
      {publicClients.length > 0 && <ClientWheel clients={publicClients} />}
      <section id="contacto" className="market-contact" aria-labelledby="contact-title">
        <div>
          <h2 id="contact-title">Cuéntanos qué vendes</h2>
          <p>Somos Santiago Álvarez y Nicolás Alemán, las dos personas detrás de AlPos Sistem. Hablemos de cómo manejas tu negocio y qué necesitas en tu punto de venta.</p>
        </div>
        <address>
          <WhatsAppLinks />
          <a href="mailto:hsan@alposistem.com">hsan@alposistem.com</a>
        </address>
      </section>
      <p id="whatsapp-notice" className="contact-notice">Al escribirnos por WhatsApp usaremos tu número y mensaje para atender tu solicitud. <Link href="/privacidad">Conoce tus derechos</Link>.</p>
      <InstallButton />
      <LegalLinks />
    </main>
  );
}
