import Link from 'next/link';
import { LegalDocument, PrivacyContact } from '../../features/public-clients/legal';
import { pageMetadata } from '../../features/public-clients/metadata';

export const dynamic = 'force-dynamic';
export function generateMetadata() { return pageMetadata('/derechos'); }

export default function DocumentPage() {
  return (
    <LegalDocument path="/derechos" title="Consultas y reclamos"
      summary="Para consultar tus datos, corregirlos o reclamar por su uso, elige el correo o uno de los dos WhatsApp. No necesitas una cuenta de AlPos.">
      <PrivacyContact />
      <h2>Qué debes indicar</h2>
      <ol>
        <li>Escribe tu nombre, un medio para recibir la respuesta y el comercio relacionado. Indica si actúas en nombre de otra persona.</li>
        <li>Explica qué deseas consultar o corregir. Para un reclamo, identifica al titular, describe los hechos e incluye una dirección de respuesta y los soportes pertinentes.</li>
        <li>Guarda la fecha y el mensaje enviado. Es posible que se requiera verificar tu identidad o representación antes de entregar información.</li>
      </ol>
      <p>Por seguridad, evita enviar contraseñas, códigos, documentos completos o datos bancarios por WhatsApp. Pide un canal seguro si necesitas presentar un soporte sensible.</p>
      <h2>Si compraste en una tienda</h2>
      <p>El comercio que registró tu compra decide sobre la ficha y el comprobante. Puedes dirigirte al establecimiento o indicar su nombre para orientar el trámite. Si recibimos un reclamo que corresponde a otro responsable, se trasladará en un máximo de dos días hábiles y se te informará.</p>
      <h2>Plazos para datos personales</h2>
      <p><strong>Consultas.</strong> La respuesta debe darse dentro de los diez días hábiles contados desde la recepción. Si se requiere una prórroga, se informarán el motivo y la fecha de respuesta, con un máximo de cinco días hábiles adicionales.</p>
      <p><strong>Reclamos.</strong> El plazo es de quince días hábiles a partir del día siguiente a la recepción. Si no es posible cumplirlo, se informarán las razones y la nueva fecha, hasta ocho días hábiles adicionales.</p>
      <p>Si faltan datos se solicitará completarlos dentro de los cinco días siguientes a la recepción. Después de dos meses sin aportar lo requerido se entiende que desististe. Un reclamo completo se marcará como «reclamo en trámite» con su motivo dentro de dos días hábiles y hasta resolverlo.</p>
      <h2>Si necesitas escalar tu caso</h2>
      <p>Una vez agotado el trámite de consulta o reclamo ante el responsable o encargado puedes presentar una queja ante la <a href="https://www.sic.gov.co/">SIC</a>. La eliminación o revocación puede estar limitada por obligaciones legales o contractuales de conservación.</p>
      <p>Consulta la <Link href="/privacidad">política de tratamiento</Link> y los artículos 14 a 16 de la <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981">Ley 1581 de 2012</a>.</p>
    </LegalDocument>
  );
}
