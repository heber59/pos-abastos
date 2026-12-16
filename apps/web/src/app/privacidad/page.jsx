import Link from 'next/link';
import { LegalDocument } from '../../features/public-clients/legal';
import { pageMetadata } from '../../features/public-clients/metadata';

export const dynamic = 'force-dynamic';
export function generateMetadata() { return pageMetadata('/privacidad'); }

export default function DocumentPage() {
  return (
    <LegalDocument path="/privacidad" title="Política de tratamiento de datos personales"
      summary="Si usas AlPos, solicitas una demostración o compras en un comercio que utiliza el sistema, aquí puedes identificar quién decide sobre tus datos y cómo ejercer tus derechos.">
      <h2>Quién responde por tus datos</h2>
      <p>Santiago Álvarez y Nicolás Alemán, prestadores de AlPos Sistem, deciden cómo atender consultas comerciales y de soporte, administrar el acceso a la plataforma y proteger el servicio. Para estas finalidades actúan como responsables. Sus datos de contacto están en <Link href="/derechos">Consultas y reclamos</Link>.</p>
      <p>Cuando una tienda registra clientes, proveedores, personal, ventas o deudas, el comercio decide las finalidades de esos registros y actúa como responsable. AlPos los procesa por cuenta del comercio, como encargado y conforme a sus instrucciones. Pide al negocio su propio aviso de privacidad.</p>
      <h2>Qué información se usa y para qué</h2>
      <ul>
        <li><strong>Contacto y soporte.</strong> Usamos el nombre, teléfono, correo, negocio y mensaje que compartes para responder y acompañar la puesta en marcha.</li>
        <li><strong>Cuentas.</strong> Usuario, nombre visible, correo cuando corresponda, permisos, negocios vinculados, sesiones y actividad permiten autenticarte, recuperar el acceso y revisar cambios. Las contraseñas se verifican mediante un resumen criptográfico.</li>
        <li><strong>Operación del comercio.</strong> Nombre, identificación, correo y contacto opcional permiten reconocer a clientes y proveedores. Se asocian productos, compras, pagos, saldos, abonos y devoluciones para atender las transacciones y enviar recibos cuando se soliciten. Una venta rápida de contado puede hacerse sin crear una ficha.</li>
        <li><strong>Imágenes.</strong> La foto y el teléfono de perfil son opcionales. Puedes cambiarlos o quitarlos en Perfil. La foto identifica tu cuenta en el menú y el teléfono es un dato de contacto. Las fotos de productos sirven al catálogo. El comprobante de transferencia permite revisar el pago. Recorta datos ajenos a la transacción antes de subirlo.</li>
        <li><strong>Navegación.</strong> El servidor recibe información técnica de conexión, como la dirección IP. Consulta el <Link href="/cookies">uso de cookies y almacenamiento local</Link>.</li>
      </ul>
      <h2>Autorización y datos que debes evitar</h2>
      <p>Cuando sea exigible, quien decide el tratamiento debe informar su finalidad, obtener autorización previa, expresa e informada y conservar prueba consultable. Leer esta política o solicitar soporte no autoriza campañas comerciales.</p>
      <p>El servicio está dirigido a comercios y usuarios adultos. No solicitamos datos sensibles ni información de menores en los formularios ordinarios. Responder preguntas sobre esos datos es facultativo. Evita incluir información de salud, biometría, claves o números completos de tarjetas en fotos y comentarios.</p>
      <h2>Quién puede recibir la información</h2>
      <p>El acceso depende del negocio y los permisos de cada cuenta. Los servicios de alojamiento en la nube, respaldo y envío de correo pueden procesar datos para operar la plataforma. La entrega a autoridades procede cuando exista un deber legal. Si se trata información fuera de Colombia deben evaluarse las reglas de transmisión y transferencia aplicables.</p>
      <p>WhatsApp recibe el mensaje que decidas enviar desde el enlace comercial. Si eliges la impresión por Bluetooth en Android, RawBT recibe el contenido del recibo. Al compartir un recibo en PDF, la aplicación que elijas recibe una copia. Si lo descargas, el archivo permanece en el dispositivo hasta que lo elimines. Verifica el destinatario y evita dejar recibos en equipos compartidos.</p>
      <h2>Conservación y seguridad</h2>
      <p>Las bases de datos se mantienen durante el tiempo necesario para cumplir las finalidades informadas y los plazos legales o contractuales aplicables. Al finalizar esos plazos corresponde eliminar o anonimizar los datos que ya no sean necesarios. Las fichas retiradas del directorio pueden seguir asociadas a operaciones históricas. El cierre de una cuenta no elimina automáticamente las transacciones.</p>
      <p>La foto de una transferencia deja de estar disponible para consulta en el POS a las 24 horas. El enlace de cambio de contraseña dura hasta dos horas y solo puede usarse una vez. No compartas enlaces de acceso ni archivos con terceros sin autorización.</p>
      <h2>Derechos y cambios en esta política</h2>
      <p>Puedes conocer, actualizar y rectificar tus datos, solicitar prueba de la autorización cuando corresponda, preguntar por los usos, acceder gratuitamente en los términos legales, solicitar la supresión o revocar la autorización cuando proceda y acudir a la SIC una vez agotado el trámite previo. Consulta los <Link href="/derechos">pasos y plazos de atención</Link>.</p>
      <p>Los cambios sustanciales deben comunicarse antes de aplicarse. Si cambia la finalidad y la ley exige una nueva autorización, se deberá obtener antes del nuevo uso.</p>
      <p>Referencias en Colombia · <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981">Ley 1581 de 2012</a> y <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76608">Decreto 1074 de 2015</a>.</p>
    </LegalDocument>
  );
}
