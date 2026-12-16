# AlPos Sistem · Privacidad y presencia pública en Colombia

16 de diciembre de 2026 · Rama codex/legal-alpos sobre codex/cartera-proveedores (#96).
Afecta acceso, HU-03, HU-04, HU-05 y web pública. Coordinación y desarrollo leyeron AGENTS.md, flow.md y pos-desarrollo. Evaluación independiente con pos-revision. Sin nuevas dependencias.

## Decisiones de publicación

El sitio identifica a Santiago Álvarez y Nicolás Alemán como prestadores según información del titular del proyecto. Se retira el correo personal de la web y se utilizan hsan@alposistem.com y ambos WhatsApp comerciales. Se distingue la suscripción mensual con opción de pago anual del negocio de los contratos internos de infraestructura. No se promete una devolución automática ni se fija una penalidad. La pausa del negocio a solicitud del cliente es una gestión del equipo.

La guía pública cubre prestaciones de las ramas anteriores. Publicar después de #96. Los cuatro documentos están disponibles por enlace como borradores. La etiqueta noindex no protege información confidencial. Las rutas públicas no contienen datos de clientes.

### Antes de declarar vigencia

- Confirmar los nombres legales completos, el papel de cada prestador y si actúan conjuntamente o a través de una sociedad. Verificar identificación tributaria cuando corresponda. Definir domicilio y dirección real de atención aptos para publicar. No sustituirlos por la ubicación del servidor ni publicar una dirección privada sin autorización.
- Probar recepción y respuesta en el correo de servicio y ambos WhatsApp. Los registros MX de reenvío no confirman el funcionamiento del alias. Designar responsable de la bandeja y suplente, entregar radicado, controlar plazos y mantener evidencia de entrega.
- Acordar una versión con revisión jurídica colombiana. Configurar POS_LEGAL_ADDRESS con domicilio, municipio y dirección, y POS_LEGAL_EFFECTIVE_DATE con la fecha aprobada en español en el entorno de la web. Recrear web. Son datos públicos. Ambos valores habilitan la indexación de los textos y retiran el rótulo de borrador. Versionar las modificaciones y notificar cambios sustanciales antes de aplicarlos.
- Revisar el flujo comercial completo, incluso si se contrata por mensajería. Documentar precio total, impuestos, duración, activación, condiciones de pago y continuidad, pausa, exportación, devolución de anticipos y finalización. Guardar oferta y aceptación. Evaluar si el adquirente es consumidor según la finalidad de su compra. Cuando aplique el Estatuto, validar el art. 50 y sus modificaciones, identidad y contacto, información precontractual, constancia y seguimiento de reclamos, retracto, reversión, garantías y enlace a la SIC. No inferir renovación automática a partir del pago anual.

### Protección de datos en operación

| Prioridad | Pendiente y evidencia que debe conservarse |
| --- | --- |
| Alta | Separar lo que AlPos decide para sus propias cuentas y soporte de lo que opera por instrucciones de cada comercio. Acordar el encargo de tratamiento por escrito con alcance, finalidades, seguridad, confidencialidad, subencargos, incidentes y devolución o eliminación al finalizar. |
| Alta | Entregar a cada comercio su propio modelo de aviso con sus datos y finalidades. Obtener y conservar la autorización previa e informada cuando sea exigible. Registrar quién autorizó, fecha, canal, texto y versión, finalidades y soporte verificable. Mantener separadas las decisiones de mercadeo. Los recordatorios de interfaz no almacenan consentimiento ni lo sustituyen. |
| Alta | Revisar la necesidad de exigir correo para todas las fichas y de fotografiar comprobantes. Minimizar capturas. Registrar terceros de infraestructura, correo, respaldo, mensajería e impresión, países reales de tratamiento y garantías contractuales. Determinar si hay transmisión o transferencia internacional y condiciones aplicables antes de habilitarlas. |
| Alta | Fijar retención por categoría y probar borrado o anonimización, incluidos respaldos, registros de acceso y soportes. Archivar una ficha no equivale a borrarla. El límite de consulta de fotos es de 24 horas y debe distinguirse de la eliminación física. Documentar excepciones de conservación y bloqueos por reclamos. |
| Alta | Adoptar manual interno de atención e incidentes, acceso mínimo, restauración y registro de eventos. Probar cómo identificar al solicitante, trasladar un reclamo, marcarlo en la base y resolver una corrección sin reescribir el historial. Definir el reporte ante la SIC según obligaciones vigentes. |
| Según actividad | Analizar Ley 1266 para el tratamiento de datos comerciales y crediticios. No se implementó reporte a centrales de riesgo. Revisar la obligación de RNBD según naturaleza jurídica y activos. La SIC incluye a sociedades y entidades sin ánimo de lucro con activos superiores a 100.000 UVT y personas jurídicas públicas. No estar obligado al registro no elimina los demás deberes. |

**Modelo de registro interno de una solicitud**

Radicado · recepción · comercio y responsable · tipo de solicitud · verificación de identidad o representación · hechos · datos involucrados · traslado · fecha límite · prórroga y justificación · decisión · entrega y soporte · cierre. Mantenerlo en un sistema restringido fuera del repositorio. No almacenar copias de documentos por defecto.

**Modelo de aviso para adaptar por cada comercio**

«[Responsable y datos de atención] utilizará tu [lista mínima de datos] para [finalidades concretas]. Puedes consultar, actualizar y rectificar tus datos y, cuando proceda, pedir supresión o revocar tu autorización por [canal]. La política está en [enlace del comercio]. No es obligatorio responder preguntas sobre datos sensibles o de menores». Si corresponde pedir autorización, obtener una manifestación verificable separada. No usar la política de AlPos como sustituto de la del establecimiento.

## Diagnóstico de búsqueda

- El dominio raíz respondió por HTTPS con 200, index y follow y URL canónica coherente tanto en la consulta normal como en una solicitud que imita el agente de Google. Esto no acredita una visita real del robot. HTTP redirige al sitio seguro. El acceso tiene noindex. El sitemap de producción solo anunciaba la portada.
- www apuntaba por CNAME a uixie.porkbun.com y devolvía 302 hacia alposistem-com.l.ink. Configurar en el proveedor una redirección permanente de www a https://alposistem.com con HTTPS válido y conservación de ruta y consulta. Si se usa el VPS, preparar primero el certificado y servidor virtual para www. No tocar el dominio raíz, los registros MX ni el correo. Validar ambas variantes en HTTP y HTTPS.
- No se encontró un TXT de verificación de Google en el dominio raíz. Esto no descarta otros métodos de verificación. No se obtuvo acceso de propietario a Search Console. La consulta pública no permite certificar el estado de indexación.
- En [Search Console](https://search.google.com/search-console) elegir la propiedad existente o añadir la de dominio alposistem.com y publicar únicamente el TXT que entrega Google. Alternativa para propiedad de prefijo HTTPS, configurar POS_GOOGLE_SITE_VERIFICATION con el valor content de la metaetiqueta de Google, recrear web y verificar. No almacenar credenciales.
- Tras desplegar, enviar [sitemap.xml](https://alposistem.com/sitemap.xml), inspeccionar / y /sistema-pos en vivo y solicitar indexación. Comparar URL canónica elegida por Google con la declarada. Revisar exclusiones, rastreo y problemas manuales. Medir impresiones, clics y consultas para AlPos, AlPos Sistem y Alposistem en Colombia a 7 y 28 días.
- Hay un homónimo en [España](https://alpos.es/). Usar nombre, dominio y descripción coherentes en perfiles reales, documentación pública, demostraciones y enlaces de comercios que hayan autorizado su publicación. No inventar reseñas, sedes o direcciones. No se garantiza inclusión ni posición.

## Fuentes consultadas

- [Ley 1581 de 2012, arts. 8 a 18 y 26](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) y [Decreto 1074 de 2015, capítulo 25, especialmente arts. 2.2.2.25.3.1 y 2.2.2.25.5.2](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76608).
- [SIC, Circular Única, título V](https://sedeelectronica.sic.gov.co/sites/default/files/normatividad/092022/T%C3%ADtulo%20V%20Versi%C3%B3n%2029-09-2022.pdf#page=18) y [Ley 1266 de 2008](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=34488).
- [Ley 1480 de 2011](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306) y [Ley 2439 de 2024](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116).
- Google sobre [nombre del sitio](https://developers.google.com/search/docs/appearance/site-names), [redirecciones](https://developers.google.com/search/docs/crawling-indexing/301-redirects) y [solicitud de rastreo](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl).

## Validación y traspaso

Nueve pruebas web aprobadas, compilación Docker local y revisión de siete páginas en Chrome a 360 y 1366 px en oscuro y claro sin desbordes. Se eliminó una tarjeta de contacto repetida en /derechos. Quedan la validación legal por los prestadores, revisión humana del PR y configuración externa por el titular del dominio. No se modificaron DNS, producción ni Search Console.
