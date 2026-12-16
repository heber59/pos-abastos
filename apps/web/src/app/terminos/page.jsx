import Link from 'next/link';
import { LegalDocument } from '../../features/public-clients/legal';
import { pageMetadata } from '../../features/public-clients/metadata';

export const dynamic = 'force-dynamic';
export function generateMetadata() { return pageMetadata('/terminos'); }

export default function DocumentPage() {
  return (
    <LegalDocument path="/terminos" title="Términos de uso"
      summary="AlPos Sistem es un servicio en la nube para gestionar ventas, inventario y cartera. Estas condiciones explican cómo utilizarlo y cómo solicitar la pausa de tu negocio.">
      <h2>Quién presta el servicio</h2>
      <p>Santiago Álvarez y Nicolás Alemán ofrecen AlPos Sistem a comercios en Colombia. Para resolver dudas sobre soporte, cobros o cancelaciones, utiliza cualquiera de los <Link href="/derechos">canales de atención</Link>.</p>
      <h2>Suscripción y cobros</h2>
      <p>La suscripción es mensual y puedes elegir pagar un año. Antes de confirmar el servicio, revisa en la propuesta el precio total en pesos colombianos, los impuestos aplicables, los medios de pago, el período cubierto, la fecha de activación y las condiciones de continuidad. Conserva una copia de lo acordado y tus comprobantes.</p>
      <p>Solicitar una demostración o recibir una invitación de usuario no autoriza por sí solo un cobro. Si no conoces el valor de tu plan o tienes dudas sobre un pago, contáctanos antes de pagarlo.</p>
      <h2>Cómo cancelar</h2>
      <p>Escribe a cualquiera de nuestros dos WhatsApp o al correo de atención. Indica el negocio y que deseas cancelar la suscripción. Tras verificar que puedes solicitarlo, pausamos la operación del negocio en AlPos. Pide confirmación de la fecha efectiva y del estado de tus pagos.</p>
      <p>Si pagaste el año, solicita también la revisión del período pendiente. Los saldos y las devoluciones se determinarán según lo acordado y las normas aplicables. La pausa no implica la eliminación inmediata de registros. Si necesitas una copia de tus datos o quieres pedir su supresión, <Link href="/derechos">consulta el procedimiento</Link>.</p>
      <h2>Acceso y uso responsable</h2>
      <p>El administrador debe habilitar únicamente a las personas autorizadas, revisar permisos y retirar los accesos que dejen de ser necesarios. Cada usuario debe proteger sus credenciales y reportar cuanto antes cualquier acceso desconocido.</p>
      <p>El comercio responde por las cantidades, precios, equivalencias, créditos, devoluciones y demás información que registra. Verifica el negocio activo antes de confirmar una operación. No utilices la plataforma para acceder a información ajena, distribuir contenido ilícito o enviar mensajes sin autorización.</p>
      <h2>Información de terceros</h2>
      <p>El comercio debe informar a clientes, proveedores y personal sobre el tratamiento de sus datos y obtener y conservar las autorizaciones que correspondan. Las instrucciones al prestador y las condiciones del tratamiento por encargo deben documentarse. Consulta la <Link href="/privacidad">política de privacidad</Link>.</p>
      <h2>Comprobantes y disponibilidad</h2>
      <p>Los recibos de AlPos son comprobantes operativos. Esta versión no emite facturas electrónicas validadas por la DIAN. El comercio debe cumplir las obligaciones tributarias y de facturación que le correspondan. Las ventas a crédito registran acuerdos entre el comercio y su cliente. AlPos no presta el dinero ni recauda las cuotas.</p>
      <p>Para operar necesitas conexión a internet y un navegador compatible. La impresión y el correo dependen también del equipo y los servicios configurados. Si se interrumpe una operación, comprueba el historial antes de volver a registrarla.</p>
      <h2>Solicitudes y protección del consumidor</h2>
      <p>Para reportar un problema indica el negocio, la fecha, lo ocurrido y la solución solicitada. Conserva el mensaje enviado y solicita constancia. Cuando exista una relación de consumo, se respetarán los derechos obligatorios, incluidos retracto, reversión del pago y garantías cuando procedan.</p>
      <p>Estas condiciones se rigen por la legislación colombiana. Consulta el <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306">Estatuto del Consumidor</a> y la <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116">Ley 2439 de 2024</a>.</p>
    </LegalDocument>
  );
}
