import Link from 'next/link';
import { ClientWheel } from '../features/public-clients/client-wheel';
import { publicClients } from '../features/public-clients/public-clients';

export const dynamic = 'force-dynamic';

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
  if (!process.env.POS_OPERATIONAL_API_URL && process.env.POS_DEMO_API_URL) {
    const demo = await loadDemo();
    return (
      <main className="page-content">
        <section className="welcome-card" aria-labelledby="welcome-title">
          <p>Demostración local · Datos de ejemplo</p>
          <h1 id="welcome-title">Así se conecta POS Abastos</h1>
          <p>Este recorrido muestra un producto, una compra, un cliente y un medio de pago calculados por la API.</p>
          <p className="demo-link"><a href="/catalogo">Abrir catálogo de productos</a></p>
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
    <main className="page-content">
      <section className="welcome-card" aria-labelledby="welcome-title">
        <h1 id="welcome-title">AlPos Sistem</h1>
        <p>Punto de venta e inventario para tu negocio.</p>
      </section>
      <section className="demo-grid public-cards" aria-label="Información y acceso">
        <article className="demo-card">
          <h2>Iniciar sesión</h2>
          <p>Accede a tu cuenta.</p>
          {process.env.POS_OPERATIONAL_API_URL
            ? <Link className="mode-button welcome-action" href="/acceso">Ingresar</Link>
            : <p role="status">Acceso temporalmente no disponible.</p>}
        </article>
        <article className="demo-card">
          <h2>Quiénes somos</h2>
          <p>Somos dos personas. Nos encargamos de entender tu negocio y crear el sistema que necesita.</p>
        </article>
        <article className="demo-card">
          <h2>Contáctanos</h2>
          <p>Información de contacto próximamente.</p>
        </article>
      </section>
      <ClientWheel clients={publicClients} />
    </main>
  );
}
