import Link from 'next/link';
import { LegalLinks, WhatsAppLinks } from './legal';

const links = [
  ['/sistema-pos', 'Cómo usar AlPos'],
  ['/pos-para-fruver', 'POS para fruver'],
  ['/ventas-por-kilo', 'Ventas por kilos y unidades'],
  ['/precios', 'Precios y asesoría'],
];

export function Explore({ current }) {
  return <nav className="market-explore" aria-label="Conoce AlPos">
    {links.filter(([path]) => path !== current).map(([path, label]) =>
      <Link key={path} href={path}>{label} →</Link>)}
  </nav>;
}

export function PublicPage({ path, title, intro, children }) {
  return <main className="page-content market product-guide">
    <Link href="/">← AlPos Sistem</Link>
    <h1>{title}</h1>
    <p>{intro}</p>
    {children}
    <Explore current={path} />
    <section className="market-contact">
      <div><h2>Hablemos de tu negocio</h2>
        <p>Escríbenos por WhatsApp para conocer la plataforma o coordinar una visita. Cuéntanos en qué ciudad estás y qué productos vendes.</p>
      </div>
      <address><WhatsAppLinks /></address>
    </section>
    <p className="contact-notice">Usamos tu número y mensaje para responderte. <Link href="/privacidad">Conoce tus derechos</Link>.</p>
    <LegalLinks />
  </main>;
}
