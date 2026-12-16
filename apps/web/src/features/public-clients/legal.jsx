import Link from 'next/link';
import { legalReady } from './metadata';
import './legal.css';

const documents = [
  ['/privacidad', 'Privacidad'], ['/derechos', 'Consultas y reclamos'],
  ['/cookies', 'Cookies'], ['/terminos', 'Términos de uso'],
];

export function LegalLinks({ current }) {
  return <nav className="legal-links" aria-label="Información legal">
    {documents.map(([path, label]) =>
      <Link key={path} aria-current={current === path ? 'page' : undefined} href={path}>{label}</Link>)}
  </nav>;
}

export function WhatsAppLinks() {
  return ['350 774 1070', '302 337 7491'].map(phone =>
    <a key={phone} href={'https://wa.me/57' + phone.replaceAll(' ', '')}
      target="_blank" rel="noopener noreferrer">WhatsApp +57 {phone} ↗</a>);
}

export function PrivacyContact() {
  const email = 'hsan@alposistem.com';
  return <address className="privacy-contact">
    <strong>Atención de datos personales</strong>
    <span>Santiago Álvarez y Nicolás Alemán · AlPos Sistem</span>
    <WhatsAppLinks />
    {email && <a href={'mailto:' + email}>{email}</a>}
    {process.env.POS_LEGAL_ADDRESS && <span>{process.env.POS_LEGAL_ADDRESS}</span>}
  </address>;
}

export function LegalDocument({ path, title, summary, children }) {
  const ready = legalReady();
  return <main className="page-content legal-document">
    <aside>
      <Link href="/">← Inicio</Link>
      <LegalLinks current={path} />
      {path !== '/derechos' && <PrivacyContact />}
    </aside>
    <article>
      <span className="legal-kicker">AlPos Sistem · Colombia</span>
      <h1>{title}</h1>
      <p className="legal-lead">{summary}</p>
      {ready ? <p>Vigente desde el {process.env.POS_LEGAL_EFFECTIVE_DATE} · Versión 1.0</p> :
        <p className="legal-draft">Borrador en revisión. Falta confirmar el domicilio, la dirección de atención y la fecha de vigencia.</p>}
      {children}
      <footer><Link href="/derechos">Atención de solicitudes</Link> · <a href="https://www.sic.gov.co/">Superintendencia de Industria y Comercio</a></footer>
    </article>
  </main>;
}
